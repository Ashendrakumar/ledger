import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '@/theme';
import { AppText } from './ui/AppText';

export type SavingsPillStatus =
  | 'active'
  | 'paused'
  | 'matured'
  | 'completed'
  | 'paid'
  | 'partial'
  | 'planned'
  | 'due'
  | 'overdue'
  | 'upcoming';

const META: Record<
  SavingsPillStatus,
  { label: string; icon: React.ComponentProps<typeof Feather>['name']; fg: string; bg: string }
> = {
  active: { label: 'Active', icon: 'trending-up', fg: colors.savings, bg: colors.savingsTint },
  paused: { label: 'Paused', icon: 'pause-circle', fg: colors.muted, bg: colors.canvas },
  matured: { label: 'Matured', icon: 'award', fg: colors.income, bg: colors.incomeTint },
  completed: { label: 'Completed', icon: 'check-circle', fg: colors.income, bg: colors.incomeTint },
  paid: { label: 'Paid', icon: 'check', fg: colors.income, bg: colors.incomeTint },
  partial: { label: 'Partial', icon: 'clock', fg: colors.expense, bg: colors.expenseTint },
  planned: { label: 'Planned', icon: 'calendar', fg: colors.savings, bg: colors.savingsTint },
  due: { label: 'Due', icon: 'clock', fg: colors.expense, bg: colors.expenseTint },
  overdue: { label: 'Overdue', icon: 'alert-circle', fg: colors.danger, bg: colors.expenseTint },
  upcoming: { label: 'Upcoming', icon: 'clock', fg: colors.muted, bg: colors.canvas },
};

/** Text + icon status pill. Never colour-only, so it stays readable for everyone. */
export function SavingsStatusPill({
  status,
  label,
  compact = false,
}: {
  status: SavingsPillStatus;
  label?: string;
  compact?: boolean;
}) {
  const meta = META[status];
  return (
    <View
      accessibilityLabel={label ?? meta.label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: compact ? 7 : 9,
        paddingVertical: compact ? 3 : 5,
        borderRadius: radius.pill,
        backgroundColor: meta.bg,
        flexShrink: 0,
      }}
    >
      <Feather name={meta.icon} size={compact ? 10 : 11} color={meta.fg} />
      <AppText variant="caption" color={meta.fg} style={{ fontSize: compact ? 10 : 11 }} numberOfLines={1}>
        {label ?? meta.label}
      </AppText>
    </View>
  );
}
