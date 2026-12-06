import type { Entry } from '@/types';

export const STARTER_BUDGET_LINES = [
  { name: 'Rent & home', category: 'Rent', share: 0.15, icon: 'home' as const },
  { name: 'Food & groceries', category: 'Food', share: 0.27, icon: 'coffee' as const },
  { name: 'Travel & transport', category: 'Transport', share: 0.08, icon: 'truck' as const },
  { name: 'Bills & recharge', category: 'Bills', share: 0.11, icon: 'zap' as const },
  { name: 'Health', category: 'Health', share: 0.06, icon: 'heart' as const },
  { name: 'Shopping & personal', category: 'Shopping', share: 0.13, icon: 'shopping-bag' as const },
  { name: 'Emergency fund', category: 'Emergency fund', share: 0.10, type: 'saving' as const, icon: 'shield' as const },
  { name: 'Investment', category: 'Investment', share: 0.07, type: 'saving' as const, icon: 'trending-up' as const },
  { name: 'Goals', category: 'Goals', share: 0.03, type: 'saving' as const, icon: 'flag' as const },
];

export type Housing = 'renting' | 'own';

export function buildSuggestedBudgetEntries(
  month: string,
  incomePaise: number,
  includeRent: boolean,
): Omit<Entry, 'id'>[] {
  const incomeRupees = Math.round(incomePaise / 100);
  return STARTER_BUDGET_LINES
    .filter((line) => includeRent || line.category !== 'Rent')
    .map((line) => ({
      kind: 'planned',
      type: line.type ?? 'expense',
      amountPaise: Math.round(incomeRupees * line.share) * 100,
      category: line.category,
      month,
    }));
}
