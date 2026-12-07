import { useMemo, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { Sparkline } from '@/components/charts/Sparkline';
import { EntryRow, typeStyle } from '@/components/EntryRow';
import { PlanActualCard } from '@/components/PlanActualCard';
import { EmptyState } from '@/components/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Sheet } from '@/components/ui/Sheet';
import { useEntries } from '@/store/entries';
import { useLoans } from '@/store/loans';
import { useGoals } from '@/store/goals';
import { useUi } from '@/store/ui';
import { balance, balanceTrend, total } from '@/lib/selectors';
import { aggregateLoans, buildSchedule, dueDayOf } from '@/lib/emi';
import { shiftMonth, shortMonth, labelMonth } from '@/lib/dates';
import { formatINR } from '@/lib/money';

export default function Home() {
  const [balanceDetailsOpen, setBalanceDetailsOpen] = useState(false);
  const { width: screenWidth } = useWindowDimensions();
  const overviewCardWidth = (screenWidth - 32) * 0.9;
  const entries = useEntries((s) => s.entries);
  const { month, setMonth } = useUi();
  const loans = useLoans((s) => s.loans);
  const loanPayments = useLoans((s) => s.payments);
  const goals = useGoals((s) => s.goals);

  const d = useMemo(() => {
    const t = (kind: 'actual' | 'planned', type: 'income' | 'expense' | 'saving') => total(entries, month, kind, type);
    const monthlyTrend = (type: 'income' | 'expense' | 'saving') => Array.from({ length: 6 }, (_, i) => total(entries, shiftMonth(month, i - 5), 'actual', type));
    const previousMonth = shiftMonth(month, -1);
    const actualIncome = t('actual', 'income');
    const incomeSharePct = (amount: number) => actualIncome > 0 ? Math.round((amount / actualIncome) * 100) : 0;
    const expenseActual = t('actual', 'expense');
    const expensePlanned = t('planned', 'expense');
    const savingsActual = t('actual', 'saving');
    const savingsPlanned = t('planned', 'saving');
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
    const paidEmiPrev = paidEmiInMonth(previousMonth);
    return {
      bal: balance(entries, undefined, loanPayments), trend: balanceTrend(entries, month, 6, loanPayments),
      incomeTrend: monthlyTrend('income'), expenseTrend: monthlyTrend('expense'), savingsTrend: monthlyTrend('saving'),
      incomeChange: t('actual', 'income') - total(entries, previousMonth, 'actual', 'income'),
      expenseChange: t('actual', 'expense') - total(entries, previousMonth, 'actual', 'expense'),
      savingsChange: t('actual', 'saving') - total(entries, previousMonth, 'actual', 'saving'),
      incomeSharePct: { income: incomeSharePct(actualIncome), expense: incomeSharePct(t('actual', 'expense')), savings: incomeSharePct(t('actual', 'saving')) },
      plannedOut: t('planned', 'expense') + t('planned', 'saving'),
      actualOut: t('actual', 'expense') + t('actual', 'saving') + paidEmi,
      balanceBreakdown: {
        income: allTime.income,
        expense: allTime.expense,
        savings: allTime.saving,
        paidEmi: paidEmiAllTime,
        monthIncome: actualIncome,
        monthExpense: expenseActual,
        monthSavings: savingsActual,
        monthPaidEmi: paidEmi,
        monthNet: actualIncome - expenseActual - savingsActual - paidEmi,
      },
      expenseVariance: { amount: expenseActual - expensePlanned, pct: variancePct(expenseActual, expensePlanned) },
      savingsVariance: { amount: savingsActual - savingsPlanned, pct: variancePct(savingsActual, savingsPlanned) },
      change: (t('actual', 'income') - t('actual', 'expense') - t('actual', 'saving') - paidEmi) - (total(entries, previousMonth, 'actual', 'income') - total(entries, previousMonth, 'actual', 'expense') - total(entries, previousMonth, 'actual', 'saving') - paidEmiPrev),
      inc: [t('actual', 'income'), t('planned', 'income')], exp: [t('actual', 'expense'), t('planned', 'expense')], sav: [t('actual', 'saving'), t('planned', 'saving')],
      recent,
    };
  }, [entries, month, loanPayments]);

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

  const goalTotals = useMemo(() => {
    const saved = goals.reduce((a, g) => a + g.savedPaise, 0);
    const active = goals.filter((g) => g.savedPaise < g.targetPaise);
    const next = [...active].sort((a, b) => a.targetMonth.localeCompare(b.targetMonth))[0] ?? null;
    return { saved, count: goals.length, active: active.length, next };
  }, [goals]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const open = (type: string) => router.push({ pathname: '/breakdown/[type]', params: { type } });

  const header = <ScreenHeader title={greeting} month={month} onMonthChange={setMonth} overdueCount={overdue} />;
  const allTimeBalanceRows = [
    { label: 'Income', paise: d.balanceBreakdown.income, color: colors.income },
    { label: 'Expenses', paise: -d.balanceBreakdown.expense, color: colors.expense },
    { label: 'Savings', paise: -d.balanceBreakdown.savings, color: colors.savings },
    { label: 'Paid EMIs & prepayments', paise: -d.balanceBreakdown.paidEmi, color: colors.expense },
  ];
  const selectedMonthRows = [
    { label: 'Income', paise: d.balanceBreakdown.monthIncome, color: colors.income },
    { label: 'Expenses', paise: -d.balanceBreakdown.monthExpense, color: colors.expense },
    { label: 'Savings', paise: -d.balanceBreakdown.monthSavings, color: colors.savings },
    { label: 'Paid EMIs & prepayments', paise: -d.balanceBreakdown.monthPaidEmi, color: colors.expense },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Screen refreshable header={header}>
      <ScrollView
        horizontal
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12, paddingRight: 2 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Total balance details"
          accessibilityHint="Opens the balance breakdown"
          onPress={() => setBalanceDetailsOpen(true)}
          style={{
            width: overviewCardWidth,
            backgroundColor: colors.ink,
            borderRadius: radius.hero,
            padding: 14,
            gap: 7,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Feather name="pie-chart" size={14} color={colors.mint} />
              <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 11 }}>Total balance</AppText>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: d.change >= 0 ? 'rgba(95,211,181,0.16)' : 'rgba(255,156,143,0.14)', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 4 }}>
              <Feather name={d.change >= 0 ? 'trending-up' : 'trending-down'} size={11} color={d.change >= 0 ? colors.mint : '#FF9C8F'} />
              <Money paise={d.change} sign variant="caption" color={d.change >= 0 ? colors.mint : '#FF9C8F'} style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10 }} />
              <AppText variant="caption" color={d.change >= 0 ? colors.mint : '#FF9C8F'} style={{ fontSize: 9 }}>vs last mo.</AppText>
            </View>
          </View>

          <View>
            <Money paise={d.bal} variant="display" color={colors.white} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} />
          </View>

          <View style={{ marginTop: 2 }}>
            <Sparkline values={d.trend} width={overviewCardWidth - 28} height={32} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2, marginTop: 4 }}>
              {trendMonths.map((m, i) => (
                <AppText key={i} variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>{m}</AppText>
              ))}
            </View>
          </View>

          <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 7, gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 11 }}>Expenses vs budget</AppText>
              <AppText variant="caption" color={d.expenseVariance.amount <= 0 ? colors.mint : '#FF9C8F'} style={{ fontSize: 11, fontFamily: 'PlusJakartaSans_700Bold' }} numberOfLines={1}>
                <Money paise={d.expenseVariance.amount} sign variant="caption" color={d.expenseVariance.amount <= 0 ? colors.mint : '#FF9C8F'} style={{ fontSize: 11 }} />
                {' · '}{d.expenseVariance.pct === null ? '—' : `${d.expenseVariance.pct > 0 ? '+' : ''}${d.expenseVariance.pct}%`}
              </AppText>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 11 }}>Savings vs budget</AppText>
              <AppText variant="caption" color={d.savingsVariance.amount >= 0 ? colors.mint : '#FF9C8F'} style={{ fontSize: 11, fontFamily: 'PlusJakartaSans_700Bold' }} numberOfLines={1}>
                <Money paise={d.savingsVariance.amount} sign variant="caption" color={d.savingsVariance.amount >= 0 ? colors.mint : '#FF9C8F'} style={{ fontSize: 11 }} />
                {' · '}{d.savingsVariance.pct === null ? '—' : `${d.savingsVariance.pct > 0 ? '+' : ''}${d.savingsVariance.pct}%`}
              </AppText>
            </View>
          </View>
        </Pressable>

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

      {/* Goals */}
      <Pressable accessibilityRole="button" accessibilityLabel="Goals" onPress={() => router.push('/goals')}
        style={{ backgroundColor: colors.savingsTint, borderRadius: radius.card, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: 'rgba(43,91,168,0.14)', alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="target" size={20} color={colors.savings} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="subheading" style={{ fontSize: 15 }}>Goals</AppText>
          {goalTotals.count === 0 ? (
            <AppText variant="caption" color={colors.muted}>No goals yet — create one</AppText>
          ) : (
            <AppText variant="caption" color={colors.savingsText} numberOfLines={1}>
              {goalTotals.active} active{goalTotals.next ? ` · ${goalTotals.next.name} ${labelMonth(goalTotals.next.targetMonth)}` : ' · all funded'}
            </AppText>
          )}
        </View>
        {goalTotals.count > 0 ? (
          <View style={{ alignItems: 'flex-end', gap: 1 }}>
            <AppText variant="caption" color={colors.textSoft} style={{ fontSize: 11 }}>Saved</AppText>
            <Money paise={goalTotals.saved} variant="subheading" />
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
      {balanceDetailsOpen ? (
        <Sheet
          overlay
          maxHeight="88%"
          onDismiss={() => setBalanceDetailsOpen(false)}
          style={{ gap: 12 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: colors.incomeTint, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="pie-chart" size={18} color={colors.income} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="heading" style={{ fontSize: 20 }}>Total balance</AppText>
              <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>All recorded months</AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close total balance details"
              onPress={() => setBalanceDetailsOpen(false)}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center' }}
            >
              <Feather name="x" size={18} color={colors.muted} />
            </Pressable>
          </View>

          <View style={{ backgroundColor: colors.ink, borderRadius: radius.card, padding: 16, gap: 4 }}>
            <AppText variant="label" color={colors.onInkMuted} style={{ fontSize: 10 }}>AVAILABLE BALANCE</AppText>
            <Money paise={d.bal} variant="display" color={colors.white} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} />
            <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 11 }}>
              Income − expenses − savings − paid loan payments
            </AppText>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ gap: 14, paddingBottom: 8 }}
          >
            <View style={{ gap: 7 }}>
              <AppText variant="label" color={colors.muted} style={{ fontSize: 11 }}>ALL-TIME BREAKDOWN</AppText>
              <View style={{ backgroundColor: colors.canvas, borderRadius: radius.card, paddingHorizontal: 14 }}>
                {allTimeBalanceRows.map((row, index) => (
                  <View
                    key={row.label}
                    style={{
                      minHeight: 46,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      borderTopWidth: index ? 1 : 0,
                      borderTopColor: colors.border,
                    }}
                  >
                    <AppText variant="caption" color={colors.textSoft} style={{ flex: 1, fontSize: 12 }}>
                      {row.label}
                    </AppText>
                    <Money paise={row.paise} sign variant="subheading" color={row.color} />
                  </View>
                ))}
                <View style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <AppText variant="subheading">Total balance</AppText>
                  <Money paise={d.bal} variant="subheading" />
                </View>
              </View>
            </View>

            <View style={{ gap: 7 }}>
              <AppText variant="label" color={colors.muted} style={{ fontSize: 11 }}>
                {labelMonth(month).toUpperCase()} ACTIVITY
              </AppText>
              <View style={{ backgroundColor: colors.canvas, borderRadius: radius.card, paddingHorizontal: 14 }}>
                {selectedMonthRows.map((row, index) => (
                  <View
                    key={row.label}
                    style={{
                      minHeight: 46,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      borderTopWidth: index ? 1 : 0,
                      borderTopColor: colors.border,
                    }}
                  >
                    <AppText variant="caption" color={colors.textSoft} style={{ flex: 1, fontSize: 12 }}>
                      {row.label}
                    </AppText>
                    <Money paise={row.paise} sign variant="subheading" color={row.color} />
                  </View>
                ))}
                <View style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <AppText variant="subheading">Net activity</AppText>
                  <Money
                    paise={d.balanceBreakdown.monthNet}
                    sign
                    variant="subheading"
                    color={d.balanceBreakdown.monthNet < 0 ? colors.danger : colors.income}
                  />
                </View>
              </View>
            </View>

            <AppText variant="caption" color={colors.muted} style={{ fontSize: 11, lineHeight: 17 }}>
              Budget entries are excluded. Loan-linked expenses are omitted because paid EMIs and prepayments are counted separately.
            </AppText>
          </ScrollView>
        </Sheet>
      ) : null}
    </View>
  );
}
