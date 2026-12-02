import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  type RecordingOptions,
} from 'expo-audio';
import { deleteAsync } from 'expo-file-system/legacy';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { WoodSpecies } from '../../db';
import type { UnitSystem } from '../../domain/math';
import { parseBengaliTranscript } from './localBengaliParser';
import {
  checkIsOnline,
  checkOfflineBengaliSupport,
  triggerBengaliOfflineDownload,
} from './offlineSpeechParser';
import { parseAudioOnline, VoiceApiError } from './onlineVoiceParser';
import { normalizeVoiceResponse, type VoiceNormalizedSession } from './voiceContract';

export const MAX_RECORDING_SECONDS = 15;

const VOICE_RECORDING_OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  extension: '.m4a',
  android: {
    outputFormat: 'mpeg4',
    audioEncoder: 'aac',
    sampleRate: 16000,
    maxFileSize: 1 * 1024 * 1024,
  },
};

export type VoiceCaptureStatus =
  | 'idle'
  | 'recording_online'
  | 'recording_offline'
  | 'processing';

export type VoiceErrorKind =
  | 'permission_denied'
  | 'rate_limited'
  | 'timeout'
  | 'server_failed'
  | 'offline_pack_missing'
  | 'speech_failed';

export interface VoiceSessionState {
  status: VoiceCaptureStatus;
  source: 'online' | 'offline' | null;
  elapsedSeconds: number;
  interimTranscript: string;
  bannerNotice: 'offline' | 'unconfigured' | null;
  errorKind: VoiceErrorKind | null;
  session: VoiceNormalizedSession | null;
}

export interface UseVoiceCaptureResult extends VoiceSessionState {
  startVoiceCapture: () => Promise<void>;
  stopVoiceCapture: () => Promise<void>;
  cancelVoiceCapture: () => Promise<void>;
  retryOnlineUpload: () => Promise<void>;
  switchToOfflineAfterError: () => Promise<void>;
  dismissSession: () => void;
  dismissError: () => void;
  triggerOfflineDownload: () => Promise<boolean>;
}

