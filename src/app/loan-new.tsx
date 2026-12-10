import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import { colors, font } from '@/theme';
import { Sheet } from '@/components/ui/Sheet';
import { SheetActions } from '@/components/ui/SheetActions';
import { AppText } from '@/components/ui/AppText';
import { Chip } from '@/components/ui/Chip';
import { Card } from '@/components/ui/Card';
import { MonthMenu } from '@/components/MonthMenu';
import { Money } from '@/components/ui/Money';
import { useLoans } from '@/store/loans';
import { useEntries } from '@/store/entries';
import { shiftMonth, monthKey, labelMonth, fullMonth } from '@/lib/dates';
import { formatINR, toPaise } from '@/lib/money';
import { buildSchedule, computeLoanTotals } from '@/lib/emi';

const field = { height: 52, borderRadius: 16, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 14, fontFamily: font.semibold, fontSize: 15, color: colors.text } as const;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const TENURES = [12, 24, 36, 48, 60, 84, 120, 180, 360];

export default function NewLoan() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { loans, add, updateLoan, remove, payments } = useLoans();
  const editing = useMemo(() => (id ? loans.find((l) => l.id === id) : undefined), [loans, id]);

  const [name, setName] = useState(editing?.name ?? '');
  const [principal, setPrincipal] = useState(editing ? String(editing.principalPaise / 100) : '');
  const [rate, setRate] = useState(editing ? String(editing.annualRatePct) : '');
  const [tenure, setTenure] = useState(editing ? String(editing.tenureMonths) : '36');
  const [startMonth, setStartMonth] = useState(editing?.startMonth ?? shiftMonth(monthKey(new Date()), 1));
  const [startMonthMenu, setStartMonthMenu] = useState(false);
  const [dueDay, setDueDay] = useState(editing ? String(editing.dueDay ?? 5) : '5');
  const principalValue = parseFloat(principal);
  const rateValue = parseFloat(rate) || 0;
  const tenureValue = parseInt(tenure, 10) || 0;
  const dueDayValue = parseInt(dueDay, 10);
  const dueDayOk = Number.isInteger(dueDayValue) && dueDayValue >= 1 && dueDayValue <= 31;
  const monthOk = MONTH_RE.test(startMonth);
  const nowMonth = monthKey(new Date());
  const minStartMonth = editing && editing.startMonth < shiftMonth(nowMonth, -480) ? editing.startMonth : shiftMonth(nowMonth, -480);
  const maxStartMonth = editing && editing.startMonth > shiftMonth(nowMonth, 120) ? editing.startMonth : shiftMonth(nowMonth, 120);

  const totals = useMemo(
    () => computeLoanTotals(toPaise(principalValue || 0), rateValue, tenureValue),
    [principalValue, rateValue, tenureValue],
  );

  const previewRows = useMemo(() => {
    const p = toPaise(principalValue || 0);
    if (!(p > 0) || !(tenureValue >= 1) || !(rateValue >= 0) || rateValue > 100 || !monthOk) return [];
    return buildSchedule({ id: 'preview', principalPaise: p, annualRatePct: rateValue, tenureMonths: tenureValue, startMonth }, []).slice(0, 3);
  }, [principalValue, rateValue, tenureValue, startMonth, monthOk]);

  const ok = name.trim().length > 0 && principalValue > 0 && rateValue >= 0 && tenureValue >= 1 && monthOk && dueDayOk;

  const save = () => {
    if (!ok) return;
    const data = { name: name.trim(), principalPaise: toPaise(principalValue), annualRatePct: rateValue, tenureMonths: tenureValue, startMonth, dueDay: dueDayValue };
    if (editing) {
      updateLoan(editing.id, data);
      router.back();
    } else {
      const loan = add(data);
      // Land on the fresh loan's detail so the new EMI / outstanding / schedule are visible.
      router.replace({ pathname: '/loan/[id]', params: { id: loan.id } });
    }
  };

  const del = () => {
    if (!editing) return;
    const n = payments.filter((p) => p.loanId === editing.id).length;
    Alert.alert('Delete this loan?', `${editing.name} and its ${n} recorded payment${n === 1 ? '' : 's'} will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        const paymentIds = payments.filter((p) => p.loanId === editing.id).map((p) => p.id);
        useEntries.getState().removeLoanPaymentEntries(paymentIds);
        remove(editing.id);
        router.back();
      } },
    ]);
  };

  return (
    <>
    <Sheet style={{ flex: 1 }} footer={<SheetActions primaryLabel={editing ? 'Save changes' : 'Add loan'} onPrimary={save} disabled={!ok} />}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 14, paddingBottom: 24 }}
          style={{ flex: 1, flexShrink: 1 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Feather name="credit-card" size={20} color={colors.expense} />
            <AppText variant="heading" style={{ fontSize: 22 }}>{editing ? 'Edit loan' : 'Add loan'}</AppText>
          </View>

          <View style={{ gap: 8 }}>
            <AppText variant="label" color={colors.muted}>QUICK PICK</AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
              {['Home loan', 'Car loan', 'Personal loan', 'Education loan', 'Other'].map((c) => (
                <Chip key={c} label={c} selected={name === c} icon={<Feather name="credit-card" size={14} color={name === c ? colors.white : colors.muted} />} onPress={() => setName(c)} />
              ))}
            </ScrollView>
          </View>

          <View style={{ gap: 6 }}>
            <AppText variant="label" color={colors.muted}>LOAN NAME</AppText>
            <TextInput accessibilityLabel="Loan name" value={name} onChangeText={setName} placeholder="e.g. Home loan" placeholderTextColor={colors.muted} style={field} />
          </View>

          <View style={{ gap: 6 }}>
            <AppText variant="label" color={colors.muted}>LOAN AMOUNT</AppText>
            <TextInput accessibilityLabel="Loan amount in rupees" value={principal} onChangeText={(t) => setPrincipal(t.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1'))} placeholder="0" placeholderTextColor={colors.muted} keyboardType="decimal-pad" style={field} />
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <AppText variant="label" color={colors.muted}>INTEREST RATE</AppText>
              <TextInput accessibilityLabel="Interest rate in percent per year" value={rate} onChangeText={(t) => setRate(t.replace(/[^0-9.]/g, ''))} placeholder="0" placeholderTextColor={colors.muted} keyboardType="decimal-pad" style={field} />
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <AppText variant="label" color={colors.muted}>TENURE (MONTHS)</AppText>
              <TextInput accessibilityLabel="Tenure in months" value={tenure} onChangeText={(t) => setTenure(t.replace(/[^0-9]/g, '').slice(0, 3))} placeholder="Months" placeholderTextColor={colors.muted} keyboardType="number-pad" style={field} />
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
            {TENURES.map((t) => (
              <Chip key={t} label={`${t} mo`} selected={tenure === String(t)} onPress={() => setTenure(String(t))} />
            ))}
          </ScrollView>

          <View style={{ gap: 8 }}>
            <AppText variant="label" color={colors.muted}>EMI DUE DAY</AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, alignItems: 'center', paddingRight: 4 }}>
              {[1, 5, 10, 15, 28].map((d) => (
                <Chip key={d} label={String(d)} selected={dueDay === String(d)} onPress={() => setDueDay(String(d))} />
              ))}
              <TextInput accessibilityLabel="EMI due day, 1 to 31" value={dueDay} onChangeText={(t) => setDueDay(t.replace(/[^0-9]/g, '').slice(0, 2))} placeholder="Day" placeholderTextColor={colors.muted} keyboardType="number-pad" style={[field, { width: 72, textAlign: 'center' }, !dueDayOk && { borderColor: colors.danger }]} />
            </ScrollView>
            <AppText variant="caption" color={dueDayOk ? colors.muted : colors.danger} style={{ fontSize: 12 }}>{dueDayOk ? 'Day of the month the EMI falls due (1–31).' : 'Enter a day between 1 and 31.'}</AppText>
          </View>

          <View style={{ gap: 6 }}>
            <AppText variant="label" color={colors.muted}>START MONTH</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Start month, currently ${monthOk ? fullMonth(startMonth) : startMonth}`}
              onPress={() => setStartMonthMenu(true)}
              style={[{ height: 52, borderRadius: 16, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, !monthOk && { borderColor: colors.danger }]}
            >
              <AppText variant="body" color={monthOk ? colors.text : colors.danger}>{monthOk ? fullMonth(startMonth) : startMonth}</AppText>
              <Feather name="calendar" size={18} color={colors.muted} />
            </Pressable>
            <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>Select the month the loan starts.</AppText>
          </View>

          {/* Live estimate */}
          <Card style={{ backgroundColor: colors.ink, borderColor: 'transparent', gap: 8 }}>
            <AppText variant="caption" color={colors.onInkMuted}>ESTIMATED EMI</AppText>
            <Money paise={totals.emi} variant="display" color={colors.white} style={{ fontSize: 34 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 8 }}>
              <AppText variant="caption" color={colors.onInkMuted}>Total interest</AppText>
              <Money paise={totals.totalInterest} variant="subheading" color={colors.mint} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 8 }}>
              <AppText variant="caption" color={colors.onInkMuted}>Total payable</AppText>
              <Money paise={totals.totalPayable} variant="subheading" color={colors.mint} />
            </View>
            {previewRows.length ? (
              <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 8, gap: 6 }}>
                <AppText variant="caption" color={colors.onInkMuted}>FIRST 3 INSTALLMENTS</AppText>
                {previewRows.map((r) => (
                  <View key={r.month} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <AppText variant="caption" color={colors.white} style={{ width: 72 }} numberOfLines={1}>{labelMonth(r.month)}</AppText>
                    <AppText variant="caption" color={colors.onInkMuted} style={{ flex: 1 }} numberOfLines={1}>Int {formatINR(r.interest)} · Prin {formatINR(r.principal)}</AppText>
                    <Money paise={r.emi} variant="caption" color={colors.mint} />
                  </View>
                ))}
              </View>
            ) : null}
          </Card>


          {editing ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Delete loan" onPress={del} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
              <AppText variant="subheading" color={colors.danger}>Delete loan</AppText>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Sheet>
    <MonthMenu
      visible={startMonthMenu}
      month={startMonth}
      onChange={setStartMonth}
      onClose={() => setStartMonthMenu(false)}
      minMonth={minStartMonth}
      maxMonth={maxStartMonth}
    />
    </>
  );
}
