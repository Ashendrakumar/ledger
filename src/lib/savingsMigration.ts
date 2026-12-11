import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Goal, SavingsPlan } from '@/types';
import { monthKey } from './dates';
import { useSavings } from '@/store/savings';

const LEGACY_GOALS_KEY = 'ledger.goals';
const MIGRATION_KEY = 'ledger.savings-migrated';

async function waitForSavingsHydration() {
  if (useSavings.persist.hasHydrated()) return;
  await new Promise<void>((resolve) => {
    const unsubscribe = useSavings.persist.onFinishHydration(() => {
      unsubscribe();
      resolve();
    });
  });
}

function goalToPlan(goal: Goal, today: Date): SavingsPlan {
  return {
    id: goal.id,
    name: goal.name,
    type: 'goal',
    startMonth: monthKey(today),
    principalPaise: Math.max(0, Math.round(goal.savedPaise)),
    contributionPaise: 0,
    frequency: 'monthly',
    targetMonth: goal.targetMonth,
    targetPaise: Math.max(0, Math.round(goal.targetPaise)),
    annualRatePct: 0,
    compounding: 'none',
    trackLedger: false,
    remindersEnabled: false,
    status: goal.savedPaise >= goal.targetPaise ? 'completed' : 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Converts the legacy Goals store into savings plans exactly once.
 * The old `ledger.goals` blob is removed after a successful import.
 */
export async function migrateLegacyGoals(): Promise<{ imported: number }> {
  await waitForSavingsHydration();
  if ((await AsyncStorage.getItem(MIGRATION_KEY)) === '1') return { imported: 0 };

  let goals: Goal[] = [];
  try {
    const raw = await AsyncStorage.getItem(LEGACY_GOALS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: { goals?: unknown } };
      const rows = Array.isArray(parsed.state?.goals) ? (parsed.state.goals as Goal[]) : [];
      goals = rows.filter(
        (goal) =>
          goal &&
          typeof goal.id === 'string' &&
          typeof goal.name === 'string' &&
          Number.isFinite(goal.targetPaise) &&
          Number.isFinite(goal.savedPaise) &&
          /^\d{4}-(0[1-9]|1[0-2])$/.test(String(goal.targetMonth)),
      );
    }
  } catch {
    goals = [];
  }

  if (goals.length) {
    const today = new Date();
    const existingIds = new Set(useSavings.getState().plans.map((plan) => plan.id));
    const imported = goals
      .filter((goal) => !existingIds.has(goal.id))
      .map((goal) => goalToPlan(goal, today));
    if (imported.length) {
      useSavings.setState((state) => ({ plans: [...state.plans, ...imported] }));
    }
  }

  await AsyncStorage.setItem(MIGRATION_KEY, '1');
  await AsyncStorage.removeItem(LEGACY_GOALS_KEY).catch(() => {});
  return { imported: goals.length };
}
