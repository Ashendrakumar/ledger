import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { colors } from '@/theme';
import { AppText } from './ui/AppText';
import { DateField } from './ui/DateField';
import { FormField, FormFieldGroup, decimalOnly } from './ui/FormField';
import { Button } from './ui/Button';
import { Sheet } from './ui/Sheet';
import { labelMonth, todayISO } from '@/lib/dates';
import type { Loan, LoanPayment } from '@/types';
import { useToast } from './ui/Toast';

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Bottom sheet for recording or editing a payment against a loan installment. */
export function LoanPaymentSheet({
  loan,
  month,
  existing,
  onSave,
  onDelete,
  onClose,
}: {
  loan: Loan;
  month: string | null;
  existing?: LoanPayment;
  onSave: (amount: string, date: string) => void;
  onDelete?: (payment: LoanPayment) => void;
  onClose: () => void;
}) {
  const { showError } = useToast();
  // Initialize from the existing payment (or the EMI default) - the parent keys the
  // sheet by the open month so this mounts when the sheet opens.
  const [amount, setAmount] = useState(() => (existing ? String(existing.amountPaise / 100) : String(loan.emiPaise / 100)));
  const [date, setDate] = useState(() => existing?.date ?? todayISO());

  if (!month) return null;

  const save = () => {
    const v = parseFloat(amount);
    if (!(v > 0)) {
      showError('Enter an amount greater than zero.');
      return;
    }
    if (!DATE_RE.test(date)) {
      showError('Enter a valid date in YYYY-MM-DD format.');
      return;
    }
    onSave(amount, date);
    onClose();
  };

  return (
    <Sheet style={{ gap: 12 }} onDismiss={onClose} footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {existing ? (
            <View style={{ flex: 1 }}>
              <Button label="Delete" height={52} variant="danger" onPress={() => onDelete?.(existing)} />
            </View>
          ) : null}
          <View style={{ flex: 1.4 }}>
            <Button label={existing ? 'Save changes' : 'Record payment'} height={52} disabled={!parseFloat(amount)} onPress={save} />
          </View>
        </View>
      }>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flexShrink: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingBottom: 8 }}
          style={{ flexShrink: 1 }}
        >
          <View style={{ gap: 2 }}>
            <AppText variant="heading" style={{ fontSize: 22 }}>{existing ? 'Edit payment' : 'Record payment'}</AppText>
            <AppText variant="caption" color={colors.muted}>{labelMonth(month)} · {loan.name}</AppText>
          </View>
          <FormField
            label="AMOUNT"
            accessibilityLabel="Payment amount in rupees"
            value={amount}
            onChangeText={setAmount}
            sanitize={decimalOnly}
            placeholder="0"
            keyboardType="decimal-pad"
          />
          <FormFieldGroup label="DATE">
            <DateField value={date} onChange={setDate} accessibilityLabel="Choose payment date" invalid={!DATE_RE.test(date)} />
          </FormFieldGroup>
          <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>Counts toward the {labelMonth(month)} installment{existing ? ' · replaces the payment already recorded' : ''}</AppText>
        </ScrollView>
      </KeyboardAvoidingView>
    </Sheet>
  );
}
