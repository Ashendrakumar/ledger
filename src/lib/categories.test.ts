import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getCategoryOptions, getCategoryRecords } from './categories';

describe('getCategoryOptions', () => {
  it('keeps defaults, adds custom categories, and hides deleted custom categories without removing history', () => {
    const entries = [
      { type: 'expense' as const, category: 'Coffee' },
      { type: 'expense' as const, category: 'Old name' },
      { type: 'income' as const, category: 'Bonus' },
    ];

    assert.deepEqual(
      getCategoryOptions('expense', entries, [{ name: 'Travel', parentCategory: 'Food' }], ['Old name']),
      ['Rent', 'Food', 'Transport', 'Bills', 'Shopping', 'Health', 'Travel', 'Coffee'],
    );
    assert.equal(
      getCategoryRecords('expense', entries, [{ name: 'Travel', parentCategory: 'Food' }], ['Old name'])
        .find((category) => category.name === 'Travel')?.parentCategory,
      'Food',
    );
  });

  it('keeps the selected historical category available while editing an entry', () => {
    const options = getCategoryOptions('expense', [], [], ['Coffee'], 'Coffee');

    assert.ok(options.includes('Coffee'));
  });
});
