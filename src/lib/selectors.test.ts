import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { balance, matchesEntryFilter, unlinkedSavingsTotal } from './selectors';
import type { Entry, SavingsContribution } from '@/types';

describe('matchesEntryFilter', () => {
  it('filters Other by category across transaction types', () => {
    assert.equal(matchesEntryFilter({ type: 'income', category: 'Other' }, 'other'), true);
    assert.equal(matchesEntryFilter({ type: 'expense', category: 'Rent' }, 'other'), false);
    assert.equal(matchesEntryFilter({ type: 'saving', category: ' other ' }, 'other'), true);
  });

  it('keeps existing type and all filters intact', () => {
    const entry = { type: 'expense' as const, category: 'Food' };

    assert.equal(matchesEntryFilter(entry, 'expense'), true);
    assert.equal(matchesEntryFilter(entry, 'income'), false);
    assert.equal(matchesEntryFilter(entry, 'all'), true);
  });
});

const contribution = (overrides: Partial<SavingsContribution>): SavingsContribution => ({
  id: 'c1',
  planId: 'p1',
  month: '2026-01',
  amountPaise: 0,
  kind: 'actual',
  ...overrides,
});

const savingEntry = (overrides: Partial<Entry>): Entry => ({
  id: 'e1',
  kind: 'actual',
  type: 'saving',
  amountPaise: 0,
  category: 'Savings',
  month: '2026-01',
  ...overrides,
});

describe('unlinkedSavingsTotal', () => {
  it('counts only actual contributions without a linked ledger entry', () => {
    const entries = [savingEntry({ id: 'e1', amountPaise: 5_000, savingsContributionId: 'c1' })];
    const contributions = [
      contribution({ id: 'c1', amountPaise: 5_000 }),
      contribution({ id: 'c2', amountPaise: 2_500 }),
      contribution({ id: 'c3', amountPaise: 9_000, kind: 'planned' }),
    ];

    assert.equal(unlinkedSavingsTotal(entries, contributions), 2_500);
  });

  it('respects the uptoMonth cutoff', () => {
    const contributions = [
      contribution({ id: 'c1', month: '2026-01', amountPaise: 1_000 }),
      contribution({ id: 'c2', month: '2026-03', amountPaise: 2_000 }),
    ];

    assert.equal(unlinkedSavingsTotal([], contributions, '2026-02'), 1_000);
  });

  it('treats a contribution as unlinked once its ledger entry is gone', () => {
    assert.equal(unlinkedSavingsTotal([], [contribution({ amountPaise: 3_000 })]), 3_000);
  });
});

describe('balance', () => {
  it('deducts recorded savings that never reached the ledger', () => {
    const entries: Entry[] = [
      { ...savingEntry({}), id: 'income', type: 'income', amountPaise: 100_000 },
      { ...savingEntry({}), id: 'expense', type: 'expense', amountPaise: 20_000 },
      savingEntry({ id: 'linked', amountPaise: 10_000, savingsContributionId: 'c1' }),
    ];
    const contributions = [
      contribution({ id: 'c1', amountPaise: 10_000 }),
      contribution({ id: 'c2', amountPaise: 15_000 }),
    ];

    // 100k − 20k − 10k (linked entry) − 15k (unlinked contribution)
    assert.equal(balance(entries, undefined, [], contributions), 55_000);
    assert.equal(balance(entries), 70_000);
  });
});
