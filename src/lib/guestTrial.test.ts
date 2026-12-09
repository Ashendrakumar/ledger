import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GUEST_TRIAL_DURATION_MS, guestTrialDaysRemaining, isGuestTrialExpired } from './guestTrial';

describe('guest trial', () => {
  it('allows 30 days from the saved start time and expires at the boundary', () => {
    const startedAt = 1_800_000_000_000;

    assert.equal(isGuestTrialExpired(startedAt, startedAt), false);
    assert.equal(guestTrialDaysRemaining(startedAt, startedAt), 30);
    assert.equal(isGuestTrialExpired(startedAt, startedAt + GUEST_TRIAL_DURATION_MS), true);
    assert.equal(guestTrialDaysRemaining(startedAt, startedAt + GUEST_TRIAL_DURATION_MS), 0);
  });

  it('reports an unset trial start without claiming it has expired', () => {
    assert.equal(isGuestTrialExpired(null), false);
    assert.equal(guestTrialDaysRemaining(null), null);
  });
});
