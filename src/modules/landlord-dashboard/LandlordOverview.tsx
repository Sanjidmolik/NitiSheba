import { ArrowRight, Bell, Building2, FileText, Receipt } from 'lucide-react';
import { MetricCard } from '../../components/common/MetricCard';
import { copy } from '../../i18n/translations';
import { apiRequest } from '../../lib/api';
import type {
  Agreement,
  Dispute,
  Language,
  OutstandingRent,
  Payment,
  Property,
  User,
} from '../../types';
import { useState } from 'react';

interface Props {
  user: User;
  lang: Language;
  properties: Property[];
  agreements: Agreement[];
  payments: Payment[];
  outstanding: OutstandingRent[];
  disputes: Dispute[];
  onNavigateTab: (tab: string) => void;
  onRefresh: () => void;
}

export function LandlordOverview({
  user,
  lang,
  properties,
  agreements,
  payments,
  outstanding,
  disputes,
  onNavigateTab,
  onRefresh,
}: Props) {
  const t = copy[lang];
  const bn = lang === 'bn';
  const [reminderMsg, setReminderMsg] = useState<string | null>(null);

  const pendingPayments = payments.filter((p) => p.status === 'recorded');
  const activeLeases = agreements.filter((a) => a.status === 'active');
  const totalOutstanding = outstanding.reduce((s, o) => s + o.outstanding_bdt, 0);

  const handleSendReminders = async () => {
    const res = await apiRequest<{ remindersSent: number }>('/api/notifications/rent-reminders', {
      method: 'POST',
    });
    setReminderMsg(
      bn
        ? `${res.remindersSent} জন ভাড়াটিয়াকে বকেয়া ভাড়ার স্মারক পাঠানো হয়েছে।`
        : `Dispatched ${res.remindersSent} rent due reminder(s) to tenants.`
    );
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {bn ? `বাড়িওয়ালা পোর্টাল — ${user.full_name}` : `Landlord Portfolio — ${user.full_name}`}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {bn
              ? 'সম্পত্তি তালিকা, সক্রিয় চুক্তি, যাচাই অপেক্ষমাণ ভাড়া এবং বিরোধ ব্যবস্থাপনা।'
              : 'Manage properties, active leases, rent verification queue, and tenant reminders.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleSendReminders()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-xs font-semibold cursor-pointer"
        >
          <Bell className="w-3.5 h-3.5" />
          <span>{bn ? 'মাসিক ভাড়া স্মারক পাঠান' : 'Send Rent Reminders'}</span>
        </button>
      </div>

      {reminderMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {reminderMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label={bn ? 'নিবন্ধিত সম্পত্তি' : 'Registered Properties'}
          value={properties.length}
          onClick={() => onNavigateTab('properties')}
        />
        <MetricCard
          label={bn ? 'সক্রিয় ভাড়া চুক্তি' : 'Active Leases'}
          value={activeLeases.length}
          onClick={() => onNavigateTab('agreements')}
          accent="emerald"
        />
        <MetricCard
          label={bn ? 'যাচাই অপেক্ষমাণ রসিদ' : 'Pending Rent Verification'}
          value={pendingPayments.length}
          hint={totalOutstanding > 0 ? `BDT ${totalOutstanding.toLocaleString()} due this month` : undefined}
          onClick={() => onNavigateTab('payments')}
          accent={pendingPayments.length > 0 ? 'amber' : 'default'}
        />
        <MetricCard
          label={bn ? 'মামলা / বিরোধ' : 'Active Disputes'}
          value={disputes.filter((d) => !['resolved', 'closed'].includes(d.status)).length}
          onClick={() => onNavigateTab('disputes')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Building2 className="w-4 h-4 text-[#0F4C3A]" />
              <span>{bn ? 'সম্পত্তি সংক্ষিপ্তসার' : 'Property Units'}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('properties')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C3A] cursor-pointer"
            >
              <span>{bn ? 'পরিচালনা' : 'Manage'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {properties.slice(0, 4).map((p) => (
            <div key={p.id} className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] text-xs flex justify-between">
              <div>
                <div className="font-semibold text-slate-900">{p.title}</div>
                <div className="text-slate-500">
                  {p.unit_number} · {p.area}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono-tabular font-bold text-slate-900">
                  BDT {p.base_rent_bdt.toLocaleString()}
                </div>
                <div className="text-[#0F4C3A]">{t.statuses[p.status] || p.status}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Receipt className="w-4 h-4 text-[#0F4C3A]" />
              <span>{bn ? 'চুক্তি ও ভাড়ার অবস্থা' : 'Agreements & Rent Queue'}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('agreements')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C3A] cursor-pointer"
            >
              <span>{bn ? 'সব চুক্তি' : 'All Agreements'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {agreements.slice(0, 4).map((a) => (
            <div key={a.id} className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] text-xs flex justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-[#0F4C3A]" />
                <div>
                  <div className="font-semibold text-slate-900">{a.property_title}</div>
                  <div className="text-slate-500">
                    {a.agreement_code} · Tenant: {a.tenant_name}
                  </div>
                </div>
              </div>
              <span className="font-semibold text-[#0F4C3A]">{t.statuses[a.status] || a.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
