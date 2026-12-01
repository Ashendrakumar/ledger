import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { LoanPaymentSheet } from '@/components/LoanPaymentSheet';
import { useLoans } from '@/store/loans';
import { formatINR, toPaise } from '@/lib/money';
import { labelMonth } from '@/lib/dates';
import type { LoanPayment } from '@/types';

export default function LoanPaymentRoute() {
  const { loanId, month } = useLocalSearchParams<{ loanId: string; month: string }>();
  const { loans, payments, markPayment, removePayment } = useLoans();
  const loan = loans.find((item) => item.id === loanId);
  const existing = loan && month
    ? payments.find((payment) => payment.loanId === loan.id && payment.month === month)
    : undefined;

  const onSave = (amount: string, date: string) => {
    const value = parseFloat(amount);
    if (!loan || !month || !(value > 0)) return;
    markPayment({ loanId: loan.id, month, amountPaise: toPaise(value), kind: 'actual', date });
  };

  const onDelete = (payment: LoanPayment) => {
    Alert.alert('Delete this payment?', `${formatINR(payment.amountPaise)} recorded for ${labelMonth(payment.month)} will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { removePayment(payment.id); router.back(); } },
    ]);
  };

  if (!loan || !month) {
    return (
      <Sheet onDismiss={() => router.back()}>
        <AppText color={colors.muted}>Loan or installment not found.</AppText>
        <Button label="Close" onPress={() => router.back()} />
      </Sheet>
    );
  }

  return (
    <LoanPaymentSheet
      key={`${loan.id}:${month}`}
      loan={loan}
      month={month}
      existing={existing}
      onSave={onSave}
      onDelete={onDelete}
      onClose={() => router.back()}
    />
  );
}
