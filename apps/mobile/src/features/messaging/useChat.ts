import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { AppState } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { LOUD_ERRORS, useMessaging } from '@/contexts/MessagingContext';
import { MessagingService, type MessageItem } from '@/services/messaging.service';
import { useToast } from '@/ui';
import { lastSequence, mergeMessages, newClientId, patchMessage, pendingMessage, receive } from './messages';

/** How long to wait for the live connection to confirm a message before sending it the ordinary way. */
const ACK_MS = 6000;
const TYPING_MS = 6000;

export function useChat(conversationId: string) {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { on, emit, setActive, connectionStatus } = useMessaging();
  const connected = connectionStatus === 'CONNECTED';
  const [live, setLive] = useState<MessageItem[]>([]);
  const [typing, setTyping] = useState(false);
  const [readLive, setReadLive] = useState(0);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const history = useInfiniteQuery({
    queryKey: ['messages', conversationId],
    queryFn: ({ pageParam }) => MessagingService.getMessages(conversationId, pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (page) => (page.hasMore && typeof page.nextCursor === 'number' ? page.nextCursor : undefined),
    refetchOnMount: 'always',
  });
  const details = useQuery({ queryKey: ['conversation', conversationId], queryFn: () => MessagingService.getConversation(conversationId), refetchOnMount: 'always' });
  const messages = useMemo(() => mergeMessages((history.data?.pages ?? []).flatMap((page) => page.items), live), [history.data, live]);
  const peer = details.data?.participants?.find((person) => person.userId !== user?.id);
  const seen = messages.find((message) => message.id === peer?.lastReadMessageId)?.sequenceNumber ?? 0;

  const last = lastSequence(messages);
  const latest = useRef({ last, connected });
  useEffect(() => { latest.current = { last, connected }; });

  const settle = useCallback((id: string) => { clearTimeout(timers.current.get(id)); timers.current.delete(id); }, []);
  useEffect(() => { const pending = timers.current; return () => pending.forEach(clearTimeout); }, []);

  // While the chat is on screen its messages count as read. Coming back also fetches what was missed.
  useFocusEffect(useCallback(() => {
    const join = () => {
      emit('conversation:join', { conversationId });
      emit('message:read', { conversationId });
      if (latest.current.last) emit('sync:missed', { conversationId, afterSequence: latest.current.last });
    };
    setActive(conversationId);
    if (latest.current.connected) join();
    void MessagingService.markRead(conversationId).then(() => queryClient.invalidateQueries({ queryKey: ['conversations'] }), () => undefined);
    const off = on('connected', join);
    return () => { off(); emit('conversation:leave', { conversationId }); setActive(null); };
  }, [conversationId, emit, on, setActive, queryClient]));

  useEffect(() => {
    let typingTimer: ReturnType<typeof setTimeout> | undefined;
    const mine = (event: any) => event?.conversationId === conversationId;
    const offs = [
      on('message:new', (event) => {
        const message: MessageItem | undefined = event?.message;
        if (!message || !mine(message)) return;
        if (message.clientMessageId) settle(message.clientMessageId);
        setLive((list) => receive(list, message));
        if (message.senderId !== user?.id) { setTyping(false); if (AppState.currentState === 'active') emit('message:read', { conversationId }); }
      }),
      on('message:ack', (event) => {
        if (!event?.clientMessageId || !timers.current.has(event.clientMessageId)) return;
        settle(event.clientMessageId);
        setLive((list) => patchMessage(list, event.clientMessageId, { id: event.messageId, sequenceNumber: event.sequenceNumber, deliveryState: 'SENT' }));
      }),
      on('message:failed', (event) => {
        if (!event?.clientMessageId || !timers.current.has(event.clientMessageId)) return;
        settle(event.clientMessageId);
        setLive((list) => patchMessage(list, event.clientMessageId, { deliveryState: 'FAILED' }));
        if (LOUD_ERRORS[event.code]) toast.error(LOUD_ERRORS[event.code]);
      }),
      on('message:read', (event) => { if (mine(event) && event.userId !== user?.id) setReadLive(latest.current.last); }),
      on('typing:start', (event) => {
        if (!mine(event) || event.userId === user?.id) return;
        setTyping(true);
        clearTimeout(typingTimer);
        // The “stopped” signal can get lost, so the note also goes away by itself.
        typingTimer = setTimeout(() => setTyping(false), TYPING_MS);
      }),
      on('typing:stop', (event) => { if (mine(event) && event.userId !== user?.id) setTyping(false); }),
      on('sync:result', (event) => { if (mine(event)) setLive((list) => (event.messages ?? []).reduce(receive, list)); }),
    ];
    return () => { clearTimeout(typingTimer); offs.forEach((off) => off()); };
  }, [on, emit, conversationId, user?.id, settle, toast]);

  const deliver = (content: string, clientMessageId: string) => {
    // The same id is used both ways, so the server never stores the message twice.
    const viaHttp = () => {
      timers.current.delete(clientMessageId);
      MessagingService.sendMessage(conversationId, { content, clientMessageId }).then(
        ({ message }) => { setLive((list) => receive(list, message)); void queryClient.invalidateQueries({ queryKey: ['conversations'] }); },
        () => setLive((list) => patchMessage(list, clientMessageId, { deliveryState: 'FAILED' })),
      );
    };
    if (!connected) return viaHttp();
    timers.current.set(clientMessageId, setTimeout(viaHttp, ACK_MS));
    emit('message:send', { conversationId, content, clientMessageId });
  };
  const send = (text: string) => {
    const content = text.trim();
    if (!content || !user) return;
    const clientMessageId = newClientId();
    setLive((list) => [...list, pendingMessage(conversationId, user.id, content, clientMessageId)]);
    deliver(content, clientMessageId);
  };
  const retry = (message: MessageItem) => {
    if (!message.clientMessageId || !message.content) return;
    setLive((list) => patchMessage(list, message.clientMessageId!, { deliveryState: 'SENDING' }));
    deliver(message.content, message.clientMessageId);
  };
  const add = useCallback((message: MessageItem) => { setLive((list) => receive(list, message)); void queryClient.invalidateQueries({ queryKey: ['conversations'] }); }, [queryClient]);

  return { messages, history, typing, connected, readUpTo: Math.max(seen, readLive), userId: user?.id, send, retry, add };
}
