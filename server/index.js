import express from 'express';
import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { config } from './config.js';
import { ensureLocalTlsCert } from './generate-cert.mjs';
import { db } from './db.js';
import {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  signSessionToken,
  verifySessionToken,
  parseCookies,
  setSessionCookie,
  clearSessionCookie,
} from './auth.js';
import {
  getClientIp,
  logSecurityEvent,
  blockSensitiveFiles,
  securityHeaders,
  csrfGuard,
  createRateLimiter,
  checkLoginLockout,
  recordFailedLogin,
  clearFailedLogins,
  sanitizeText,
  hasXssPayload,
  validateLeadInput,
  validateLeadPatch,
  validateProductInput,
  validateMaterialInput,
  validateImageUpload,
} from './security.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// Hide Express fingerprint
app.disable('x-powered-by');
app.set('trust proxy', 1);

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// ==================== 1. FIRST LINE OF DEFENSE ====================

// Block dotfiles, DB files, backups, logs, certs, server code
app.use(blockSensitiveFiles(db));

// Optional HTTPS redirect when FORCE_HTTPS=true
app.use((req, res, next) => {
  if (config.forceHttps && !req.secure && req.headers['x-forwarded-proto'] !== 'https') {
    const host = (req.headers.host || 'localhost').split(':')[0];
    const targetPort = config.httpsPort === 443 ? '' : `:${config.httpsPort}`;
    return res.redirect(301, `https://${host}${targetPort}${req.originalUrl}`);
  }
  next();
});

// Security headers & strict CSP
app.use(securityHeaders);

// Strict CORS (only explicitly allowed origins or exact same-host origin behind TLS proxy/tunnel)
app.use((req, res, next) => {
  const host = req.headers.host;
  const corsMiddleware = cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (config.allowedOrigins.includes(origin)) return callback(null, true);
      if (host && (origin === `https://${host}` || origin === `http://${host}`)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-Requested-With'],
  });
  return corsMiddleware(req, res, next);
});

// Rate Limiters
const globalApiLimiter = createRateLimiter(db, {
  name: 'api_global',
  maxRequests: 150,
  windowMs: 60_000,
});
const leadsLimiter = createRateLimiter(db, {
  name: 'leads_submit',
  maxRequests: 12,
  windowMs: 15 * 60_000,
});
const loginLimiter = createRateLimiter(db, {
  name: 'admin_login',
  maxRequests: 10,
  windowMs: 15 * 60_000,
});
const uploadLimiter = createRateLimiter(db, {
  name: 'admin_upload',
  maxRequests: 15,
  windowMs: 15 * 60_000,
});

app.use('/api', globalApiLimiter);

// Tight default JSON body limit (64kb) everywhere except settings (256kb) & upload (3mb)
const defaultJsonParser = express.json({ limit: '64kb' });
const settingsJsonParser = express.json({ limit: '256kb' });
const uploadJsonParser = express.json({ limit: '3mb' });
app.use((req, res, next) => {
  if (req.path === '/api/admin/upload') return next();
  if (req.path === '/api/admin/settings') return settingsJsonParser(req, res, next);
  return defaultJsonParser(req, res, next);
});

// CSRF protection on all state-changing API requests
app.use('/api', csrfGuard(db));

// Static uploads served with locked-down headers (never execute HTML/JS/SVG)
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    next();
  },
  express.static(uploadsDir, { dotfiles: 'deny', index: false })
);

// ==================== AUTH MIDDLEWARE (HttpOnly Cookie + DB token_version + Optional IP Allowlist) ====================

