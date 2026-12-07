import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { colors, font } from '@/theme';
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
                borderBottomColor: selected ? colors.ink : 'transparent',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Feather name={option.icon} size={14} color={selected ? colors.ink : colors.muted} />
                <AppText
                  style={{ fontFamily: font.semibold, fontSize: 13 }}
                  color={selected ? colors.ink : colors.muted}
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
