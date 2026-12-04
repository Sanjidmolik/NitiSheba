import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { copy } from '../../src/i18n/translations.ts';
import {
  downloadAgreementPdf,
  downloadDisputeSummaryPdf,
  downloadReceiptPdf,
  downloadRentHistoryReportPdf,
  downloadSettlementPdf,
} from '../../src/lib/pdf.ts';

function collectKeys(obj: unknown, prefix = ''): string[] {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return [prefix];
  }
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

function run() {
  console.log('1. Verifying EN vs BN translation dictionary key parity...');
  const enKeys = collectKeys(copy.en);
  const bnKeys = collectKeys(copy.bn);
  assert.deepEqual(enKeys, bnKeys, 'English and Bangla dictionaries must share identical keys');
  assert.ok(enKeys.length >= 25, 'Expected comprehensive bilingual dictionary');

  console.log('2. Verifying jsPDF outputs for all 5 document generators...');
  const origCwd = process.cwd();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nitisheba-pdf-test-'));
  process.chdir(tmpDir);

  try {
    const sampleAgreement = {
      id: 1,
      agreement_code: 'NS-AGR-0001',
      property_id: 1,
      landlord_id: 2,
      tenant_id: 1,
      parent_agreement_id: null,
      agreement_type: 'residential' as const,
      monthly_rent_bdt: 28000,
      security_deposit_bdt: 56000,
      service_charge_bdt: 3500,
      utility_terms: 'DESCO prepaid meter & Titas gas paid by tenant.',
      start_date: '2026-01-01',
      end_date: '2026-12-31',
      notice_period_days: 60,
      rent_due_day: 5,
      annual_increment_pct: 5,
      special_clauses: 'No subletting without written consent.',
      landlord_confirmed: 1,
      tenant_confirmed: 1,
      landlord_confirmed_at: '2026-01-01T10:00:00Z',
      tenant_confirmed_at: '2026-01-01T12:00:00Z',
      status: 'active' as const,
      created_at: '2026-01-01T09:00:00Z',
      updated_at: '2026-01-01T12:00:00Z',
      property_title: 'Dhanmondi Lakeview Flat 4A',
      property_address: 'Road 9/A, Dhanmondi',
      property_area: 'Dhanmondi',
      property_district: 'Dhaka',
      property_unit: '4A',
      landlord_name: 'Karim Landlord',
      landlord_email: 'landlord@nitisheba.bd',
      tenant_name: 'Rahim Tenant',
      tenant_email: 'tenant@nitisheba.bd',
    };

    const samplePayment = {
      id: 1,
      receipt_number: 'NS-RCP-0001',
      agreement_id: 1,
      recorded_by: 1,
      billing_month: '2026-03',
      amount_bdt: 28000,
      utility_amount_bdt: 3500,
      payment_method: 'bkash' as const,
      payment_date: '2026-03-04',
      reference_note: 'TRX998811',
      status: 'verified' as const,
      verified_by: 2,
      created_at: '2026-03-04T11:00:00Z',
      agreement_code: 'NS-AGR-0001',
      property_title: 'Dhanmondi Lakeview Flat 4A',
      property_unit: '4A',
      tenant_name: 'Rahim Tenant',
      landlord_name: 'Karim Landlord',
      recorded_by_name: 'Rahim Tenant',
    };

    const sampleDispute = {
      id: 1,
      case_number: 'NS-DSP-0001',
      agreement_id: 1,
      filed_by: 1,
      respondent_id: 2,
      mediator_id: 3,
      category: 'maintenance' as const,
      title: 'Water pump repair cost allocation',
      description: 'Shared building water pump failed requiring urgent replacement.',
      claimed_amount_bdt: 4500,
      status: 'in_mediation' as const,
      created_at: '2026-03-10T09:00:00Z',
      updated_at: '2026-03-12T15:00:00Z',
      agreement_code: 'NS-AGR-0001',
      filed_by_name: 'Rahim Tenant',
      filed_by_role: 'tenant' as const,
      respondent_name: 'Karim Landlord',
      respondent_role: 'landlord' as const,
      mediator_name: 'Advocate Nusrat',
    };

    const sampleSettlement = {
      id: 1,
      dispute_id: 1,
      mediator_id: 3,
      summary: 'Parties agreed to split structural pump repair equally.',
      agreed_terms: 'Landlord credits BDT 2,250 against next monthly service charge.',
      compensation_bdt: 2250,
      compliance_deadline: '2026-04-05',
      tenant_accepted: 1,
      landlord_accepted: 1,
      finalized_at: '2026-03-15T14:00:00Z',
      created_at: '2026-03-14T10:00:00Z',
      mediator_name: 'Advocate Nusrat',
    };

    downloadAgreementPdf(sampleAgreement);
    downloadReceiptPdf(samplePayment);
    downloadRentHistoryReportPdf([samplePayment], 'Rahim Tenant');
    downloadDisputeSummaryPdf(sampleDispute, [], []);
    downloadSettlementPdf(sampleDispute, sampleSettlement);

    const files = fs.readdirSync(tmpDir).filter((f) => f.endsWith('.pdf'));
    assert.equal(files.length, 5, 'Expected 5 generated PDF files');
    assert.ok(files.includes('NS-AGR-0001.pdf'));
    assert.ok(files.includes('NS-RCP-0001.pdf'));
    assert.ok(files.some((f) => f.startsWith('NitiSheba-Rent-History-')));
    assert.ok(files.includes('NS-DSP-0001-Summary.pdf'));
    assert.ok(files.includes('NS-DSP-0001-Settlement.pdf'));

    for (const file of files) {
      const buf = fs.readFileSync(path.join(tmpDir, file));
      assert.equal(buf.subarray(0, 5).toString('ascii'), '%PDF-', `Expected valid PDF header in ${file}`);
      assert.ok(buf.byteLength > 1000, `Expected non-empty PDF output for ${file}`);
    }
  } finally {
    process.chdir(origCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log('ALL FRONTEND PDF & I18N CHECKS PASSED!');
}

run();
