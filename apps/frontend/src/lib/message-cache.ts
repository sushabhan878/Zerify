import type { MessageItem } from "@/services/messaging.service";
import { cacheSession } from "./query-cache";

const recent = new Map<string, { items: MessageItem[]; expiresAt: number }>();
const keyFor = (id: string) => `${cacheSession().scope}:${id}`;

/** Warm recent history only; reopening still checks access and reconciles with the server. */
export function readMessageCache(id: string): MessageItem[] {
  const key = keyFor(id);
  const entry = recent.get(key);
  if (!entry || entry.expiresAt <= Date.now()) {
    recent.delete(key);
    return [];
  }
  return JSON.parse(JSON.stringify(entry.items));
}

export function writeMessageCache(id: string, items: MessageItem[]) {
  if (items.some((item) => item.conversationId !== id)) return;
  const key = keyFor(id);
  recent.delete(key);
  if (!items.length) return;
  if (recent.size >= 20) recent.delete(recent.keys().next().value!);
  recent.set(key, {
    items: JSON.parse(
      JSON.stringify(
        items.filter((item) => !item.id.startsWith("temp_")).slice(-50),
      ),
    ),
    expiresAt: Date.now() + 60_000,
  });
}

export function forgetMessageCache(id: string) {
  recent.delete(keyFor(id));
}
export function clearMessageCache() {
  recent.clear();
}
