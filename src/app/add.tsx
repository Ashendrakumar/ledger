import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, font, hit } from '@/theme';
import { Sheet } from '@/components/ui/Sheet';
import { SheetActions } from '@/components/ui/SheetActions';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { DateField } from '@/components/ui/DateField';
import { Segmented } from '@/components/ui/Segmented';
import { typeStyle } from '@/components/EntryRow';
import { useEntries } from '@/store/entries';
import { useUi } from '@/store/ui';
import { DEFAULT_CATEGORIES } from '@/lib/categories';
import { dateForMonth, monthKey } from '@/lib/dates';
import { toPaise } from '@/lib/money';
import { useSmsCapture } from '@/store/smsCapture';
import type { Entry, EntryType, Kind, SmsCapture } from '@/types';
import { useLoans } from '@/store/loans';

const TYPES: { value: EntryType; label: string }[] = [
  { value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }, { value: 'saving', label: 'Savings' },
];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const field = { height: 52, borderRadius: 16, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 14, fontFamily: font.semibold, fontSize: 15, color: colors.text } as const;

export default function AddEntry() {
  const {
    id,
    kind: initialKind,
    type: initialType,
    smsSuggestionId,
    smsMessageIdHash,
    smsMerchant,
    smsAccountTail,
    smsReference,
    smsDate,
    smsAmountPaise,
    smsCategory,
    smsType,
    smsLoanId,
  } = useLocalSearchParams<{
    id?: string;
    kind?: Kind;
    type?: EntryType;
    smsSuggestionId?: string;
    smsMessageIdHash?: string;
    smsMerchant?: string;
    smsAccountTail?: string;
    smsReference?: string;
    smsDate?: string;
    smsAmountPaise?: string;
    smsCategory?: string;
    smsType?: EntryType;
    smsLoanId?: string;
  }>();
  const { entries, add, update, remove } = useEntries();
  const month = useUi((s) => s.month);
  const editing = useMemo(() => entries.find((e) => e.id === id), [entries, id]);

  const isSmsSuggestion = !!smsSuggestionId;
  const [kind, setKind] = useState<Kind>(editing?.kind ?? (!isSmsSuggestion && initialKind === 'planned' ? 'planned' : 'actual'));
  const [type, setType] = useState<EntryType>(editing?.type ?? (smsType === 'income' ? 'income' : initialType === 'income' || initialType === 'saving' ? initialType : 'expense'));
  const [amount, setAmount] = useState(editing ? String(editing.amountPaise / 100) : smsAmountPaise ? String(Number(smsAmountPaise) / 100) : '');
  const [category, setCategory] = useState(editing?.category ?? smsCategory ?? '');
  const [newCat, setNewCat] = useState('');
  const [date, setDate] = useState(editing?.date ?? smsDate ?? dateForMonth(month));
  const [note, setNote] = useState(editing?.note ?? '');
  const [merchant, setMerchant] = useState(smsMerchant ?? '');

  const cats = useMemo(() => {
    const used = entries.filter((e) => e.type === type).map((e) => e.category);
    return [...new Set([...DEFAULT_CATEGORIES[type], ...used, ...(category ? [category] : [])])];
  }, [entries, type, category]);

  const value = parseFloat(amount);
  const dateOk = kind === 'planned' || DATE_RE.test(date);
  const smsMetadataValid = !isSmsSuggestion || (!!smsMessageIdHash && /^[a-f\d]{64}$/i.test(smsMessageIdHash) && !!merchant.trim());
  const canSave = value > 0 && !!category && dateOk && smsMetadataValid;
  const tone = typeStyle(type);

  const save = () => {
    if (isSmsSuggestion && useSmsCapture.getState().suggestions.find((item) => item.id === smsSuggestionId)?.status !== 'pending') {
      router.back();
      return;
    }
    const existingCapture = isSmsSuggestion
      ? useEntries.getState().entries.find((entry) => entry.smsCapture?.messageIdHash === smsMessageIdHash)
      : undefined;
    if (existingCapture && smsSuggestionId) {
      useSmsCapture.getState().setSuggestionStatus(smsSuggestionId, 'added', existingCapture.id);
      router.back();
      return;
    }
    const entryMonth = kind === 'actual' ? date.slice(0, 7) : editing?.month ?? month;
    const messageHash = smsMessageIdHash && /^[a-f\d]{64}$/i.test(smsMessageIdHash) ? smsMessageIdHash : undefined;
    const smsCapture: SmsCapture | undefined = isSmsSuggestion && messageHash && merchant.trim()
      ? {
          messageIdHash: messageHash,
          merchant: merchant.trim().slice(0, 120),
          ...(smsAccountTail && /^\d{2,6}$/.test(smsAccountTail) ? { accountTail: smsAccountTail } : {}),
          ...(smsReference?.trim() ? { reference: smsReference.trim().slice(0, 64) } : {}),
        }
      : undefined;
    const data: Omit<Entry, 'id'> = {
      kind,
      type,
      amountPaise: toPaise(value),
      category,
      month: entryMonth || monthKey(new Date()),
      date: kind === 'actual' ? date : undefined,
      note: note.trim() || undefined,
      ...(kind === 'actual' && smsCapture ? { smsCapture } : {}),
    };
    const saveEntry = (entryData: Omit<Entry, 'id'>) => {
      if (editing) update(editing.id, entryData);
      else add(entryData);
      if (isSmsSuggestion) {
        const created = useEntries.getState().entries.find((entry) => entry.smsCapture?.messageIdHash === messageHash);
        useSmsCapture.getState().setSuggestionStatus(smsSuggestionId, 'added', created?.id);
      }
      router.back();
    };

    if (isSmsSuggestion && smsLoanId && kind === 'actual' && type === 'expense') {
      const loansState = useLoans.getState();
      const loan = loansState.loans.find((item) => item.id === smsLoanId);
      if (loan) {
        const paymentMonth = date.slice(0, 7);
        const existingPayment = loansState.payments.find((payment) =>
          payment.loanId === loan.id && payment.month === paymentMonth && payment.kind !== 'prepayment',
        );
        const saveAsEmi = () => {
          const payment = loansState.markPayment({
            loanId: loan.id,
            month: paymentMonth,
            amountPaise: data.amountPaise,
            kind: 'actual',
            date,
            note: merchant.trim(),
          });
          const linkedData = { ...data, category: 'EMI', loanPaymentId: payment.id };
          const linkedEntry = useEntries.getState().entries.find((entry) => entry.loanPaymentId === payment.id);
          if (linkedEntry) update(linkedEntry.id, linkedData);
          else add(linkedData);
          const created = useEntries.getState().entries.find((entry) => entry.smsCapture?.messageIdHash === messageHash);
          useSmsCapture.getState().setSuggestionStatus(smsSuggestionId, 'added', created?.id);
          router.back();
        };
        if (existingPayment) {
          Alert.alert(
            'EMI payment already exists',
            'This SMS matches a payment already recorded or planned for this loan. Replace it with the SMS amount and details?',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Update EMI', onPress: saveAsEmi },
            ],
          );
          return;
        }
        saveAsEmi();
        return;
    }
    }
    saveEntry(data);
  };

  const del = () =>
    Alert.alert('Delete this entry?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { remove(editing!.id); router.back(); } },
    ]);

  return (
    <Sheet
      footer={<SheetActions primaryLabel={editing ? 'Save changes' : 'Save'} onPrimary={save} disabled={!canSave} />}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flexShrink: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 8 }} style={{ flexShrink: 1 }}>
          <AppText variant="heading" style={{ fontSize: 22 }}>{editing ? 'Edit entry' : 'Add entry'}</AppText>

          {!isSmsSuggestion ? <Segmented options={[{ value: 'actual', label: 'Actual' }, { value: 'planned', label: 'Planned' }]} value={kind} onChange={setKind} /> : null}

          <View style={{ flexDirection: 'row', gap: 8 }}>
            {TYPES.filter((t) => !isSmsSuggestion || t.value !== 'saving').map((t) => (
              <Chip key={t.value} label={t.label} selected={type === t.value} tint={typeStyle(t.value).tint} tintText={typeStyle(t.value).text}
                icon={<Feather name={typeStyle(t.value).icon} size={15} color={type === t.value ? typeStyle(t.value).text : colors.muted} />}
                onPress={() => { setType(t.value); setCategory(''); }} />
            ))}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, justifyContent: 'center', paddingVertical: 6 }}>
            <AppText variant="display" color={tone.fg}>₹</AppText>
            <TextInput
              accessibilityLabel="Amount in rupees"
              value={amount}
              onChangeText={(t) => setAmount(t.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'))}
              placeholder="0"
              placeholderTextColor={colors.switchOff}
              keyboardType="decimal-pad"
              style={{ minWidth: 80, textAlign: 'center', fontFamily: font.extrabold, fontSize: 44, color: tone.fg, letterSpacing: -1 }}
            />
          </View>

          <AppText variant="label" color={colors.muted}>CATEGORY</AppText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 8, paddingRight: 4 }}
          >
            {cats.map((c) => (
              <Chip key={c} label={c} selected={category === c} height={36} onPress={() => setCategory(c)} />
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput
              accessibilityLabel="New category"
              value={newCat}
              onChangeText={setNewCat}
              placeholder="New category"
              placeholderTextColor={colors.muted}
              style={[field, { flex: 1 }]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add category"
              disabled={!newCat.trim()}
              onPress={() => { setCategory(newCat.trim()); setNewCat(''); }}
              style={({ pressed }) => ({
                width: hit,
                height: hit,
                borderRadius: 16,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: !newCat.trim() ? 0.45 : pressed ? 0.82 : 1,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              })}
            >
              <Feather name="plus" size={20} color={colors.white} />
            </Pressable>
          </View>

          {kind === 'actual' ? (
            <DateField value={date} onChange={setDate} accessibilityLabel="Choose entry date" invalid={!dateOk} />
          ) : null}
          {isSmsSuggestion ? (
            <>
              <AppText variant="label" color={colors.muted}>MERCHANT</AppText>
              <TextInput accessibilityLabel="Merchant" value={merchant} onChangeText={setMerchant} placeholder="Merchant" placeholderTextColor={colors.muted} style={field} />
            </>
          ) : null}
          <TextInput accessibilityLabel="Note" value={note} onChangeText={setNote} placeholder="Add a note" placeholderTextColor={colors.muted} style={field} />

          {editing ? <Button label="Delete entry" variant="danger" onPress={del} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Sheet>
  );
}
