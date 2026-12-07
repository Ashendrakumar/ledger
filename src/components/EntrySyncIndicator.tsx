import { View } from 'react-native';
import { isLocalOnlyUserId } from '@/lib/appMode';
import { useAuth } from '@/store/auth';
import { useEntrySync } from '@/store/entrySync';
import { colors } from '@/theme';

interface Props {
  entryId: string;
}

export function EntrySyncIndicator({ entryId }: Props) {
  const userId = useAuth((state) => state.user?.id);
  const sessionChecked = useAuth((state) => state.sessionChecked);
  const isPending = useEntrySync((state) => (
    userId ? state.pendingEntryIdsByUser[userId]?.includes(entryId) ?? false : false
  ));
  const isLocalOnly = !userId || isLocalOnlyUserId(userId);

  if (!sessionChecked || (!isLocalOnly && !isPending)) return null;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Not synced to the API"
      style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger }}
    />
  );
}
