import React, { useState } from 'react';
import { BarChart3 } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { space, useTheme } from '@/theme';
import { Card, Row, SectionTitle, Text } from '@/ui';
import type { Month } from './overview';

const HEIGHT = 120;
/** Checked for colour-blind separation and contrast on both card backgrounds. */
const SERIES = { light: { pitches: '#7C3AED', hires: '#0891B2' }, dark: { pitches: '#8B5CF6', hires: '#0891B2' } };

/** Pitches and hires per month, side by side on one scale. Tap a month to read it. */
export function ActivityChart({ months }: { months: Month[] }) {
  const { colors, mode } = useTheme();
  const [picked, setPicked] = useState(months.length - 1);
  const palette = SERIES[mode];
  const top = Math.max(1, ...months.flatMap((month) => [month.pitches, month.hires]));
  const active = months[picked];
  const bar = (value: number, color: string) => <View style={{ width: 12, height: Math.max(value ? 4 : 2, (value / top) * HEIGHT), borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: value ? color : colors.border }} />;
  const legend = (label: string, value: number, color: string) => <Row gap={6}><View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} /><Text size={12.5} color="secondary">{label}</Text><Text size={14} weight="extrabold">{value}</Text></Row>;
  return (
    <Card>
      <SectionTitle icon={BarChart3} title="Activity" subtitle={`Last 6 months · showing ${active.label}`} />
      <Row gap={space.lg}>{legend('Pitches', active.pitches, palette.pitches)}{legend('Creators hired', active.hires, palette.hires)}</Row>
      <View style={{ flexDirection: 'row' }}>
        {months.map((month, index) => (
          <Pressable key={month.key} accessibilityRole="button" accessibilityState={{ selected: index === picked }} accessibilityLabel={`${month.label}: ${month.pitches} pitches, ${month.hires} creators hired`} onPress={() => setPicked(index)} style={{ flex: 1, alignItems: 'center', gap: 6, paddingTop: 8, borderRadius: 10, backgroundColor: index === picked ? colors.subtle : 'transparent' }}>
            <View style={{ height: HEIGHT, width: '100%', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 2, borderBottomWidth: 1, borderBottomColor: colors.borderStrong }}>{bar(month.pitches, palette.pitches)}{bar(month.hires, palette.hires)}</View>
            <Text size={11.5} weight="semibold" color={index === picked ? 'primary' : 'muted'} style={{ paddingBottom: 6 }}>{month.label}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}