function requireAdminAuth(req, res, next) {
  if (config.adminIpAllowlist.length > 0) {
    const ip = getClientIp(req);
    if (!config.adminIpAllowlist.includes(ip)) {
      logSecurityEvent(db, req, 'UNAUTHORIZED_ADMIN_ACCESS', 'high', `IP not in allowlist: ${ip}`);
      return res.status(403).json({ error: 'Доступ до адмін-панелі обмежено за IP' });
    }
  }

  const cookies = parseCookies(req);
  const token = cookies[config.cookieName];
  const decoded = verifySessionToken(token);
  if (!decoded || !decoded.id) {
    logSecurityEvent(db, req, 'UNAUTHORIZED_ADMIN_ACCESS', 'medium', 'Missing or invalid session cookie');
    return res.status(401).json({ error: 'Необхідна авторизація' });
  }

  const user = db
    .prepare('SELECT id, username, full_name, role, token_version FROM admin_users WHERE id = ?')
    .get(Number(decoded.id));

  if (!user || Number(user.token_version) !== Number(decoded.tv)) {
    clearSessionCookie(req, res);
    logSecurityEvent(db, req, 'UNAUTHORIZED_ADMIN_ACCESS', 'medium', 'Revoked or stale session token');
    return res.status(401).json({ error: 'Сесію завершено. Увійдіть повторно.' });
  }

  req.user = user;
  next();
}

function getSettingsMap() {
  const rows = db.prepare('SELECT key, value FROM site_settings').all();
  const map = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}

