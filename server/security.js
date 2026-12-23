import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}
const securityLogFile = path.join(logsDir, 'security.log');

// ==================== CLIENT IP & AUDIT LOGGER ====================

export function getClientIp(req) {
  const raw = req.headers['x-forwarded-for']
    ? String(req.headers['x-forwarded-for']).split(',')[0].trim()
    : req.ip || req.socket?.remoteAddress || 'unknown';
  return raw.replace(/^::ffff:/, '');
}

export function logSecurityEvent(db, req, eventType, severity, details = '') {
  const ip = req ? getClientIp(req) : 'system';
  const ua = req ? String(req.headers['user-agent'] || '').slice(0, 220) : 'system';
  const reqPath = req ? String(req.originalUrl || req.path || '').slice(0, 220) : '';
  const safeDetails = String(details || '').slice(0, 500);

  try {
    db.prepare(
      `INSERT INTO security_audit_logs (event_type, severity, ip, path, user_agent, details)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(eventType, severity, ip, reqPath, ua, safeDetails);
  } catch {
    // never crash request on audit write failure
  }

  try {
    const line = JSON.stringify({
      ts: new Date().toISOString(),
      event: eventType,
      severity,
      ip,
      path: reqPath,
      details: safeDetails,
    });
    fs.appendFileSync(securityLogFile, line + '\n', { mode: 0o600 });
  } catch {
    // ignore file write issues
  }
}

// ==================== BLOCK SENSITIVE FILES & BACKUPS ====================

const BLOCKED_PATH_PATTERNS = [
  /(^|\/)\.(env|git|htaccess|htpasswd|DS_Store|npmrc|ssh)/i,
  /\.(db|db-wal|db-shm|sqlite|sqlite3|sql|bak|backup|old|orig|save|swp|log|pem|key|crt|p12|pfx|zip|rar|tar|gz|7z|map|ini|conf)$/i,
  /^\/(server|node_modules|deploy|data|logs|certs|backup|backups|wp-admin|wp-login|phpmyadmin|cgi-bin)(\/|$)/i,
  /(\.\.|%2e%2e|%00)/i,
];

export function blockSensitiveFiles(db) {
  return (req, res, next) => {
    let decoded = req.path;
    try {
      decoded = decodeURIComponent(req.path);
    } catch {
      logSecurityEvent(db, req, 'SUSPICIOUS_PATH_PROBE', 'high', 'Malformed URI encoding');
      return res.status(400).json({ error: 'Invalid request path' });
    }

    const full = `${decoded} ${req.originalUrl || ''}`;
    for (const pattern of BLOCKED_PATH_PATTERNS) {
      if (pattern.test(decoded) || pattern.test(full)) {
        logSecurityEvent(db, req, 'SUSPICIOUS_PATH_PROBE', 'high', `Blocked probe: ${decoded}`);
        return res.status(404).type('text/plain').send('Not Found');
      }
    }
    next();
  };
}

// ==================== SECURITY HEADERS & STRICT CSP ====================

export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

  // Strict CSP: NO unsafe-inline scripts, NO object/embed, NO framing
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; ')
  );

  if (req.secure || req.headers['x-forwarded-proto'] === 'https' || config.forceHttps) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  if (
    req.path.startsWith('/api/admin') ||
    req.path.startsWith('/admin') ||
    req.path.startsWith('/pp-manage-9x4k')
  ) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }

  next();
}

// ==================== STRICT CSRF ORIGIN GUARD ====================

export function csrfGuard(db) {
  const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();

    const origin = req.headers.origin;
    const referer = req.headers.referer;
    const host = req.headers.host;

    const allowedSet = new Set(config.allowedOrigins);
    if (host) {
      allowedSet.add(`http://${host}`);
      allowedSet.add(`https://${host}`);
    }

    if (origin) {
      if (!allowedSet.has(origin)) {
        logSecurityEvent(db, req, 'CSRF_BLOCKED', 'high', `Disallowed Origin: ${origin}`);
        return res.status(403).json({ error: 'Заборонений крос-сайтовий запит (CSRF)' });
      }
    } else if (referer) {
      try {
        const refOrigin = new URL(referer).origin;
        if (!allowedSet.has(refOrigin)) {
          logSecurityEvent(db, req, 'CSRF_BLOCKED', 'high', `Disallowed Referer: ${refOrigin}`);
          return res.status(403).json({ error: 'Заборонений крос-сайтовий запит (CSRF)' });
        }
      } catch {
        logSecurityEvent(db, req, 'CSRF_BLOCKED', 'high', 'Invalid Referer header');
        return res.status(403).json({ error: 'Некоректний заголовок Referer' });
      }
    }

    // Require custom header on authenticated admin mutations (blocks simple HTML form CSRF)
    const fullPath = String(req.originalUrl || req.path || '');
    if (fullPath.startsWith('/api/admin') && !fullPath.startsWith('/api/admin/login')) {
      if (req.headers['x-requested-with'] !== 'XMLHttpRequest') {
        logSecurityEvent(db, req, 'CSRF_BLOCKED', 'high', 'Missing X-Requested-With header');
        return res.status(403).json({ error: 'Відсутній захисний заголовок CSRF' });
      }
    }

    next();
  };
}

