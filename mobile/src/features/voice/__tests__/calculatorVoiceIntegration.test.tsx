const mockGetRecordingPermissionsAsync = jest.fn();
const mockRequestRecordingPermissionsAsync = jest.fn();
const mockSetAudioModeAsync = jest.fn().mockResolvedValue(undefined);
const mockRecorder = {
  uri: 'file:///cache/voice-integration.m4a',
  prepareToRecordAsync: jest.fn().mockResolvedValue(undefined),
  record: jest.fn(),
  stop: jest.fn().mockResolvedValue(undefined),
};

const mockNetInfoFetch = jest.fn();
const mockDeleteAsync = jest.fn().mockResolvedValue(undefined);

const mockSpeechListeners: Record<string, ((event: unknown) => void) | undefined> = {};
const mockSpeechGetSupportedLocales = jest.fn();
const mockSpeechRequestPermissions = jest.fn();
const mockSpeechStart = jest.fn();
const mockSpeechStop = jest.fn();
const mockSpeechAbort = jest.fn();
const mockTriggerOfflineModelDownload = jest.fn();

const mockListSpecies = jest.fn();
const mockAddItem = jest.fn();
const mockRouterPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockRouterPush }),
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require('react');
    React.useEffect(() => cb(), [cb]);
  },
}));

jest.mock('expo-sqlite', () => ({
  useSQLiteContext: () => ({}),
}));

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    fetch: (...args: unknown[]) => mockNetInfoFetch(...args),
  },
}));

jest.mock('expo-audio', () => ({
  AudioModule: {
    getRecordingPermissionsAsync: (...args: unknown[]) => mockGetRecordingPermissionsAsync(...args),
    requestRecordingPermissionsAsync: (...args: unknown[]) =>
      mockRequestRecordingPermissionsAsync(...args),
  },
  RecordingPresets: { HIGH_QUALITY: {} },
  setAudioModeAsync: (...args: unknown[]) => mockSetAudioModeAsync(...args),
  useAudioRecorder: () => mockRecorder,
}));

jest.mock('expo-file-system/legacy', () => ({
  deleteAsync: (...args: unknown[]) => mockDeleteAsync(...args),
}));

jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    getSupportedLocales: (...args: unknown[]) => mockSpeechGetSupportedLocales(...args),
    requestPermissionsAsync: (...args: unknown[]) => mockSpeechRequestPermissions(...args),
    start: (...args: unknown[]) => mockSpeechStart(...args),
    stop: (...args: unknown[]) => mockSpeechStop(...args),
    abort: (...args: unknown[]) => mockSpeechAbort(...args),
    addListener: (event: string, cb: (payload: unknown) => void) => {
      mockSpeechListeners[event] = cb;
      return {
        remove: jest.fn(() => {
          if (mockSpeechListeners[event] === cb) {
            delete mockSpeechListeners[event];
          }
        }),
      };
    },
    androidTriggerOfflineModelDownload: (...args: unknown[]) =>
      mockTriggerOfflineModelDownload(...args),
  },
}));

jest.mock('../../../db', () => ({
  listSpecies: (...args: unknown[]) => mockListSpecies(...args),
}));

jest.mock('../../../state/LotCartContext', () => ({
  useLotCart: () => ({ addItem: mockAddItem }),
}));

jest.mock('../../../state/SettingsContext', () => ({
  useSettings: () => ({
    language: 'en',
    unitSystem: 'imperial',
    currencyCode: 'INR',
    colors: require('../../../theme').LIGHT_COLORS,
    setLanguage: jest.fn().mockResolvedValue(undefined),
    setUnitSystem: jest.fn().mockResolvedValue(undefined),
  }),
}));

import '../../../i18n';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import CalculatorScreen from '../../../../app/(tabs)/index';

