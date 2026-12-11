import type { SavingsContribution, SavingsFrequency, SavingsPlan } from '@/types';
import { monthKey, shiftMonth } from './dates';

export const DEFAULT_SAVINGS_DUE_DAY = 5;
export const MAX_SAVINGS_ROWS = 600;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Months between contributions for a frequency; 0 for one-time. */
export function savingsPeriodMonths(frequency: SavingsFrequency): number {
  switch (frequency) {
    case 'monthly': return 1;
    case 'quarterly': return 3;
    case 'half-yearly': return 6;
    case 'yearly': return 12;
    default: return 0;
  }
}

/** Whole months from `from` to `to` (both 'YYYY-MM'). Negative when `to` is earlier. */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  if (!fy || !fm || !ty || !tm) return 0;
  return (ty - fy) * 12 + (tm - fm);
}

export const dueDayOf = (plan: Pick<SavingsPlan, 'dueDay'>) =>
  clamp(Math.trunc(plan.dueDay ?? DEFAULT_SAVINGS_DUE_DAY) || DEFAULT_SAVINGS_DUE_DAY, 1, 31);

/** Month the plan finishes, if it has a fixed horizon. */
export function maturityMonthOf(plan: SavingsPlan): string | undefined {
  if (plan.targetMonth) return plan.targetMonth;
  if (plan.tenureMonths && plan.tenureMonths > 0) return shiftMonth(plan.startMonth, plan.tenureMonths);
  return undefined;
}

/**
 * How many scheduled installments the plan has (FD's opening deposit is not an installment).
 * Open-ended plans (no tenure, no target month) show a rolling 12-month window.
 */
export function installmentCount(plan: SavingsPlan, today: Date = new Date()): number {
  if (plan.contributionPaise <= 0) return 0;
  const period = savingsPeriodMonths(plan.frequency);
  if (period === 0) return 1;
  const horizon = plan.tenureMonths && plan.tenureMonths > 0
    ? plan.tenureMonths
    : plan.targetMonth
      ? Math.max(1, monthsBetween(plan.startMonth, plan.targetMonth) + 1)
      : 12;
  void today;
  return Math.max(0, Math.min(MAX_SAVINGS_ROWS, Math.ceil(horizon / period)));
}

/**
 * Months that carry a scheduled installment. Open-ended plans start at the current
 * month (or the plan start when it is still in the future) instead of replaying
 * every month since inception.
 */
export function installmentMonths(plan: SavingsPlan, today: Date = new Date()): string[] {
  const count = installmentCount(plan, today);
  if (!count) return [];
  const period = savingsPeriodMonths(plan.frequency) || 12;
  const openEnded = !(plan.tenureMonths && plan.tenureMonths > 0) && !plan.targetMonth;
  const todayMonth = monthKey(today);
  const first = openEnded && plan.startMonth < todayMonth ? todayMonth : plan.startMonth;
  return Array.from({ length: count }, (_, index) => shiftMonth(first, index * period));
}

const periodsPerYear = (plan: SavingsPlan): number => {
  switch (plan.compounding) {
    case 'monthly': return 12;
    case 'quarterly': return 4;
    case 'half-yearly': return 2;
    case 'yearly': return 1;
    default: return 12;
  }
};

/**
 * Value of a deposit after `months` at the plan's rate/compounding.
 * Deposits are assumed to be made at the start of their month.
 */
export function futureValue(amountPaise: number, plan: SavingsPlan, months: number): number {
  const amount = Math.max(0, Math.round(amountPaise));
  if (amount <= 0) return 0;
  const elapsed = Math.max(0, months);
  const rate = plan.annualRatePct / 100;
  if (elapsed === 0 || rate <= 0 || plan.compounding === 'none') return amount;
  if (plan.compounding === 'simple') return Math.round(amount * (1 + (rate * elapsed) / 12));
  const m = periodsPerYear(plan);
  return Math.round(amount * Math.pow(1 + rate / m, (m * elapsed) / 12));
}

