import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { aggregateLoans } from '@/lib/emi';
import { useLoans } from '@/store/loans';
import { colors } from '@/theme';

interface Props {
  overdueCount?: number;
}

export function ProfileMenuButton({ overdueCount: providedOverdueCount }: Props) {
  const { loans, payments } = useLoans();
  const overdueCount = useMemo(
    () => providedOverdueCount ?? aggregateLoans(loans, payments).overdue,
    [providedOverdueCount, loans, payments],
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={overdueCount > 0 ? `Profile menu, ${overdueCount} overdue EMI alert${overdueCount === 1 ? '' : 's'}` : 'Profile menu'}
      accessibilityHint="Open quick actions and notification status"
      onPress={() => router.push('/quick-actions')}
      style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}
    >
      <Feather name="user" size={19} color={colors.white} />
      {overdueCount > 0 ? (
        <View style={{ position: 'absolute', top: 1, right: 1, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 1.5, borderColor: colors.canvas }} />
      ) : null}
    </Pressable>
  );
}
