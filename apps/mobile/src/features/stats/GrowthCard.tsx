import React, { useState } from 'react';
import { TrendingUp } from 'lucide-react-native';
import { View } from 'react-native';
import { useApi } from '@/lib/query';
import { SocialService, type SocialAccount } from '@/services/social.service';
import { Card, PlatformIcon, SectionTitle, Segmented, Skeleton, Text, TextLink } from '@/ui';
import { LineChart } from './LineChart';
import { followerHistory } from './stats';

const RANGES = [{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: '365', label: '1 year' }];

export function GrowthCard({ account }: { account: SocialAccount }) {
  const [range, setRange] = useState('90');
  const query = useApi(['account-analytics', account.id], () => SocialService.analytics(account.id));
  const history = query.data?.id === account.id ? followerHistory(query.data.performance, Number(range)) : null;
  return (
    <Card>
      <SectionTitle icon={TrendingUp} title="Follower growth" subtitle={account.handle || account.username || undefined} right={<PlatformIcon platform={account.platform} size={22} />} />
      <Segmented items={RANGES} value={range} onChange={setRange} />
      {/* Same height in every state, so the cards below stay where they are. */}
      <View style={{ height: 212, justifyContent: 'center' }}>
        {history && history.length > 1 ? <LineChart points={history} unit="Followers" />
          : history ? <Text size={13} color="muted" align="center">Growth appears here once Zerify has synced this account on at least two different days.</Text>
            : query.isError ? <View style={{ alignItems: 'center', gap: 6 }}><Text size={13} color="muted">The history could not be loaded.</Text><TextLink title="Try again" onPress={() => void query.refetch()} /></View>
              : <Skeleton height={190} round={14} />}
      </View>
    </Card>
  );
}
