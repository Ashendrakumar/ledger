import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SwipableRow } from '@/components/SwipableRow';
import { colors, radius } from '@/theme';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/EmptyState';
import { Money } from '@/components/ui/Money';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useLoans } from '@/store/loans';
import { useEntries } from '@/store/entries';
import { getLoanOverview, aggregateLoans, dueDayOf } from '@/lib/emi';
import { shortMonth, labelMonth } from '@/lib/dates';
import { SwipeActions } from '@/components/ui/SwipeActions';

const iconForLoan = (name: string): React.ComponentProps<typeof Feather>['name'] => {
  const n = name.toLowerCase();
  if (n.includes('car') || n.includes('vehicle') || n.includes('auto')) return 'truck';
  if (n.includes('home') || n.includes('house') || n.includes('mortgage')) return 'home';
  if (n.includes('education') || n.includes('study') || n.includes('student')) return 'book-open';
  if (n.includes('personal')) return 'user';
  return 'percent';
};

export default function Loans() {
  const { loans, payments, remove } = useLoans();
  const removeLoanPaymentEntries = useEntries((s) => s.removeLoanPaymentEntries);
  const [showCompleted, setShowCompleted] = useState(false);

  const rows = useMemo(
    () =>
      loans.map((l) => {
        const ov = getLoanOverview(l, payments);
        const payoffMonth = ov.schedule.length ? ov.schedule[ov.schedule.length - 1].month : undefined;
        return {
          loan: l,
          outstanding: ov.outstanding,
          repaid: ov.paidPrincipal,
          ratio: ov.ratio,
          paidInstallments: ov.paidInstallmentCount,
          pendingInstallments: ov.pendingInstallmentCount,
          nextDue: ov.nextDue,
          overdueCount: ov.overdueCount,
          closedIn: ov.closedIn,
          payoffMonth,
        };
      }),
    [loans, payments],
  );

  const activeRows = rows.filter((r) => r.outstanding > 0);
  const completedRows = rows.filter((r) => r.outstanding <= 0);
  const outstandingTotal = rows.reduce((a, r) => a + r.outstanding, 0);
  const emiTotal = activeRows.reduce((a, r) => a + r.loan.emiPaise, 0);
  const borrowedTotal = rows.reduce((a, r) => a + r.loan.principalPaise, 0);
  const paidTotal = rows.reduce((a, r) => a + r.repaid, 0);
  const paidInstallmentTotal = rows.reduce((a, r) => a + r.paidInstallments, 0);
  const pendingInstallmentTotal = rows.reduce((a, r) => a + r.pendingInstallments, 0);
  const agg = useMemo(() => aggregateLoans(loans, payments), [loans, payments]);
  const nextDue = agg.nextDue;

  const confirmDelete = (loan: (typeof loans)[number]) => {
    const paymentIds = payments.filter((payment) => payment.loanId === loan.id).map((payment) => payment.id);
    Alert.alert('Delete this loan?', `${loan.name} and its recorded payments will be removed. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        remove(loan.id);
        if (paymentIds.length) removeLoanPaymentEntries(paymentIds);
      } },
    ]);
  };

  const renderLoanCard = ({ loan, outstanding, repaid, ratio, paidInstallments, pendingInstallments, nextDue, overdueCount, closedIn, payoffMonth }: (typeof rows)[number]) => {
    const status =
      outstanding <= 0
        ? { label: `Paid off${closedIn ? ` · ${labelMonth(closedIn)}` : ''}`, color: colors.savings }
        : overdueCount > 0
          ? { label: `${overdueCount} overdue`, color: colors.danger }
          : nextDue
            ? { label: `Due ${dueDayOf(loan)} ${shortMonth(nextDue.month)}`, color: colors.muted }
            : null;
    const statusBackground =
      overdueCount > 0
        ? colors.deleteActionTint
        : outstanding <= 0
          ? colors.savingsTint
          : colors.canvas;
  const actions = () => (
    <SwipeActions
      editLabel={`Edit loan ${loan.name}`}
      deleteLabel={`Delete loan ${loan.name}`}
      onEdit={() => router.push({ pathname: '/loan-new', params: { id: loan.id } })}
      onDelete={() => confirmDelete(loan)}
    />
  );
    return (
      <SwipableRow
        key={loan.id}
        renderRightActions={actions}
        containerStyle={{ borderRadius: 22, overflow: 'hidden', marginBottom: 6 }}
      >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Loan ${loan.name}`}
        onPress={() => router.push({ pathname: '/loan/[id]', params: { id: loan.id } })}
      >
        <Card style={{ gap: 13, borderRadius: 22, padding: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.expenseTint, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name={iconForLoan(loan.name)} size={21} color={colors.expense} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <AppText variant="subheading" numberOfLines={1} style={{ flex: 1, minWidth: 0, fontSize: 16 }}>
                  {loan.name}
                </AppText>
                {status ? (
                  <View style={{ maxWidth: '48%', paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: statusBackground }}>
                    <AppText variant="caption" color={status.color} numberOfLines={1} style={{ fontSize: 10 }}>
                      {status.label}
                    </AppText>
                  </View>
                ) : null}
              </View>
              <AppText variant="caption" color={colors.muted} style={{ fontSize: 11 }} numberOfLines={1}>
                {loan.annualRatePct}% p.a. · {loan.tenureMonths} months{payoffMonth ? ` · payoff ${labelMonth(payoffMonth)}` : ''}
              </AppText>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1, minWidth: 0, gap: 4, padding: 11, borderRadius: radius.chip, backgroundColor: colors.canvas }}>
              <AppText variant="caption" color={colors.muted} style={{ fontSize: 10 }}>OUTSTANDING</AppText>
              <Money
                paise={outstanding}
                variant="subheading"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={{ fontSize: 17 }}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 4, padding: 11, borderRadius: radius.chip, backgroundColor: colors.expenseTint }}>
              <AppText variant="caption" color={colors.expenseText} style={{ fontSize: 10 }}>EMI / MONTH</AppText>
              <Money
                paise={loan.emiPaise}
                variant="subheading"
                color={colors.expense}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={{ fontSize: 17 }}
              />
            </View>
          </View>

          <View style={{ gap: 7 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <AppText variant="caption" color={colors.textSoft} style={{ fontSize: 11 }}>Principal repaid</AppText>
              <AppText variant="caption" color={colors.savings} style={{ fontSize: 11 }}>
                {Math.round(ratio * 100)}%
              </AppText>
            </View>
            <ProgressBar ratio={ratio} color={colors.savings} height={6} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <AppText variant="caption" color={colors.textSoft} style={{ fontSize: 10 }}>
                <Money paise={repaid} variant="caption" color={colors.textSoft} /> repaid
              </AppText>
              <AppText variant="caption" color={colors.textSoft} style={{ fontSize: 10 }}>
                of <Money paise={loan.principalPaise} variant="caption" color={colors.textSoft} />
              </AppText>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, padding: 9, borderRadius: radius.chip, backgroundColor: colors.incomeTint }}>
              <Feather name="check-circle" size={14} color={colors.income} />
              <AppText variant="caption" color={colors.income} style={{ fontSize: 11 }} numberOfLines={1}>
                {paidInstallments} cleared
              </AppText>
            </View>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, padding: 9, borderRadius: radius.chip, backgroundColor: colors.canvas }}>
              <Feather name="clock" size={14} color={colors.muted} />
              <AppText variant="caption" color={colors.muted} style={{ fontSize: 11 }} numberOfLines={1}>
                {pendingInstallments} pending
              </AppText>
            </View>
          </View>
        </Card>
      </Pressable>
      </SwipableRow>
    );
  };

  return (
    <Screen
      tabBar={false}
      refreshable
      header={
        <ScreenHeader
          title="Loans & EMI"
          back
          showProfile={false}
          right={
            <Pressable accessibilityRole="button" accessibilityLabel="Add loan" onPress={() => router.push('/loan-new')}
              style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="plus" size={19} color={colors.white} />
            </Pressable>
          }
        />
      }
    >

      {rows.length > 0 ? (
        <View
          style={{
            backgroundColor: colors.ink,
            borderRadius: radius.hero,
            padding: 16,
            gap: 14,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 12,
                  backgroundColor: 'rgba(255,255,255,0.1)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Feather name="pie-chart" size={16} color={colors.mint} />
              </View>
              <View style={{ gap: 1 }}>
                <AppText variant="label" color={colors.onInkMuted} style={{ fontSize: 11 }}>
                  LOAN OVERVIEW
                </AppText>
                <AppText variant="caption" color={colors.white} style={{ fontSize: 12 }}>
                  {loans.length} {loans.length === 1 ? 'loan' : 'loans'} tracked
                </AppText>
              </View>
            </View>
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: radius.pill,
                backgroundColor: 'rgba(255,255,255,0.08)',
              }}
            >
              <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
                {activeRows.length} active
              </AppText>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 9 }}>
            <View style={{ flex: 1, minWidth: 0, justifyContent: 'center', gap: 4 }}>
              <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
                OUTSTANDING BALANCE
              </AppText>
              <Money
                paise={outstandingTotal}
                variant="display"
                color={colors.white}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={{ fontSize: 29 }}
              />
            </View>
            <View
              style={{
                width: '38%',
                minWidth: 100,
                justifyContent: 'center',
                gap: 4,
                padding: 11,
                borderRadius: radius.card,
                backgroundColor: 'rgba(255,255,255,0.07)',
              }}
            >
              <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
                EMI / MONTH
              </AppText>
              <Money
                paise={emiTotal}
                variant="subheading"
                color={colors.mint}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              />
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 11 }}>
                Principal repaid
              </AppText>
              <AppText variant="caption" color={colors.mint} style={{ fontSize: 11 }}>
                {borrowedTotal ? Math.round((paidTotal / borrowedTotal) * 100) : 0}%
              </AppText>
            </View>
            <ProgressBar
              ratio={borrowedTotal ? paidTotal / borrowedTotal : 0}
              color={colors.mint}
              track="rgba(255,255,255,0.15)"
              height={6}
            />
            <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
              <Money paise={paidTotal} variant="caption" color={colors.onInkMuted} /> repaid of{' '}
              <Money paise={borrowedTotal} variant="caption" color={colors.onInkMuted} />
            </AppText>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View
              style={{
                flex: 1,
                minWidth: 0,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                padding: 10,
                borderRadius: radius.chip,
                backgroundColor: 'rgba(95,211,181,0.12)',
              }}
            >
              <Feather name="check-circle" size={15} color={colors.mint} />
              <View style={{ minWidth: 0 }}>
                <AppText variant="subheading" color={colors.white} style={{ fontSize: 14 }}>
                  {paidInstallmentTotal}
                </AppText>
                <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
                  cleared
                </AppText>
              </View>
            </View>
            <View
              style={{
                flex: 1,
                minWidth: 0,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                padding: 10,
                borderRadius: radius.chip,
                backgroundColor: 'rgba(255,255,255,0.06)',
              }}
            >
              <Feather name="clock" size={15} color={colors.onInkMuted} />
              <View style={{ minWidth: 0 }}>
                <AppText variant="subheading" color={colors.white} style={{ fontSize: 14 }}>
                  {pendingInstallmentTotal}
                </AppText>
                <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
                  pending
                </AppText>
              </View>
            </View>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 11,
              paddingVertical: 9,
              borderRadius: radius.chip,
              backgroundColor: agg.overdue > 0 ? 'rgba(179,38,30,0.2)' : 'rgba(255,255,255,0.06)',
            }}
          >
            <Feather
              name={agg.overdue > 0 ? 'alert-circle' : nextDue ? 'calendar' : 'check-circle'}
              size={15}
              color={agg.overdue > 0 ? '#FF9C8F' : colors.mint}
            />
            {agg.overdue > 0 ? (
              <AppText variant="caption" color="#FF9C8F" style={{ flex: 1, fontSize: 11 }}>
                {agg.overdue} installment{agg.overdue === 1 ? '' : 's'} overdue
              </AppText>
            ) : nextDue ? (
              <AppText variant="caption" color={colors.onInkMuted} style={{ flex: 1, fontSize: 11 }}>
                Next EMI <Money paise={nextDue.emi} variant="caption" color={colors.white} /> ·{' '}
                {dueDayOf(loans.find((loan) => loan.id === nextDue.loanId)!)} {labelMonth(nextDue.month)}
              </AppText>
            ) : (
              <AppText variant="caption" color={colors.mint} style={{ flex: 1, fontSize: 11 }}>
                All loans paid off
              </AppText>
            )}
          </View>
        </View>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState
          title="No loans yet"
          description="Add a loan to track its EMI, interest, and repayment progress."
          actionLabel="Add loan"
          onAction={() => router.push('/loan-new')}
          variant="loan"
          hint="Paid EMIs are added to your expenses automatically."
        />
      ) : (
        <>
          {activeRows.map(renderLoanCard)}
          {completedRows.length > 0 ? (
            <View style={{ gap: 10 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showCompleted ? 'Hide completed loans' : 'Show completed loans'}
                onPress={() => setShowCompleted((v) => !v)}
                style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}
              >
                <AppText variant="subheading">Completed loans ({completedRows.length})</AppText>
                <Feather name={showCompleted ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
              </Pressable>
              {showCompleted ? completedRows.map(renderLoanCard) : null}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
