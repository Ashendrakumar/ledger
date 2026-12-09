import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Image, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import { colors, isDark } from '@/theme';
import { useAuth } from '@/store/auth';
import { useSettings } from '@/store/settings';
import { AppText } from './ui/AppText';
import { Button } from './ui/Button';
import { useToast } from './ui/Toast';
import { setWidgetPrivacyLocked } from '@/lib/widgetPrivacy';
import { refreshLedgerWidgets } from '@/lib/widgetUpdates';

/** Prompt for biometrics, falling back to the device passcode. */
export async function authenticate(reason = 'Unlock Ledger'): Promise<boolean> {
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: reason, fallbackLabel: 'Use passcode' });
  return r.success;
}

/** True when this device can authenticate at all (hardware + something enrolled, biometric or passcode). */
export async function canAuthenticate(): Promise<boolean> {
  const [hw, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
  return hw && enrolled;
}

/**
 * Covers the app while locked. Locks on cold start and whenever the app goes to the
 * background, if "App lock" is on and someone is signed in.
 */
export function AppLockGate() {
  const { showError } = useToast();
  const enabled = useSettings((s) => s.appLock);
  const signedIn = useAuth((s) => !!s.user);
  const [unlocked, setUnlocked] = useState(false);
  const [hydrated, setHydrated] = useState(useSettings.persist.hasHydrated());
  const [authenticating, setAuthenticating] = useState(false);
  const [isAppForeground, setIsAppForeground] = useState(AppState.currentState === 'active');
  const busy = useRef(false);
  const autoPrompted = useRef(false);
  const active = enabled && signedIn;
  const updateWidgetPrivacy = useCallback((locked: boolean) => {
    void setWidgetPrivacyLocked(locked)
      .then(refreshLedgerWidgets)
      .catch((error: unknown) => console.warn('Could not update widget privacy state.', error));
  }, []);
  // The cover is derived rather than stored: once settings are known, the lock is
  // up whenever the lock is active, unless the user just unlocked it.
  const locked = hydrated && active && !unlocked;
  // A stale unlock is dropped when the lock becomes active again.
  const [prevActive, setPrevActive] = useState(active);
  if (active !== prevActive) {
    setPrevActive(active);
    if (unlocked) setUnlocked(false);
  }

  useEffect(() => {
    if (hydrated) return;
    return useSettings.persist.onFinishHydration(() => setHydrated(true));
  }, [hydrated]);

  useEffect(() => {
    if (!active) return;
    const sub = AppState.addEventListener('change', (s) => {
      setIsAppForeground(s === 'active');
      if (s === 'background') {
        setUnlocked(false);
        updateWidgetPrivacy(true);
      }
    });
    return () => sub.remove();
  }, [active, updateWidgetPrivacy]);

  useEffect(() => {
    updateWidgetPrivacy(enabled && (!signedIn || !unlocked));
  }, [enabled, signedIn, unlocked, updateWidgetPrivacy]);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setAuthenticating(true);
    try {
      if (await authenticate()) {
        setUnlocked(true);
        autoPrompted.current = false;
        updateWidgetPrivacy(false);
      } else {
        showError('Verification was not completed. Tap Unlock Ledger to try again.');
      }
    } catch (error) {
      console.warn('Could not authenticate to unlock Ledger.', error);
      showError('Could not verify your identity. Tap Unlock Ledger to try again.');
    } finally {
      busy.current = false;
      setAuthenticating(false);
    }
  }, [showError, updateWidgetPrivacy]);

  useEffect(() => {
    if (!locked) {
      autoPrompted.current = false;
      return;
    }
    if (!isAppForeground || autoPrompted.current) return;
    autoPrompted.current = true;
    let started = false;
    const timer = setTimeout(() => {
      started = true;
      void unlock();
    }, 0);
    return () => {
      clearTimeout(timer);
      if (!started) autoPrompted.current = false;
    };
  }, [isAppForeground, locked, unlock]);

  if (!hydrated || !locked || !active) return null;
  const accent = isDark() ? colors.mint : colors.primary;
  const buttonForeground = isDark() ? colors.ink : colors.white;

  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.canvas, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 28, overflow: 'hidden' }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: -110, right: -80, width: 250, height: 250, borderRadius: 125, backgroundColor: colors.incomeTint, opacity: 0.65 }} />
      <View pointerEvents="none" style={{ position: 'absolute', bottom: -145, left: -100, width: 300, height: 300, borderRadius: 150, backgroundColor: colors.savingsTint, opacity: 0.5 }} />
      <View style={{ width: '100%', maxWidth: 400, alignSelf: 'center', gap: 22 }}>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Image
            source={require('../../assets/icon-76.png')}
            accessible
            accessibilityLabel="Ledger app logo"
            style={{
              width: 88,
              height: 88,
              borderRadius: 26,
              borderWidth: 2,
              borderColor: colors.card,
              shadowColor: colors.ink,
              shadowOpacity: isDark() ? 0.3 : 0.14,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
              elevation: 8,
            }}
          />
          <AppText variant="title" style={{ textAlign: 'center' }}>Ledger</AppText>
          <AppText variant="label" color={accent} style={{ textAlign: 'center', fontSize: 10, letterSpacing: 1.2 }}>
            PERSONAL FINANCE · PRIVATE BY DESIGN
          </AppText>
        </View>
        <View style={{ alignItems: 'center', gap: 18, paddingHorizontal: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.incomeTint, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999 }}>
            <Feather name="shield" size={13} color={accent} />
            <AppText variant="label" color={accent} style={{ fontSize: 10 }}>APP LOCK ACTIVE</AppText>
          </View>
          <View style={{ alignItems: 'center', gap: 8 }}>
            <AppText variant="heading" style={{ textAlign: 'center' }}>Ledger is locked</AppText>
            <AppText variant="caption" color={colors.textSoft} style={{ textAlign: 'center', lineHeight: 20 }}>
              Unlock to securely access your accounts and activity.
            </AppText>
          </View>
          <View style={{ alignSelf: 'stretch' }}>
            <Button
              label="Unlock Ledger"
              variant="primary"
              height={56}
              loading={authenticating}
              icon={<Feather name="unlock" size={18} color={buttonForeground} />}
              onPress={unlock}
            />
          </View>
        </View>
        <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 7 }}>
          <Feather name="shield" size={14} color={colors.muted} />
          <AppText variant="caption" color={colors.muted} style={{ textAlign: 'center' }}>
            Your financial data stays private until you unlock.
          </AppText>
        </View>
      </View>
    </View>
  );
}
