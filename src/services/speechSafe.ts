import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useEffect } from 'react';
import { Platform } from 'react-native';

const isExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  Constants.appOwnership === 'expo';

let nativeMod: any = null;

if (!isExpoGo && Platform.OS !== 'web') {
  try {
    const pkg = require('expo-speech-recognition');
    nativeMod = pkg?.ExpoSpeechRecognitionModule || null;
  } catch {
    nativeMod = null;
  }
}

export const ExpoSpeechRecognitionModule = nativeMod || {
  isUnavailable: true,
  requestPermissionsAsync: async () => ({ granted: false }),
  start: () => {},
  stop: () => {},
  abort: () => {},
  addListener: () => ({ remove: () => {} }),
};

export function useSpeechRecognitionEvent(
  eventName: string,
  listener: (event: any) => void
) {
  useEffect(() => {
    if (!nativeMod || typeof nativeMod.addListener !== 'function') {
      return;
    }

    const subscription = nativeMod.addListener(eventName, listener);
    return () => {
      subscription?.remove?.();
    };
  }, [eventName, listener]);
}