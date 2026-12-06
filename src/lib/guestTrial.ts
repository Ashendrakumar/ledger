const DAY_MS = 24 * 60 * 60 * 1000;

export const GUEST_TRIAL_DURATION_MS = 30 * DAY_MS;

export function isGuestTrialExpired(startedAt: number | null, now = Date.now()) {
  return startedAt !== null && now >= startedAt + GUEST_TRIAL_DURATION_MS;
}

export function guestTrialDaysRemaining(startedAt: number | null, now = Date.now()) {
  if (startedAt === null) return null;
  return Math.max(0, Math.ceil((startedAt + GUEST_TRIAL_DURATION_MS - now) / DAY_MS));
}
