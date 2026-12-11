import { useCallback, useMemo, useState } from "react";
import { Alert, Pressable, View, FlatList, Platform, RefreshControl } from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { SwipableRow } from "@/components/SwipableRow";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/theme";
import { AppText } from "@/components/ui/AppText";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { typeStyle } from "@/components/EntryRow";
import { EntrySectionHeader } from "@/components/EntrySectionHeader";
import { EntryListControls } from "@/components/EntryListControls";
import { EntryViewTabs } from "@/components/EntryViewTabs";
import { EntryCardRow } from "@/components/EntryCardRow";
import { AccumulatedEntryRow } from "@/components/AccumulatedEntryRow";
import { AccumulatedSummaryCard } from "@/components/AccumulatedSummaryCard";
import { EntryListSummary } from "@/components/EntryListSummary";
import { EmptyState } from "@/components/EmptyState";
import { Money } from "@/components/ui/Money";
import { SwipeActions } from "@/components/ui/SwipeActions";
import { useEntries } from "@/store/entries";
import { useLoans } from "@/store/loans";
import { useSavings } from "@/store/savings";
import { useUi } from "@/store/ui";
import { buildSchedule } from "@/lib/emi";
import { formatINR } from "@/lib/money";
import { matchesEntryFilter, total, type EntryFilter } from "@/lib/selectors";
import { savingsMonthSummary, type SavingsMonthRow } from "@/lib/savings";
import { todayISO } from "@/lib/dates";
import type { Entry, EntryType } from "@/types";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { SavingsPlanRow } from "@/components/SavingsPlanRow";

const SECTIONS: { type: EntryType; title: string }[] = [
  { type: "income", title: "Income" },
  { type: "expense", title: "Expenses" },
  { type: "saving", title: "Savings" },
];
type EmiRowItem = { loanId: string; name: string; emi: number; paidAmount: number; status: string };

type Row =
  | {
      kind: "section";
      key: string;
      type: EntryType;
      title: string;
      total: number;
      itemCount: number;
      collapsed: boolean;
      empty: boolean;
    }
  | {
      kind: "emiSection";
      key: string;
      title: string;
      total: number;
      itemCount: number;
      collapsed: boolean;
      empty: boolean;
    }
  | {
      kind: "savingsSection";
      key: string;
      title: string;
      total: number;
      itemCount: number;
      collapsed: boolean;
      empty: boolean;
    }
  | { kind: "entry"; key: string; entry: Entry; last: boolean }
  | { kind: "emi"; key: string; item: EmiRowItem; last: boolean }
  | { kind: "savings"; key: string; item: SavingsMonthRow; last: boolean }
  | { kind: "empty"; key: string; entryType?: EntryType };

