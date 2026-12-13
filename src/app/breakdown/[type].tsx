import { useMemo } from 'react';
import { Platform, RefreshControl, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { colors } from '@/theme';
import { Sheet } from '@/components/ui/Sheet';
import { SheetActions } from '@/components/ui/SheetActions';
import { AppText } from '@/components/ui/AppText';
import { Money } from '@/components/ui/Money';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { typeStyle } from '@/components/EntryRow';
import { TotalBalanceDetails } from '@/components/TotalBalanceCard';
import { useEntries } from '@/store/entries';
import { useLoans } from '@/store/loans';
import { useSavings } from '@/store/savings';
import { useUi } from '@/store/ui';
import { balance, byCategory, total, unlinkedSavingsTotal } from '@/lib/selectors';
import type { CategoryRow } from '@/lib/selectors';
import { defaultLedgerCategoryFor } from '@/lib/savingsProducts';
import { savingsMonthSummary } from '@/lib/savings';
import { iconFor } from '@/lib/categories';
import { fullMonth, labelMonth } from '@/lib/dates';
import { formatINR } from '@/lib/money';
import type { EntryType } from '@/types';
import { useDataRefresh } from '@/hooks/useDataRefresh';

const TITLES: Record<EntryType, string> = { expense: 'Expenses', income: 'Income', saving: 'Savings' };

export default function Breakdown() {
  const { type: raw } = useLocalSearchParams<{ type: string }>();
  const isTotalBalance = raw === 'total-balance' || raw === 'total_balance';
  const type = (['expense', 'income', 'saving'].includes(raw) ? raw : 'expense') as EntryType;
  const entries = useEntries((s) => s.entries);
  const loanPayments = useLoans((s) => s.payments);
  const savingsContributions = useSavings((s) => s.contributions);
  const savingsPlans = useSavings((s) => s.plans);
  const month = useUi((s) => s.month);
  const { canRefresh, refreshing, onRefresh } = useDataRefresh();
  const s = typeStyle(type);

  const rows = useMemo(() => {
    if (isTotalBalance) return [];
    const base = byCategory(entries, month, type);
    if (type !== 'saving') return base;
    const planById = new Map(savingsPlans.map((plan) => [plan.id, plan]));
    const byName = new Map<string, CategoryRow>(base.map((row) => [row.category, { ...row }]));
    const categoryOf = (planId: string) => {
      const plan = planById.get(planId);
      return plan?.ledgerCategory?.trim() || defaultLedgerCategoryFor(plan?.type ?? 'goal');
    };
    const rowFor = (category: string) => {
      const row = byName.get(category) ?? { category, planned: 0, actual: 0 };
      byName.set(category, row);
      return row;
    };
    // Scheduled installments are this month's savings budget, exactly as on the Home Savings card.
    for (const { plan, row } of savingsMonthSummary(savingsPlans, savingsContributions, month).rows) {
      rowFor(categoryOf(plan.id)).planned += Math.max(0, row.scheduledPaise);
    }
    // Recorded contributions that were never posted to the ledger still count as savings activity.
    const linked = new Set(entries.map((entry) => entry.savingsContributionId).filter((id): id is string => !!id));
    for (const contribution of savingsContributions) {
      if (contribution.kind !== 'actual' || contribution.month !== month || linked.has(contribution.id)) continue;
      rowFor(categoryOf(contribution.planId)).actual += Math.max(0, contribution.amountPaise);
    }
    return [...byName.values()].sort((a, b) => Math.max(b.actual, b.planned) - Math.max(a.actual, a.planned));
  }, [entries, month, type, isTotalBalance, savingsPlans, savingsContributions]);
  const planned = rows.reduce((a, r) => a + r.planned, 0);
  const actual = rows.reduce((a, r) => a + r.actual, 0);

  const balanceDetails = useMemo(() => {
    if (!isTotalBalance) return null;
    const allTime = { income: 0, expense: 0, saving: 0 };
    for (const entry of entries) {
      if (entry.kind === 'actual' && !entry.loanPaymentId) {
        allTime[entry.type] += entry.amountPaise;
      }
    }
    const paidEmiAllTime = loanPayments
      .filter((payment) => payment.kind === 'actual' || payment.kind === 'prepayment')
      .reduce((sum, payment) => sum + payment.amountPaise, 0);
    const paidEmiMonth = loanPayments
      .filter((payment) => payment.month === month && (payment.kind === 'actual' || payment.kind === 'prepayment'))
      .reduce((sum, payment) => sum + payment.amountPaise, 0);
    const monthIncome = total(entries, month, 'actual', 'income');
    const monthExpense = total(entries, month, 'actual', 'expense');
    const monthSavings = total(entries, month, 'actual', 'saving') + unlinkedSavingsTotal(entries, savingsContributions, month);
    return {
      bal: balance(entries, undefined, loanPayments, savingsContributions),
      monthLabel: labelMonth(month),
      breakdown: {
        income: allTime.income,
        expense: allTime.expense,
        savings: allTime.saving + unlinkedSavingsTotal(entries, savingsContributions),
        paidEmi: paidEmiAllTime,
        monthIncome,
        monthExpense,
        monthSavings,
        monthPaidEmi: paidEmiMonth,
        monthNet: monthIncome - monthExpense - monthSavings - paidEmiMonth,
      },
    };
  }, [entries, isTotalBalance, loanPayments, month, savingsContributions]);

  if (isTotalBalance && balanceDetails) {
    return (
      <Sheet footer={<SheetActions primaryLabel="Done" onPrimary={() => router.back()} />}>
        <TotalBalanceDetails
          balancePaise={balanceDetails.bal}
          monthLabel={balanceDetails.monthLabel}
          breakdown={balanceDetails.breakdown}
        />
      </Sheet>
    );
  }

  return (
    <Sheet footer={<SheetActions primaryLabel="Done" onPrimary={() => router.back()} />}>
      <View style={{ marginBottom: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Feather name={s.icon} size={20} color={s.fg} />
          <AppText variant="heading" style={{ fontSize: 22 }}>{TITLES[type]}</AppText>
        </View>
        <AppText variant="caption" color={colors.muted}>{fullMonth(month)} · budget vs activity by category</AppText>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginVertical: 12 }}>
        <View style={{ flex: 1, backgroundColor: colors.canvas, borderRadius: 16, padding: 12 }}>
          <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>Budget</AppText>
          <Money paise={planned} variant="heading" />
        </View>
        <View style={{ flex: 1, backgroundColor: s.tint, borderRadius: 16, padding: 12 }}>
          <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>Activity</AppText>
          <Money paise={actual} variant="heading" color={s.fg} />
        </View>
      </View>

      <ScrollView
        refreshControl={
          canRefresh && Platform.OS !== 'web' ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          ) : undefined
        }
        showsVerticalScrollIndicator={false}
        style={{ flexGrow: 0, flexShrink: 1 }}
      >
        {rows.length === 0 ? <AppText color={colors.muted} style={{ paddingVertical: 20 }}>Nothing recorded for this month.</AppText> : null}
        {rows.map((r) => {
          // Expenses and savings are "over" when actual exceeds plan; income is "short" when it falls under.
          const over = type !== 'income' && r.planned > 0 && r.actual > r.planned;
          const diff = r.planned - r.actual;
          const bar = over ? colors.danger : s.fg;
          const status = over ? `▲ ${formatINR(-diff)} over budget` : r.planned === 0 ? 'No budget' : diff === 0 ? 'On budget' : `${formatINR(Math.abs(diff))} ${diff > 0 ? (type === 'income' ? 'to go' : 'left') : 'ahead'}`;
          return (
            <View key={r.category} style={{ gap: 6, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: s.tint, alignItems: 'center', justifyContent: 'center' }}>
                  <Feather name={iconFor(r.category, type)} size={17} color={s.fg} />
                </View>
                <AppText variant="subheading" style={{ flex: 1 }}>{r.category}</AppText>
                <Money paise={r.actual} variant="subheading" color={over ? colors.danger : s.fg} style={{ fontFamily: 'PlusJakartaSans_800ExtraBold' }} />
              </View>
              <ProgressBar ratio={r.planned ? r.actual / r.planned : r.actual ? 1 : 0} color={bar} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>Budget {formatINR(r.planned)}</AppText>
                <AppText variant="caption" color={over ? colors.danger : colors.textSoft} style={{ fontSize: 12, fontFamily: 'PlusJakartaSans_700Bold' }}>{status}</AppText>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}