/** Value of the money actually deposited (opening principal + actual contributions) at `asOfMonth`. */
export function projectedValueOf(
  plan: SavingsPlan,
  contributions: SavingsContribution[],
  asOfMonth: string,
): number {
  let value = futureValue(plan.principalPaise, plan, Math.max(0, monthsBetween(plan.startMonth, asOfMonth)));
  for (const contribution of contributions) {
    if (contribution.planId !== plan.id || contribution.kind !== 'actual') continue;
    value += futureValue(
      contribution.amountPaise,
      plan,
      Math.max(0, monthsBetween(contribution.month, asOfMonth)),
    );
  }
  return value;
}

/** Projected value at maturity if every scheduled installment is paid on time. */
export function maturityValueOf(
  plan: SavingsPlan,
  contributions: SavingsContribution[],
): number {
  const maturity = maturityMonthOf(plan);
  if (!maturity) return projectedValueOf(plan, contributions, monthKey(new Date()));
  let value = futureValue(plan.principalPaise, plan, Math.max(0, monthsBetween(plan.startMonth, maturity)));
  for (const month of installmentMonths(plan)) {
    value += futureValue(plan.contributionPaise, plan, Math.max(0, monthsBetween(month, maturity)));
  }
  // Extra top-ups that are not part of the scheduled installments.
  for (const contribution of contributions) {
    if (contribution.planId !== plan.id || contribution.kind !== 'actual' || !contribution.lumpSum) continue;
    value += futureValue(contribution.amountPaise, plan, Math.max(0, monthsBetween(contribution.month, maturity)));
  }
  return value;
}

export type SavingsRowStatus =
  | 'paid'
  | 'partial'
  | 'planned'
  | 'due'
  | 'overdue'
  | 'upcoming'
  | 'matured';

export interface SavingsScheduleRow {
  month: string;
  scheduledPaise: number;
  actualPaise: number;
  plannedPaise: number;
  status: SavingsRowStatus;
  /** Opening principal + actual contributions up to and including this row. */
  cumulativeInvestedPaise: number;
  /** Estimated value of the actual money through this row, at this row's month. */
  projectedValuePaise: number;
}

export function buildSavingsSchedule(
  plan: SavingsPlan,
  contributions: SavingsContribution[],
  today: Date = new Date(),
): SavingsScheduleRow[] {
  const months = installmentMonths(plan, today);
  if (!months.length) return [];
  const firstMonth = months[0];
  const byMonth = new Map<string, SavingsContribution[]>();
  for (const contribution of contributions) {
    if (contribution.planId !== plan.id) continue;
    const list = byMonth.get(contribution.month) ?? [];
    list.push(contribution);
    byMonth.set(contribution.month, list);
  }

  const todayKey = monthKey(today);
  const dueDay = dueDayOf(plan);
  const active = plan.status === 'active';
  // Contributions older than the visible window (open-ended plans) still count
  // toward the cumulative invested / projected columns.
  const beforeWindow = contributions.filter(
    (item) => item.planId === plan.id && item.kind === 'actual' && item.month < firstMonth,
  );
  let cumulative = Math.max(0, Math.round(plan.principalPaise))
    + beforeWindow.reduce((total, item) => total + Math.max(0, item.amountPaise), 0);
  let runningValue = projectedValueOf(plan, beforeWindow, firstMonth);
  let previousMonth = firstMonth;

  return months.map((month) => {
    runningValue = futureValue(runningValue, plan, Math.max(0, monthsBetween(previousMonth, month)));
    const monthContributions = byMonth.get(month) ?? [];
    const actual = monthContributions
      .filter((item) => item.kind === 'actual' && !item.lumpSum)
      .reduce((total, item) => total + Math.max(0, item.amountPaise), 0);
    const planned = monthContributions
      .filter((item) => item.kind === 'planned')
      .reduce((total, item) => total + Math.max(0, item.amountPaise), 0);
    const lumpSum = monthContributions
      .filter((item) => item.kind === 'actual' && item.lumpSum)
      .reduce((total, item) => total + Math.max(0, item.amountPaise), 0);
    const scheduled = Math.max(0, Math.round(plan.contributionPaise));

    cumulative += actual + lumpSum;
    runningValue += actual + lumpSum;

    let status: SavingsRowStatus;
    if (scheduled > 0 && actual + planned >= scheduled) status = actual >= scheduled ? 'paid' : 'planned';
    else if (actual > 0) status = 'partial';
    else if (!active) status = 'upcoming';
    else if (month < todayKey) status = 'overdue';
    else if (month === todayKey && today.getDate() >= dueDay) status = 'due';
    else status = 'upcoming';

    previousMonth = month;
    return {
      month,
      scheduledPaise: scheduled,
      actualPaise: actual,
      plannedPaise: planned,
      status,
      cumulativeInvestedPaise: cumulative,
      projectedValuePaise: runningValue,
    };
  });
}

