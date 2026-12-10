import { type ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme';
import { useDataRefresh } from '@/hooks/useDataRefresh';

type Props = ScrollViewProps & {
  tabBar?: boolean;
  refreshable?: boolean;
  /** When provided, rendered as the first section of the scrollable content (not fixed while scrolling). */
  header?: ReactNode;
  fixedHeader?: ReactNode;
};

/** Standard page: safe-area top, consistent 16px gutters, bottom room for the floating tab bar. */
export function Screen({
  children,
  tabBar = true,
  refreshable = false,
  header,
  fixedHeader,
  onScroll,
  scrollEventThrottle,
  refreshControl: providedRefreshControl,
  contentContainerStyle,
  ...rest
}: Props) {
  const insets = useSafeAreaInsets();
  const { canRefresh, refreshing, onRefresh } = useDataRefresh();
  const refreshControl = refreshable && canRefresh && Platform.OS !== 'web' ? (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      colors={[colors.primary]}
      tintColor={colors.primary}
    />
  ) : providedRefreshControl;

  const basePaddingTop = insets.top + 12;
  const basePaddingBottom = (tabBar ? 120 : 24) + insets.bottom;

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      {fixedHeader ? (
        <View style={{ paddingTop: insets.top, paddingHorizontal: 16, paddingBottom: 12, gap: 12 }}>
          {fixedHeader}
        </View>
      ) : null}
      <ScrollView
        {...rest}
        onScroll={onScroll}
        scrollEventThrottle={scrollEventThrottle ?? 16}
        refreshControl={refreshControl}
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={[
          { paddingTop: fixedHeader ? 0 : basePaddingTop, paddingHorizontal: 16, paddingBottom: basePaddingBottom, gap: 14 },
          contentContainerStyle,
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      >
        {header}
        {children}
      </ScrollView>
    </View>
  );
}
