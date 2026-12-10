import { Pressable, View } from 'react-native';
import { colors, font, isDark } from '@/theme';
import { AppText } from './AppText';

interface Props<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}

export function Segmented<T extends string>({ options, value, onChange }: Props<T>) {
  // Keep the selected pill readable in both themes: dark on light, mint on dark.
  const selectedBg = isDark() ? colors.mint : colors.ink;
  const selectedText = isDark() ? colors.ink : colors.white;
  const trackColor = isDark() ? colors.track : colors.border;
  return (
    <View style={{ flexDirection: 'row', backgroundColor: trackColor, borderRadius: 14, padding: 4 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{ flex: 1, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? selectedBg : 'transparent' }}
          >
            <AppText style={{ fontFamily: on ? font.bold : font.semibold, fontSize: 14 }} color={on ? selectedText : colors.textSoft}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
