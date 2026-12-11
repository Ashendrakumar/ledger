import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SwipableRow } from '@/components/SwipableRow';
import { colors } from '@/theme';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Money } from '@/components/ui/Money';
import { EntrySectionHeader } from '@/components/EntrySectionHeader';
import { EntryListControls } from '@/components/EntryListControls';
import { EntryViewTabs } from '@/components/EntryViewTabs';
import { EntryCardRow } from '@/components/EntryCardRow';
import { AccumulatedEntryRow } from '@/components/AccumulatedEntryRow';
import { AccumulatedSummaryCard } from '@/components/AccumulatedSummaryCard';
import { EntryListSummary } from '@/components/EntryListSummary';
import { EmptyState } from '@/components/EmptyState';
import { Button } from '@/components/ui/Button';
import { typeStyle } from '@/components/EntryRow';
import { SwipeActions } from '@/components/ui/SwipeActions';
import { useEntries } from '@/store/entries';
import { useLoans } from '@/store/loans';
import { useSavings } from '@/store/savings';
import { useUi } from '@/store/ui';
import { total, inMonth, matchesEntryFilter, type EntryFilter } from '@/lib/selectors';
import { fullMonth, shiftMonth } from '@/lib/dates';
import { buildSuggestedBudgetEntries } from '@/lib/budgetSuggestion';
import { buildSchedule } from '@/lib/emi';
import { buildSavingsSchedule, getSavingsOverview } from '@/lib/savings';
import { SavingsPlanRow } from '@/components/SavingsPlanRow';
import { formatINR } from '@/lib/money';
import type { Entry, EntryType } from '@/types';

const GROUPS: { type: EntryType; title: string }[] = [
  { type: 'income', title: 'Income' }, { type: 'expense', title: 'Expenses' }, { type: 'saving', title: 'Savings' },
];

