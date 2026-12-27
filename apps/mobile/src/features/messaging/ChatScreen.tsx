import React, { useCallback, useMemo, useRef } from 'react';
import { ArrowUpRight, MessageCircle } from 'lucide-react-native';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useMessaging } from '@/contexts/MessagingContext';
import { messageOf } from '@/services/api';
import type { MessageItem } from '@/services/messaging.service';
import { space, useTheme } from '@/theme';
import { CONTENT_MAX_WIDTH, EmptyState, ErrorState, GridBackground, IconButton, KeyboardArea, SkeletonCards, StackHeader } from '@/ui';
import { timeAgo } from '@/utils/dates';
import { Bubble, DayLabel } from './Bubble';
import { Composer } from './Composer';
import { chatRows, type ChatRow } from './messages';
import { PeerAvatar } from './PeerAvatar';
import { useChat } from './useChat';

export function ChatScreen({ conversationId }: { conversationId: string }) {
  const { colors } = useTheme();
  const { isBrand } = useAuth();
  const { conversations, presence } = useMessaging();
  const chat = useChat(conversationId);
  const { history } = chat;
  const conversation = conversations.find((item) => item.id === conversationId);
  const peer = conversation?.counterpart;
  const name = peer?.name || 'Chat';
  const state = peer ? presence[peer.userId] : undefined;
  const status = chat.typing ? 'Typing…' : !chat.connected ? 'Connecting…' : state?.online ? 'Online' : state?.lastSeen ? `Last seen ${timeAgo(state.lastSeen).toLowerCase()}` : conversation?.campaign?.title || ' ';
  const rows = useMemo(() => chatRows(chat.messages, chat.userId, chat.readUpTo), [chat.messages, chat.userId, chat.readUpTo]);

  // Rows keep their identity while the screen updates, so only changed bubbles are drawn again.
  const retry = useRef(chat.retry);
  React.useEffect(() => { retry.current = chat.retry; });
  const onRetry = useCallback((message: MessageItem) => retry.current(message), []);
  const renderItem = useCallback(({ item }: { item: ChatRow }) => (item.kind === 'day' ? <DayLabel label={item.label} /> : <Bubble row={item} onRetry={onRetry} />), [onRetry]);
  const campaignId = conversation?.campaign?.id;

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StackHeader
        title={name}
        subtitle={status}
        left={<PeerAvatar name={name} uri={peer?.avatarUrl} online={!!state?.online} size={40} />}
        right={campaignId ? <IconButton icon={ArrowUpRight} label="Open campaign" onPress={() => router.push(isBrand ? `/manage/${campaignId}` : `/campaign/${campaignId}`)} /> : undefined}
      />
      <View style={{ flex: 1 }}>
        <GridBackground />
        <KeyboardArea>
          {history.isPending ? <View style={{ flex: 1, padding: space.lg, gap: space.lg }}><SkeletonCards count={3} height={72} /></View>
            : history.isError && !rows.length ? <View style={{ flex: 1, padding: space.lg }}><ErrorState message={messageOf(history.error)} onRetry={() => void history.refetch()} /></View>
              : rows.length ? (
                <FlatList
                  inverted
                  data={rows}
                  keyExtractor={(row) => row.key}
                  renderItem={renderItem}
                  style={{ flex: 1 }}
                  contentContainerStyle={{ width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center', paddingHorizontal: space.lg, paddingVertical: space.md }}
                  // Reading older messages is not interrupted when a new one arrives.
                  maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: 80 }}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="interactive"
                  onEndReachedThreshold={0.4}
                  onEndReached={() => { if (history.hasNextPage && !history.isFetchingNextPage) void history.fetchNextPage(); }}
                  ListFooterComponent={<View style={{ height: 32, justifyContent: 'center' }}>{history.isFetchingNextPage ? <ActivityIndicator color={colors.accent} /> : null}</View>}
                />
              ) : <View style={{ flex: 1, padding: space.lg, justifyContent: 'center' }}><EmptyState icon={MessageCircle} title="Say hello" message={`This is the start of your chat with ${peer?.name || 'this person'}.`} /></View>}
          <Composer conversationId={conversationId} onSend={chat.send} onSent={chat.add} />
        </KeyboardArea>
      </View>
    </View>
  );
}
