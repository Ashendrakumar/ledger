import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '@/theme';
import { AppText } from './AppText';

export type StatusTone = 'positive' | 'info' | 'warning' | 'danger' | 'neutral';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

/** Tone palette resolved per render, so badges stay correct in light and dark themes. */
function toneColors(tone: StatusTone): { fg: string; bg: string } {
  switch (tone) {
    case 'positive':
      return { fg: colors.income, bg: colors.incomeTint };
    case 'info':
      return { fg: colors.savings, bg: colors.savingsTint };
    case 'warning':
      return { fg: colors.expense, bg: colors.expenseTint };
    case 'danger':
      return { fg: colors.danger, bg: colors.expenseTint };
    default:
      return { fg: colors.muted, bg: colors.canvas };
  }
}

/**
 * The one status badge used across cards, rows and detail screens.
 * Always icon + text (never colour-only) and readable in both themes.
 */
export function StatusPill({
  label,
  tone = 'neutral',
  icon,
  compact = false,
  style,
  accessibilityLabel,
}: {
  label: string;
  tone?: StatusTone;
  icon?: FeatherName;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const { fg, bg } = toneColors(tone);
  return (
    <View
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          paddingHorizontal: compact ? 7 : 9,
          paddingVertical: compact ? 3 : 5,
          borderRadius: radius.pill,
          backgroundColor: bg,
          flexShrink: 0,
        },
        style,
      ]}
    >
      {icon ? <Feather name={icon} size={compact ? 10 : 11} color={fg} /> : null}
      <AppText variant="caption" color={fg} style={{ fontSize: compact ? 10 : 11 }} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}