export default function Budget() {
  const { entries, remove, addMany, copyPlanFromPrevious } = useEntries();
  const { loans, payments } = useLoans();
  const savingsPlans = useSavings((s) => s.plans);
  const savingsContributions = useSavings((s) => s.contributions);
  const month = useUi((state) => state.month);
  const setMonth = useUi((state) => state.setMonth);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({
    income: true,
    expense: true,
    saving: true,
    emi: true,
    savings: true,
  });
  const [filter, setFilter] = useState<EntryFilter>('all');
  const [query, setQuery] = useState('');
  const [accumulated, setAccumulated] = useState(true);
  const toggle = (key: string) => setCollapsed((s) => ({ ...s, [key]: !s[key] }));

  const planned = useMemo(() => inMonth(entries, month, 'planned'), [entries, month]);
  const previousMonth = shiftMonth(month, -1);
  const previousPlanned = useMemo(() => inMonth(entries, previousMonth, 'planned'), [entries, previousMonth]);
  const previousIncome = useMemo(
    () => previousPlanned.filter((entry) => entry.type === 'income'),
    [previousPlanned],
  );
  const previousIncomePaise = previousIncome.reduce((sum, entry) => sum + entry.amountPaise, 0);
  const includeRent = previousPlanned.some((entry) => entry.type === 'expense' && entry.category.toLowerCase() === 'rent');
  const normalizedQuery = query.trim().toLowerCase();
  const amountQuery = normalizedQuery.replace(/\D/g, '');
  const amountSearch = normalizedQuery.length > 0 && /^[\d₹,\s]+$/.test(normalizedQuery);
  const filteredPlanned = useMemo(
    () =>
      planned
        .filter((entry) => matchesEntryFilter(entry, filter))
        .filter((entry) => {
          if (!normalizedQuery) return true;
          if (`${entry.category} ${entry.note ?? ''}`.toLowerCase().includes(normalizedQuery)) return true;
          return amountSearch && !!amountQuery && formatINR(entry.amountPaise).replace(/\D/g, '').includes(amountQuery);
        })
        .sort((a, b) => (b.date ?? b.month).localeCompare(a.date ?? a.month)),
    [planned, filter, normalizedQuery, amountSearch, amountQuery],
  );
  const summaryTotal = filteredPlanned.reduce((sum, entry) => sum + entry.amountPaise, 0);
  const summaryLabel = filter === 'all' ? 'All' : filter === 'other' ? 'Other' : GROUPS.find((group) => group.type === filter)?.title ?? 'All';
  const t = (type: EntryType) => total(entries, month, 'planned', type);

  const emiRows = useMemo(
    () =>
      loans
        .map((l) => ({ loan: l, row: buildSchedule(l, payments).find((r) => r.month === month) }))
        .filter((x): x is { loan: (typeof loans)[number]; row: NonNullable<typeof x.row> } => !!x.row),
    [loans, payments, month],
  );
  const emiTotal = emiRows.reduce((a, r) => a + r.row.emi, 0);
  const emiLeft = emiRows.reduce((a, r) => a + (r.row.paid ? 0 : Math.max(0, r.row.emi - r.row.paidAmount)), 0);
  const emiPaid = emiRows.reduce((a, r) => a + (r.row.paid ? r.row.emi : r.row.paidAmount), 0);

  const savingsRows = useMemo(
    () =>
      savingsPlans
        // Paused, matured and target-complete plans must not keep asking for installments.
        .filter((plan) => getSavingsOverview(plan, savingsContributions).displayStatus === 'active')
        .map((plan) => ({
          plan,
          row: buildSavingsSchedule(plan, savingsContributions).find((r) => r.month === month),
        }))
        .filter((x): x is { plan: (typeof savingsPlans)[number]; row: NonNullable<typeof x.row> } => !!x.row),
    [savingsPlans, savingsContributions, month],
  );
  const savingsTotal = savingsRows.reduce((a, r) => a + r.row.scheduledPaise, 0);
  const savingsLeft = savingsRows.reduce(
    (a, r) => a + (r.row.status === 'paid' ? 0 : Math.max(0, r.row.scheduledPaise - r.row.actualPaise - r.row.plannedPaise)),
    0,
  );
  const savingsPaid = savingsRows.reduce(
    (a, r) => a + Math.min(r.row.scheduledPaise, r.row.actualPaise),
    0,
  );
  const left = t('income') - t('expense') - t('saving') - emiPaid - savingsPaid;

  const confirmDelete = (entry: Entry) =>
    Alert.alert('Delete this entry?', `${entry.note || entry.category} will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove(entry.id) },
    ]);

  const actions = (entry: Entry) => (
    <SwipeActions
      onEdit={() => router.push({ pathname: '/add', params: { id: entry.id } })}
      onDelete={() => confirmDelete(entry)}
    />
  );

  const buildSuggestedPlan = () => {
    if (previousIncomePaise <= 0) return;
    const incomeRows = previousIncome.map((entry) => ({
      kind: 'planned' as const,
      type: 'income' as const,
      amountPaise: entry.amountPaise,
      category: entry.category,
      month,
    }));
    addMany([
      ...incomeRows,
      ...buildSuggestedBudgetEntries(month, previousIncomePaise, includeRent),
    ]);
  };
  return (
    <>
      <Screen
        refreshable
        fixedHeader={
          <>
            <ScreenHeader title="Budget" month={month} onMonthChange={setMonth} />
            <EntryViewTabs
              value={accumulated ? 'accumulated' : 'list'}
              onChange={(value) => setAccumulated(value === 'accumulated')}
            />
          </>
        }
        contentContainerStyle={{ gap: 12 }}
      >

      {accumulated ? (
        <AccumulatedSummaryCard
          metrics={GROUPS.map((group) => {
            const style = typeStyle(group.type);
            return { label: group.title, icon: style.icon, paise: t(group.type), color: style.fg };
          })}
          secondaryLabel="EMI + savings left to pay this month"
          secondaryPaise={emiLeft + savingsLeft}
          secondaryHint={emiTotal + savingsTotal > 0 ? `of ${formatINR(emiTotal + savingsTotal)} due` : undefined}
          footerLabel="Left to allocate"
          footerPaise={left}
        />
      ) : null}

      {!accumulated ? (
        <EntryListControls
          query={query}
          onQueryChange={setQuery}
          filter={filter}
          onFilterChange={setFilter}
        />
      ) : null}
      {!accumulated ? <EntryListSummary label={summaryLabel} count={filteredPlanned.length} totalPaise={summaryTotal} /> : null}

      {accumulated ? <>
        {GROUPS.map((g) => {
          const rows = planned.filter((entry) => entry.type === g.type);
          const s = typeStyle(g.type);
          const closed = !!collapsed[g.type];
          return (
            <Card key={g.type} style={{ padding: 0, overflow: 'hidden' }}>
              <EntrySectionHeader title={g.title} icon={s.icon} totalPaise={t(g.type)} tint={s.tint} text={s.text} itemCount={rows.length} collapsed={closed} onToggle={() => toggle(g.type)} />
              {closed ? null : rows.length === 0 ? (
                <View style={{ minHeight: 62, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <AppText color={colors.muted} variant="caption">Nothing budgeted.</AppText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Add ${g.type === 'expense' ? 'expense' : g.type === 'saving' ? 'savings' : 'income'} budget entry`}
                    onPress={() => router.push({ pathname: '/add', params: { kind: 'planned', type: g.type } })}
                    style={{ minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, borderRadius: 999, backgroundColor: s.tint }}
                  >
                    <Feather name="plus" size={14} color={s.text} />
                    <AppText variant="caption" color={s.text} style={{ fontSize: 12 }}>Add</AppText>
                  </Pressable>
                </View>
              ) : rows.map((entry) => (
                <SwipableRow
                  key={entry.id}
                  renderRightActions={() => actions(entry)}
                  overshootRight={false}
                  containerStyle={{ overflow: 'hidden' }}
                >
                  <AccumulatedEntryRow entry={entry} onPress={() => router.push({ pathname: '/add', params: { id: entry.id } })} />
                </SwipableRow>
              ))}
            </Card>
          );
        })}

        {/* EMI / loans scheduled for the selected month */}
        <Card style={{ padding: 0, overflow: 'hidden' }}>
        <EntrySectionHeader title="EMI / Loans" icon="credit-card" totalPaise={emiTotal} tint={colors.expenseTint} text={colors.expenseText} itemCount={emiRows.length} itemLabel="EMIs" collapsed={!!collapsed.emi} onToggle={() => toggle('emi')} />
        {collapsed.emi ? null : emiRows.length === 0 ? (
          <View style={{ padding: 16, gap: 8 }}>
            <AppText color={colors.muted} variant="caption">{loans.length === 0 ? 'No loans yet. Add one to see its EMI here.' : 'No EMI scheduled for this month.'}</AppText>
            {loans.length === 0 ? (
              <Pressable accessibilityRole="link" accessibilityLabel="Open loans" onPress={() => router.push('/loans')} style={{ alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' }}>
                <AppText variant="subheading" color={colors.primary}>Open loans →</AppText>
              </Pressable>
            ) : null}
          </View>
        ) : emiRows.map(({ loan, row }) => {
          const statusText =
            row.status === 'paid' ? 'Paid'
            : row.status === 'planned' ? 'Planned'
            : row.status === 'partial' ? `Partial · ${formatINR(row.emi - row.paidAmount)} left`
            : row.status === 'overdue' ? 'Overdue'
            : row.status === 'due' ? 'EMI due'
            : 'Upcoming';
          const statusColor =
            row.status === 'paid' || row.status === 'planned' ? colors.income
            : row.status === 'overdue' ? colors.danger
            : row.status === 'partial' || row.status === 'due' ? colors.expense
            : colors.muted;
          return (
            <Pressable
              key={loan.id}
              accessibilityRole="button"
              accessibilityLabel={`Loan ${loan.name}, EMI ${formatINR(row.emi)}, ${statusText}`}
              onPress={() => router.push({ pathname: '/loan/[id]', params: { id: loan.id } })}
              style={{ minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: colors.border }}
            >
              <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: 'rgba(184,70,10,0.14)', alignItems: 'center', justifyContent: 'center' }}>
                <Feather name="credit-card" size={17} color={colors.expense} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <AppText variant="body" style={{ fontSize: 14 }} numberOfLines={1}>{loan.name}</AppText>
                <AppText variant="caption" color={statusColor} style={{ fontSize: 12 }}>{statusText} · {loan.annualRatePct}% p.a.</AppText>
              </View>
              <Money paise={row.emi} variant="subheading" style={{ fontSize: 14 }} />
            </Pressable>
          );
        })}
        </Card>

        {/* Savings plans scheduled for the selected month */}
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <EntrySectionHeader
            title="Savings plans"
            icon="target"
            totalPaise={savingsTotal}
            tint={colors.savingsTint}
            text={colors.savingsText}
            itemCount={savingsRows.length}
            itemLabel="plans"
            collapsed={!!collapsed.savings}
            onToggle={() => toggle('savings')}
          />
          {collapsed.savings ? null : savingsRows.length === 0 ? (
            <View style={{ padding: 16, gap: 8 }}>
              <AppText color={colors.muted} variant="caption">
                {savingsPlans.length === 0 ? 'No savings plans yet. Add one to see its installments here.' : 'No savings installment scheduled for this month.'}
              </AppText>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Open savings plans"
                onPress={() => router.push('/savings')}
                style={{ alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' }}
              >
                <AppText variant="subheading" color={colors.primary}>Open savings plans →</AppText>
              </Pressable>
            </View>
          ) : savingsRows.map(({ plan, row }) => (
            <SavingsPlanRow
              key={plan.id}
              plan={plan}
              row={row}
              onPress={() => router.push({ pathname: '/savings/[id]', params: { id: plan.id } })}
              onPay={() => router.push({ pathname: '/savings-payment', params: { planId: plan.id, month } })}
            />
          ))}
        </Card>
      </> : (
        <View style={{ marginTop: -4 }}>
          {filteredPlanned.length === 0 ? (
            <EmptyState
              title={planned.length === 0 ? 'Nothing budgeted yet' : 'No matching entries'}
              description={planned.length === 0 ? 'Add your first budget entry to start budgeting this month.' : 'Try changing your search or filter, or add a budget entry.'}
              actionLabel="Add budget entry"
              onAction={() => router.push({ pathname: '/add', params: { kind: 'planned' } })}
            />
          ) : (
            <View style={{ gap: 6 }}>
              {filteredPlanned.map((entry) => (
                <SwipableRow
                  key={entry.id}
                  renderRightActions={() => actions(entry)}
                  overshootRight={false}
                  containerStyle={{ borderRadius: 16, overflow: 'hidden' }}
                >
                  <EntryCardRow entry={entry} onPress={() => router.push({ pathname: '/add', params: { id: entry.id } })} />
                </SwipableRow>
              ))}
            </View>
          )}
          {planned.length === 0 ? (
            <View style={{ gap: 6, marginTop: 16 }}>
              <Button
                label="Auto-build suggested budget"
                variant="outline"
                onPress={buildSuggestedPlan}
                disabled={previousIncomePaise <= 0}
              />
              <AppText variant="caption" color={colors.muted} style={{ textAlign: 'center' }}>
                {previousIncomePaise > 0
                  ? `Uses ${fullMonth(previousMonth)} planned income and housing setup with the onboarding percentages.`
                  : `Add planned income for ${fullMonth(previousMonth)} to enable auto-build.`}
              </AppText>
              <Pressable
                accessibilityRole="button"
                onPress={() => copyPlanFromPrevious(month)}
                style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}
              >
                <AppText variant="caption" color={colors.primary}>
                  Copy budget from {fullMonth(previousMonth)}
                </AppText>
              </Pressable>
            </View>
          ) : null}
          </View>
      )}

      </Screen>
    </>
  );
}
