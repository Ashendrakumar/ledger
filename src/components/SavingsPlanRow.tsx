import { Pressable, View } from 'react-native';
import { colors } from '@/theme';
import type { SavingsPlan } from '@/types';
import type { SavingsScheduleRow } from '@/lib/savings';
import { formatINR } from '@/lib/money';
import { AppText } from './ui/AppText';
import { Money } from './ui/Money';

/** One scheduled savings contribution row for the Budget / Plan tab. */
export function SavingsPlanRow({
  plan,
  row,
  onPress,
  onPay,
}: {
  plan: SavingsPlan;
  row: SavingsScheduleRow;
  onPress: () => void;
  onPay: () => void;
}) {
  const remaining = Math.max(0, row.scheduledPaise - row.actualPaise - row.plannedPaise);
  const paid = row.status === 'paid' || row.status === 'matured';
  const planned = row.status === 'planned';
  const statusText =
    paid
      ? 'Paid'
      : planned
        ? 'Planned'
        : row.status === 'partial'
          ? `Partial · ${formatINR(remaining)} left`
          : row.status === 'overdue'
            ? 'Overdue'
            : row.status === 'due'
              ? 'Due now'
              : 'Upcoming';
  const statusColor = paid
    ? colors.income
    : planned
      ? colors.savings
      : row.status === 'overdue'
      ? colors.danger
      : row.status === 'partial' || row.status === 'due'
        ? colors.expense
        : colors.muted;
  const canPay = !paid && !planned && remaining > 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${plan.name} contribution ${formatINR(row.scheduledPaise)}, ${statusText}`}
      onPress={onPress}
      style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: colors.border }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <AppText variant="body" style={{ fontSize: 14 }} numberOfLines={1}>
          {plan.name}
        </AppText>
        <AppText variant="caption" color={statusColor} style={{ fontSize: 12 }} numberOfLines={1}>
          {statusText}
        </AppText>
      </View>
      <Money paise={row.scheduledPaise} variant="subheading" style={{ fontSize: 14 }} />
      {canPay ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Mark ${plan.name} contribution as paid`}
          onPress={onPay}
          style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.savingsTint }}
        >
          <AppText variant="caption" color={colors.savings} style={{ fontSize: 11, fontFamily: 'PlusJakartaSans_700Bold' }}>
            Mark paid
          </AppText>
        </Pressable>
      ) : null}
    </Pressable>
  );
}
