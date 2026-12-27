import React, { useState } from 'react';
import { MessageCircle } from 'lucide-react-native';
import { router } from 'expo-router';
import { useCurrency } from '@/contexts/CurrencyContext';
import type { CampaignApplicationItem } from '@/services/application.service';
import { space } from '@/theme';
import { Avatar, Button, Card, IconButton, LinkRow, Notice, PlatformIcon, Row, Stack, StatCell, Text, TextLink } from '@/ui';
import { formatDate } from '@/utils/dates';
import { counterOf } from '../offers/offer';
import { applicationStatus, canWithdraw, latestOffer } from './application';

export function ApplicationCard({ application, onWithdraw, withdrawing, onMessage, messaging }: { application: CampaignApplicationItem; onWithdraw: () => void; withdrawing: boolean; onMessage: () => void; messaging: boolean }) {
  const { money } = useCurrency();
  const [open, setOpen] = useState(false);
  const campaign = application.campaign ?? {};
  const brand = campaign.brandProfile ?? {};
  const offer = latestOffer(application);
  const counter = offer?.status === 'PENDING' ? counterOf(offer) : null;
  const account = application.socialAccount;
  const idea = application.contentIdea && application.contentIdea !== application.applicationMessage ? application.contentIdea : '';
  return (
    <Card pill={counter ? { label: counter.by === 'BRAND' ? 'Brand countered' : 'Counter sent', tone: counter.by === 'BRAND' ? 'amber' : 'blue' } : applicationStatus(application.status)}>
      <Row gap={space.md}>
        <Avatar square uri={brand.logoUrl} name={brand.companyName} size={44} />
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Text size={12} weight="semibold" color="accent" lines={1}>{brand.companyName || 'Brand'}</Text>
          <Text size={15.5} weight="extrabold" lines={2}>{campaign.title || 'Campaign'}</Text>
        </Stack>
        <IconButton icon={MessageCircle} label="Message brand" disabled={messaging} onPress={onMessage} />
      </Row>
      <Row gap={space.sm}>
        <StatCell label="Your fee" value={Number(application.proposedAmount) > 0 ? money(application.proposedAmount, application.proposedCurrency) : 'Product only'} />
        <StatCell label="Sent" value={formatDate(application.submittedAt)} />
      </Row>
      {account ? <Row gap={6}><PlatformIcon platform={account.platform} size={16} /><Text size={12.5} color="muted" lines={1} style={{ flex: 1 }}>{account.handle || account.username}</Text></Row> : null}
      {counter ? <Notice tone={counter.by === 'BRAND' ? 'amber' : 'blue'}>{counter.by === 'BRAND' ? `The brand proposes ${money(counter.amount, counter.currency)}.${counter.notes ? ` “${counter.notes}”` : ''}` : `You proposed ${money(counter.amount, counter.currency)}. Waiting for the brand.`}</Notice> : null}
      {application.applicationMessage ? <Text size={13} color="secondary" lines={open ? undefined : 2}>{application.applicationMessage}</Text> : null}
      {open ? (
        <>
          {idea ? <Text size={13} color="secondary">{`Concept: ${idea}`}</Text> : null}
          {application.portfolioUrls?.map((url) => <LinkRow key={url} url={url} />)}
        </>
      ) : null}
      <Row justify="space-between">
        <TextLink title={open ? 'Show less' : 'Show full pitch'} onPress={() => setOpen((value) => !value)} />
        <TextLink title="View brief" onPress={() => router.push(`/campaign/${application.campaignId}`)} />
      </Row>
      {application.status === 'OFFER_ACCEPTED' ? <Button variant="success" title="Open workspace" onPress={() => router.navigate('/active')} />
        : offer?.status === 'PENDING' ? <Button title="Review offer" onPress={() => router.navigate('/invitations')} />
          : canWithdraw(application) ? <Button variant="outline" title="Withdraw application" loading={withdrawing} onPress={onWithdraw} /> : null}
    </Card>
  );
}
