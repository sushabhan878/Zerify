import React, { useEffect, useRef } from 'react';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { radius, space, useTheme } from '@/theme';
import { Text } from './Text';

export function Chip({ label, selected, onPress, icon: Icon, left, disabled }: { label: string; selected?: boolean; onPress?: () => void; icon?: LucideIcon; left?: React.ReactNode; disabled?: boolean }) {
  const { colors, tones } = useTheme();
  const color = selected ? tones.purple.text : colors.textSecondary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 36,
        maxWidth: '100%',
        paddingHorizontal: 13,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: selected ? colors.accent : colors.border,
        backgroundColor: selected ? tones.purple.bg : colors.card,
        opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
      })}
    >
      {left}
      {Icon ? <Icon size={14} color={color} /> : null}
      {/* Same weight in both states: a bolder selected label would resize the chip. */}
      <Text size={12.5} weight="semibold" color={color} lines={1} style={{ flexShrink: 1 }}>{label}</Text>
    </Pressable>
  );
}

export interface Option<T extends string = string> { value: T; label: string; description?: string; disabled?: boolean }

/** Wrapping multi- or single-select chips. */
export function ChipGroup({ options, selected, onToggle }: { options: (string | Option)[]; selected: string[]; onToggle: (value: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {options.map((option) => {
        const item = typeof option === 'string' ? { value: option, label: option } : option;
        return <Chip key={item.value} label={item.label} selected={selected.includes(item.value)} disabled={'disabled' in item ? item.disabled : false} onPress={() => onToggle(item.value)} />;
      })}
    </View>
  );
}

export interface TabItem<T extends string = string> { value: T; label: string; count?: number }

/** Horizontally scrolling tabs. The active tab is scrolled into view. */
export function Tabs<T extends string>({ items, value, onChange }: { items: TabItem<T>[]; value: T; onChange: (value: T) => void }) {
  const { colors } = useTheme();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const positions = useRef<Record<string, number>>({});
  useEffect(() => {
    const x = positions.current[value];
    if (x !== undefined) scroll.current?.scrollTo({ x: Math.max(0, x - 48), animated: true });
  }, [value]);
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -space.lg }} contentContainerStyle={{ gap: 6, paddingHorizontal: space.lg }} accessibilityRole="tablist">
      {items.map((item) => {
        const active = item.value === value;
        return (
          <Pressable
            key={item.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onLayout={(event) => {
              const { x } = event.nativeEvent.layout;
              positions.current[item.value] = x;
              // A page opened on a later tab starts with that tab in view.
              if (active) scroll.current?.scrollTo({ x: Math.max(0, x - 48), animated: false });
            }}
            onPress={() => onChange(item.value)}
            style={({ pressed }) => ({ height: 38, paddingHorizontal: 14, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderColor: active ? colors.accent : colors.border, backgroundColor: active ? '#9333EA' : colors.card, opacity: pressed ? 0.8 : 1 })}
          >
            <Text size={12.5} weight="bold" color={active ? 'white' : 'secondary'}>{item.label}</Text>
            {item.count === undefined ? null : (
              <View style={{ minWidth: 20, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? 'rgba(255,255,255,0.22)' : colors.muted }}>
                <Text size={10.5} weight="extrabold" color={active ? 'white' : 'muted'} style={{ lineHeight: 14 }}>{item.count}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Equal-width switch between two to four options. */
export function Segmented<T extends string>({ items, value, onChange }: { items: { value: T; label: string; icon?: LucideIcon }[]; value: T; onChange: (value: T) => void }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', padding: 4, gap: 2, borderRadius: radius.md, backgroundColor: colors.muted }}>
      {items.map(({ value: itemValue, label, icon: Icon }) => {
        const active = itemValue === value;
        return (
          <Pressable key={itemValue} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => onChange(itemValue)} style={{ flex: 1, minWidth: 0, height: 36, paddingHorizontal: 2, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: active ? colors.card : 'transparent' }}>
            {Icon ? <Icon size={14} color={active ? colors.accentText : colors.textMuted} /> : null}
            <Text size={12.5} weight="bold" lines={1} color={active ? 'accent' : 'muted'} style={{ flexShrink: 1 }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
