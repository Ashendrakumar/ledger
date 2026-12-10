import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font } from '@/theme';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Sheet } from '@/components/ui/Sheet';
import { Segmented } from '@/components/ui/Segmented';
import { SwipableRow } from '@/components/SwipableRow';
import { SwipeActions } from '@/components/ui/SwipeActions';
import { useEntries } from '@/store/entries';
import { useCategories } from '@/store/categories';
import { categoryKey, getCategoryRecords, iconFor } from '@/lib/categories';
import { typeStyle } from '@/components/EntryRow';
import type { EntryType } from '@/types';

const TYPES: { value: EntryType; label: string }[] = [
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expenses' },
  { value: 'saving', label: 'Savings' },
];

const field = {
  height: 52,
  borderRadius: 16,
  backgroundColor: colors.canvas,
  borderWidth: 1,
  borderColor: colors.borderStrong,
  paddingHorizontal: 14,
  fontFamily: font.semibold,
  fontSize: 15,
  color: colors.text,
} as const;

interface Props {
  onboarding?: boolean;
  onNext?: () => void;
}

export function CategoryManager({ onboarding = false, onNext }: Props) {
  const insets = useSafeAreaInsets();
  const entries = useEntries((state) => state.entries);
  const {
    customCategories,
    hiddenCategories,
    addCustomCategory,
    updateCustomCategory,
    removeCustomCategory,
  } = useCategories();
  const [type, setType] = useState<EntryType>('expense');
  const [formVisible, setFormVisible] = useState(false);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [parentCategory, setParentCategory] = useState<string | null>(null);

  const categories = useMemo(
    () => getCategoryRecords(type, entries, customCategories[type], hiddenCategories[type]),
    [type, entries, customCategories, hiddenCategories],
  );
  const blockedParentNames = useMemo(() => {
    const blocked = new Set<string>();
    if (!editingName) return blocked;
    blocked.add(categoryKey(editingName));
    let updated = true;
    while (updated) {
      updated = false;
      for (const category of categories) {
        if (
          category.parentCategory &&
          blocked.has(categoryKey(category.parentCategory)) &&
          !blocked.has(categoryKey(category.name))
        ) {
          blocked.add(categoryKey(category.name));
          updated = true;
        }
      }
    }
    return blocked;
  }, [categories, editingName]);
  const parentOptions = categories.filter((category) => !blockedParentNames.has(categoryKey(category.name)));

  const closeForm = () => {
    setFormVisible(false);
    setEditingName(null);
    setName('');
    setParentCategory(null);
  };

  const openAddForm = () => {
    setEditingName(null);
    setName('');
    setParentCategory(null);
    setFormVisible(true);
  };

  const openEditForm = (categoryName: string) => {
    const category = categories.find((item) => item.name === categoryName);
    if (!category || category.isDefault) return;
    setEditingName(category.name);
    setName(category.name);
    setParentCategory(category.parentCategory ?? null);
    setFormVisible(true);
  };

  const saveCategory = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert('Category name required', 'Enter a name for this category.');
      return;
    }
    const duplicate = categories.some(
      (category) =>
        categoryKey(category.name) === categoryKey(trimmedName) &&
        categoryKey(category.name) !== categoryKey(editingName ?? ''),
    );
    if (duplicate) {
      Alert.alert('Category already exists', 'Choose a different name in this tab.');
      return;
    }
    const selectedParent = parentOptions.find((category) => category.name === parentCategory);
    if (parentCategory && !selectedParent) {
      Alert.alert('Choose a valid parent', 'Select a parent category from this tab, or choose None.');
      return;
    }
    if (editingName) {
      updateCustomCategory(type, editingName, trimmedName, selectedParent?.name);
    } else {
      addCustomCategory(type, trimmedName, selectedParent?.name);
    }
    closeForm();
  };

  const confirmDelete = (categoryName: string) => {
    Alert.alert(
      'Delete custom category?',
      `${categoryName} will be removed from future selections. Existing entries will be kept, and subcategories will become ungrouped.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => removeCustomCategory(type, categoryName) },
      ],
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen
        tabBar={false}
        refreshable={!onboarding}
        contentContainerStyle={onboarding ? { paddingBottom: Math.max(insets.bottom, 16) + 82 } : undefined}
        header={
          <ScreenHeader
            title="Categories"
            back={!onboarding}
            showProfile={false}
            right={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add category"
                onPress={openAddForm}
                style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}
              >
                <Feather name="plus" size={19} color={colors.white} />
              </Pressable>
            }
          />
        }
      >
        <Segmented options={TYPES} value={type} onChange={setType} />
        <AppText variant="caption" color={colors.muted}>
          {onboarding
            ? 'Review your categories and add any custom ones before setting up your budget.'
            : 'Swipe a custom category to edit or delete it. Built-in categories are read-only.'}
        </AppText>
        <View style={{ gap: 8 }}>
          {categories.map((category) => {
            const style = typeStyle(type);
            const card = (
              <Card style={{ padding: 14, borderRadius: 18 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: style.tint, alignItems: 'center', justifyContent: 'center' }}>
                    <Feather name={iconFor(category.name, type)} size={18} color={style.fg} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="subheading" numberOfLines={1}>{category.name}</AppText>
                    <AppText variant="caption" color={colors.muted} numberOfLines={1}>
                      {category.isDefault ? 'Built-in category' : category.parentCategory ? `Under ${category.parentCategory}` : 'Custom category'}
                    </AppText>
                  </View>
                  {category.isDefault ? <AppText variant="caption" color={colors.muted} style={{ fontSize: 10 }}>DEFAULT</AppText> : null}
                </View>
              </Card>
            );
            if (category.isDefault) return <View key={category.name}>{card}</View>;
            return (
              <SwipableRow
                key={category.name}
                renderRightActions={() => (
                  <SwipeActions
                    editLabel={`Edit category ${category.name}`}
                    deleteLabel={`Delete category ${category.name}`}
                    onEdit={() => openEditForm(category.name)}
                    onDelete={() => confirmDelete(category.name)}
                  />
                )}
                containerStyle={{ borderRadius: 18, overflow: 'hidden' }}
              >
                {card}
              </SwipableRow>
            );
          })}
        </View>
      </Screen>

      {onboarding ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16), backgroundColor: colors.canvas }}>
          <Button label="Next" onPress={onNext} icon={<Feather name="arrow-right" size={18} color={colors.mint} />} />
        </View>
      ) : null}

      {formVisible ? (
        <Sheet overlay maxHeight="90%" onDismiss={closeForm} style={{ gap: 14 }}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flexShrink: 1 }}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 14, paddingBottom: 8 }}
              style={{ flexShrink: 1 }}
            >
              <View style={{ gap: 3 }}>
                <AppText variant="heading" style={{ fontSize: 22 }}>{editingName ? 'Edit category' : 'Add category'}</AppText>
                <AppText variant="caption" color={colors.muted}>{TYPES.find((item) => item.value === type)?.label}</AppText>
              </View>
              <TextInput
                accessibilityLabel="Category name"
                value={name}
                onChangeText={setName}
                placeholder="Category name"
                placeholderTextColor={colors.muted}
                maxLength={40}
                returnKeyType="done"
                style={field}
              />
              <View style={{ gap: 8 }}>
                <AppText variant="label" color={colors.muted} style={{ fontSize: 11 }}>ASSOCIATE WITH ONE PARENT (OPTIONAL)</AppText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  <Chip label="None" selected={!parentCategory} height={36} onPress={() => setParentCategory(null)} />
                  {parentOptions.map((category) => (
                    <Chip
                      key={category.name}
                      label={category.name}
                      selected={parentCategory === category.name}
                      height={36}
                      onPress={() => setParentCategory(category.name)}
                    />
                  ))}
                </ScrollView>
                <AppText variant="caption" color={colors.muted} style={{ fontSize: 12 }}>
                  A category can have one parent from this tab. Choose None for a top-level category.
                </AppText>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Cancel" variant="outline" height={52} style={{ flex: 1 }} onPress={closeForm} />
            <Button
              label={editingName ? 'Save changes' : 'Add category'}
              height={52}
              style={{ flex: 1 }}
              onPress={saveCategory}
            />
          </View>
        </Sheet>
      ) : null}
    </View>
  );
}