export type SavingsDisplayStatus = 'active' | 'paused' | 'matured' | 'completed';

export interface SavingsOverview {
  schedule: SavingsScheduleRow[];
  investedPaise: number;
  plannedPaise: number;
  nextDue?: SavingsScheduleRow;
  overdueCount: number;
  paidCount: number;
  pendingCount: number;
  progressRatio: number;
  projectedValuePaise: number;
  maturityValuePaise: number;
  maturityMonth?: string;
  gainPaise: number;
  monthlyCommitmentPaise: number;
  displayStatus: SavingsDisplayStatus;
}

/** Normalised per-month commitment, so SIPs, RDs and yearly plans can be compared. */
export function monthlyCommitmentOf(plan: SavingsPlan): number {
  if (plan.contributionPaise <= 0) return 0;
  const period = savingsPeriodMonths(plan.frequency);
  if (period === 0) return 0;
  return Math.round(plan.contributionPaise / period);
}

export function getSavingsOverview(
  plan: SavingsPlan,
  contributions: SavingsContribution[],
  today: Date = new Date(),
): SavingsOverview {
  const schedule = buildSavingsSchedule(plan, contributions, today);
  const actualPaid = contributions
    .filter((item) => item.planId === plan.id && item.kind === 'actual')
    .reduce((total, item) => total + Math.max(0, item.amountPaise), 0);
  const investedPaise = Math.max(0, Math.round(plan.principalPaise)) + actualPaid;
  const plannedPaise = schedule.reduce(
    (total, row) => total + (row.status === 'paid' ? 0 : Math.max(0, row.scheduledPaise - row.actualPaise - row.plannedPaise)),
    0,
  );
  const nextDue = schedule.find((row) => row.status !== 'paid' && row.status !== 'matured');
  const overdueCount = schedule.filter((row) => row.status === 'overdue').length;
  const paidCount = schedule.filter((row) => row.status === 'paid').length;
  const pendingCount = schedule.filter((row) => row.status !== 'paid' && row.status !== 'matured').length;
  const todayMonth = monthKey(today);
  const projectedValuePaise = projectedValueOf(plan, contributions, todayMonth);
  const maturityMonth = maturityMonthOf(plan);
  const maturityValuePaise = maturityMonth ? maturityValueOf(plan, contributions) : projectedValuePaise;
  const totalContributed = plan.principalPaise + plan.contributionPaise * installmentCount(plan);
  const gainPaise = Math.max(0, maturityValuePaise - totalContributed);

  let progressRatio: number;
  if (plan.type === 'fd') {
    progressRatio = plan.tenureMonths && plan.tenureMonths > 0
      ? clamp(monthsBetween(plan.startMonth, todayMonth) / plan.tenureMonths, 0, 1)
      : plan.status === 'completed' ? 1 : 0;
  } else if (plan.targetPaise && plan.targetPaise > 0) {
    progressRatio = clamp(investedPaise / plan.targetPaise, 0, 1);
  } else if (schedule.length > 0) {
    progressRatio = clamp(paidCount / schedule.length, 0, 1);
  } else if (plan.tenureMonths && plan.tenureMonths > 0) {
    progressRatio = clamp(monthsBetween(plan.startMonth, todayMonth) / plan.tenureMonths, 0, 1);
  } else {
    progressRatio = plan.status === 'completed' ? 1 : 0;
  }

  let displayStatus: SavingsDisplayStatus;
  if (plan.status === 'completed') displayStatus = 'completed';
  else if (plan.status === 'paused') displayStatus = 'paused';
  else if (schedule.length > 0 && paidCount === schedule.length) displayStatus = 'completed';
  else if (plan.targetPaise && plan.targetPaise > 0 && investedPaise >= plan.targetPaise) displayStatus = 'completed';
  else if (maturityMonth && todayMonth > maturityMonth) displayStatus = 'matured';
  else displayStatus = 'active';

  return {
    schedule,
    investedPaise,
    plannedPaise,
    nextDue,
    overdueCount,
    paidCount,
    pendingCount,
    progressRatio,
    projectedValuePaise,
    maturityValuePaise,
    maturityMonth,
    gainPaise,
    monthlyCommitmentPaise: monthlyCommitmentOf(plan),
    displayStatus,
  };
}

