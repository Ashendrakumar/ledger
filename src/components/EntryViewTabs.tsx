import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { colors, font, isDark } from '@/theme';
import { AppText } from './ui/AppText';

export type EntryView = 'list' | 'accumulated';

const OPTIONS: { value: EntryView; label: string; icon: React.ComponentProps<typeof Feather>['name'] }[] = [
  { value: 'list', label: 'List', icon: 'list' },
  { value: 'accumulated', label: 'Accumulated', icon: 'bar-chart-2' },
];

interface Props {
  value: EntryView;
  onChange: (value: EntryView) => void;
}

export function EntryViewTabs({ value, onChange }: Props) {
  // Dark ink disappears on the dark canvas, so flip the active accent: dark in light
  // mode, mint in dark mode (same convention as Chip and Button).
  const activeColor = isDark() ? colors.mint : colors.ink;
  const inactiveColor = isDark() ? colors.textSoft : colors.muted;
  const swipe = Gesture.Pan()
    .activeOffsetX([-24, 24])
    .failOffsetY([-12, 12])
    .onEnd((event) => {
      if (Math.abs(event.translationX) < 60) return;
      if (event.translationX < 0 && value === 'list') runOnJS(onChange)('accumulated');
      if (event.translationX > 0 && value === 'accumulated') runOnJS(onChange)('list');
    });

  return (
    <GestureDetector gesture={swipe}>
      <View style={{ flexDirection: 'row' }}>
        {OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              style={{
                flex: 1,
                minHeight: 34,
                alignItems: 'center',
                justifyContent: 'center',
                borderBottomWidth: 2,
                borderBottomColor: selected ? activeColor : 'transparent',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Feather name={option.icon} size={14} color={selected ? activeColor : inactiveColor} />
                <AppText
                  style={{ fontFamily: font.semibold, fontSize: 13 }}
                  color={selected ? activeColor : inactiveColor}
                >
                  {option.label}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </View>
    </GestureDetector>
  );
}
