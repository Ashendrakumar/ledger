import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, font, isDark } from '@/theme';
import { AppText } from './AppText';

interface Props {
  label: string;
  selected?: boolean;
  tint?: string;
  tintText?: string;
  icon?: React.ReactNode;
  /** Pill height; smaller heights shrink the text/icon accordingly. */
  height?: number;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  onLongPress?: () => void;
  delayLongPress?: number;
}

export function Chip({ label, selected, tint, tintText, icon, height, style, onPress, onLongPress, delayLongPress }: Props) {
  const h = height ?? 44;
  const small = h < 44;
  const selectedTint = tint ?? (isDark() ? colors.mint : colors.ink);
  const selectedText = tintText ?? (isDark() ? colors.ink : colors.white);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityHint={onLongPress ? 'Press and hold for more options' : undefined}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={delayLongPress}
      style={(s) => [
        {
          height: h,
          paddingHorizontal: small ? 10 : 16,
          borderRadius: h / 2,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: small ? 4 : 6,
          backgroundColor: selected ? selectedTint : colors.card,
          borderWidth: selected ? 0 : 1,
          borderColor: colors.borderStrong,
          transform: [{ scale: s.pressed ? 0.96 : 1 }],
        },
        style,
      ]}
    >
      {icon ? <View style={{ alignItems: 'center', justifyContent: 'center' }}>{icon}</View> : null}
      <AppText style={{ fontFamily: selected ? font.bold : font.semibold, fontSize: small ? 12 : 14 }} color={selected ? selectedText : colors.text}>
        {label}
      </AppText>
    </Pressable>
  );
}
