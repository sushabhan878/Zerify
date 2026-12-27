import React, { useState } from 'react';
import { MessageCircle } from 'lucide-react-native';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useMessaging } from '@/contexts/MessagingContext';
import { useDebounced } from '@/hooks/useDebounced';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { MessagingService, type ConversationItem } from '@/services/messaging.service';
import { radius, space, useTheme } from '@/theme';
import { CountBadge, EmptyState, ErrorState, Notice, Row, Screen, SearchInput, SkeletonCards, Stack, Tabs, Text } from '@/ui';
import { chatTime } from '@/utils/dates';
import { tidySystemText } from '@/utils/text';
import { PeerAvatar } from './PeerAvatar';

type Filter = 'ALL' | 'UNREAD' | 'CAMPAIGNS';
const FILTERS: Record<Filter, (item: ConversationItem) => boolean> = { ALL: () => true, UNREAD: (item) => item.unreadCount > 0, CAMPAIGNS: (item) => !!item.campaign };
const preview = ({ lastMessage }: ConversationItem) => (!lastMessage ? 'No messages yet' : lastMessage.type === 'IMAGE' ? 'Photo' : lastMessage.type === 'FILE' ? 'File' : tidySystemText(lastMessage.content || ' '));

function ConversationRow({ item, online }: { item: ConversationItem; online: boolean }) {
  const { colors } = useTheme();
  const name = item.counterpart?.name || 'Zerify user';
  const unread = item.unreadCount > 0;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Chat with ${name}${unread ? `, ${item.unreadCount} unread` : ''}`} onPress={() => router.push(`/chat/${item.id}`)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: 1, borderColor: unread ? colors.accent : colors.border, backgroundColor: colors.card, opacity: pressed ? 0.8 : 1 })}>
      <PeerAvatar name={name} uri={item.counterpart?.avatarUrl} online={online} />
      <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
        <Row gap={space.sm}><Text size={14.5} weight="extrabold" lines={1} style={{ flex: 1 }}>{name}</Text><Text size={11.5} color="muted">{chatTime(item.lastMessageAt)}</Text></Row>
        <Text size={12} weight="semibold" color="accent" lines={1}>{item.campaign?.title || 'Direct message'}</Text>
        <Row gap={space.sm} style={{ height: 20 }}><Text size={13} weight={unread ? 'bold' : 'regular'} color={unread ? 'primary' : 'muted'} lines={1} style={{ flex: 1 }}>{preview(item)}</Text>{unread ? <CountBadge count={item.unreadCount} /> : null}</Row>
      </Stack>
    </Pressable>
  );
}

export function InboxScreen() {
  const { conversations, loading, error, refresh, presence, connectionStatus } = useMessaging();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [text, setText] = useState('');
  const query = useDebounced(text.trim(), 300);
  const search = useApi(['conversation-search', query], () => MessagingService.searchConversations(query), { enabled: !!query });
  const searching = !!text.trim();
  const list = searching ? (search.data?.items ?? []) : conversations;
  const shown = list.filter(FILTERS[filter]);
  const waiting = searching ? search.isPending || query !== text.trim() : loading;
  const failure = searching ? (search.data ? null : search.error) : error;
  const count = (key: Filter) => conversations.filter(FILTERS[key]).length;
  return (
    <Screen title="Your" highlight="Messages" subtitle="Chats with everyone you work with" onRefresh={refresh}>
      <Row><SearchInput value={text} onChangeText={setText} placeholder="Search people or campaigns" /></Row>
      <Tabs<Filter> items={[{ value: 'ALL', label: 'All', count: count('ALL') }, { value: 'UNREAD', label: 'Unread', count: count('UNREAD') }, { value: 'CAMPAIGNS', label: 'Campaigns', count: count('CAMPAIGNS') }]} value={filter} onChange={setFilter} />
      {connectionStatus === 'RECONNECTING' ? <Notice tone="amber">Reconnecting. New messages may take a moment to appear.</Notice> : null}
      {waiting && !shown.length ? <SkeletonCards count={5} height={86} />
        : failure ? <ErrorState message={messageOf(failure)} onRetry={() => void (searching ? search.refetch() : refresh())} />
          : shown.length ? <View style={{ gap: space.sm }}>{shown.map((item) => <ConversationRow key={item.id} item={item} online={!!item.counterpart && !!presence[item.counterpart.userId]?.online} />)}</View>
            : <EmptyState icon={MessageCircle} title={searching ? 'No chats found' : filter === 'UNREAD' ? 'You are all caught up' : 'No messages yet'} message={searching ? 'Try another name or campaign.' : filter === 'UNREAD' ? 'There are no unread messages.' : 'Chats start when you message someone from a campaign, pitch or profile.'} />}
    </Screen>
  );
}
