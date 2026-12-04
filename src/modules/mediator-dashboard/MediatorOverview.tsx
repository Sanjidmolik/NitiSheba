import { ArrowRight, CalendarClock, Scale, ShieldCheck } from 'lucide-react';
import { MetricCard } from '../../components/common/MetricCard';
import { copy } from '../../i18n/translations';
import type { Dispute, Language, MediationSession, User } from '../../types';

interface Props {
  user: User;
  lang: Language;
  disputes: Dispute[];
  sessions: MediationSession[];
  onNavigateTab: (tab: string) => void;
  onOpenDispute: (id: number) => void;
}

export function MediatorOverview({
  user,
  lang,
  disputes,
  sessions,
  onNavigateTab,
  onOpenDispute,
}: Props) {
  const t = copy[lang];
  const bn = lang === 'bn';

  const activeCases = disputes.filter((d) => !['resolved', 'closed'].includes(d.status));
  const resolvedCases = disputes.filter((d) => d.status === 'resolved');
  const upcomingSessions = sessions.filter((s) => s.status === 'scheduled');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {bn ? `মধ্যস্থতাকারী ডেস্ক — ${user.full_name}` : `Mediator Chambers — ${user.full_name}`}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {bn
              ? 'প্রশাসক-নিয়োজিত বিরোধ মামলা, নির্ধারিত অনলাইন সেশন এবং নিষ্পত্তি প্রস্তাব।'
              : 'Admin-assigned disputes, scheduled mediation sessions, and formal settlement workflows.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E2DC] bg-white text-xs font-semibold">
          <ShieldCheck className="w-4 h-4 text-[#0F4C3A]" />
          <span>
            {bn ? 'যাচাই অবস্থা:' : 'Panel Status:'}{' '}
            <strong className={user.mediator_status === 'verified' ? 'text-[#0F4C3A]' : 'text-amber-700'}>
              {t.statuses[user.mediator_status || 'pending'] || user.mediator_status}
            </strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          label={bn ? 'চলমান নিযুক্ত মামলা' : 'Assigned Active Cases'}
          value={activeCases.length}
          onClick={() => onNavigateTab('mediation')}
          accent="emerald"
        />
        <MetricCard
          label={bn ? 'নির্ধারিত সেশন' : 'Scheduled Sessions'}
          value={upcomingSessions.length}
          onClick={() => onNavigateTab('mediation')}
        />
        <MetricCard
          label={bn ? 'নিষ্পত্তিকৃত মামলা' : 'Cases Resolved'}
          value={resolvedCases.length}
          onClick={() => onNavigateTab('disputes')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Scale className="w-4 h-4 text-[#0F4C3A]" />
              <span>{bn ? 'নিযুক্ত মামলাসমূহ' : 'Assigned Case Docket'}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('mediation')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C3A] cursor-pointer"
            >
              <span>{bn ? 'মধ্যস্থতা কক্ষ' : 'Open Mediation'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {disputes.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bn ? 'এখনো কোনো মামলা নিযুক্ত করা হয়নি।' : 'No cases assigned to your mediation queue yet.'}
            </p>
          ) : (
            disputes.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onOpenDispute(d.id)}
                className="w-full text-left p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] hover:border-[#0F4C3A] text-xs flex justify-between cursor-pointer"
              >
                <div>
                  <div className="font-mono-tabular font-bold text-[#0F4C3A]">{d.case_number}</div>
                  <div className="font-semibold text-slate-900">{d.title}</div>
                  <div className="text-slate-500">
                    {d.filed_by_name} vs. {d.respondent_name}
                  </div>
                </div>
                <span className="font-semibold text-slate-700">{t.statuses[d.status] || d.status}</span>
              </button>
            ))
          )}
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <CalendarClock className="w-4 h-4 text-[#0F4C3A]" />
            <span>{bn ? 'নির্ধারিত সেশন সময়সূচি' : 'Upcoming Mediation Sessions'}</span>
          </div>
          {sessions.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bn ? 'কোনো নির্ধারিত সেশন নেই।' : 'No scheduled mediation sessions yet.'}
            </p>
          ) : (
            sessions.map((s) => (
              <div key={s.id} className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] text-xs space-y-1">
                <div className="flex justify-between font-mono-tabular">
                  <span className="font-bold text-[#0F4C3A]">{s.case_number}</span>
                  <span className="text-slate-600">{s.scheduled_at.replace('T', ' ')}</span>
                </div>
                <div className="font-semibold text-slate-900">{s.dispute_title}</div>
                <div className="text-slate-500">{s.meeting_reference}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
