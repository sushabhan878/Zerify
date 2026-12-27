import React, { useState } from 'react';
import { Eye, EyeOff, Search, X, type LucideIcon } from 'lucide-react-native';
import { Platform, Pressable, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { fonts, radius, space, useTheme } from '@/theme';
import { Label, MAX_FONT_SCALE, Text } from './Text';
import { Row } from './layout';

export interface FieldProps {
  label?: string;
  required?: boolean;
  hint?: string;
  error?: string | null;
  right?: React.ReactNode;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Label + control + one line that shows either the hint or the error, so an error replaces the hint in place. */
export function Field({ label, required, hint, error, right, children, style }: FieldProps) {
  return (
    <View style={[{ gap: 6 }, style]}>
      {label || right ? (
        <Row justify="space-between" style={{ minHeight: 18 }}>
          <Label style={{ flexShrink: 1 }}>{label}{required ? ' *' : ''}</Label>
          {right}
        </Row>
      ) : null}
      {children}
      {error || hint ? <Text size={11.5} color={error ? 'danger' : 'muted'} accessibilityLiveRegion={error ? 'polite' : 'none'}>{error || hint}</Text> : null}
    </View>
  );
}

export interface InputProps extends Omit<TextInputProps, 'style' | 'ref'>, Omit<FieldProps, 'children' | 'style'> {
  icon?: LucideIcon;
  prefix?: string;
  suffix?: React.ReactNode;
  minHeight?: number;
  containerStyle?: StyleProp<ViewStyle>;
  ref?: React.Ref<React.ComponentRef<typeof TextInput>>;
}

export function Input({
  ref, label, required, hint, error, right, icon: Icon, prefix, suffix, minHeight = 104, containerStyle, multiline, secureTextEntry, editable = true, onFocus, onBlur, ...rest
}: InputProps) {
  const { colors, tones } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <Field label={label} required={required} hint={hint} error={error} right={right} style={containerStyle}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          gap: 10,
          minHeight: multiline ? minHeight : 48,
          paddingHorizontal: 14,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: error ? tones.rose.solid : focused ? colors.accent : colors.border,
          backgroundColor: editable ? colors.subtle : colors.muted,
        }}
      >
        {Icon ? <Icon size={17} color={focused ? colors.accent : colors.placeholder} style={multiline ? { marginTop: 14 } : undefined} /> : null}
        {prefix ? <Text size={14} weight="bold" color="muted">{prefix}</Text> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label || rest.placeholder}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          placeholderTextColor={colors.placeholder}
          selectionColor={colors.accent}
          multiline={multiline}
          editable={editable}
          secureTextEntry={secureTextEntry && hidden}
          onFocus={(event) => { setFocused(true); onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); onBlur?.(event); }}
          style={[
            { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 14, color: editable ? colors.text : colors.textMuted, paddingVertical: 0, height: 46, includeFontPadding: false },
            multiline && { height: undefined, minHeight: minHeight - 2, paddingTop: 12, paddingBottom: 12, lineHeight: 21, textAlignVertical: 'top' },
            Platform.OS === 'web' && ({ outlineStyle: 'none' } as object),
          ]}
          {...rest}
        />
        {secureTextEntry ? (
          <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Show password' : 'Hide password'} hitSlop={12} onPress={() => setHidden((value) => !value)}>
            {hidden ? <Eye size={18} color={colors.placeholder} /> : <EyeOff size={18} color={colors.placeholder} />}
          </Pressable>
        ) : null}
        {suffix}
      </View>
    </Field>
  );
}

export function SearchInput({ value, onChangeText, placeholder = 'Search' }: { value: string; onChangeText: (value: string) => void; placeholder?: string }) {
  const { colors } = useTheme();
  return (
    <Input
      icon={Search}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="search"
      containerStyle={{ flex: 1, minWidth: 0 }}
      suffix={
        <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={12} disabled={!value} aria-hidden={!value} importantForAccessibility={value ? 'auto' : 'no'} onPress={() => onChangeText('')} style={{ opacity: value ? 1 : 0 }}>
          <X size={16} color={colors.placeholder} />
        </Pressable>
      }
    />
  );
}

export function Counter({ value, max }: { value: string; max: number }) {
  return <Text size={11} weight="semibold" color={value.length > max ? 'danger' : 'muted'} style={{ marginLeft: space.sm }}>{value.length}/{max}</Text>;
}