// ======================= PUBLIC API =======================

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'poligrafplast-api',
    https: config.httpsEnabled,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/bootstrap', (_req, res) => {
  const settings = getSettingsMap();
  const materials = db
    .prepare('SELECT * FROM film_materials WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all();
  const products = db
    .prepare('SELECT * FROM products WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all();
  const faqs = db
    .prepare('SELECT * FROM faqs WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all();

  res.json({ settings, materials, products, faqs });
});

app.post('/api/leads', leadsLimiter, (req, res) => {
  const { data, error } = validateLeadInput(db, req, req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const calcJson = data.calc_data ? JSON.stringify(data.calc_data) : null;
  const info = db
    .prepare(
      `INSERT INTO leads (type, name, phone, email, company, message, product_name, calc_data, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new')`
    )
    .run(
      data.type,
      data.name,
      data.phone,
      data.email,
      data.company,
      data.message,
      data.product_name,
      calcJson
    );

  if (data.calc_data && Number(data.calc_data.weightKg) > 0) {
    try {
      db.prepare(
        `INSERT INTO calculation_logs (material_code, mode, length_m, thickness_um, width_m, density, weight_kg, estimated_uah)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        data.calc_data.materialCode || 'CUSTOM',
        data.calc_data.mode || 'weight',
        data.calc_data.lengthM,
        data.calc_data.thicknessUm,
        data.calc_data.widthM,
        data.calc_data.density,
        data.calc_data.weightKg,
        data.calc_data.estimatedUah
      );
    } catch {
      // non-blocking analytics
    }
  }

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

app.post('/api/calc-log', (req, res) => {
  const b = req.body || {};
  const weightKg = Number(b.weight_kg || 0);
  if (Number.isFinite(weightKg) && weightKg > 0 && weightKg < 10_000_000) {
    db.prepare(
      `INSERT INTO calculation_logs (material_code, mode, length_m, thickness_um, width_m, density, weight_kg, estimated_uah)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      sanitizeText(b.material_code || 'CUSTOM', 40),
      ['weight', 'length', 'multilayer'].includes(b.mode) ? b.mode : 'weight',
      Number(b.length_m) || 0,
      Number(b.thickness_um) || 0,
      Number(b.width_m) || 0,
      Number(b.density) || 0,
      weightKg,
      Number(b.estimated_uah) || 0
    );
  }
  res.json({ ok: true });
});

// ======================= AUTH API (HttpOnly Cookie Sessions) =======================

app.post('/api/admin/login', loginLimiter, (req, res) => {
  const username = sanitizeText(req.body?.username, 64);
  const password = String(req.body?.password || '');

  if (!username || !password || password.length > 200) {
    return res.status(400).json({ error: 'Введіть логін та пароль' });
  }

  const lock = checkLoginLockout(req, username);
  if (lock.locked) {
    res.setHeader('Retry-After', String(lock.retryAfterSec));
    logSecurityEvent(db, req, 'LOGIN_LOCKED', 'high', `Blocked locked login attempt for "${username}"`);
    return res.status(429).json({
      error: `Акаунт тимчасово заблоковано через невдалі спроби. Спробуйте через ${Math.ceil(lock.retryAfterSec / 60)} хв.`,
    });
  }

  const user = db.prepare('SELECT * FROM admin_users WHERE username = ?').get(username);
  const check = user ? verifyPassword(password, user.password_hash) : { valid: false, needsRehash: false };

  if (!user || !check.valid) {
    recordFailedLogin(db, req, username);
    return res.status(401).json({ error: 'Невірний логін або пароль' });
  }

  // Upgrade legacy PBKDF2 hashes transparently to scrypt
  if (check.needsRehash) {
    db.prepare('UPDATE admin_users SET password_hash = ? WHERE id = ?').run(
      hashPassword(password),
      user.id
    );
  }

  clearFailedLogins(req, username);
  const token = signSessionToken({
    id: user.id,
    username: user.username,
    role: user.role,
    tv: user.token_version,
  });
  setSessionCookie(req, res, token);
  logSecurityEvent(db, req, 'LOGIN_SUCCESS', 'info', `Admin "${user.username}" logged in`);

  // Note: JWT token is NEVER returned in JSON body — only stored in HttpOnly cookie!
  res.json({
    ok: true,
    user: { id: user.id, username: user.username, full_name: user.full_name, role: user.role },
  });
});

app.post('/api/admin/logout', (req, res) => {
  const cookies = parseCookies(req);
  const decoded = verifySessionToken(cookies[config.cookieName]);
  if (decoded?.id) {
    db.prepare('UPDATE admin_users SET token_version = token_version + 1 WHERE id = ?').run(
      Number(decoded.id)
    );
    logSecurityEvent(db, req, 'LOGOUT', 'info', `Admin id=${decoded.id} logged out & revoked sessions`);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/admin/me', requireAdminAuth, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      username: req.user.username,
      full_name: req.user.full_name,
      role: req.user.role,
    },
  });
});

app.post('/api/admin/change-password', requireAdminAuth, (req, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');

  const strengthErr = validatePasswordStrength(newPassword);
  if (strengthErr) {
    return res.status(400).json({ error: strengthErr });
  }

  const user = db.prepare('SELECT * FROM admin_users WHERE id = ?').get(req.user.id);
  const check = user ? verifyPassword(currentPassword, user.password_hash) : { valid: false };
  if (!user || !check.valid) {
    logSecurityEvent(db, req, 'PASSWORD_CHANGE_FAILED', 'medium', 'Wrong current password');
    return res.status(400).json({ error: 'Поточний пароль вказано невірно' });
  }

  const nextVersion = Number(user.token_version || 1) + 1;
  db.prepare('UPDATE admin_users SET password_hash = ?, token_version = ? WHERE id = ?').run(
    hashPassword(newPassword),
    nextVersion,
    user.id
  );

  // Rotate cookie for current session, invalidating all other sessions
  const token = signSessionToken({
    id: user.id,
    username: user.username,
    role: user.role,
    tv: nextVersion,
  });
  setSessionCookie(req, res, token);
  logSecurityEvent(db, req, 'PASSWORD_CHANGED', 'info', `Password rotated for "${user.username}"`);

  res.json({ ok: true });
});

// ======================= ADMIN SECURITY AUDIT TAB =======================

app.get('/api/admin/security-logs', requireAdminAuth, (_req, res) => {
  const logs = db
    .prepare('SELECT * FROM security_audit_logs ORDER BY id DESC LIMIT 100')
    .all();
  const summary = db
    .prepare('SELECT severity, COUNT(*) as count FROM security_audit_logs GROUP BY severity')
    .all();
  const topEvents = db
    .prepare('SELECT event_type, COUNT(*) as count FROM security_audit_logs GROUP BY event_type ORDER BY count DESC LIMIT 10')
    .all();

  res.json({
    logs,
    summary,
    topEvents,
    posture: {
      httpsEnabled: config.httpsEnabled,
      httpsPort: config.httpsPort,
      forceHttps: config.forceHttps,
      httpOnlyCookie: true,
      sameSiteStrict: true,
      passwordHashAlgo: 'scrypt (N=16384, r=8, p=1)',
      csrfProtection: true,
      strictCsp: true,
      rateLimiting: true,
      uploadMagicBytesCheck: true,
      uploadMaxBytesMb: 2,
      ipAllowlistActive: config.adminIpAllowlist.length > 0,
    },
  });
});

// ======================= ADMIN DASHBOARD & ANALYTICS =======================

app.get('/api/admin/dashboard', requireAdminAuth, (_req, res) => {
  const totalLeads = db.prepare('SELECT COUNT(*) as c FROM leads').get().c;
  const newLeads = db.prepare("SELECT COUNT(*) as c FROM leads WHERE status = 'new'").get().c;
  const calcLeads = db
    .prepare("SELECT COUNT(*) as c FROM leads WHERE type = 'calculator'")
    .get().c;
  const totalProducts = db.prepare('SELECT COUNT(*) as c FROM products WHERE is_active = 1').get().c;
  const totalMaterials = db
    .prepare('SELECT COUNT(*) as c FROM film_materials WHERE is_active = 1')
    .get().c;
  const calcStats = db
    .prepare(
      'SELECT COUNT(*) as count, COALESCE(SUM(weight_kg), 0) as total_kg, COALESCE(SUM(estimated_uah), 0) as total_uah FROM calculation_logs'
    )
    .get();
  const statusBreakdown = db
    .prepare('SELECT status, COUNT(*) as count FROM leads GROUP BY status')
    .all();
  const materialBreakdown = db
    .prepare(
      'SELECT material_code, COUNT(*) as count, ROUND(SUM(weight_kg), 2) as total_kg FROM calculation_logs GROUP BY material_code ORDER BY count DESC LIMIT 8'
    )
    .all();
  const recentLeads = db
    .prepare('SELECT * FROM leads ORDER BY id DESC LIMIT 6')
    .all()
    .map((l) => ({
      ...l,
      calc_data: l.calc_data ? JSON.parse(l.calc_data) : null,
    }));

  res.json({
    kpis: {
      totalLeads,
      newLeads,
      calcLeads,
      totalProducts,
      totalMaterials,
      totalCalculations: calcStats.count,
      totalCalculatedKg: Number(Number(calcStats.total_kg).toFixed(2)),
      totalEstimatedUah: Math.round(calcStats.total_uah),
    },
    statusBreakdown,
    materialBreakdown,
    recentLeads,
  });
});

// ======================= ADMIN LEADS CRM =======================

app.get('/api/admin/leads', requireAdminAuth, (req, res) => {
  const { status, type, q } = req.query;
  let sql = 'SELECT * FROM leads WHERE 1=1';
  const params = [];
  if (status && status !== 'all') {
    sql += ' AND status = ?';
    params.push(String(status));
  }
  if (type && type !== 'all') {
    sql += ' AND type = ?';
    params.push(String(type));
  }
  if (q && String(q).trim()) {
    const like = `%${sanitizeText(q, 120)}%`;
    sql += ' AND (name LIKE ? OR phone LIKE ? OR company LIKE ? OR email LIKE ? OR message LIKE ?)';
    params.push(like, like, like, like, like);
  }
  sql += ' ORDER BY id DESC LIMIT 500';
  const rows = db
    .prepare(sql)
    .all(...params)
    .map((l) => ({
      ...l,
      calc_data: l.calc_data ? JSON.parse(l.calc_data) : null,
    }));
  res.json({ leads: rows });
});

app.patch('/api/admin/leads/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Некоректний ID' });

  const existing = db.prepare('SELECT * FROM leads WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Заявку не знайдено' });

  const { data, error } = validateLeadPatch(req.body);
  if (error) return res.status(400).json({ error });

  db.prepare(
    'UPDATE leads SET status = ?, manager_notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run(
    data.status ?? existing.status,
    data.manager_notes ?? existing.manager_notes,
    id
  );

  const updated = db.prepare('SELECT * FROM leads WHERE id = ?').get(id);
  res.json({
    lead: { ...updated, calc_data: updated.calc_data ? JSON.parse(updated.calc_data) : null },
  });
});

