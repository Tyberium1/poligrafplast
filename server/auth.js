import crypto from 'node:crypto';
import { config } from './config.js';

// Memory-hard password hashing using Node.js native scrypt (resistant to GPU/ASIC brute-force)
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64, SCRYPT_PARAMS).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, stored) {
  if (!stored || typeof stored !== 'string') return { valid: false, needsRehash: false };

  // Modern scrypt format
  if (stored.startsWith('scrypt$')) {
    const parts = stored.split('$');
    if (parts.length !== 3) return { valid: false, needsRehash: false };
    const [, salt, originalHash] = parts;
    const derived = crypto.scryptSync(String(password), salt, 64, SCRYPT_PARAMS);
    const original = Buffer.from(originalHash, 'hex');
    if (derived.length !== original.length) return { valid: false, needsRehash: false };
    return { valid: crypto.timingSafeEqual(derived, original), needsRehash: false };
  }

  // Transparent migration from legacy PBKDF2 format (salt:hash)
  if (stored.includes(':')) {
    const [salt, originalHash] = stored.split(':');
    const derived = crypto.pbkdf2Sync(String(password), salt, 100000, 64, 'sha512');
    const original = Buffer.from(originalHash, 'hex');
    if (derived.length !== original.length) return { valid: false, needsRehash: false };
    const valid = crypto.timingSafeEqual(derived, original);
    return { valid, needsRehash: valid };
  }

  return { valid: false, needsRehash: false };
}

export function validatePasswordStrength(password) {
  const pw = String(password || '');
  if (pw.length < 10) {
    return 'Пароль має містити щонайменше 10 символів';
  }
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw)) {
    return 'Пароль має містити великі та малі літери і цифри';
  }
  return null;
}

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export function signSessionToken(payload) {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = base64url(
    JSON.stringify({
      ...payload,
      jti: crypto.randomBytes(16).toString('hex'),
      iat: now,
      exp: now + config.sessionTtlSeconds,
    })
  );
  const signature = crypto
    .createHmac('sha256', config.jwtSecret)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${body}.${signature}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', config.jwtSecret)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const padded = body.replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
    if (!json.exp || json.exp < Math.floor(Date.now() / 1000)) return null;
    return json;
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      cookies[k] = decodeURIComponent(v);
    } catch {
      cookies[k] = v;
    }
  }
  return cookies;
}

export function isRequestSecure(req) {
  return Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
}

export function setSessionCookie(req, res, token) {
  const secure = isRequestSecure(req) || config.forceHttps || config.isProd;
  const parts = [
    `${config.cookieName}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${config.sessionTtlSeconds}`,
  ];
  if (secure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req, res) {
  const secure = isRequestSecure(req) || config.forceHttps || config.isProd;
  const parts = [
    `${config.cookieName}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=0',
  ];
  if (secure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}
