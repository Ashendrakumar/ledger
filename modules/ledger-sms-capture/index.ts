import { requireOptionalNativeModule } from 'expo-modules-core';

export interface BankSmsMessage {
  messageIdHash: string;
  body: string;
  receivedAt: number;
}

interface LedgerSmsCaptureNativeModule {
  readBankMessages(senderHints: string[], sinceTimestamp: number, untilTimestamp: number): Promise<BankSmsMessage[]>;
  isDeviceLocked(): Promise<boolean>;
}

const nativeModule = requireOptionalNativeModule<LedgerSmsCaptureNativeModule>('LedgerSmsCapture');

export const isSmsCaptureNativeAvailable = nativeModule !== null;

export async function readBankMessages(senderHints: string[], sinceTimestamp: number, untilTimestamp: number): Promise<BankSmsMessage[]> {
  if (!nativeModule) throw new Error('SMS capture requires the Ledger Android development build.');
  return nativeModule.readBankMessages(senderHints, sinceTimestamp, untilTimestamp);
}

export async function isDeviceLocked(): Promise<boolean> {
  if (!nativeModule) return true;
  try {
    return await nativeModule.isDeviceLocked();
  } catch {
    return true;
  }
}
