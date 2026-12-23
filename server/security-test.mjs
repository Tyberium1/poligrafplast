import assert from 'node:assert/strict';
import https from 'node:https';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const HTTP_PORT = 3095;
const HTTPS_PORT = 3495;
const BASE_HTTP = `http://localhost:${HTTP_PORT}`;
const ADMIN_PASS = 'Poligraf#2026!Secure';

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { rejectUnauthorized: false }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
  });
}

async function runTests() {
  const server = spawn(process.execPath, ['server/index.js'], {
    cwd: rootDir,
    env: {
      ...process.env,
      PORT: String(HTTP_PORT),
      HTTPS_PORT: String(HTTPS_PORT),
      HTTPS_ENABLED: 'true',
      FORCE_HTTPS: 'false',
      ADMIN_INIT_PASSWORD: ADMIN_PASS,
      ALLOWED_ORIGINS: `http://localhost:${HTTP_PORT},https://localhost:${HTTPS_PORT}`,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stdout = '';
  let stderr = '';
  server.stdout.on('data', (d) => (stdout += d.toString()));
  server.stderr.on('data', (d) => (stderr += d.toString()));

  // Wait for server readiness
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(`${BASE_HTTP}/api/health`);
      if (r.ok) break;
    } catch {
      // retry
    }
    await wait(250);
  }

  const results = [];
  async function test(name, fn) {
    try {
      await fn();
      results.push({ name, pass: true });
      console.log(`  [PASS] ${name}`);
    } catch (err) {
      results.push({ name, pass: false, error: err.message });
      console.error(`  [FAIL] ${name}: ${err.message}`);
    }
  }

  console.log('\n=== POLIGRAFPLAST AUTOMATED SECURITY & PENETRATION SUITE ===\n');

  try {
    // 1. Security Headers & CSP & Fingerprint Removal
    await test('1. Security headers (CSP, X-Frame-Options, nosniff, no X-Powered-By)', async () => {
      const res = await fetch(`${BASE_HTTP}/api/health`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('x-powered-by'), null);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('x-frame-options'), 'DENY');
      const csp = res.headers.get('content-security-policy') || '';
      assert.ok(csp.includes("script-src 'self'"), 'CSP must lock script-src to self');
      assert.ok(csp.includes("object-src 'none'"), 'CSP must disable object-src');
      assert.ok(csp.includes("frame-ancestors 'none'"), 'CSP must prevent clickjacking');
    });

    // 2. HTTPS / TLS 1.2+ & HSTS
    await test('2. Native HTTPS TLS 1.2+ endpoint & HSTS header active', async () => {
      const res = await httpsGet(`https://localhost:${HTTPS_PORT}/api/health`);
      assert.equal(res.status, 200);
      assert.ok(
        (res.headers['strict-transport-security'] || '').includes('max-age=31536000'),
        'HSTS header missing on HTTPS'
      );
      const parsed = JSON.parse(res.body);
      assert.equal(parsed.ok, true);
    });

    // 3. Hidden / Sensitive Files & Backups Blocked
    await test('3. Sensitive files, DB, .env, .git, backups & traversal return 404', async () => {
      const probes = [
        '/.env',
        '/.git/config',
        '/server/data/poligrafplast.db',
        '/server/index.js',
        '/backup.sql',
        '/dump.bak',
        '/server/certs/localhost.key',
        '/..%2fpackage.json',
      ];
      for (const p of probes) {
        const res = await fetch(`${BASE_HTTP}${p}`);
        assert.ok(res.status === 404 || res.status === 400, `Probe ${p} returned ${res.status}`);
      }
    });

    // 4. Unauthorized Admin Access Blocked
    await test('4. Unauthenticated /api/admin/* access rejected with 401 + no-store', async () => {
      const res = await fetch(`${BASE_HTTP}/api/admin/dashboard`);
      assert.equal(res.status, 401);
      assert.ok((res.headers.get('cache-control') || '').includes('no-store'));
      assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
    });

    // 5. Server-side Form Validation & XSS Protection
    await test('5. XSS payload & invalid phone rejected by server validation', async () => {
      const xssRes = await fetch(`${BASE_HTTP}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({
          name: '<script>alert(1)</script>',
          phone: '+380671234567',
          message: 'javascript:alert(1)',
        }),
      });
      assert.equal(xssRes.status, 400);

      const badPhone = await fetch(`${BASE_HTTP}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ name: 'Test', phone: 'abc' }),
      });
      assert.equal(badPhone.status, 400);
    });

    // 6. CSRF Origin Protection
    await test('6. Cross-origin CSRF POST rejected with 403 Forbidden', async () => {
      const res = await fetch(`${BASE_HTTP}/api/leads`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://evil-attacker.example',
        },
        body: JSON.stringify({ name: 'Attacker', phone: '+380671234567' }),
      });
      assert.equal(res.status, 403);
    });

    // 7. SQL Injection & Brute-Force Lockout on Login
    await test('7. SQL injection fails & 5 wrong passwords trigger brute-force lockout (429)', async () => {
      const sqli = await fetch(`${BASE_HTTP}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ username: "' OR '1'='1", password: "' OR '1'='1" }),
      });
      assert.equal(sqli.status, 401);

      // 5 failed attempts on a test account trigger lockout on the 6th
      for (let i = 0; i < 5; i++) {
        const r = await fetch(`${BASE_HTTP}/api/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          body: JSON.stringify({ username: 'bruteforce_user', password: `wrong-${i}` }),
        });
        assert.equal(r.status, 401);
      }
      const locked = await fetch(`${BASE_HTTP}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ username: 'bruteforce_user', password: 'wrong-final' }),
      });
      assert.equal(locked.status, 429, `Expected 429 lockout, got ${locked.status}`);
    });

    // 8. Valid Login sets HttpOnly + SameSite=Strict Cookie (NO token leaked in JSON body)
    let sessionCookie = '';
    await test('8. Valid login sets HttpOnly SameSite=Strict cookie & hides token from JS', async () => {
      const res = await fetch(`${BASE_HTTP}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ username: 'admin', password: ADMIN_PASS }),
      });
      assert.equal(res.status, 200);
      const setCookie = res.headers.get('set-cookie') || '';
      assert.ok(setCookie.includes('pp_admin_session='), 'Session cookie missing');
      assert.ok(setCookie.includes('HttpOnly'), 'Cookie must be HttpOnly');
      assert.ok(setCookie.includes('SameSite=Strict'), 'Cookie must be SameSite=Strict');
      const body = await res.json();
      assert.equal(body.token, undefined, 'JWT must NOT be exposed in JSON body');
      sessionCookie = setCookie.split(';')[0];
    });

    // 9. CSRF Header Enforcement on Authenticated Admin Mutation
    await test('9. Admin mutation without X-Requested-With CSRF header rejected (403)', async () => {
      const res = await fetch(`${BASE_HTTP}/api/admin/faqs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
        body: JSON.stringify({ question_uk: 'CSRF?', answer_uk: 'Should fail' }),
      });
      assert.equal(res.status, 403);
    });

    // 10. File Upload Protection (Magic Bytes Spoof + SVG Rejection + Size Cap)
    await test('10. Spoofed PNG magic bytes, SVG, and >2MB uploads rejected', async () => {
      const fakePng = `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`;
      const r1 = await fetch(`${BASE_HTTP}/api/admin/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Cookie: sessionCookie,
        },
        body: JSON.stringify({ filename: '../../evil.php.png', dataUrl: fakePng }),
      });
      assert.equal(r1.status, 400);

      const svgUpload = `data:image/svg+xml;base64,${Buffer.from('<svg onload=alert(1)></svg>').toString('base64')}`;
      const r2 = await fetch(`${BASE_HTTP}/api/admin/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Cookie: sessionCookie,
        },
        body: JSON.stringify({ filename: 'xss.svg', dataUrl: svgUpload }),
      });
      assert.equal(r2.status, 400);

      // Oversized payload > 2MB
      const bigBuf = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
        Buffer.alloc(2.2 * 1024 * 1024),
      ]);
      const r3 = await fetch(`${BASE_HTTP}/api/admin/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Cookie: sessionCookie,
        },
        body: JSON.stringify({ filename: 'huge.png', dataUrl: `data:image/png;base64,${bigBuf.toString('base64')}` }),
      });
      assert.ok(r3.status === 400 || r3.status === 413, `Expected 400/413, got ${r3.status}`);
    });

    // 11. Security Audit Log Recorded All Suspicious Events
    await test('11. Security audit log recorded probes, XSS, CSRF, lockout & rejected uploads', async () => {
      const res = await fetch(`${BASE_HTTP}/api/admin/security-logs`, {
        headers: { Cookie: sessionCookie, 'X-Requested-With': 'XMLHttpRequest' },
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      const types = new Set(data.logs.map((l) => l.event_type));
      assert.ok(types.has('SUSPICIOUS_PATH_PROBE'), 'Missing SUSPICIOUS_PATH_PROBE log');
      assert.ok(types.has('VALIDATION_XSS_ATTEMPT'), 'Missing VALIDATION_XSS_ATTEMPT log');
      assert.ok(types.has('CSRF_BLOCKED'), 'Missing CSRF_BLOCKED log');
      assert.ok(types.has('LOGIN_LOCKED'), 'Missing LOGIN_LOCKED log');
      assert.ok(types.has('UPLOAD_REJECTED'), 'Missing UPLOAD_REJECTED log');
      assert.ok(types.has('LOGIN_SUCCESS'), 'Missing LOGIN_SUCCESS log');
    });

    // 12. Logout Revokes Session Cookie Server-Side (token_version incremented)
    await test('12. Logout invalidates old HttpOnly cookie server-side', async () => {
      const out = await fetch(`${BASE_HTTP}/api/admin/logout`, {
        method: 'POST',
        headers: { Cookie: sessionCookie, 'X-Requested-With': 'XMLHttpRequest' },
      });
      assert.equal(out.status, 200);

      // Replaying the old captured cookie MUST fail with 401!
      const replay = await fetch(`${BASE_HTTP}/api/admin/dashboard`, {
        headers: { Cookie: sessionCookie },
      });
      assert.equal(replay.status, 401, 'Revoked session cookie must be rejected');
    });
  } finally {
    server.kill('SIGTERM');
  }

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n=== SECURITY SUITE RESULT: ${passed}/${results.length} PASSED, ${failed} FAILED ===\n`);

  if (failed > 0) {
    if (stderr) console.error('Server stderr:\n', stderr);
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