/** Coordinates online audio recording + upload and offline on-device Bengali speech fallback. */
export function useVoiceCapture({
  unitSystem,
  speciesList,
}: {
  unitSystem: UnitSystem;
  speciesList: ReadonlyArray<WoodSpecies>;
}): UseVoiceCaptureResult {
  const recorder = useAudioRecorder(VOICE_RECORDING_OPTIONS);

  const [status, setStatus] = useState<VoiceCaptureStatus>('idle');
  const [source, setSource] = useState<'online' | 'offline' | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [bannerNotice, setBannerNotice] = useState<'offline' | 'unconfigured' | null>(null);
  const [errorKind, setErrorKind] = useState<VoiceErrorKind | null>(null);
  const [session, setSession] = useState<VoiceNormalizedSession | null>(null);

  const lastAudioUriRef = useRef<string | null>(null);
  const lastDurationMsRef = useRef(0);
  const elapsedMsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isStoppingOnlineRef = useRef(false);
  const offlineTranscriptRef = useRef('');
  const offlineSubsRef = useRef<Array<{ remove: () => void }>>([]);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cleanupOfflineListeners = useCallback(() => {
    for (const sub of offlineSubsRef.current) {
      sub.remove();
    }
    offlineSubsRef.current = [];
  }, []);

  const deleteTempAudio = useCallback(async (uri: string | null) => {
    if (!uri) return;
    try {
      await deleteAsync(uri, { idempotent: true });
    } catch {
      // Ignore cleanup errors on already-removed cache files.
    }
  }, []);

  const uploadRecording = useCallback(
    async (uri: string, durationMs: number) => {
      setStatus('processing');
      setSource('online');
      setErrorKind(null);
      try {
        const wire = await parseAudioOnline({
          audioUri: uri,
          durationMs,
        });
        setSession(normalizeVoiceResponse(wire, speciesList, unitSystem));
        setStatus('idle');
        await deleteTempAudio(uri);
        lastAudioUriRef.current = null;
      } catch (err) {
        setStatus('idle');
        if (err instanceof VoiceApiError) {
          if (err.code === 'RATE_LIMITED') {
            setErrorKind('rate_limited');
          } else if (err.code === 'TIMEOUT') {
            setErrorKind('timeout');
          } else {
            setErrorKind('server_failed');
          }
        } else {
          setErrorKind('server_failed');
        }
      }
    },
    [deleteTempAudio, speciesList, unitSystem],
  );

  const stopOnlineRecording = useCallback(
    async (cancelOnly = false) => {
      if (isStoppingOnlineRef.current) return;
      isStoppingOnlineRef.current = true;
      clearTimers();

      try {
        try {
          await recorder.stop();
        } catch {
          // Ignore if already stopped.
        }
        const uri = recorder.uri ?? lastAudioUriRef.current;
        const durationMs = Math.max(500, elapsedMsRef.current);

        if (cancelOnly || !uri) {
          await deleteTempAudio(uri);
          lastAudioUriRef.current = null;
          setStatus('idle');
          return;
        }

        lastAudioUriRef.current = uri;
        lastDurationMsRef.current = durationMs;
        await uploadRecording(uri, durationMs);
      } finally {
        isStoppingOnlineRef.current = false;
      }
    },
    [clearTimers, deleteTempAudio, recorder, uploadRecording],
  );

  const startOfflineRecognition = useCallback(
    async (reason: 'offline' | 'unconfigured' | null = 'offline') => {
      cleanupOfflineListeners();
      setErrorKind(null);
      setBannerNotice(reason);
      setInterimTranscript('');
      offlineTranscriptRef.current = '';

      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        setStatus('idle');
        setErrorKind('permission_denied');
        return;
      }

      const pack = await checkOfflineBengaliSupport();
      setStatus('recording_offline');
      setSource('offline');

      const resultSub = ExpoSpeechRecognitionModule.addListener('result', (event) => {
        const top = event.results[0]?.transcript ?? '';
        if (top) {
          offlineTranscriptRef.current = top;
          setInterimTranscript(top);
        }
      });

      const errorSub = ExpoSpeechRecognitionModule.addListener('error', () => {
        cleanupOfflineListeners();
        setStatus('idle');
        setErrorKind(pack.installed ? 'speech_failed' : 'offline_pack_missing');
      });

      const endSub = ExpoSpeechRecognitionModule.addListener('end', () => {
        cleanupOfflineListeners();
        const finalText = offlineTranscriptRef.current.trim();
        setStatus('idle');
        if (!finalText) {
          setErrorKind(pack.installed ? 'speech_failed' : 'offline_pack_missing');
          return;
        }
        const parsed = parseBengaliTranscript(finalText, speciesList, unitSystem);
        setSession(normalizeVoiceResponse(parsed, speciesList, unitSystem));
      });

      offlineSubsRef.current = [resultSub, errorSub, endSub];
      ExpoSpeechRecognitionModule.start({
        lang: pack.locale,
        interimResults: true,
        requiresOnDeviceRecognition: pack.installed,
        addsPunctuation: false,
      });
    },
    [cleanupOfflineListeners, speciesList, unitSystem],
  );

  const startVoiceCapture = useCallback(async () => {
    setErrorKind(null);
    setBannerNotice(null);

    const existingPerm = await AudioModule.getRecordingPermissionsAsync();
    if (!existingPerm.granted) {
      const requested = await AudioModule.requestRecordingPermissionsAsync();
      if (!requested.granted) {
        setErrorKind('permission_denied');
        return;
      }
    }

    const online = await checkIsOnline();
    const proxyConfigured = Boolean((process.env['EXPO_PUBLIC_VOICE_API_URL'] ?? '').trim());
    if (!online) {
      await startOfflineRecognition('offline');
      return;
    }
    if (!proxyConfigured) {
      await startOfflineRecognition('unconfigured');
      return;
    }

    try {
      isStoppingOnlineRef.current = false;
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: false });
      await recorder.prepareToRecordAsync();
      recorder.record();

      elapsedMsRef.current = 0;
      setElapsedSeconds(0);
      setSource('online');
      setStatus('recording_online');

      clearTimers();
      timerRef.current = setInterval(() => {
        elapsedMsRef.current += 500;
        const sec = Math.min(MAX_RECORDING_SECONDS, Math.floor(elapsedMsRef.current / 1000));
        setElapsedSeconds(sec);
        if (elapsedMsRef.current >= MAX_RECORDING_SECONDS * 1000) {
          void stopOnlineRecording(false);
        }
      }, 500);
    } catch {
      setStatus('idle');
      setErrorKind('server_failed');
    }
  }, [clearTimers, recorder, startOfflineRecognition, stopOnlineRecording]);

  const stopVoiceCapture = useCallback(async () => {
    if (status === 'recording_online') {
      await stopOnlineRecording(false);
    } else if (status === 'recording_offline') {
      ExpoSpeechRecognitionModule.stop();
    }
  }, [status, stopOnlineRecording]);

  const cancelVoiceCapture = useCallback(async () => {
    if (status === 'recording_online') {
      await stopOnlineRecording(true);
    } else if (status === 'recording_offline') {
      cleanupOfflineListeners();
      ExpoSpeechRecognitionModule.abort();
      setStatus('idle');
    }
  }, [cleanupOfflineListeners, status, stopOnlineRecording]);

  const retryOnlineUpload = useCallback(async () => {
    const uri = lastAudioUriRef.current;
    if (!uri) {
      await startVoiceCapture();
      return;
    }
    await uploadRecording(uri, lastDurationMsRef.current || 3000);
  }, [startVoiceCapture, uploadRecording]);

  const switchToOfflineAfterError = useCallback(async () => {
    await deleteTempAudio(lastAudioUriRef.current);
    lastAudioUriRef.current = null;
    await startOfflineRecognition('offline');
  }, [deleteTempAudio, startOfflineRecognition]);

  const dismissSession = useCallback(() => {
    setSession(null);
  }, []);

  const dismissError = useCallback(() => {
    void deleteTempAudio(lastAudioUriRef.current);
    lastAudioUriRef.current = null;
    setErrorKind(null);
    setBannerNotice(null);
  }, [deleteTempAudio]);

  useEffect(() => {
    return () => {
      clearTimers();
      cleanupOfflineListeners();
      void deleteTempAudio(lastAudioUriRef.current);
    };
  }, [cleanupOfflineListeners, clearTimers, deleteTempAudio]);

  return {
    status,
    source,
    elapsedSeconds,
    interimTranscript,
    bannerNotice,
    errorKind,
    session,
    startVoiceCapture,
    stopVoiceCapture,
    cancelVoiceCapture,
    retryOnlineUpload,
    switchToOfflineAfterError,
    dismissSession,
    dismissError,
    triggerOfflineDownload: () => triggerBengaliOfflineDownload('bn-IN'),
  };
}
