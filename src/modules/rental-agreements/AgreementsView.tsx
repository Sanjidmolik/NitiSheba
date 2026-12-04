import { useState, type FormEvent } from 'react';
import { CheckCircle2, Download, FileText, Plus, RefreshCw, XCircle } from 'lucide-react';
import { copy } from '../../i18n/translations';
import { apiRequest } from '../../lib/api';
import { downloadAgreementPdf } from '../../lib/pdf';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/MetricCard';
import type { Agreement, Language, Property, User } from '../../types';

interface Props {
  user: User;
  lang: Language;
  properties: Property[];
  agreements: Agreement[];
  onRefresh: () => void;
}

export function AgreementsView({ user, lang, properties, agreements, onRefresh }: Props) {
  const t = copy[lang];
  const bn = lang === 'bn';
  const [showCreate, setShowCreate] = useState(false);
  const [renewTarget, setRenewTarget] = useState<Agreement | null>(null);
  const [pendingTerminate, setPendingTerminate] = useState<Agreement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Create Agreement state
  const [propertyId, setPropertyId] = useState(properties[0]?.id ? String(properties[0].id) : '');
  const [tenantEmail, setTenantEmail] = useState('');
  const [agreementType, setAgreementType] = useState<'residential' | 'commercial'>('residential');
  const [monthlyRent, setMonthlyRent] = useState('28000');
  const [deposit, setDeposit] = useState('56000');
  const [serviceCharge, setServiceCharge] = useState('3000');
  const [startDate, setStartDate] = useState('2026-04-01');
  const [endDate, setEndDate] = useState('2027-03-31');
  const [noticeDays, setNoticeDays] = useState('60');
  const [rentDueDay, setRentDueDay] = useState('5');
  const [incrementPct, setIncrementPct] = useState('5');
  const [utilityTerms, setUtilityTerms] = useState(
    'Electricity (DESCO prepaid) and Titas gas borne by tenant; building security and water service charge included.'
  );
  const [specialClauses, setSpecialClauses] = useState('');

  // Renew state
  const [renewStart, setRenewStart] = useState('');
  const [renewEnd, setRenewEnd] = useState('');
  const [renewRent, setRenewRent] = useState('');

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest('/api/agreements', {
        method: 'POST',
        body: JSON.stringify({
          property_id: Number(propertyId || properties[0]?.id),
          tenant_email: tenantEmail,
          agreement_type: agreementType,
          monthly_rent_bdt: Number(monthlyRent),
          security_deposit_bdt: Number(deposit),
          service_charge_bdt: Number(serviceCharge),
          utility_terms: utilityTerms,
          start_date: startDate,
          end_date: endDate,
          notice_period_days: Number(noticeDays),
          rent_due_day: Number(rentDueDay),
          annual_increment_pct: Number(incrementPct),
          special_clauses: specialClauses,
        }),
      });
      setShowCreate(false);
      setTenantEmail('');
      setSpecialClauses('');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue agreement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async (id: number) => {
    setError(null);
    try {
      await apiRequest(`/api/agreements/${id}/confirm`, { method: 'POST' });
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to confirm agreement.');
    }
  };

  const startRenew = (a: Agreement) => {
    setRenewTarget(a);
    setRenewStart(a.end_date);
    const nextYear = new Date(a.end_date);
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    setRenewEnd(nextYear.toISOString().slice(0, 10));
    setRenewRent(String(a.monthly_rent_bdt));
  };

  const handleRenewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!renewTarget) return;
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest(`/api/agreements/${renewTarget.id}/renew`, {
        method: 'POST',
        body: JSON.stringify({
          start_date: renewStart,
          end_date: renewEnd,
          monthly_rent_bdt: Number(renewRent),
        }),
      });
      setRenewTarget(null);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to renew agreement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTerminateConfirm = async () => {
    if (!pendingTerminate) return;
    setError(null);
    try {
      await apiRequest(`/api/agreements/${pendingTerminate.id}/terminate`, { method: 'POST' });
      setPendingTerminate(null);
      onRefresh();
    } catch (err) {
      setPendingTerminate(null);
      setError(err instanceof Error ? err.message : 'Unable to terminate agreement.');
    }
  };

  const myProperties = properties.filter((p) => p.landlord_id === user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t.workspace.agreements}</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {bn
              ? 'উভয় পক্ষের সম্মতিভিত্তিক ভাড়া চুক্তি তৈরি, নবায়ন, সমাপ্তি এবং PDF ডাউনলোড।'
              : 'Dual-confirmed tenancy records, renewal history, termination actions, and printable PDF templates.'}
          </p>
        </div>

        {user.role === 'landlord' && myProperties.length > 0 && (
          <button
            type="button"
            onClick={() => setShowCreate(!showCreate)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{bn ? 'নতুন চুক্তি তৈরি করুন' : 'Draft New Agreement'}</span>
          </button>
        )}
      </div>

      {/* Explicit Recordkeeping & Non-Legal-Advice Disclaimer */}
      <div className="p-3.5 rounded-lg bg-[#F3F1EC] border border-[#E5E2DC] text-xs text-slate-700 leading-relaxed">
        {bn
          ? 'নথি সংরক্ষণ বিজ্ঞপ্তি: নীতিসেবায় তৈরি চুক্তিপত্র ও PDF নথি কেবল ডিজিটাল নথি সংরক্ষণ এবং স্বচ্ছতার জন্য; এটি আনুষ্ঠানিক আইনি পরামর্শ নয় এবং নিবন্ধন আইন, ১৯০৮ অনুযায়ী প্রযোজ্য ক্ষেত্রে নিবন্ধনের বিকল্প নয়।'
          : 'Recordkeeping Notice: Agreements and PDFs generated on NitiSheba are for structured recordkeeping and transparency only. They do not constitute formal legal advice or replace statutory registration under the Registration Act, 1908 where applicable.'}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
      )}

      {showCreate && user.role === 'landlord' && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4"
        >
          <div className="text-sm font-bold text-slate-900">
            {bn ? 'নতুন ভাড়া চুক্তি প্রেরণ' : 'Issue Tenancy Agreement for Tenant Confirmation'}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'সম্পত্তি নির্বাচন' : 'Property Unit'}
              </label>
              <select
                value={propertyId || String(myProperties[0]?.id || '')}
                onChange={(e) => setPropertyId(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm bg-white"
              >
                {myProperties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.unit_number})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'ভাড়াটিয়ার ইমেইল' : 'Registered Tenant Email'}
              </label>
              <input
                type="email"
                required
                value={tenantEmail}
                onChange={(e) => setTenantEmail(e.target.value)}
                placeholder="tanvir.tenant@nitisheba.bd"
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'চুক্তির ধরন' : 'Lease Type'}
              </label>
              <select
                value={agreementType}
                onChange={(e) => setAgreementType(e.target.value as 'residential' | 'commercial')}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="residential">{bn ? 'আবাসিক' : 'Residential'}</option>
                <option value="commercial">{bn ? 'বাণিজ্যিক' : 'Commercial'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'মাসিক ভাড়া (BDT)' : 'Monthly Rent (BDT)'}
              </label>
              <input
                type="number"
                required
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'জামানত (BDT)' : 'Security Deposit (BDT)'}
              </label>
              <input
                type="number"
                required
                value={deposit}
                onChange={(e) => setDeposit(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'সার্ভিস চার্জ (BDT)' : 'Service Charge (BDT)'}
              </label>
              <input
                type="number"
                required
                value={serviceCharge}
                onChange={(e) => setServiceCharge(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'শুরুর তারিখ' : 'Start Date'}
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'মেয়াদ শেষের তারিখ' : 'End Date'}
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Notice (d)</label>
                <input
                  type="number"
                  min={15}
                  value={noticeDays}
                  onChange={(e) => setNoticeDays(e.target.value)}
                  className="w-full border border-[#E5E2DC] rounded-lg px-2 py-2 text-xs font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Due Day</label>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={rentDueDay}
                  onChange={(e) => setRentDueDay(e.target.value)}
                  className="w-full border border-[#E5E2DC] rounded-lg px-2 py-2 text-xs font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Inc %</label>
                <input
                  type="number"
                  min={0}
                  value={incrementPct}
                  onChange={(e) => setIncrementPct(e.target.value)}
                  className="w-full border border-[#E5E2DC] rounded-lg px-2 py-2 text-xs font-mono-tabular"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bn ? 'ইউটিলিটি ও বিল পরিশোধের শর্ত' : 'Utility & Billing Responsibility'}
            </label>
            <textarea
              rows={2}
              required
              value={utilityTerms}
              onChange={(e) => setUtilityTerms(e.target.value)}
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bn ? 'বিশেষ শর্তাবলি (ঐচ্ছিক)' : 'Special Clauses (Optional)'}
            </label>
            <textarea
              rows={2}
              value={specialClauses}
              onChange={(e) => setSpecialClauses(e.target.value)}
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg border border-[#E5E2DC] text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
            >
              {bn ? 'চুক্তি প্রেরণ করুন' : 'Issue Agreement'}
            </button>
          </div>
        </form>
      )}

      {renewTarget && (
        <form
          onSubmit={handleRenewSubmit}
          className="bg-white border border-[#0F4C3A] rounded-xl p-6 space-y-4"
        >
          <div className="text-sm font-bold text-slate-900">
            {bn ? 'চুক্তি নবায়ন:' : 'Renew Agreement:'} {renewTarget.agreement_code}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'নতুন শুরুর তারিখ' : 'Renewal Start Date'}
              </label>
              <input
                type="date"
                required
                value={renewStart}
                onChange={(e) => setRenewStart(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'নতুন শেষ তারিখ' : 'Renewal End Date'}
              </label>
              <input
                type="date"
                required
                value={renewEnd}
                onChange={(e) => setRenewEnd(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'মাসিক ভাড়া (BDT)' : 'Updated Monthly Rent (BDT)'}
              </label>
              <input
                type="number"
                required
                value={renewRent}
                onChange={(e) => setRenewRent(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRenewTarget(null)}
              className="px-4 py-2 rounded-lg border border-[#E5E2DC] text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
            >
              {bn ? 'নবায়ন প্রেরণ করুন' : 'Issue Renewal'}
            </button>
          </div>
        </form>
      )}

      {agreements.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-8 h-8" />}
          message={bn ? 'কোনো ভাড়া চুক্তি পাওয়া যায়নি।' : 'No rental agreements linked to your account yet.'}
        />
      ) : (
        <div className="space-y-4">
          {agreements.map((agr) => {
            const canTenantConfirm =
              user.role === 'tenant' && agr.tenant_id === user.id && agr.tenant_confirmed === 0 && agr.status === 'pending_tenant';
            const isParty = user.id === agr.landlord_id || user.id === agr.tenant_id || user.role === 'admin';
            return (
              <div
                key={agr.id}
                className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5E2DC]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular font-bold text-[#0F4C3A]">{agr.agreement_code}</span>
                      <span>·</span>
                      <span className="uppercase">{agr.agreement_type}</span>
                      <span>·</span>
                      <span className="font-semibold text-slate-800">{t.statuses[agr.status] || agr.status}</span>
                      {agr.parent_agreement_id && (
                        <>
                          <span>·</span>
                          <span className="text-[#0F4C3A]">
                            {bn ? `পূর্ববর্তী চুক্তি #${agr.parent_agreement_id}-এর নবায়ন` : `Renewal of #${agr.parent_agreement_id}`}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {agr.property_title} ({agr.property_unit})
                    </h3>
                    <p className="text-xs text-slate-600">
                      {agr.property_address}, {agr.property_area}, {agr.property_district}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void downloadAgreementPdf(agr).catch((error) => {
                          console.error('NitiSheba agreement PDF generation failed:', error);
                          window.alert('PDF তৈরি করা যায়নি। আবার চেষ্টা করুন। সমস্যা চলতে থাকলে browser console-এর error দেখুন। / Could not generate the PDF. Please try again.');
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E2DC] hover:border-[#0F4C3A] text-xs font-semibold text-slate-800 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{bn ? 'PDF ডাউনলোড' : 'Download PDF'}</span>
                    </button>

                    {canTenantConfirm && (
                      <button
                        type="button"
                        onClick={() => void handleConfirm(agr.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{bn ? 'চুক্তি নিশ্চিত করুন' : 'Confirm & Activate'}</span>
                      </button>
                    )}

                    {user.role === 'landlord' && agr.landlord_id === user.id && agr.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => startRenew(agr)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E2DC] hover:border-[#0F4C3A] text-xs font-semibold text-slate-800 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{bn ? 'নবায়ন' : 'Renew'}</span>
                      </button>
                    )}

                    {isParty && (agr.status === 'active' || agr.status === 'pending_tenant') && (
                      <button
                        type="button"
                        onClick={() => setPendingTerminate(agr)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-700 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{bn ? 'সমাপ্তি' : 'Terminate'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <div className="text-slate-500">{bn ? 'মাসিক ভাড়া' : 'Monthly Rent'}</div>
                    <div className="font-mono-tabular font-bold text-slate-900 mt-0.5">
                      BDT {agr.monthly_rent_bdt.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">{bn ? 'জামানত' : 'Security Deposit'}</div>
                    <div className="font-mono-tabular font-bold text-slate-900 mt-0.5">
                      BDT {agr.security_deposit_bdt.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">{bn ? 'মেয়াদ' : 'Lease Term'}</div>
                    <div className="font-mono-tabular font-semibold text-slate-900 mt-0.5">
                      {agr.start_date} → {agr.end_date}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">{bn ? 'পক্ষসমূহ' : 'Parties'}</div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {agr.landlord_name} / {agr.tenant_name}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-600 bg-[#FAF9F6] border border-[#E5E2DC] rounded-lg p-3 space-y-1">
                  <div>
                    <strong className="text-slate-800">{bn ? 'ইউটিলিটি শর্ত:' : 'Utilities:'}</strong>{' '}
                    {agr.utility_terms}
                  </div>
                  {agr.special_clauses && (
                    <div>
                      <strong className="text-slate-800">{bn ? 'বিশেষ শর্ত:' : 'Special Clauses:'}</strong>{' '}
                      {agr.special_clauses}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingTerminate)}
        title={bn ? 'ভাড়া চুক্তি সমাপ্তির নিশ্চিতকরণ' : 'Confirm Agreement Termination'}
        message={
          pendingTerminate
            ? bn
              ? `আপনি কি নিশ্চিতভাবে চুক্তি ${pendingTerminate.agreement_code} সমাপ্ত ঘোষণা করতে চান?`
              : `Are you sure you want to mark agreement ${pendingTerminate.agreement_code} as terminated and release the property?`
            : ''
        }
        confirmLabel={bn ? 'হ্যাঁ, সমাপ্ত করুন' : 'Terminate Agreement'}
        cancelLabel={bn ? 'বাতিল' : 'Cancel'}
        destructive
        onConfirm={() => void handleTerminateConfirm()}
        onCancel={() => setPendingTerminate(null)}
      />
    </div>
  );
}
