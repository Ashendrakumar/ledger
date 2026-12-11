import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, isDark } from '@/theme';
import { Sheet } from '@/components/ui/Sheet';
import { SheetActions } from '@/components/ui/SheetActions';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Toggle } from '@/components/ui/Toggle';
import { Money } from '@/components/ui/Money';
import {
  FormChipRow,
  FormField,
  FormFieldGroup,
  FormRow,
  FormSelectField,
  decimalOnly,
  digitsOnly,
} from '@/components/ui/FormField';
import { MonthMenu } from '@/components/MonthMenu';
import { SavingsTypePicker } from '@/components/SavingsTypePicker';
import { useSavings } from '@/store/savings';
import { useEntries } from '@/store/entries';
import { useCategories } from '@/store/categories';
import { getCategoryOptions } from '@/lib/categories';
import { SAVINGS_PRODUCTS, defaultLedgerCategoryFor } from '@/lib/savingsProducts';
import { installmentCount, installmentMonths, maturityMonthOf, maturityValueOf } from '@/lib/savings';
import { deleteSavingsPlan } from '@/lib/savingsLedger';
import { fullMonth, labelMonth, monthKey, shiftMonth } from '@/lib/dates';
import { formatINR, toPaise } from '@/lib/money';
import type { SavingsCompounding, SavingsFrequency, SavingsPlan, SavingsType } from '@/types';

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const FREQUENCIES: { value: SavingsFrequency; label: string }[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'half-yearly', label: 'Half-yearly' },
  { value: 'yearly', label: 'Yearly' },
];

const COMPOUNDING_OPTIONS: { value: SavingsCompounding; label: string }[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'half-yearly', label: 'Half-yearly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'simple', label: 'Simple' },
];

const TENURES = [12, 24, 36, 60, 120, 180, 240, 360];

