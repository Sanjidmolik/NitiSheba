import { AlertCircle, ArrowRight, FileText, Receipt, Scale } from 'lucide-react';
import { MetricCard } from '../../components/common/MetricCard';
import { copy } from '../../i18n/translations';
import type { Agreement, Dispute, Language, OutstandingRent, Payment, User } from '../../types';

interface Props {
  user: User;
  lang: Language;
  agreements: Agreement[];
  payments: Payment[];
  outstanding: OutstandingRent[];
  disputes: Dispute[];
  onNavigateTab: (tab: string) => void;
}

export function TenantOverview({
  user,
  lang,
  agreements,
  payments,
  outstanding,
  disputes,
  onNavigateTab,
}: Props) {
  const t = copy[lang];
  const bn = lang === 'bn';

  const activeAgreements = agreements.filter((a) => a.status === 'active');
  const pendingConfirm = agreements.filter((a) => a.status === 'pending_tenant');
  const totalDue = outstanding.reduce((s, o) => s + o.outstanding_bdt, 0);
  const openDisputes = disputes.filter((d) => !['resolved', 'closed'].includes(d.status));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          {bn ? `স্বাগতম, ${user.full_name}` : `Tenant Workspace — ${user.full_name}`}
        </h2>
        <p className="text-xs text-slate-600 mt-0.5">
          {bn
            ? 'আপনার সক্রিয় ভাড়া চুক্তি, মাসিক ভাড়া পরিশোধ ও বিরোধ মামলার সারসংক্ষেপ।'
            : 'Summary of your active leases, monthly rent ledger, and dispute status.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label={bn ? 'সক্রিয় ভাড়া চুক্তি' : 'Active Leases'}
          value={activeAgreements.length}
          hint={pendingConfirm.length > 0 ? `${pendingConfirm.length} awaiting confirmation` : undefined}
          onClick={() => onNavigateTab('agreements')}
          accent="emerald"
        />
        <MetricCard
          label={bn ? 'চলতি মাসের বকেয়া' : 'Current Month Due'}
          value={`BDT ${totalDue.toLocaleString()}`}
          onClick={() => onNavigateTab('payments')}
          accent={totalDue > 0 ? 'amber' : 'emerald'}
        />
        <MetricCard
          label={bn ? 'নথিভুক্ত রসিদ' : 'Payment Receipts'}
          value={payments.length}
          onClick={() => onNavigateTab('payments')}
        />
        <MetricCard
          label={bn ? 'চলমান বিরোধ মামলা' : 'Active Disputes'}
          value={openDisputes.length}
          onClick={() => onNavigateTab('disputes')}
          accent={openDisputes.length > 0 ? 'amber' : 'default'}
        />
      </div>

      {pendingConfirm.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-amber-900 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {bn
                ? `${pendingConfirm.length}টি ভাড়া চুক্তি আপনার সম্মতির অপেক্ষায় রয়েছে।`
                : `${pendingConfirm.length} rental agreement awaiting your confirmation.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('agreements')}
            className="px-3.5 py-1.5 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
          >
            {bn ? 'পর্যালোচনা করুন' : 'Review & Confirm'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileText className="w-4 h-4 text-[#0F4C3A]" />
              <span>{bn ? 'সাম্প্রতিক চুক্তিসমূহ' : 'Your Rental Agreements'}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('agreements')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C3A] cursor-pointer"
            >
              <span>{bn ? 'সব দেখুন' : 'View all'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {agreements.slice(0, 3).map((a) => (
            <div key={a.id} className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] text-xs flex justify-between">
              <div>
                <div className="font-semibold text-slate-900">{a.property_title}</div>
                <div className="text-slate-500 font-mono-tabular">
                  {a.agreement_code} · BDT {a.monthly_rent_bdt.toLocaleString()}/mo
                </div>
              </div>
              <span className="font-semibold text-[#0F4C3A]">{t.statuses[a.status] || a.status}</span>
            </div>
          ))}
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Receipt className="w-4 h-4 text-[#0F4C3A]" />
              <span>{bn ? 'সাম্প্রতিক ভাড়া পরিশোধ' : 'Recent Rent Records'}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('payments')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C3A] cursor-pointer"
            >
              <span>{bn ? 'হিসাব দেখুন' : 'Open Ledger'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {payments.slice(0, 3).map((p) => (
            <div key={p.id} className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] text-xs flex justify-between">
              <div>
                <div className="font-mono-tabular font-semibold text-slate-900">
                  {p.receipt_number} · {p.billing_month}
                </div>
                <div className="text-slate-500">{p.property_title}</div>
              </div>
              <div className="text-right">
                <div className="font-mono-tabular font-bold text-slate-900">
                  BDT {(p.amount_bdt + p.utility_amount_bdt).toLocaleString()}
                </div>
                <div className="text-[#0F4C3A] font-medium">{t.statuses[p.status] || p.status}</div>
              </div>
            </div>
          ))}
          {disputes.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigateTab('disputes')}
              className="w-full pt-2 border-t border-[#E5E2DC] flex items-center justify-between text-xs font-semibold text-[#0F4C3A] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5" />
                {bn ? 'বিরোধ ও মধ্যস্থতা মামলা দেখুন' : 'Inspect Dispute & Mediation Cases'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
