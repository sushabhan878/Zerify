import type { MessageItem } from '@/services/messaging.service';
import { chatRows, lastSequence, mergeMessages, pendingMessage, receive } from './messages';

const message = (id: string, sequenceNumber: number, extra: Partial<MessageItem> = {}): MessageItem =>
  ({ id, conversationId: 'c', senderId: 'me', sender: null, type: 'TEXT', content: id, sequenceNumber, createdAt: `2026-01-05T10:0${sequenceNumber}:00.000Z`, attachments: [], ...extra }) as MessageItem;

it('replaces the pending copy when the server confirms a message', () => {
  const pending = pendingMessage('c', 'me', 'hi', 'k1');
  const live = receive([pending], message('m1', 1, { clientMessageId: 'k1' }));
  expect(live).toHaveLength(1);
  expect(live[0]).toMatchObject({ id: 'm1', deliveryState: 'SENT' });
});

it('merges pages and live messages without repeats, in order', () => {
  const merged = mergeMessages([message('m2', 2), message('m1', 1, { clientMessageId: 'k1' })], [pendingMessage('c', 'me', 'hi', 'k1'), pendingMessage('c', 'me', 'new', 'k9'), message('m2', 2, { content: 'changed' })]);
  expect(merged.map((item) => item.id)).toEqual(['m1', 'm2', 'temp_k9']);
  expect(merged[1].content).toBe('changed');
  expect(lastSequence(merged)).toBe(2);
});

it('builds rows newest first, with one tail per run and correct read ticks', () => {
  const rows = chatRows([message('m1', 1), message('m2', 2), message('m3', 3, { senderId: 'them' })], 'me', 1);
  expect(rows.map((row) => row.kind)).toEqual(['message', 'message', 'message', 'day']);
  const byId = Object.fromEntries(rows.flatMap((row) => (row.kind === 'message' ? [[row.message.id, row]] : [])));
  expect(byId.m1).toMatchObject({ own: true, read: true, endsGroup: false });
  expect(byId.m2).toMatchObject({ own: true, read: false, endsGroup: true });
  expect(byId.m3).toMatchObject({ own: false });
});
