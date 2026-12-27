import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { useTheme } from '@/theme';
import { Row, Text } from '@/ui';
import { formatDate, formatShortDate } from '@/utils/dates';
import { compactNumber } from '@/utils/text';
import type { Point } from './stats';

const HEIGHT = 150;
const PAD = 10;

/** One line, drawn to a real time scale. Touch or drag to read any point; the latest is shown otherwise. */
export function LineChart({ points, unit }: { points: Point[]; unit: string }) {
  const { colors, tones } = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const values = points.map((point) => point.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const first = points[0].time;
  const span = points[points.length - 1].time - first || 1;
  const x = (point: Point) => PAD + ((point.time - first) / span) * Math.max(0, width - PAD * 2);
  const y = (point: Point) => (high === low ? HEIGHT / 2 : PAD + (1 - (point.value - low) / (high - low)) * (HEIGHT - PAD * 2));
  const line = points.map((point, index) => `${index ? 'L' : 'M'}${x(point).toFixed(1)} ${y(point).toFixed(1)}`).join('');
  const active = points[picked !== null && picked < points.length ? picked : points.length - 1];
  const change = active.value - points[0].value;
  const pick = (position: number) => setPicked(points.reduce((best, point, index) => (Math.abs(x(point) - position) < Math.abs(x(points[best]) - position) ? index : best), 0));
  const stroke = tones.purple.solid;

  return (
    <View accessible accessibilityLabel={`${unit} from ${values[0].toLocaleString()} on ${formatDate(new Date(first))} to ${values[values.length - 1].toLocaleString()} on ${formatDate(new Date(points[points.length - 1].time))}`}>
      <Row justify="space-between" align="flex-end" style={{ marginBottom: 8 }}>
        <Text size={20} weight="extrabold">{active.value.toLocaleString('en-IN')}</Text>
        <Text size={12} color="muted">{`${formatDate(new Date(active.time))} · ${change >= 0 ? '+' : '−'}${compactNumber(Math.abs(change))}`}</Text>
      </Row>
      <View
        style={{ height: HEIGHT }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(event) => pick(event.nativeEvent.locationX)}
        onResponderMove={(event) => pick(event.nativeEvent.locationX)}
        onResponderRelease={() => setPicked(null)}
        onResponderTerminate={() => setPicked(null)}
      >
        {width ? (
          <Svg width={width} height={HEIGHT} pointerEvents="none">
            <Defs><LinearGradient id="area" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={stroke} stopOpacity={0.18} /><Stop offset="1" stopColor={stroke} stopOpacity={0} /></LinearGradient></Defs>
            {[PAD, HEIGHT / 2, HEIGHT - PAD].map((level) => <Line key={level} x1={0} x2={width} y1={level} y2={level} stroke={colors.border} strokeWidth={1} />)}
            <Path d={`${line}L${x(points[points.length - 1])} ${HEIGHT}L${x(points[0])} ${HEIGHT}Z`} fill="url(#area)" />
            <Path d={line} stroke={stroke} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {picked !== null ? <Line x1={x(active)} x2={x(active)} y1={0} y2={HEIGHT} stroke={colors.borderStrong} strokeWidth={1} /> : null}
            <Circle cx={x(active)} cy={y(active)} r={5} fill={stroke} stroke={colors.card} strokeWidth={2} />
          </Svg>
        ) : null}
      </View>
      <Row justify="space-between" style={{ marginTop: 6 }}><Text size={11.5} color="muted">{formatShortDate(new Date(first))}</Text><Text size={11.5} color="muted">{formatShortDate(new Date(points[points.length - 1].time))}</Text></Row>
    </View>
  );
}
