import assert from 'node:assert/strict';

const BASE = 'http://localhost:3000';

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, opts);
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data, headers: res.headers };
}

function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

async function run() {
  console.log('1. Checking unauthenticated access protection, security headers & public endpoints...');
  const pubArticles = await req('/api/legal-articles');
  assert.equal(pubArticles.status, 200);
  assert.ok(pubArticles.data.articles.length >= 6, 'Expected seeded legal articles');
  assert.equal(pubArticles.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(pubArticles.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(pubArticles.headers.get('x-powered-by'), null);

  const viteClient = await req('/@vite/client');
  if (viteClient.status === 200 && typeof viteClient.data === 'string') {
    assert.ok(
      !viteClient.data.includes('const hmrPort = 24678'),
      'Vite client must not hardcode unreachable port 24678'
    );
  }

  const unauthDisputes = await req('/api/disputes');
  assert.equal(unauthDisputes.status, 401);

  console.log('2. Checking privilege escalation block on /api/auth/register...');
  const adminRegAttempt = await req('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: 'Bad Actor',
      email: `bad_${Date.now()}@example.com`,
      phone: '+8801711111111',
      password: 'Password123!',
      role: 'admin',
    }),
  });
  assert.equal(adminRegAttempt.status, 403);

  console.log('3. Registering fresh tenant outsider, testing email verification & password reset...');
  const outsiderEmail = `outsider_${Date.now()}@nitisheba.test`;
  const regOutsider = await req('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: 'Outsider Tenant',
      email: outsiderEmail,
      phone: '+8801799999999',
      password: 'OldPassword123!',
      role: 'tenant',
    }),
  });
  assert.equal(regOutsider.status, 201);
  const outsiderToken = regOutsider.data.token;

  const verifyReq = await req('/api/auth/verify-email/request', {
    method: 'POST',
    headers: authHeader(outsiderToken),
  });
  assert.equal(verifyReq.status, 200);
  if (verifyReq.data.previewCode) {
    const verifyConf = await req('/api/auth/verify-email/confirm', {
      method: 'POST',
      headers: { ...authHeader(outsiderToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: verifyReq.data.previewCode }),
    });
    assert.equal(verifyConf.status, 200);
    assert.equal(verifyConf.data.user.email_verified, 1);
  }

  const resetReq = await req('/api/auth/password-reset/request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: outsiderEmail }),
  });
  assert.equal(resetReq.status, 200);
  if (resetReq.data.previewResetCode) {
    const resetConf = await req('/api/auth/password-reset/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: outsiderEmail,
        token: resetReq.data.previewResetCode,
        new_password: 'NewPassword456!',
      }),
    });
    assert.equal(resetConf.status, 200);
  }

  const loginNew = await req('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: outsiderEmail, password: 'NewPassword456!' }),
  });
  assert.equal(loginNew.status, 200);
  const freshOutsiderToken = loginNew.data.token;

  console.log('4. Signing in sample Tenant, Landlord, Mediator...');
  const tenantDemo = await req('/api/auth/demo-signin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'tenant' }),
  });
  const landlordDemo = await req('/api/auth/demo-signin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'landlord' }),
  });
  const mediatorDemo = await req('/api/auth/demo-signin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'mediator' }),
  });
  assert.equal(tenantDemo.status, 200);
  assert.equal(landlordDemo.status, 200);
  assert.equal(mediatorDemo.status, 200);

  const tenantToken = tenantDemo.data.token;
  const landlordToken = landlordDemo.data.token;
  const mediatorToken = mediatorDemo.data.token;

  console.log('5. Verifying Property CRUD, pagination, sorting & historical-agreement delete guard...');
  const propList = await req('/api/properties?page=1&limit=5&sort=rent_asc', {
    headers: authHeader(landlordToken),
  });
  assert.equal(propList.status, 200);
  assert.ok(propList.data.pagination && propList.data.pagination.limit === 5, 'Expected pagination metadata on properties');
  for (let i = 1; i < propList.data.properties.length; i++) {
    assert.ok(
      propList.data.properties[i].base_rent_bdt >= propList.data.properties[i - 1].base_rent_bdt,
      'Expected rent_asc sort order'
    );
  }

  const createProp = await req('/api/properties', {
    method: 'POST',
    headers: { ...authHeader(landlordToken), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Test Temp Unit',
      property_type: 'residential',
      division: 'Dhaka',
      district: 'Dhaka',
      area: 'Mirpur',
      address: 'Road 4, Mirpur DOHS',
      unit_number: '2B',
      num_rooms: 3,
      floor_area_sqft: 1100,
      base_rent_bdt: 22000,
      security_deposit_bdt: 44000,
    }),
  });
  assert.equal(createProp.status, 201);
  const tempPropId = createProp.data.property.id;

  const patchProp = await req(`/api/properties/${tempPropId}`, {
    method: 'PATCH',
    headers: { ...authHeader(landlordToken), 'Content-Type': 'application/json' },
    body: JSON.stringify({ num_rooms: 4 }),
  });
  assert.equal(patchProp.status, 200);
  assert.equal(patchProp.data.property.num_rooms, 4);

  const delProp = await req(`/api/properties/${tempPropId}`, {
    method: 'DELETE',
    headers: authHeader(landlordToken),
  });
  assert.equal(delProp.status, 200);

  // Property #1 has agreements -> must return 409
  const delProtectedProp = await req('/api/properties/1', {
    method: 'DELETE',
    headers: authHeader(landlordToken),
  });
  assert.equal(delProtectedProp.status, 409);

  console.log('6. Verifying cross-tenant RBAC isolation on Disputes, Evidence & Conversations...');
  const tDisputes = await req('/api/disputes?page=1&limit=10', { headers: authHeader(tenantToken) });
  assert.equal(tDisputes.status, 200);
  assert.ok(tDisputes.data.disputes.length >= 1);
  assert.ok(tDisputes.data.pagination, 'Expected pagination metadata on disputes');
  const firstDisputeId = tDisputes.data.disputes[0].id;

  // Outsider must get 403 on dispute dossier
  const outsiderDispute = await req(`/api/disputes/${firstDisputeId}`, {
    headers: authHeader(freshOutsiderToken),
  });
  assert.equal(outsiderDispute.status, 403);

  // Outsider must get 403 on conversation messages
  const tConvs = await req('/api/conversations', { headers: authHeader(tenantToken) });
  assert.equal(tConvs.status, 200);
  assert.ok(tConvs.data.conversations.length >= 1);
  const firstConvId = tConvs.data.conversations[0].id;

  const outsiderConv = await req(`/api/conversations/${firstConvId}/messages`, {
    headers: authHeader(freshOutsiderToken),
  });
  assert.equal(outsiderConv.status, 403);

  // Participant can read conversation messages & mediation sessions
  const tenantConv = await req(`/api/conversations/${firstConvId}/messages`, {
    headers: authHeader(tenantToken),
  });
  assert.equal(tenantConv.status, 200);

  const medSessions = await req('/api/mediation/sessions', { headers: authHeader(mediatorToken) });
  assert.equal(medSessions.status, 200);
  assert.ok(medSessions.data.sessions.length >= 1);

  console.log('7. Checking Rent Ledger pagination/filtering & Monthly Reminders...');
  const paymentsRes = await req('/api/payments?status=verified&page=1&limit=10', {
    headers: authHeader(tenantToken),
  });
  assert.equal(paymentsRes.status, 200);
  assert.ok(Array.isArray(paymentsRes.data.payments));
  assert.ok(Array.isArray(paymentsRes.data.outstanding));
  assert.ok(paymentsRes.data.pagination, 'Expected pagination metadata on payments');
  assert.ok(paymentsRes.data.payments.every((p) => p.status === 'verified'));

  const reminderRes = await req('/api/notifications/rent-reminders', {
    method: 'POST',
    headers: authHeader(landlordToken),
  });
  assert.equal(reminderRes.status, 200);

  console.log('8. Cleaning up temporary outsider test user...');
  // Cleanup temporary test user via node:sqlite directly so DB remains pristine
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync('data/nitisheba.db');
  db.prepare('DELETE FROM users WHERE email = ?').run(outsiderEmail);
  db.close();

  console.log('ALL RBAC AND MODULE INTEGRATION CHECKS PASSED!');
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
