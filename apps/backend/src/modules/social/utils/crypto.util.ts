import * as crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;

export function requireSocialEncryptionSecret(): string {
  const secret = process.env.SOCIAL_ENCRYPTION_SECRET;
  if (!secret?.trim()) throw new Error('SOCIAL_ENCRYPTION_SECRET must be configured');
  if (secret === process.env.JWT_SECRET) {
    throw new Error('SOCIAL_ENCRYPTION_SECRET must differ from JWT_SECRET');
  }
  return secret;
}

function getSecretKey(secret: string): Buffer {
  return crypto.createHash('sha256').update(secret).digest();
}

type EncryptionPurpose = 'token' | 'state';

export function encryptToken(text: string, purpose: EncryptionPurpose = 'token'): string {
  if (!text) return '';
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getSecretKey(requireSocialEncryptionSecret()), iv);
  cipher.setAAD(Buffer.from('social:v2:' + purpose));
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return ['v2', iv.toString('hex'), cipher.getAuthTag().toString('hex'), encrypted.toString('hex')].join(':');
}

export function decryptToken(encryptedText: string, purpose: EncryptionPurpose = 'token'): string {
  if (!encryptedText) return '';
  const parts = encryptedText.split(':');
  const versioned = parts.length === 4 && parts[0] === 'v2';
  if (!versioned && parts.length !== 3) throw new Error('Invalid encrypted token format');
  const [ivHex, authTagHex, encryptedHex] = versioned ? parts.slice(1) : parts;
  if (![ivHex, authTagHex, encryptedHex].every((hex) => /^(?:[a-f0-9]{2})+$/i.test(hex))) {
    throw new Error('Invalid encrypted token format');
  }
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const encrypted = Buffer.from(encryptedHex, 'hex');
  if (iv.length !== IV_LENGTH || authTag.length !== 16) {
    throw new Error('Invalid encrypted token parameters');
  }
  const current = requireSocialEncryptionSecret();
  const previous = process.env.SOCIAL_PREVIOUS_ENCRYPTION_SECRET;
  for (const secret of new Set(previous?.trim() ? [current, previous] : [current])) {
    try {
      const decipher = crypto.createDecipheriv(ALGORITHM, getSecretKey(secret), iv, { authTagLength: 16 });
      if (versioned) decipher.setAAD(Buffer.from('social:v2:' + purpose));
      decipher.setAuthTag(authTag);
      return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
    } catch {
      // An older ciphertext may still be encrypted with the previous key.
    }
  }
  throw new Error('Unable to authenticate encrypted social data');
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
  return encryptToken(payload, 'state');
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
    const decrypted = decryptToken(state, 'state');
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