app.delete('/api/admin/leads/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Некоректний ID' });
  db.prepare('DELETE FROM leads WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ======================= ADMIN PRODUCTS CMS =======================

app.get('/api/admin/products', requireAdminAuth, (_req, res) => {
  const products = db.prepare('SELECT * FROM products ORDER BY sort_order ASC, id ASC').all();
  res.json({ products });
});

app.post('/api/admin/products', requireAdminAuth, (req, res) => {
  const { data, error } = validateProductInput(db, req, req.body);
  if (error) return res.status(400).json({ error });

  const info = db
    .prepare(
      `INSERT INTO products
       (slug, category, title_uk, title_ru, subtitle_uk, subtitle_ru, description_uk, description_ru, image_url, badge_uk, badge_ru, materials_spec, thickness_range, min_order_kg, default_material_code, default_thickness, default_width, is_featured, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.slug,
      data.category,
      data.title_uk,
      data.title_ru,
      data.subtitle_uk,
      data.subtitle_ru,
      data.description_uk,
      data.description_ru,
      data.image_url,
      data.badge_uk,
      data.badge_ru,
      data.materials_spec,
      data.thickness_range,
      data.min_order_kg,
      data.default_material_code,
      data.default_thickness,
      data.default_width,
      data.is_featured,
      data.is_active,
      data.sort_order
    );
  const created = db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ product: created });
});

app.put('/api/admin/products/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Некоректний ID' });

  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Товар не знайдено' });

  const { data, error } = validateProductInput(db, req, req.body, existing);
  if (error) return res.status(400).json({ error });

  db.prepare(
    `UPDATE products SET
      slug = ?, category = ?, title_uk = ?, title_ru = ?, subtitle_uk = ?, subtitle_ru = ?,
      description_uk = ?, description_ru = ?, image_url = ?, badge_uk = ?, badge_ru = ?,
      materials_spec = ?, thickness_range = ?, min_order_kg = ?,
      default_material_code = ?, default_thickness = ?, default_width = ?,
      is_featured = ?, is_active = ?, sort_order = ?
     WHERE id = ?`
  ).run(
    data.slug,
    data.category,
    data.title_uk,
    data.title_ru,
    data.subtitle_uk,
    data.subtitle_ru,
    data.description_uk,
    data.description_ru,
    data.image_url,
    data.badge_uk,
    data.badge_ru,
    data.materials_spec,
    data.thickness_range,
    data.min_order_kg,
    data.default_material_code,
    data.default_thickness,
    data.default_width,
    data.is_featured,
    data.is_active,
    data.sort_order,
    id
  );
  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  res.json({ product: updated });
});

app.delete('/api/admin/products/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Некоректний ID' });
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ======================= ADMIN MATERIALS =======================

app.get('/api/admin/materials', requireAdminAuth, (_req, res) => {
  const materials = db
    .prepare('SELECT * FROM film_materials ORDER BY sort_order ASC, id ASC')
    .all();
  res.json({ materials });
});

app.post('/api/admin/materials', requireAdminAuth, (req, res) => {
  const { data, error } = validateMaterialInput(req.body);
  if (error) return res.status(400).json({ error });

  const info = db
    .prepare(
      `INSERT INTO film_materials
       (code, name_uk, name_ru, density, price_per_kg, typical_thickness, description_uk, description_ru, is_omela_standard, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.code,
      data.name_uk,
      data.name_ru,
      data.density,
      data.price_per_kg,
      data.typical_thickness,
      data.description_uk,
      data.description_ru,
      data.is_omela_standard,
      data.is_active,
      data.sort_order
    );
  const created = db.prepare('SELECT * FROM film_materials WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ material: created });
});

app.put('/api/admin/materials/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Некоректний ID' });

  const existing = db.prepare('SELECT * FROM film_materials WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Матеріал не знайдено' });

  const { data, error } = validateMaterialInput(req.body, existing);
  if (error) return res.status(400).json({ error });

  db.prepare(
    `UPDATE film_materials SET
      code = ?, name_uk = ?, name_ru = ?, density = ?, price_per_kg = ?,
      typical_thickness = ?, description_uk = ?, description_ru = ?,
      is_omela_standard = ?, is_active = ?, sort_order = ?
     WHERE id = ?`
  ).run(
    data.code,
    data.name_uk,
    data.name_ru,
    data.density,
    data.price_per_kg,
    data.typical_thickness,
    data.description_uk,
    data.description_ru,
    data.is_omela_standard,
    data.is_active,
    data.sort_order,
    id
  );
  const updated = db.prepare('SELECT * FROM film_materials WHERE id = ?').get(id);
  res.json({ material: updated });
});

