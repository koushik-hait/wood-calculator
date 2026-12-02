import { act, renderHook } from '@testing-library/react-native';
import type { WoodSpecies } from '../../../db';

const mockRecorder = {
  uri: 'file:///cache/recorded-voice.m4a',
  prepareToRecordAsync: jest.fn().mockResolvedValue(undefined),
  record: jest.fn(),
  stop: jest.fn().mockResolvedValue(undefined),
};

const mockGetRecordingPermissionsAsync = jest.fn();
const mockRequestRecordingPermissionsAsync = jest.fn();
const mockSetAudioModeAsync = jest.fn().mockResolvedValue(undefined);
const mockDeleteAsync = jest.fn().mockResolvedValue(undefined);
const mockNetInfoFetch = jest.fn();

const speechListeners: Record<string, ((event: unknown) => void) | undefined> = {};
const mockSpeechRequestPermissions = jest.fn();
const mockSpeechGetSupportedLocales = jest.fn();
const mockSpeechStart = jest.fn();
const mockSpeechStop = jest.fn();
const mockSpeechAbort = jest.fn();

jest.mock('expo-audio', () => ({
  AudioModule: {
    getRecordingPermissionsAsync: (...args: unknown[]) => mockGetRecordingPermissionsAsync(...args),
    requestRecordingPermissionsAsync: (...args: unknown[]) => mockRequestRecordingPermissionsAsync(...args),
  },
  RecordingPresets: {
    HIGH_QUALITY: {
      extension: '.m4a',
      sampleRate: 44100,
      numberOfChannels: 2,
      bitRate: 128000,
      android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
      ios: { outputFormat: 'aac ', audioQuality: 127 },
      web: { mimeType: 'audio/webm', bitsPerSecond: 128000 },
    },
  },
  setAudioModeAsync: (...args: unknown[]) => mockSetAudioModeAsync(...args),
  useAudioRecorder: () => mockRecorder,
}));

jest.mock('expo-file-system/legacy', () => ({
  deleteAsync: (...args: unknown[]) => mockDeleteAsync(...args),
}));

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    fetch: (...args: unknown[]) => mockNetInfoFetch(...args),
  },
}));

jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    requestPermissionsAsync: (...args: unknown[]) => mockSpeechRequestPermissions(...args),
    getSupportedLocales: (...args: unknown[]) => mockSpeechGetSupportedLocales(...args),
    start: (...args: unknown[]) => mockSpeechStart(...args),
    stop: (...args: unknown[]) => mockSpeechStop(...args),
    abort: (...args: unknown[]) => mockSpeechAbort(...args),
    androidTriggerOfflineModelDownload: jest.fn().mockResolvedValue({ status: 'download_success', message: 'ok' }),
    addListener: (event: string, cb: (payload: unknown) => void) => {
      speechListeners[event] = cb;
      return {
        remove: jest.fn(() => {
          if (speechListeners[event] === cb) {
            delete speechListeners[event];
          }
        }),
      };
    },
  },
}));

import { useVoiceCapture } from '../useVoiceCapture';

const SPECIES: WoodSpecies[] = [
  { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1800, isFavorite: true },
];