// ==================== RATE LIMITING & LOGIN LOCKOUT ====================

export function createRateLimiter(db, { maxRequests, windowMs, name }) {
  const hits = new Map();
  // Periodic cleanup to prevent memory growth
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits.entries()) {
      if (now > v.resetAt) hits.delete(k);
    }
  }, Math.max(30_000, windowMs));
  cleanup.unref();

  return (req, res, next) => {
    const ip = getClientIp(req);
    const now = Date.now();
    const record = hits.get(ip);
    if (!record || now > record.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }
    record.count += 1;
    if (record.count > maxRequests) {
      const retrySec = Math.ceil((record.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retrySec));
      logSecurityEvent(db, req, 'RATE_LIMIT_EXCEEDED', 'medium', `Limiter=${name} count=${record.count}`);
      return res.status(429).json({
        error: `Забагато запитів. Повторіть спробу через ${retrySec} сек.`,
      });
    }
    next();
  };
}

// Track failed logins per IP+username (locks out after 5 failures for 15 min)
const failedLogins = new Map();
const MAX_LOGIN_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

export function checkLoginLockout(req, username) {
  const key = `${getClientIp(req)}:${String(username || '').toLowerCase()}`;
  const rec = failedLogins.get(key);
  if (!rec) return { locked: false };
  if (Date.now() > rec.resetAt) {
    failedLogins.delete(key);
    return { locked: false };
  }
  if (rec.count >= MAX_LOGIN_FAILURES) {
    return { locked: true, retryAfterSec: Math.ceil((rec.resetAt - Date.now()) / 1000) };
  }
  return { locked: false };
}

export function recordFailedLogin(db, req, username) {
  const key = `${getClientIp(req)}:${String(username || '').toLowerCase()}`;
  const now = Date.now();
  const rec = failedLogins.get(key);
  if (!rec || now > rec.resetAt) {
    failedLogins.set(key, { count: 1, resetAt: now + LOCKOUT_MS });
  } else {
    rec.count += 1;
    rec.resetAt = now + LOCKOUT_MS;
  }
  const current = failedLogins.get(key);
  if (current.count >= MAX_LOGIN_FAILURES) {
    logSecurityEvent(
      db,
      req,
      'LOGIN_LOCKED',
      'high',
      `Account/IP locked after ${current.count} failed attempts for user="${username}"`
    );
  } else {
    logSecurityEvent(
      db,
      req,
      'LOGIN_FAILED',
      'medium',
      `Failed login #${current.count} for user="${username}"`
    );
  }
}

export function clearFailedLogins(req, username) {
  const key = `${getClientIp(req)}:${String(username || '').toLowerCase()}`;
  failedLogins.delete(key);
}

// ==================== XSS DETECTION & SERVER-SIDE VALIDATION ====================

const XSS_PATTERN =
  /<\s*\/?\s*(script|iframe|object|embed|svg|math|form|meta|link)\b|on[a-z]+\s*=|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html/i;

export function hasXssPayload(value) {
  return XSS_PATTERN.test(String(value || ''));
}

export function sanitizeText(value, maxLen = 500) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function validateSafeImageUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return '/images/cat-doypack.jpg';
  if (raw.startsWith('/images/') || raw.startsWith('/uploads/')) {
    if (raw.includes('..') || /[<>'"]/.test(raw)) return null;
    return raw.slice(0, 260);
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 400);
    }
  } catch {
    // invalid url
  }
  return null;
}

