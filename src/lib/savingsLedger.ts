import type { Entry, SavingsContribution, SavingsPlan } from '@/types';
import { defaultLedgerCategoryFor } from './savingsProducts';
import { useEntries } from '@/store/entries';
import { useSavings } from '@/store/savings';
import { dateForMonth, todayISO } from './dates';

export interface SaveSavingsPaymentInput {
  plan: SavingsPlan;
  /** 'YYYY-MM' installment month. */
  month: string;
  amountPaise: number;
  /** 'YYYY-MM-DD'; defaults to today inside the installment month. */
  date?: string;
  note?: string;
  /** Whether the cash movement should also appear in the ledger. */
  addToLedger: boolean;
  /** Extra/top-up deposits always insert a new contribution. */
  lumpSum?: boolean;
  /** When set, patches this contribution instead of upserting by month. */
  contributionId?: string;
}

export interface SaveSavingsPaymentResult {
  contribution: SavingsContribution;
  entry?: Entry;
}

/**
 * Records a plan contribution and keeps the linked ledger entry in sync.
 * The contribution is the plan progress; the linked entry is the cash movement —
 * they are never both counted as separate savings totals.
 */
export function saveSavingsPayment(input: SaveSavingsPaymentInput): SaveSavingsPaymentResult {
  const date = input.date ?? dateForMonth(input.month, todayISO());
  const savingsState = useSavings.getState();
  let contribution: SavingsContribution;
  if (input.contributionId) {
    savingsState.updateContribution(input.contributionId, {
      planId: input.plan.id,
      month: input.month,
      amountPaise: input.amountPaise,
      kind: 'actual',
      date,
      note: input.note?.trim() || undefined,
      ...(input.lumpSum ? { lumpSum: true } : {}),
    });
    const updated = useSavings.getState().contributions.find((item) => item.id === input.contributionId);
    if (!updated) throw new Error('Savings contribution not found.');
    contribution = updated;
  } else {
    contribution = savingsState.markContribution({
      planId: input.plan.id,
      month: input.month,
      amountPaise: input.amountPaise,
      kind: 'actual',
      date,
      ...(input.note?.trim() ? { note: input.note.trim() } : {}),
      ...(input.lumpSum ? { lumpSum: true } : {}),
    });
  }

  const entriesState = useEntries.getState();
  const linked = entriesState.entries.find((entry) => entry.savingsContributionId === contribution.id);
  const shouldLink = input.addToLedger && input.plan.trackLedger !== false;

  if (!shouldLink) {
    if (linked) entriesState.remove(linked.id);
    return { contribution };
  }

  const entryData: Omit<Entry, 'id'> = {
    kind: 'actual',
    type: 'saving',
    amountPaise: Math.max(0, Math.round(input.amountPaise)),
    category: input.plan.ledgerCategory?.trim() || defaultLedgerCategoryFor(input.plan.type),
    month: input.month,
    date,
    note: input.note?.trim() || input.plan.name,
    savingsContributionId: contribution.id,
  };

  if (linked) {
    entriesState.update(linked.id, entryData);
    return { contribution, entry: { ...linked, ...entryData, id: linked.id } };
  }
  entriesState.add(entryData);
  const created = useEntries.getState().entries.find((entry) => entry.savingsContributionId === contribution.id);
  return { contribution, ...(created ? { entry: created } : {}) };
}

/** Removes a contribution and any ledger entry linked to it. */
export function deleteSavingsPayment(contribution: SavingsContribution): void {
  useSavings.getState().removeContribution(contribution.id);
  useEntries.getState().removeSavingsContributionEntries([contribution.id]);
}

/** Removes a plan, all its contributions, and all linked ledger entries. */
export function deleteSavingsPlan(planId: string): { contributions: number; entries: number } {
  const contributionIds = useSavings
    .getState()
    .contributions.filter((item) => item.planId === planId)
    .map((item) => item.id);
  const entryCount = useEntries
    .getState()
    .entries.filter((entry) => entry.savingsContributionId && contributionIds.includes(entry.savingsContributionId))
    .length;
  if (contributionIds.length) useEntries.getState().removeSavingsContributionEntries(contributionIds);
  useSavings.getState().remove(planId);
  return { contributions: contributionIds.length, entries: entryCount };
}

/** Removes every savings-linked ledger entry (account deletion / data reset). */
export function clearSavingsLedgerEntries(): void {
  const contributionIds = new Set(useSavings.getState().contributions.map((item) => item.id));
  if (!contributionIds.size) return;
  useEntries.getState().removeSavingsContributionEntries([...contributionIds]);
}
