import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { matchesEntryFilter } from './selectors';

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
