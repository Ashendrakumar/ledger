import type { Entry, EntryType, Kind, LoanPayment, SavingsContribution } from '@/types';
import { shiftMonth } from './dates';
import { categoryKey } from './categories';

export type EntryFilter = EntryType | 'all' | 'other';

export function matchesEntryFilter(entry: Pick<Entry, 'type' | 'category'>, filter: EntryFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'other') return categoryKey(entry.category) === 'other';
  return entry.type === filter;
}

// Loan/EMI payments are tracked in the loans module; linked expense entries should not affect expense totals.
const isLoanLinkedExpense = (x: Entry) => !!x.loanPaymentId;
const isPaidLoanPayment = (p: LoanPayment) => p.kind === 'actual' || p.kind === 'prepayment';

export const sum = (xs: Entry[]) => xs.reduce((a, x) => a + x.amountPaise, 0);

export const inMonth = (entries: Entry[], month: string, kind: Kind) =>
  entries.filter((x) => x.kind === kind && x.month === month && !isLoanLinkedExpense(x));

export const total = (entries: Entry[], month: string, kind: Kind, type: EntryType) =>
  sum(inMonth(entries, month, kind).filter((x) => x.type === type));

/**
 * Actual savings recorded in the savings module but not posted to the ledger
 * (trackLedger off), so no linked saving entry carries them. These still moved
 * money out of the available balance and must be deducted once.
 */
export function unlinkedSavingsTotal(
  entries: Pick<Entry, 'savingsContributionId'>[],
  contributions: SavingsContribution[],
  uptoMonth?: string,
): number {
  if (!contributions.length) return 0;
  const linked = new Set(
    entries.map((x) => x.savingsContributionId).filter((id): id is string => !!id),
  );
  return contributions
    .filter((c) => c.kind === 'actual' && !linked.has(c.id) && (!uptoMonth || c.month <= uptoMonth))
    .reduce((a, c) => a + Math.max(0, c.amountPaise), 0);
}

/** Balance across all months: income − expenses − savings − paid loan EMIs (actual only). */
export function balance(
  entries: Entry[],
  uptoMonth?: string,
  loanPayments: LoanPayment[] = [],
  savingsContributions: SavingsContribution[] = [],
): number {
  const entryBalance = entries
    .filter((x) => x.kind === 'actual' && (!uptoMonth || x.month <= uptoMonth) && !isLoanLinkedExpense(x))
    .reduce((a, x) => a + (x.type === 'income' ? x.amountPaise : -x.amountPaise), 0);
  const paidEmi = loanPayments
    .filter((p) => isPaidLoanPayment(p) && (!uptoMonth || p.month <= uptoMonth))
    .reduce((a, p) => a + p.amountPaise, 0);
  return entryBalance - paidEmi - unlinkedSavingsTotal(entries, savingsContributions, uptoMonth);
}

export function balanceTrend(
  entries: Entry[],
  endMonth: string,
  count = 6,
  loanPayments: LoanPayment[] = [],
  savingsContributions: SavingsContribution[] = [],
): number[] {
  return Array.from({ length: count }, (_, i) =>
    balance(entries, shiftMonth(endMonth, i - (count - 1)), loanPayments, savingsContributions),
  );
}

export interface CategoryRow {
  category: string;
  planned: number;
  actual: number;
}
export function byCategory(entries: Entry[], month: string, type: EntryType): CategoryRow[] {
  const map = new Map<string, CategoryRow>();
  for (const x of entries) {
    if (x.month !== month || x.type !== type || isLoanLinkedExpense(x)) continue;
    const row = map.get(x.category) ?? { category: x.category, planned: 0, actual: 0 };
    row[x.kind === 'planned' ? 'planned' : 'actual'] += x.amountPaise;
    map.set(x.category, row);
  }
  return [...map.values()].sort((a, b) => Math.max(b.actual, b.planned) - Math.max(a.actual, a.planned));
}

export function monthlyHistory(entries: Entry[], endMonth: string, count = 6) {
  return Array.from({ length: count }, (_, i) => {
    const month = shiftMonth(endMonth, i - (count - 1));
    return {
      month,
      income: total(entries, month, 'actual', 'income'),
      expense: total(entries, month, 'actual', 'expense'),
    };
  });
}
