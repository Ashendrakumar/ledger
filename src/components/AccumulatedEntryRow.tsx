import { Pressable, View } from 'react-native';
import { colors } from '@/theme';
import type { Entry } from '@/types';
import { AppText } from './ui/AppText';
import { Money } from './ui/Money';
import { EntrySyncIndicator } from './EntrySyncIndicator';

interface Props {
  entry: Entry;
  onPress?: () => void;
  /** Optional status line under the category (e.g. Planned). */
  statusLabel?: string;
  statusColor?: string;
  /** Shows a compact "Mark paid" pill when provided. */
  onMarkPaid?: () => void;
}

export function AccumulatedEntryRow({ entry, onPress, statusLabel, statusColor, onMarkPaid }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={statusLabel ? `${entry.category}, ${statusLabel}` : entry.category}
      onPress={onPress}
      style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <AppText variant="body" style={{ fontSize: 14 }} numberOfLines={1}>{entry.category}</AppText>
        {statusLabel ? (
          <AppText variant="caption" color={statusColor ?? colors.muted} style={{ fontSize: 12 }} numberOfLines={1}>
            {statusLabel}
          </AppText>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <EntrySyncIndicator entryId={entry.id} />
        <Money paise={entry.amountPaise} variant="subheading" style={{ fontSize: 14 }} />
      </View>
      {onMarkPaid ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Mark ${entry.category} as paid`}
          onPress={onMarkPaid}
          style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.savingsTint }}
        >
          <AppText variant="caption" color={colors.savings} style={{ fontSize: 11, fontFamily: 'PlusJakartaSans_700Bold' }}>
            Mark paid
          </AppText>
        </Pressable>
      ) : null}
    </Pressable>
  );
}
