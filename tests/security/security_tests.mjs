import assert from 'node:assert/strict';
import path from 'node:path';
import { PRIVATE_STORAGE_DIR, resolveConfinedFile } from '../../server/common/storage.ts';

const BASE = 'http://localhost:3000';

async function req(urlPath, opts = {}) {
  const res = await fetch(`${BASE}${urlPath}`, opts);
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data, headers: res.headers };
}

function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

async function run() {
  console.log('1. Verifying invalid credentials & session revocation on logout...');
  const badLogin = await req('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'tenant@nitisheba.bd', password: 'WrongPassword999!' }),
  });
  assert.equal(badLogin.status, 401);

  const demoTenant = await req('/api/auth/demo-signin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'tenant' }),
  });
  assert.equal(demoTenant.status, 200);
  const tenantToken = demoTenant.data.token;

  const logoutSessionRes = await req('/api/auth/demo-signin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'landlord' }),
  });
  assert.equal(logoutSessionRes.status, 200);
  const shortLivedToken = logoutSessionRes.data.token;

  const logoutRes = await req('/api/auth/logout', {
    method: 'POST',
    headers: authHeader(shortLivedToken),
  });
  assert.equal(logoutRes.status, 200);

  const afterLogoutMe = await req('/api/auth/me', {
    headers: authHeader(shortLivedToken),
  });
  assert.equal(afterLogoutMe.status, 401, 'Logged out token must be rejected immediately');

  console.log('2. Verifying RBAC privilege escalation protections...');
  const regAdmin = await req('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: 'Escalation Test',
      email: `esc_${Date.now()}@example.com`,
      phone: '+8801711112222',
      password: 'Password123!',
      role: 'admin',
    }),
  });
  assert.equal(regAdmin.status, 403);

  const tenantAdminAccess = await req('/api/admin/overview', {
    headers: authHeader(tenantToken),
  });
  assert.equal(tenantAdminAccess.status, 403);

  const tenantCreateProperty = await req('/api/properties', {
    method: 'POST',
    headers: { ...authHeader(tenantToken), 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Unauthorized Unit' }),
  });
  assert.equal(tenantCreateProperty.status, 403);

  const tenantProposeSettlement = await req('/api/disputes/1/settlement', {
    method: 'POST',
    headers: { ...authHeader(tenantToken), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      summary: 'Attempted unauthorized settlement',
      agreed_terms: 'Tenant attempts to override mediator',
      compensation_bdt: 1000,
      compliance_deadline: '2026-12-31',
    }),
  });
  assert.equal(tenantProposeSettlement.status, 403);

  console.log('3. Verifying SQL injection parameterization & XSS/HTTP header hardening...');
  const sqliLogin = await req('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: "' OR '1'='1' --", password: "' OR '1'='1" }),
  });
  assert.equal(sqliLogin.status, 401);

  const sqliSearch = await req("/api/legal-articles?q=' OR 1=1; DROP TABLE users; --");
  assert.equal(sqliSearch.status, 200);
  assert.equal(sqliSearch.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(sqliSearch.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(sqliSearch.headers.get('x-powered-by'), null);

  console.log('4. Verifying file upload MIME rejection & path traversal confinement...');
  const outsiderEmail = `sec_outsider_${Date.now()}@nitisheba.test`;
  const outsiderReg = await req('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: 'Security Outsider',
      email: outsiderEmail,
      phone: '+8801788887777',
      password: 'Password123!',
      role: 'tenant',
    }),
  });
  assert.equal(outsiderReg.status, 201);
  const outsiderToken = outsiderReg.data.token;

  // Cross-tenant object-level checks
  const unauthPropertyPatch = await req('/api/properties/1', {
    method: 'PATCH',
    headers: { ...authHeader(outsiderToken), 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'Hijacked Property' }),
  });
  assert.equal(unauthPropertyPatch.status, 403);

  const unauthAgrConfirm = await req('/api/agreements/1/confirm', {
    method: 'POST',
    headers: authHeader(outsiderToken),
  });
  assert.equal(unauthAgrConfirm.status, 403);

  // Disallowed file MIME (.html script upload) must be rejected by Multer fileFilter
  const tenantDisputes = await req('/api/disputes', { headers: authHeader(tenantToken) });
  assert.equal(tenantDisputes.status, 200);
  const targetDisputeId = tenantDisputes.data.disputes[0].id;

  const badForm = new FormData();
  badForm.append('file', new Blob(['<script>alert(1)</script>'], { type: 'text/html' }), 'evil.html');
  badForm.append('caption', 'XSS attempt');
  const badUpload = await req(`/api/disputes/${targetDisputeId}/evidence`, {
    method: 'POST',
    headers: authHeader(tenantToken),
    body: badForm,
  });
  assert.equal(badUpload.status, 400);

  // Path traversal checks on resolveConfinedFile
  assert.equal(resolveConfinedFile(PRIVATE_STORAGE_DIR, '../package.json'), null);
  assert.equal(resolveConfinedFile(PRIVATE_STORAGE_DIR, '..\\..\\etc\\passwd'), null);
  assert.equal(resolveConfinedFile(PRIVATE_STORAGE_DIR, path.join('sub', 'file.pdf')), null);

  console.log('5. Cleaning up temporary security test user...');
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync('data/nitisheba.db');
  db.prepare('DELETE FROM users WHERE email = ?').run(outsiderEmail);
  db.close();

  console.log('ALL SECURITY REGRESSION CHECKS PASSED!');
}

run().catch((err) => {
  console.error('SECURITY TEST FAILED:', err);
  process.exit(1);
});
