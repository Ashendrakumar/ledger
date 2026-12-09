import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { colors, radius } from '@/theme';
import { fullMonth, monthKey, shiftMonth } from '@/lib/dates';
import { AppText } from './ui/AppText';

interface Props {
  visible: boolean;
  month: string;
  onChange: (m: string) => void;
  onClose: () => void;
  minMonth?: string;
  maxMonth?: string;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function NativeMonthPicker({ visible, month, onChange, onClose, minMonth: minMonthProp, maxMonth: maxMonthProp }: Props) {
  const insets = useSafeAreaInsets();
  const now = monthKey(new Date());
  const minMonth = minMonthProp ?? shiftMonth(now, -36);
  const maxMonth = maxMonthProp ?? shiftMonth(now, 3);
  const minYear = Number(minMonth.slice(0, 4));
  const maxYear = Number(maxMonth.slice(0, 4));
  const [year, setYear] = useState(() => Number(month.slice(0, 4)));

  const canGoBack = year > minYear;
  const canGoForward = year < maxYear;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.backdrop }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close month picker" onPress={onClose}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} />
        <View style={{
          backgroundColor: colors.card,
          borderTopLeftRadius: radius.sheet,
          borderTopRightRadius: radius.sheet,
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: Math.max(insets.bottom, 16),
        }}>
          <View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous year" disabled={!canGoBack}
              onPress={() => setYear((y) => y - 1)}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: canGoBack ? 1 : 0.3 }}>
              <Feather name="chevron-left" size={22} color={colors.text} />
            </Pressable>
            <AppText variant="subheading">{year}</AppText>
            <Pressable accessibilityRole="button" accessibilityLabel="Next year" disabled={!canGoForward}
              onPress={() => setYear((y) => y + 1)}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: canGoForward ? 1 : 0.3 }}>
              <Feather name="chevron-right" size={22} color={colors.text} />
            </Pressable>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
            {MONTH_LABELS.map((label, i) => {
              const key = `${year}-${String(i + 1).padStart(2, '0')}`;
              const disabled = key < minMonth || key > maxMonth;
              const selected = key === month;
              const isNow = key === now;
              return (
                <View key={key} style={{ width: '33.333%', padding: 4 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled }}
                    disabled={disabled}
                    onPress={() => { onChange(key); onClose(); }}
                    style={{
                      minHeight: 48,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: radius.card,
                      borderWidth: 1,
                      borderColor: selected ? colors.income : isNow ? colors.border : 'transparent',
                      backgroundColor: selected ? colors.incomeTint : 'transparent',
                      opacity: disabled ? 0.3 : 1,
                    }}>
                    <AppText variant="body" color={selected ? colors.income : colors.text}>{label}</AppText>
                  </Pressable>
                </View>
              );
            })}
          </View>

          <Pressable accessibilityRole="button" onPress={onClose}
            style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
            <AppText variant="subheading" color={colors.muted}>Cancel</AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

/** Uses a JS month grid on mobile; web keeps a scrollable month list. */
export function MonthMenu({ visible, month, onChange, onClose, minMonth: minMonthProp, maxMonth: maxMonthProp }: Props) {
  const insets = useSafeAreaInsets();
  if (!visible) return null;

  const now = monthKey(new Date());
  const minMonth = minMonthProp ?? shiftMonth(now, -36);
  const maxMonth = maxMonthProp ?? shiftMonth(now, 3);
  const months: string[] = [];
  for (let cursor = maxMonth; cursor >= minMonth; cursor = shiftMonth(cursor, -1)) months.push(cursor);

  if (Platform.OS !== 'web') {
    return <NativeMonthPicker visible={visible} month={month} onChange={onChange} onClose={onClose} minMonth={minMonth} maxMonth={maxMonth} />;
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityRole="button" accessibilityLabel="Close month picker" onPress={onClose}
        style={{ flex: 1 }} />
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 56, left: 64, right: 16 }}>
        <View
          style={{
            width: 252, backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border,
            paddingVertical: 6, overflow: 'hidden',
            shadowColor: '#0E1A17', shadowOpacity: 0.22, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 14,
          }}
        >
          <AppText variant="label" color={colors.muted} style={{ paddingHorizontal: 14, paddingTop: 8, paddingBottom: 4, fontSize: 11 }}>JUMP TO MONTH</AppText>
          <ScrollView style={{ maxHeight: 300 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {months.map((m) => {
              const selected = m === month;
              return (
                <Pressable key={m} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => { onChange(m); onClose(); }}
                  style={{
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                    paddingHorizontal: 14, paddingVertical: 10,
                    backgroundColor: selected ? colors.incomeTint : 'transparent',
                  }}>
                  <AppText variant="body" color={selected ? colors.income : colors.text} style={{ fontSize: 14 }} numberOfLines={1}>
                    {fullMonth(m)}{m === now ? ' · Now' : ''}
                  </AppText>
                  {selected ? <Feather name="check" size={16} color={colors.income} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}