describe('useVoiceCapture', () => {
  const originalUrl = process.env['EXPO_PUBLIC_VOICE_API_URL'];
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    for (const key of Object.keys(speechListeners)) {
      delete speechListeners[key];
    }
    process.env['EXPO_PUBLIC_VOICE_API_URL'] = 'https://voice.example.com';
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: true });
    mockNetInfoFetch.mockResolvedValue({ type: 'wifi', isConnected: true, isInternetReachable: true });
    mockSpeechRequestPermissions.mockResolvedValue({ granted: true });
    mockSpeechGetSupportedLocales.mockResolvedValue({
      locales: ['bn-IN'],
      installedLocales: ['bn-IN'],
    });
  });

  afterEach(() => {
    if (originalUrl === undefined) {
      delete process.env['EXPO_PUBLIC_VOICE_API_URL'];
    } else {
      process.env['EXPO_PUBLIC_VOICE_API_URL'] = originalUrl;
    }
    global.fetch = originalFetch;
  });

  it('sets permission_denied when mic permission is refused', async () => {
    mockGetRecordingPermissionsAsync.mockResolvedValueOnce({ granted: false });
    mockRequestRecordingPermissionsAsync.mockResolvedValueOnce({ granted: false });

    const { result } = await renderHook(() =>
      useVoiceCapture({ unitSystem: 'imperial', speciesList: SPECIES }),
    );

    await act(async () => {
      await result.current.startVoiceCapture();
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.errorKind).toBe('permission_denied');
  });

  it('records online, uploads audio, populates normalized session, and cleans up temp file', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        transcript_bn: 'গোল কাঠ দশ ফুট চল্লিশ ইঞ্চি',
        translation_en: 'Round log 10 ft 40 in',
        items: [
          {
            calc_type: 'round_log',
            wood_species: 'সেগুন',
            unit_system: 'imperial',
            length_ft: 10,
            length_in: 0,
            girth_in: 40,
            width_in: null,
            thickness_in: null,
            taper_factor: 1,
            quantity: 1,
            confidence: 0.95,
          },
        ],
        missing_fields: [],
        error: null,
      }),
    }) as unknown as typeof fetch;

    const { result } = await renderHook(() =>
      useVoiceCapture({ unitSystem: 'imperial', speciesList: SPECIES }),
    );

    await act(async () => {
      await result.current.startVoiceCapture();
    });

    expect(result.current.status).toBe('recording_online');
    expect(mockRecorder.record).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.stopVoiceCapture();
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.source).toBe('online');
    expect(result.current.session?.items).toHaveLength(1);
    expect(result.current.session?.items[0]?.draft.woodSpeciesId).toBe(1);
    expect(mockDeleteAsync).toHaveBeenCalledWith('file:///cache/recorded-voice.m4a', { idempotent: true });
  });

  it('falls back to offline Bengali speech recognition when NetInfo is offline', async () => {
    mockNetInfoFetch.mockResolvedValueOnce({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });

    const { result } = await renderHook(() =>
      useVoiceCapture({ unitSystem: 'imperial', speciesList: SPECIES }),
    );

    await act(async () => {
      await result.current.startVoiceCapture();
    });

    expect(result.current.status).toBe('recording_offline');
    expect(result.current.bannerNotice).toBe('offline');
    expect(mockSpeechStart).toHaveBeenCalledWith(
      expect.objectContaining({ lang: 'bn-IN', requiresOnDeviceRecognition: true }),
    );

    await act(async () => {
      speechListeners['result']?.({ results: [{ transcript: 'সেগুন গোল কাঠ লম্বা দশ ফুট বেড় চল্লিশ ইঞ্চি' }] });
    });
    expect(result.current.interimTranscript).toBe('সেগুন গোল কাঠ লম্বা দশ ফুট বেড় চল্লিশ ইঞ্চি');

    await act(async () => {
      speechListeners['end']?.(null);
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.session?.items).toHaveLength(1);
    expect(result.current.session?.items[0]?.draft.woodSpeciesId).toBe(1);
  });

  it('falls back to offline with unconfigured notice when proxy URL is missing', async () => {
    process.env['EXPO_PUBLIC_VOICE_API_URL'] = '';

    const { result } = await renderHook(() =>
      useVoiceCapture({ unitSystem: 'imperial', speciesList: SPECIES }),
    );

    await act(async () => {
      await result.current.startVoiceCapture();
    });

    expect(result.current.status).toBe('recording_offline');
    expect(result.current.bannerNotice).toBe('unconfigured');

    await act(async () => {
      await result.current.cancelVoiceCapture();
    });

    expect(mockSpeechAbort).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('idle');
  });

  it('handles rate limit error, cleans stale audio on new capture, and supports switching to offline mode', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 429 }) as unknown as typeof fetch;

    const { result } = await renderHook(() =>
      useVoiceCapture({ unitSystem: 'imperial', speciesList: SPECIES }),
    );

    await act(async () => {
      await result.current.startVoiceCapture();
    });
    await act(async () => {
      await result.current.stopVoiceCapture();
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.errorKind).toBe('rate_limited');
    expect(mockDeleteAsync).not.toHaveBeenCalled();

    // Starting a new capture after an earlier failed upload deletes the stale temp audio first.
    mockNetInfoFetch.mockResolvedValueOnce({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });
    await act(async () => {
      await result.current.startVoiceCapture();
    });
    expect(mockDeleteAsync).toHaveBeenCalledWith('file:///cache/recorded-voice.m4a', { idempotent: true });

    await act(async () => {
      await result.current.switchToOfflineAfterError();
    });

    expect(result.current.status).toBe('recording_offline');
    expect(result.current.errorKind).toBeNull();
  });

  it('aborts in-flight upload and deletes temp audio on cancelVoiceCapture during processing', async () => {
    let capturedSignal: AbortSignal | undefined;
    let rejectFetch!: (err: unknown) => void;
    global.fetch = jest.fn((_url: string, init?: RequestInit) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise((_resolve, reject) => {
        rejectFetch = reject;
      });
    }) as unknown as typeof fetch;

    const { result } = await renderHook(() =>
      useVoiceCapture({ unitSystem: 'imperial', speciesList: SPECIES }),
    );

    await act(async () => {
      await result.current.startVoiceCapture();
    });

    let stopPromise!: Promise<void>;
    await act(async () => {
      stopPromise = result.current.stopVoiceCapture();
      await Promise.resolve();
    });

    expect(result.current.status).toBe('processing');
    expect(capturedSignal?.aborted).toBe(false);

    await act(async () => {
      await result.current.cancelVoiceCapture();
    });

    expect(capturedSignal?.aborted).toBe(true);
    expect(mockDeleteAsync).toHaveBeenCalledWith('file:///cache/recorded-voice.m4a', { idempotent: true });
    expect(result.current.status).toBe('idle');
    expect(result.current.errorKind).toBeNull();

    await act(async () => {
      rejectFetch(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
      await stopPromise;
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.errorKind).toBeNull();
  });

  it('stops recorder and deletes temp audio when unmounted mid-recording', async () => {
    const { result, unmount } = await renderHook(() =>
      useVoiceCapture({ unitSystem: 'imperial', speciesList: SPECIES }),
    );

    await act(async () => {
      await result.current.startVoiceCapture();
    });
    expect(result.current.status).toBe('recording_online');

    await act(async () => {
      unmount();
      await Promise.resolve();
    });

    expect(mockRecorder.stop).toHaveBeenCalledTimes(1);
    expect(mockDeleteAsync).toHaveBeenCalledWith('file:///cache/recorded-voice.m4a', { idempotent: true });
  });

  it('aborts offline speech recognition when unmounted mid-offline-recording', async () => {
    mockNetInfoFetch.mockResolvedValueOnce({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });

    const { result, unmount } = await renderHook(() =>
      useVoiceCapture({ unitSystem: 'imperial', speciesList: SPECIES }),
    );

    await act(async () => {
      await result.current.startVoiceCapture();
    });
    expect(result.current.status).toBe('recording_offline');

    await act(async () => {
      unmount();
    });

    expect(mockSpeechAbort).toHaveBeenCalledTimes(1);
  });

  it('recovers cleanly to idle with errorKind if ExpoSpeechRecognitionModule.start throws synchronously', async () => {
    mockNetInfoFetch.mockResolvedValueOnce({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });
    mockSpeechGetSupportedLocales.mockResolvedValueOnce({
      locales: ['bn-IN'],
      installedLocales: [],
    });
    mockSpeechStart.mockImplementationOnce(() => {
      throw new Error('Recognizer unavailable');
    });

    const { result } = await renderHook(() =>
      useVoiceCapture({ unitSystem: 'imperial', speciesList: SPECIES }),
    );

    await act(async () => {
      await result.current.startVoiceCapture();
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.errorKind).toBe('offline_pack_missing');
    expect(Object.keys(speechListeners)).toHaveLength(0);
  });
});