app.delete('/api/admin/materials/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Некоректний ID' });
  db.prepare('DELETE FROM film_materials WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ======================= ADMIN FAQS =======================

app.get('/api/admin/faqs', requireAdminAuth, (_req, res) => {
  const faqs = db.prepare('SELECT * FROM faqs ORDER BY sort_order ASC, id ASC').all();
  res.json({ faqs });
});

app.post('/api/admin/faqs', requireAdminAuth, (req, res) => {
  const f = req.body || {};
  if (
    hasXssPayload(f.question_uk) ||
    hasXssPayload(f.question_ru) ||
    hasXssPayload(f.answer_uk) ||
    hasXssPayload(f.answer_ru)
  ) {
    logSecurityEvent(db, req, 'VALIDATION_XSS_ATTEMPT', 'high', 'XSS payload in FAQ');
    return res.status(400).json({ error: 'Заборонені HTML-теги або скрипти' });
  }
  const qUk = sanitizeText(f.question_uk, 300);
  const aUk = sanitizeText(f.answer_uk, 2000);
  if (!qUk || !aUk) return res.status(400).json({ error: 'Питання та відповідь обов’язкові' });

  const info = db
    .prepare(
      'INSERT INTO faqs (question_uk, question_ru, answer_uk, answer_ru, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(
      qUk,
      sanitizeText(f.question_ru || qUk, 300),
      aUk,
      sanitizeText(f.answer_ru || aUk, 2000),
      Number(f.sort_order || 10),
      f.is_active === false || f.is_active === 0 ? 0 : 1
    );
  const created = db.prepare('SELECT * FROM faqs WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ faq: created });
});

app.put('/api/admin/faqs/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Некоректний ID' });
  const existing = db.prepare('SELECT * FROM faqs WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'FAQ не знайдено' });

  const f = req.body || {};
  if (
    hasXssPayload(f.question_uk) ||
    hasXssPayload(f.question_ru) ||
    hasXssPayload(f.answer_uk) ||
    hasXssPayload(f.answer_ru)
  ) {
    logSecurityEvent(db, req, 'VALIDATION_XSS_ATTEMPT', 'high', 'XSS payload in FAQ update');
    return res.status(400).json({ error: 'Заборонені HTML-теги або скрипти' });
  }
  db.prepare(
    'UPDATE faqs SET question_uk = ?, question_ru = ?, answer_uk = ?, answer_ru = ?, sort_order = ?, is_active = ? WHERE id = ?'
  ).run(
    sanitizeText(f.question_uk ?? existing.question_uk, 300),
    sanitizeText(f.question_ru ?? existing.question_ru, 300),
    sanitizeText(f.answer_uk ?? existing.answer_uk, 2000),
    sanitizeText(f.answer_ru ?? existing.answer_ru, 2000),
    Number(f.sort_order ?? existing.sort_order),
    f.is_active !== undefined ? (f.is_active ? 1 : 0) : existing.is_active,
    id
  );
  const updated = db.prepare('SELECT * FROM faqs WHERE id = ?').get(id);
  res.json({ faq: updated });
});

