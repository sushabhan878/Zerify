import * as crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;

function getSecretKey(): Buffer {
  const secret =
    process.env.SOCIAL_ENCRYPTION_SECRET ||
    process.env.JWT_SECRET;
  if (!secret?.trim()) throw new Error('SOCIAL_ENCRYPTION_SECRET or JWT_SECRET must be configured');
  return crypto.createHash('sha256').update(secret).digest();
}

/**
 * Encrypts a raw OAuth token string using AES-256-GCM.
 */
export function encryptToken(text: string): string {
  if (!text) return '';
  const key = getSecretKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Format: iv_hex:authTag_hex:encrypted_hex
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts an encrypted token string using AES-256-GCM.
 */
export function decryptToken(encryptedText: string): string {
  if (!encryptedText) return '';
  const parts = encryptedText.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted token format');
  }

  const [ivHex, authTagHex, encryptedHex] = parts;
  const key = getSecretKey();
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const encrypted = Buffer.from(encryptedHex, 'hex');
  if (iv.length !== IV_LENGTH || authTag.length !== 16) {
    throw new Error('Invalid encrypted token parameters');
  }

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: 16 });
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}

/**
 * Generates a PKCE code_verifier and code_challenge (S256).
 */
export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');
  return { codeVerifier, codeChallenge };
}

/**
 * Generates an encrypted OAuth state token containing user context, timestamp, and optional extra payload.
 */
export function generateOAuthState(userId: string, extra?: Record<string, any>): string {
  const payload = JSON.stringify({
    userId,
    ...(extra || {}),
    ts: Date.now(),
    nonce: crypto.randomBytes(8).toString('hex'),
  });
  return encryptToken(payload);
}

/**
 * Verifies and parses an OAuth state token, returning userId, validity, and any extra payload data.
 */
export function verifyOAuthState<T = Record<string, any>>(
  state: string,
  maxAgeMs = 15 * 60 * 1000,
): { userId: string; isValid: boolean; data?: T } {
  if (!state || typeof state !== 'string') {
    return { userId: '', isValid: false };
  }
  try {
    const decrypted = decryptToken(state);
    const payload = JSON.parse(decrypted);

    if (!payload.userId || !payload.ts) {
      return { userId: '', isValid: false };
    }

    const age = Date.now() - payload.ts;
    if (age < 0 || age > maxAgeMs) {
      return { userId: payload.userId, isValid: false };
    }

    const { userId, ts, nonce, ...extra } = payload;
    return { userId, isValid: true, data: extra as T };
  } catch {
    return { userId: '', isValid: false };
  }
}