export default function Activity() {
  const insets = useSafeAreaInsets();
  const { canRefresh, refreshing, onRefresh } = useDataRefresh();
  const { entries, remove } = useEntries();
  const loans = useLoans((state) => state.loans);
  const payments = useLoans((state) => state.payments);
  const markPayment = useLoans((state) => state.markPayment);
  const savingsPlans = useSavings((state) => state.plans);
  const savingsContributions = useSavings((state) => state.contributions);
  const month = useUi((state) => state.month);
  const setMonth = useUi((state) => state.setMonth);
  const [filter, setFilter] = useState<EntryFilter>("all");
  const [q, setQ] = useState("");
  const [collapsed, setCollapsed] = useState<
    Record<EntryType | "emi" | "savings", boolean>
  >({
    income: true,
    expense: true,
    saving: true,
    emi: true,
    savings: true,
  });
  const [accumulated, setAccumulated] = useState(true);
  const normalizedQuery = q.trim().toLowerCase();
  const amountQuery = normalizedQuery.replace(/\D/g, "");
  const amountSearch =
    normalizedQuery.length > 0 && /^[\d₹,\s]+$/.test(normalizedQuery);
  const matchesQuery = useCallback(
    (entry: Entry) => {
      if (!normalizedQuery) return true;
      if (
        `${entry.category} ${entry.note ?? ""}`
          .toLowerCase()
          .includes(normalizedQuery)
      )
        return true;
      if (!amountSearch || !amountQuery) return false;
      return formatINR(entry.amountPaise)
        .replace(/\D/g, "")
        .includes(amountQuery);
    },
    [normalizedQuery, amountSearch, amountQuery],
  );

  const linkedSavingsIds = useMemo(
    () =>
      new Set(
        entries
          .map((entry) => entry.savingsContributionId)
          .filter((id): id is string => !!id),
      ),
    [entries],
  );
  // Plan contributions that were recorded without a ledger entry still need to
  // count in Activity totals; linked ones are already in the saving entries.
  // Plans with trackLedger disabled are deliberately kept out of the ledger.
  const unlinkedSavingsActual = useMemo(() => {
    const trackedPlanIds = new Set(
      savingsPlans
        .filter((plan) => plan.trackLedger !== false)
        .map((plan) => plan.id),
    );
    return savingsContributions
      .filter(
        (contribution) =>
          contribution.kind === "actual" &&
          contribution.month === month &&
          trackedPlanIds.has(contribution.planId) &&
          !linkedSavingsIds.has(contribution.id),
      )
      .reduce((sum, contribution) => sum + Math.max(0, contribution.amountPaise), 0);
  }, [savingsPlans, savingsContributions, month, linkedSavingsIds]);
  const savingsMonth = useMemo(
    () => savingsMonthSummary(savingsPlans, savingsContributions, month),
    [savingsPlans, savingsContributions, month],
  );
  const savingsRows = savingsMonth.rows;

  const actualTotals = useMemo(
    () => ({
      income: total(entries, month, "actual", "income"),
      expense: total(entries, month, "actual", "expense"),
      saving: total(entries, month, "actual", "saving") + unlinkedSavingsActual,
    }),
    [entries, month, unlinkedSavingsActual],
  );
  const emiRows = useMemo(
    () =>
      loans
        .map((loan) => ({ loan, row: buildSchedule(loan, payments).find((r) => r.month === month) }))
        .filter((x): x is { loan: (typeof loans)[number]; row: NonNullable<typeof x.row> } => !!x.row && !x.row.closed),
    [loans, payments, month],
  );
  const actualEmiPaid = useMemo(
    () => emiRows.reduce((sum, { row }) => sum + (row.paid ? row.emi : row.paidAmount), 0),
    [emiRows],
  );
  // Savings contributions that are already recorded are part of actual saving
  // totals (linked ledger entries or unlinked plan contributions), so they are
  // subtracted exactly once here.
  const actualLeft =
    actualTotals.income - actualTotals.expense - actualTotals.saving - actualEmiPaid;

  const actualEntries = useMemo(
    () =>
      entries
        .filter((entry) => entry.kind === "actual" && entry.month === month && !entry.loanPaymentId)
        .sort((a, b) => (b.date ?? b.month).localeCompare(a.date ?? a.month)),
    [entries, month],
  );
  const visibleEntries = useMemo(
    () =>
      actualEntries
        .filter((entry) => matchesEntryFilter(entry, filter))
        .filter(matchesQuery),
    [actualEntries, filter, matchesQuery],
  );

  const rows = useMemo<Row[]>(() => {
    if (!accumulated) {
      if (visibleEntries.length === 0)
        return [{ kind: "empty", key: "empty-list" }];
      return visibleEntries.map((entry) => ({
        kind: "entry",
        key: entry.id,
        entry,
        last: false,
      }));
    }

    const out: Row[] = [];
    for (const section of SECTIONS) {
      if (filter !== "all" && filter !== section.type) continue;
      const sectionEntries = actualEntries.filter(
        (entry) => entry.type === section.type,
      );
      const isCollapsed = collapsed[section.type];
      out.push({
        kind: "section",
        key: `section-${section.type}`,
        type: section.type,
        title: section.title,
        total: sectionEntries.reduce(
          (sum, entry) => sum + entry.amountPaise,
          0,
        ),
        itemCount: sectionEntries.length,
        collapsed: isCollapsed,
        empty: sectionEntries.length === 0,
      });
      if (isCollapsed) continue;
      if (sectionEntries.length === 0) {
        out.push({
          kind: "empty",
          key: `empty-${section.type}`,
          entryType: section.type,
        });
        continue;
      }
      sectionEntries.forEach((entry, index) => {
        out.push({
          kind: "entry",
          key: entry.id,
          entry,
          last: index === sectionEntries.length - 1,
        });
      });
    }

    const emiSectionCollapsed = !!collapsed.emi;
    out.push({
      kind: "emiSection",
      key: "section-emi",
      title: "Loan / EMI",
      total: emiRows.reduce((sum, { row }) => sum + row.emi, 0),
      itemCount: emiRows.length,
      collapsed: emiSectionCollapsed,
      empty: emiRows.length === 0,
    });
    if (!emiSectionCollapsed) {
      if (emiRows.length === 0) {
        out.push({ kind: "empty", key: "empty-emi" });
      } else {
        emiRows.forEach(({ loan, row }, index) => {
          out.push({
            kind: "emi",
            key: `emi-${loan.id}`,
            item: { loanId: loan.id, name: loan.name, emi: row.emi, paidAmount: row.paidAmount, status: row.status },
            last: index === emiRows.length - 1,
          });
        });
      }
    }
    const savingsSectionCollapsed = !!collapsed.savings;
    out.push({
      kind: "savingsSection",
      key: "section-savings-plans",
      title: "Savings plans",
      total: savingsMonth.scheduledPaise,
      itemCount: savingsRows.length,
      collapsed: savingsSectionCollapsed,
      empty: savingsRows.length === 0,
    });
    if (!savingsSectionCollapsed) {
      if (savingsRows.length === 0) {
        out.push({ kind: "empty", key: "empty-savings-plans" });
      } else {
        savingsRows.forEach((item, index) => {
          out.push({
            kind: "savings",
            key: `savings-${item.plan.id}`,
            item,
            last: index === savingsRows.length - 1,
          });
        });
      }
    }
    return out;
  }, [actualEntries, filter, visibleEntries, collapsed, accumulated, emiRows, savingsMonth.scheduledPaise, savingsRows]);

  const summary = useMemo(() => {
    return {
      total: visibleEntries.reduce((sum, entry) => sum + entry.amountPaise, 0),
      count: visibleEntries.length,
    };
  }, [visibleEntries]);
  const summaryLabel =
    filter === "all"
      ? "All"
      : filter === "other"
        ? "Other"
        : (SECTIONS.find((section) => section.type === filter)?.title ?? "All");

  const confirmDelete = (e: Entry) =>
    Alert.alert(
      "Delete this entry?",
      `${e.note || e.category} will be removed.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => remove(e.id) },
      ],
    );

  const actions = (e: Entry) => (
    <SwipeActions
      onEdit={() => router.push({ pathname: "/add", params: { id: e.id } })}
      onDelete={() => confirmDelete(e)}
    />
  );
  const toggleSection = (type: EntryType | "emi" | "savings") =>
    setCollapsed((state) => ({ ...state, [type]: !state[type] }));
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        <View style={{ paddingTop: insets.top, paddingHorizontal: 16, paddingBottom: 12, gap: 12 }}>
          <ScreenHeader
            title="Activity"
            month={month}
            onMonthChange={setMonth}
          />
          <EntryViewTabs
            value={accumulated ? "accumulated" : "list"}
            onChange={(value) => setAccumulated(value === "accumulated")}
          />
        </View>
      <FlatList
          style={{ flex: 1 }}
        data={rows}
        refreshControl={
          canRefresh && Platform.OS !== "web" ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          ) : undefined
        }
        keyExtractor={(r) => r.key}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        updateCellsBatchingPeriod={40}
        windowSize={9}
        ListHeaderComponent={
          <View style={{ gap: 12, paddingBottom: 8 }}>
            {accumulated ? (
              <AccumulatedSummaryCard
                metrics={SECTIONS.map((section) => {
                  const style = typeStyle(section.type);
                  return {
                    label: section.title,
                    icon: style.icon,
                    paise: actualTotals[section.type],
                    color: style.fg,
                  };
                })}
                secondaryItems={[
                  {
                    label: "EMI paid this month",
                    paise: actualEmiPaid,
                  },
                  {
                    label: "Savings plans left to pay this month",
                    paise: savingsMonth.remainingPaise,
                    hint:
                      savingsMonth.scheduledPaise > 0
                        ? `of ${formatINR(savingsMonth.scheduledPaise)} due`
                        : undefined,
                  },
                ]}
                footerLabel="Left after activity"
                footerPaise={actualLeft}
              />
            ) : null}
            {!accumulated ? (
              <EntryListControls
                query={q}
                onQueryChange={setQ}
                filter={filter}
                onFilterChange={setFilter}
              />
            ) : null}
            {!accumulated ? (
              <EntryListSummary
                label={summaryLabel}
                count={summary.count}
                totalPaise={summary.total}
              />
            ) : null}
          </View>
        }
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 130 + insets.bottom,
        }}
        renderItem={({ item }) => {
          if (item.kind === "section") {
            const style = typeStyle(item.type);
            const roundedBottom = item.collapsed;
            return (
              <View
                style={{
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                  borderTopWidth: 1,
                  borderBottomWidth: roundedBottom ? 1 : 0,
                  borderColor: colors.border,
                  borderTopLeftRadius: 20,
                  borderTopRightRadius: 20,
                  borderBottomLeftRadius: roundedBottom ? 20 : 0,
                  borderBottomRightRadius: roundedBottom ? 20 : 0,
                  overflow: "hidden",
                  marginBottom: roundedBottom ? 14 : 0,
                }}
              >
                <EntrySectionHeader
                  title={item.title}
                  icon={style.icon}
                  totalPaise={item.total}
                  tint={style.tint}
                  text={style.text}
                  itemCount={item.itemCount}
                  collapsed={item.collapsed}
                  onToggle={() => toggleSection(item.type)}
                />
              </View>
            );
          }
          if (item.kind === "emiSection") {
            const roundedBottom = item.collapsed;
            return (
              <View
                style={{
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                  borderTopWidth: 1,
                  borderBottomWidth: roundedBottom ? 1 : 0,
                  borderColor: colors.border,
                  borderTopLeftRadius: 20,
                  borderTopRightRadius: 20,
                  borderBottomLeftRadius: roundedBottom ? 20 : 0,
                  borderBottomRightRadius: roundedBottom ? 20 : 0,
                  overflow: "hidden",
                  marginBottom: roundedBottom ? 14 : 0,
                }}
              >
                <EntrySectionHeader
                  title={item.title}
                  icon="credit-card"
                  totalPaise={item.total}
                  tint={colors.expenseTint}
                  text={colors.expenseText}
                  itemCount={item.itemCount}
                  itemLabel="EMIs"
                  collapsed={item.collapsed}
                  onToggle={() => toggleSection("emi")}
                />
              </View>
            );
          }
          if (item.kind === "savingsSection") {
            const roundedBottom = item.collapsed;
            return (
              <View
                style={{
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                  borderTopWidth: 1,
                  borderBottomWidth: roundedBottom ? 1 : 0,
                  borderColor: colors.border,
                  borderTopLeftRadius: 20,
                  borderTopRightRadius: 20,
                  borderBottomLeftRadius: roundedBottom ? 20 : 0,
                  borderBottomRightRadius: roundedBottom ? 20 : 0,
                  overflow: "hidden",
                  marginBottom: roundedBottom ? 14 : 0,
                }}
              >
                <EntrySectionHeader
                  title={item.title}
                  icon="target"
                  totalPaise={item.total}
                  tint={colors.savingsTint}
                  text={colors.savingsText}
                  itemCount={item.itemCount}
                  itemLabel="plans"
                  collapsed={item.collapsed}
                  onToggle={() => toggleSection("savings")}
                />
              </View>
            );
          }
          if (item.kind === "savings") {
            const roundedBottom = item.last;
            return (
              <View
                style={{
                  backgroundColor: colors.card,
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                  borderBottomWidth: 1,
                  borderColor: colors.border,
                  borderBottomLeftRadius: roundedBottom ? 20 : 0,
                  borderBottomRightRadius: roundedBottom ? 20 : 0,
                  marginBottom: roundedBottom ? 14 : 0,
                }}
              >
                <SavingsPlanRow
                  plan={item.item.plan}
                  row={item.item.row}
                  onPress={() =>
                    router.push({
                      pathname: "/savings/[id]",
                      params: { id: item.item.plan.id },
                    })
                  }
                  onPay={() =>
                    router.push({
                      pathname: "/savings-payment",
                      params: { planId: item.item.plan.id, month },
                    })
                  }
                />
              </View>
            );
          }
          if (item.kind === "empty") {
            if (item.key === "empty-list") {
              const noMatches = actualEntries.length > 0;
              return (
                <EmptyState
                  title={
                    noMatches ? "No matching entries" : "Nothing recorded yet"
                  }
                  description={
                    noMatches
                      ? "Try changing your search or filter, or add a new entry."
                      : "Add your first entry to start tracking this month."
                  }
                  actionLabel="Add entry"
                  onAction={() => router.push("/add")}
                />
              );
            }
            if (item.entryType) {
              const style = typeStyle(item.entryType);
              const label = item.entryType === "saving" ? "savings" : item.entryType;
              return (
                <View
                  style={{
                    minHeight: 62,
                    paddingHorizontal: 14,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    backgroundColor: colors.card,
                    borderLeftWidth: 1,
                    borderRightWidth: 1,
                    borderTopWidth: 1,
                    borderBottomWidth: 1,
                    borderColor: colors.border,
                    borderBottomLeftRadius: 20,
                    borderBottomRightRadius: 20,
                    marginBottom: 14,
                  }}
                >
                  <AppText color={colors.muted} variant="caption">
                    Nothing recorded yet.
                  </AppText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Add ${label} activity entry`}
                    onPress={() =>
                      router.push({
                        pathname: "/add",
                        params: { kind: "actual", type: item.entryType },
                      })
                    }
                    style={{
                      minHeight: 36,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      paddingHorizontal: 11,
                      borderRadius: 999,
                      backgroundColor: style.tint,
                    }}
                  >
                    <Feather name="plus" size={14} color={style.text} />
                    <AppText variant="caption" color={style.text} style={{ fontSize: 12 }}>
                      Add
                    </AppText>
                  </Pressable>
                </View>
              );
            }
            return (
              <View
                style={{
                  padding: 16,
                  backgroundColor: colors.card,
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                  borderTopWidth: 1,
                  borderBottomWidth: 1,
                  borderColor: colors.border,
                  borderBottomLeftRadius: 20,
                  borderBottomRightRadius: 20,
                  marginBottom: 14,
                }}
              >
                <AppText color={colors.muted} variant="caption">
                  {item.key === "empty-emi"
                    ? "No EMIs for this month."
                    : item.key === "empty-savings-plans"
                      ? savingsPlans.length === 0
                        ? "No savings plans yet. Add one to see its installments."
                        : "No savings installment scheduled for this month."
                      : "Nothing recorded."}
                </AppText>
              </View>
            );
          }
          if (item.kind === "emi") {
            const paid = item.item.status === "paid" || item.item.status === "planned";
            return (
              <View
                style={{
                  minHeight: 56,
                  paddingHorizontal: 16,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  backgroundColor: colors.card,
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                  borderTopWidth: 1,
                  borderBottomWidth: item.last ? 1 : 0,
                  borderColor: colors.border,
                  borderBottomLeftRadius: item.last ? 20 : 0,
                  borderBottomRightRadius: item.last ? 20 : 0,
                  marginBottom: item.last ? 14 : 0,
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Loan ${item.item.name}`}
                  onPress={() => router.push({ pathname: "/loan/[id]", params: { id: item.item.loanId } })}
                  style={{ flex: 1, gap: 1 }}
                >
                  <AppText variant="body" style={{ fontSize: 14 }} numberOfLines={1}>{item.item.name}</AppText>
                  <AppText variant="caption" color={paid ? colors.income : colors.muted} style={{ fontSize: 12 }}>
                    {paid ? "Paid" : item.item.paidAmount > 0 ? `Partial · ${formatINR(item.item.emi - item.item.paidAmount)} left` : "Unpaid"}
                  </AppText>
                </Pressable>
                <Money paise={item.item.emi} variant="subheading" style={{ fontSize: 14 }} />
                {!paid ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Mark ${item.item.name} EMI as paid`}
                    onPress={() => markPayment({ loanId: item.item.loanId, month, amountPaise: item.item.emi, kind: "actual", date: todayISO() })}
                    style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.savingsTint }}
                  >
                    <AppText variant="caption" color={colors.savings} style={{ fontSize: 11, fontFamily: "PlusJakartaSans_700Bold" }}>Mark paid</AppText>
                  </Pressable>
                ) : null}
              </View>
            );
          }
          if (!accumulated) {
            return (
              <SwipableRow
                containerStyle={{ marginBottom: 6 }}
                swipeableStyle={{ borderRadius: 16, overflow: "hidden" }}
                renderRightActions={() => actions(item.entry)}
                overshootRight={false}
              >
                <EntryCardRow
                  entry={item.entry}
                  onPress={() =>
                    router.push({
                      pathname: "/add",
                      params: { id: item.entry.id },
                    })
                  }
                />
              </SwipableRow>
            );
          }
          return (
            <SwipableRow
              renderRightActions={() => actions(item.entry)}
              overshootRight={false}
              containerStyle={{
                borderLeftWidth: 1,
                borderRightWidth: 1,
                borderBottomWidth: item.last ? 1 : 0,
                borderColor: colors.border,
                borderBottomLeftRadius: item.last ? 20 : 0,
                borderBottomRightRadius: item.last ? 20 : 0,
                overflow: "hidden",
                marginBottom: item.last ? 14 : 0,
              }}
            >
              <AccumulatedEntryRow
                entry={item.entry}
                onPress={() =>
                  router.push({
                    pathname: "/add",
                    params: { id: item.entry.id },
                  })
                }
              />
            </SwipableRow>
          );
        }}
      />
    </View>
  );
}