app.delete('/api/admin/faqs/:id', requireAdminAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Некоректний ID' });
  db.prepare('DELETE FROM faqs WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ======================= ADMIN SETTINGS & STRICT FILE UPLOAD =======================

const ALLOWED_SETTING_KEYS = new Set([
  'company_name',
  'tagline_uk',
  'tagline_ru',
  'phone',
  'email',
  'address_uk',
  'address_ru',
  'work_hours_uk',
  'work_hours_ru',
  'min_order_kg',
  'usd_rate',
  'print_surcharge_pct',
  'waste_allowance_pct',
  'hero_phrases_uk',
  'hero_phrases_ru',
  'kpi_stats',
  'telegram_handle',
  'viber_phone',
  'content_overrides_uk',
  'content_overrides_ru',
  'testimonials_json',
  'industries_json',
  'production_pillars_json',
]);

app.get('/api/admin/settings', requireAdminAuth, (_req, res) => {
  res.json({ settings: getSettingsMap() });
});

app.put('/api/admin/settings', requireAdminAuth, (req, res) => {
  const updates = req.body?.settings || {};
  const upsert = db.prepare(
    'INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  const JSON_BIG_KEYS = new Set([
    'content_overrides_uk',
    'content_overrides_ru',
    'testimonials_json',
    'industries_json',
    'production_pillars_json',
    'kpi_stats',
    'hero_phrases_uk',
    'hero_phrases_ru',
  ]);
  for (const [k, v] of Object.entries(updates)) {
    if (!ALLOWED_SETTING_KEYS.has(k)) continue;
    const rawStr = typeof v === 'string' ? v : JSON.stringify(v);
    if (hasXssPayload(rawStr)) {
      logSecurityEvent(db, req, 'VALIDATION_XSS_ATTEMPT', 'high', `XSS payload in setting "${k}"`);
      return res.status(400).json({ error: `Заборонені символи в полі ${k}` });
    }
    if (JSON_BIG_KEYS.has(k)) {
      try {
        JSON.parse(rawStr);
      } catch {
        return res.status(400).json({ error: `Некоректний JSON у полі ${k}` });
      }
      upsert.run(k, rawStr.slice(0, 120_000));
    } else {
      upsert.run(k, sanitizeText(rawStr, 2000));
    }
  }
  res.json({ settings: getSettingsMap() });
});

app.post('/api/admin/upload', uploadLimiter, requireAdminAuth, uploadJsonParser, (req, res) => {
  const { buffer, ext, error } = validateImageUpload(db, req, req.body?.dataUrl);
  if (error) {
    return res.status(400).json({ error });
  }
  // Ignore user-supplied filename completely to eliminate Path Traversal & spoofing
  const finalName = `img-${crypto.randomUUID()}.${ext}`;
  const filePath = path.join(uploadsDir, finalName);
  fs.writeFileSync(filePath, buffer, { mode: 0o644 });
  logSecurityEvent(db, req, 'FILE_UPLOADED', 'info', `Uploaded ${finalName} (${buffer.length} bytes)`);
  res.json({ url: `/uploads/${finalName}` });
});

// ======================= SERVE PRODUCTION FRONTEND =======================

const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { dotfiles: 'allow' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    res.sendFile(path.join(clientDist, 'index.html'), { dotfiles: 'allow' });
  });
}

