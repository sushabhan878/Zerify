import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useMessagingSocket, type ConnectionStatus } from '@/hooks/useMessagingSocket';
import { MessagingService, type ConversationItem, type Paginated } from '@/services/messaging.service';
import { useToast } from '@/ui';
import { tidySystemText } from '@/utils/text';
import { useAuth } from './AuthContext';

export interface PeerPresence { online: boolean; lastSeen: string | null }

interface MessagingContextValue {
  conversations: ConversationItem[];
  loading: boolean;
  error: Error | null;
  refresh: () => Promise<unknown>;
  totalUnread: number;
  presence: Record<string, PeerPresence>;
  connectionStatus: ConnectionStatus;
  on: (event: string, handler: (payload: any) => void) => () => void;
  emit: (event: string, payload?: unknown) => void;
  /** Tells the list which chat is open, so its messages count as read. */
  setActive: (conversationId: string | null) => void;
}

const MessagingContext = createContext<MessagingContextValue | null>(null);
const LIST_KEY = ['conversations'];

export const LOUD_ERRORS: Record<string, string> = {
  CONVERSATION_ACCESS_DENIED: 'You no longer have access to that conversation.',
  RATE_LIMITED: 'Slow down a moment — too many messages sent.',
  MESSAGE_TOO_LONG: 'That message is too long to send.',
  FILE_TOO_LARGE: 'That file is over the 25 MB limit.',
  FILE_TYPE_NOT_ALLOWED: 'That file type is not allowed.',
  ATTACHMENT_NOT_AVAILABLE: 'That attachment is not ready yet.',
};

/** Applies a `conversation:updated` event to the cached list. Returns null when the conversation is new to it. */
export function applyConversationUpdate(items: ConversationItem[], update: any, activeId: string | null): ConversationItem[] | null {
  const current = items.find((item) => item.id === update.conversationId);
  if (!current) return null;
  const unreadCount = current.id === activeId ? 0 : update.incrementUnread ? (current.unreadCount || 0) + 1 : (update.unreadCount ?? current.unreadCount);
  const next = { ...current, lastMessage: update.lastMessage ?? current.lastMessage, lastMessageAt: update.lastMessageAt ?? current.lastMessageAt, unreadCount };
  return [next, ...items.filter((item) => item !== current)];
}

const ECHO_MS = 8_000;

/** The server announces an action to both sides. The person who did it here has already been told. */
export const actedJustNow = (client: QueryClient, now = Date.now()) =>
  client.getMutationCache().getAll().some(({ state }) => (state.status === 'pending' || state.status === 'success') && now - state.submittedAt < ECHO_MS);

export function MessagingProvider({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const signedIn = status === 'signedIn';
  const [presence, setPresence] = useState<Record<string, PeerPresence>>({});
  const [presenceOwner, setPresenceOwner] = useState(user?.id);
  if (presenceOwner !== user?.id) { setPresenceOwner(user?.id); setPresence({}); }
  const active = useRef<string | null>(null);
  const { connectionStatus, on, emit } = useMessagingSocket(signedIn);
  const { data, error, isPending, refetch } = useQuery({ queryKey: LIST_KEY, queryFn: () => MessagingService.listConversations(), enabled: signedIn });
  const conversations = useMemo(() => data?.items ?? [], [data]);

  const update = useCallback((change: (items: ConversationItem[]) => ConversationItem[] | null) => {
    const page = queryClient.getQueryData<Paginated<ConversationItem>>(LIST_KEY);
    const items = page && change(page.items);
    if (page && items) queryClient.setQueryData(LIST_KEY, { ...page, items });
    else void queryClient.invalidateQueries({ queryKey: LIST_KEY });
  }, [queryClient]);

  const setActive = useCallback((id: string | null) => {
    active.current = id;
    if (id) update((items) => items.map((item) => (item.id === id ? { ...item, unreadCount: 0 } : item)));
  }, [update]);

  useEffect(() => {
    const offs = [
      on('conversation:updated', (event) => {
        if (!event?.conversationId) return;
        update((items) => applyConversationUpdate(items, event, active.current));
        // System messages announce offers, submissions and campaign changes made elsewhere.
        if (event.lastMessage?.type === 'SYSTEM') void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== LIST_KEY[0] });
      }),
      on('presence:update', (event) => {
        const users: any[] = Array.isArray(event?.users) ? event.users.filter((entry: any) => entry?.userId) : [];
        if (users.length) setPresence((previous) => ({ ...previous, ...Object.fromEntries(users.map((entry) => [entry.userId, { online: !!entry.online, lastSeen: entry.lastSeen ?? null }])) }));
      }),
      on('notification:new', (event) => {
        if (!event?.conversationId || event.conversationId === active.current) return;
        if (event.type === 'SYSTEM' && actedJustNow(queryClient)) return;
        toast.info(`${event.senderName ? `${event.senderName}: ` : ''}${event.type === 'SYSTEM' ? tidySystemText(event.preview) : event.preview || 'You have a new message.'}`);
      }),
      on('messaging:error', (event) => { if (LOUD_ERRORS[event?.code]) toast.error(LOUD_ERRORS[event.code]); }),
    ];
    return () => offs.forEach((off) => off());
  }, [on, update, toast, queryClient]);

  // The server only knows who is online while asked; joined ids change only when the list does.
  const peers = useMemo(() => Array.from(new Set(conversations.map((item) => item.counterpart?.userId).filter(Boolean))).sort().join(','), [conversations]);
  useEffect(() => {
    if (connectionStatus === 'CONNECTED' && peers) emit('presence:query', { userIds: peers.split(',') });
  }, [connectionStatus, peers, emit]);

  const connectedBefore = useRef(false);
  useEffect(() => {
    if (connectionStatus !== 'CONNECTED') return;
    if (connectedBefore.current) void refetch();
    connectedBefore.current = true;
  }, [connectionStatus, refetch]);

  useEffect(() => () => { connectedBefore.current = false; }, [user?.id]);

  const value = useMemo<MessagingContextValue>(() => ({
    conversations,
    loading: isPending,
    error: data ? null : error,
    refresh: refetch,
    totalUnread: conversations.reduce((sum, item) => sum + (item.unreadCount || 0), 0),
    presence,
    connectionStatus,
    on,
    emit,
    setActive,
  }), [conversations, isPending, data, error, refetch, presence, connectionStatus, on, emit, setActive]);
  return <MessagingContext.Provider value={value}>{children}</MessagingContext.Provider>;
}

export function useMessaging() {
  const context = useContext(MessagingContext);
  if (!context) throw new Error('useMessaging must be used inside MessagingProvider');
  return context;
}
