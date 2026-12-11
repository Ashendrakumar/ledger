import { useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, font, isDark } from '@/theme';
import { AppText } from './AppText';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

/**
 * Common form fields, extracted from the original loan form:
 * 52px tall, 16px radius, canvas surface, strong border, semibold 15px text.
 *
 * Every colour is resolved while rendering — never at module scope — so a form
 * built from these fields follows live light/dark theme changes.
 *
 * Usage:
 *   <FormField label="LOAN AMOUNT" value={amount} onChangeText={setAmount}
 *     sanitize={decimalOnly} keyboardType="decimal-pad" placeholder="0" />
 *   <FormSelectField label="START MONTH" value={monthLabel}
 *     onPress={openMonthMenu} hint="Select the month the loan starts." />
 */

export const FIELD_HEIGHT = 52;
export const FIELD_RADIUS = 16;

/** Trim everything except digits (whole-number inputs). */
export const digitsOnly = (text: string) => text.replace(/[^0-9]/g, '');

/** Keep digits and a single decimal point (money / percentage inputs). */
export const decimalOnly = (text: string) =>
  text.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');

export interface FieldSurfaceOptions {
  invalid?: boolean;
  focused?: boolean;
  disabled?: boolean;
  height?: number;
  radius?: number;
}

/** Shared bordered surface for text inputs, selects and date fields. */
export function fieldSurface({
  invalid,
  focused,
  disabled,
  height = FIELD_HEIGHT,
  radius = FIELD_RADIUS,
}: FieldSurfaceOptions = {}): ViewStyle {
  return {
    height,
    borderRadius: radius,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: invalid
      ? colors.danger
      : focused
        ? isDark()
          ? colors.mint
          : colors.primary
        : colors.borderStrong,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    opacity: disabled ? 0.55 : 1,
  };
}

/** Shared text style for the input inside a field surface. */
export function fieldTextStyle(extra?: StyleProp<TextStyle>): StyleProp<TextStyle> {
  return [
    {
      flex: 1,
      minWidth: 0,
      alignSelf: 'stretch',
      padding: 0,
      fontFamily: font.semibold,
      fontSize: 15,
      color: colors.text,
      textAlignVertical: 'center',
    },
    extra,
  ];
}

/** Small caps label used above every field. */
export function FieldLabel({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <AppText variant="label" color={colors.muted} style={[{ fontSize: 12 }, style]}>
      {children}
    </AppText>
  );
}

/** Hint / validation message rendered under a field. */
export function FieldHint({ children, invalid }: { children: ReactNode; invalid?: boolean }) {
  return (
    <AppText variant="caption" color={invalid ? colors.danger : colors.muted} style={{ fontSize: 12 }}>
      {children}
    </AppText>
  );
}

/** Label + custom controls (chips, pickers, toggles) + optional hint/error. */
export function FormFieldGroup({
  label,
  hint,
  error,
  children,
  containerStyle,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap: 8 }, containerStyle]}>
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      {children}
      {error ? <FieldHint invalid>{error}</FieldHint> : hint ? <FieldHint>{hint}</FieldHint> : null}
    </View>
  );
}

/** Horizontal chip strip used by every form. */
export function FormChipRow({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 8, alignItems: 'center', paddingRight: 4 }}
    >
      {children}
    </ScrollView>
  );
}

/** Two columns side by side, e.g. rate + tenure. */
export function FormRow({ children, gap = 8, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', gap }, style]}>{children}</View>;
}

export interface FormFieldProps extends Omit<TextInputProps, 'style'> {
  label?: ReactNode;
  hint?: ReactNode;
  /** Shows the message in danger colour and marks the surface invalid. */
  error?: ReactNode;
  invalid?: boolean;
  icon?: FeatherName;
  /** Static unit shown on the right, e.g. "% p.a." or "months". */
  suffix?: string;
  /** Custom control on the right, e.g. a calendar or clear button. */
  right?: ReactNode;
  /** Transforms text before it reaches `onChangeText`, e.g. `decimalOnly`. */
  sanitize?: (text: string) => string;
  height?: number;
  radius?: number;
  inputStyle?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}

/** Single-line text input with a label, icon, suffix and validation message. */
export function FormField({
  label,
  hint,
  error,
  invalid,
  icon,
  suffix,
  right,
  sanitize,
  height,
  radius,
  inputStyle,
  containerStyle,
  editable,
  onChangeText,
  onFocus,
  onBlur,
  placeholderTextColor,
  selectionColor,
  accessibilityLabel,
  ...rest
}: FormFieldProps) {
  const [focused, setFocused] = useState(false);
  const bad = invalid || !!error;
  const disabled = editable === false;

  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <View style={fieldSurface({ invalid: bad, focused, disabled, height, radius })}>
        {icon ? <Feather name={icon} size={17} color={bad ? colors.danger : colors.muted} /> : null}
        <TextInput
          accessibilityLabel={accessibilityLabel ?? (typeof label === 'string' ? label : undefined)}
          {...rest}
          editable={editable}
          placeholderTextColor={placeholderTextColor ?? colors.muted}
          selectionColor={selectionColor ?? (isDark() ? colors.mint : colors.primary)}
          onChangeText={sanitize && onChangeText ? (text) => onChangeText(sanitize(text)) : onChangeText}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={fieldTextStyle(inputStyle)}
        />
        {suffix ? (
          <AppText variant="caption" color={colors.muted} style={{ fontSize: 12, fontFamily: font.semibold }}>
            {suffix}
          </AppText>
        ) : null}
        {right}
      </View>
      {error ? <FieldHint invalid>{error}</FieldHint> : hint ? <FieldHint>{hint}</FieldHint> : null}
    </View>
  );
}

export interface FormSelectFieldProps {
  label?: ReactNode;
  value?: string | null;
  placeholder?: string;
  onPress?: () => void;
  icon?: FeatherName;
  hint?: ReactNode;
  error?: ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  height?: number;
  radius?: number;
  containerStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Pressable readonly field, used for month pickers and other selectors. */
export function FormSelectField({
  label,
  value,
  placeholder,
  onPress,
  icon = 'calendar',
  hint,
  error,
  invalid,
  disabled,
  height,
  radius,
  containerStyle,
  accessibilityLabel,
}: FormSelectFieldProps) {
  const bad = invalid || !!error;
  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? (typeof label === 'string' ? label : undefined)}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          fieldSurface({ invalid: bad, disabled, height, radius }),
          { justifyContent: 'space-between' },
          pressed && !disabled ? { opacity: 0.85 } : null,
        ]}
      >
        <AppText
          variant="body"
          color={bad ? colors.danger : value ? colors.text : colors.muted}
          numberOfLines={1}
          style={{ flex: 1, minWidth: 0 }}
        >
          {value || placeholder}
        </AppText>
        <Feather name={icon} size={18} color={colors.muted} />
      </Pressable>
      {error ? <FieldHint invalid>{error}</FieldHint> : hint ? <FieldHint>{hint}</FieldHint> : null}
    </View>
  );
}
