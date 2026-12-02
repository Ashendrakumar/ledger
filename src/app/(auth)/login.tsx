import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Image,
  Pressable,
  TextInput,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, font, radius } from "@/theme";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/store/auth";
import { ApiError } from "@/lib/api";
import { isMockMode } from "@/lib/appMode";
import { useToast } from "@/components/ui/Toast";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const insets = useSafeAreaInsets();
  const requestCode = useAuth((s) => s.requestCode);
  const signInWithMockUser = useAuth((s) => s.signInWithMockUser);
  const signIn = useAuth((s) => s.signIn);
  const { showError } = useToast();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const valid = EMAIL_RE.test(email.trim());

  const sendCode = async () => {
    setBusy(true);
    try {
      if (isMockMode) {
        await signInWithMockUser(email);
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
      setBusy(false);
    }
  };

  const verifyCode = async () => {
    setBusy(true);
    try {
      await signIn(email, code);
    } catch (cause) {
      showError(
        cause instanceof ApiError
          ? cause.message
          : "Could not verify the code. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: colors.canvas }}
    >
      <View
        style={{
          flex: 1,
          paddingTop: insets.top + 24,
          paddingHorizontal: 20,
          gap: 14,
        }}
      >
        <Image
          source={require("../../../assets/icon-76.png")}
          accessible
          accessibilityLabel="Ledger app logo"
          style={{
            width: 52,
            height: 52,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        />
        <AppText
          variant="display"
          color={colors.text}
          style={{ fontSize: 36, lineHeight: 40 }}
        >
          Know where{"\n"}your money goes.
        </AppText>
        <AppText
          color={colors.textSoft}
          style={{ fontFamily: font.regular, lineHeight: 22, maxWidth: 300 }}
        >
          Plan each month, log what you actually spend, and watch your balance
          grow.
        </AppText>
        <View style={{ gap: 8, maxWidth: 340 }}>
          <View
            style={{
              minHeight: 44,
              borderRadius: 14,
              backgroundColor: colors.ink,
              paddingHorizontal: 12,
              paddingVertical: 9,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 11 }}>
              Balance, all months
            </AppText>
            <AppText variant="subheading" color={colors.mint}>
              ₹1,84,300
            </AppText>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: 14,
                backgroundColor: colors.ink,
                paddingHorizontal: 12,
                paddingVertical: 8,
                justifyContent: "center",
                gap: 2,
              }}
            >
              <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
                Planned
              </AppText>
              <AppText variant="subheading" color={colors.white} style={{ fontSize: 14 }}>
                ₹75,000
              </AppText>
            </View>
            <View
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: 14,
                backgroundColor: colors.ink,
                paddingHorizontal: 12,
                paddingVertical: 8,
                justifyContent: "center",
                gap: 2,
              }}
            >
              <AppText variant="caption" color={colors.onInkMuted} style={{ fontSize: 10 }}>
                Actual
              </AppText>
              <AppText variant="subheading" color={colors.white} style={{ fontSize: 14 }}>
                ₹63,350
              </AppText>
            </View>
          </View>
        </View>
      </View>

      <View
        style={{
          backgroundColor: colors.card,
          borderTopLeftRadius: radius.sheet,
          borderTopRightRadius: radius.sheet,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          padding: 24,
          paddingBottom: Math.max(insets.bottom, 20) + 8,
          gap: 14,
        }}
      >
        <View>
          <AppText variant="heading" style={{ fontSize: 22 }}>
            {step === "email" ? "Welcome" : "Check your email"}
          </AppText>
          <AppText
            variant="caption"
            color={colors.muted}
            style={{ marginTop: 4, fontSize: 14 }}
          >
            {step === "email"
              ? "Enter your email to sign in or create an account."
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
                borderColor: colors.primary,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                paddingHorizontal: 14,
              }}
            >
              <Feather name="mail" size={20} color={colors.primary} />
              <TextInput
                accessibilityLabel="Email address"
                value={email}
                onChangeText={setEmail}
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
              disabled={!valid}
              loading={busy}
              height={56}
              onPress={() => {
                void sendCode();
              }}
              icon={
                <Feather name="arrow-right" size={18} color={colors.mint} />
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
                borderColor: colors.primary,
                textAlign: "center",
                letterSpacing: 8,
                fontFamily: font.extrabold,
                fontSize: 22,
                color: colors.text,
              }}
            />
            <Button
              label="Verify and sign in"
              disabled={code.length !== 6}
              loading={busy}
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
              onPress={() => {
                setStep("email");
                setCode("");
              }}
              style={{
                height: 44,
                alignItems: "center",
                justifyContent: "center",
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
    </KeyboardAvoidingView>
  );
}
