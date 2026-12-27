import React, { useState } from 'react';
import { Users } from 'lucide-react-native';
import { View } from 'react-native';
import type { SocialAccount } from '@/services/social.service';
import { Card, ProgressBar, Row, SectionTitle, Segmented, Stack, Text } from '@/ui';
import { audience } from './stats';

const KINDS = [{ value: 'age', label: 'Age' }, { value: 'gender', label: 'Gender' }, { value: 'country', label: 'Country' }, { value: 'city', label: 'City' }] as const;
type Kind = (typeof KINDS)[number]['value'];

export function AudienceCard({ accounts }: { accounts: SocialAccount[] }) {
  const [kind, setKind] = useState<Kind>('age');
  const slices = audience(accounts, kind);
  return (
    <Card>
      <SectionTitle icon={Users} title="Audience" subtitle="Reported by your connected platforms" />
      <Segmented<Kind> items={[...KINDS]} value={kind} onChange={setKind} />
      <View style={{ minHeight: 236, justifyContent: slices.length ? 'flex-start' : 'center' }}>
        {slices.length ? (
          <Stack gap={13}>
            {slices.map((slice) => (
              <Stack key={slice.label} gap={5}>
                <Row justify="space-between"><Text size={13} weight="semibold" lines={1} style={{ flex: 1 }}>{slice.label}</Text><Text size={13} weight="bold">{`${Math.round(slice.percent * 10) / 10}%`}</Text></Row>
                <ProgressBar value={slice.percent} height={8} />
              </Stack>
            ))}
          </Stack>
        ) : <Text size={13} color="muted" align="center">Your platforms have not shared this yet. Instagram, for example, needs a professional account with 100+ followers.</Text>}
      </View>
    </Card>
  );
}
