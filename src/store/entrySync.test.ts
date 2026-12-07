import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { useEntrySync } from './entrySync';

const userId = 'entry-sync-test-user';

afterEach(() => {
  useEntrySync.getState().clearUser(userId);
});

describe('entry sync status', () => {
  it('tracks pending entries per account and clears acknowledged entries', () => {
    const sync = useEntrySync.getState();
    sync.setPendingEntryIds(userId, ['entry-1', 'entry-1', 'entry-2']);

    assert.deepEqual(useEntrySync.getState().pendingEntryIdsByUser[userId], ['entry-1', 'entry-2']);

    useEntrySync.getState().markSynced(userId, 'entry-1');
    assert.deepEqual(useEntrySync.getState().pendingEntryIdsByUser[userId], ['entry-2']);

    useEntrySync.getState().markPending(userId, 'entry-3');
    assert.deepEqual(useEntrySync.getState().pendingEntryIdsByUser[userId], ['entry-2', 'entry-3']);
  });
});
