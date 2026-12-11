import { formatINR } from './money';
import type { LoanScheduleRow } from './emi';

/** Notification content for an EMI reminder; amounts are omitted when the setting is on. */
export function emiReminderContent(
  loanName: string,
  loanId: string,
  row: Pick<LoanScheduleRow, 'emi'>,
  daysBefore: number,
  hideAmounts: boolean,
): { title: string; body: string; data: { type: 'emi'; loanId: string } } {
  const amount = hideAmounts ? 'EMI' : `EMI ${formatINR(row.emi)}`;
  return {
    title: `${loanName} EMI`,
    body: daysBefore === 0 ? `${amount} due today.` : `${amount} due in ${daysBefore} days.`,
    data: { type: 'emi', loanId },
  };
}

/** Notification content for a savings installment reminder; amounts are omitted when the setting is on. */
export function savingsReminderContent(
  planName: string,
  planId: string,
  row: { scheduledPaise: number },
  daysBefore: number,
  hideAmounts: boolean,
): { title: string; body: string; data: { type: 'savings'; planId: string } } {
  const amount = hideAmounts ? 'Savings installment' : `Savings installment ${formatINR(row.scheduledPaise)}`;
  return {
    title: `${planName} installment`,
    body: daysBefore === 0 ? `${amount} due today.` : `${amount} due in ${daysBefore} days.`,
    data: { type: 'savings', planId },
  };
}
