import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors } from '@/theme';
import { ProfileMenuButton } from '@/components/ProfileMenuButton';
import { MonthMenu } from '@/components/MonthMenu';
import { fullMonth } from '@/lib/dates';
import { AppText } from './AppText';

interface Props {
  title: string;
  back?: boolean;
  onBackPress?: () => void;
  right?: React.ReactNode;
  subtitle?: string;
  icon?: React.ComponentProps<typeof Feather>['name'];
  showProfile?: boolean;
  month?: string;
  onMonthChange?: (month: string) => void;
  overdueCount?: number;
}

export function ScreenHeader({ title, back, onBackPress, right, subtitle, icon, showProfile = true, month, onMonthChange, overdueCount }: Props) {
  const [monthMenu, setMonthMenu] = useState(false);
  const hasMonthSwitcher = Boolean(month && onMonthChange);

  return (
    <>
      <View style={{ minHeight: hasMonthSwitcher ? 48 : 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0 }}>
          {back ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBackPress ?? (() => router.back())} style={{ width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="chevron-left" size={26} color={colors.text} />
            </Pressable>
          ) : null}
          {icon ? <Feather name={icon} size={20} color={colors.expense} /> : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText variant={hasMonthSwitcher ? 'subheading' : 'title'} style={hasMonthSwitcher ? { fontSize: 18, lineHeight: 21, includeFontPadding: false } : undefined} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>{title}</AppText>
            {month && onMonthChange ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Change month, currently ${fullMonth(month)}`}
                onPress={() => setMonthMenu(true)}
                style={{ minHeight: 24, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 3 }}
              >
                <AppText variant="heading" style={{ fontSize: 13, lineHeight: 16, includeFontPadding: false }}>{fullMonth(month)}</AppText>
                <Feather name="chevron-down" size={14} color={colors.text} />
              </Pressable>
            ) : subtitle ? <AppText variant="caption" color={colors.muted} style={{ marginTop: 2 }} numberOfLines={1}>{subtitle}</AppText> : null}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {right}
          {showProfile ? <ProfileMenuButton overdueCount={overdueCount} /> : null}
        </View>
      </View>
      {month && onMonthChange ? (
        <MonthMenu
          visible={monthMenu}
          month={month}
          onChange={onMonthChange}
          onClose={() => setMonthMenu(false)}
        />
      ) : null}
    </>
  );
}
