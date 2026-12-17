import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Appearance } from 'react-native';
import {
  useFonts,
  PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { colors, isDark } from '@/theme';
import { useAuth } from '@/store/auth';
import { useSettings } from '@/store/settings';
import { GUEST_TRIAL_DURATION_MS, isGuestTrialExpired } from '@/lib/guestTrial';
import { AppLockGate } from '@/components/AppLockGate';
import { ToastProvider } from '@/components/ui/Toast';
import { initEmiReminderSync, initSavingsReminderSync } from '@/lib/reminders';
import { initBudgetAlertSync } from '@/lib/budgetAlerts';
import { flushOnboarding } from '@/lib/onboardingQueue';
import { migrateLegacyGoals } from '@/lib/savingsMigration';
import { startDataSync } from '@/lib/dataSync';
import { isLocalOnlyUserId } from '@/lib/appMode';
import { startWidgetRefresh } from '@/lib/widgetUpdates';
import { DebugApiPanel } from '@/components/DebugApiPanel';


SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
  });
  const hydrated = useAuth((s) => s.hydrated);
  const sessionChecked = useAuth((s) => s.sessionChecked);
  const restoreSession = useAuth((s) => s.restoreSession);
  const userId = useAuth((s) => s.user?.id);
  const signedIn = useAuth((s) => !!s.user);
  const isGuest = useAuth((s) => s.isGuest);
  const guestStartedAt = useAuth((s) => s.guestStartedAt);
  const setupComplete = useAuth((s) => s.setupComplete);
  const [trialClock, setTrialClock] = useState(0);
  const guestExpiresAt = guestStartedAt === null ? null : guestStartedAt + GUEST_TRIAL_DURATION_MS;
  const guestExpired = isGuest && isGuestTrialExpired(guestStartedAt, trialClock);
  const ready = fontsLoaded && hydrated && sessionChecked;
  // Re-render the tree when the theme mode or the system color scheme changes —
  // `colors` in `@/theme` re-reads the current palette on every render.
  const [, setTick] = useState(0);

  useEffect(() => {
    const t1 = useSettings.subscribe(() => setTick((t) => t + 1));
    const t2 = Appearance.addChangeListener(() => setTick((t) => t + 1));
    return () => { t1(); t2.remove(); };
  }, []);

  useEffect(() => {
    if (hydrated) void restoreSession();
  }, [hydrated, restoreSession]);

  useEffect(() => {
    const timer = setTimeout(() => setTrialClock(Date.now()), 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isGuest || guestExpiresAt === null || Date.now() >= guestExpiresAt) return;
    const timer = setTimeout(
      () => setTrialClock(Date.now()),
      Math.min(guestExpiresAt - Date.now(), 2_000_000_000),
    );
    return () => clearTimeout(timer);
  }, [isGuest, guestExpiresAt, trialClock]);

  useEffect(() => {
    if (sessionChecked && userId && !isLocalOnlyUserId(userId)) void flushOnboarding(userId);
  }, [sessionChecked, userId]);

  useEffect(() => {
    if (!sessionChecked || !userId || isLocalOnlyUserId(userId)) return;
    let cancelled = false;
    let stop = () => {};
    void startDataSync(userId).then((cleanup) => {
      if (cancelled) cleanup();
      else stop = cleanup;
    }).catch(() => {});
    return () => {
      cancelled = true;
      stop();
    };
  }, [sessionChecked, userId]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // EMI + savings reminder scheduling and tap handling. No-ops in Expo Go / without permission.
  useEffect(() => initEmiReminderSync(), []);
  useEffect(() => initSavingsReminderSync(), []);
  useEffect(() => initBudgetAlertSync(), []);
  useEffect(() => startWidgetRefresh(), []);
  // Import legacy Goals once, then drop the old blob. Safe to run on every launch.
  useEffect(() => {
    void migrateLegacyGoals().catch(() => {});
  }, []);

  if (!ready) return null;

  // transparentModal routes must be transparent so the page behind stays visible —
  // the global contentStyle (canvas) would otherwise paint a gray backdrop behind the sheet.
  const modalOpts = { presentation: 'transparentModal', animation: 'slide_from_bottom', contentStyle: { backgroundColor: 'transparent' } } as const;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={isDark() ? 'light' : 'dark'} />
        <ToastProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn}>
            <Stack.Protected guard={guestExpired}>
              <Stack.Screen name="guest-expired" />
            </Stack.Protected>
            <Stack.Protected guard={!guestExpired}>
              <Stack.Protected guard={!setupComplete}>
                <Stack.Screen name="onboarding-categories" />
                <Stack.Screen name="onboarding" />
              </Stack.Protected>
              <Stack.Protected guard={setupComplete}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="categories" />
                <Stack.Screen name="quick-actions" options={modalOpts} />
                <Stack.Screen name="savings" />
                <Stack.Screen name="savings-new" options={modalOpts} />
                <Stack.Screen name="savings-payment" options={modalOpts} />
                <Stack.Screen name="savings/[id]" />
                <Stack.Screen name="savings/[id]/schedule" />
                <Stack.Screen name="loans" />
                <Stack.Screen name="loan-new" options={modalOpts} />
                <Stack.Screen name="loan-prepay" options={modalOpts} />
                <Stack.Screen name="loan-payment" options={modalOpts} />
                <Stack.Screen name="loan/[id]" />
                <Stack.Screen name="settings" />
                <Stack.Screen name="notifications" />
                <Stack.Screen name="sms-capture" />
                <Stack.Screen name="add" options={modalOpts} />
                <Stack.Screen name="breakdown/[type]" options={modalOpts} />
              </Stack.Protected>
            </Stack.Protected>
          </Stack.Protected>
        </Stack>
        <DebugApiPanel /> 
        <AppLockGate />
        </ToastProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
