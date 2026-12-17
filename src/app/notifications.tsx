import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { colors } from '@/theme';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { EmptyState } from '@/components/EmptyState';
import { useLoans } from '@/store/loans';
import { useSavings } from '@/store/savings';
import { useSettings } from '@/store/settings';
import { useSmsCapture } from '@/store/smsCapture';
import { getLoanOverview, dueDayOf } from '@/lib/emi';
import { buildSavingsSchedule, dueDayOf as savingsDueDayOf, getSavingsOverview } from '@/lib/savings';
import { labelMonth, monthKey } from '@/lib/dates';

type NotificationItem = {
  id: string;
  kind: 'loan' | 'savings' | 'sms' | 'budget';
  title: string;
  detail: string;
  amountPaise?: number;
  tone: 'danger' | 'warning' | 'info' | 'mint';
  route: Href;
};

const toneColor = (tone: NotificationItem['tone']) =>
  tone === 'danger' ? colors.danger : tone === 'warning' ? colors.expense : tone === 'mint' ? colors.income : colors.primary;
const toneTint = (tone: NotificationItem['tone']) =>
  tone === 'danger' ? colors.expenseTint : tone === 'warning' ? colors.expenseTint : tone === 'mint' ? colors.incomeTint : colors.savingsTint;
const toneIcon = (tone: NotificationItem['tone']): React.ComponentProps<typeof Feather>['name'] =>
  tone === 'danger' ? 'alert-circle' : tone === 'warning' ? 'clock' : tone === 'mint' ? 'check-circle' : 'bell';

export default function Notifications() {
  const loans = useLoans((s) => s.loans);
  const loanPayments = useLoans((s) => s.payments);
  const plans = useSavings((s) => s.plans);
  const contributions = useSavings((s) => s.contributions);
  const settings = useSettings();
  const pendingSms = useSmsCapture((s) => s.suggestions.filter((item) => item.status === 'pending').length);
  const [showAll, setShowAll] = useState(false);
  const today = useMemo(() => new Date(), []);
  const currentMonth = monthKey(today);

  const items = useMemo<NotificationItem[]>(() => {
    const result: NotificationItem[] = [];

    for (const loan of loans) {
      const overview = getLoanOverview(loan, loanPayments, today);
      for (const row of overview.schedule) {
        if (row.closed || row.paid || row.month > currentMonth) continue;
        const overdue = row.month < currentMonth || (row.month === currentMonth && today.getDate() >= dueDayOf(loan));
        const remaining = Math.max(0, row.emi - row.paidAmount);
        if (!overdue || remaining <= 0) continue;
        result.push({
          id: `loan-${loan.id}-${row.month}`,
          kind: 'loan',
          title: `${loan.name} EMI overdue`,
          detail: `${labelMonth(row.month)} installment · due ${dueDayOf(loan)}`,
          amountPaise: remaining,
          tone: 'danger',
          route: `/loan/${loan.id}` as Href,
        });
      }
    }

    for (const plan of plans) {
      const overview = getSavingsOverview(plan, contributions, today);
      if (overview.displayStatus !== 'active') continue;
      const schedule = buildSavingsSchedule(plan, contributions, today);
      for (const row of schedule) {
        if (row.month > currentMonth || row.status === 'paid' || row.status === 'planned') continue;
        const due = row.month < currentMonth || (row.month === currentMonth && today.getDate() >= savingsDueDayOf(plan));
        const remaining = Math.max(0, row.scheduledPaise - row.actualPaise - row.plannedPaise);
        if (!due || remaining <= 0) continue;
        result.push({
          id: `savings-${plan.id}-${row.month}`,
          kind: 'savings',
          title: `${plan.name} installment due`,
          detail: `${labelMonth(row.month)} contribution · due ${savingsDueDayOf(plan)}`,
          amountPaise: remaining,
          tone: 'warning',
          route: `/savings/${plan.id}` as Href,
        });
      }
    }

    if (pendingSms > 0) {
      result.push({
        id: 'sms-suggestions',
        kind: 'sms',
        title: `${pendingSms} SMS transaction${pendingSms === 1 ? '' : 's'} to review`,
        detail: 'Bank alerts found on this device, waiting for your approval.',
        tone: 'info',
        route: '/sms-capture',
      });
    }

    if (settings.budgetAlerts || settings.billReminders) {
      result.push({
        id: 'reminders-status',
        kind: 'budget',
        title: 'Reminders are on',
        detail: [
          settings.billReminders ? 'EMI & savings due-date alerts' : null,
          settings.budgetAlerts ? 'Budget alerts' : null,
        ].filter(Boolean).join(' · '),
        tone: 'mint',
        route: '/settings',
      });
    }

    return result.sort((a, b) => (a.kind === 'loan' ? -1 : b.kind === 'loan' ? 1 : 0));
  }, [loans, loanPayments, plans, contributions, settings.billReminders, settings.budgetAlerts, pendingSms, today, currentMonth]);

  const visible = showAll ? items : items.slice(0, 5);

  return (
    <Screen tabBar={false} refreshable header={<ScreenHeader title="Notifications" back showProfile={false} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AppText variant="subheading">All notifications</AppText>
        <AppText variant="caption" color={colors.muted}>{items.length} total</AppText>
      </View>

      {items.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="Overdue EMIs, savings installments and SMS review requests will appear here."
          actionLabel="Open settings"
          onAction={() => router.push('/settings')}
          variant="actual"
        />
      ) : (
        <>
          {visible.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}. ${item.detail}`}
              onPress={() => router.push(item.route)}
              style={{ minHeight: 44 }}
            >
              <Card style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: toneTint(item.tone), alignItems: 'center', justifyContent: 'center' }}>
                    <Feather name={toneIcon(item.tone)} size={20} color={toneColor(item.tone)} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                    <AppText variant="subheading" numberOfLines={1}>{item.title}</AppText>
                    <AppText variant="caption" color={colors.textSoft} numberOfLines={2}>{item.detail}</AppText>
                  </View>
                  {item.amountPaise ? <Money paise={item.amountPaise} variant="subheading" color={toneColor(item.tone)} /> : null}
                  <Feather name="chevron-right" size={18} color={colors.muted} />
                </View>
              </Card>
            </Pressable>
          ))}
          {items.length > 5 ? (
            <Pressable accessibilityRole="button" onPress={() => setShowAll((value) => !value)} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
              <AppText variant="subheading" color={colors.income}>{showAll ? 'Show less' : `Show ${items.length - 5} more`}</AppText>
            </Pressable>
          ) : null}
        </>
      )}
    </Screen>
  );
}