// Global error handler — never expose internal stack traces to clients
app.use((err, req, res, _next) => {
  if (err?.type === 'entity.too.large') {
    logSecurityEvent(db, req, 'PAYLOAD_TOO_LARGE', 'medium', 'Request body exceeded limit');
    return res.status(413).json({ error: 'Перевищено допустимий розмір запиту' });
  }
  console.error('[API Error]', err?.message || err);
  res.status(err?.status || 500).json({ error: 'Внутрішня помилка сервера' });
});

// ======================= START HTTP & HTTPS SERVERS =======================

http.createServer(app).listen(config.port, () => {
  console.log(`POLIGRAFPLAST HTTP  Server listening on http://localhost:${config.port}`);
});

if (config.httpsEnabled) {
  try {
    ensureLocalTlsCert(config.tlsKeyPath, config.tlsCertPath);
    const tlsOptions = {
      key: fs.readFileSync(config.tlsKeyPath),
      cert: fs.readFileSync(config.tlsCertPath),
      minVersion: 'TLSv1.2',
    };
    https.createServer(tlsOptions, app).listen(config.httpsPort, () => {
      console.log(`POLIGRAFPLAST HTTPS Server listening on https://localhost:${config.httpsPort} (TLS 1.2+)`);
    });
  } catch (err) {
    console.error('[TLS Warning] Could not start HTTPS server:', err?.message || err);
  }
}
