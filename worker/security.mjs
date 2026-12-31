const SHORT_ID_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const SHORT_ID_LENGTH = 8;

export const MAX_PAYLOAD_BYTES = 512 * 1024;
export const ONE_YEAR_SECONDS = 31536000;

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
};

const ALLOWED_SHARE_ORIGINS = new Set([
  'https://kalkulus.org',
  'https://www.kalkulus.org',
]);

const SHARE_RATE_LIMIT_WINDOW_MS = 60_000;
const SHARE_RATE_LIMIT_MAX_REQUESTS = 20;
const shareRateLimitStore = new Map();

export function isAllowedShareOrigin(originHeader) {
  if (!originHeader) return false;
  if (ALLOWED_SHARE_ORIGINS.has(originHeader)) return true;
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(originHeader);
}

export function checkShareRateLimit(clientKey, now = Date.now()) {
  if (shareRateLimitStore.size > 2000) {
    for (const [k, entry] of shareRateLimitStore.entries()) {
      if (now >= entry.resetAt) shareRateLimitStore.delete(k);
    }
  }
  const current = shareRateLimitStore.get(clientKey);
  if (!current || now >= current.resetAt) {
    shareRateLimitStore.set(clientKey, { count: 1, resetAt: now + SHARE_RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (current.count >= SHARE_RATE_LIMIT_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function decodeBase64ToBytes(b64) {
  try {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export async function readStreamWithByteLimit(stream, maxBytes) {
  if (!stream) return '';
  const reader = stream.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8').decode(merged);
}

export function generateShortId() {
  const bytes = new Uint8Array(SHORT_ID_LENGTH);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += SHORT_ID_ALPHABET[bytes[i] % SHORT_ID_ALPHABET.length];
  }
  return out;
}

export function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeHtmlAttr(str) {
  return escapeXml(str);
}

export function safeColor(color) {
  return /^#[0-9a-fA-F]{3,8}$/.test(String(color ?? '')) ? color : '#090A0F';
}

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}