export default function SavingsNew() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const plans = useSavings((s) => s.plans);
  const add = useSavings((s) => s.add);
  const updatePlan = useSavings((s) => s.updatePlan);
  const entries = useEntries((s) => s.entries);
  const customCategories = useCategories((s) => s.customCategories.saving);
  const hiddenCategories = useCategories((s) => s.hiddenCategories.saving);

  const editing = useMemo(() => (id ? plans.find((plan) => plan.id === id) : undefined), [id, plans]);
  const nowMonth = monthKey(new Date());
  const initialProduct = SAVINGS_PRODUCTS[editing?.type ?? 'sip'];

  const [type, setType] = useState<SavingsType>(editing?.type ?? 'sip');
  const [name, setName] = useState(editing?.name ?? '');
  const [institution, setInstitution] = useState(editing?.institution ?? '');
  const [principal, setPrincipal] = useState(editing ? String(editing.principalPaise / 100) : '');
  const [contribution, setContribution] = useState(editing ? String(editing.contributionPaise / 100) : '');
  const [frequency, setFrequency] = useState<SavingsFrequency>(editing?.frequency ?? initialProduct.defaultFrequency);
  const [compounding, setCompounding] = useState<SavingsCompounding>(editing?.compounding ?? initialProduct.defaultCompounding);
  const [rate, setRate] = useState(editing ? String(editing.annualRatePct) : String(initialProduct.defaultRatePct));
  const [tenure, setTenure] = useState(
    editing?.tenureMonths ? String(editing.tenureMonths) : initialProduct.defaultTenureMonths ? String(initialProduct.defaultTenureMonths) : '',
  );
  const [targetMonth, setTargetMonth] = useState(editing?.targetMonth ?? shiftMonth(nowMonth, 12));
  const [targetAmount, setTargetAmount] = useState(editing?.targetPaise ? String(editing.targetPaise / 100) : '');
  const [startMonth, setStartMonth] = useState(editing?.startMonth ?? nowMonth);
  const [dueDay, setDueDay] = useState(String(editing?.dueDay ?? 5));
  const [remindersEnabled, setRemindersEnabled] = useState(editing?.remindersEnabled !== false);
  const [trackLedger, setTrackLedger] = useState(editing?.trackLedger !== false);
  const [ledgerCategory, setLedgerCategory] = useState(editing?.ledgerCategory ?? defaultLedgerCategoryFor(editing?.type ?? 'sip'));
  const [startMonthMenu, setStartMonthMenu] = useState(false);
  const [targetMonthMenu, setTargetMonthMenu] = useState(false);

  const product = SAVINGS_PRODUCTS[type];
  const principalValue = parseFloat(principal) || 0;
  const contributionValue = parseFloat(contribution) || 0;
  const rateValue = parseFloat(rate) || 0;
  const tenureValue = parseInt(tenure, 10) || 0;
  const targetValue = parseFloat(targetAmount) || 0;
  const dueDayValue = parseInt(dueDay, 10);
  const dueDayOk = Number.isInteger(dueDayValue) && dueDayValue >= 1 && dueDayValue <= 31;
  const monthOk = MONTH_RE.test(startMonth);
  const targetMonthOk = MONTH_RE.test(targetMonth);
  const tenureOk = !product.requiresTenure || tenureValue >= 1;
  const rateOk = !product.supportsRate || (rateValue >= 0 && rateValue <= 100);
  const goalOk = type !== 'goal' || (targetValue > 0 && targetMonthOk);
  const amountOk = type === 'fd'
    ? principalValue > 0
    : type === 'goal'
      ? targetValue > 0
      : principalValue > 0 || contributionValue > 0;
  const ok = name.trim().length > 0 && monthOk && dueDayOk && tenureOk && rateOk && goalOk && amountOk;

  const applyType = (next: SavingsType) => {
    const config = SAVINGS_PRODUCTS[next];
    setType(next);
    setFrequency(config.defaultFrequency);
    setCompounding(config.defaultCompounding);
    setRate(String(config.supportsRate ? config.defaultRatePct : 0));
    setTenure(config.defaultTenureMonths ? String(config.defaultTenureMonths) : '');
    setLedgerCategory(defaultLedgerCategoryFor(next));
    if (next === 'goal' && !targetMonth) setTargetMonth(shiftMonth(nowMonth, 12));
  };

  const categoryOptions = useMemo(
    () => getCategoryOptions('saving', entries, customCategories, hiddenCategories, ledgerCategory),
    [entries, customCategories, hiddenCategories, ledgerCategory],
  );

  const draft: SavingsPlan = {
    id: editing?.id ?? 'preview',
    name: name.trim() || product.label,
    type,
    ...(institution.trim() ? { institution: institution.trim() } : {}),
    ...(ledgerCategory.trim() ? { ledgerCategory: ledgerCategory.trim() } : {}),
    startMonth: monthOk ? startMonth : nowMonth,
    principalPaise: toPaise(Math.max(0, principalValue)),
    contributionPaise: product.recurring ? toPaise(Math.max(0, contributionValue)) : 0,
    frequency: product.recurring ? frequency : 'one-time',
    ...(tenureValue > 0 ? { tenureMonths: tenureValue } : {}),
    ...(type === 'goal' && targetMonthOk ? { targetMonth } : {}),
    ...(type === 'goal' && targetValue > 0 ? { targetPaise: toPaise(targetValue) } : {}),
    annualRatePct: product.supportsRate ? rateValue : 0,
    compounding: product.supportsRate ? compounding : 'none',
    dueDay: dueDayValue,
    remindersEnabled,
    trackLedger,
    status: editing?.status ?? 'active',
  };

  // Open-ended plans preview a 12-month horizon so the projection is meaningful.
  const calcPlan: SavingsPlan = draft.targetMonth || draft.tenureMonths
    ? draft
    : { ...draft, tenureMonths: 12 };
  const previewMaturity = maturityMonthOf(calcPlan);
  const previewValue = maturityValueOf(calcPlan, []);
  const previewInvested = Math.max(0, draft.principalPaise) + Math.max(0, draft.contributionPaise) * installmentCount(calcPlan);
  const preview = {
    maturity: previewMaturity,
    value: previewValue,
    invested: previewInvested,
    gain: Math.max(0, previewValue - previewInvested),
    months: installmentMonths(calcPlan).slice(0, 3),
    openEnded: !draft.targetMonth && !draft.tenureMonths,
  };

  const save = () => {
    if (!ok) return;
    const data: Omit<SavingsPlan, 'id'> = {
      name: name.trim(),
      type,
      ...(institution.trim() ? { institution: institution.trim() } : {}),
      ...(ledgerCategory.trim() ? { ledgerCategory: ledgerCategory.trim() } : {}),
      startMonth,
      principalPaise: toPaise(Math.max(0, principalValue)),
      contributionPaise: product.recurring ? toPaise(Math.max(0, contributionValue)) : 0,
      frequency: product.recurring ? frequency : 'one-time',
      ...(tenureValue > 0 ? { tenureMonths: tenureValue } : {}),
      ...(type === 'goal' ? { targetMonth, targetPaise: toPaise(targetValue) } : {}),
      annualRatePct: product.supportsRate ? rateValue : 0,
      compounding: product.supportsRate ? compounding : 'none',
      dueDay: dueDayValue,
      remindersEnabled,
      trackLedger,
      status: editing?.status ?? 'active',
    };
    if (editing) {
      updatePlan(editing.id, data);
      router.back();
    } else {
      const plan = add(data);
      router.replace({ pathname: '/savings/[id]', params: { id: plan.id } });
    }
  };

  const del = () => {
    if (!editing) return;
    Alert.alert('Delete this savings plan?', `${editing.name} and its recorded contributions will be removed. Linked saving entries are deleted too.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteSavingsPlan(editing.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <>
      <Sheet style={{ flex: 1 }} footer={<SheetActions primaryLabel={editing ? 'Save changes' : 'Create plan'} onPrimary={save} disabled={!ok} />}>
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
              <Feather name={product.icon} size={20} color={colors.savings} />
              <AppText variant="heading" style={{ fontSize: 22 }}>{editing ? 'Edit savings plan' : 'New savings plan'}</AppText>
            </View>

            {editing ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 11, borderRadius: 14, backgroundColor: colors.canvas }}>
                <Feather name={product.icon} size={16} color={colors.savings} />
                <AppText variant="caption" color={colors.textSoft} style={{ fontSize: 12 }}>
                  {product.label} · type can’t be changed after creation
                </AppText>
              </View>
            ) : (
              <FormFieldGroup label="TYPE">
                <SavingsTypePicker value={type} onChange={applyType} />
              </FormFieldGroup>
            )}

            <FormFieldGroup label="QUICK PICK">
              <FormChipRow>
                {product.nameSuggestions.map((suggestion) => (
                  <Chip
                    key={suggestion}
                    label={suggestion}
                    selected={name === suggestion}
                    onPress={() => setName(suggestion)}
                    icon={<Feather name={product.icon} size={14} color={name === suggestion ? (isDark() ? colors.ink : colors.white) : colors.muted} />}
                  />
                ))}
              </FormChipRow>
            </FormFieldGroup>

            <FormField
              label="PLAN NAME"
              accessibilityLabel="Savings plan name"
              value={name}
              onChangeText={setName}
              placeholder={`e.g. ${product.nameSuggestions[0]}`}
            />

            <FormField
              label="BANK / AMC / PROVIDER (OPTIONAL)"
              accessibilityLabel="Bank or provider"
              value={institution}
              onChangeText={setInstitution}
              placeholder="e.g. HDFC Bank"
            />

            {type === 'goal' ? (
              <FormField
                label="TARGET AMOUNT"
                accessibilityLabel="Target amount in rupees"
                value={targetAmount}
                onChangeText={setTargetAmount}
                sanitize={decimalOnly}
                placeholder="0"
                keyboardType="decimal-pad"
              />
            ) : null}

            <FormField
              label={type === 'fd' ? 'DEPOSIT AMOUNT' : type === 'goal' ? 'ALREADY SAVED (OPTIONAL)' : 'OPENING BALANCE (OPTIONAL)'}
              accessibilityLabel="Opening amount in rupees"
              value={principal}
              onChangeText={setPrincipal}
              sanitize={decimalOnly}
              placeholder="0"
              keyboardType="decimal-pad"
            />

            {product.recurring ? (
              <FormField
                label={type === 'goal' ? 'MONTHLY CONTRIBUTION (OPTIONAL)' : 'INSTALLMENT AMOUNT'}
                accessibilityLabel="Installment amount in rupees"
                value={contribution}
                onChangeText={setContribution}
                sanitize={decimalOnly}
                placeholder="0"
                keyboardType="decimal-pad"
              />
            ) : null}

            {product.recurring ? (
              <FormFieldGroup label="FREQUENCY">
                <FormChipRow>
                  {FREQUENCIES.map((option) => (
                    <Chip key={option.value} label={option.label} selected={frequency === option.value} onPress={() => setFrequency(option.value)} />
                  ))}
                </FormChipRow>
              </FormFieldGroup>
            ) : null}

            {product.supportsRate ? (
              <>
                <FormRow>
                  <FormField
                    containerStyle={{ flex: 1 }}
                    label={`${product.rateLabel.toUpperCase()} (% P.A.)`}
                    accessibilityLabel={`${product.rateLabel} in percent per year`}
                    value={rate}
                    onChangeText={setRate}
                    sanitize={decimalOnly}
                    placeholder="0"
                    keyboardType="decimal-pad"
                    invalid={!rateOk}
                  />
                  <FormField
                    containerStyle={{ flex: 1 }}
                    label={`TENURE (MONTHS${product.requiresTenure ? '' : ', OPTIONAL'})`}
                    accessibilityLabel="Tenure in months"
                    value={tenure}
                    onChangeText={setTenure}
                    sanitize={(t) => digitsOnly(t).slice(0, 3)}
                    placeholder={product.requiresTenure ? 'Months' : 'Open-ended'}
                    keyboardType="number-pad"
                    invalid={!tenureOk}
                  />
                </FormRow>
                <FormChipRow>
                  {TENURES.map((months) => (
                    <Chip key={months} label={`${months / 12 >= 1 ? `${months / 12}y` : `${months}m`}`} selected={tenure === String(months)} onPress={() => setTenure(String(months))} height={38} />
                  ))}
                  <Chip label="Open-ended" selected={tenure === ''} onPress={() => setTenure('')} height={38} />
                </FormChipRow>
                <FormFieldGroup label="COMPOUNDING">
                  <FormChipRow>
                    {COMPOUNDING_OPTIONS.map((option) => (
                      <Chip key={option.value} label={option.label} selected={compounding === option.value} onPress={() => setCompounding(option.value)} height={38} />
                    ))}
                  </FormChipRow>
                </FormFieldGroup>
              </>
            ) : null}

            {type === 'goal' ? (
              <FormSelectField
                label="TARGET MONTH"
                accessibilityLabel={`Target month, currently ${targetMonthOk ? fullMonth(targetMonth) : targetMonth}`}
                value={targetMonthOk ? fullMonth(targetMonth) : targetMonth}
                onPress={() => setTargetMonthMenu(true)}
                invalid={!targetMonthOk}
              />
            ) : null}

            <FormSelectField
              label="START MONTH"
              accessibilityLabel={`Start month, currently ${monthOk ? fullMonth(startMonth) : startMonth}`}
              value={monthOk ? fullMonth(startMonth) : startMonth}
              onPress={() => setStartMonthMenu(true)}
              invalid={!monthOk}
              hint="Select the month the plan starts."
            />

            {product.recurring ? (
              <FormFieldGroup
                label="DUE DAY"
                error={dueDayOk ? undefined : 'Enter a day between 1 and 31.'}
                hint="Day of the month the installment falls due (1–31)."
              >
                <FormChipRow>
                  {[1, 5, 10, 15, 28].map((day) => (
                    <Chip key={day} label={String(day)} selected={dueDay === String(day)} onPress={() => setDueDay(String(day))} />
                  ))}
                  <FormField
                    containerStyle={{ width: 72 }}
                    accessibilityLabel="Due day, 1 to 31"
                    value={dueDay}
                    onChangeText={setDueDay}
                    sanitize={(t) => digitsOnly(t).slice(0, 2)}
                    placeholder="Day"
                    keyboardType="number-pad"
                    invalid={!dueDayOk}
                    inputStyle={{ textAlign: 'center' }}
                  />
                </FormChipRow>
              </FormFieldGroup>
            ) : null}

            {trackLedger ? (
              <FormFieldGroup label="LEDGER CATEGORY">
                <FormChipRow>
                  {categoryOptions.map((category) => (
                    <Chip key={category} label={category} selected={ledgerCategory === category} onPress={() => setLedgerCategory(category)} height={38} />
                  ))}
                </FormChipRow>
              </FormFieldGroup>
            ) : null}

            <Card style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <View style={{ flex: 1, gap: 1 }}>
                  <AppText variant="body" style={{ fontSize: 14 }}>Reminders</AppText>
                  <AppText variant="caption" color={colors.muted} style={{ fontSize: 11 }}>Get a notification before each installment.</AppText>
                </View>
                <Toggle label="Savings reminders" value={remindersEnabled} onValueChange={setRemindersEnabled} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
                <View style={{ flex: 1, gap: 1 }}>
                  <AppText variant="body" style={{ fontSize: 14 }}>Track in ledger</AppText>
                  <AppText variant="caption" color={colors.muted} style={{ fontSize: 11 }}>Marking an installment paid also adds a saving entry.</AppText>
                </View>
                <Toggle label="Track savings in ledger" value={trackLedger} onValueChange={setTrackLedger} />
              </View>
            </Card>

            <Card style={{ backgroundColor: colors.ink, borderColor: 'transparent', gap: 8 }}>
              <AppText variant="caption" color={colors.onInkMuted}>
                {preview.openEnded ? 'PROJECTED IN 12 MONTHS' : 'ESTIMATED MATURITY VALUE'}
                {preview.maturity ? ` · ${labelMonth(preview.maturity)}` : ''}
              </AppText>
              <Money paise={preview.value} variant="display" color={colors.white} style={{ fontSize: 32 }} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 8 }}>
                <AppText variant="caption" color={colors.onInkMuted}>Total invested</AppText>
                <Money paise={preview.invested} variant="subheading" color={colors.mint} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 8 }}>
                <AppText variant="caption" color={colors.onInkMuted}>Estimated returns</AppText>
                <Money paise={preview.gain} variant="subheading" color={colors.mint} />
              </View>
              {preview.months.length ? (
                <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 8, gap: 6 }}>
                  <AppText variant="caption" color={colors.onInkMuted}>FIRST INSTALLMENTS</AppText>
                  {preview.months.map((month: string, index: number) => (
                    <View key={month} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <AppText variant="caption" color={colors.white} style={{ width: 82 }} numberOfLines={1}>{labelMonth(month)}</AppText>
                      <AppText variant="caption" color={colors.onInkMuted} style={{ flex: 1 }} numberOfLines={1}>
                        {index === 0 && draft.principalPaise > 0 ? `Opening ${formatINR(draft.principalPaise)} + ` : ''}Installment
                      </AppText>
                      <Money paise={draft.contributionPaise} variant="caption" color={colors.mint} />
                    </View>
                  ))}
                </View>
              ) : null}
            </Card>

            {editing ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Delete savings plan" onPress={del} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
                <AppText variant="subheading" color={colors.danger}>Delete plan</AppText>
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
        minMonth={editing && editing.startMonth < shiftMonth(nowMonth, -480) ? editing.startMonth : shiftMonth(nowMonth, -480)}
        maxMonth={editing && editing.startMonth > shiftMonth(nowMonth, 120) ? editing.startMonth : shiftMonth(nowMonth, 120)}
      />
      <MonthMenu
        visible={targetMonthMenu}
        month={targetMonth}
        onChange={setTargetMonth}
        onClose={() => setTargetMonthMenu(false)}
        minMonth={startMonth}
        maxMonth={shiftMonth(nowMonth, 600)}
      />
    </>
  );
}
