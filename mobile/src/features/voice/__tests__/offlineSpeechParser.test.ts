jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    getSupportedLocales: jest.fn(),
    requestPermissionsAsync: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
    addListener: jest.fn(),
    androidTriggerOfflineModelDownload: jest.fn(),
  },
}));

import NetInfo from '@react-native-community/netinfo';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import {
  checkIsOnline,
  checkOfflineBengaliSupport,
  triggerBengaliOfflineDownload,
} from '../offlineSpeechParser';

describe('offlineSpeechParser & NetInfo connectivity check', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('detects offline network state quickly via NetInfo.fetch', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValueOnce({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });
    expect(await checkIsOnline()).toBe(false);

    (NetInfo.fetch as jest.Mock).mockResolvedValueOnce({
      type: 'wifi',
      isConnected: true,
      isInternetReachable: true,
    });
    expect(await checkIsOnline()).toBe(true);

    (NetInfo.fetch as jest.Mock).mockRejectedValueOnce(new Error('netinfo failure'));
    expect(await checkIsOnline()).toBe(false);
  });

  it('checks installed on-device Bengali locales and triggers offline pack download', async () => {
    (ExpoSpeechRecognitionModule.getSupportedLocales as jest.Mock).mockResolvedValueOnce({
      locales: ['bn-IN', 'en-IN'],
      installedLocales: ['bn-IN'],
    });

    await expect(checkOfflineBengaliSupport()).resolves.toEqual({
      installed: true,
      locale: 'bn-IN',
    });

    (ExpoSpeechRecognitionModule.getSupportedLocales as jest.Mock).mockResolvedValueOnce({
      locales: ['bn-BD', 'en-IN'],
      installedLocales: ['bn-BD'],
    });

    await expect(checkOfflineBengaliSupport()).resolves.toEqual({
      installed: true,
      locale: 'bn-BD',
    });

    (ExpoSpeechRecognitionModule.getSupportedLocales as jest.Mock).mockResolvedValueOnce({
      locales: ['bn-IN', 'en-IN'],
      installedLocales: ['en-IN'],
    });

    await expect(checkOfflineBengaliSupport()).resolves.toEqual({
      installed: false,
      locale: 'bn-IN',
    });

    (ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload as jest.Mock).mockResolvedValueOnce({
      status: 'download_success',
      message: 'ok',
    });
    await expect(triggerBengaliOfflineDownload('bn-IN')).resolves.toBe(true);
    expect(ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload).toHaveBeenCalledWith({
      locale: 'bn-IN',
    });

    (ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload as jest.Mock).mockRejectedValueOnce(
      new Error('unsupported'),
    );
    await expect(triggerBengaliOfflineDownload('bn-IN')).resolves.toBe(false);
  });
});
