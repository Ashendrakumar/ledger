import { useMemo, useState } from 'react';
import { Pressable, SectionList, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { colors } from '@/theme';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { Segmented } from '@/components/ui/Segmented';
import { useLoans } from '@/store/loans';
import { getLoanOverview } from '@/lib/emi';
import { formatINR } from '@/lib/money';
import { labelMonth } from '@/lib/dates';
import type { RowStatus } from '@/lib/emi';

const STATUS_META: Record<RowStatus, { icon: React.ComponentProps<typeof Feather>['name']; fg: string; bg: string; label: string }> = {
  paid:     { icon: 'check',        fg: colors.income,  bg: colors.incomeTint,  label: 'Paid' },
  planned:  { icon: 'calendar',     fg: colors.savings, bg: colors.savingsTint, label: 'Planned' },
  partial:  { icon: 'clock',        fg: colors.expense, bg: colors.expenseTint, label: 'Partial' },
  overdue:  { icon: 'alert-circle', fg: colors.danger,  bg: colors.expenseTint, label: 'Overdue' },
  due:      { icon: 'clock',        fg: colors.expense, bg: colors.expenseTint, label: 'Due' },
  upcoming: { icon: 'clock',        fg: colors.muted,   bg: colors.canvas,      label: 'Upcoming' },
  closed:   { icon: 'check-circle', fg: colors.muted,   bg: colors.canvas,      label: 'Closed' },
};

type ScheduleTab = 'paid' | 'scheduled';

export default function LoanSchedule() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loans, payments } = useLoans();
  const loan = loans.find((l) => l.id === id);
  const ov = useMemo(() => (loan ? getLoanOverview(loan, payments) : null), [loan, payments]);
  const [tab, setTab] = useState<ScheduleTab>('scheduled');

  if (!loan || !ov) {
    return (
      <Screen tabBar={false} refreshable header={<ScreenHeader title="Payments & schedule" back />}>
        <AppText color={colors.muted}>Loan not found.</AppText>
      </Screen>
    );
  }

  const rows = ov.schedule;
  const loanPayments = payments.filter((p) => p.loanId === loan.id);
  const paidRows = rows.filter((r) => r.status === 'paid' || r.status === 'closed');
  const scheduledRows = rows.filter((r) => r.status !== 'paid' && r.status !== 'closed');
  const visibleRows = tab === 'paid' ? paidRows : scheduledRows;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        tabBar={false}
        refreshable
        header={<ScreenHeader title="Payments & schedule" back subtitle={`${loan.name} · ${loanPayments.length} payment${loanPayments.length === 1 ? '' : 's'}`} />}
      >
        <Segmented
          options={[
            { value: 'paid', label: `Paid (${paidRows.length})` },
            { value: 'scheduled', label: `Scheduled (${scheduledRows.length})` },
          ]}
          value={tab}
          onChange={setTab}
        />
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <SectionList
            sections={[{ title: '', data: visibleRows }]}
            keyExtractor={(r) => r.month}
            scrollEnabled={false}
            renderItem={({ item, index }) => {
              const meta = STATUS_META[item.status];
              const paid = item.status === 'paid';
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${labelMonth(item.month)} installment, ${meta.label}`}
                  onPress={() => { if (item.status !== 'closed') router.push({ pathname: '/loan-payment', params: { loanId: loan.id, month: item.month } }); }}
                  style={{ gap: 6, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: index ? 1 : 0, borderTopColor: paid ? 'transparent' : colors.border }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'space-between' }}>
                    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: paid ? 'rgba(11,110,100,0.16)' : meta.bg, alignItems: 'center', justifyContent: 'center' }}>
                        <Feather name={meta.icon} size={16} color={paid ? colors.income : meta.fg} />
                      </View>
                      <AppText variant="subheading" numberOfLines={1}>{labelMonth(item.month)}</AppText>
                      <AppText variant="caption" color={paid ? colors.income : meta.fg} style={{ fontSize: 10, fontFamily: 'PlusJakartaSans_700Bold' }}>{meta.label.toUpperCase()}</AppText>
                    </View>
                    <Money paise={item.emi} variant="subheading" color={paid ? colors.income : undefined} style={{ fontFamily: 'PlusJakartaSans_800ExtraBold' }} />
                  </View>
                  {item.status !== 'closed' ? (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 44 }}>
                      <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>Interest {formatINR(item.interest)}</AppText>
                      <AppText variant="caption" color={colors.savings} style={{ fontSize: 12, fontFamily: 'PlusJakartaSans_700Bold' }}>Principal {formatINR(item.principal)}</AppText>
                    </View>
                  ) : null}
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <View style={{ padding: 16 }}>
                <AppText color={colors.muted}>
                  {tab === 'paid' ? 'No paid installments yet.' : 'No scheduled installments.'}
                </AppText>
              </View>
            }
          />
        </Card>
      </Screen>

    </View>
  );
}
