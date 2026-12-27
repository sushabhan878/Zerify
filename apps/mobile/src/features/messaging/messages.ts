import type { MessageItem } from '@/services/messaging.service';
import { dayLabel, toDateKey } from '@/utils/dates';

export const MAX_MESSAGE = 10_000;
/** A message without a place yet always sorts last. */
const LAST = Number.MAX_SAFE_INTEGER;
const isPending = (message: MessageItem) => message.id.startsWith('temp_');

export const newClientId = () => `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

export const pendingMessage = (conversationId: string, senderId: string, content: string, clientMessageId: string): MessageItem => ({
  id: `temp_${clientMessageId}`, conversationId, senderId, sender: null, type: 'TEXT', content, clientMessageId, sequenceNumber: LAST, createdAt: new Date().toISOString(), attachments: [], deliveryState: 'SENDING',
});

/** Loaded pages plus what arrived since, in order and without repeats. */
export function mergeMessages(history: MessageItem[], live: MessageItem[]): MessageItem[] {
  const byId = new Map(history.map((message) => [message.id, message]));
  const known = new Set(history.map((message) => message.clientMessageId).filter(Boolean));
  for (const message of live) {
    if (byId.has(message.id)) byId.set(message.id, { ...byId.get(message.id)!, ...message });
    else if (!message.clientMessageId || !known.has(message.clientMessageId)) byId.set(message.id, message);
  }
  return [...byId.values()].sort((a, b) => a.sequenceNumber - b.sequenceNumber || a.createdAt.localeCompare(b.createdAt));
}

/** Adds a message from the server; it takes the place of the copy shown while it was being sent. */
export function receive(live: MessageItem[], message: MessageItem): MessageItem[] {
  const same = (item: MessageItem) => item.id === message.id || (!!message.clientMessageId && item.clientMessageId === message.clientMessageId);
  return live.some(same) ? live.map((item) => (same(item) ? { ...item, ...message, deliveryState: 'SENT' } : item)) : [...live, message];
}

export const patchMessage = (live: MessageItem[], clientMessageId: string, patch: Partial<MessageItem>) => live.map((item) => (item.clientMessageId === clientMessageId ? { ...item, ...patch } : item));

export const lastSequence = (messages: MessageItem[]) => messages.reduce((max, message) => (isPending(message) ? max : Math.max(max, message.sequenceNumber || 0)), 0);

export type ChatRow = { kind: 'day'; key: string; label: string } | { kind: 'message'; key: string; message: MessageItem; own: boolean; endsGroup: boolean; read: boolean };
const GROUP_MS = 5 * 60_000;

/** Rows for an upside-down list: newest first, a label above each day, and one tail per run of messages from the same person. */
export function chatRows(messages: MessageItem[], userId: string | undefined, readUpTo: number): ChatRow[] {
  const rows: ChatRow[] = [];
  messages.forEach((message, index) => {
    const day = toDateKey(new Date(message.createdAt));
    const next = messages[index + 1];
    if (!index || day !== toDateKey(new Date(messages[index - 1].createdAt))) rows.push({ kind: 'day', key: `day-${day}-${message.id}`, label: dayLabel(message.createdAt) });
    const endsGroup = !next || next.senderId !== message.senderId || next.type === 'SYSTEM' || Date.parse(next.createdAt) - Date.parse(message.createdAt) > GROUP_MS;
    rows.push({ kind: 'message', key: message.clientMessageId || message.id, message, own: !!userId && message.senderId === userId, endsGroup, read: !isPending(message) && message.sequenceNumber <= readUpTo });
  });
  return rows.reverse();
}
