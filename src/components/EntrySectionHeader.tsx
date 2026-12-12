import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { Money } from '@/components/ui/Money';

interface Props {
  title: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  totalPaise: number;
  tint: string;
  text: string;
  itemCount: number;
  itemLabel?: string;
  collapsed: boolean;
  onToggle: () => void;
}

export function EntrySectionHeader({
  title,
  icon,
  totalPaise,
  tint,
  text,
  itemCount,
  itemLabel = 'entries',
  collapsed,
  onToggle,
}: Props) {
  const countLabel =
    itemLabel === 'EMIs'
      ? `${itemCount} ${itemCount === 1 ? 'EMI' : 'EMIs'}`
      : itemLabel === 'plans'
        ? `${itemCount} ${itemCount === 1 ? 'plan' : 'plans'}`
        : itemLabel === 'items'
          ? `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`
          : `${itemCount} ${itemCount === 1 ? 'entry' : 'entries'}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: !collapsed }}
      accessibilityLabel={`${title} section, ${collapsed ? 'expand' : 'collapse'}`}
      accessibilityHint={countLabel}
      onPress={onToggle}
      style={{
        minHeight: 76,
        paddingHorizontal: 14,
        paddingVertical: 12,
        backgroundColor: colors.card,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: radius.chip,
          backgroundColor: tint,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Feather name={icon} size={19} color={text} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <AppText variant="subheading" numberOfLines={1}>{title}</AppText>
        <AppText variant="caption" color={colors.muted} style={{ fontSize: 11 }}>
          {countLabel}
        </AppText>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 5 }}>
        <Money
          paise={totalPaise}
          variant="subheading"
          color={text}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={{ fontSize: 14 }}
        />
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: tint,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Feather name={collapsed ? 'chevron-down' : 'chevron-up'} size={16} color={text} />
        </View>
      </View>
    </Pressable>
  );
}
