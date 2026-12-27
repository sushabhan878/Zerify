import React, { useMemo, useState } from 'react';
import Slider from '@react-native-community/slider';
import { Calendar as CalendarIcon, Check, ChevronDown, ChevronLeft, ChevronRight, Star } from 'lucide-react-native';
import { FlatList, Pressable, Switch, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { formatDate, monthGrid, toDateKey } from '@/utils/dates';
import type { Option } from './Chip';
import { Button, IconButton } from './Button';
import { Field, SearchInput, type FieldProps } from './Field';
import { Row, Stack } from './layout';
import { Sheet } from './Sheet';
import { Text } from './Text';

type Shell = Omit<FieldProps, 'children' | 'style'>;

function Trigger({ text, placeholder, onPress, icon, label, disabled, error }: { text?: string; placeholder: string; onPress: () => void; icon: React.ReactNode; label?: string; disabled?: boolean; error?: boolean }) {
  const { colors, tones } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label || placeholder}${text ? `, ${text}` : ''}`}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ height: 48, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: error ? tones.rose.solid : colors.border, backgroundColor: disabled ? colors.muted : colors.subtle, opacity: pressed ? 0.8 : 1 })}
    >
      <Text size={14} weight="medium" lines={1} color={text ? 'primary' : colors.placeholder} style={{ flex: 1, minWidth: 0 }}>{text || placeholder}</Text>
      {icon}
    </Pressable>
  );
}

export function OptionRow({ option, selected, onPress }: { option: Option; selected: boolean; onPress: () => void }) {
  const { colors, tones } = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: option.disabled }} disabled={option.disabled} onPress={onPress} style={({ pressed }) => ({ minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: selected ? tones.purple.bg : pressed ? colors.muted : 'transparent', opacity: option.disabled ? 0.5 : 1 })}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text size={14} weight="semibold" color={selected ? 'accent' : 'primary'}>{option.label}</Text>
        {option.description ? <Text size={12} color="muted">{option.description}</Text> : null}
      </View>
      <Check size={18} color={colors.accent} style={{ opacity: selected ? 1 : 0 }} />
    </Pressable>
  );
}

export function Select({ options, value, onChange, placeholder = 'Select an option', disabled, ...field }: Shell & { options: (string | Option)[]; value?: string | null; onChange: (value: string) => void; placeholder?: string; disabled?: boolean }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const items = useMemo(() => options.map((option): Option => (typeof option === 'string' ? { value: option, label: option } : option)), [options]);
  const searchable = items.length > 10;
  const visible = query ? items.filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase())) : items;
  const close = () => { setOpen(false); setQuery(''); };
  return (
    <Field {...field}>
      <Trigger label={field.label} text={items.find((item) => item.value === value)?.label || value || undefined} placeholder={placeholder} disabled={disabled} error={!!field.error} onPress={() => setOpen(true)} icon={<ChevronDown size={17} color={colors.placeholder} />} />
      <Sheet open={open} onClose={close} title={field.label || placeholder} tall={searchable} scroll={!searchable}>
        {searchable ? (
          <View style={{ flex: 1, minHeight: 0, padding: space.lg, gap: space.md }}>
            <Row><SearchInput value={query} onChangeText={setQuery} placeholder="Search" /></Row>
            <FlatList data={visible} keyExtractor={(item) => item.value} keyboardShouldPersistTaps="handled" ListEmptyComponent={<Text size={13} color="muted" align="center" style={{ padding: space.xl }}>No matches found</Text>} renderItem={({ item }) => <OptionRow option={item} selected={item.value === value} onPress={() => { onChange(item.value); close(); }} />} />
          </View>
        ) : (
          <Stack gap={2}>{items.map((item) => <OptionRow key={item.value} option={item} selected={item.value === value} onPress={() => { onChange(item.value); close(); }} />)}</Stack>
        )}
      </Sheet>
    </Field>
  );
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** Date picker with the same calendar on every platform. Values are `YYYY-MM-DD`. */
export function DateField({ value, onChange, min, max, placeholder = 'Select date', ...field }: Shell & { value?: string | null; onChange: (value: string) => void; min?: string; max?: string; placeholder?: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => new Date());
  const [pickingYear, setPickingYear] = useState(false);
  const show = () => {
    const start = value ? new Date(`${value.slice(0, 10)}T00:00:00`) : max && max < toDateKey(new Date()) ? new Date(`${max}T00:00:00`) : new Date();
    setCursor(new Date(start.getFullYear(), start.getMonth(), 1));
    setPickingYear(false);
    setOpen(true);
  };
  const move = (months: number) => setCursor((date) => new Date(date.getFullYear(), date.getMonth() + months, 1));
  const years = useMemo(() => {
    const now = new Date().getFullYear();
    const first = min ? Number(min.slice(0, 4)) : now - 90;
    const last = max ? Number(max.slice(0, 4)) : now + 5;
    return Array.from({ length: last - first + 1 }, (_, index) => last - index);
  }, [min, max]);
  const selected = value?.slice(0, 10);
  const today = toDateKey(new Date());

  return (
    <Field {...field}>
      <Trigger label={field.label} text={value ? formatDate(value) : undefined} placeholder={placeholder} error={!!field.error} onPress={show} icon={<CalendarIcon size={17} color={colors.placeholder} />} />
      <Sheet open={open} onClose={() => setOpen(false)} title={field.label || placeholder}>
        <Row justify="space-between">
          <IconButton icon={ChevronLeft} label="Previous month" onPress={() => move(-1)} />
          <Button size="sm" variant="ghost" title={cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} iconRight={ChevronDown} onPress={() => setPickingYear((current) => !current)} />
          <IconButton icon={ChevronRight} label="Next month" onPress={() => move(1)} />
        </Row>
        {/* Six fixed rows: every month, and the year list, take the same height. */}
        <View style={{ height: 292 }}>
          {pickingYear ? (
            <FlatList data={years} numColumns={4} keyExtractor={String} columnWrapperStyle={{ gap: space.sm, marginBottom: space.sm }} renderItem={({ item }) => <Button flex size="sm" variant={item === cursor.getFullYear() ? 'solid' : 'outline'} title={String(item)} onPress={() => { setCursor((date) => new Date(item, date.getMonth(), 1)); setPickingYear(false); }} />} />
          ) : (
            <>
              <Row gap={0} style={{ height: 28 }}>{WEEKDAYS.map((day, index) => <Text key={index} size={11} weight="bold" color="muted" align="center" style={{ flex: 1 }}>{day}</Text>)}</Row>
              {monthGrid(cursor).map((week, row) => (
                <Row key={row} gap={0} style={{ height: 44 }}>
                  {week.map((day, column) => {
                    if (!day) return <View key={column} style={{ flex: 1 }} />;
                    const key = toDateKey(day);
                    const blocked = (!!min && key < min.slice(0, 10)) || (!!max && key > max.slice(0, 10));
                    const active = key === selected;
                    return (
                      <Pressable key={column} accessibilityRole="button" accessibilityLabel={formatDate(key)} accessibilityState={{ selected: active, disabled: blocked }} disabled={blocked} onPress={() => { onChange(key); setOpen(false); }} style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                        <View collapsable={false} style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: key === today ? 1 : 0, borderColor: colors.accent, backgroundColor: active ? '#9333EA' : 'transparent' }}>
                          <Text size={13.5} weight="semibold" color={active ? 'white' : blocked ? colors.placeholder : 'primary'} style={{ opacity: blocked ? 0.55 : 1 }}>{day.getDate()}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </Row>
              ))}
            </>
          )}
        </View>
        {value ? <Button variant="outline" title="Clear date" onPress={() => { onChange(''); setOpen(false); }} /> : null}
      </Sheet>
    </Field>
  );
}

export function SliderField({ value, onChange, min, max, step, display, minLabel, maxLabel, ...field }: Shell & { value: number; onChange: (value: number) => void; min: number; max: number; step: number; display: string; minLabel?: string; maxLabel?: string }) {
  const { colors } = useTheme();
  return (
    <Field {...field} right={<Text size={15} weight="extrabold" color="accent">{display}</Text>}>
      <Slider accessibilityLabel={field.label} style={{ width: '100%', height: 40 }} minimumValue={min} maximumValue={max} step={step} value={value} onValueChange={onChange} minimumTrackTintColor={colors.accent} maximumTrackTintColor={colors.borderStrong} thumbTintColor={colors.accent} />
      {minLabel || maxLabel ? <Row justify="space-between"><Text size={11} color="muted">{minLabel}</Text><Text size={11} color="muted">{maxLabel}</Text></Row> : null}
    </Field>
  );
}

export function Toggle({ label, description, value, onChange, disabled }: { label: string; description?: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Row gap={space.md} style={{ minHeight: 44 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text size={14} weight="semibold">{label}</Text>
        {description ? <Text size={12} color="muted">{description}</Text> : null}
      </View>
      <Switch accessibilityLabel={label} value={value} disabled={disabled} onValueChange={onChange} trackColor={{ true: colors.accent, false: colors.borderStrong }} thumbColor="#FFFFFF" ios_backgroundColor={colors.borderStrong} {...({ activeThumbColor: '#FFFFFF' } as object)} />
    </Row>
  );
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={() => onChange(!checked)} hitSlop={6} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', minHeight: 24 }}>
      <View style={{ width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: checked ? colors.accent : colors.borderStrong, backgroundColor: checked ? '#9333EA' : colors.card, alignItems: 'center', justifyContent: 'center' }}>
        {checked ? <Check size={13} color="#FFFFFF" strokeWidth={3.2} /> : null}
      </View>
      <Text size={13} color="secondary" style={{ flex: 1, minWidth: 0 }}>{label}</Text>
    </Pressable>
  );
}

export function Rating({ value, onChange, size = 28 }: { value: number; onChange?: (value: number) => void; size?: number }) {
  const { colors } = useTheme();
  return (
    <Row gap={onChange ? 6 : 2} accessibilityLabel={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= Math.round(value);
        const icon = <Star size={size} color={filled ? '#F59E0B' : colors.borderStrong} fill={filled ? '#F59E0B' : 'transparent'} />;
        return onChange ? <Pressable key={star} accessibilityRole="button" accessibilityLabel={`Rate ${star} out of 5`} accessibilityState={{ selected: star === value }} hitSlop={4} onPress={() => onChange(star)}>{icon}</Pressable> : <View key={star}>{icon}</View>;
      })}
    </Row>
  );
}
