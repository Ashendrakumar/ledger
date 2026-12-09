import AsyncStorage from '@react-native-async-storage/async-storage';

export const WIDGET_PRIVACY_LOCK_KEY = 'ledger.widget-privacy-locked';

export async function setWidgetPrivacyLocked(locked: boolean): Promise<void> {
  await AsyncStorage.setItem(WIDGET_PRIVACY_LOCK_KEY, locked ? '1' : '0');
}

export async function getWidgetPrivacyLocked(): Promise<boolean> {
  return (await AsyncStorage.getItem(WIDGET_PRIVACY_LOCK_KEY)) === '1';
}
