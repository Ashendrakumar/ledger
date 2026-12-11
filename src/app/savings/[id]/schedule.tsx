import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { colors } from '@/theme';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { Segmented } from '@/components/ui/Segmented';
import { SavingsStatusPill, type SavingsPillStatus } from '@/components/SavingsStatusPill';
import { useSavings } from '@/store/savings';
import { buildSavingsSchedule } from '@/lib/savings';
import { formatINR } from '@/lib/money';
import { labelMonth } from '@/lib/dates';

type ScheduleTab = 'paid' | 'scheduled';
type Row =
  | { key: string; kind: 'installment'; month: string; amountPaise: number; status: SavingsPillStatus; detail: string; cumulativePaise: number; projectedPaise: number }
  | { key: string; kind: 'deposit'; id: string; month: string; amountPaise: number; status: SavingsPillStatus; detail: string };

const rowStatus = (status: string): SavingsPillStatus => {
  if (status === 'paid') return 'paid';
  if (status === 'partial') return 'partial';
  if (status === 'planned') return 'planned';
  if (status === 'overdue') return 'overdue';
  if (status === 'due') return 'due';
  return 'upcoming';
};

export default function SavingsSchedule() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const plans = useSavings((s) => s.plans);
  const contributions = useSavings((s) => s.contributions);
  const plan = plans.find((item) => item.id === id);
  const [tab, setTab] = useState<ScheduleTab>('scheduled');

  const schedule = useMemo(() => (plan ? buildSavingsSchedule(plan, contributions) : []), [plan, contributions]);

  if (!plan) {
    return (
      <Screen tabBar={false} refreshable header={<ScreenHeader title="Contributions & schedule" back />}>
        <AppText color={colors.muted}>Savings plan not found.</AppText>
      </Screen>
    );
  }

  const planContributions = contributions.filter((item) => item.planId === plan.id);
  const lumpSums = planContributions.filter((item) => item.lumpSum && item.kind === 'actual');

  const installmentRows: Row[] = schedule.map((row) => ({
    key: row.month,
    kind: 'installment',
    month: row.month,
    amountPaise: row.scheduledPaise,
    status: rowStatus(row.status),
    detail:
      row.status === 'paid'
        ? `Paid ${formatINR(row.actualPaise)}`
        : row.status === 'partial'
          ? `${formatINR(row.actualPaise)} of ${formatINR(row.scheduledPaise)}`
          : row.plannedPaise > 0
            ? `Planned ${formatINR(row.plannedPaise)}`
            : `${row.status === 'overdue' ? 'Overdue' : row.status === 'due' ? 'Due now' : 'Upcoming'}`,
    cumulativePaise: row.cumulativeInvestedPaise,
    projectedPaise: row.projectedValuePaise,
  }));

  const depositRows: Row[] = lumpSums.map((item) => ({
    key: `deposit-${item.id}`,
    kind: 'deposit',
    id: item.id,
    month: item.month,
    amountPaise: item.amountPaise,
    status: 'paid',
    detail: item.note ?? 'Extra deposit',
  }));

  const paidRows = [...installmentRows.filter((row) => row.status === 'paid'), ...depositRows].sort((a, b) => b.month.localeCompare(a.month));
  const scheduledRows = installmentRows.filter((row) => row.status !== 'paid');
  const visibleRows = tab === 'paid' ? paidRows : scheduledRows;

  const openRow = (row: Row) => {
    if (row.kind === 'deposit') {
      router.push({ pathname: '/savings-payment', params: { planId: plan.id, month: row.month, contributionId: row.id, lumpSum: '1' } });
      return;
    }
    router.push({ pathname: '/savings-payment', params: { planId: plan.id, month: row.month } });
  };

  return (
    <Screen
      tabBar={false}
      refreshable
      header={<ScreenHeader title="Contributions & schedule" back subtitle={`${plan.name} · ${planContributions.length} recorded`} />}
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
        {visibleRows.length === 0 ? (
          <View style={{ padding: 16 }}>
            <AppText color={colors.muted}>
              {tab === 'paid' ? 'No contributions recorded yet.' : 'No scheduled installments.'}
            </AppText>
          </View>
        ) : (
          visibleRows.map((row, index) => (
            <Pressable
              key={row.key}
              accessibilityRole="button"
              accessibilityLabel={`${labelMonth(row.month)} ${row.kind === 'deposit' ? 'deposit' : 'installment'}, ${formatINR(row.amountPaise)}`}
              onPress={() => openRow(row)}
              style={{ gap: 6, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: index ? 1 : 0, borderTopColor: colors.border }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'space-between' }}>
                <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 11,
                      backgroundColor: row.status === 'paid' ? colors.incomeTint : row.status === 'overdue' ? colors.expenseTint : colors.canvas,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Feather
                      name={row.kind === 'deposit' ? 'plus-circle' : row.status === 'paid' ? 'check' : row.status === 'overdue' ? 'alert-circle' : 'calendar'}
                      size={16}
                      color={row.status === 'paid' ? colors.income : row.status === 'overdue' ? colors.danger : colors.muted}
                    />
                  </View>
                  <View style={{ gap: 3, minWidth: 0, flexShrink: 1 }}>
                    <AppText variant="subheading" numberOfLines={1}>{labelMonth(row.month)}</AppText>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <SavingsStatusPill status={row.status} compact />
                      <AppText variant="caption" color={colors.muted} style={{ fontSize: 11 }} numberOfLines={1}>
                        {row.kind === 'deposit' ? 'Extra deposit' : row.detail}
                      </AppText>
                    </View>
                  </View>
                </View>
                <Money paise={row.amountPaise} variant="subheading" color={row.status === 'paid' ? colors.income : undefined} />
              </View>
              {row.kind === 'installment' ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 44, gap: 8 }}>
                  <AppText variant="caption" color={colors.muted} style={{ fontSize: 11 }}>
                    Invested {formatINR(row.cumulativePaise)}
                  </AppText>
                  <AppText variant="caption" color={colors.savings} style={{ fontSize: 11 }}>
                    Value {formatINR(row.projectedPaise)}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          ))
        )}
      </Card>
    </Screen>
  );
}
