import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildSuggestedBudgetEntries } from './budgetSuggestion';

describe('buildSuggestedBudgetEntries', () => {
  it('builds the onboarding allocation from monthly income for renters', () => {
    const entries = buildSuggestedBudgetEntries('2026-12', 5_000_000, true);

    assert.equal(entries.length, 9);
    assert.equal(entries.find((entry) => entry.category === 'Rent')?.amountPaise, 750_000);
    assert.equal(entries.find((entry) => entry.category === 'Food')?.amountPaise, 1_350_000);
    assert.equal(entries.reduce((sum, entry) => sum + entry.amountPaise, 0), 5_000_000);
    assert.ok(entries.every((entry) => entry.month === '2026-12' && entry.kind === 'planned'));
  });

  it('omits rent and leaves its share unallocated for homeowners', () => {
    const entries = buildSuggestedBudgetEntries('2026-12', 5_000_000, false);

    assert.equal(entries.length, 8);
    assert.equal(entries.some((entry) => entry.category === 'Rent'), false);
    assert.equal(entries.reduce((sum, entry) => sum + entry.amountPaise, 0), 4_250_000);
  });
});
