import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');
const envPath = path.join(ROOT_DIR, '.env');

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

// Ensure a local .env with a unique cryptographically strong JWT_SECRET exists in dev
function ensureLocalEnvIfMissing() {
  if (fs.existsSync(envPath)) return;
  if (process.env.NODE_ENV === 'production') return;

  const generatedSecret = crypto.randomBytes(48).toString('hex');
  const content = [
    '# Auto-generated local environment (DO NOT COMMIT TO GIT)',
    'NODE_ENV=development',
    'PORT=3001',
    'HTTPS_ENABLED=true',
    'HTTPS_PORT=3443',
    'FORCE_HTTPS=false',
    `JWT_SECRET=${generatedSecret}`,
    'ADMIN_INIT_USERNAME=admin',
    'ADMIN_INIT_PASSWORD=Poligraf#2026!Secure',
    'ALLOWED_ORIGINS=http://localhost:3001,https://localhost:3443,http://localhost:5173',
    'ADMIN_IP_ALLOWLIST=',
    'TLS_KEY_PATH=server/certs/localhost.key',
    'TLS_CERT_PATH=server/certs/localhost.crt',
    'SESSION_TTL_SECONDS=28800',
    '',
  ].join('\n');

  fs.writeFileSync(envPath, content, { mode: 0o600 });
}

ensureLocalEnvIfMissing();
const fileEnv = parseEnvFile(envPath);
for (const [k, v] of Object.entries(fileEnv)) {
  if (process.env[k] === undefined) {
    process.env[k] = v;
  }
}

const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_PROD = NODE_ENV === 'production';

// Validate critical environment variables
const JWT_SECRET = String(process.env.JWT_SECRET || '').trim();
if (JWT_SECRET.length < 32) {
  throw new Error(
    '[CONFIG ERROR] JWT_SECRET must be set in .env and be at least 32 characters long. Never hardcode secrets.'
  );
}

// Automatically pick up platform-provided HTTPS URL (Render / Railway) if ALLOWED_ORIGINS not explicitly set
const platformOrigin =
  process.env.RENDER_EXTERNAL_URL ||
  (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : '');

if (IS_PROD) {
  const effectiveOrigins = process.env.ALLOWED_ORIGINS || platformOrigin;
  if (!effectiveOrigins || effectiveOrigins.includes('*')) {
    throw new Error(
      '[CONFIG ERROR] Production requires explicit ALLOWED_ORIGINS (or platform external URL) without wildcards.'
    );
  }
}

const PORT = Number(process.env.PORT || 3001);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('[CONFIG ERROR] Invalid PORT value.');
}

const ALLOWED_ORIGINS = String(
  process.env.ALLOWED_ORIGINS ||
    platformOrigin ||
    `http://localhost:${PORT},https://localhost:${HTTPS_PORT},http://localhost:5173`
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const ADMIN_IP_ALLOWLIST = String(process.env.ADMIN_IP_ALLOWLIST || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export const config = {
  nodeEnv: NODE_ENV,
  isProd: IS_PROD,
  port: PORT,
  httpsEnabled: String(process.env.HTTPS_ENABLED ?? 'true').toLowerCase() === 'true',
  httpsPort: HTTPS_PORT,
  forceHttps: String(process.env.FORCE_HTTPS ?? 'false').toLowerCase() === 'true',
  jwtSecret: JWT_SECRET,
  adminInitUsername: String(process.env.ADMIN_INIT_USERNAME || 'admin').trim(),
  adminInitPassword: String(process.env.ADMIN_INIT_PASSWORD || '').trim(),
  allowedOrigins: ALLOWED_ORIGINS,
  adminIpAllowlist: ADMIN_IP_ALLOWLIST,
  tlsKeyPath: path.resolve(ROOT_DIR, process.env.TLS_KEY_PATH || 'server/certs/localhost.key'),
  tlsCertPath: path.resolve(ROOT_DIR, process.env.TLS_CERT_PATH || 'server/certs/localhost.crt'),
  sessionTtlSeconds: Math.max(900, Number(process.env.SESSION_TTL_SECONDS || 28800)),
  cookieName: 'pp_admin_session',
};
