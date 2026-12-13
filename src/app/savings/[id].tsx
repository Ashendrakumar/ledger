import { useMemo } from "react";
import { Alert, Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { colors, radius } from "@/theme";
import { Screen } from "@/components/Screen";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Money } from "@/components/ui/Money";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SavingsStatusPill } from "@/components/SavingsStatusPill";
import { useSavings } from "@/store/savings";
import {
  getSavingsOverview,
  installmentCount,
  maturityMonthOf,
  dueDayOf,
} from "@/lib/savings";
import { SAVINGS_PRODUCTS, savingsTypeColors } from "@/lib/savingsProducts";
import { deleteSavingsPlan } from "@/lib/savingsLedger";
import { formatINR } from "@/lib/money";
import { labelMonth, monthKey } from "@/lib/dates";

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
        gap: 12,
      }}
    >
      <AppText variant="body">{label}</AppText>
      <AppText
        variant="subheading"
        style={{ textAlign: "right", flexShrink: 1 }}
      >
        {value}
      </AppText>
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
        minWidth: 0,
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
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {value}
      </AppText>
    </View>
  );
}

export default function SavingsDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const plans = useSavings((s) => s.plans);
  const contributions = useSavings((s) => s.contributions);
  const setStatus = useSavings((s) => s.setStatus);
  const plan = plans.find((item) => item.id === id);

  const overview = useMemo(
    () => (plan ? getSavingsOverview(plan, contributions) : null),
    [plan, contributions],
  );

  if (!plan || !overview) {
    return (
      <Screen
        tabBar={false}
        refreshable
        header={<ScreenHeader title="Savings plan" back />}
      >
        <AppText color={colors.muted}>Savings plan not found.</AppText>
      </Screen>
    );
  }

  const product = SAVINGS_PRODUCTS[plan.type];
  const tone = savingsTypeColors(plan.type);
  const next = overview.nextDue;
  const recordMonth = next?.month ?? monthKey(new Date());
  const contributionCount = contributions.filter(
    (item) => item.planId === plan.id && item.kind === "actual",
  ).length;
  const maturity = maturityMonthOf(plan);
  const installments = installmentCount(plan);

  const confirmDelete = () => {
    const count = contributions.filter(
      (item) => item.planId === plan.id,
    ).length;
    Alert.alert(
      "Delete this savings plan?",
      `${plan.name} and ${count === 0 ? "its schedule" : `${count} recorded contribution${count === 1 ? "" : "s"}`} will be removed. Linked saving entries are deleted too. This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteSavingsPlan(plan.id);
            router.back();
          },
        },
      ],
    );
  };

  const togglePause = () => {
    if (plan.status === "paused") {
      setStatus(plan.id, "active");
    } else {
      Alert.alert(
        "Pause this plan?",
        "Paused plans stop showing installments as due. You can resume anytime.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Pause", onPress: () => setStatus(plan.id, "paused") },
        ],
      );
    }
  };

  return (
    <Screen
      tabBar={false}
      refreshable
      header={
        <ScreenHeader
          title={plan.name}
          back
          showProfile={false}
          subtitle={`${product.label}${plan.institution ? ` · ${plan.institution}` : ""}`}
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit saving"
              onPress={() =>
                router.push({
                  pathname: "/savings-new",
                  params: { id: plan.id },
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
              Total invested
            </AppText>
            <Money
              paise={overview.investedPaise}
              variant="display"
              color={colors.white}
              style={{ fontSize: 30 }}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            />
          </View>
          <View style={{ alignItems: "flex-end", gap: 4, flexShrink: 0 }}>
            <SavingsStatusPill status={overview.displayStatus} />
            {next ? (
              <AppText variant="caption" color={colors.onInkMuted}>
                Next {dueDayOf(plan)} {labelMonth(next.month)}
              </AppText>
            ) : maturity ? (
              <AppText variant="caption" color={colors.onInkMuted}>
                Matures {labelMonth(maturity)}
              </AppText>
            ) : null}
          </View>
        </View>

        <ProgressBar
          ratio={overview.progressRatio}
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
            gap: 8,
          }}
        >
          <AppText variant="caption" color={colors.onInkMuted}>
            {overview.schedule.length > 0
              ? `${overview.paidCount} of ${overview.schedule.length} installments paid`
              : `${contributionCount} contribution${contributionCount === 1 ? "" : "s"} recorded`}
          </AppText>
          <AppText variant="caption" color={colors.mint}>
            {Math.round(overview.progressRatio * 100)}%
          </AppText>
        </View>
      </View>

      <Card style={{ padding: 12, gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <StatTile
            label="PROJECTED VALUE"
            value={formatINR(overview.projectedValuePaise)}
            color={tone.fg}
          />
          <StatTile
            label={
              maturity
                ? `AT MATURITY · ${labelMonth(maturity)}`
                : "EST. RETURNS"
            }
            value={
              maturity
                ? formatINR(overview.maturityValuePaise)
                : formatINR(overview.gainPaise)
            }
            color={colors.income}
          />
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <StatTile
            label="MONTHLY"
            value={formatINR(overview.monthlyCommitmentPaise)}
          />
          <StatTile
            label="REMAINING"
            value={formatINR(overview.plannedPaise)}
            color={overview.overdueCount > 0 ? colors.danger : undefined}
          />
        </View>
      </Card>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Record a contribution"
        onPress={() =>
          router.push({
            pathname: "/savings-payment",
            params: { planId: plan.id, month: recordMonth },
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
              <AppText variant="subheading">
                {next ? "Record contribution" : "Add a contribution"}
              </AppText>
              <AppText
                variant="caption"
                color={colors.muted}
                style={{ fontSize: 12 }}
              >
                {next
                  ? `${next.status === "overdue" ? "Overdue" : next.status === "partial" ? "Partially paid" : "Next"} · ${labelMonth(next.month)}`
                  : plan.type === "fd"
                    ? "Plan is fully invested"
                    : "This plan is up to date"}
              </AppText>
            </View>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Money
                paise={
                  next
                    ? Math.max(
                        0,
                        next.scheduledPaise -
                          next.actualPaise -
                          next.plannedPaise,
                      )
                    : plan.contributionPaise
                }
                variant="subheading"
              />
              <Feather name="chevron-right" size={18} color={colors.muted} />
            </View>
          </View>
        </Card>
      </Pressable>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button
          label="Add deposit"
          variant="outline"
          height={48}
          style={{ flex: 1 }}
          icon={<Feather name="plus" size={17} color={colors.primary} />}
          onPress={() =>
            router.push({
              pathname: "/savings-payment",
              params: {
                planId: plan.id,
                month: monthKey(new Date()),
                lumpSum: "1",
              },
            })
          }
        />
        <Button
          label="Schedule"
          variant="outline"
          height={48}
          style={{ flex: 1 }}
          icon={<Feather name="calendar" size={17} color={colors.primary} />}
          onPress={() =>
            router.push({
              pathname: "/savings/[id]/schedule",
              params: { id: plan.id },
            })
          }
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open contributions and schedule"
        onPress={() =>
          router.push({
            pathname: "/savings/[id]/schedule",
            params: { id: plan.id },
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
              <AppText variant="subheading">Contributions & schedule</AppText>
              <AppText
                variant="caption"
                color={colors.muted}
                style={{ fontSize: 12 }}
              >
                {contributionCount} contribution
                {contributionCount === 1 ? "" : "s"} · {installments} scheduled
              </AppText>
            </View>
            <Feather name="chevron-right" size={18} color={colors.muted} />
          </View>
        </Card>
      </Pressable>

      <Card style={{ padding: 0, overflow: "hidden" }}>
        <FactRow label="Plan type" value={product.label} />
        <FactRow label="Start month" value={labelMonth(plan.startMonth)} />
        <FactRow
          label="Opening amount"
          value={formatINR(plan.principalPaise)}
        />
        {plan.contributionPaise > 0 ? (
          <FactRow
            label="Installment"
            value={`${formatINR(plan.contributionPaise)} ${plan.frequency === "one-time" ? "" : plan.frequency}`}
          />
        ) : null}
        {plan.annualRatePct > 0 ? (
          <FactRow
            label="Rate"
            value={`${plan.annualRatePct}% p.a. · ${plan.compounding}`}
          />
        ) : null}
        {plan.tenureMonths ? (
          <FactRow label="Tenure" value={`${plan.tenureMonths} months`} />
        ) : null}
        {plan.targetPaise && plan.targetPaise > 0 ? (
          <FactRow label="Target" value={formatINR(plan.targetPaise)} />
        ) : null}
        {maturity ? (
          <FactRow label="Maturity" value={labelMonth(maturity)} />
        ) : null}
        {plan.trackLedger !== false ? (
          <FactRow
            label="Ledger category"
            value={plan.ledgerCategory ?? "Investment"}
          />
        ) : (
          <FactRow label="Ledger tracking" value="Off" />
        )}
        <FactRow
          label="Status"
          value={
            plan.status === "paused"
              ? "Paused"
              : overview.displayStatus === "completed"
                ? "Completed"
                : overview.displayStatus === "matured"
                  ? "Matured"
                  : "Active"
          }
          last
        />
      </Card>

      {plan.status !== "completed" ? (
        <Button
          label={plan.status === "paused" ? "Resume plan" : "Pause plan"}
          variant="outline"
          height={48}
          icon={
            <Feather
              name={plan.status === "paused" ? "play" : "pause"}
              size={17}
              color={colors.primary}
            />
          }
          onPress={togglePause}
        />
      ) : null}
      <Button
        label="Delete plan"
        variant="danger"
        height={48}
        onPress={confirmDelete}
      />
    </Screen>
  );
}
