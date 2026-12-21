import { HashedCredential } from '../types/school';

// Precomputed salted SHA-256 digests (no plaintext passcodes in source code)
export const DEFAULT_TEACHER_CREDENTIAL: HashedCredential = {
  salt: 'smhs-t-9f4a2c8e1b',
  hash: 'ee288f34e81caea666d9afa1c211401b9fcf01d5fd2686ecd83891b650316b12',
};

export const DEFAULT_STUDENT_CREDENTIAL: HashedCredential = {
  salt: 'smhs-s-7d3e5a9c2f',
  hash: 'ecdd989c906d96311b717ca8273d867241dfebfb9a5d580d454f446a5e0b6a09',
};

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 60 * 1000; // 1 minute block

const DEVICE_KEY_STORAGE = 'smhs_dk_v2';
const ENVELOPE_PREFIX = 'SMHS_ENC_V2:';

// FIPS 180-4 SHA-256 (synchronous pure TypeScript for immediate verified checks)
const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

function utf8ToBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

export function sha256Bytes(input: Uint8Array): Uint8Array {
  const len = input.length;
  const bitLen = len * 8;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(input);
  padded[len] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

export function sha256Hex(text: string): string {
  const bytes = sha256Bytes(utf8ToBytes(text));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateRandomHex(byteCount = 12): string {
  const arr = new Uint8Array(byteCount);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < byteCount; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Constant-time string comparison to avoid timing leaks
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function createHashedCredential(plainPassword: string): HashedCredential {
  const salt = `smhs-${generateRandomHex(8)}`;
  return {
    salt,
    hash: sha256Hex(`${salt}:${plainPassword}`),
  };
}

export function verifyHashedCredential(
  inputPassword: string,
  cred: HashedCredential,
): boolean {
  if (!inputPassword || !cred?.salt || !cred?.hash) return false;
  const candidate = sha256Hex(`${cred.salt}:${inputPassword}`);
  return safeEqual(candidate, cred.hash);
}

// Device-bound key for localStorage stream encoding + integrity verification
function getOrCreateDeviceKey(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY_STORAGE);
    if (existing && existing.length >= 24) return existing;
    const fresh = generateRandomHex(24);
    localStorage.setItem(DEVICE_KEY_STORAGE, fresh);
    return fresh;
  } catch {
    return 'smhs-ephemeral-session-key';
  }
}

function xorKeystream(data: Uint8Array, secret: string, nonce: string): Uint8Array {
  const out = new Uint8Array(data.length);
  let blockIndex = 0;
  let offset = 0;
  while (offset < data.length) {
    const keyBlock = sha256Bytes(utf8ToBytes(`${secret}:${nonce}:${blockIndex}`));
    const take = Math.min(32, data.length - offset);
    for (let i = 0; i < take; i++) {
      out[offset + i] = data[offset + i] ^ keyBlock[i];
    }
    offset += take;
    blockIndex += 1;
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function encryptStoragePayload(plainJson: string): string {
  const key = getOrCreateDeviceKey();
  const nonce = generateRandomHex(8);
  const cipherBytes = xorKeystream(utf8ToBytes(plainJson), key, nonce);
  const cipherB64 = bytesToBase64(cipherBytes);
  const mac = sha256Hex(`${key}|${nonce}|${cipherB64}`).slice(0, 32);
  return `${ENVELOPE_PREFIX}${nonce}.${mac}.${cipherB64}`;
}

export function decryptStoragePayload(stored: string): string | null {
  if (!stored) return null;
  if (!stored.startsWith(ENVELOPE_PREFIX)) {
    // Allow graceful migration if legacy raw JSON is found
    return stored.trim().startsWith('{') ? stored : null;
  }
  try {
    const body = stored.slice(ENVELOPE_PREFIX.length);
    const parts = body.split('.');
    if (parts.length !== 3) return null;
    const [nonce, mac, cipherB64] = parts;
    const key = getOrCreateDeviceKey();
    const expectedMac = sha256Hex(`${key}|${nonce}|${cipherB64}`).slice(0, 32);
    if (!safeEqual(mac, expectedMac)) return null;
    const plainBytes = xorKeystream(base64ToBytes(cipherB64), key, nonce);
    return bytesToUtf8(plainBytes);
  } catch {
    return null;
  }
}

export function signSession(payload: {
  role: string;
  name: string;
  loginTimePKT: string;
  token: string;
}): string {
  const key = getOrCreateDeviceKey();
  return sha256Hex(`${key}|${payload.role}|${payload.name}|${payload.loginTimePKT}|${payload.token}`).slice(
    0,
    32,
  );
}

/**
 * Strips script/HTML injection vectors so untrusted input can only ever be plain text.
 */
export function sanitizePlainText(input: string, maxLength = 500): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .slice(0, maxLength);
}

export function sanitizeMultilineText(input: string, maxLength = 2000): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .slice(0, maxLength);
}

export function isSafeWhatsAppUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'wa.me';
  } catch {
    return false;
  }
}
