import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateSavings,
  buildSavingsSchedule,
  dueDayOf,
  futureValue,
  getSavingsOverview,
  installmentCount,
  installmentMonths,
  maturityMonthOf,
  maturityValueOf,
  monthsBetween,
  monthlyCommitmentOf,
  projectedValueOf,
  savingsPeriodMonths,
} from './savings';
import type { SavingsContribution, SavingsPlan } from '@/types';

const rupees = (value: number) => Math.round(value * 100);

function plan(overrides: Partial<SavingsPlan> = {}): SavingsPlan {
  return {
    id: 'plan-1',
    name: 'Test plan',
    type: 'rd',
    startMonth: '2026-01',
    principalPaise: 0,
    contributionPaise: rupees(5000),
    frequency: 'monthly',
    tenureMonths: 12,
    annualRatePct: 0,
    compounding: 'none',
    status: 'active',
    ...overrides,
  };
}

function contribution(overrides: Partial<SavingsContribution> = {}): SavingsContribution {
  return {
    id: 'c1',
    planId: 'plan-1',
    month: '2026-01',
    amountPaise: rupees(5000),
    kind: 'actual',
    ...overrides,
  };
}

test('monthsBetween handles ordering', () => {
  assert.equal(monthsBetween('2026-01', '2026-12'), 11);
  assert.equal(monthsBetween('2026-12', '2026-01'), -11);
  assert.equal(monthsBetween('2025-07', '2027-07'), 24);
  assert.equal(monthsBetween('bad', '2026-01'), 0);
});

test('periods and installment counts', () => {
  assert.equal(savingsPeriodMonths('monthly'), 1);
  assert.equal(savingsPeriodMonths('quarterly'), 3);
  assert.equal(savingsPeriodMonths('yearly'), 12);
  assert.equal(savingsPeriodMonths('one-time'), 0);

  assert.equal(installmentCount(plan({ tenureMonths: 12 })), 12);
  assert.equal(installmentCount(plan({ tenureMonths: 12, frequency: 'quarterly' })), 4);
  assert.equal(installmentCount(plan({ tenureMonths: undefined, targetMonth: '2026-06' })), 6);
  assert.equal(installmentCount(plan({ tenureMonths: 900 })), 600);
  assert.equal(installmentCount(plan({ contributionPaise: 0 })), 0);
  assert.equal(installmentCount(plan({ frequency: 'one-time', tenureMonths: undefined })), 1);
});

test('installment months follow the frequency', () => {
  assert.deepEqual(
    installmentMonths(plan({ tenureMonths: 6 })),
    ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'],
  );
  assert.deepEqual(
    installmentMonths(plan({ tenureMonths: 12, frequency: 'quarterly' })),
    ['2026-01', '2026-04', '2026-07', '2026-10'],
  );
});

test('open-ended plans show a rolling window from the current month', () => {
  const months = installmentMonths(
    plan({ startMonth: '2020-01', tenureMonths: undefined, targetMonth: undefined }),
    new Date(2026, 2, 10),
  );
  assert.equal(months.length, 12);
  assert.equal(months[0], '2026-03');
  assert.equal(months[11], '2027-02');
});

test('FD compounds quarterly over the tenure', () => {
  const fd = plan({
    type: 'fd',
    principalPaise: rupees(100000),
    contributionPaise: 0,
    frequency: 'one-time',
    tenureMonths: 12,
    annualRatePct: 7.1,
    compounding: 'quarterly',
  });
  assert.equal(maturityMonthOf(fd), '2027-01');
  assert.equal(
    futureValue(fd.principalPaise, fd, 12),
    Math.round(fd.principalPaise * Math.pow(1 + 0.071 / 4, 4)),
  );
});

test('zero-rate plans return the invested amount', () => {
  const goal = plan({
    type: 'goal',
    principalPaise: rupees(60000),
    contributionPaise: rupees(5000),
    tenureMonths: undefined,
    targetMonth: '2026-06',
    annualRatePct: 0,
    compounding: 'none',
  });
  assert.equal(installmentCount(goal), 6);
  assert.equal(maturityValueOf(goal, []), rupees(90000));
});

test('SIP projection matches the annuity-due formula', () => {
  const sip = plan({
    type: 'sip',
    contributionPaise: rupees(10000),
    tenureMonths: 120,
    annualRatePct: 12,
    compounding: 'monthly',
  });
  const value = maturityValueOf(sip, []);
  const i = 0.12 / 12;
  const expected = rupees(10000) * (((Math.pow(1 + i, 120) - 1) / i) * (1 + i));
  assert.ok(Math.abs(value - expected) < 2000, `expected ~${Math.round(expected)}, got ${value}`);
});

test('projected value only counts money actually invested', () => {
  const sip = plan({
    type: 'sip',
    contributionPaise: rupees(10000),
    tenureMonths: 120,
    annualRatePct: 12,
    compounding: 'monthly',
  });
  const actual = [
    contribution({ id: 'c1', month: '2026-01', amountPaise: rupees(10000) }),
    contribution({ id: 'c2', month: '2026-02', amountPaise: rupees(10000) }),
  ];
  const value = projectedValueOf(sip, actual, '2026-02');
  assert.equal(value, rupees(10000) * 1.01 + rupees(10000));
});

