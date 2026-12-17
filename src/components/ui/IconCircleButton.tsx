import type { ComponentProps } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '@/theme';

type FeatherName = ComponentProps<typeof Feather>['name'];

interface Props {
  icon: FeatherName;
  onPress: () => void;
  accessibilityLabel: string;
  size?: number;
  iconSize?: number;
  color?: string;
  iconColor?: string;
  style?: StyleProp<ViewStyle>;
}

/** Circular icon-only action button (e.g. header edit/add). */
export function IconCircleButton({
  icon,
  onPress,
  accessibilityLabel,
  size = 42,
  iconSize = 19,
  color = colors.primary,
  iconColor = colors.white,
  style,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Feather name={icon} size={iconSize} color={iconColor} />
    </Pressable>
  );
}
