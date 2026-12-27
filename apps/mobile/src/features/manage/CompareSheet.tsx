import React from 'react';
import { View } from 'react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import type { CampaignApplicationItem } from '@/services/application.service';
import { radius, space, useTheme } from '@/theme';
import { Avatar, Button, Label, Row, Sheet, Stack, Text } from '@/ui';
import { compactNumber } from '@/utils/text';
import { applicantOf, pitchState } from './applicant';

/** Two or three creators side by side, one fact per row, so nothing has to scroll sideways. */
export function CompareSheet({ applications, open, onClose }: { applications: CampaignApplicationItem[]; open: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const { money } = useCurrency();
  const people = applications.map((application) => ({ application, ...applicantOf(application), state: pitchState(application) }));
  const rows: { label: string; value: (person: (typeof people)[number]) => string }[] = [
    { label: 'Proposed fee', value: ({ application }) => (Number(application.proposedAmount) > 0 ? money(application.proposedAmount, application.proposedCurrency) : 'Flexible') },
    { label: 'Followers', value: ({ followers }) => (followers ? compactNumber(followers) : '—') },
    { label: 'Engagement', value: ({ engagement }) => (engagement ? `${engagement.toFixed(1)}%` : '—') },
    { label: 'Match', value: ({ application }) => (application.matchSnapshot?.score ? `${Math.round(application.matchSnapshot.score)}%` : '—') },
    { label: 'Niches', value: ({ niches }) => niches.slice(0, 2).join(', ') || '—' },
    { label: 'Location', value: ({ location }) => location || '—' },
    { label: 'Status', value: ({ state }) => state.pill.label },
  ];
  return (
    <Sheet open={open} onClose={onClose} tall title="Compare creators" footer={<Button flex variant="outline" title="Close" onPress={onClose} />}>
      <Row gap={space.sm} align="flex-start">
        {people.map((person) => <Stack key={person.application.id} gap={6} style={{ flex: 1, minWidth: 0, alignItems: 'center' }}><Avatar uri={person.avatarUrl} name={person.name} size={48} /><Text size={13} weight="bold" align="center" lines={2}>{person.name}</Text></Stack>)}
      </Row>
      {rows.map((row) => (
        <Stack key={row.label} gap={6}>
          <Label align="center">{row.label}</Label>
          <Row gap={space.sm} align="stretch">
            {people.map((person) => <View key={person.application.id} style={{ flex: 1, minWidth: 0, justifyContent: 'center', padding: 10, borderRadius: radius.md, backgroundColor: colors.subtle }}><Text size={13} weight="semibold" align="center">{row.value(person)}</Text></View>)}
          </Row>
        </Stack>
      ))}
    </Sheet>
  );
}