describe('CalculatorScreen voice integration', () => {
  const originalVoiceUrl = process.env['EXPO_PUBLIC_VOICE_API_URL'];
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    for (const key of Object.keys(mockSpeechListeners)) {
      delete mockSpeechListeners[key];
    }
    process.env['EXPO_PUBLIC_VOICE_API_URL'] = 'https://voice.example.com';
    mockListSpecies.mockResolvedValue([
      { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1800, isFavorite: true },
    ]);
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false });
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: false });
    mockNetInfoFetch.mockResolvedValue({
      type: 'wifi',
      isConnected: true,
      isInternetReachable: true,
    });
    mockSpeechRequestPermissions.mockResolvedValue({ granted: true });
    mockSpeechGetSupportedLocales.mockResolvedValue({
      locales: ['bn-IN'],
      installedLocales: ['bn-IN'],
    });
    mockTriggerOfflineModelDownload.mockResolvedValue({ status: 'download_success' });
  });

  afterEach(() => {
    if (originalVoiceUrl === undefined) {
      delete process.env['EXPO_PUBLIC_VOICE_API_URL'];
    } else {
      process.env['EXPO_PUBLIC_VOICE_API_URL'] = originalVoiceUrl;
    }
    global.fetch = originalFetch;
  });

  it('shows permission prompt and opens App Settings when mic permission is denied', async () => {
    const openSettingsSpy = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    try {
      await render(<CalculatorScreen />);
      await fireEvent.press(screen.getByTestId('voice-mic-btn'));

      expect(await screen.findByText(/Microphone permission needed/)).toBeTruthy();
      await fireEvent.press(screen.getByTestId('voice-open-settings-btn'));
      expect(openSettingsSpy).toHaveBeenCalledTimes(1);
    } finally {
      openSettingsSpy.mockRestore();
    }
  });

  it('shows offline banner, opens confirmation sheet, and adds multi-item voice entries to lot cart', async () => {
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: true });
    mockNetInfoFetch.mockResolvedValue({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });
    mockAddItem
      .mockReturnValueOnce({ volumeCft: 13.89 })
      .mockReturnValueOnce({ volumeCft: 1.67 });

    await render(<CalculatorScreen />);
    await fireEvent.press(screen.getByTestId('voice-mic-btn'));

    expect(await screen.findByText(/Offline mode: using device speech recognizer/)).toBeTruthy();

    await act(async () => {
      mockSpeechListeners['result']?.({
        results: [
          {
            transcript:
              'গোল কাঠ লম্বা ১০ ফুট বেড় ৪০ ইঞ্চি ২ পিস এবং চিরাই কাঠ লম্বা ৮ ফুট চওড়া ৫ ইঞ্চি পুরু ২ ইঞ্চি ৩ পিস',
          },
        ],
      });
      mockSpeechListeners['end']?.({});
    });

    expect(await screen.findByText('Confirm Spoken Measurements')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-confirm-btn'));

    expect(mockAddItem).toHaveBeenCalledTimes(2);
    expect(await screen.findByText('Added 15.56 CFT to Lot')).toBeTruthy();
  });

  it('shows API error recovery card and allows switching to offline speech', async () => {
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: true });
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ error: 'RATE_LIMITED' }),
    }) as unknown as typeof fetch;

    await render(<CalculatorScreen />);
    await fireEvent.press(screen.getByTestId('voice-mic-btn'));
    await fireEvent.press(await screen.findByTestId('voice-stop-btn'));

    expect(await screen.findByText(/Daily or minute voice limit reached/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-use-offline-btn'));

    expect(await screen.findByText(/Offline mode: using device speech recognizer/)).toBeTruthy();
  });

  it('shows offline pack missing recovery card with download trigger', async () => {
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: true });
    mockNetInfoFetch.mockResolvedValue({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });
    mockSpeechGetSupportedLocales.mockResolvedValue({
      locales: ['bn-IN'],
      installedLocales: [],
    });

    await render(<CalculatorScreen />);
    await fireEvent.press(screen.getByTestId('voice-mic-btn'));
    expect(await screen.findByTestId('voice-stop-btn')).toBeTruthy();

    await act(async () => {
      mockSpeechListeners['error']?.({ error: 'language-unavailable' });
    });

    expect(await screen.findByText(/Offline Bengali speech pack is missing/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-download-pack-btn'));
    expect(mockTriggerOfflineModelDownload).toHaveBeenCalledWith({ locale: 'bn-IN' });
  });
});
