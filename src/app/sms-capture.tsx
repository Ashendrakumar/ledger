import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useToast } from '@/components/ui/Toast';
import { hasSmsReadPermission, openSmsPermissionSettings, requestSmsReadPermission, scanBankMessages } from '@/lib/smsCaptureNative';
import { isSmsCaptureNativeAvailable } from '../../modules/ledger-sms-capture';
import { useEntries } from '@/store/entries';
import { useLoans } from '@/store/loans';
import { useSmsCapture, type SmsSuggestion } from '@/store/smsCapture';
import { colors } from '@/theme';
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

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1, gap: 3 }}>
          <AppText variant="title" numberOfLines={1}>{item.merchant}</AppText>
          <AppText variant="caption" color={colors.muted}>{item.date} · {item.category}</AppText>
        </View>
        <Money paise={item.amountPaise} variant="title" color={item.type === 'income' ? colors.income : colors.expense} sign />
      </View>
      {(item.accountTail || item.reference) ? (
        <AppText variant="caption" color={colors.muted}>
          {[item.accountTail ? `Account ••${item.accountTail}` : '', item.reference ? `Ref ${item.reference}` : ''].filter(Boolean).join(' · ')}
        </AppText>
      ) : null}
      {match ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Feather name="link" size={14} color={colors.primary} />
          <AppText variant="caption" color={colors.primary}>{match}</AppText>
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
  const { showError } = useToast();
  const entries = useEntries((state) => state.entries);
  const loans = useLoans((state) => state.loans);
  const payments = useLoans((state) => state.payments);
  const enabled = useSmsCapture((state) => state.enabled);
  const suggestions = useSmsCapture((state) => state.suggestions);
  const addSuggestions = useSmsCapture((state) => state.addSuggestions);
  const setEnabled = useSmsCapture((state) => state.setEnabled);
  const setLastScannedAt = useSmsCapture((state) => state.setLastScannedAt);
  const lastScannedAt = useSmsCapture((state) => state.lastScannedAt);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [busy, setBusy] = useState<'permission' | 'scan' | null>(null);
  const [error, setError] = useState('');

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

  useEffect(() => {
    if (Platform.OS !== 'android' || !isSmsCaptureNativeAvailable) return;
    let active = true;
    void hasSmsReadPermission().then((granted) => {
      if (active) {
        setPermissionGranted(granted);
        if (granted && enabled) return;
        if (!granted) setEnabled(false);
      }
    }).catch(() => {
      if (active) setError('Could not check SMS permission. Please try again.');
    });
    return () => { active = false; };
  }, [enabled, setEnabled]);

  const scan = useCallback(async () => {
    setBusy('scan');
    setError('');
    try {
      const found = await scanBankMessages(entries, loans, payments);
      const added = addSuggestions(found);
      setLastScannedAt(new Date().toISOString());
      if (added === 0) setError(found.length ? 'No new suggestions. These messages were already reviewed.' : 'No bank or UPI transactions found in the last 90 days.');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not scan bank messages.';
      setError(message);
      showError(message);
    } finally {
      setBusy(null);
    }
  }, [addSuggestions, entries, loans, payments, setLastScannedAt, showError]);

  const enableCapture = async () => {
    if (Platform.OS !== 'android') {
      setError('SMS capture is available on Android only.');
      return;
    }
    if (!isSmsCaptureNativeAvailable) {
      setError('Install the Ledger Android development build to use SMS capture. Expo Go does not include this native feature.');
      return;
    }
    setBusy('permission');
    setError('');
    try {
      const result = await requestSmsReadPermission();
      if (result === 'granted') {
        setPermissionGranted(true);
        setEnabled(true);
        await scan();
      } else if (result === 'blocked') {
        setError('SMS permission is blocked. Open app settings to allow access when you are ready.');
      } else if (result === 'unsupported') {
        setError('SMS capture is available on Android only.');
      } else {
        setError('SMS access was not granted. You can enable it later in Android settings.');
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not request SMS permission.';
      setError(message);
      showError(message);
    } finally {
      setBusy(null);
    }
  };

  const openSettings = async () => {
    try {
      await openSmsPermissionSettings();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not open system settings.';
      setError(message);
      showError(message);
    }
  };

  return (
    <Screen tabBar={false} header={<ScreenHeader title="SMS / UPI capture" back />}>
      <Card style={{ gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.mint }}>
          <Feather name="shield" size={22} color={colors.primary} />
        </View>
        <AppText variant="title">Private by design</AppText>
        <AppText variant="body" color={colors.textSoft}>
          With your permission, Ledger checks messages only from known bank and UPI senders when you tap scan. It parses transaction details on this phone; message text is never saved or uploaded. You review every suggestion before it becomes an entry. There is no background scanning.
        </AppText>
        <AppText variant="caption" color={colors.muted}>
          SMS access is restricted by Google Play policy. This feature is intended for a direct APK / development build and may not be approved for Play distribution.
        </AppText>
        {Platform.OS !== 'android' || !isSmsCaptureNativeAvailable ? (
          <AppText variant="caption" color={colors.expense}>
            Android development build required. This feature is not available in Expo Go.
          </AppText>
        ) : null}
        {permissionGranted ? (
          <Button
            label={enabled ? 'Scan recent bank messages' : 'Enable and scan'}
            loading={busy === 'scan'}
            disabled={busy !== null}
            onPress={() => { setEnabled(true); void scan(); }}
          />
        ) : (
          <Button label="Continue to SMS permission" loading={busy === 'permission'} disabled={busy !== null} onPress={() => { void enableCapture(); }} />
        )}
        {error ? <AppText variant="caption" color={colors.expense}>{error}</AppText> : null}
        {permissionGranted && enabled && lastScannedAt ? (
          <AppText variant="caption" color={colors.muted}>Last scanned {new Date(lastScannedAt).toLocaleString()}</AppText>
        ) : null}
        {permissionGranted && enabled ? (
          <Button label="Turn off SMS capture" variant="outline" onPress={() => setEnabled(false)} />
        ) : null}
        {error.includes('blocked') ? <Button label="Open app settings" variant="outline" onPress={() => { void openSettings(); }} /> : null}
      </Card>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 }}>
        <View style={{ gap: 2 }}>
          <AppText variant="title">Suggestions</AppText>
          <AppText variant="caption" color={colors.muted}>Review before adding to your ledger</AppText>
        </View>
        {busy === 'scan' ? <ActivityIndicator color={colors.primary} /> : null}
      </View>

      {suggestions.length ? suggestions.map((item) => <SuggestionCard key={item.id} item={item} onAdd={addSuggestion} />) : (
        <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
          <Feather name="inbox" size={28} color={colors.muted} />
          <AppText variant="label">No suggestions yet</AppText>
          <AppText variant="caption" color={colors.muted} style={{ textAlign: 'center' }}>
            Enable SMS capture and scan to find eligible bank and UPI transactions.
          </AppText>
        </Card>
      )}
    </Screen>
  );
}
