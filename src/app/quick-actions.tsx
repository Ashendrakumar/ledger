import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useMemo } from 'react';
import { useAuth } from '@/store/auth';
import { useSmsCapture } from '@/store/smsCapture';
import { dueDayOf, getLoanOverview } from '@/lib/emi';
import { formatINR } from '@/lib/money';
import { labelMonth, monthKey } from '@/lib/dates';
import { useLoans } from '@/store/loans';
import { colors } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { Sheet } from '@/components/ui/Sheet';
import { SheetActions } from '@/components/ui/SheetActions';
import { ShortcutCard } from '@/components/ui/ShortcutCard';
import { useSavings } from '@/store/savings';
import { aggregateSavings } from '@/lib/savings';

export default function QuickActions() {
  const { loans, payments } = useLoans();
  const user = useAuth((s) => s.user);
  const isGuest = useAuth((s) => s.isGuest);
  const pendingSmsCount = useSmsCapture((s) => s.suggestions.filter((item) => item.status === 'pending').length);
  const savingsPlans = useSavings((s) => s.plans);
  const savingsContributions = useSavings((s) => s.contributions);
  const savingsAlerts = useMemo(() => aggregateSavings(savingsPlans, savingsContributions).overdue, [savingsPlans, savingsContributions]);
  const userName = user?.name?.trim() || user?.email.split('@')[0] || ' there';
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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="user" size={22} color={colors.white} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText variant="caption" color={colors.muted}>{isGuest ? 'Guest account' : 'Signed in as'}</AppText>
            <AppText variant="heading" numberOfLines={1} style={{ fontSize: 20 }}>{userName}</AppText>
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <AppText variant="label" color={colors.muted}>QUICK ACCESS</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <ShortcutCard
              label="SMS capture"
              description="Scan bank alerts and review transactions"
              icon="message-square"
              tint={colors.editActionTint}
              iconColor={colors.editAction}
              count={pendingSmsCount}
              onPress={() => router.push('/sms-capture')}
            />
            <ShortcutCard
              label="Categories"
              description="Organise your income and expenses"
              icon="grid"
              tint={colors.incomeTint}
              iconColor={colors.income}
              onPress={() => router.push('/categories')}
            />
            <ShortcutCard
              label="Saving plans"
              description="SIP, RD, FD and goal progress"
              icon="target"
              tint={colors.savingsTint}
              iconColor={colors.savings}
              count={savingsAlerts}
              onPress={() => router.push('/savings')}
            />
            <ShortcutCard
              label="Loans"
              description="Track EMIs and repayments"
              icon="credit-card"
              tint={colors.expenseTint}
              iconColor={colors.expense}
              count={overdueCount}
              onPress={() => router.push('/loans')}
            />
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open notifications"
          onPress={() => router.push('/notifications')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card }}
        >
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.savingsTint, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="bell" size={20} color={colors.savings} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <AppText variant="subheading">Notifications</AppText>
            <AppText variant="caption" color={colors.textSoft} numberOfLines={1}>
              {hasOverdue || pendingSmsCount > 0
                ? `${hasOverdue ? `${overdueCount} overdue EMI${overdueCount === 1 ? '' : 's'}` : ''}${hasOverdue && pendingSmsCount > 0 ? ' · ' : ''}${pendingSmsCount > 0 ? `${pendingSmsCount} SMS to review` : ''}`
                : 'No new alerts right now'}
            </AppText>
          </View>
          <Feather name="chevron-right" size={18} color={colors.muted} />
        </Pressable>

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
