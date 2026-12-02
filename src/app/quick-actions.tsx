import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useMemo } from 'react';
import { dueDayOf, getLoanOverview } from '@/lib/emi';
import { formatINR } from '@/lib/money';
import { labelMonth, monthKey } from '@/lib/dates';
import { useLoans } from '@/store/loans';
import { colors } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { Sheet } from '@/components/ui/Sheet';
import { SheetActions } from '@/components/ui/SheetActions';

export default function QuickActions() {
  const { loans, payments } = useLoans();
  const overdueInstallments = useMemo(() => {
    const today = new Date();
    const currentMonth = monthKey(today);
    return loans.flatMap((loan) =>
      getLoanOverview(loan, payments, today).schedule
        .filter((row) =>
          !row.paid &&
          (row.month < currentMonth || (row.month === currentMonth && today.getDate() >= dueDayOf(loan))),
        )
        .map((row) => ({
          loanId: loan.id,
          id: `${loan.id}:${row.month}`,
          loanName: loan.name,
          month: row.month,
          amountPaise: Math.max(0, row.emi - row.paidAmount),
        })),
    ).sort((a, b) => a.month.localeCompare(b.month) || a.loanName.localeCompare(b.loanName));
  }, [loans, payments]);
  const overdueCount = overdueInstallments.length;
  const hasOverdue = overdueCount > 0;
  const affectedLoanCount = new Set(overdueInstallments.map((item) => item.loanId)).size;

  return (
    <Sheet
      footer={
        <SheetActions
          primaryLabel="Settings"
          onPrimary={() => router.replace('/settings')}
          closeLabel="Cancel"
        />
      }
    >
      <ScrollView
        style={{ flexShrink: 1 }}
        contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="heading" style={{ fontSize: 22 }}>Quick actions</AppText>
        <View
          accessibilityRole="summary"
          accessibilityLabel={
            hasOverdue
              ? `EMI reminder. ${overdueCount} loan instalment${overdueCount === 1 ? ' is' : 's are'} overdue.`
              : 'All caught up. No overdue EMIs or alerts right now.'
          }
          style={{
            overflow: 'hidden',
            borderRadius: 22,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.card,
            shadowColor: colors.ink,
            shadowOffset: { width: 0, height: 5 },
            shadowOpacity: 0.06,
            shadowRadius: 12,
            elevation: 2,
          }}
        >
          <View style={{ height: 4, backgroundColor: hasOverdue ? colors.expense : colors.income }} />
          <View style={{ padding: 16, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: hasOverdue ? colors.expenseTint : colors.incomeTint,
                }}
              >
                <Feather
                  name={hasOverdue ? 'bell' : 'check'}
                  size={21}
                  color={hasOverdue ? colors.danger : colors.income}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <AppText variant="label" color={hasOverdue ? colors.danger : colors.income} style={{ fontSize: 10 }}>
                  EMI REMINDER
                </AppText>
                <AppText variant="subheading" numberOfLines={1}>
                  {hasOverdue ? 'Overdue instalments' : 'All caught up'}
                </AppText>
              </View>
              <View
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  borderRadius: 999,
                  backgroundColor: hasOverdue ? colors.expenseTint : colors.incomeTint,
                }}
              >
                <AppText variant="label" color={hasOverdue ? colors.danger : colors.income} style={{ fontSize: 10 }}>
                  {hasOverdue ? `${overdueCount} overdue` : 'CLEAR'}
                </AppText>
              </View>
            </View>
            <View style={{ height: 1, backgroundColor: colors.border }} />
            <AppText variant="caption" color={colors.textSoft} style={{ fontSize: 13, lineHeight: 19 }}>
              {hasOverdue
                ? `${overdueCount} overdue instalment${overdueCount === 1 ? '' : 's'} across ${affectedLoanCount} loan${affectedLoanCount === 1 ? '' : 's'}. Review each payment below.`
                : 'No overdue EMIs or alerts right now.'}
            </AppText>
          </View>
        </View>
        {overdueInstallments.map((item) => (
          <View
            key={item.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 14,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.card,
            }}
          >
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.expenseTint,
              }}
            >
              <Feather name="calendar" size={18} color={colors.danger} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <AppText variant="subheading" numberOfLines={1}>{item.loanName}</AppText>
              <AppText variant="caption" color={colors.textSoft} numberOfLines={1}>
                {labelMonth(item.month)} · {formatINR(item.amountPaise)} remaining
              </AppText>
            </View>
            <View style={{ paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.expenseTint }}>
              <AppText variant="label" color={colors.danger} style={{ fontSize: 9 }}>OVERDUE</AppText>
            </View>
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}
