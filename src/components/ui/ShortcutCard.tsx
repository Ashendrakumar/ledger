import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '@/theme';
import { AppText } from './AppText';

interface Props {
  label: string;
  description: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  tint: string;
  iconColor?: string;
  count?: number;
  onPress: () => void;
}

export function ShortcutCard({ label, description, icon, tint, iconColor = colors.primary, count, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${description}`}
      onPress={onPress}
      style={{ flex: 1, minWidth: '46%', gap: 8, padding: 13, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card }}
    >
      <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={icon} size={18} color={iconColor} />
      </View>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <AppText variant="subheading" numberOfLines={1} style={{ fontSize: 14 }}>{label}</AppText>
          {count && count > 0 ? (
            <View style={{ minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.expenseTint, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
              <AppText variant="label" color={colors.danger} style={{ fontSize: 9 }}>{count > 9 ? '9+' : count}</AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="caption" color={colors.textSoft} numberOfLines={2} style={{ fontSize: 11 }}>{description}</AppText>
      </View>
    </Pressable>
  );
}