const LEAD_TYPES = new Set(['quote', 'calculator', 'callback', 'urgent']);
const LEAD_STATUSES = new Set(['new', 'in_progress', 'quoted', 'completed', 'rejected']);
const PRODUCT_CATEGORIES = new Set(['pouches', 'rolls', 'food', 'nonfood']);
const PHONE_REGEX = /^[+]?[0-9\s\-()]{7,24}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateLeadInput(db, req, body) {
  const raw = body || {};
  const checkFields = [raw.name, raw.phone, raw.email, raw.company, raw.message, raw.product_name];
  if (checkFields.some((f) => hasXssPayload(f))) {
    logSecurityEvent(db, req, 'VALIDATION_XSS_ATTEMPT', 'high', 'XSS payload detected in lead form');
    return { error: 'Виявлено заборонені символи або HTML-код у формі' };
  }

  const phone = sanitizeText(raw.phone, 32);
  const digits = phone.replace(/\D/g, '');
  if (!PHONE_REGEX.test(phone) || digits.length < 7 || digits.length > 15) {
    return { error: 'Вкажіть коректний номер телефону (7–15 цифр)' };
  }

  const email = sanitizeText(raw.email, 120);
  if (email && !EMAIL_REGEX.test(email)) {
    return { error: 'Вкажіть коректну адресу електронної пошти' };
  }

  const type = LEAD_TYPES.has(String(raw.type)) ? String(raw.type) : 'quote';
  const name = sanitizeText(raw.name, 100);
  const company = sanitizeText(raw.company, 140);
  const message = sanitizeText(raw.message, 1500);
  const product_name = sanitizeText(raw.product_name, 140);

  let calc_data = null;
  if (raw.calc_data && typeof raw.calc_data === 'object') {
    const c = raw.calc_data;
    calc_data = {
      mode: ['weight', 'length', 'multilayer'].includes(c.mode) ? c.mode : 'weight',
      materialCode: sanitizeText(c.materialCode, 40),
      materialName: sanitizeText(c.materialName, 160),
      lengthM: Number.isFinite(Number(c.lengthM)) ? Number(c.lengthM) : 0,
      widthM: Number.isFinite(Number(c.widthM)) ? Number(c.widthM) : 0,
      thicknessUm: Number.isFinite(Number(c.thicknessUm)) ? Number(c.thicknessUm) : 0,
      density: Number.isFinite(Number(c.density)) ? Number(c.density) : 0,
      weightKg: Number.isFinite(Number(c.weightKg)) ? Number(c.weightKg) : 0,
      areaM2: Number.isFinite(Number(c.areaM2)) ? Number(c.areaM2) : 0,
      gsm: Number.isFinite(Number(c.gsm)) ? Number(c.gsm) : 0,
      estimatedUah: Number.isFinite(Number(c.estimatedUah)) ? Number(c.estimatedUah) : 0,
      estimatedUsd: Number.isFinite(Number(c.estimatedUsd)) ? Number(c.estimatedUsd) : 0,
      withPrint: Boolean(c.withPrint),
    };
  }

  return {
    data: { type, name, phone, email, company, message, product_name, calc_data },
  };
}

export function validateLeadPatch(body) {
  const raw = body || {};
  const out = {};
  if (raw.status !== undefined) {
    if (!LEAD_STATUSES.has(String(raw.status))) {
      return { error: 'Некоректний статус заявки' };
    }
    out.status = String(raw.status);
  }
  if (raw.manager_notes !== undefined) {
    out.manager_notes = sanitizeText(raw.manager_notes, 2000);
  }
  return { data: out };
}

