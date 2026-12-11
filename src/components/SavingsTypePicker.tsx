import { Pressable, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '@/theme';
import type { SavingsType } from '@/types';
import { SAVINGS_PRODUCTS, SAVINGS_TYPES, savingsTypeColors } from '@/lib/savingsProducts';
import { AppText } from './ui/AppText';

/** Horizontal product selector driven entirely by the savings registry. */
export function SavingsTypePicker({
  value,
  onChange,
  disabledTypes = [],
}: {
  value: SavingsType;
  onChange: (type: SavingsType) => void;
  disabledTypes?: SavingsType[];
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
      {SAVINGS_TYPES.map((type) => {
        const product = SAVINGS_PRODUCTS[type];
        const tone = savingsTypeColors(type);
        const selected = type === value;
        const disabled = disabledTypes.includes(type);
        return (
          <Pressable
            key={type}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={`${product.label}. ${product.description}`}
            disabled={disabled}
            onPress={() => onChange(type)}
            style={(state) => ({
              width: 132,
              minHeight: 96,
              gap: 6,
              padding: 11,
              borderRadius: radius.card,
              borderWidth: selected ? 2 : 1,
              borderColor: selected ? tone.fg : colors.borderStrong,
              backgroundColor: selected ? tone.tint : colors.card,
              opacity: disabled ? 0.45 : state.pressed ? 0.75 : 1,
            })}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 10,
                  backgroundColor: selected ? tone.fg : tone.tint,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Feather name={product.icon} size={16} color={selected ? colors.white : tone.fg} />
              </View>
              {selected ? <Feather name="check-circle" size={16} color={tone.fg} /> : null}
            </View>
            <AppText variant="subheading" numberOfLines={1} style={{ fontSize: 14 }} color={selected ? tone.text : colors.text}>
              {product.shortLabel}
            </AppText>
            <AppText variant="caption" color={colors.muted} numberOfLines={2} style={{ fontSize: 10 }}>
              {product.description}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
