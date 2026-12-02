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

  const isMountedRef = useRef(true);
  const statusRef = useRef<VoiceCaptureStatus>('idle');
  const recorderRef = useRef(recorder);
  recorderRef.current = recorder;

  const lastAudioUriRef = useRef<string | null>(null);
  const lastDurationMsRef = useRef(0);
  const elapsedMsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isStoppingOnlineRef = useRef(false);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const uploadGenRef = useRef(0);
  const offlineTranscriptRef = useRef('');
  const offlineSubsRef = useRef<Array<{ remove: () => void }>>([]);

  const updateStatus = useCallback((next: VoiceCaptureStatus) => {
    statusRef.current = next;
    if (isMountedRef.current) {
      setStatus(next);
    }
  }, []);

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

  const abortInFlightUpload = useCallback(() => {
    uploadGenRef.current += 1;
    if (uploadAbortRef.current) {
      uploadAbortRef.current.abort();
      uploadAbortRef.current = null;
    }
  }, []);

  const uploadRecording = useCallback(
    async (uri: string, durationMs: number) => {
      abortInFlightUpload();
      const generation = uploadGenRef.current;
      const controller = new AbortController();
      uploadAbortRef.current = controller;

      updateStatus('processing');
      if (isMountedRef.current) {
        setSource('online');
        setErrorKind(null);
      }

      try {
        const wire = await parseAudioOnline({
          audioUri: uri,
          durationMs,
          signal: controller.signal,
        });

        if (!isMountedRef.current || controller.signal.aborted || generation !== uploadGenRef.current) {
          await deleteTempAudio(uri);
          if (lastAudioUriRef.current === uri) {
            lastAudioUriRef.current = null;
          }
          return;
        }

        setSession(normalizeVoiceResponse(wire, speciesList, unitSystem));
        updateStatus('idle');
        await deleteTempAudio(uri);
        if (lastAudioUriRef.current === uri) {
          lastAudioUriRef.current = null;
        }
      } catch (err) {
        if (!isMountedRef.current || controller.signal.aborted || generation !== uploadGenRef.current) {
          return;
        }
        updateStatus('idle');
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
      } finally {
        if (uploadAbortRef.current === controller) {
          uploadAbortRef.current = null;
        }
      }
    },
    [abortInFlightUpload, deleteTempAudio, speciesList, unitSystem, updateStatus],
  );

  const stopOnlineRecording = useCallback(
    async (cancelOnly = false) => {
      if (isStoppingOnlineRef.current) return;
      isStoppingOnlineRef.current = true;
      clearTimers();

      try {
        const currentRecorder = recorderRef.current;
        try {
          await currentRecorder.stop();
        } catch {
          // Ignore if already stopped.
        }
        const uri = currentRecorder.uri ?? lastAudioUriRef.current;
        const durationMs = Math.max(500, elapsedMsRef.current);

        if (cancelOnly || !uri || !isMountedRef.current) {
          await deleteTempAudio(uri);
          lastAudioUriRef.current = null;
          updateStatus('idle');
          return;
        }

        lastAudioUriRef.current = uri;
        lastDurationMsRef.current = durationMs;
        await uploadRecording(uri, durationMs);
      } finally {
        isStoppingOnlineRef.current = false;
      }
    },
    [clearTimers, deleteTempAudio, updateStatus, uploadRecording],
  );

  const startOfflineRecognition = useCallback(
    async (reason: 'offline' | 'unconfigured' | null = 'offline') => {
      cleanupOfflineListeners();
      if (!isMountedRef.current) return;
      setErrorKind(null);
      setBannerNotice(reason);
      setInterimTranscript('');
      offlineTranscriptRef.current = '';

      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!isMountedRef.current) return;
      if (!perm.granted) {
        updateStatus('idle');
        setErrorKind('permission_denied');
        return;
      }

      const pack = await checkOfflineBengaliSupport();
      if (!isMountedRef.current) return;

      updateStatus('recording_offline');
      setSource('offline');

      const resultSub = ExpoSpeechRecognitionModule.addListener('result', (event) => {
        if (!isMountedRef.current) return;
        const top = event.results[0]?.transcript ?? '';
        if (top) {
          offlineTranscriptRef.current = top;
          setInterimTranscript(top);
        }
      });

      const errorSub = ExpoSpeechRecognitionModule.addListener('error', () => {
        cleanupOfflineListeners();
        if (!isMountedRef.current) return;
        updateStatus('idle');
        setErrorKind(pack.installed ? 'speech_failed' : 'offline_pack_missing');
      });

      const endSub = ExpoSpeechRecognitionModule.addListener('end', () => {
        cleanupOfflineListeners();
        if (!isMountedRef.current) return;
        const finalText = offlineTranscriptRef.current.trim();
        updateStatus('idle');
        if (!finalText) {
          setErrorKind(pack.installed ? 'speech_failed' : 'offline_pack_missing');
          return;
        }
        const parsed = parseBengaliTranscript(finalText, speciesList, unitSystem);
        setSession(normalizeVoiceResponse(parsed, speciesList, unitSystem));
      });

      offlineSubsRef.current = [resultSub, errorSub, endSub];
      try {
        ExpoSpeechRecognitionModule.start({
          lang: pack.locale,
          interimResults: true,
          requiresOnDeviceRecognition: pack.installed,
          addsPunctuation: false,
        });
      } catch {
        cleanupOfflineListeners();
        updateStatus('idle');
        if (isMountedRef.current) {
          setErrorKind(pack.installed ? 'speech_failed' : 'offline_pack_missing');
        }
      }
    },
    [cleanupOfflineListeners, speciesList, unitSystem, updateStatus],
  );

  const startVoiceCapture = useCallback(async () => {
    if (lastAudioUriRef.current) {
      const staleUri = lastAudioUriRef.current;
      lastAudioUriRef.current = null;
      await deleteTempAudio(staleUri);
      if (!isMountedRef.current) return;
    }

    setErrorKind(null);
    setBannerNotice(null);

    const existingPerm = await AudioModule.getRecordingPermissionsAsync();
    if (!isMountedRef.current) return;
    if (!existingPerm.granted) {
      const requested = await AudioModule.requestRecordingPermissionsAsync();
      if (!isMountedRef.current) return;
      if (!requested.granted) {
        setErrorKind('permission_denied');
        return;
      }
    }

    const online = await checkIsOnline();
    if (!isMountedRef.current) return;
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
      const currentRecorder = recorderRef.current;
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: false });
      if (!isMountedRef.current) return;
      await currentRecorder.prepareToRecordAsync();
      if (!isMountedRef.current) return;
      currentRecorder.record();

      elapsedMsRef.current = 0;
      setElapsedSeconds(0);
      setSource('online');
      updateStatus('recording_online');

      clearTimers();
      timerRef.current = setInterval(() => {
        elapsedMsRef.current += 500;
        const sec = Math.min(MAX_RECORDING_SECONDS, Math.floor(elapsedMsRef.current / 1000));
        if (isMountedRef.current) {
          setElapsedSeconds(sec);
        }
        if (elapsedMsRef.current >= MAX_RECORDING_SECONDS * 1000) {
          void stopOnlineRecording(false);
        }
      }, 500);
    } catch {
      updateStatus('idle');
      if (isMountedRef.current) {
        setErrorKind('server_failed');
      }
    }
  }, [clearTimers, deleteTempAudio, startOfflineRecognition, stopOnlineRecording, updateStatus]);

  const stopVoiceCapture = useCallback(async () => {
    if (statusRef.current === 'recording_online') {
      await stopOnlineRecording(false);
    } else if (statusRef.current === 'recording_offline') {
      ExpoSpeechRecognitionModule.stop();
    }
  }, [stopOnlineRecording]);

  const cancelVoiceCapture = useCallback(async () => {
    if (statusRef.current === 'recording_online') {
      await stopOnlineRecording(true);
    } else if (statusRef.current === 'recording_offline') {
      cleanupOfflineListeners();
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        // Ignore abort errors during cancel.
      }
      updateStatus('idle');
    } else if (statusRef.current === 'processing') {
      abortInFlightUpload();
      const uri = lastAudioUriRef.current;
      lastAudioUriRef.current = null;
      updateStatus('idle');
      if (isMountedRef.current) {
        setErrorKind(null);
      }
      await deleteTempAudio(uri);
    }
  }, [abortInFlightUpload, cleanupOfflineListeners, deleteTempAudio, stopOnlineRecording, updateStatus]);

  const retryOnlineUpload = useCallback(async () => {
    const uri = lastAudioUriRef.current;
    if (!uri) {
      await startVoiceCapture();
      return;
    }
    await uploadRecording(uri, lastDurationMsRef.current || 3000);
  }, [startVoiceCapture, uploadRecording]);

  const switchToOfflineAfterError = useCallback(async () => {
    const staleUri = lastAudioUriRef.current;
    lastAudioUriRef.current = null;
    await deleteTempAudio(staleUri);
    await startOfflineRecognition('offline');
  }, [deleteTempAudio, startOfflineRecognition]);

  const dismissSession = useCallback(() => {
    setSession(null);
  }, []);

  const dismissError = useCallback(() => {
    const staleUri = lastAudioUriRef.current;
    lastAudioUriRef.current = null;
    void deleteTempAudio(staleUri);
    setErrorKind(null);
    setBannerNotice(null);
  }, [deleteTempAudio]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearTimers();
      cleanupOfflineListeners();
      abortInFlightUpload();

      if (statusRef.current === 'recording_online') {
        const currentRecorder = recorderRef.current;
        const fallbackUri = lastAudioUriRef.current;
        lastAudioUriRef.current = null;
        try {
          void Promise.resolve(currentRecorder.stop())
            .catch(() => {
              // Ignore stop errors during unmount cleanup.
            })
            .finally(() => {
              const uri = currentRecorder.uri ?? fallbackUri;
              void deleteTempAudio(uri);
            });
        } catch {
          void deleteTempAudio(currentRecorder.uri ?? fallbackUri);
        }
      } else {
        if (statusRef.current === 'recording_offline') {
          try {
            ExpoSpeechRecognitionModule.abort();
          } catch {
            // Ignore abort errors during unmount cleanup.
          }
        }
        const staleUri = lastAudioUriRef.current;
        lastAudioUriRef.current = null;
        void deleteTempAudio(staleUri);
      }
      statusRef.current = 'idle';
    };
  }, [abortInFlightUpload, cleanupOfflineListeners, clearTimers, deleteTempAudio]);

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
