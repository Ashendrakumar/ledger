import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SwipableRow } from '@/components/SwipableRow';
import { colors } from '@/theme';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { EmptyState } from '@/components/EmptyState';
import { SwipeActions } from '@/components/ui/SwipeActions';
import { SavingsSummaryCard } from '@/components/SavingsSummaryCard';
import { SavingsPlanCard } from '@/components/SavingsPlanCard';
import { useSavings } from '@/store/savings';
import { aggregateSavings, getSavingsOverview } from '@/lib/savings';
import { deleteSavingsPlan } from '@/lib/savingsLedger';
import { labelMonth } from '@/lib/dates';
import type { SavingsPlan } from '@/types';

export default function Savings() {
  const plans = useSavings((s) => s.plans);
  const contributions = useSavings((s) => s.contributions);
  const [showCompleted, setShowCompleted] = useState(false);

  const rows = useMemo(
    () => plans.map((plan) => ({ plan, overview: getSavingsOverview(plan, contributions) })),
    [plans, contributions],
  );
  const agg = useMemo(() => aggregateSavings(plans, contributions), [plans, contributions]);

  const activeRows = rows.filter((row) => row.overview.displayStatus === 'active' || row.overview.displayStatus === 'paused');
  const completedRows = rows.filter((row) => row.overview.displayStatus === 'completed' || row.overview.displayStatus === 'matured');
  const nextDuePlan = agg.nextDue ? plans.find((plan) => plan.id === agg.nextDue!.planId) : undefined;

  const confirmDelete = (plan: SavingsPlan) => {
    const count = contributions.filter((item) => item.planId === plan.id).length;
    Alert.alert(
      'Delete this savings plan?',
      `${plan.name} and ${count === 0 ? 'its schedule' : `${count} recorded contribution${count === 1 ? '' : 's'}`} will be removed. Linked saving entries are deleted too. This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteSavingsPlan(plan.id) },
      ],
    );
  };

  const renderPlan = ({ plan, overview }: (typeof rows)[number]) => (
    <SwipableRow
      key={plan.id}
      renderRightActions={() => (
        <SwipeActions
          editLabel={`Edit savings plan ${plan.name}`}
          deleteLabel={`Delete savings plan ${plan.name}`}
          onEdit={() => router.push({ pathname: '/savings-new', params: { id: plan.id } })}
          onDelete={() => confirmDelete(plan)}
        />
      )}
      containerStyle={{ borderRadius: 22, overflow: 'hidden', marginBottom: 6 }}
    >
      <SavingsPlanCard
        plan={plan}
        overview={overview}
        onPress={() => router.push({ pathname: '/savings/[id]', params: { id: plan.id } })}
        onLongPress={() =>
          Alert.alert(plan.name, 'Choose an action', [
            { text: 'Edit', onPress: () => router.push({ pathname: '/savings-new', params: { id: plan.id } }) },
            { text: 'Delete', style: 'destructive', onPress: () => confirmDelete(plan) },
            { text: 'Cancel', style: 'cancel' },
          ])
        }
      />
    </SwipableRow>
  );

  return (
    <Screen
      tabBar={false}
      refreshable
      header={
        <ScreenHeader
          title="Savings plans"
          back
          showProfile={false}
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add savings plan"
              onPress={() => router.push('/savings-new')}
              style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}
            >
              <Feather name="plus" size={19} color={colors.white} />
            </Pressable>
          }
        />
      }
    >
      {rows.length === 0 ? (
        <EmptyState
          title="Start your first savings plan"
          description="Track SIPs, RDs, FDs, PPF, NPS and goals together — with installments, maturity and progress in one place."
          actionLabel="Add savings plan"
          onAction={() => router.push('/savings-new')}
          variant="goal"
          hint="Marked installments can be posted to your ledger automatically."
        />
      ) : (
        <>
          <SavingsSummaryCard
            investedPaise={agg.invested}
            targetPaise={agg.target}
            monthlyCommitmentPaise={agg.monthlyCommitment}
            activeCount={agg.activeCount}
            maturedCount={agg.maturedCount}
            overdueCount={agg.overdue}
            nextDueLabel={agg.nextDue ? labelMonth(agg.nextDue.month) : undefined}
            nextDuePaise={agg.nextDue?.amountPaise}
          />

          {activeRows.map(renderPlan)}

          {completedRows.length > 0 ? (
            <View style={{ gap: 10 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showCompleted ? 'Hide completed savings plans' : 'Show completed savings plans'}
                onPress={() => setShowCompleted((value) => !value)}
                style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}
              >
                <AppText variant="subheading">Completed plans ({completedRows.length})</AppText>
                <Feather name={showCompleted ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
              </Pressable>
              {showCompleted ? completedRows.map(renderPlan) : null}
            </View>
          ) : null}

          {nextDuePlan ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Open ${nextDuePlan.name}`}
              onPress={() => router.push({ pathname: '/savings/[id]', params: { id: nextDuePlan.id } })}
              style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
            >
              <AppText variant="caption" color={colors.primary}>
                Next up: {nextDuePlan.name}
              </AppText>
            </Pressable>
          ) : null}
        </>
      )}
    </Screen>
  );
}
