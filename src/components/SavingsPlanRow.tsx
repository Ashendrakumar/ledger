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
      <View style={{ alignItems: 'flex-end', gap: 5 }}>
        <Money paise={row.scheduledPaise} variant="subheading" style={{ fontSize: 14 }} />
        {status === 'paid' ? (
          <View
            style={{
              minHeight: 36,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 11,
              borderRadius: 999,
              backgroundColor: colors.incomeTint,
            }}
          >
            <Feather name="check" size={14} color={colors.income} />
            <AppText variant="caption" color={colors.income} style={{ fontSize: 12 }}>
              Paid
            </AppText>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Pay ${plan.name} contribution for this month`}
            onPress={onPay}
            style={({ pressed }) => ({
              minHeight: 36,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 11,
              borderRadius: 999,
              backgroundColor: tone.tint,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Feather name="check" size={14} color={tone.text} />
            <AppText variant="caption" color={tone.text} style={{ fontSize: 12 }}>
              Pay
            </AppText>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
}
