import { useMemo } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { EntryRow, typeStyle } from '@/components/EntryRow';
import { PlanActualCard } from '@/components/PlanActualCard';
import { TotalBalanceCard } from '@/components/TotalBalanceCard';
import { EmptyState } from '@/components/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useEntries } from '@/store/entries';
import { useLoans } from '@/store/loans';
import { useSavings } from '@/store/savings';
import { useUi } from '@/store/ui';
import { balance, balanceTrend, total, unlinkedSavingsTotal } from '@/lib/selectors';
import { aggregateLoans, buildSchedule, dueDayOf } from '@/lib/emi';
import { aggregateSavings, savingsMonthSummary } from '@/lib/savings';
import { shiftMonth, shortMonth, labelMonth } from '@/lib/dates';
import { formatINR } from '@/lib/money';

export default function Home() {
  const { width: screenWidth } = useWindowDimensions();
  const overviewCardWidth = (screenWidth - 32) * 0.9;
  const entries = useEntries((s) => s.entries);
  const { month, setMonth } = useUi();
  const loans = useLoans((s) => s.loans);
  const loanPayments = useLoans((s) => s.payments);
  const savingsPlans = useSavings((s) => s.plans);
  const savingsContributions = useSavings((s) => s.contributions);

  const d = useMemo(() => {
    const t = (kind: 'actual' | 'planned', type: 'income' | 'expense' | 'saving') => total(entries, month, kind, type);
    const previousMonth = shiftMonth(month, -1);
    // Savings cash movement = manual/linked saving entries + recorded contributions not posted to the ledger.
    const savingsActualIn = (m: string) =>
      total(entries, m, 'actual', 'saving') + unlinkedSavingsTotal(entries, savingsContributions, m);
    const monthlyTrend = (type: 'income' | 'expense' | 'saving') => Array.from({ length: 6 }, (_, i) => {
      const m = shiftMonth(month, i - 5);
      return type === 'saving' ? savingsActualIn(m) : total(entries, m, 'actual', type);
    });
    const actualIncome = t('actual', 'income');
    const incomeSharePct = (amount: number) => actualIncome > 0 ? Math.round((amount / actualIncome) * 100) : 0;
    const expenseActual = t('actual', 'expense');
    const expensePlanned = t('planned', 'expense');
    const savingsActual = savingsActualIn(month);
    const savingsPlanned = t('planned', 'saving') + savingsMonthSummary(savingsPlans, savingsContributions, month).scheduledPaise;
    const allTime = { income: 0, expense: 0, saving: 0 };
    for (const entry of entries) {
      if (entry.kind === 'actual' && !entry.loanPaymentId) {
        allTime[entry.type] += entry.amountPaise;
      }
    }
    const paidEmiAllTime = loanPayments
      .filter((payment) => payment.kind === 'actual' || payment.kind === 'prepayment')
      .reduce((sum, payment) => sum + payment.amountPaise, 0);
    const variancePct = (actual: number, planned: number) => planned > 0 ? Math.round(((actual - planned) / planned) * 100) : null;
    const recent = entries.filter((e) => e.kind === 'actual' && e.month === month).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).slice(0, 6);
    const paidEmiInMonth = (m: string) => loanPayments.filter((p) => p.month === m && (p.kind === 'actual' || p.kind === 'prepayment')).reduce((a, p) => a + p.amountPaise, 0);
    const paidEmi = paidEmiInMonth(month);
    // Savings recorded in the savings module but not posted to the ledger.
    const unlinkedSavingsAllTime = unlinkedSavingsTotal(entries, savingsContributions);
    const netIn = (m: string) =>
      total(entries, m, 'actual', 'income')
      - total(entries, m, 'actual', 'expense')
      - savingsActualIn(m)
      - paidEmiInMonth(m);
    return {
      bal: balance(entries, undefined, loanPayments, savingsContributions), trend: balanceTrend(entries, month, 6, loanPayments, savingsContributions),
      incomeTrend: monthlyTrend('income'), expenseTrend: monthlyTrend('expense'), savingsTrend: monthlyTrend('saving'),
      incomeChange: t('actual', 'income') - total(entries, previousMonth, 'actual', 'income'),
      expenseChange: t('actual', 'expense') - total(entries, previousMonth, 'actual', 'expense'),
      savingsChange: savingsActual - savingsActualIn(previousMonth),
      incomeSharePct: { income: incomeSharePct(actualIncome), expense: incomeSharePct(t('actual', 'expense')), savings: incomeSharePct(savingsActual) },
      plannedOut: t('planned', 'expense') + savingsPlanned,
      actualOut: t('actual', 'expense') + savingsActual + paidEmi,
      balanceBreakdown: {
        income: allTime.income,
        expense: allTime.expense,
        savings: allTime.saving + unlinkedSavingsAllTime,
        paidEmi: paidEmiAllTime,
        monthIncome: actualIncome,
        monthExpense: expenseActual,
        monthSavings: savingsActual,
        monthPaidEmi: paidEmi,
        monthNet: netIn(month),
      },
      expenseVariance: { amount: expenseActual - expensePlanned, pct: variancePct(expenseActual, expensePlanned) },
      savingsVariance: { amount: savingsActual - savingsPlanned, pct: variancePct(savingsActual, savingsPlanned) },
      change: netIn(month) - netIn(previousMonth),
      inc: [t('actual', 'income'), t('planned', 'income')], exp: [t('actual', 'expense'), t('planned', 'expense')], sav: [savingsActual, savingsPlanned],
      recent,
    };
  }, [entries, month, loanPayments, savingsPlans, savingsContributions]);

  const trendMonths = useMemo(() => Array.from({ length: 6 }, (_, i) => shortMonth(shiftMonth(month, i - 5))), [month]);

  const agg = useMemo(() => aggregateLoans(loans, loanPayments), [loans, loanPayments]);
  const loanOutstanding = agg.outstanding;
  const loanEmi = loans.reduce((a, l) => a + l.emiPaise, 0);
  const overdue = agg.overdue;
  const allLoansPaidOff = loans.length > 0 && loanOutstanding <= 0;
  const nextDueLoan = agg.nextDue ? loans.find((l) => l.id === agg.nextDue!.loanId) : undefined;
  const partialLeft = useMemo(() => {
    let left = 0;
    for (const l of loans) {
      const row = buildSchedule(l, loanPayments).find((r) => r.month === month);
      if (row?.status === 'partial') left += Math.max(0, row.emi - row.paidAmount);
    }
    return left;
  }, [loans, loanPayments, month]);

  const savingsAgg = useMemo(() => aggregateSavings(savingsPlans, savingsContributions), [savingsPlans, savingsContributions]);
  const savingsNextPlan = savingsAgg.nextDue ? savingsPlans.find((plan) => plan.id === savingsAgg.nextDue!.planId) : undefined;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const open = (type: string) => router.push({ pathname: '/breakdown/[type]', params: { type } });

  const header = <ScreenHeader title={greeting} month={month} onMonthChange={setMonth} overdueCount={overdue} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Screen refreshable header={header}>
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12, paddingRight: 2 }}
      >
        <TotalBalanceCard
          width={overviewCardWidth}
          balancePaise={d.bal}
          changePaise={d.change}
          trend={d.trend}
          trendMonths={trendMonths}
          expenseVariance={d.expenseVariance}
          savingsVariance={d.savingsVariance}
          onPress={() => open('total-balance')}
        />

        <PlanActualCard label="Income" icon={typeStyle('income').icon} actual={d.inc[0]} planned={d.inc[1]} tint={colors.incomeTint} fg={colors.income} text={colors.income} trend={d.incomeTrend} trendMonths={trendMonths} change={d.incomeChange} increaseIsGood incomeSharePct={d.incomeSharePct.income} onPress={() => open('income')} style={{ width: overviewCardWidth }} />
        <PlanActualCard label="Expenses" icon={typeStyle('expense').icon} actual={d.exp[0]} planned={d.exp[1]} tint={colors.expenseTint} fg={colors.expense} text={colors.expenseText} trend={d.expenseTrend} trendMonths={trendMonths} change={d.expenseChange} increaseIsGood={false} incomeSharePct={d.incomeSharePct.expense} onPress={() => open('expense')} style={{ width: overviewCardWidth }} />
        <PlanActualCard label="Savings" icon={typeStyle('saving').icon} actual={d.sav[0]} planned={d.sav[1]} tint={colors.savingsTint} fg={colors.savings} text={colors.savingsText} trend={d.savingsTrend} trendMonths={trendMonths} change={d.savingsChange} increaseIsGood incomeSharePct={d.incomeSharePct.savings} onPress={() => open('saving')} style={{ width: overviewCardWidth }} />
      </ScrollView>

      {/* Loans & EMI */}
      <Pressable accessibilityRole="button" accessibilityLabel="Loans and EMI" onPress={() => router.push('/loans')}
        style={{ backgroundColor: colors.expenseTint, borderRadius: radius.card, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: 'rgba(184,70,10,0.16)', alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="credit-card" size={20} color={colors.expense} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="subheading" style={{ fontSize: 15 }}>Loans & EMI</AppText>
          {loans.length === 0 ? (
            <AppText variant="caption" color={colors.muted}>No loans yet — track EMIs here</AppText>
          ) : overdue > 0 ? (
            <AppText variant="caption" color={colors.danger} style={{ fontFamily: 'PlusJakartaSans_700Bold' }}>{overdue} overdue · EMI {formatINR(loanEmi)}/mo</AppText>
          ) : partialLeft > 0 ? (
            <AppText variant="caption" color={colors.expense} style={{ fontFamily: 'PlusJakartaSans_700Bold' }} numberOfLines={1}>EMI partially paid · {formatINR(partialLeft)} left</AppText>
          ) : agg.nextDue ? (
            <AppText variant="caption" color={colors.expenseText} numberOfLines={1}>Next EMI {formatINR(agg.nextDue.emi)} · {nextDueLoan ? dueDayOf(nextDueLoan) : 5} {labelMonth(agg.nextDue.month)}</AppText>
          ) : allLoansPaidOff ? (
            <AppText variant="caption" color={colors.income}>All loans paid off</AppText>
          ) : (
            <AppText variant="caption" color={colors.income}>All EMIs paid · {formatINR(loanEmi)}/mo</AppText>
          )}
        </View>
        {loans.length > 0 ? (
          <View style={{ alignItems: 'flex-end', gap: 1 }}>
            <AppText variant="caption" color={colors.textSoft} style={{ fontSize: 11 }}>Total</AppText>
            <Money paise={loanOutstanding} variant="subheading" />
          </View>
        ) : null}
        <Feather name="chevron-right" size={18} color={colors.muted} />
      </Pressable>

      {/* Savings plans */}
      <Pressable accessibilityRole="button" accessibilityLabel="Savings plans" onPress={() => router.push('/savings')}
        style={{ backgroundColor: colors.savingsTint, borderRadius: radius.card, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: 'rgba(43,91,168,0.14)', alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="target" size={20} color={colors.savings} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="subheading" style={{ fontSize: 15 }}>Savings plans</AppText>
          {savingsPlans.length === 0 ? (
            <AppText variant="caption" color={colors.muted}>No savings plans yet — start a SIP, RD or FD</AppText>
          ) : savingsAgg.overdue > 0 ? (
            <AppText variant="caption" color={colors.danger} style={{ fontFamily: 'PlusJakartaSans_700Bold' }} numberOfLines={1}>
              {savingsAgg.overdue} overdue · {formatINR(savingsAgg.monthlyCommitment)}/mo
            </AppText>
          ) : savingsAgg.nextDue ? (
            <AppText variant="caption" color={colors.savingsText} numberOfLines={1}>
              Next {formatINR(savingsAgg.nextDue.amountPaise)} · {labelMonth(savingsAgg.nextDue.month)}
              {savingsNextPlan ? ` · ${savingsNextPlan.name}` : ''}
            </AppText>
          ) : (
            <AppText variant="caption" color={colors.income} numberOfLines={1}>
              All contributions up to date · {formatINR(savingsAgg.monthlyCommitment)}/mo
            </AppText>
          )}
        </View>
        {savingsPlans.length > 0 ? (
          <View style={{ alignItems: 'flex-end', gap: 1 }}>
            <AppText variant="caption" color={colors.textSoft} style={{ fontSize: 11 }}>Invested</AppText>
            <Money paise={savingsAgg.invested} variant="subheading" />
          </View>
        ) : null}
        <Feather name="chevron-right" size={18} color={colors.muted} />
      </Pressable>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
        <AppText variant="heading">Recent activity</AppText>
        <Pressable accessibilityRole="link" onPress={() => router.navigate('/activity')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText variant="subheading" color={colors.primary}>See all</AppText>
        </Pressable>
      </View>
      {d.recent.length === 0 ? (
        <EmptyState
          title="No recent entries"
          description="Your transactions will appear here once you start tracking this month."
          actionLabel="Add transaction"
          onAction={() => router.push('/add')}
          variant="actual"
        />
      ) : (
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {d.recent.map((e, i) => (
          <View key={e.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
            <EntryRow entry={e} onPress={() => router.push({ pathname: '/add', params: { id: e.id } })} />
          </View>
        ))}
      </Card>
      )}
      </Screen>
    </View>
  );
}
