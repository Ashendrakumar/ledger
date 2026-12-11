import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Notifications } from '@/lib/notifications';
import type { Loan, LoanPayment, SavingsContribution, SavingsPlan } from '@/types';
import { getLoanOverview, dueDayOf } from './emi';

import { monthKey, shiftMonth } from './dates';
import { router } from 'expo-router';
import { useLoans } from '@/store/loans';
import { useSavings } from '@/store/savings';
import { useSettings } from '@/store/settings';
import { emiReminderContent, savingsReminderContent } from './reminderContent';
import { buildSavingsSchedule, dueDayOf as savingsDueDayOf, getSavingsOverview } from './savings';

const IDS_KEY = 'ledger.emiReminderIds';
const SAVINGS_IDS_KEY = 'ledger.savingsReminderIds';
const HOUR = 9;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestEmiReminderPermission(): Promise<boolean> {
  try {
    const res = await Notifications.requestPermissionsAsync();
    return !!res.granted;
  } catch {
    return false;
  }
}

async function getStoredIds(key: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    const ids = raw ? (JSON.parse(raw) as string[]) : [];
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

async function setStoredIds(key: string, ids: string[]) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(ids));
  } catch {
    /* storage unavailable — worst case a stale id lingers, it is still cancelled on the next sync */
  }
}

async function cancelIds(ids: string[]) {
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
}

/**
 * Idempotent reminder sync. Cancels every EMI reminder we previously scheduled,
 * then re-creates due/pre-due notifications for unsettled installments in the
 * current and next month. No-ops safely when permission is missing, the module
 * is unavailable (Expo Go) or reminders are disabled.
 */
export async function syncEmiReminders(loans: Loan[], payments: LoanPayment[]): Promise<void> {
  if (Platform.OS === 'web') return;
  const stale = await getStoredIds(IDS_KEY);
  await cancelIds(stale);
  if (!useSettings.getState().billReminders) {
    await setStoredIds(IDS_KEY, []);
    return;
  }
  let granted = false;
  try {
    const res = await Notifications.getPermissionsAsync();
    granted = !!res.granted;
  } catch {
    granted = false;
  }
  if (!granted) {
    await setStoredIds(IDS_KEY, []);
    return;
  }

  const hide = useSettings.getState().hideAmounts;
  const now = new Date();
  const months = [monthKey(now), shiftMonth(monthKey(now), 1)];
  const newIds: string[] = [];

  for (const loan of loans) {
    const ov = getLoanOverview(loan, payments, now);
    const dueDay = dueDayOf(loan);
    for (const m of months) {
      const row = ov.rowFor(m);
      if (!row || row.paid) continue;
      const [y, mm] = m.split('-').map(Number);
      const dueDate = new Date(y, mm - 1, dueDay, HOUR, 0, 0, 0);
      for (const daysBefore of [3, 0] as const) {
        const fire = new Date(dueDate);
        fire.setDate(fire.getDate() - daysBefore);
        if (fire.getTime() <= now.getTime()) continue;
        try {
          const id = await Notifications.scheduleNotificationAsync({
            content: emiReminderContent(loan.name, loan.id, row, daysBefore, hide),
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fire },
          });
          newIds.push(id);
        } catch {
          /* scheduling unavailable (e.g. Expo Go) — badge UI still works */
        }
      }
    }
  }
  await setStoredIds(IDS_KEY, newIds);
}

/**
 * Idempotent savings reminder sync. Mirrors EMI reminders: clears the previous
 * batch, then schedules pre-due and due-day notifications for unpaid installments
 * in the current and next month. Skips plans that opted out and no-ops without
 * notification permission.
 */
export async function syncSavingsReminders(plans: SavingsPlan[], contributions: SavingsContribution[]): Promise<void> {
  if (Platform.OS === 'web') return;
  const stale = await getStoredIds(SAVINGS_IDS_KEY);
  await cancelIds(stale);
  if (!useSettings.getState().billReminders) {
    await setStoredIds(SAVINGS_IDS_KEY, []);
    return;
  }
  let granted = false;
  try {
    const res = await Notifications.getPermissionsAsync();
    granted = !!res.granted;
  } catch {
    granted = false;
  }
  if (!granted) {
    await setStoredIds(SAVINGS_IDS_KEY, []);
    return;
  }

  const hide = useSettings.getState().hideAmounts;
  const now = new Date();
  const months = [monthKey(now), shiftMonth(monthKey(now), 1)];
  const newIds: string[] = [];

  for (const plan of plans) {
    if (plan.status !== 'active' || plan.remindersEnabled === false) continue;
    const overview = getSavingsOverview(plan, contributions, now);
    if (overview.displayStatus !== 'active') continue;
    const schedule = buildSavingsSchedule(plan, contributions, now);
    const dueDay = savingsDueDayOf(plan);
    for (const month of months) {
      const row = schedule.find((item) => item.month === month);
      if (!row || row.scheduledPaise <= 0 || row.status === 'paid' || row.status === 'planned') continue;
      const [y, mm] = month.split('-').map(Number);
      const dueDate = new Date(y, mm - 1, dueDay, HOUR, 0, 0, 0);
      for (const daysBefore of [3, 0] as const) {
        const fire = new Date(dueDate);
        fire.setDate(fire.getDate() - daysBefore);
        if (fire.getTime() <= now.getTime()) continue;
        try {
          const id = await Notifications.scheduleNotificationAsync({
            content: savingsReminderContent(plan.name, plan.id, row, daysBefore, hide),
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fire },
          });
          newIds.push(id);
        } catch {
          /* scheduling unavailable (e.g. Expo Go) */
        }
      }
    }
  }
  await setStoredIds(SAVINGS_IDS_KEY, newIds);
}

/** Subscribes to loan/payment/settings changes and re-syncs reminders (debounced). Call once at root. */
export function initEmiReminderSync(): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const run = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      syncEmiReminders(useLoans.getState().loans, useLoans.getState().payments).catch(() => {});
    }, 400);
  };
  const unsubLoans = useLoans.subscribe(run);
  const unsubSettings = useSettings.subscribe(run);
  run();
  const tap = Notifications.addNotificationResponseReceivedListener((resp: { notification: { request: { content: { data?: unknown } } } }) => {
    const data = resp.notification.request.content.data as { type?: string; loanId?: string };
    if (data?.type === 'emi' && data.loanId) {
      router.push({ pathname: '/loan/[id]', params: { id: data.loanId } });
    }
  });
  return () => {
    tap.remove();
    unsubLoans();
    unsubSettings();
    if (timer) clearTimeout(timer);
  };
}

/** Subscribes to savings/settings changes and re-syncs installment reminders. Call once at root. */
export function initSavingsReminderSync(): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const run = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      syncSavingsReminders(useSavings.getState().plans, useSavings.getState().contributions).catch(() => {});
    }, 400);
  };
  const unsubSavings = useSavings.subscribe(run);
  const unsubSettings = useSettings.subscribe(run);
  run();
  const tap = Notifications.addNotificationResponseReceivedListener((resp: { notification: { request: { content: { data?: unknown } } } }) => {
    const data = resp.notification.request.content.data as { type?: string; planId?: string };
    if (data?.type === 'savings' && data.planId) {
      router.push({ pathname: '/savings/[id]', params: { id: data.planId } });
    }
  });
  return () => {
    tap.remove();
    unsubSavings();
    unsubSettings();
    if (timer) clearTimeout(timer);
  };
}
