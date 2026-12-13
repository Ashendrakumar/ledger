import { useMemo, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { colors, radius } from "@/theme";
import { Screen } from "@/components/Screen";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Money } from "@/components/ui/Money";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { LoanForeclosureSheet } from "@/components/LoanForeclosureSheet";
import { useLoans } from "@/store/loans";
import { getLoanOverview, dueDayOf } from "@/lib/emi";
import { formatINR } from "@/lib/money";
import { labelMonth } from "@/lib/dates";

function FactRow({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        minHeight: 46,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderTopWidth: last ? 0 : 1,
        borderTopColor: colors.border,
      }}
    >
      <AppText variant="body">{label}</AppText>
      <AppText variant="subheading">{value}</AppText>
    </View>
  );
}

function StatTile({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.canvas,
        borderRadius: 16,
        padding: 12,
        gap: 2,
      }}
    >
      <AppText variant="caption" color={colors.muted} style={{ fontSize: 11 }}>
        {label}
      </AppText>
      <AppText
        variant="subheading"
        style={{ fontSize: 15, color }}
        numberOfLines={1}
      >
        {value}
      </AppText>
    </View>
  );
}

export default function LoanDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loans, payments, remove } = useLoans();
  const loan = loans.find((l) => l.id === id);

  const ov = useMemo(
    () => (loan ? getLoanOverview(loan, payments) : null),
    [loan, payments],
  );

  const [showForeclosure, setShowForeclosure] = useState(false);

  if (!loan || !ov) {
    return (
      <Screen
        tabBar={false}
        refreshable
        header={<ScreenHeader title="Loan" back />}
      >
        <AppText color={colors.muted}>Loan not found.</AppText>
      </Screen>
    );
  }

  const rows = ov.schedule;
  const next = ov.nextDue;
  const targetMonth = next?.month;
  const loanPayments = payments.filter((p) => p.loanId === loan.id);
  const interestPaid = rows
    .filter((r) => r.status === "paid")
    .reduce((a, r) => a + r.interest, 0);
  const payoffMonth = ov.closedIn ?? rows[rows.length - 1]?.month;

  const delLoan = () => {
    const ids = payments.filter((p) => p.loanId === loan.id).map((p) => p.id);
    Alert.alert(
      "Delete this loan?",
      `${loan.name} and its ${ids.length} recorded payment${ids.length === 1 ? "" : "s"} will be removed. This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            remove(loan.id);
            router.back();
          },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen
        tabBar={false}
        refreshable
        header={
          <ScreenHeader
            title={loan.name}
            back
            showProfile={false}
            subtitle={`${loan.annualRatePct}% p.a. · ${loan.tenureMonths} months`}
            right={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Edit loan"
                  onPress={() =>
                    router.push({
                      pathname: "/loan-new",
                      params: { id: loan.id },
                    })
                  }
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    backgroundColor: colors.primary,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Feather name="edit-2" size={19} color={colors.white} />
                </Pressable>
            }
          />
        }
      >
        {/* Ink hero */}
        <View
          style={{
            backgroundColor: colors.ink,
            borderRadius: radius.hero,
            padding: 18,
            gap: 12,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 12,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="caption" color={colors.onInkMuted}>
                Loan outstanding
              </AppText>
              <Money
                paise={ov.outstanding}
                variant="display"
                color={colors.white}
                style={{ fontSize: 30 }}
              />
            </View>
            {next ? (
              <View style={{ alignItems: "flex-end", gap: 2, flexShrink: 0 }}>
                <AppText variant="caption" color={colors.onInkMuted}>
                  NEXT DUE
                </AppText>
                <AppText
                  variant="subheading"
                  color={colors.mint}
                  style={{ fontSize: 16 }}
                >
                  {dueDayOf(loan)} {labelMonth(next.month)}
                </AppText>
              </View>
            ) : null}
          </View>
          <ProgressBar
            ratio={ov.ratio}
            color={colors.mint}
            track="rgba(255,255,255,0.15)"
            height={6}
          />
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              borderTopWidth: 1,
              borderTopColor: "rgba(255,255,255,0.14)",
              paddingTop: 10,
            }}
          >
            <AppText variant="caption" color={colors.onInkMuted}>
              {ov.paidInstallmentCount} cleared · {ov.pendingInstallmentCount}{" "}
              pending
            </AppText>
            <AppText variant="caption" color={colors.mint}>
              {Math.round(ov.ratio * 100)}%
            </AppText>
          </View>
        </View>

        {/* Stats summary */}
        <Card style={{ padding: 12, gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <StatTile
              label="PRINCIPAL PAID"
              value={formatINR(ov.paidPrincipal)}
              color={colors.savingsText}
            />
            <StatTile
              label="INTEREST PAID"
              value={formatINR(interestPaid)}
              color={colors.expenseText}
            />
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <StatTile
              label="INTEREST REMAINING"
              value={formatINR(ov.remainingInterest)}
              color={colors.expenseText}
            />
            <StatTile
              label="PAYOFF"
              value={payoffMonth ? labelMonth(payoffMonth) : "—"}
              color={colors.text}
            />
          </View>
        </Card>

        {/* Record payment start */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open record payment"
          onPress={() => {
            if (targetMonth)
              router.push({
                pathname: "/loan-payment",
                params: { loanId: loan.id, month: targetMonth },
              });
          }}
        >
          <Card style={{ gap: 10 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <View style={{ gap: 2, flex: 1 }}>
                <AppText variant="subheading">Record payment</AppText>
                <AppText
                  variant="caption"
                  color={colors.muted}
                  style={{ fontSize: 12 }}
                >
                  {targetMonth
                    ? `Next: ${labelMonth(targetMonth)}`
                    : "This loan is fully repaid"}
                </AppText>
              </View>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Money
                  paise={next?.emi ?? loan.emiPaise}
                  variant="subheading"
                />
                <Feather name="chevron-right" size={18} color={colors.muted} />
              </View>
            </View>
          </Card>
        </Pressable>

        {/* Payments & schedule start */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open payments and schedule"
          onPress={() =>
            router.push({
              pathname: "/loan/[id]/schedule",
              params: { id: loan.id },
            })
          }
        >
          <Card style={{ gap: 10 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <View style={{ gap: 2, flex: 1 }}>
                <AppText variant="subheading">Payments & schedule</AppText>
                <AppText
                  variant="caption"
                  color={colors.muted}
                  style={{ fontSize: 12 }}
                >
                  {loanPayments.length} payment
                  {loanPayments.length === 1 ? "" : "s"} · {rows.length}{" "}
                  installments
                </AppText>
              </View>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Money paise={loan.emiPaise} variant="subheading" />
                <Feather name="chevron-right" size={18} color={colors.muted} />
              </View>
            </View>
          </Card>
        </Pressable>

        {/* Loan facts */}
        <Card style={{ padding: 0, overflow: "hidden" }}>
          <FactRow
            label="Principal borrowed"
            value={formatINR(loan.principalPaise)}
          />
          <FactRow
            label="Interest rate"
            value={`${loan.annualRatePct}% per year`}
          />
          <FactRow label="Tenure" value={`${loan.tenureMonths} months`} />
          <FactRow label="EMI" value={formatINR(loan.emiPaise)} />
          <FactRow
            label="Due day"
            value={`${dueDayOf(loan)} of every month`}
            last
          />
        </Card>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            label="Make prepayment"
            style={{ flex: 1 }}
            variant="outline"
            height={48}
            icon={<Feather name="zap" size={17} color={colors.primary} />}
            onPress={() =>
              router.push({ pathname: "/loan-prepay", params: { id: loan.id } })
            }
          />
          <Button
            label="Close early"
            variant="outline"
            height={48}
            style={{ flex: 1 }}
            onPress={() => setShowForeclosure(true)}
          />
        </View>
        <Button
          label="Delete loan"
          variant="danger"
          height={48}
          onPress={delLoan}
        />
      </Screen>

      {showForeclosure ? (
        <LoanForeclosureSheet
          loan={loan}
          ov={ov}
          onClose={() => setShowForeclosure(false)}
          overlay
        />
      ) : null}
    </View>
  );
}
