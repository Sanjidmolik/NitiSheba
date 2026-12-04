import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://localhost:3000';

async function req(urlPath, opts = {}) {
  const res = await fetch(`${BASE}${urlPath}`, opts);
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : await res.arrayBuffer();
  return { status: res.status, data, headers: res.headers };
}

function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

// 1x1 PNG binary fixture for multipart evidence testing
const PNG_1X1_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

async function run() {
  const stamp = Date.now();
  const landlordEmail = `wf_landlord_${stamp}@nitisheba.test`;
  const tenantEmail = `wf_tenant_${stamp}@nitisheba.test`;
  const mediatorEmail = `wf_mediator_${stamp}@nitisheba.test`;
  const tempAdminEmail = `wf_admin_${stamp}@nitisheba.test`;
  const tempAdminRawToken = `wf_admin_tok_${crypto.randomBytes(16).toString('hex')}`;
  const uploadedFilesToClean = [];

  try {
    console.log('1. Registering fresh Landlord, Tenant, and Mediator accounts...');
    const landlordReg = await req('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Workflow Landlord',
        email: landlordEmail,
        phone: '+8801710000001',
        password: 'Password123!',
        role: 'landlord',
      }),
    });
    assert.equal(landlordReg.status, 201);
    const landlordToken = landlordReg.data.token;

    const tenantReg = await req('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Workflow Tenant',
        email: tenantEmail,
        phone: '+8801710000002',
        password: 'Password123!',
        role: 'tenant',
      }),
    });
    assert.equal(tenantReg.status, 201);
    const tenantToken = tenantReg.data.token;

    const mediatorReg = await req('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Workflow Mediator',
        email: mediatorEmail,
        phone: '+8801710000003',
        password: 'Password123!',
        role: 'mediator',
        license_no: `BD-MED-${stamp}`,
        specialization: 'Residential Tenancy Mediation',
        organization: 'Dhaka Mediation Desk',
      }),
    });
    assert.equal(mediatorReg.status, 201);
    const mediatorToken = mediatorReg.data.token;
    const mediatorUserId = mediatorReg.data.user.id;

    // Create ephemeral admin session in SQLite to exercise real Admin governance HTTP routes without mutating real admin state
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync('data/nitisheba.db');
    const now = new Date().toISOString();
    const adminId = Number(
      db
        .prepare(
          `INSERT INTO users (full_name, email, phone, nid_number, password_hash, role, preferred_language, is_active, created_at, updated_at)
           VALUES (?, ?, ?, '', 'test-ephemeral', 'admin', 'en', 1, ?, ?)`
        )
        .run('Workflow Temp Admin', tempAdminEmail, '+8801710000099', now, now).lastInsertRowid
    );
    const tokenHash = crypto.createHash('sha256').update(tempAdminRawToken).digest('hex');
    const expires = new Date(Date.now() + 3600 * 1000).toISOString();
    db.prepare('INSERT INTO sessions (user_id, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
      adminId,
      tokenHash,
      now,
      expires
    );
    const mediatorRow = db.prepare('SELECT id FROM mediators WHERE user_id = ?').get(mediatorUserId);
    db.close();

    console.log('2. Testing Property lifecycle (Add -> Edit -> Unauthorized block)...');
    const propRes = await req('/api/properties', {
      method: 'POST',
      headers: { ...authHeader(landlordToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Uttara Sector 7 Duplex',
        property_type: 'residential',
        division: 'Dhaka',
        district: 'Dhaka',
        area: 'Uttara',
        address: 'Road 12, Sector 7, Uttara',
        unit_number: '3A',
        num_rooms: 3,
        floor_area_sqft: 1350,
        base_rent_bdt: 26000,
        security_deposit_bdt: 52000,
      }),
    });
    assert.equal(propRes.status, 201);
    const propertyId = propRes.data.property.id;

    const editPropRes = await req(`/api/properties/${propertyId}`, {
      method: 'PATCH',
      headers: { ...authHeader(landlordToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({ base_rent_bdt: 27000 }),
    });
    assert.equal(editPropRes.status, 200);
    assert.equal(editPropRes.data.property.base_rent_bdt, 27000);

    const tenantEditProp = await req(`/api/properties/${propertyId}`, {
      method: 'PATCH',
      headers: { ...authHeader(tenantToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({ base_rent_bdt: 100 }),
    });
    assert.equal(tenantEditProp.status, 403);

    console.log('3. Testing Tenant -> Landlord Rental Request workflow...');
    const rentalRequestRes = await req('/api/rental-requests', {
      method: 'POST',
      headers: { ...authHeader(tenantToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        property_id: propertyId,
        preferred_move_in_date: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        message: 'I am interested in renting this property.',
      }),
    });
    assert.equal(rentalRequestRes.status, 201);
    assert.equal(rentalRequestRes.data.request.status, 'pending');
    const landlordRequests = await req('/api/rental-requests', { headers: authHeader(landlordToken) });
    assert.equal(landlordRequests.status, 200);
    assert.ok(landlordRequests.data.requests.some((item) => item.id === rentalRequestRes.data.request.id));
    const acceptRentalRequest = await req(`/api/rental-requests/${rentalRequestRes.data.request.id}/respond`, {
      method: 'PATCH',
      headers: { ...authHeader(landlordToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'accepted', response: 'Your request is approved.' }),
    });
    assert.equal(acceptRentalRequest.status, 200);
    assert.equal(acceptRentalRequest.data.request.status, 'accepted');
    const tenantRequests = await req('/api/rental-requests', { headers: authHeader(tenantToken) });
    assert.ok(tenantRequests.data.requests.some((item) => item.id === rentalRequestRes.data.request.id && item.status === 'accepted'));

    console.log('4. Testing Rental Agreement workflow (Draft -> Approve -> Renew -> Terminate)...');
    const agrRes = await req('/api/agreements', {
      method: 'POST',
      headers: { ...authHeader(landlordToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        property_id: propertyId,
        tenant_email: tenantEmail,
        agreement_type: 'residential',
        monthly_rent_bdt: 27000,
        security_deposit_bdt: 54000,
        service_charge_bdt: 2500,
        utility_terms: 'Tenant pays electricity and gas directly by meter.',
        start_date: '2026-01-01',
        end_date: '2026-12-31',
        notice_period_days: 60,
        rent_due_day: 5,
        annual_increment_pct: 5,
        special_clauses: 'Standard residential covenant.',
      }),
    });
    assert.equal(agrRes.status, 201);
    const agreementId = agrRes.data.agreement.id;
    assert.equal(agrRes.data.agreement.status, 'pending_tenant');

    const confirmRes = await req(`/api/agreements/${agreementId}/confirm`, {
      method: 'POST',
      headers: authHeader(tenantToken),
    });
    assert.equal(confirmRes.status, 200);
    assert.equal(confirmRes.data.agreement.status, 'active');

    console.log('4. Testing Rent Management (Valid payment, Invalid amount 400, History, Verification)...');
    const invalidPayRes = await req('/api/payments', {
      method: 'POST',
      headers: { ...authHeader(tenantToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agreement_id: agreementId,
        billing_month: '2026-11',
        amount_bdt: -5000,
        utility_amount_bdt: 0,
        payment_method: 'bkash',
        payment_date: '2026-11-04',
      }),
    });
    assert.equal(invalidPayRes.status, 400);

    const payRes = await req('/api/payments', {
      method: 'POST',
      headers: { ...authHeader(tenantToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agreement_id: agreementId,
        billing_month: '2026-11',
        amount_bdt: 27000,
        utility_amount_bdt: 2500,
        payment_method: 'bkash',
        payment_date: '2026-11-04',
        reference_note: 'TRX-WF-01',
      }),
    });
    assert.equal(payRes.status, 201);
    const paymentId = payRes.data.payment.id;
    assert.equal(payRes.data.payment.status, 'recorded');

    const verifyPayRes = await req(`/api/payments/${paymentId}/verify`, {
      method: 'POST',
      headers: authHeader(landlordToken),
    });
    assert.equal(verifyPayRes.status, 200);
    assert.equal(verifyPayRes.data.payment.status, 'verified');

    console.log('5. Testing Dispute Submission & Private Evidence Upload/Download...');
    const disputeRes = await req('/api/disputes', {
      method: 'POST',
      headers: { ...authHeader(tenantToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agreement_id: agreementId,
        category: 'maintenance',
        title: 'Roof waterproofing leakage check',
        description: 'Seasonal rain caused ceiling dampness in bedroom 2 requiring repair inspection.',
        claimed_amount_bdt: 6000,
      }),
    });
    assert.equal(disputeRes.status, 201);
    const disputeId = disputeRes.data.dispute.id;

    const evForm = new FormData();
    evForm.append('file', new Blob([PNG_1X1_BYTES], { type: 'image/png' }), 'leak_photo.png');
    evForm.append('caption', 'Ceiling inspection photo');
    const evUpload = await req(`/api/disputes/${disputeId}/evidence`, {
      method: 'POST',
      headers: authHeader(tenantToken),
      body: evForm,
    });
    assert.equal(evUpload.status, 201);
    const evidenceId = evUpload.data.evidence.id;

    const evDownload = await req(`/api/evidence/${evidenceId}/download`, {
      headers: authHeader(landlordToken),
    });
    assert.equal(evDownload.status, 200);
    assert.ok(evDownload.data.byteLength === PNG_1X1_BYTES.length);

    console.log('6. Testing Admin Mediator Verification, Case Assignment, Mediation Session & Settlement...');
    const verifyMed = await req(`/api/admin/mediators/${mediatorRow.id}/verify`, {
      method: 'PATCH',
      headers: { ...authHeader(tempAdminRawToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({ verification_status: 'verified' }),
    });
    assert.equal(verifyMed.status, 200);

    const assignMed = await req(`/api/admin/disputes/${disputeId}/assign-mediator`, {
      method: 'POST',
      headers: { ...authHeader(tempAdminRawToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({ mediator_user_id: mediatorUserId }),
    });
    assert.equal(assignMed.status, 200);
    assert.equal(assignMed.data.dispute.status, 'mediation_assigned');

    const medCases = await req('/api/disputes', { headers: authHeader(mediatorToken) });
    assert.equal(medCases.status, 200);
    assert.ok(medCases.data.disputes.some((d) => d.id === disputeId));

    const sessionRes = await req(`/api/disputes/${disputeId}/sessions`, {
      method: 'POST',
      headers: { ...authHeader(mediatorToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scheduled_at: '2026-12-10 15:00',
        session_mode: 'online_video',
        meeting_reference: 'NS-ROOM-WF-01',
        agenda: 'Review ceiling dampness photos and agree repair timeline.',
      }),
    });
    assert.equal(sessionRes.status, 201);
    const sessionId = sessionRes.data.session.id;

    const updateSession = await req(`/api/mediation/sessions/${sessionId}`, {
      method: 'PATCH',
      headers: { ...authHeader(mediatorToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'completed', mediator_notes: 'Parties reached amicable consensus.' }),
    });
    assert.equal(updateSession.status, 200);
    assert.equal(updateSession.data.session.status, 'completed');

    const settlementRes = await req(`/api/disputes/${disputeId}/settlement`, {
      method: 'POST',
      headers: { ...authHeader(mediatorToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        summary: 'Landlord undertakes ceiling waterproofing within 10 days.',
        agreed_terms: 'Contractor repairs ceiling by 2026-12-20; BDT 3,000 adjustment applied.',
        compensation_bdt: 3000,
        compliance_deadline: '2026-12-20',
      }),
    });
    assert.equal(settlementRes.status, 201);
    const settlementId = settlementRes.data.settlement.id;

    const tenantAccept = await req(`/api/settlements/${settlementId}/accept`, {
      method: 'POST',
      headers: authHeader(tenantToken),
    });
    assert.equal(tenantAccept.status, 200);
    assert.equal(tenantAccept.data.settlement.tenant_accepted, 1);
    assert.equal(tenantAccept.data.settlement.finalized_at, null);

    const landlordAccept = await req(`/api/settlements/${settlementId}/accept`, {
      method: 'POST',
      headers: authHeader(landlordToken),
    });
    assert.equal(landlordAccept.status, 200);
    assert.equal(landlordAccept.data.settlement.landlord_accepted, 1);
    assert.ok(landlordAccept.data.settlement.finalized_at, 'Dual acceptance must finalize settlement');

    const finalDispute = await req(`/api/disputes/${disputeId}`, {
      headers: authHeader(tenantToken),
    });
    assert.equal(finalDispute.status, 200);
    assert.equal(finalDispute.data.dispute.status, 'resolved');

    console.log('7. Testing Direct Messaging & Agreement Renewal/Termination...');
    const convCreate = await req('/api/conversations', {
      method: 'POST',
      headers: { ...authHeader(tenantToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipient_email: landlordEmail,
        subject: 'Waterproofing follow-up',
        body: 'Hello, checking on the contractor visit schedule.',
        agreement_id: agreementId,
      }),
    });
    assert.equal(convCreate.status, 201);
    const convId = convCreate.data.conversation.id;

    const msgSend = await req(`/api/conversations/${convId}/messages`, {
      method: 'POST',
      headers: { ...authHeader(tenantToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: 'Thank you for confirming the repair schedule.' }),
    });
    assert.equal(msgSend.status, 201);

    const landlordMsgs = await req(`/api/conversations/${convId}/messages`, {
      headers: authHeader(landlordToken),
    });
    assert.equal(landlordMsgs.status, 200);
    assert.ok(landlordMsgs.data.messages.some((m) => m.body.includes('Thank you for confirming')));

    const renewRes = await req(`/api/agreements/${agreementId}/renew`, {
      method: 'POST',
      headers: { ...authHeader(landlordToken), 'Content-Type': 'application/json' },
      body: JSON.stringify({ start_date: '2027-01-01', end_date: '2027-12-31', monthly_rent_bdt: 28000 }),
    });
    assert.equal(renewRes.status, 201);
    assert.equal(renewRes.data.agreement.parent_agreement_id, agreementId);

    const termRes = await req(`/api/agreements/${renewRes.data.agreement.id}/terminate`, {
      method: 'POST',
      headers: authHeader(landlordToken),
    });
    assert.equal(termRes.status, 200);
    assert.equal(termRes.data.agreement.status, 'terminated');

    console.log('8. Verifying Database PRAGMA foreign_key_check integrity...');
    const dbVerify = new DatabaseSync('data/nitisheba.db');
    const fkIssues = dbVerify.prepare('PRAGMA foreign_key_check').all();
    assert.equal(fkIssues.length, 0, 'Database must have zero foreign-key violations');

    const storedEv = dbVerify
      .prepare('SELECT stored_filename FROM dispute_evidence WHERE dispute_id = ?')
      .all(disputeId);
    for (const row of storedEv) {
      uploadedFilesToClean.push(path.resolve(process.cwd(), 'storage', 'private', String(row.stored_filename)));
    }
    dbVerify.close();
  } finally {
    console.log('9. Cleaning up temporary workflow test records & uploaded files...');
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync('data/nitisheba.db');
    const userRows = db
      .prepare('SELECT id FROM users WHERE email IN (?, ?, ?, ?)')
      .all(landlordEmail, tenantEmail, mediatorEmail, tempAdminEmail);
    const userIds = userRows.map((r) => Number(r.id));
    if (userIds.length > 0) {
      const ph = userIds.map(() => '?').join(',');
      db.prepare(`DELETE FROM messages WHERE sender_id IN (${ph})`).run(...userIds);
      db.prepare(
        `DELETE FROM conversations WHERE participant_one_id IN (${ph}) OR participant_two_id IN (${ph}) OR mediator_id IN (${ph})`
      ).run(...userIds, ...userIds, ...userIds);
      db.prepare(`DELETE FROM settlements WHERE mediator_id IN (${ph})`).run(...userIds);
      db.prepare(`DELETE FROM mediation_sessions WHERE mediator_id IN (${ph})`).run(...userIds);
      db.prepare(`DELETE FROM dispute_evidence WHERE uploaded_by IN (${ph})`).run(...userIds);
      db.prepare(
        `DELETE FROM disputes WHERE filed_by IN (${ph}) OR respondent_id IN (${ph}) OR mediator_id IN (${ph})`
      ).run(...userIds, ...userIds, ...userIds);
      db.prepare(`DELETE FROM payments WHERE recorded_by IN (${ph})`).run(...userIds);
      db.prepare(`DELETE FROM agreements WHERE landlord_id IN (${ph}) OR tenant_id IN (${ph})`).run(
        ...userIds,
        ...userIds
      );
      db.prepare(`DELETE FROM properties WHERE landlord_id IN (${ph})`).run(...userIds);
      db.prepare(`DELETE FROM audit_logs WHERE actor_id IN (${ph})`).run(...userIds);
      db.prepare(`DELETE FROM notifications WHERE user_id IN (${ph})`).run(...userIds);
      db.prepare(`DELETE FROM users WHERE id IN (${ph})`).run(...userIds);
    }
    db.close();

    for (const fp of uploadedFilesToClean) {
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
  }

  console.log('FULL END-TO-END WORKFLOW & DATABASE INTEGRITY PASSED!');
}

run().catch((err) => {
  console.error('WORKFLOW TEST FAILED:', err);
  process.exit(1);
});
