import { useCallback, useState } from 'react';
import { useAuth } from '@/store/auth';
import { isLocalOnlyUserId } from '@/lib/appMode';
import { refreshDataSync } from '@/lib/dataSync';
import { ApiError } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';

export function useDataRefresh() {
  const userId = useAuth((state) => state.user?.id);
  const { showError } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const canRefresh = !!userId && !isLocalOnlyUserId(userId);

  const onRefresh = useCallback(async () => {
    if (!userId || isLocalOnlyUserId(userId)) return;
    setRefreshing(true);
    try {
      await refreshDataSync(userId);
    } catch (error) {
      showError(
        error instanceof ApiError
          ? `Could not sync your details. HTTP ${error.status} (${error.code}): ${error.message}${error.requestId ? ` Request ID: ${error.requestId}` : ''}`
          : error instanceof Error
            ? `Could not sync your details. ${error.message}`
            : 'Could not sync your details. Please try again.',
      );
    } finally {
      setRefreshing(false);
    }
  }, [showError, userId]);

  return { canRefresh, refreshing, onRefresh };
}
