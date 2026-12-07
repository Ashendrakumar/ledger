import { type ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme';
import { useDataRefresh } from '@/hooks/useDataRefresh';

type Props = ScrollViewProps & {
  tabBar?: boolean;
  refreshable?: boolean;
  topPadding?: number;
  /** When provided, rendered as the first section of the scrollable content (not fixed while scrolling). */
  header?: ReactNode;
};

/** Standard page: safe-area top, consistent 16px gutters, bottom room for the floating tab bar. */
export function Screen({
  children,
  tabBar = true,
  refreshable = false,
  topPadding = 12,
  header,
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

  const basePaddingTop = insets.top + topPadding;
  const basePaddingBottom = (tabBar ? 120 : 24) + insets.bottom;

  return (
    <ScrollView
      {...rest}
      onScroll={onScroll}
      scrollEventThrottle={scrollEventThrottle ?? 16}
      refreshControl={refreshControl}
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={[
        { paddingTop: basePaddingTop, paddingHorizontal: 16, paddingBottom: basePaddingBottom, gap: 14 },
        contentContainerStyle,
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {header}
      {children}
    </ScrollView>
  );
}
