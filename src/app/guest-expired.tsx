import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { View } from 'react-native';
import { colors } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/store/auth';

export default function GuestExpired() {
  const beginGuestAccountConversion = useAuth((state) => state.beginGuestAccountConversion);

  const continueWithEmail = () => {
    beginGuestAccountConversion();
    router.replace('/login');
  };

  return (
    <Screen
      tabBar={false}
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingBottom: 32 }}
    >
      <View style={{ alignItems: 'center', gap: 14 }}>
        <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: colors.incomeTint, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="cloud" size={28} color={colors.primary} />
        </View>
        <AppText variant="title" style={{ textAlign: 'center' }}>Your 30-day guest period has ended</AppText>
        <AppText color={colors.muted} style={{ textAlign: 'center', lineHeight: 22 }}>
          Continue with email to sync your entries and budget to your account. Your guest data will stay on this device while the sync is completed.
        </AppText>
        <Button
          label="Continue with email"
          onPress={continueWithEmail}
          icon={<Feather name="arrow-right" size={18} color={colors.mint} />}
          style={{ marginTop: 8 }}
        />
      </View>
    </Screen>
  );
}
