import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Image,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, font, isDark, radius } from "@/theme";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/store/auth";
import { ApiError } from "@/lib/api";
import { isMockMode } from "@/lib/appMode";
import { guestTrialDaysRemaining } from "@/lib/guestTrial";
import { useToast } from "@/components/ui/Toast";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const insets = useSafeAreaInsets();
  const requestCode = useAuth((s) => s.requestCode);
  const signInWithMockUser = useAuth((s) => s.signInWithMockUser);
  const signIn = useAuth((s) => s.signIn);
  const continueAsGuest = useAuth((s) => s.continueAsGuest);
  const guestStartedAt = useAuth((s) => s.guestStartedAt);
  const { showError } = useToast();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [guestBusy, setGuestBusy] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const busy = guestBusy || authBusy;
  const valid = EMAIL_RE.test(email.trim());
  const guestDaysLeft = guestTrialDaysRemaining(guestStartedAt);
  const guestTrialEnded = guestDaysLeft === 0;

  const startGuestSession = async () => {
    setGuestBusy(true);
    try {
      await continueAsGuest();
      if (!useAuth.getState().setupComplete) router.replace("/onboarding-categories");
    } catch (cause) {
      showError(cause instanceof Error ? cause.message : "Could not start guest mode. Please try again.");
    } finally {
      setGuestBusy(false);
    }
  };

  const sendCode = async () => {
    setAuthBusy(true);
    try {
      if (isMockMode) {
        await signInWithMockUser(email);
        router.replace("/onboarding-categories");
        return;
      }
      await requestCode(email);
      setStep("code");
    } catch (cause) {
      showError(
        cause instanceof ApiError
          ? cause.message
          : isMockMode
            ? "Could not start the demo account. Please try again."
            : "Could not send a code. Please try again.",
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const verifyCode = async () => {
    setAuthBusy(true);
    try {
      await signIn(email, code);
      if (!useAuth.getState().setupComplete) router.replace("/onboarding-categories");
    } catch (cause) {
      showError(
        cause instanceof ApiError
          ? cause.message
          : "Could not verify the code. Please try again.",
      );
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: colors.canvas }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + 18,
          paddingBottom: Math.max(insets.bottom, 20) + 18,
          paddingHorizontal: 20,
        }}
      >
      <View
        style={{
          flexGrow: 1,
          width: "100%",
          maxWidth: 440,
          alignSelf: "center",
          gap: 18,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Image
            source={require("../../../assets/icon-76.png")}
            accessible
            accessibilityLabel="Ledger app logo"
            style={{
              width: 48,
              height: 48,
              borderRadius: 15,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          />
          <View style={{ gap: 2 }}>
            <AppText variant="subheading">Ledger</AppText>
            <AppText variant="label" color={colors.muted} style={{ fontSize: 10 }}>
              PERSONAL FINANCE
            </AppText>
          </View>
        </View>
        <AppText
          variant="display"
          color={colors.text}
          style={{ fontSize: 34, lineHeight: 40 }}
        >
          Know where{"\n"}your money goes.
        </AppText>
        <AppText
          color={colors.textSoft}
          style={{ fontFamily: font.regular, lineHeight: 22, maxWidth: 300 }}
        >
          Set a monthly budget, track your activity, and watch your balance
          grow.
        </AppText>
        {step === "email" ? (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  backgroundColor: colors.incomeTint,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="user" size={17} color={colors.income} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <AppText variant="subheading">Try without an account</AppText>
                <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>
                  {guestDaysLeft === null
                    ? "30 days free · no email required"
                    : `${guestDaysLeft} days left · no email required`}
                </AppText>
              </View>
            </View>
            <Button
              label={
                guestTrialEnded
                  ? "Guest trial ended"
                  : guestDaysLeft === null
                    ? "Try as Guest · 30 days free"
                    : `Continue as Guest · ${guestDaysLeft} days left`
              }
              variant="outline"
              disabled={guestTrialEnded || busy}
              loading={guestBusy}
              height={52}
              onPress={() => {
                void startGuestSession();
              }}
              icon={<Feather name="arrow-right" size={18} color={colors.income} />}
            />
            <AppText
              variant="caption"
              color={colors.muted}
              style={{ lineHeight: 17, fontSize: 12 }}
            >
              Guest data stays on this device and may be lost if Ledger is removed, your device is lost, or app data is cleared. Sign in later to sync it.
            </AppText>
          </View>
        ) : null}
      </View>

      {step === "email" ? (
        <View
          style={{
            width: "100%",
            maxWidth: 440,
            alignSelf: "center",
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginTop: 18,
            marginBottom: 12,
          }}
        >
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
          <AppText variant="label" color={colors.muted} style={{ fontSize: 10 }}>
            OR SIGN IN WITH EMAIL
          </AppText>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        </View>
      ) : null}

      <View
        style={{
          width: "100%",
          maxWidth: 440,
          alignSelf: "center",
          backgroundColor: colors.card,
          borderRadius: radius.card,
          borderWidth: 1,
          borderColor: colors.border,
          padding: 20,
          gap: 16,
        }}
      >
        <View>
          <AppText variant="heading" style={{ fontSize: 22 }}>
            {step === "email" ? "Welcome to Ledger" : "Check your email"}
          </AppText>
          <AppText
            variant="caption"
            color={colors.muted}
            style={{ marginTop: 4, fontSize: 13, lineHeight: 19 }}
          >
            {step === "email"
              ? "Sign in or create an account with your email. No password needed."
              : `We sent a 6-digit code to ${email.trim()}.`}
          </AppText>
        </View>

        {step === "email" ? (
          <>
            <View
              style={{
                height: 56,
                borderRadius: 16,
                backgroundColor: colors.canvas,
                borderWidth: 2,
                borderColor: colors.income,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                paddingHorizontal: 14,
              }}
            >
              <Feather name="mail" size={20} color={colors.income} />
              <TextInput
                accessibilityLabel="Email address"
                value={email}
                onChangeText={setEmail}
                editable={!busy}
                placeholder="you@email.com"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                style={{
                  flex: 1,
                  fontFamily: font.semibold,
                  fontSize: 15,
                  color: colors.text,
                }}
              />
            </View>
            <Button
              label={
                isMockMode
                  ? "Continue with demo account"
                  : "Continue with email"
              }
              disabled={!valid || busy}
              loading={authBusy}
              height={56}
              onPress={() => {
                void sendCode();
              }}
              icon={
                <Feather name="arrow-right" size={18} color={isDark() ? colors.ink : colors.mint} />
              }
            />
            <AppText variant="caption" color={colors.muted}>
              {isMockMode
                ? "Demo mode: your data stays on this device."
                : "We will email you a 6-digit code. No password to remember."}
            </AppText>
          </>
        ) : (
          <>
            <TextInput
              accessibilityLabel="6-digit code"
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
              editable={!busy}
              placeholder="••••••"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              style={{
                height: 56,
                borderRadius: 16,
                backgroundColor: colors.canvas,
                borderWidth: 2,
                borderColor: colors.income,
                textAlign: "center",
                letterSpacing: 8,
                fontFamily: font.extrabold,
                fontSize: 22,
                color: colors.text,
              }}
            />
            <Button
              label="Verify and sign in"
              disabled={code.length !== 6 || busy}
              loading={authBusy}
              height={56}
              onPress={() => {
                void verifyCode();
              }}
            />
            <AppText variant="caption" color={colors.muted}>
              {isMockMode
                ? "Demo mode: your data stays on this device."
                : "OTP is 898324 as App is running in the test mode."
                //  "We will email you a 6-digit code. No password to remember."
                }
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={() => {
                setStep("email");
                setCode("");
              }}
              style={{
                height: 44,
                alignItems: "center",
                justifyContent: "center",
                opacity: busy ? 0.45 : 1,
              }}
            >
              <AppText
                color={colors.primary}
                style={{ fontFamily: font.bold, fontSize: 14 }}
              >
                Use a different email
              </AppText>
            </Pressable>
          </>
        )}
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
