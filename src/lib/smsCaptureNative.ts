import { Linking, PermissionsAndroid, Platform } from 'react-native';
import { BANK_SENDER_HINTS, isSmsReceivedInMonth, matchSmsCapture, parseBankSms } from './smsCapture';
import type { Entry, Loan, LoanPayment } from '@/types';
import { isSmsCaptureNativeAvailable, readBankMessages } from '../../modules/ledger-sms-capture';

const SMS_CAPTURE_FETCH_ENABLED = false;

export type SmsPermissionResult = 'granted' | 'denied' | 'blocked' | 'unavailable' | 'unsupported';

export async function hasSmsReadPermission(): Promise<boolean> {
  if (Platform.OS !== 'android' || !isSmsCaptureNativeAvailable) return false;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
}

export async function requestSmsReadPermission(): Promise<SmsPermissionResult> {
  if (Platform.OS !== 'android') return 'unsupported';
  if (!isSmsCaptureNativeAvailable) return 'unavailable';
  if (await hasSmsReadPermission()) return 'granted';
  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_SMS, {
    title: 'Allow Ledger to read bank alerts?',
    message: 'Ledger checks only known bank and UPI sender IDs. Message text is parsed on this phone and is never saved or uploaded.',
    buttonPositive: 'Allow',
    buttonNegative: 'Not now',
    buttonNeutral: 'Ask later',
  });
  if (result === PermissionsAndroid.RESULTS.GRANTED) return 'granted';
  if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return 'blocked';
  return 'denied';
}

export async function openSmsPermissionSettings(): Promise<void> {
  await Linking.openSettings();
}

export async function scanBankMessages(entries: Entry[], loans: Loan[], payments: LoanPayment[], month: string) {
  if (!SMS_CAPTURE_FETCH_ENABLED) throw new Error('SMS capture is temporarily paused.');

  if (Platform.OS !== 'android') throw new Error('SMS capture is available on Android only.');
  if (!isSmsCaptureNativeAvailable) throw new Error('Install the Ledger Android development build to scan messages.');
  if (!(await hasSmsReadPermission())) throw new Error('Allow SMS access in Settings before scanning.');

  const [year, monthNumber] = month.split('-').map(Number);
  const sinceTimestamp = new Date(year, monthNumber - 1, 1).getTime();
  const untilTimestamp = new Date(year, monthNumber, 1).getTime();
  const messages = await readBankMessages([...BANK_SENDER_HINTS], sinceTimestamp, untilTimestamp);
  return messages.flatMap((message) => {
    if (!isSmsReceivedInMonth(message.receivedAt, month)) return [];
    const parsed = parseBankSms(message.body, message.receivedAt, message.messageIdHash);
    if (!parsed) return [];
    return [{ ...parsed, match: matchSmsCapture(parsed, entries, loans, payments) }];
  });
}
