import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '@/theme';
import type { SavingsPlan } from '@/types';
import type { SavingsScheduleRow } from '@/lib/savings';
import { SAVINGS_PRODUCTS, savingsTypeColors } from '@/lib/savingsProducts';
import { formatINR } from '@/lib/money';
import { AppText } from './ui/AppText';
import { Money } from './ui/Money';
import { SavingsStatusPill } from './SavingsStatusPill';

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
  const product = SAVINGS_PRODUCTS[plan.type];
  const tone = savingsTypeColors(plan.type);
  const remaining = Math.max(0, row.scheduledPaise - row.actualPaise - row.plannedPaise);
  const status =
    row.status === 'paid'
      ? 'paid'
      : row.status === 'partial'
        ? 'partial'
        : row.status === 'planned'
          ? 'planned'
          : row.status === 'overdue'
            ? 'overdue'
            : row.status === 'due'
              ? 'due'
              : 'upcoming';
  const statusText =
    status === 'paid'
      ? 'Paid'
      : status === 'partial'
        ? `Partial · ${formatINR(remaining)} left`
        : status === 'planned'
          ? 'Planned'
          : status === 'overdue'
            ? 'Overdue'
            : status === 'due'
              ? 'Due now'
              : 'Upcoming';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${plan.name} contribution ${formatINR(row.scheduledPaise)}, ${statusText}`}
      onPress={onPress}
      style={{ minHeight: 62, paddingHorizontal: 16, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 11, borderTopWidth: 1, borderTopColor: colors.border }}
    >
      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: tone.tint, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={product.icon} size={17} color={tone.fg} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <AppText variant="body" style={{ fontSize: 14 }} numberOfLines={1}>
          {plan.name}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <SavingsStatusPill status={status} compact />
          <AppText variant="caption" color={colors.muted} style={{ fontSize: 10 }} numberOfLines={1}>
            {product.shortLabel}
          </AppText>
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Money paise={row.scheduledPaise} variant="subheading" style={{ fontSize: 14 }} />
        {status !== 'paid' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Record ${plan.name} contribution for this month`}
            onPress={onPay}
            style={({ pressed }) => ({
              height: 44,
              minWidth: 58,
              paddingHorizontal: 10,
              borderRadius: 12,
              backgroundColor: pressed ? tone.tint : tone.fg,
              alignItems: 'center',
              justifyContent: 'center',
            })}
          >
            <AppText variant="caption" color={colors.white} style={{ fontSize: 11 }}>
              Pay
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}
