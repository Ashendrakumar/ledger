import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { colors, font } from '@/theme';
import { AppText } from './ui/AppText';
import { DateField } from './ui/DateField';
import { Button } from './ui/Button';
import { Sheet } from './ui/Sheet';
import { Toggle } from './ui/Toggle';
import { labelMonth, monthKey, todayISO } from '@/lib/dates';
import { dueDayOf } from '@/lib/savings';
import type { SavingsContribution, SavingsPlan } from '@/types';
import { useToast } from './ui/Toast';

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export interface SavingsPaymentValue {
  amountPaise: number;
  date: string;
  note?: string;
  addToLedger: boolean;
}

/** Bottom sheet for recording or editing a savings contribution. */
export function SavingsContributionSheet({
  plan,
  month,
  existing,
  remainingPaise,
  lumpSum = false,
  onSave,
  onDelete,
  onClose,
}: {
  plan: SavingsPlan;
  month: string | null;
  existing?: SavingsContribution;
  remainingPaise: number;
  lumpSum?: boolean;
  onSave: (value: SavingsPaymentValue) => void;
  onDelete?: (contribution: SavingsContribution) => void;
  onClose: () => void;
}) {
  const { showError } = useToast();
  const installmentMonth = month ?? monthKey(new Date());
  const defaultAmount = existing?.amountPaise ?? (lumpSum ? 0 : remainingPaise > 0 ? remainingPaise : plan.contributionPaise);
  const [amount, setAmount] = useState(() => String(defaultAmount / 100));
  const [date, setDate] = useState(() => {
    if (existing?.date) return existing.date;
    const today = todayISO();
    if (today.startsWith(`${installmentMonth}-`)) return today;
    return `${installmentMonth}-${String(Math.min(28, dueDayOf(plan))).padStart(2, '0')}`;
  });
  const [note, setNote] = useState(() => existing?.note ?? '');
  const [addToLedger, setAddToLedger] = useState(plan.trackLedger !== false);
  const dateInMonth = date.slice(0, 7) === installmentMonth;

  const save = () => {
    const rupees = parseFloat(amount);
    if (!(rupees > 0)) {
      showError('Enter an amount greater than zero.');
      return;
    }
    if (!DATE_RE.test(date)) {
      showError('Enter a valid date in YYYY-MM-DD format.');
      return;
    }
    if (!dateInMonth) {
      showError(`Choose a date in ${labelMonth(installmentMonth)}.`);
      return;
    }
    onSave({
      amountPaise: Math.round(rupees * 100),
      date,
      ...(note.trim() ? { note: note.trim() } : {}),
      addToLedger,
    });
    onClose();
  };

  return (
    <Sheet
      style={{ gap: 12 }}
      onDismiss={onClose}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {existing ? (
            <View style={{ flex: 1 }}>
              <Button label="Delete" height={52} variant="danger" onPress={() => onDelete?.(existing)} />
            </View>
          ) : null}
          <View style={{ flex: 1.4 }}>
            <Button
              label={existing ? 'Save changes' : lumpSum ? 'Add deposit' : 'Record contribution'}
              height={52}
              disabled={!parseFloat(amount) || !dateInMonth}
              onPress={save}
            />
          </View>
        </View>
      }
    >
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
            <AppText variant="heading" style={{ fontSize: 22 }}>
              {existing ? 'Edit contribution' : lumpSum ? 'Add deposit' : 'Record contribution'}
            </AppText>
            <AppText variant="caption" color={colors.muted}>
              {lumpSum ? `Extra deposit · ${labelMonth(installmentMonth)}` : `${labelMonth(installmentMonth)} · ${plan.name}`}
            </AppText>
          </View>
          <View style={{ gap: 2 }}>
            <AppText variant="label" color={colors.muted} style={{ fontSize: 11 }}>
              AMOUNT
            </AppText>
            <TextInput
              accessibilityLabel="Contribution amount in rupees"
              value={amount}
              onChangeText={(t) => setAmount(t.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'))}
              placeholder="0"
              placeholderTextColor={colors.switchOff}
              keyboardType="decimal-pad"
              style={{
                height: 48,
                borderRadius: 14,
                backgroundColor: colors.canvas,
                borderWidth: 1,
                borderColor: colors.borderStrong,
                paddingHorizontal: 14,
                fontFamily: font.semibold,
                fontSize: 15,
                color: colors.text,
              }}
            />
          </View>
          <View style={{ gap: 2 }}>
            <AppText variant="label" color={colors.muted} style={{ fontSize: 11 }}>
              DATE
            </AppText>
            <DateField value={date} onChange={setDate} accessibilityLabel="Choose contribution date" invalid={!DATE_RE.test(date) || !dateInMonth} />
            {!dateInMonth ? (
              <AppText variant="caption" color={colors.danger} style={{ fontSize: 12 }}>
                The date must fall in {labelMonth(installmentMonth)}.
              </AppText>
            ) : null}
          </View>
          <View style={{ gap: 2 }}>
            <AppText variant="label" color={colors.muted} style={{ fontSize: 11 }}>
              NOTE (OPTIONAL)
            </AppText>
            <TextInput
              accessibilityLabel="Contribution note"
              value={note}
              onChangeText={setNote}
              placeholder="e.g. Auto-debit"
              placeholderTextColor={colors.switchOff}
              maxLength={120}
              style={{
                height: 48,
                borderRadius: 14,
                backgroundColor: colors.canvas,
                borderWidth: 1,
                borderColor: colors.borderStrong,
                paddingHorizontal: 14,
                fontFamily: font.semibold,
                fontSize: 15,
                color: colors.text,
              }}
            />
          </View>
          {plan.trackLedger !== false ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 48 }}>
              <View style={{ flex: 1, gap: 1 }}>
                <AppText variant="body" style={{ fontSize: 14 }}>
                  Add to ledger
                </AppText>
                <AppText variant="caption" color={colors.muted} style={{ fontSize: 11 }}>
                  Creates one saving entry so your cash flow stays accurate.
                </AppText>
              </View>
              <Toggle label="Add contribution to ledger" value={addToLedger} onValueChange={setAddToLedger} />
            </View>
          ) : (
            <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>
              Ledger tracking is off for this plan, so no saving entry will be created.
            </AppText>
          )}
          <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>
            {lumpSum
              ? 'Extra deposits are added on top of the scheduled installments.'
              : `Counts toward the ${labelMonth(installmentMonth)} installment${existing ? ' · replaces the contribution already recorded' : ''}.`}
          </AppText>
        </ScrollView>
      </KeyboardAvoidingView>
    </Sheet>
  );
}
