import React from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';
import { space } from '@/theme';
import { Badge, Card, IconTile, Row, Stack, Text } from '@/ui';
import { formatDate } from '@/utils/dates';
import { moneyStatus } from './money';

/** One movement of money. Direction is shown by sign and arrow, never by colour alone. */
export function MoneyRow({ title, detail, amount, out, date, status, problem }: { title: string; detail?: string | null; amount: string; out?: boolean; date?: string; status?: string | null; problem?: string | null }) {
  const state = moneyStatus(status);
  return (
    <Card gap={space.sm}>
      <Row gap={space.md}>
        <IconTile icon={out ? ArrowUpRight : ArrowDownLeft} tone={out ? 'purple' : 'emerald'} size={42} />
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}><Text size={14.5} weight="bold" lines={1}>{title}</Text><Text size={12} color="muted" lines={1}>{formatDate(date)}</Text></Stack>
        <Stack gap={4} style={{ alignItems: 'flex-end' }}><Text size={15.5} weight="extrabold">{`${out ? '−' : '+'} ${amount}`}</Text>{status ? <Badge size="sm" tone={state.tone}>{state.label}</Badge> : null}</Stack>
      </Row>
      {detail ? <Text size={12.5} color="secondary" lines={2}>{detail}</Text> : null}
      {problem ? <Text size={12.5} color="danger">{problem}</Text> : null}
    </Card>
  );
}
