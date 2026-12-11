import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  SavingsCompounding,
  SavingsContribution,
  SavingsContributionKind,
  SavingsFrequency,
  SavingsPlan,
  SavingsPlanStatus,
  SavingsType,
} from '@/types';
import { storage } from './persist';

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const TYPES: SavingsType[] = ['sip', 'rd', 'fd', 'ppf', 'nps', 'goal'];
const FREQUENCIES: SavingsFrequency[] = ['monthly', 'quarterly', 'half-yearly', 'yearly', 'one-time'];
const COMPOUNDINGS: SavingsCompounding[] = ['monthly', 'quarterly', 'half-yearly', 'yearly', 'simple', 'none'];
const STATUSES: SavingsPlanStatus[] = ['active', 'paused', 'completed'];
const KINDS: SavingsContributionKind[] = ['actual', 'planned'];

const finite = (value: unknown, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const text = (value: unknown, maxLength = 500) => String(value ?? '').trim().slice(0, maxLength);

/** Repairs a persisted savings blob: drops invalid rows and clamps every value. */
export function migrateSavingsState(persisted: unknown): { plans: SavingsPlan[]; contributions: SavingsContribution[] } {
  const state = (persisted ?? {}) as { plans?: unknown; contributions?: unknown };
  const rawPlans = Array.isArray(state.plans) ? (state.plans as Record<string, unknown>[]) : [];
  const plans: SavingsPlan[] = [];
  for (const raw of rawPlans) {
    const id = text(raw.id, 100);
    const name = text(raw.name, 80);
    const type = TYPES.includes(raw.type as SavingsType) ? (raw.type as SavingsType) : null;
    const startMonth = String(raw.startMonth ?? '');
    if (!id || !name || !type || !MONTH_RE.test(startMonth)) continue;
    const frequency = FREQUENCIES.includes(raw.frequency as SavingsFrequency)
      ? (raw.frequency as SavingsFrequency)
      : 'monthly';
    const compounding = COMPOUNDINGS.includes(raw.compounding as SavingsCompounding)
      ? (raw.compounding as SavingsCompounding)
      : 'none';
    const status = STATUSES.includes(raw.status as SavingsPlanStatus)
      ? (raw.status as SavingsPlanStatus)
      : 'active';
    const tenureMonths = raw.tenureMonths === undefined
      ? undefined
      : clamp(Math.round(finite(raw.tenureMonths)), 1, 600);
    const targetMonth = raw.targetMonth !== undefined && MONTH_RE.test(String(raw.targetMonth))
      ? String(raw.targetMonth)
      : undefined;
    const dueDay = raw.dueDay === undefined ? undefined : clamp(Math.round(finite(raw.dueDay, 5)), 1, 31);
    plans.push({
      id,
      name,
      type,
      ...(raw.purpose ? { purpose: text(raw.purpose, 120) } : {}),
      ...(raw.institution ? { institution: text(raw.institution, 120) } : {}),
      ...(raw.ledgerCategory ? { ledgerCategory: text(raw.ledgerCategory, 80) } : {}),
      ...(raw.note ? { note: text(raw.note) } : {}),
      startMonth,
      principalPaise: Math.max(0, Math.round(finite(raw.principalPaise))),
      contributionPaise: Math.max(0, Math.round(finite(raw.contributionPaise))),
      frequency,
      ...(tenureMonths ? { tenureMonths } : {}),
      ...(targetMonth ? { targetMonth } : {}),
      ...(raw.targetPaise !== undefined ? { targetPaise: Math.max(0, Math.round(finite(raw.targetPaise))) } : {}),
      annualRatePct: clamp(finite(raw.annualRatePct), 0, 100),
      compounding,
      ...(dueDay ? { dueDay } : {}),
      remindersEnabled: raw.remindersEnabled !== false,
      trackLedger: raw.trackLedger !== false,
      status,
      ...(raw.createdAt ? { createdAt: text(raw.createdAt, 40) } : {}),
      ...(raw.updatedAt ? { updatedAt: text(raw.updatedAt, 40) } : {}),
    });
  }

  const planIds = new Set(plans.map((plan) => plan.id));
  const rawContributions = Array.isArray(state.contributions) ? (state.contributions as Record<string, unknown>[]) : [];
  const contributions: SavingsContribution[] = [];
  for (const raw of rawContributions) {
    const id = text(raw.id, 100);
    const planId = text(raw.planId, 100);
    const month = String(raw.month ?? '');
    if (!id || !planIds.has(planId) || !MONTH_RE.test(month)) continue;
    const kind = KINDS.includes(raw.kind as SavingsContributionKind) ? (raw.kind as SavingsContributionKind) : 'actual';
    contributions.push({
      id,
      planId,
      month,
      amountPaise: Math.max(0, Math.round(finite(raw.amountPaise))),
      kind,
      ...(raw.date ? { date: text(raw.date, 10) } : {}),
      ...(raw.note ? { note: text(raw.note) } : {}),
      ...(raw.lumpSum ? { lumpSum: true } : {}),
    });
  }
  return { plans, contributions };
}

interface SavingsState {
  plans: SavingsPlan[];
  contributions: SavingsContribution[];
  add: (plan: Omit<SavingsPlan, 'id'>) => SavingsPlan;
  updatePlan: (id: string, patch: Partial<Omit<SavingsPlan, 'id'>>) => void;
  remove: (id: string) => void;
  setStatus: (id: string, status: SavingsPlanStatus) => void;
  /** Creates or updates the contribution recorded for a plan month. */
  markContribution: (input: {
    planId: string;
    month: string;
    amountPaise: number;
    kind: SavingsContributionKind;
    date?: string;
    note?: string;
    lumpSum?: boolean;
  }) => SavingsContribution;
  /** Patches an existing contribution in place (used when editing any row, including lump sums). */
  updateContribution: (id: string, patch: Partial<Omit<SavingsContribution, 'id'>>) => void;
  removeContribution: (id: string) => void;
}

export const useSavings = create<SavingsState>()(
  persist(
    (set, get) => ({
      plans: [],
      contributions: [],
      add: (input) => {
        const now = new Date().toISOString();
        const plan: SavingsPlan = {
          ...input,
          id: uid(),
          name: input.name.trim(),
          status: input.status ?? 'active',
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({ plans: [...state.plans, plan] }));
        return plan;
      },
      updatePlan: (id, patch) =>
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === id
              ? { ...plan, ...patch, id, updatedAt: new Date().toISOString() }
              : plan,
          ),
        })),
      remove: (id) =>
        set((state) => ({
          plans: state.plans.filter((plan) => plan.id !== id),
          contributions: state.contributions.filter((contribution) => contribution.planId !== id),
        })),
      setStatus: (id, status) =>
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id === id ? { ...plan, status, updatedAt: new Date().toISOString() } : plan,
          ),
        })),
      markContribution: (input) => {
        // Scheduled contributions upsert per plan+month+kind; lump sums always insert.
        const existing = input.lumpSum
          ? undefined
          : get().contributions.find(
              (item) =>
                item.planId === input.planId &&
                item.month === input.month &&
                item.kind === input.kind &&
                !item.lumpSum,
            );
        const contribution: SavingsContribution = {
          id: existing?.id ?? uid(),
          planId: input.planId,
          month: input.month,
          amountPaise: Math.max(0, Math.round(input.amountPaise)),
          kind: input.kind,
          ...(input.date ? { date: input.date } : {}),
          ...(input.note ? { note: input.note } : {}),
          ...(input.lumpSum ? { lumpSum: true } : {}),
        };
        set((state) => ({
          contributions: existing
            ? state.contributions.map((item) => (item.id === existing.id ? contribution : item))
            : [...state.contributions, contribution],
        }));
        return contribution;
      },
      updateContribution: (id, patch) =>
        set((state) => ({
          contributions: state.contributions.map((item) =>
            item.id === id
              ? {
                  ...item,
                  ...patch,
                  id,
                  amountPaise: patch.amountPaise === undefined ? item.amountPaise : Math.max(0, Math.round(patch.amountPaise)),
                }
              : item,
          ),
        })),
      removeContribution: (id) =>
        set((state) => ({ contributions: state.contributions.filter((item) => item.id !== id) })),
    }),
    {
      name: 'ledger.savings',
      storage,
      version: 1,
      migrate: (persisted) => migrateSavingsState(persisted),
      // Sanitise on every rehydrate too, so a hand-edited or partially-written blob
      // can never crash a screen.
      merge: (persisted, current) => ({ ...current, ...migrateSavingsState(persisted) }),
    },
  ),
);
