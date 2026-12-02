import NetInfo from '@react-native-community/netinfo';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';

/** Checks via NetInfo whether the device currently has an active internet-capable connection. */
export async function checkIsOnline(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return Boolean(state.isConnected) && state.isInternetReachable !== false;
  } catch {
    return false;
  }
}

/** Checks whether an on-device Bengali speech recognition pack is installed. */
export async function checkOfflineBengaliSupport(): Promise<{ installed: boolean; locale: string }> {
  try {
    const res = await ExpoSpeechRecognitionModule.getSupportedLocales({
      androidRecognitionServicePackage: 'com.google.android.as',
    });
    const installedSet = new Set(res.installedLocales);
    if (installedSet.has('bn-IN')) {
      return { installed: true, locale: 'bn-IN' };
    }
    if (installedSet.has('bn-BD')) {
      return { installed: true, locale: 'bn-BD' };
    }
    const supportedLocale = res.locales.includes('bn-BD') ? 'bn-BD' : 'bn-IN';
    return { installed: false, locale: supportedLocale };
  } catch {
    return { installed: false, locale: 'bn-IN' };
  }
}

/** Prompts Android to download the offline Bengali speech recognition model for the given locale. */
export async function triggerBengaliOfflineDownload(locale = 'bn-IN'): Promise<boolean> {
  try {
    await ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({ locale });
    return true;
  } catch {
    return false;
  }
}
