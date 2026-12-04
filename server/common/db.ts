import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'nitisheba.db');

fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function writeAuditLog(params: {
  actorId: number | null;
  action: string;
  entityType: string;
  entityId?: number | string | null;
  details: string;
  ipAddress?: string;
}): void {
  db.prepare(`
    INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details, ip_address, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    params.actorId,
    params.action,
    params.entityType,
    params.entityId !== undefined && params.entityId !== null ? String(params.entityId) : null,
    params.details,
    params.ipAddress || 'server',
    new Date().toISOString()
  );
}

export function initializeDatabase(): void {
  // Check if migrating from v1 schema (missing audit_logs / mediation_sessions / user_profiles)
  const hasV2 = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='mediation_sessions'")
    .get();

  if (!hasV2) {
    db.exec('PRAGMA foreign_keys = OFF;');
    const tables = [
      'audit_logs',
      'platform_settings',
      'settlements',
      'messages',
      'conversations',
      'mediation_sessions',
      'notifications',
      'dispute_evidence',
      'evidence_files',
      'disputes',
      'payments',
      'agreements',
      'properties',
      'mediators',
      'user_profiles',
      'sessions',
      'legal_articles',
      'users',
    ];
    for (const tbl of tables) {
      db.exec(`DROP TABLE IF EXISTS ${tbl};`);
    }
    db.exec('PRAGMA foreign_keys = ON;');
  }

  db.exec(`
    -- 1. Users
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      nid_number TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('tenant', 'landlord', 'mediator', 'admin')),
      preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'bn')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Sessions (Auth Tokens)
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- 2. UserProfiles
    CREATE TABLE IF NOT EXISTS user_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT 'Dhaka',
      occupation TEXT NOT NULL DEFAULT '',
      emergency_contact TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      avatar_filename TEXT,
      email_verified INTEGER NOT NULL DEFAULT 0,
      verification_code TEXT,
      password_reset_token TEXT,
      reset_expires_at TEXT,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- 3. Mediators
    CREATE TABLE IF NOT EXISTS mediators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      license_no TEXT NOT NULL,
      specialization TEXT NOT NULL,
      organization TEXT NOT NULL,
      bio_en TEXT NOT NULL DEFAULT '',
      bio_bn TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'suspended')),
      verified_by INTEGER,
      verified_at TEXT,
      cases_resolved INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (verified_by) REFERENCES users(id)
    );

    -- 4. Properties
    CREATE TABLE IF NOT EXISTS properties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      landlord_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      property_type TEXT NOT NULL CHECK (property_type IN ('residential', 'commercial')),
      division TEXT NOT NULL,
      district TEXT NOT NULL,
      area TEXT NOT NULL,
      address TEXT NOT NULL,
      unit_number TEXT NOT NULL,
      num_rooms INTEGER NOT NULL DEFAULT 2 CHECK (num_rooms >= 1),
      floor_area_sqft INTEGER NOT NULL CHECK (floor_area_sqft > 0),
      base_rent_bdt INTEGER NOT NULL CHECK (base_rent_bdt >= 0),
      security_deposit_bdt INTEGER NOT NULL DEFAULT 0 CHECK (security_deposit_bdt >= 0),
      image_url TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'maintenance')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (landlord_id) REFERENCES users(id)
    );

    -- Additional property gallery images (existing image_url remains the cover image)
    CREATE TABLE IF NOT EXISTS property_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL,
      filename TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
    );

    -- 5. Agreements
    CREATE TABLE IF NOT EXISTS agreements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agreement_code TEXT NOT NULL UNIQUE,
      property_id INTEGER NOT NULL,
      landlord_id INTEGER NOT NULL,
      tenant_id INTEGER NOT NULL,
      parent_agreement_id INTEGER,
      agreement_type TEXT NOT NULL CHECK (agreement_type IN ('residential', 'commercial')),
      monthly_rent_bdt INTEGER NOT NULL CHECK (monthly_rent_bdt >= 0),
      security_deposit_bdt INTEGER NOT NULL CHECK (security_deposit_bdt >= 0),
      service_charge_bdt INTEGER NOT NULL DEFAULT 0 CHECK (service_charge_bdt >= 0),
      utility_terms TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      notice_period_days INTEGER NOT NULL DEFAULT 60 CHECK (notice_period_days >= 15),
      rent_due_day INTEGER NOT NULL DEFAULT 5 CHECK (rent_due_day BETWEEN 1 AND 28),
      annual_increment_pct REAL NOT NULL DEFAULT 5.0 CHECK (annual_increment_pct >= 0),
      special_clauses TEXT NOT NULL DEFAULT '',
      landlord_confirmed INTEGER NOT NULL DEFAULT 1,
      tenant_confirmed INTEGER NOT NULL DEFAULT 0,
      landlord_confirmed_at TEXT,
      tenant_confirmed_at TEXT,
      status TEXT NOT NULL DEFAULT 'pending_tenant' CHECK (status IN ('draft', 'pending_tenant', 'active', 'expired', 'terminated')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (property_id) REFERENCES properties(id),
      FOREIGN KEY (landlord_id) REFERENCES users(id),
      FOREIGN KEY (tenant_id) REFERENCES users(id),
      FOREIGN KEY (parent_agreement_id) REFERENCES agreements(id)
    );

    -- 6. Payments
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_number TEXT NOT NULL UNIQUE,
      agreement_id INTEGER NOT NULL,
      recorded_by INTEGER NOT NULL,
      billing_month TEXT NOT NULL,
      amount_bdt INTEGER NOT NULL CHECK (amount_bdt >= 0),
      utility_amount_bdt INTEGER NOT NULL DEFAULT 0 CHECK (utility_amount_bdt >= 0),
      payment_method TEXT NOT NULL CHECK (payment_method IN ('bank_transfer', 'bkash', 'nagad', 'cash', 'cheque')),
      payment_date TEXT NOT NULL,
      reference_note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded', 'verified', 'overdue')),
      verified_by INTEGER,
      created_at TEXT NOT NULL,
      FOREIGN KEY (agreement_id) REFERENCES agreements(id),
      FOREIGN KEY (recorded_by) REFERENCES users(id),
      FOREIGN KEY (verified_by) REFERENCES users(id)
    );

    -- 7. Disputes
    CREATE TABLE IF NOT EXISTS disputes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      case_number TEXT NOT NULL UNIQUE,
      agreement_id INTEGER,
      filed_by INTEGER NOT NULL,
      respondent_id INTEGER NOT NULL,
      mediator_id INTEGER,
      category TEXT NOT NULL CHECK (category IN (
        'unpaid_rent', 'security_deposit', 'rent_increase', 'eviction_notice',
        'maintenance', 'property_damage', 'utility_billing', 'contract_breach', 'other'
      )),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      claimed_amount_bdt INTEGER NOT NULL DEFAULT 0 CHECK (claimed_amount_bdt >= 0),
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN (
        'submitted', 'under_review', 'direct_negotiation', 'mediation_assigned',
        'in_mediation', 'resolved', 'closed'
      )),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (agreement_id) REFERENCES agreements(id),
      FOREIGN KEY (filed_by) REFERENCES users(id),
      FOREIGN KEY (respondent_id) REFERENCES users(id),
      FOREIGN KEY (mediator_id) REFERENCES users(id)
    );

    -- 8. DisputeEvidence
    CREATE TABLE IF NOT EXISTS dispute_evidence (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dispute_id INTEGER NOT NULL,
      uploaded_by INTEGER NOT NULL,
      original_filename TEXT NOT NULL,
      stored_filename TEXT NOT NULL UNIQUE,
      mime_type TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (dispute_id) REFERENCES disputes(id) ON DELETE CASCADE,
      FOREIGN KEY (uploaded_by) REFERENCES users(id)
    );

    -- 9. MediationSessions
    CREATE TABLE IF NOT EXISTS mediation_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dispute_id INTEGER NOT NULL,
      mediator_id INTEGER NOT NULL,
      scheduled_at TEXT NOT NULL,
      session_mode TEXT NOT NULL CHECK (session_mode IN ('online_video', 'audio_conference', 'written_review')),
      meeting_reference TEXT NOT NULL,
      agenda TEXT NOT NULL,
      mediator_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
      created_at TEXT NOT NULL,
      FOREIGN KEY (dispute_id) REFERENCES disputes(id) ON DELETE CASCADE,
      FOREIGN KEY (mediator_id) REFERENCES users(id)
    );

    -- 10. Conversations
    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      subject TEXT NOT NULL,
      dispute_id INTEGER UNIQUE,
      agreement_id INTEGER,
      participant_one_id INTEGER NOT NULL,
      participant_two_id INTEGER NOT NULL,
      mediator_id INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (dispute_id) REFERENCES disputes(id) ON DELETE CASCADE,
      FOREIGN KEY (agreement_id) REFERENCES agreements(id),
      FOREIGN KEY (participant_one_id) REFERENCES users(id),
      FOREIGN KEY (participant_two_id) REFERENCES users(id),
      FOREIGN KEY (mediator_id) REFERENCES users(id)
    );

    -- 11. Messages
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      dispute_id INTEGER,
      sender_id INTEGER NOT NULL,
      body TEXT NOT NULL,
      message_type TEXT NOT NULL DEFAULT 'party_message' CHECK (message_type IN ('party_message', 'mediator_note', 'system_event')),
      attachment_original_name TEXT,
      attachment_stored_name TEXT,
      attachment_mime_type TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
      FOREIGN KEY (dispute_id) REFERENCES disputes(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES users(id)
    );

    -- 12. Settlements
    CREATE TABLE IF NOT EXISTS settlements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dispute_id INTEGER NOT NULL UNIQUE,
      mediator_id INTEGER NOT NULL,
      summary TEXT NOT NULL,
      agreed_terms TEXT NOT NULL,
      compensation_bdt INTEGER NOT NULL DEFAULT 0 CHECK (compensation_bdt >= 0),
      compliance_deadline TEXT NOT NULL,
      tenant_accepted INTEGER NOT NULL DEFAULT 0,
      landlord_accepted INTEGER NOT NULL DEFAULT 0,
      finalized_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (dispute_id) REFERENCES disputes(id) ON DELETE CASCADE,
      FOREIGN KEY (mediator_id) REFERENCES users(id)
    );

    -- 13. Notifications
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title_en TEXT NOT NULL,
      title_bn TEXT NOT NULL,
      body_en TEXT NOT NULL,
      body_bn TEXT NOT NULL,
      link_tab TEXT NOT NULL,
      reference_id INTEGER,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- 14. LegalArticles
    CREATE TABLE IF NOT EXISTS legal_articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      article_type TEXT NOT NULL DEFAULT 'guide' CHECK (article_type IN ('guide', 'faq', 'template')),
      category TEXT NOT NULL,
      title_en TEXT NOT NULL,
      title_bn TEXT NOT NULL,
      summary_en TEXT NOT NULL,
      summary_bn TEXT NOT NULL,
      content_en TEXT NOT NULL,
      content_bn TEXT NOT NULL,
      checklist_en TEXT NOT NULL,
      checklist_bn TEXT NOT NULL,
      legal_reference TEXT NOT NULL,
      source_name TEXT NOT NULL DEFAULT 'Laws of Bangladesh (bdlaws.minlaw.gov.bd)',
      effective_date TEXT NOT NULL DEFAULT '1991-01-01',
      is_published INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    -- 15. AuditLogs
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT NOT NULL,
      ip_address TEXT NOT NULL DEFAULT 'server',
      created_at TEXT NOT NULL,
      FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
    );

    -- Platform Settings (Admin configurable)
    CREATE TABLE IF NOT EXISTS platform_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Rental requests connect tenant interest to landlord approval before agreement creation.
    CREATE TABLE IF NOT EXISTS rental_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      property_id INTEGER NOT NULL,
      tenant_id INTEGER NOT NULL,
      landlord_id INTEGER NOT NULL,
      preferred_move_in_date TEXT,
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
      landlord_response TEXT NOT NULL DEFAULT '',
      responded_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
      FOREIGN KEY (tenant_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (landlord_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_rental_requests_tenant ON rental_requests(tenant_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_rental_requests_landlord ON rental_requests(landlord_id, status, created_at DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_rental_requests_one_open_per_tenant_property
      ON rental_requests(property_id, tenant_id) WHERE status IN ('pending', 'accepted');

    CREATE INDEX IF NOT EXISTS idx_properties_landlord ON properties(landlord_id);
    CREATE INDEX IF NOT EXISTS idx_agreements_parties ON agreements(landlord_id, tenant_id);
    CREATE INDEX IF NOT EXISTS idx_payments_agreement ON payments(agreement_id, billing_month);
    CREATE INDEX IF NOT EXISTS idx_disputes_parties ON disputes(filed_by, respondent_id, mediator_id);
    CREATE INDEX IF NOT EXISTS idx_conversations_parties ON conversations(participant_one_id, participant_two_id, mediator_id);
    CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
  `);


  // Additive verification schema migration (safe for existing NitiSheba databases).
  db.exec(`
    CREATE TABLE IF NOT EXISTS email_verification_codes (
      user_id INTEGER PRIMARY KEY,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS phone_verification_status (
      user_id INTEGER PRIMARY KEY,
      verified_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS phone_verification_codes (
      user_id INTEGER PRIMARY KEY,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS verification_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      verification_type TEXT NOT NULL CHECK (verification_type IN ('identity', 'landlord', 'mediator')),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      nid_number TEXT NOT NULL DEFAULT '',
      document_filename TEXT,
      document_original_name TEXT,
      document_mime_type TEXT,
      document_size_bytes INTEGER,
      submitted_notes TEXT NOT NULL DEFAULT '',
      rejection_reason TEXT NOT NULL DEFAULT '',
      reviewed_by INTEGER,
      reviewed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by) REFERENCES users(id)
    );
    CREATE INDEX IF NOT EXISTS idx_verification_status ON verification_applications(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_verification_user ON verification_applications(user_id, verification_type, created_at DESC);
  `);

  seedPlatformSettings();
  seedLegalArticles();
  seedSampleDomainData();
}

function seedPlatformSettings(): void {
  const count = (db.prepare('SELECT COUNT(*) AS c FROM platform_settings').get() as { c: number }).c;
  if (count > 0) return;
  const now = new Date().toISOString();
  const defaults: Array<[string, string]> = [
    ['default_notice_period_days', '60'],
    ['max_evidence_size_mb', '5'],
    ['allow_mediator_self_signup', 'true'],
    ['portal_support_email', 'support@nitisheba.bd'],
    ['legal_disclaimer_version', '2026.1'],
  ];
  const stmt = db.prepare('INSERT INTO platform_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)');
  for (const [k, v] of defaults) {
    stmt.run(k, v, now);
  }
}

function seedLegalArticles(): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM legal_articles').get() as { count: number };
  if (row.count > 0) return;

  const now = new Date().toISOString();
  const articles = [
    {
      slug: 'security-deposit-protection',
      article_type: 'guide',
      category: 'security_deposit',
      title_en: 'Security Deposit Limits, Written Receipts & Refund Rules',
      title_bn: 'অগ্রিম জামানতের সীমা, লিখিত রসিদ এবং ফেরতের নিয়মাবলি',
      summary_en: 'Educational overview of advance deposit documentation and lawful deduction standards in Bangladesh.',
      summary_bn: 'বাসা বা দোকান ভাড়ার সময় অগ্রিম জামানত কীভাবে নথিভুক্ত করবেন এবং মেয়াদ শেষে ফেরতের নিয়ম জানুন।',
      content_en: 'Under the Premises Rent Control Act, 1991 (Bangladesh), demanding excessive hidden premiums ("salami") beyond agreed lawful advance/security terms is restricted, and all payments/deposits must be properly receipted. At lease termination, a landlord may only deduct verified unpaid rent, unpaid utility bills, or documented physical damage beyond ordinary wear and tear—never arbitrary penalties.',
      content_bn: 'বাংলাদেশের বাড়ি ভাড়া নিয়ন্ত্রণ আইন, ১৯৯১ অনুযায়ী সালামি বা অননুমোদিত অতিরিক্ত অর্থ দাবি নিষিদ্ধ এবং সকল অগ্রিম জামানতের লিখিত রসিদ ও চুক্তি থাকা প্রয়োজন। মেয়াদ শেষে কেবল বকেয়া ভাড়া, বকেয়া ইউটিলিটি বিল বা প্রমাণিত ক্ষতির অর্থই সমন্বয় করা যায়।',
      checklist_en: 'Record exact deposit amount in BDT inside the rental agreement.\nObtain a signed or digital receipt for every advance payment.\nConduct a joint photo inspection at move-in and handover.\nSettle deposit refunds within 15–30 days of key return.',
      checklist_bn: 'চুক্তিপত্রে জামানতের সঠিক পরিমাণ টাকায় উল্লেখ করুন।\nপ্রতিটি অগ্রিম অর্থ প্রদানের রসিদ সংরক্ষণ করুন।\nবাসায় ওঠা ও ছাড়ার সময় যৌথ ছবি-ভিত্তিক পরিদর্শন করুন।\nচাবি হস্তান্তরের ১৫–৩০ দিনের মধ্যে জামানত ফেরত নিষ্পত্তি করুন।',
      legal_reference: 'Premises Rent Control Act, 1991 (Act III of 1991), Sections 10 & 13',
      source_name: 'Laws of Bangladesh — Ministry of Law, Justice and Parliamentary Affairs',
      effective_date: '1991-01-16',
    },
    {
      slug: 'fair-rent-and-increments',
      article_type: 'guide',
      category: 'rent_increase',
      title_en: 'Standard Rent & Fair Annual Rent Increase Rules',
      title_bn: 'ন্যায্য ভাড়া নির্ধারণ ও বার্ষিক ভাড়া বৃদ্ধির নিয়ম',
      summary_en: 'How standard rent works and why mid-agreement unilateral rent hikes require mutual consent.',
      summary_bn: 'চুক্তির মেয়াদের মাঝপথে হঠাৎ ভাড়া বৃদ্ধি রোধে লিখিত শর্ত ও পূর্ব নোটিশের নিয়ম জানুন।',
      content_en: 'Once a fixed-term rental agreement is active, neither party may unilaterally alter the monthly rent during the agreed term unless the contract contains an explicit revision schedule. Under the Premises Rent Control Act, 1991, tenants and landlords may apply to the Rent Controller when standard rent disputes arise, and written receipts are mandatory for every rent payment.',
      content_bn: 'নির্দিষ্ট মেয়াদি ভাড়া চুক্তি চলমান থাকা অবস্থায় উভয় পক্ষের লিখিত সম্মতি ছাড়া একতরফা ভাড়া বাড়ানো যায় না। বাড়ি ভাড়া নিয়ন্ত্রণ আইন, ১৯৯১ অনুযায়ী প্রতিটি ভাড়ার রসিদ প্রদান বাধ্যতামূলক এবং ন্যায্য ভাড়া নিয়ে বিরোধে রেন্ট কন্ট্রোলারের নিকট আবেদন করা যায়।',
      checklist_en: 'State monthly rent and renewal increment ceiling in writing.\nProhibit mid-term changes without signed written addendum.\nGive at least 60 days advance notice before renewal terms.\nDownload numbered monthly receipts after every payment.',
      checklist_bn: 'মাসিক ভাড়া ও নবায়নের সময় বৃদ্ধির সীমা চুক্তিতে লিখুন।\nচুক্তির মাঝে পরিবর্তন করতে চাইলে লিখিত সম্পূরক চুক্তি করুন।\nনবায়নের আগে কমপক্ষে ৬০ দিনের লিখিত নোটিশ দিন।\nপ্রতি মাসে ক্রমিক নম্বরযুক্ত রসিদ ডাউনলোড করুন।',
      legal_reference: 'Premises Rent Control Act, 1991 — Standard Rent & Receipt Provisions (Sec. 13–16)',
      source_name: 'Laws of Bangladesh (bdlaws.minlaw.gov.bd)',
      effective_date: '1991-01-16',
    },
    {
      slug: 'lawful-eviction-and-notice-periods',
      article_type: 'guide',
      category: 'eviction',
      title_en: 'Lawful Notice Periods & Protection Against Sudden Eviction',
      title_bn: 'আইনসম্মত নোটিশ সময়কাল ও আকস্মিক উচ্ছেদ থেকে সুরক্ষা',
      summary_en: 'Mandatory written notice windows and statutory safeguards for compliant residential and commercial tenants.',
      summary_bn: 'আবাসিক বা বাণিজ্যিক ভাড়াটিয়া উচ্ছেদের আগে কত দিনের লিখিত নোটিশ প্রয়োজন তা জানুন।',
      content_en: 'A tenant who pays rent regularly and observes lease conditions is protected against arbitrary eviction under Section 18 of the Premises Rent Control Act, 1991 and general Transfer of Property Act, 1882 notice principles. Essential utilities (electricity, gas, water) must never be disconnected as coercion to force vacation.',
      content_bn: 'বাড়ি ভাড়া নিয়ন্ত্রণ আইন, ১৯৯১-এর ১৮ ধারা ও সম্পত্তি হস্তান্তর আইন, ১৮৮২ অনুযায়ী নিয়মিত ভাড়া পরিশোধকারী ভাড়াটিয়াকে হঠাৎ উচ্ছেদ করা যায় না। চাপ সৃষ্টি করতে বিদ্যুৎ, গ্যাস বা পানি সংযোগ বিচ্ছিন্ন করা অনুচিত এবং আইনবিরোধী।',
      checklist_en: 'Specify a clear notice window (30–90 days) in the contract.\nServe termination notices in writing with verifiable date.\nNever disconnect essential utilities during a dispute.\nSeek structured mediation before escalating to court.',
      checklist_bn: 'চুক্তিতে স্পষ্ট নোটিশ সময়কাল (৩০–৯০ দিন) উল্লেখ করুন।\nতারিখযুক্ত লিখিত নোটিশ প্রেরণ করুন।\nবিরোধ চলাকালে ইউটিলিটি সংযোগ বিচ্ছিন্ন করবেন না।\nআদালতে যাওয়ার আগে মধ্যস্থতার মাধ্যমে সমাধানের চেষ্টা করুন।',
      legal_reference: 'Premises Rent Control Act, 1991 (Sec. 18) & Transfer of Property Act, 1882 (Sec. 106)',
      source_name: 'Laws of Bangladesh (bdlaws.minlaw.gov.bd)',
      effective_date: '1991-01-16',
    },
    {
      slug: 'repairs-and-maintenance-duties',
      article_type: 'guide',
      category: 'repairs',
      title_en: 'Structural Repairs vs. Routine Tenant Maintenance',
      title_bn: 'ভবনের কাঠামোগত মেরামত বনাম দৈনন্দিন রক্ষণাবেক্ষণ দায়িত্ব',
      summary_en: 'Clear separation of landlord structural obligations and tenant day-to-day upkeep under Section 108.',
      summary_bn: 'পানি লিকেজ, বৈদ্যুতিক তার, ড্যাম্প ও দৈনন্দিন মেরামতের খরচ কে বহন করবে তার নির্দেশিকা।',
      content_en: 'Under Section 108 of the Transfer of Property Act, 1882 and standard Bangladesh residential practice, structural defects, roof waterproofing, main plumbing risers, and primary electrical wiring remain the landlord’s responsibility. Routine wear consumables (bulbs, washers) and tenant-caused damage remain the tenant’s duty.',
      content_bn: 'সম্পত্তি হস্তান্তর আইন, ১৮৮২-এর ১০৮ ধারা ও প্রচলিত নিয়ম অনুযায়ী ভবনের কাঠামো, ছাদ, মূল পানির পাইপ ও প্রধান বৈদ্যুতিক লাইনের মেরামত মালিকের দায়িত্ব। দৈনন্দিন ছোটখাটো রক্ষণাবেক্ষণ ভাড়াটিয়ার দায়িত্বে থাকে।',
      checklist_en: 'Log appliance and wall conditions on move-in day.\nReport structural leaks in writing within 48 hours.\nObtain written approval before offsetting repair bills against rent.\nRetain vendor invoices as dispute evidence.',
      checklist_bn: 'বাসায় ওঠার দিনই ঘরের অবস্থার নোট রাখুন।\nজরুরি লিকেজ ৪৮ ঘণ্টার মধ্যে লিখিতভাবে জানান।\nভাড়া থেকে খরচ সমন্বয়ের আগে মালিকের লিখিত অনুমতি নিন।\nমেরামতের ভাউচার সংরক্ষণ করুন।',
      legal_reference: 'Transfer of Property Act, 1882, Section 108 (Rights & Liabilities of Lessor and Lessee)',
      source_name: 'Laws of Bangladesh (bdlaws.minlaw.gov.bd)',
      effective_date: '1882-07-01',
    },
    {
      slug: 'utility-and-service-charges',
      article_type: 'guide',
      category: 'utilities',
      title_en: 'Electricity, Gas, Water & Service Charge Transparency',
      title_bn: 'বিদ্যুৎ, গ্যাস, পানি ও সার্ভিস চার্জের স্বচ্ছ হিসাব',
      summary_en: 'Best practices for separating base rent, building service charges, and DESCO/DPDC/Titas/WASA bills.',
      summary_bn: 'মূল ভাড়া, বিল্ডিং সার্ভিস চার্জ এবং মিটারভিত্তিক ইউটিলিটি বিল আলাদাভাবে হিসাব রাখার নিয়ম।',
      content_en: 'Disputes often arise when fixed service charges and metered utility costs are bundled ambiguously. Every agreement should list monthly base rent, fixed building service charges (guard, lift, generator maintenance), and metered utility responsibilities separately, with copies of official DESCO/DPDC/Titas/WASA bills available for review.',
      content_bn: 'মূল ভাড়ার সাথে সার্ভিস চার্জ ও ইউটিলিটি বিল অস্পষ্টভাবে মেশালে বিরোধ তৈরি হয়। চুক্তিতে মূল ভাড়া, নির্দিষ্ট সার্ভিস চার্জ ও মিটার বিল আলাদাভাবে উল্লেখ করা উচিত।',
      checklist_en: 'Separate base rent and service charge in the agreement.\nPhotograph utility meter readings on handover day.\nShare official utility bill copies each billing cycle.\nRecord utility amounts alongside rent receipts.',
      checklist_bn: 'মূল ভাড়া ও সার্ভিস চার্জ আলাদাভাবে লিখুন।\nহস্তান্তরের দিন মিটার রিডিংয়ের ছবি রাখুন।\nপ্রতি মাসে সরকারি বিলের কপি শেয়ার করুন।\nভাড়ার রসিদে ইউটিলিটি পরিশোধের তথ্য আলাদা দেখান।',
      legal_reference: 'Bangladesh Urban Tenancy Billing Standards (General Guidance)',
      source_name: 'NitiSheba Civic Legal Education Desk',
      effective_date: '2026-01-01',
    },
    {
      slug: 'commercial-lease-and-notice-template',
      article_type: 'template',
      category: 'notice_template',
      title_en: 'Commercial Lease Clauses & Written Notice Templates',
      title_bn: 'বাণিজ্যিক ইজারা শর্ত ও লিখিত নোটিশ নমুনা',
      summary_en: 'Recordkeeping template clauses for Trade License NOC, signage, and formal 60-day termination notices.',
      summary_bn: 'ট্রেড লাইসেন্স এনওসি, সাইনবোর্ড ও ৬০ দিনের লিখিত নোটিশের নমুনা।',
      content_en: 'Notice Template (For Recordkeeping Only — Not Legal Advice):\n"Date: [YYYY-MM-DD] | Ref: [Agreement Code]\nTo: [Landlord/Tenant Full Name]\nSubject: Formal Written Notice of Lease Termination\nPursuant to the notice period agreed in Rental Agreement [NS-AGR-...], I hereby serve [60] days written notice effective [End Date]. Please arrange a joint property inspection and settlement of the refundable security deposit."\n\nDisclaimer: Templates provided by NitiSheba are for structured recordkeeping and general education only, and do not constitute formal legal advice.',
      content_bn: 'লিখিত নোটিশ নমুনা (কেবল নথিভুক্তির জন্য, আইনি পরামর্শ নয়):\n"তারিখ: [তারিখ] | সূত্র: [চুক্তি নম্বর]\nবরাবর: [মালিক/ভাড়াটিয়ার নাম]\nবিষয়: ভাড়া চুক্তি সমাপ্তির পূর্ব লিখিত নোটিশ।\nচুক্তি নং [NS-AGR-...]-এর শর্তানুযায়ী আমি [৬০] দিনের পূর্ব লিখিত নোটিশ প্রদান করছি যা [তারিখ] হতে কার্যকর হবে। অনুগ্রহ করে যৌথ পরিদর্শন ও জামানত ফেরতের ব্যবস্থা গ্রহণ করুন।"',
      checklist_en: 'Verify landlord Trade License NOC before commercial fit-out.\nDefine signage and interior restoration obligations clearly.\nDeliver exit notices in writing and upload a copy if disputed.\nReview final drafts with a qualified lawyer for high-value leases.',
      checklist_bn: 'বাণিজ্যিক ডেকোরেশনের আগে ট্রেড লাইসেন্স এনওসি নিশ্চিত করুন।\nসাইনবোর্ড ও কাঠামো পরিবর্তনের শর্ত স্পষ্ট করুন।\nচুক্তি সমাপ্তির নোটিশ লিখিত আকারে সংরক্ষণ করুন।\nবড় বাণিজ্যিক চুক্তির ক্ষেত্রে আইনজীবীর পরামর্শ নিন।',
      legal_reference: 'General Contract & Commercial Lease Documentation Practices',
      source_name: 'NitiSheba Civic Legal Education Desk',
      effective_date: '2026-01-01',
    },
    {
      slug: 'faq-rent-receipts-and-online-mediation',
      article_type: 'faq',
      category: 'security_deposit',
      title_en: 'FAQ: Are NitiSheba PDF agreements & receipts legally binding courts contracts?',
      title_bn: 'প্রশ্নোত্তর: নীতিসেবা থেকে প্রাপ্ত PDF চুক্তি ও রসিদ কি আদালতের চুক্তিপত্র?',
      summary_en: 'Clarifying the distinction between structured digital recordkeeping and statutory stamp registration.',
      summary_bn: 'ডিজিটাল নথি সংরক্ষণ এবং প্রচলিত স্ট্যাম্প রেজিস্ট্রেশনের মধ্যকার পার্থক্য জানুন।',
      content_en: 'NitiSheba generates standardized rental agreement drafts, payment logs, and mediation settlement records for transparency and organized recordkeeping. Under Bangladesh law (Registration Act, 1908), leases exceeding one year or specific statutory instruments may require non-judicial stamp paper and formal sub-registry registration. NitiSheba educational materials and PDFs do not replace formal legal validation or licensed counsel.',
      content_bn: 'নীতিসেবার PDF চুক্তি ও রসিদসমূহ স্বচ্ছ হিসাব সংরক্ষণ ও প্রমাণাদি গুছিয়ে রাখার জন্য তৈরি। বাংলাদেশের নিবন্ধন আইন, ১৯০৮ অনুযায়ী ১ বছরের বেশি মেয়াদি বা নির্দিষ্ট ইজারার ক্ষেত্রে নন-জুডিশিয়াল স্ট্যাম্প ও আনুষ্ঠানিক নিবন্ধন প্রযোজ্য হতে পারে। এটি আইনি পরামর্শের বিকল্প নয়।',
      checklist_en: 'Use NitiSheba PDFs as organized digital records of agreed terms.\nConsult an enrolled advocate for long-term commercial lease registration.\nAttach signed stamp copies as evidence if a dispute arises.',
      checklist_bn: 'শর্তাবলি ও লেনদেনের স্বচ্ছ প্রমাণ হিসেবে নীতিসেবা ব্যবহার করুন।\nদীর্ঘমেয়াদি বাণিজ্যিক চুক্তির নিবন্ধনের জন্য আইনজীবীর পরামর্শ নিন।\nস্বাক্ষরিত স্ট্যাম্প কপি থাকলে তা প্রমাণ হিসেবে আপলোড করুন।',
      legal_reference: 'Registration Act, 1908 (Section 17) — Educational Distinction',
      source_name: 'Laws of Bangladesh (bdlaws.minlaw.gov.bd)',
      effective_date: '1908-01-01',
    },
    {
      slug: 'faq-unpaid-rent-and-mediation',
      article_type: 'faq',
      category: 'unpaid_rent',
      title_en: 'FAQ: What happens if a tenant delays rent or a landlord refuses repairs?',
      title_bn: 'প্রশ্নোত্তর: ভাড়া বকেয়া থাকলে বা মালিক মেরামত না করলে করণীয় কী?',
      summary_en: 'Step-by-step path from direct messaging to neutral online mediation.',
      summary_bn: 'সরাসরি বার্তা বিনিময় থেকে শুরু করে নিরপেক্ষ মধ্যস্থতার ধাপসমূহ।',
      content_en: 'Either party may open a categorized dispute inside NitiSheba, attach supporting evidence (payment receipts, repair quotations, photographs), and message the counterparty in a timestamped thread. If direct negotiation does not resolve the issue, an Administrator assigns a verified neutral mediator who schedules an online mediation session and drafts mutually acceptable settlement terms.',
      content_bn: 'ভাড়াটিয়া বা বাড়িওয়ালা যেকোনো পক্ষ নীতিসেবায় প্রমাণপত্রসহ অভিযোগ দায়ের করে সময়চিহ্নিত আলোচনায় যুক্ত হতে পারেন। সরাসরি সমাধান না হলে প্রশাসক একজন যাচাইকৃত মধ্যস্থতাকারী নিয়োগ করবেন।',
      checklist_en: 'Keep all rent and repair communication inside the case thread.\nUpload clear photos or PDF invoices up to 5 MB.\nAttend scheduled online mediation sessions in good faith.',
      checklist_bn: 'সকল আলোচনা মামলার বার্তা থ্রেডে সংরক্ষণ করুন।\nপরিষ্কার ছবি বা PDF ভাউচার আপলোড করুন।\nনির্ধারিত অনলাইন মধ্যস্থতা সেশনে অংশগ্রহণ করুন।',
      legal_reference: 'Alternative Dispute Resolution (ADR) Principles — Bangladesh',
      source_name: 'NitiSheba Mediation Guidelines',
      effective_date: '2026-01-01',
    },
  ];

  const stmt = db.prepare(`
    INSERT INTO legal_articles (
      slug, article_type, category, title_en, title_bn, summary_en, summary_bn,
      content_en, content_bn, checklist_en, checklist_bn, legal_reference, source_name, effective_date, is_published, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  for (const a of articles) {
    stmt.run(
      a.slug,
      a.article_type,
      a.category,
      a.title_en,
      a.title_bn,
      a.summary_en,
      a.summary_bn,
      a.content_en,
      a.content_bn,
      a.checklist_en,
      a.checklist_bn,
      a.legal_reference,
      a.source_name,
      a.effective_date,
      now
    );
  }
}

function seedSampleDomainData(): void {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (userCount.count > 0) return;

  const now = new Date().toISOString();
  const sampleSecret = crypto.randomBytes(24).toString('hex');
  const sampleHash = hashPassword(sampleSecret);

  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, phone, nid_number, password_hash, role, preferred_language, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  const tenant1 = Number(
    insertUser.run('Tanvir Ahmed', 'tanvir.tenant@nitisheba.bd', '+8801711223344', '1994269104512', sampleHash, 'tenant', 'en', now, now).lastInsertRowid
  );
  const tenant2 = Number(
    insertUser.run('Nusrat Jahan', 'nusrat.retail@nitisheba.bd', '+8801819556677', '1991269208831', sampleHash, 'tenant', 'bn', now, now).lastInsertRowid
  );
  const landlord1 = Number(
    insertUser.run('Farhana Rahman', 'farhana.landlord@nitisheba.bd', '+8801715889900', '1978269301122', sampleHash, 'landlord', 'en', now, now).lastInsertRowid
  );
  const mediator1 = Number(
    insertUser.run('Adv. Mahmudul Hasan', 'adv.mahmud@nitisheba.bd', '+8801911445566', '1983269407788', sampleHash, 'mediator', 'en', now, now).lastInsertRowid
  );
  const mediator2 = Number(
    insertUser.run('Sadia Karim', 'sadia.mediator@nitisheba.bd', '+8801611778899', '1989269503344', sampleHash, 'mediator', 'bn', now, now).lastInsertRowid
  );

  const insertProfile = db.prepare(`
    INSERT INTO user_profiles (user_id, address, city, occupation, emergency_contact, bio, email_verified, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?)
  `);
  insertProfile.run(tenant1, 'House 24, Road 9/A, Dhanmondi', 'Dhaka', 'Software Engineer', '+8801711000011', 'Long-term residential tenant in Dhanmondi.', now);
  insertProfile.run(tenant2, 'Road 11, Block F, Banani', 'Dhaka', 'Boutique Business Owner', '+8801819000022', 'Commercial retail lessee.', now);
  insertProfile.run(landlord1, 'House 24, Road 9/A, Dhanmondi', 'Dhaka', 'Property Manager', '+8801715000033', 'Residential and commercial landlord in Dhaka.', now);
  insertProfile.run(mediator1, 'Supreme Court Bar Annex, Dhaka', 'Dhaka', 'Advocate & ADR Mediator', '+8801911000044', 'Certified tenancy and contract mediator.', now);
  insertProfile.run(mediator2, 'Agrabad Commercial Area', 'Chattogram', 'Legal Aid Coordinator', '+8801611000055', 'Urban housing mediator.', now);

  const insertMediator = db.prepare(`
    INSERT INTO mediators (user_id, license_no, specialization, organization, bio_en, bio_bn, verification_status, verified_at, cases_resolved)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertMediator.run(
    mediator1,
    'BD-ADR-2021-0418',
    'Residential & Commercial Tenancy Mediation',
    'Dhaka Civic Mediation Forum',
    '12 years advising landlords and tenants on Premises Rent Control Act compliance, deposit settlements, and commercial lease renewals.',
    '১২ বছর ধরে আবাসিক ও বাণিজ্যিক ভাড়া বিরোধ, জামানত নিষ্পত্তি ও চুক্তি মধ্যস্থতায় অভিজ্ঞ।',
    'verified',
    now,
    18
  );
  insertMediator.run(
    mediator2,
    'BD-ADR-2025-0912',
    'Urban Housing & Utility Disputes',
    'Chattogram Legal Aid Panel',
    'Specializing in multi-unit service charge audits and maintenance remediation.',
    'বহুতল ভবনের সার্ভিস চার্জ ও রক্ষণাবেক্ষণ বিরোধ নিষ্পত্তিতে বিশেষজ্ঞ।',
    'pending',
    null,
    0
  );

  const insertProp = db.prepare(`
    INSERT INTO properties (
      landlord_id, title, property_type, division, district, area, address, unit_number,
      num_rooms, floor_area_sqft, base_rent_bdt, security_deposit_bdt, image_url, description, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const prop1 = Number(
    insertProp.run(
      landlord1,
      'Dhanmondi Lakeview 3-Bedroom Apartment',
      'residential',
      'Dhaka',
      'Dhaka',
      'Dhanmondi',
      'House 24, Road 9/A, Dhanmondi',
      'Flat 4B',
      3,
      1450,
      32000,
      64000,
      '/src/assets/images/property_residential_dhaka_1796184841289.jpg',
      'South-facing 3BR family apartment with dedicated parking, lift, and standby generator.',
      'occupied',
      now,
      now
    ).lastInsertRowid
  );
  const prop2 = Number(
    insertProp.run(
      landlord1,
      'Banani Road 11 Ground Floor Commercial Suite',
      'commercial',
      'Dhaka',
      'Dhaka',
      'Banani',
      'Plot 62, Road 11, Block F, Banani',
      'Suite G-02',
      2,
      980,
      65000,
      195000,
      '/src/assets/images/property_commercial_dhaka_1796184841358.jpg',
      'Street-facing commercial storefront suitable for boutique retail, pharmacy, or consultancy office with Trade License NOC.',
      'occupied',
      now,
      now
    ).lastInsertRowid
  );
  insertProp.run(
    landlord1,
    'Mirpur DOHS 2-Bedroom Residence',
    'residential',
    'Dhaka',
    'Dhaka',
    'Mirpur DOHS',
    'Road 7, Avenue 3, Mirpur DOHS',
    'Flat 2A',
    2,
    1150,
    24000,
    48000,
    '/src/assets/images/property_residential_dhaka_1796184841289.jpg',
    'Quiet residential unit near gate 2 with metered gas and solar backup.',
    'available',
    now,
    now
  );

  const insertAgr = db.prepare(`
    INSERT INTO agreements (
      agreement_code, property_id, landlord_id, tenant_id, parent_agreement_id, agreement_type,
      monthly_rent_bdt, security_deposit_bdt, service_charge_bdt, utility_terms,
      start_date, end_date, notice_period_days, rent_due_day, annual_increment_pct,
      special_clauses, landlord_confirmed, tenant_confirmed, landlord_confirmed_at, tenant_confirmed_at,
      status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const agr1 = Number(
    insertAgr.run(
      'NS-AGR-2026-0001',
      prop1,
      landlord1,
      tenant1,
      'residential',
      32000,
      64000,
      3500,
      'Tenant pays DESCO metered electricity and Titas Gas directly; Service charge covers lift, guard, and WASA common water.',
      '2026-01-01',
      '2026-12-31',
      60,
      5,
      5.0,
      'Security deposit of BDT 64,000 is refundable within 15 days of key handover after joint inspection.',
      1,
      1,
      now,
      now,
      'active',
      now,
      now
    ).lastInsertRowid
  );

  const agr2 = Number(
    insertAgr.run(
      'NS-AGR-2026-0002',
      prop2,
      landlord1,
      tenant2,
      'commercial',
      65000,
      195000,
      5500,
      'Commercial DESCO meter billed to Tenant; Landlord provides DNCC Trade License NOC.',
      '2026-03-01',
      '2028-02-28',
      90,
      7,
      6.0,
      'Signage permitted along ground fascia; interior partitions removable without structural alteration.',
      1,
      0,
      now,
      null,
      'pending_tenant',
      now,
      now
    ).lastInsertRowid
  );

  const insertPay = db.prepare(`
    INSERT INTO payments (
      receipt_number, agreement_id, recorded_by, billing_month, amount_bdt, utility_amount_bdt,
      payment_method, payment_date, reference_note, status, verified_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertPay.run('NS-RCP-2026-0001', agr1, tenant1, '2026-09', 32000, 3500, 'bank_transfer', '2026-09-04', 'BRAC Bank NPSB #884120', 'verified', landlord1, now);
  insertPay.run('NS-RCP-2026-0002', agr1, tenant1, '2026-10', 32000, 3500, 'bkash', '2026-10-05', 'bKash TrxID BJK992014X', 'verified', landlord1, now);
  insertPay.run('NS-RCP-2026-0003', agr1, tenant1, '2026-11', 32000, 3500, 'bank_transfer', '2026-11-04', 'BRAC Bank NPSB #912044', 'recorded', null, now);

  const insertDisp = db.prepare(`
    INSERT INTO disputes (
      case_number, agreement_id, filed_by, respondent_id, mediator_id,
      category, title, description, claimed_amount_bdt, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const disp1 = Number(
    insertDisp.run(
      'NS-DSP-2026-0001',
      agr1,
      tenant1,
      landlord1,
      mediator1,
      'maintenance',
      'Master Bathroom Seepage & Ceiling Dampness Repair',
      'Water seepage from the 5th-floor riser has caused ceiling plaster flaking in the master bathroom of Flat 4B over the last 3 weeks. Written notice was sent on Nov 10; urgent structural plumbing repair is needed.',
      12500,
      'in_mediation',
      now,
      now
    ).lastInsertRowid
  );

  const disp2 = Number(
    insertDisp.run(
      'NS-DSP-2026-0002',
      agr2,
      tenant2,
      landlord1,
      null,
      'utility_billing',
      'Clarification on Commercial Generator Fuel Surcharge',
      'Requesting itemized diesel generator hour logs for October before confirming the updated service charge schedule.',
      4200,
      'submitted',
      now,
      now
    ).lastInsertRowid
  );

  // Conversations & Messages
  const insertConv = db.prepare(`
    INSERT INTO conversations (subject, dispute_id, agreement_id, participant_one_id, participant_two_id, mediator_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const conv1 = Number(
    insertConv.run('Case NS-DSP-2026-0001 — Flat 4B Plumbing', disp1, agr1, tenant1, landlord1, mediator1, now, now).lastInsertRowid
  );
  const conv2 = Number(
    insertConv.run('Case NS-DSP-2026-0002 — Generator Fuel Billing', disp2, agr2, tenant2, landlord1, null, now, now).lastInsertRowid
  );
  const convDirect = Number(
    insertConv.run('Flat 4B Lease & Handover Coordination', null, agr1, tenant1, landlord1, null, now, now).lastInsertRowid
  );

  const insertMsg = db.prepare(`
    INSERT INTO messages (conversation_id, dispute_id, sender_id, body, message_type, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `);
  insertMsg.run(conv1, disp1, tenant1, 'Plumber inspection confirmed the leak originates in the vertical common riser pipe above Flat 4B.', 'party_message', now);
  insertMsg.run(conv1, disp1, landlord1, 'I have contacted the building society plumber and asked for two repair quotations by Friday.', 'party_message', now);
  insertMsg.run(conv1, disp1, mediator1, 'Under standard structural repair obligations, common riser plumbing rests with the Landlord/Building Committee. Please share the plumber quote so we can formalize a completion timeline.', 'mediator_note', now);
  insertMsg.run(conv2, disp2, tenant2, 'Kindly attach the October generator fuel ledger so we can reconcile the commercial service charge.', 'party_message', now);
  insertMsg.run(convDirect, null, landlord1, 'Welcome to Flat 4B. Please let me know once DESCO prepaid meter sync is complete.', 'party_message', now);
  insertMsg.run(convDirect, null, tenant1, 'Thank you! Meter ID has been registered and November rent was transferred via NPSB.', 'party_message', now);

  // Mediation Session
  db.prepare(`
    INSERT INTO mediation_sessions (dispute_id, mediator_id, scheduled_at, session_mode, meeting_reference, agenda, mediator_notes, status, created_at)
    VALUES (?, ?, ?, 'online_video', 'NitiSheba Mediation Room #402', ?, ?, 'scheduled', ?)
  `).run(
    disp1,
    mediator1,
    '2026-12-10T15:00',
    'Review common riser plumber quote and agree repair timeline + bathroom ceiling repainting.',
    'Both parties confirmed availability for joint online review.',
    now
  );

  // Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, title_en, title_bn, body_en, body_bn, link_tab, reference_id, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `);
  insertNotif.run(
    tenant2,
    'Agreement awaiting your confirmation',
    'চুক্তিপত্র আপনার সম্মতির অপেক্ষায় রয়েছে',
    'Farhana Rahman issued Commercial Lease NS-AGR-2026-0002 for Banani Suite G-02.',
    'ফারহানা রহমান বনানী স্যুইট G-02 এর বাণিজ্যিক চুক্তি NS-AGR-2026-0002 প্রেরণ করেছেন।',
    'agreements',
    agr2,
    now
  );
  insertNotif.run(
    landlord1,
    'Rent payment logged for verification',
    'নতুন ভাড়া পরিশোধের তথ্য যাচাইয়ের জন্য অপেক্ষমাণ',
    'Tanvir Ahmed recorded November 2026 rent (BDT 32,000) under NS-RCP-2026-0003.',
    'তানভীর আহমেদ ২০২৬ সালের নভেম্বর মাসের ভাড়া (৩২,০০০ টাকা) সংরক্ষণ করেছেন।',
    'payments',
    agr1,
    now
  );
  insertNotif.run(
    mediator1,
    'Mediation session scheduled for NS-DSP-2026-0001',
    'মামলা NS-DSP-2026-0001-এর মধ্যস্থতা সেশন নির্ধারিত',
    'Online session scheduled for 2026-12-10 at 15:00 regarding Flat 4B repairs.',
    'ফ্ল্যাট ৪বি মেরামত বিষয়ে ২০২৬-১২-১০ তারিখে অনলাইন মধ্যস্থতা সেশন নির্ধারিত রয়েছে।',
    'mediation',
    disp1,
    now
  );

  writeAuditLog({
    actorId: null,
    action: 'SYSTEM_SEED',
    entityType: 'database',
    details: 'Initialized 15-table NitiSheba relational schema and baseline Bangladesh tenancy records.',
  });
}
