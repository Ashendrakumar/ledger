import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Entry, User } from '@/types';
import { storage } from './persist';
import { ApiError, getAccessToken, logoutSession, refreshSession, requestEmailCode, setAccessToken, verifyEmailCode } from '@/lib/api';
import { clearRefreshToken, getRefreshToken, setRefreshToken } from '@/lib/authTokens';
import { queueOnboarding } from '@/lib/onboardingQueue';
import { activateLocalGuest } from '@/lib/dataSync';
import { GUEST_USER_ID, isGuestUserId, isLocalOnlyUserId, isMockMode, MOCK_USER_ID } from '@/lib/appMode';
import { isGuestTrialExpired } from '@/lib/guestTrial';

interface AuthState {
  user: User | null;
  isGuest: boolean;
  guestStartedAt: number | null;
  guestSetupComplete: boolean;
  guestOnboardingEntries: Entry[];
  guestConversionPending: boolean;
  /** True once persisted state has been read from disk. */
  hydrated: boolean;
  setupComplete: boolean;
  sessionChecked: boolean;
  completeSetup: (entries: Entry[]) => Promise<void>;
  continueAsGuest: () => Promise<void>;
  beginGuestAccountConversion: () => void;
  requestCode: (email: string) => Promise<void>;
  signInWithMockUser: (email: string) => Promise<void>;
  signIn: (email: string, code: string) => Promise<void>;
  restoreSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

let sessionRestore: Promise<void> | null = null;

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isGuest: false,
      guestStartedAt: null,
      guestSetupComplete: false,
      guestOnboardingEntries: [],
      guestConversionPending: false,
      hydrated: false,
      setupComplete: false,
      sessionChecked: false,
      completeSetup: async (entries) => {
        set((state) => ({
          setupComplete: true,
          ...(state.isGuest ? { guestSetupComplete: true, guestOnboardingEntries: entries } : {}),
        }));
        const userId = get().user?.id;
        if (userId && !isLocalOnlyUserId(userId)) await queueOnboarding(userId, entries);
      },
      continueAsGuest: async () => {
        const state = get();
        if (isGuestTrialExpired(state.guestStartedAt)) {
          throw new Error('Your guest period has ended. Continue with email to sync your data.');
        }
        await activateLocalGuest(GUEST_USER_ID);
        await clearRefreshToken();
        setAccessToken(null);
        const guestStartedAt = get().guestStartedAt ?? Date.now();
        set({
          user: { id: GUEST_USER_ID, email: '', name: 'Guest User' },
          isGuest: true,
          guestStartedAt,
          setupComplete: get().guestSetupComplete,
          guestConversionPending: false,
          sessionChecked: true,
        });
      },
      beginGuestAccountConversion: () => {
        if (!get().isGuest) return;
        set({
          user: null,
          isGuest: false,
          setupComplete: false,
          guestConversionPending: true,
          sessionChecked: true,
        });
      },
      requestCode: async (email) => { await requestEmailCode(email.trim().toLowerCase()); },
      signInWithMockUser: async (email) => {
        if (!__DEV__ || !isMockMode) throw new Error('Mock sign-in is not enabled.');
        setAccessToken(null);
        set({
          user: { id: MOCK_USER_ID, email: email.trim().toLowerCase(), name: 'Demo User' },
          setupComplete: false,
          sessionChecked: true,
        });
      },
      signIn: async (email, code) => {
        const beforeSignIn = get();
        const completingGuest = beforeSignIn.isGuest || beforeSignIn.guestConversionPending;
        const result = await verifyEmailCode(email.trim().toLowerCase(), code);
        await setRefreshToken(result.tokens.refreshToken);
        setAccessToken(result.tokens.accessToken);
        if (completingGuest && beforeSignIn.guestSetupComplete && !result.user.setupCompleted) {
          await queueOnboarding(result.user.id, beforeSignIn.guestOnboardingEntries);
        }
        set({
          user: { id: result.user.id, email: result.user.email, name: result.user.name },
          isGuest: false,
          setupComplete: Boolean(result.user.setupCompleted) || (completingGuest && beforeSignIn.guestSetupComplete),
          guestOnboardingEntries: [],
          guestConversionPending: false,
          sessionChecked: true,
        });
      },
      restoreSession: async () => {
        if (!get().hydrated || get().sessionChecked) return;
        if (sessionRestore) return sessionRestore;
        sessionRestore = (async () => {
          const currentUser = get().user;
          if (currentUser && isGuestUserId(currentUser.id)) {
            setAccessToken(null);
            set({
              isGuest: true,
              setupComplete: get().guestSetupComplete,
              sessionChecked: true,
            });
            return;
          }
          if (isMockMode) {
            const user = get().user;
            setAccessToken(null);
            set({
              user: user ? { ...user, id: MOCK_USER_ID } : null,
              isGuest: false,
              sessionChecked: true,
            });
            return;
          }
          try {
            const refreshToken = await getRefreshToken();
            if (!refreshToken) {
              set({ user: null, setupComplete: false, sessionChecked: true });
              return;
            }
            const result = await refreshSession(refreshToken);
            await setRefreshToken(result.tokens.refreshToken);
            setAccessToken(result.tokens.accessToken);
            set({
              user: { id: result.user.id, email: result.user.email, name: result.user.name },
              setupComplete: Boolean(result.user.setupCompleted) || get().setupComplete,
              sessionChecked: true,
            });
          } catch (error) {
            if (error instanceof ApiError && error.status === 401) {
              await clearRefreshToken().catch(() => {});
              setAccessToken(null);
              set({ user: null, setupComplete: false });
            }
            // Keep a previously signed-in local cache available while offline.
            set({ sessionChecked: true });
          }
        })();
        try { await sessionRestore; } finally { sessionRestore = null; }
      },
      signOut: async () => {
        const wasGuest = get().isGuest;
        const refreshToken = await getRefreshToken().catch(() => null);
        const accessToken = getAccessToken();
        if (refreshToken && accessToken) {
          try { await logoutSession(refreshToken, accessToken); } catch { /* Local sign-out must work offline. */ }
        }
        await clearRefreshToken().catch(() => {});
        setAccessToken(null);
        set({
          user: null,
          isGuest: false,
          setupComplete: false,
          guestConversionPending: wasGuest,
        });
      },
    }),
    {
      name: 'ledger.auth',
      storage,
      version: 1,
      partialize: (s) => ({
        user: s.user,
        setupComplete: s.setupComplete,
        isGuest: s.isGuest,
        guestStartedAt: s.guestStartedAt,
        guestSetupComplete: s.guestSetupComplete,
        guestOnboardingEntries: s.guestOnboardingEntries,
        guestConversionPending: s.guestConversionPending,
      }),
      onRehydrateStorage: () => () => useAuth.setState({ hydrated: true }),
    },
  ),
);
