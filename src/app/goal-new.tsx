import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import { colors, font } from '@/theme';
import { Sheet } from '@/components/ui/Sheet';
import { SheetActions } from '@/components/ui/SheetActions';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { MonthMenu } from '@/components/MonthMenu';
import { useGoals } from '@/store/goals';
import { shiftMonth, monthKey, fullMonth } from '@/lib/dates';
import { toPaise } from '@/lib/money';

const field = { height: 52, borderRadius: 16, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 14, fontFamily: font.semibold, fontSize: 15, color: colors.text } as const;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const NUM_RE = /^\d+(\.\d{1,2})?$/;

export default function NewGoal() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const goals = useGoals((s) => s.goals);
  const add = useGoals((s) => s.add);
  const update = useGoals((s) => s.update);
  const remove = useGoals((s) => s.remove);

  const editing = useMemo(() => (id ? goals.find((g) => g.id === id) : undefined), [goals, id]);
  const [name, setName] = useState(editing?.name ?? '');
  const [target, setTarget] = useState(editing ? String(editing.targetPaise / 100) : '');
  const [month, setMonth] = useState(editing?.targetMonth ?? shiftMonth(monthKey(new Date()), 6));
  const [monthMenu, setMonthMenu] = useState(false);
  const [saved, setSaved] = useState(editing ? String(editing.savedPaise / 100) : '');

  const amount = parseFloat(target);
  const savedAmount = saved.trim() === '' ? 0 : parseFloat(saved);
  const monthOk = MONTH_RE.test(month);
  const nowMonth = monthKey(new Date());
  const minTargetMonth = editing && editing.targetMonth < shiftMonth(nowMonth, -36) ? editing.targetMonth : shiftMonth(nowMonth, -36);
  const maxTargetMonth = editing && editing.targetMonth > shiftMonth(nowMonth, 120) ? editing.targetMonth : shiftMonth(nowMonth, 120);
  const savedOk = NUM_RE.test(saved.trim()) || saved.trim() === '';
  const ok = name.trim().length > 0 && amount > 0 && monthOk && savedOk;

  const save = () => {
    if (!ok) return;
    if (editing) {
      update(editing.id, {
        name: name.trim(),
        targetPaise: toPaise(amount),
        targetMonth: month,
        savedPaise: toPaise(Math.max(0, savedAmount || 0)),
      });
    } else {
      add({ name: name.trim(), targetPaise: toPaise(amount), targetMonth: month });
    }
    router.back();
  };

  const del = () => {
    if (!editing) return;
    Alert.alert('Delete this goal?', `"${editing.name}" and its progress will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { remove(editing.id); router.back(); } },
    ]);
  };

  return (
    <>
    <Sheet
      footer={<SheetActions primaryLabel={editing ? 'Save changes' : 'Create goal'} onPrimary={save} disabled={!ok} />}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flexShrink: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 14, paddingBottom: 8 }}
          style={{ flexShrink: 1 }}
        >
            <AppText variant="heading" style={{ fontSize: 22 }}>{editing ? 'Edit goal' : 'New goal'}</AppText>
            <TextInput accessibilityLabel="Goal name" value={name} onChangeText={setName} placeholder="Goal name, e.g. New phone" placeholderTextColor={colors.muted} style={field} />
            <TextInput accessibilityLabel="Target amount in rupees" value={target} onChangeText={(t) => setTarget(t.replace(/[^0-9.]/g, ''))} placeholder="Target amount (₹)" placeholderTextColor={colors.muted} keyboardType="decimal-pad" style={field} />
            {editing ? (
              <View style={{ gap: 6 }}>
                <TextInput accessibilityLabel="Saved so far in rupees" value={saved} onChangeText={(t) => setSaved(t.replace(/[^0-9.]/g, ''))} placeholder="Saved so far (₹)" placeholderTextColor={colors.muted} keyboardType="decimal-pad" style={[field, !savedOk && { borderColor: colors.danger }]} />
                <AppText variant="caption" color={savedOk ? colors.muted : colors.danger} style={{ fontSize: 12 }}>{savedOk ? 'Amount saved toward this goal so far' : 'Enter a valid amount, for example 12500'}</AppText>
              </View>
            ) : null}
            <View style={{ gap: 6 }}>
              <AppText variant="label" color={colors.muted}>TARGET MONTH</AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Target month, currently ${monthOk ? fullMonth(month) : month}`}
                onPress={() => setMonthMenu(true)}
                style={[{ height: 52, borderRadius: 16, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, !monthOk && { borderColor: colors.danger }]}
              >
                <AppText variant="body" color={monthOk ? colors.text : colors.danger}>{monthOk ? fullMonth(month) : month}</AppText>
                <Feather name="calendar" size={18} color={colors.muted} />
              </Pressable>
              <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>Select the month you want to reach this goal.</AppText>
            </View>
            {editing ? <Button label="Delete goal" variant="danger" height={48} onPress={del} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Sheet>
    <MonthMenu
      visible={monthMenu}
      month={month}
      onChange={setMonth}
      onClose={() => setMonthMenu(false)}
      minMonth={minTargetMonth}
      maxMonth={maxTargetMonth}
    />
    </>
  );
}