test('schedule statuses mirror EMI semantics', () => {
  const today = new Date(2026, 2, 10); // 10 Mar 2026
  const rows = buildSavingsSchedule(
    plan({ startMonth: '2026-01', dueDay: 5 }),
    [contribution({ month: '2026-01' }), contribution({ id: 'c2', month: '2026-02', amountPaise: rupees(2000) })],
    today,
  );
  assert.equal(rows[0].status, 'paid');
  assert.equal(rows[1].status, 'partial');
  assert.equal(rows[2].status, 'due');
  assert.equal(rows[3].status, 'upcoming');
  assert.equal(rows[1].actualPaise, rupees(2000));
  assert.equal(rows[1].cumulativeInvestedPaise, rupees(7000));
});

test('unpaid past months are overdue and paused plans have no dues', () => {
  const today = new Date(2026, 2, 10);
  const active = buildSavingsSchedule(plan({ startMonth: '2026-01' }), [], today);
  assert.equal(active[0].status, 'overdue');
  assert.equal(active[1].status, 'overdue');
  assert.equal(active[2].status, 'due');

  const paused = buildSavingsSchedule(plan({ startMonth: '2026-01', status: 'paused' }), [], today);
  assert.equal(paused[0].status, 'upcoming');
  assert.equal(paused[2].status, 'upcoming');
});

test('planned installments settle a row without counting as actual', () => {
  const today = new Date(2026, 0, 10);
  const rows = buildSavingsSchedule(
    plan({ startMonth: '2026-01' }),
    [contribution({ kind: 'planned' })],
    today,
  );
  assert.equal(rows[0].status, 'planned');
  assert.equal(rows[0].actualPaise, 0);
  assert.equal(rows[0].plannedPaise, rupees(5000));
});

test('lump sums are added to the maturity projection', () => {
  const fd = plan({
    type: 'fd',
    principalPaise: rupees(100000),
    contributionPaise: 0,
    frequency: 'one-time',
    tenureMonths: 12,
    annualRatePct: 7.1,
    compounding: 'quarterly',
  });
  const base = maturityValueOf(fd, []);
  const withTopUp = maturityValueOf(fd, [
    contribution({ id: 'top', month: '2026-01', amountPaise: rupees(50000), lumpSum: true }),
  ]);
  assert.ok(withTopUp > base + rupees(49000));
});

test('overview derives progress, next due and monthly commitment', () => {
  const today = new Date(2026, 2, 10);
  const goal = plan({
    type: 'goal',
    principalPaise: rupees(60000),
    contributionPaise: rupees(5000),
    tenureMonths: undefined,
    targetMonth: '2026-12',
    targetPaise: rupees(100000),
  });
  const ov = getSavingsOverview(goal, [], today);
  assert.equal(ov.investedPaise, rupees(60000));
  assert.equal(ov.progressRatio, 0.6);
  assert.equal(ov.nextDue?.month, '2026-01');
  assert.equal(ov.overdueCount, 2);
  assert.equal(ov.monthlyCommitmentPaise, rupees(5000));
  assert.equal(ov.displayStatus, 'active');
});

test('completed plans stop showing dues', () => {
  const today = new Date(2026, 5, 10);
  const ov = getSavingsOverview(
    plan({
      type: 'goal',
      principalPaise: rupees(100000),
      contributionPaise: 0,
      tenureMonths: undefined,
      targetMonth: '2026-12',
      targetPaise: rupees(100000),
    }),
    [],
    today,
  );
  assert.equal(ov.displayStatus, 'completed');
  assert.equal(ov.progressRatio, 1);
});

test('dueDayOf clamps invalid days', () => {
  assert.equal(dueDayOf({ dueDay: 0 }), 5);
  assert.equal(dueDayOf({ dueDay: 40 }), 31);
  assert.equal(dueDayOf({ dueDay: 15 }), 15);
  assert.equal(dueDayOf({}), 5);
});

test('monthly commitment normalises non-monthly plans', () => {
  assert.equal(monthlyCommitmentOf(plan({ contributionPaise: rupees(12000), frequency: 'quarterly' })), rupees(4000));
  assert.equal(monthlyCommitmentOf(plan({ contributionPaise: rupees(12000), frequency: 'yearly' })), rupees(1000));
  assert.equal(monthlyCommitmentOf(plan({ contributionPaise: 0 })), 0);
});

test('aggregateSavings sums plans and finds the nearest due', () => {
  const today = new Date(2026, 2, 10);
  const plans = [
    plan({ id: 'a', startMonth: '2026-03', contributionPaise: rupees(5000) }),
    plan({
      id: 'b',
      type: 'goal',
      startMonth: '2026-01',
      principalPaise: rupees(60000),
      contributionPaise: rupees(2000),
      tenureMonths: undefined,
      targetMonth: '2026-12',
      targetPaise: rupees(100000),
    }),
  ];
  const agg = aggregateSavings(plans, [], today);
  assert.equal(agg.invested, rupees(60000));
  assert.equal(agg.activeCount, 2);
  assert.equal(agg.monthlyCommitment, rupees(7000));
  assert.equal(agg.nextDue?.planId, 'b');
  assert.equal(agg.nextDue?.month, '2026-01');
});
