import { useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { MonthMenu } from '@/components/MonthMenu';
import { fullMonth, monthKey } from '@/lib/dates';
import { openSmsPermissionSettings, requestSmsReadPermission, scanBankMessages } from '@/lib/smsCaptureNative';
import { useToast } from '@/components/ui/Toast';
import { useEntries } from '@/store/entries';
import { useLoans } from '@/store/loans';
import { useSmsCapture, type SmsSuggestion } from '@/store/smsCapture';
import { colors, isDark } from '@/theme';
import type { SmsCapture } from '@/types';

function suggestionRoute(item: SmsSuggestion) {
  router.push({
    pathname: '/add',
    params: {
      smsSuggestionId: item.id,
      smsMessageIdHash: item.messageIdHash,
      smsMerchant: item.merchant,
      smsAccountTail: item.accountTail ?? '',
      smsReference: item.reference ?? '',
      smsDate: item.date,
      smsAmountPaise: String(item.amountPaise),
      smsCategory: item.category,
      smsType: item.type,
      ...(item.match?.kind === 'emi' ? { smsLoanId: item.match.loanId } : {}),
    },
  });
}

function matchLabel(item: SmsSuggestion): string | undefined {
  if (!item.match) return undefined;
  return item.match.kind === 'emi'
    ? `Possible EMI match · ${item.match.label}`
    : `Possible recurring payment · ${item.match.label}`;
}

function SuggestionCard({ item, onAdd }: { item: SmsSuggestion; onAdd: (suggestion: SmsSuggestion) => void }) {
  const setSuggestionStatus = useSmsCapture((state) => state.setSuggestionStatus);
  const match = matchLabel(item);
  const pending = item.status === 'pending';
  const isIncome = item.type === 'income';
  const amountColor = isIncome ? colors.income : colors.expense;
  const categoryTint = item.category === 'Other' ? colors.savingsTint : isIncome ? colors.incomeTint : colors.expenseTint;
  const statusLabel = item.status === 'added' ? 'Added' : item.status === 'ignored' ? 'Ignored' : undefined;

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: isIncome ? colors.incomeTint : colors.expenseTint }}>
          <Feather name={isIncome ? 'arrow-down-left' : 'arrow-up-right'} size={19} color={amountColor} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <AppText variant="subheading" numberOfLines={1}>{item.merchant}</AppText>
          <AppText variant="caption" color={colors.muted}>{item.date}</AppText>
        </View>
        <Money paise={item.amountPaise} variant="subheading" color={amountColor} sign />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ alignSelf: 'flex-start', borderRadius: 999, backgroundColor: categoryTint, paddingHorizontal: 10, paddingVertical: 5 }}>
          <AppText variant="label" color={amountColor}>{item.category}</AppText>
        </View>
        {statusLabel ? (
          <AppText variant="caption" color={item.status === 'added' ? colors.primary : colors.muted}>{statusLabel}</AppText>
        ) : null}
      </View>
      {(item.accountTail || item.reference) ? (
        <AppText variant="caption" color={colors.muted}>
          {[item.accountTail ? `Account ••${item.accountTail}` : '', item.reference ? `Ref ${item.reference}` : ''].filter(Boolean).join(' · ')}
        </AppText>
      ) : null}
      {match ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Feather name="link" size={14} color={colors.savings} />
          <AppText variant="caption" color={colors.savings}>{match}</AppText>
        </View>
      ) : null}
      {pending ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add suggestion for ${item.merchant}`}
            onPress={() => onAdd(item)}
            style={{ minHeight: 44, flex: 1, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}
          >
            <AppText variant="label" color={colors.white}>Add</AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Edit suggestion for ${item.merchant}`}
            onPress={() => suggestionRoute(item)}
            style={{ minHeight: 44, flex: 1, borderRadius: 12, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' }}
          >
            <AppText variant="label">Edit</AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ignore suggestion for ${item.merchant}`}
            onPress={() => setSuggestionStatus(item.id, 'ignored')}
            style={{ minHeight: 44, width: 72, borderRadius: 12, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' }}
          >
            <AppText variant="label">Ignore</AppText>
          </Pressable>
        </View>
      ) : (
        <AppText variant="caption" color={item.status === 'added' ? colors.primary : colors.muted}>
          {item.status === 'added' ? 'Added to your entries' : 'Ignored'}
        </AppText>
      )}
    </Card>
  );
}

export default function SmsCaptureScreen() {
  const suggestions = useSmsCapture((state) => state.suggestions);
  const setEnabled = useSmsCapture((state) => state.setEnabled);
  const addSuggestions = useSmsCapture((state) => state.addSuggestions);
  const setLastScannedAt = useSmsCapture((state) => state.setLastScannedAt);
  const lastScannedAt = useSmsCapture((state) => state.lastScannedAt);
  const { showError } = useToast();
  const [scanning, setScanning] = useState(false);
  const [scanSummary, setScanSummary] = useState<string | null>(null);
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(() => new Set());
  const [selectedMonth, setSelectedMonth] = useState(() => monthKey(new Date()));
  const [monthMenuVisible, setMonthMenuVisible] = useState(false);
  const monthGroups = Array.from(
    suggestions.reduce((groups, item) => {
      const month = item.scannedMonth ?? item.date.slice(0, 7);
      const items = groups.get(month) ?? [];
      items.push(item);
      groups.set(month, items);
      return groups;
    }, new Map<string, SmsSuggestion[]>()),
  )
    .sort(([monthA], [monthB]) => monthB.localeCompare(monthA))
    .map(([month, items]) => [month, items.sort((a, b) => b.date.localeCompare(a.date))] as const);

  const scanForMonth = async () => {
    if (scanning) return;
    if (Platform.OS !== 'android') {
      showError('SMS capture is available on Android only.');
      return;
    }

    setScanning(true);
    setScanSummary(null);
    try {
      const permission = await requestSmsReadPermission();
      if (permission === 'unavailable') {
        showError('SMS capture needs the Ledger Android development build. Install that build and try again.');
        return;
      }
      if (permission === 'unsupported') {
        showError('SMS capture is available on Android only.');
        return;
      }
      if (permission === 'blocked') {
        Alert.alert(
          'SMS permission needed',
          'Allow SMS access in Android Settings to scan bank transaction alerts.',
          [
            { text: 'Not now', style: 'cancel' },
            {
              text: 'Open Settings',
              onPress: () => {
                void openSmsPermissionSettings().catch(() => showError('Could not open Android Settings.'));
              },
            },
          ],
        );
        return;
      }
      if (permission === 'denied') {
        showError('SMS permission is needed to scan bank transaction alerts.');
        return;
      }

      const month = selectedMonth;
      const loansState = useLoans.getState();
      const scanned = await scanBankMessages(
        useEntries.getState().entries,
        loansState.loans,
        loansState.payments,
        month,
      );
      const added = addSuggestions(scanned.map((item) => ({ ...item, scannedMonth: month })));
      if (added > 0) setExpandedMonths((months) => new Set(months).add(month));
      setEnabled(true);
      setLastScannedAt(new Date().toISOString());
      setScanSummary(
        added
          ? `Found ${added} new transaction ${added === 1 ? 'suggestion' : 'suggestions'} for ${fullMonth(month)}. Review below.`
          : `Scan complete. No new transactions found for ${fullMonth(month)}.`,
      );
    } catch (error) {
      showError(`Could not scan SMS. ${error instanceof Error ? error.message : 'Please try again.'}`);
    } finally {
      setScanning(false);
    }
  };

  const addSuggestion = (item: SmsSuggestion) => {
    if (useSmsCapture.getState().suggestions.find((suggestion) => suggestion.id === item.id)?.status !== 'pending') return;
    if (item.match?.kind === 'emi') {
      suggestionRoute(item);
      return;
    }
    const existingEntry = useEntries.getState().entries.find((entry) => entry.smsCapture?.messageIdHash === item.messageIdHash);
    if (existingEntry) {
      useSmsCapture.getState().setSuggestionStatus(item.id, 'added', existingEntry.id);
      return;
    }
    const capture: SmsCapture = {
      messageIdHash: item.messageIdHash,
      merchant: item.merchant,
      ...(item.accountTail ? { accountTail: item.accountTail } : {}),
      ...(item.reference ? { reference: item.reference } : {}),
    };
    const entryData = {
      kind: 'actual' as const,
      type: item.type,
      amountPaise: item.amountPaise,
      category: item.category,
      month: item.date.slice(0, 7),
      date: item.date,
      note: item.merchant,
      smsCapture: capture,
    };
    useEntries.getState().add(entryData);
    const created = useEntries.getState().entries.find((entry) => entry.smsCapture?.messageIdHash === item.messageIdHash);
    useSmsCapture.getState().setSuggestionStatus(item.id, 'added', created?.id);
  };

  const toggleMonth = (month: string) => {
    setExpandedMonths((months) => {
      const next = new Set(months);
      if (next.has(month)) next.delete(month);
      else next.add(month);
      return next;
    });
  };

  return (
    <Screen tabBar={false} refreshable header={<ScreenHeader title="SMS / UPI capture" back />}>
      <Card style={{ gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.incomeTint }}>
          <Feather name="shield" size={22} color={colors.income} />
        </View>
        <AppText variant="title">Scan bank SMS</AppText>
        <AppText variant="body" color={colors.textSoft}>
          Scan only when you choose. Ledger checks messages from known bank and UPI sender IDs for the selected month, then parses them on this device. Message text is never saved or uploaded; you review each transaction before adding it.
        </AppText>

        <View style={{ gap: 8 }}>
          <AppText variant="label" color={colors.muted}>MONTH</AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Select month, currently ${fullMonth(selectedMonth)}`}
            onPress={() => setMonthMenuVisible(true)}
            style={{
              minHeight: 48,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.borderStrong,
              paddingHorizontal: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <AppText variant="body">{fullMonth(selectedMonth)}</AppText>
            <Feather name="chevron-down" size={18} color={colors.muted} />
          </Pressable>
        </View>

        <Button
          label={`Scan ${fullMonth(selectedMonth)}`}
          loading={scanning}
          disabled={scanning}
          icon={<Feather name="message-square" size={18} color={isDark() ? colors.ink : colors.white} />}
          onPress={scanForMonth}
        />
        <MonthMenu
          visible={monthMenuVisible}
          month={selectedMonth}
          onChange={setSelectedMonth}
          onClose={() => setMonthMenuVisible(false)}
        />
        {scanSummary ? <AppText variant="caption" color={colors.income}>{scanSummary}</AppText> : null}
        {Platform.OS !== 'android' ? (
          <AppText variant="caption" color={colors.muted}>SMS scanning is supported on Android only.</AppText>
        ) : null}
        {lastScannedAt ? (
          <AppText variant="caption" color={colors.muted}>Last scanned {new Date(lastScannedAt).toLocaleString()}</AppText>
        ) : null}
      </Card>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 }}>
        <View style={{ gap: 2 }}>
          <AppText variant="title">Retrieved suggestions</AppText>
          <AppText variant="caption" color={colors.muted}>
            {suggestions.length} {suggestions.length === 1 ? 'transaction' : 'transactions'} across {monthGroups.length} {monthGroups.length === 1 ? 'month' : 'months'}
          </AppText>
        </View>
      </View>

      {monthGroups.length ? monthGroups.map(([month, items]) => {
        const expanded = expandedMonths.has(month);
        return (
          <Card key={month} style={{ padding: 0, overflow: 'hidden' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} ${fullMonth(month)} suggestions`}
              accessibilityState={{ expanded }}
              onPress={() => toggleMonth(month)}
              style={{ minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.incomeTint }}>
                <Feather name="calendar" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="subheading">{fullMonth(month)}</AppText>
                <AppText variant="caption" color={colors.muted}>
                  {items.length} {items.length === 1 ? 'suggestion' : 'suggestions'}
                </AppText>
              </View>
              <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={19} color={colors.muted} />
            </Pressable>
            {expanded ? (
              <View style={{ paddingHorizontal: 10, paddingBottom: 10, gap: 10 }}>
                {items.map((item) => <SuggestionCard key={item.id} item={item} onAdd={addSuggestion} />)}
              </View>
            ) : null}
          </Card>
        );
      }) : (
        <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
          <Feather name="inbox" size={28} color={colors.muted} />
          <AppText variant="label">No suggestions yet</AppText>
          <AppText variant="caption" color={colors.muted} style={{ textAlign: 'center' }}>
            No previously retrieved SMS / UPI suggestions are saved.
          </AppText>
        </Card>
      )}
    </Screen>
  );
}
