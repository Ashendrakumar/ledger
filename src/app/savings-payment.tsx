import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { SavingsContributionSheet, type SavingsPaymentValue } from '@/components/SavingsContributionSheet';
import { useSavings } from '@/store/savings';
import { saveSavingsPayment, deleteSavingsPayment } from '@/lib/savingsLedger';
import { formatINR } from '@/lib/money';
import { labelMonth, monthKey } from '@/lib/dates';
import type { SavingsContribution } from '@/types';

export default function SavingsPaymentRoute() {
  const params = useLocalSearchParams<{ planId: string; month?: string; contributionId?: string; lumpSum?: string }>();
  const plans = useSavings((s) => s.plans);
  const contributions = useSavings((s) => s.contributions);
  const plan = plans.find((item) => item.id === params.planId);
  const month = params.month || monthKey(new Date());
  const lumpSum = params.lumpSum === '1';

  const existing: SavingsContribution | undefined = params.contributionId
    ? contributions.find((item) => item.id === params.contributionId)
    : lumpSum
      ? undefined
      : contributions.find(
          (item) => item.planId === plan?.id && item.month === month && item.kind === 'actual' && !item.lumpSum,
        );

  if (!plan) {
    return (
      <Sheet onDismiss={() => router.back()}>
        <AppText color={colors.muted}>Savings plan not found.</AppText>
        <Button label="Close" onPress={() => router.back()} />
      </Sheet>
    );
  }

  const monthContributions = contributions.filter(
    (item) => item.planId === plan.id && item.month === month && item.id !== existing?.id,
  );
  const paidSoFar = monthContributions
    .filter((item) => item.kind === 'actual' && !item.lumpSum)
    .reduce((total, item) => total + item.amountPaise, 0);
  const plannedSoFar = monthContributions
    .filter((item) => item.kind === 'planned')
    .reduce((total, item) => total + item.amountPaise, 0);
  const remainingPaise = Math.max(0, plan.contributionPaise - paidSoFar - plannedSoFar);

  const onSave = (value: SavingsPaymentValue) => {
    saveSavingsPayment({
      plan,
      month,
      amountPaise: value.amountPaise,
      date: value.date,
      note: value.note,
      addToLedger: value.addToLedger,
      lumpSum: lumpSum || existing?.lumpSum,
      contributionId: existing?.id,
    });
  };

  const onDelete = (contribution: SavingsContribution) => {
    Alert.alert(
      'Delete this contribution?',
      `${formatINR(contribution.amountPaise)} recorded for ${labelMonth(contribution.month)} will be removed${plan.trackLedger !== false ? ', along with its linked saving entry' : ''}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteSavingsPayment(contribution);
            router.back();
          },
        },
      ],
    );
  };

  return (
    <SavingsContributionSheet
      key={`${plan.id}:${existing?.id ?? month}:${lumpSum ? 'deposit' : 'installment'}`}
      plan={plan}
      month={month}
      existing={existing}
      remainingPaise={remainingPaise}
      lumpSum={lumpSum || existing?.lumpSum}
      onSave={onSave}
      onDelete={onDelete}
      onClose={() => router.back()}
    />
  );
}