export function validateProductInput(db, req, body, existing = null) {
  const raw = body || {};
  const textVals = [
    raw.title_uk,
    raw.title_ru,
    raw.subtitle_uk,
    raw.subtitle_ru,
    raw.description_uk,
    raw.description_ru,
    raw.badge_uk,
    raw.badge_ru,
    raw.materials_spec,
  ];
  if (textVals.some((v) => hasXssPayload(v))) {
    logSecurityEvent(db, req, 'VALIDATION_XSS_ATTEMPT', 'high', 'XSS payload detected in product editor');
    return { error: 'Виявлено заборонений HTML/скрипт у полях продукту' };
  }

  const image_url = validateSafeImageUrl(raw.image_url ?? existing?.image_url);
  if (!image_url) {
    return { error: 'Дозволені лише локальні (/images/, /uploads/) або HTTPS URL зображень' };
  }

  const category = String(raw.category ?? existing?.category ?? 'rolls');
  if (!PRODUCT_CATEGORIES.has(category)) {
    return { error: 'Некоректна категорія продукту' };
  }

  const title_uk = sanitizeText(raw.title_uk ?? existing?.title_uk, 160);
  if (!title_uk) {
    return { error: 'Назва продукту (UA) обов’язкова' };
  }

  const slugRaw = String(raw.slug ?? existing?.slug ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');

  return {
    data: {
      slug: slugRaw || `product-${Date.now()}`,
      category,
      title_uk,
      title_ru: sanitizeText(raw.title_ru ?? existing?.title_ru ?? title_uk, 160),
      subtitle_uk: sanitizeText(raw.subtitle_uk ?? existing?.subtitle_uk ?? '', 260),
      subtitle_ru: sanitizeText(raw.subtitle_ru ?? existing?.subtitle_ru ?? '', 260),
      description_uk: sanitizeText(raw.description_uk ?? existing?.description_uk ?? '', 2000),
      description_ru: sanitizeText(raw.description_ru ?? existing?.description_ru ?? '', 2000),
      image_url,
      badge_uk: sanitizeText(raw.badge_uk ?? existing?.badge_uk ?? '', 40),
      badge_ru: sanitizeText(raw.badge_ru ?? existing?.badge_ru ?? '', 40),
      materials_spec: sanitizeText(raw.materials_spec ?? existing?.materials_spec ?? 'BOPP / PE', 120),
      thickness_range: sanitizeText(raw.thickness_range ?? existing?.thickness_range ?? '20–100 мкм', 60),
      min_order_kg: Math.min(10000, Math.max(1, Number(raw.min_order_kg ?? existing?.min_order_kg ?? 50) || 50)),
      default_material_code: sanitizeText(
        raw.default_material_code ?? existing?.default_material_code ?? 'BOPP',
        32
      ).toUpperCase(),
      default_thickness: Math.min(1000, Math.max(5, Number(raw.default_thickness ?? existing?.default_thickness ?? 25) || 25)),
      default_width: Math.min(5, Math.max(0.05, Number(raw.default_width ?? existing?.default_width ?? 0.42) || 0.42)),
      is_featured: raw.is_featured !== undefined ? (raw.is_featured ? 1 : 0) : (existing?.is_featured ?? 1),
      is_active: raw.is_active !== undefined ? (raw.is_active ? 1 : 0) : (existing?.is_active ?? 1),
      sort_order: Math.min(999, Math.max(0, Number(raw.sort_order ?? existing?.sort_order ?? 10) || 0)),
    },
  };
}

export function validateMaterialInput(body, existing = null) {
  const raw = body || {};
  const code = String(raw.code ?? existing?.code ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, '_')
    .slice(0, 24);
  if (!code) return { error: 'Вкажіть код матеріалу' };

  const density = Number(raw.density ?? existing?.density);
  if (!Number.isFinite(density) || density < 100 || density > 5000) {
    return { error: 'Щільність має бути в межах 100–5000 кг/м³' };
  }

  const price_per_kg = Number(raw.price_per_kg ?? existing?.price_per_kg ?? 170);
  if (!Number.isFinite(price_per_kg) || price_per_kg < 0 || price_per_kg > 50000) {
    return { error: 'Некоректна ціна за кг' };
  }

  const name_uk = sanitizeText(raw.name_uk ?? existing?.name_uk ?? code, 140);
  return {
    data: {
      code,
      name_uk,
      name_ru: sanitizeText(raw.name_ru ?? existing?.name_ru ?? name_uk, 140),
      density,
      price_per_kg,
      typical_thickness: sanitizeText(raw.typical_thickness ?? existing?.typical_thickness ?? '20–50 мкм', 50),
      description_uk: sanitizeText(raw.description_uk ?? existing?.description_uk ?? '', 400),
      description_ru: sanitizeText(raw.description_ru ?? existing?.description_ru ?? '', 400),
      is_omela_standard:
        raw.is_omela_standard !== undefined ? (raw.is_omela_standard ? 1 : 0) : (existing?.is_omela_standard ?? 0),
      is_active: raw.is_active !== undefined ? (raw.is_active ? 1 : 0) : (existing?.is_active ?? 1),
      sort_order: Math.min(999, Math.max(0, Number(raw.sort_order ?? existing?.sort_order ?? 10) || 0)),
    },
  };
}

// ==================== STRICT BINARY IMAGE UPLOAD VALIDATOR ====================

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB hard cap

function detectImageSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export function validateImageUpload(db, req, dataUrl) {
  const match = String(dataUrl || '').match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    logSecurityEvent(db, req, 'UPLOAD_REJECTED', 'high', 'Disallowed MIME type or invalid data URL');
    return { error: 'Дозволені лише зображення PNG, JPG або WEBP (SVG та скрипти заборонені)' };
  }

  const claimedExt = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');

  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    logSecurityEvent(db, req, 'UPLOAD_REJECTED', 'medium', `File size ${buffer.length} exceeds 2MB limit`);
    return { error: 'Максимальний розмір файлу — 2 МБ' };
  }

  const detectedExt = detectImageSignature(buffer);
  if (!detectedExt || detectedExt !== claimedExt) {
    logSecurityEvent(
      db,
      req,
      'UPLOAD_REJECTED',
      'high',
      `Magic bytes mismatch: claimed=${claimedExt}, detected=${detectedExt || 'invalid'}`
    );
    return { error: 'Файл пошкоджений або не відповідає заявленому формату зображення' };
  }

  return { buffer, ext: detectedExt };
}