export interface SavingsAggregate {
  invested: number;
  target: number;
  monthlyCommitment: number;
  overdue: number;
  nextDue?: { planId: string; planName: string; month: string; amountPaise: number };
  activeCount: number;
  maturedCount: number;
}

/** Cross-plan aggregate used by Home and Settings. */
export function aggregateSavings(
  plans: SavingsPlan[],
  contributions: SavingsContribution[],
  today: Date = new Date(),
): SavingsAggregate {
  let invested = 0;
  let target = 0;
  let monthlyCommitment = 0;
  let overdue = 0;
  let activeCount = 0;
  let maturedCount = 0;
  let nextDue: SavingsAggregate['nextDue'];

  for (const plan of plans) {
    const overview = getSavingsOverview(plan, contributions, today);
    invested += overview.investedPaise;
    target += plan.targetPaise && plan.targetPaise > 0 ? plan.targetPaise : overview.maturityValuePaise;
    if (overview.displayStatus === 'active') {
      activeCount += 1;
      monthlyCommitment += overview.monthlyCommitmentPaise;
    }
    if (overview.displayStatus === 'matured' || overview.displayStatus === 'completed') maturedCount += 1;
    overdue += overview.overdueCount;
    const due = overview.nextDue;
    if (overview.displayStatus === 'active' && due) {
      if (!nextDue || due.month < nextDue.month) {
        nextDue = { planId: plan.id, planName: plan.name, month: due.month, amountPaise: due.scheduledPaise };
      }
    }
  }

  return { invested, target, monthlyCommitment, overdue, nextDue, activeCount, maturedCount };
}

export interface SavingsMonthRow {
  plan: SavingsPlan;
  row: SavingsScheduleRow;
}

export interface SavingsMonthSummary {
  rows: SavingsMonthRow[];
  /** Total installments scheduled for active plans in this month. */
  scheduledPaise: number;
  /** Actual contributions applied to those installments. */
  actualPaise: number;
  /** Contributions already marked as planned. */
  plannedPaise: number;
  /** Scheduled amount still unpaid and unplanned. */
  remainingPaise: number;
  /** Cash paid toward installments, capped at the scheduled amount. */
  paidPaise: number;
}

/**
 * Scheduled installments for every active plan in one month.
 *
 * Plan, Home and Activity all use this so a recurring RD/SIP/PPF/NPS
 * installment counts as planned savings exactly once on each screen.
 */
export function savingsMonthSummary(
  plans: SavingsPlan[],
  contributions: SavingsContribution[],
  month: string,
  today: Date = new Date(),
): SavingsMonthSummary {
  const rows: SavingsMonthRow[] = [];
  let scheduledPaise = 0;
  let actualPaise = 0;
  let plannedPaise = 0;
  let remainingPaise = 0;
  let paidPaise = 0;

  for (const plan of plans) {
    const overview = getSavingsOverview(plan, contributions, today);
    if (overview.displayStatus !== 'active') continue;
    const row = overview.schedule.find((item) => item.month === month);
    if (!row) continue;
    rows.push({ plan, row });
    scheduledPaise += row.scheduledPaise;
    actualPaise += row.actualPaise;
    plannedPaise += row.plannedPaise;
    remainingPaise += Math.max(0, row.scheduledPaise - row.actualPaise - row.plannedPaise);
    paidPaise += Math.min(row.scheduledPaise, row.actualPaise);
  }

  return { rows, scheduledPaise, actualPaise, plannedPaise, remainingPaise, paidPaise };
}
