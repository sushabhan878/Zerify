import React, { useState } from 'react';
import { Plus, X } from 'lucide-react-native';
import { Pressable, type TextInputProps } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { IconButton, Input, Row, Stack, Text } from '@/ui';

interface TagInputProps extends Pick<TextInputProps, 'keyboardType' | 'placeholder'> {
  label: string;
  hint?: string;
  required?: boolean;
  values?: string[] | null;
  onChange: (values: string[]) => void;
  /** Tidies one entry, or returns null to refuse it. */
  clean?: (value: string) => string | null;
  split?: RegExp;
  problem?: string;
}

export const cleanHashtag = (value: string) => { const text = value.trim().replace(/^#+/, ''); return text ? `#${text}` : null; };

/** A list of short entries. A comma, the return key, the plus button or leaving the field adds what was typed. */
export function TagInput({ label, hint, required, values, onChange, clean = (value) => value.trim() || null, split = /[,\s]+/, problem = 'This entry is not valid.', ...input }: TagInputProps) {
  const { colors, tones } = useTheme();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const list = values ?? [];
  const add = (raw: string) => {
    const parts = raw.split(split).filter(Boolean);
    const cleaned = parts.map(clean);
    const good = cleaned.filter((part): part is string => !!part && !list.includes(part));
    if (good.length) onChange([...new Set([...list, ...good])]);
    const refused = parts.filter((_, index) => !cleaned[index]);
    setText(refused.join(' '));
    setError(refused.length ? problem : '');
  };
  return (
    <Stack gap={space.sm}>
      <Row gap={space.sm} align="flex-end">
        <Stack style={{ flex: 1, minWidth: 0 }}><Input label={label} required={required} value={text} onChangeText={(value) => { setError(''); if (/[,\n]$/.test(value)) add(value); else setText(value); }} onSubmitEditing={() => add(text)} onBlur={() => add(text)} submitBehavior="submit" autoCapitalize="none" autoCorrect={false} {...input} /></Stack>
        <IconButton icon={Plus} size={48} label={`Add to ${label.toLowerCase()}`} disabled={!text.trim()} onPress={() => add(text)} />
      </Row>
      {error || hint ? <Text size={11.5} color={error ? 'danger' : 'muted'}>{error || hint}</Text> : null}
      {list.length ? (
        <Row wrap gap={6}>
          {list.map((value) => (
            <Pressable key={value} accessibilityRole="button" accessibilityLabel={`Remove ${value}`} hitSlop={4} onPress={() => onChange(list.filter((item) => item !== value))} style={{ maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 34, paddingHorizontal: 11, borderRadius: radius.full, backgroundColor: tones.purple.bg }}>
              <Text size={12.5} weight="semibold" color="accent" lines={1} style={{ flexShrink: 1 }}>{value.replace(/^https?:\/\/(www\.)?/, '')}</Text>
              <X size={13} color={colors.accentText} />
            </Pressable>
          ))}
        </Row>
      ) : null}
    </Stack>
  );
}
