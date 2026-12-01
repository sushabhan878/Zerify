import { cacheSession } from "./query-cache";

const profiles = new Map<string, { value: string; expiresAt: number }>();
const forbidden =
  /^(password|accessToken|refreshToken|paymentDetails|escrowSetup|bankAccount|accountNumber|taxId|upiId)$/i;
function safeProfile(value: any): any {
  if (Array.isArray(value)) return value.map(safeProfile);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !forbidden.test(key))
      .map(([key, item]) => [key, safeProfile(item)]),
  );
}

/** Temporary form data only. No private profiles are persisted in browser storage. */
export function readProfileCache(
  kind: "brand" | "influencer" | "social",
): string | null {
  if (typeof window === "undefined") return null;
  const key = `${cacheSession().scope}:${kind}`;
  const entry = profiles.get(key);
  if (!entry || entry.expiresAt <= Date.now()) {
    profiles.delete(key);
    return null;
  }
  return entry.value;
}

export function writeProfileCache(
  kind: "brand" | "influencer" | "social",
  value: string,
) {
  if (typeof window === "undefined") return;
  let data: any;
  let user: any;
  try {
    data = JSON.parse(value);
    user = JSON.parse(localStorage.getItem("zerify_user") || "null");
  } catch {
    return;
  }
  if (
    !data ||
    typeof data !== "object" ||
    !user?.id ||
    (data.userId && data.userId !== user.id)
  )
    return;
  if (
    Array.isArray(data) &&
    data.some((item) => item?.userId && item.userId !== user.id)
  )
    return;
  if (profiles.size >= 4) profiles.clear();
  profiles.set(`${cacheSession().scope}:${kind}`, {
    value: JSON.stringify(safeProfile(data)),
    expiresAt: Date.now() + 60_000,
  });
}

export function clearProfileCache() {
  profiles.clear();
}
