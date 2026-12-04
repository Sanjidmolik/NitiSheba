export type Language = 'en' | 'bn';
export type UserRole = 'tenant' | 'landlord' | 'mediator' | 'admin';

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  nid_number: string;
  role: UserRole;
  preferred_language: Language;
  is_active: number;
  created_at: string;
  mediator_status?: 'pending' | 'verified' | 'suspended' | null;
  email_verified?: number;
  phone_verified?: number;
  identity_verified?: number;
  landlord_verified?: number;
  avatar_filename?: string | null;
}

export interface UserProfile {
  id: number;
  user_id: number;
  address: string;
  city: string;
  occupation: string;
  emergency_contact: string;
  bio: string;
  avatar_filename: string | null;
  email_verified: number;
  updated_at: string;
}

export interface LegalArticle {
  id: number;
  slug: string;
  article_type: 'guide' | 'faq' | 'template';
  category: string;
  title_en: string;
  title_bn: string;
  summary_en: string;
  summary_bn: string;
  content_en: string;
  content_bn: string;
  checklist_en: string;
  checklist_bn: string;
  legal_reference: string;
  source_name: string;
  effective_date: string;
  is_published: number;
  updated_at: string;
}

export interface Property {
  id: number;
  landlord_id: number;
  landlord_name?: string;
  landlord_phone?: string;
  landlord_email?: string;
  landlord_address?: string;
  landlord_city?: string;
  landlord_bio?: string;
  landlord_verified?: number;
  title: string;
  property_type: 'residential' | 'commercial';
  division: string;
  district: string;
  area: string;
  address: string;
  unit_number: string;
  num_rooms: number;
  floor_area_sqft: number;
  base_rent_bdt: number;
  security_deposit_bdt: number;
  image_url: string;
  description: string;
  status: 'available' | 'occupied' | 'maintenance';
  created_at: string;
  updated_at: string;
}

export interface Agreement {
  id: number;
  agreement_code: string;
  property_id: number;
  landlord_id: number;
  tenant_id: number;
  parent_agreement_id: number | null;
  agreement_type: 'residential' | 'commercial';
  monthly_rent_bdt: number;
  security_deposit_bdt: number;
  service_charge_bdt: number;
  utility_terms: string;
  start_date: string;
  end_date: string;
  notice_period_days: number;
  rent_due_day: number;
  annual_increment_pct: number;
  special_clauses: string;
  landlord_confirmed: number;
  tenant_confirmed: number;
  landlord_confirmed_at: string | null;
  tenant_confirmed_at: string | null;
  status: 'draft' | 'pending_tenant' | 'active' | 'expired' | 'terminated';
  created_at: string;
  updated_at: string;
  property_title?: string;
  property_address?: string;
  property_area?: string;
  property_district?: string;
  property_unit?: string;
  floor_area_sqft?: number;
  landlord_name?: string;
  landlord_email?: string;
  landlord_phone?: string;
  tenant_name?: string;
  tenant_email?: string;
  tenant_phone?: string;
}

export interface Payment {
  id: number;
  receipt_number: string;
  agreement_id: number;
  recorded_by: number;
  billing_month: string;
  amount_bdt: number;
  utility_amount_bdt: number;
  payment_method: 'bank_transfer' | 'bkash' | 'nagad' | 'cash' | 'cheque';
  payment_date: string;
  reference_note: string;
  status: 'recorded' | 'verified' | 'overdue';
  verified_by: number | null;
  created_at: string;
  agreement_code?: string;
  property_title?: string;
  property_unit?: string;
  landlord_name?: string;
  tenant_name?: string;
  recorded_by_name?: string;
}

export interface OutstandingRent {
  agreement_id: number;
  agreement_code: string;
  property_title: string;
  billing_month: string;
  expected_rent_bdt: number;
  paid_bdt: number;
  outstanding_bdt: number;
  rent_due_day: number;
}

export interface Dispute {
  id: number;
  case_number: string;
  agreement_id: number | null;
  filed_by: number;
  respondent_id: number;
  mediator_id: number | null;
  category:
    | 'unpaid_rent'
    | 'security_deposit'
    | 'rent_increase'
    | 'eviction_notice'
    | 'maintenance'
    | 'property_damage'
    | 'utility_billing'
    | 'contract_breach'
    | 'other';
  title: string;
  description: string;
  claimed_amount_bdt: number;
  status:
    | 'submitted'
    | 'under_review'
    | 'direct_negotiation'
    | 'mediation_assigned'
    | 'in_mediation'
    | 'resolved'
    | 'closed';
  created_at: string;
  updated_at: string;
  agreement_code?: string | null;
  property_title?: string | null;
  property_unit?: string | null;
  filed_by_name?: string;
  filed_by_role?: UserRole;
  filed_by_email?: string;
  respondent_name?: string;
  respondent_role?: UserRole;
  respondent_email?: string;
  mediator_name?: string | null;
  mediator_email?: string | null;
  message_count?: number;
  evidence_count?: number;
}

export interface EvidenceFile {
  id: number;
  dispute_id: number;
  uploaded_by: number;
  uploaded_by_name?: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  caption: string;
  created_at: string;
}

export interface MediationSession {
  id: number;
  dispute_id: number;
  mediator_id: number;
  mediator_name?: string;
  case_number?: string;
  dispute_title?: string;
  scheduled_at: string;
  session_mode: 'online_video' | 'audio_conference' | 'written_review';
  meeting_reference: string;
  agenda: string;
  mediator_notes: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  created_at: string;
}

export interface Conversation {
  id: number;
  subject: string;
  dispute_id: number | null;
  agreement_id: number | null;
  participant_one_id: number;
  participant_two_id: number;
  mediator_id: number | null;
  participant_one_name?: string;
  participant_one_role?: UserRole;
  participant_two_name?: string;
  participant_two_role?: UserRole;
  mediator_name?: string | null;
  unread_count?: number;
  last_message?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CaseMessage {
  id: number;
  conversation_id: number;
  dispute_id: number | null;
  sender_id: number;
  sender_name: string;
  sender_role: UserRole;
  body: string;
  message_type: 'party_message' | 'mediator_note' | 'system_event';
  attachment_original_name?: string | null;
  attachment_mime_type?: string | null;
  is_read?: number;
  created_at: string;
}

export interface Settlement {
  id: number;
  dispute_id: number;
  mediator_id: number;
  mediator_name?: string;
  summary: string;
  agreed_terms: string;
  compensation_bdt: number;
  compliance_deadline: string;
  tenant_accepted: number;
  landlord_accepted: number;
  finalized_at: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title_en: string;
  title_bn: string;
  body_en: string;
  body_bn: string;
  link_tab: string;
  reference_id: number | null;
  is_read: number;
  created_at: string;
}

export interface MediatorRecord {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone: string;
  license_no: string;
  specialization: string;
  organization: string;
  bio_en: string;
  bio_bn: string;
  verification_status: 'pending' | 'verified' | 'suspended';
  cases_resolved: number;
  is_active: number;
}

export interface AuditLogEntry {
  id: number;
  actor_id: number | null;
  actor_name?: string | null;
  actor_role?: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string;
  created_at: string;
}

export interface PlatformSetting {
  setting_key: string;
  setting_value: string;
  updated_at: string;
}
