import { useEffect, useState, type FormEvent } from 'react';
import { CalendarClock, CheckCircle2, Download, Handshake, Scale } from 'lucide-react';
import { copy } from '../../i18n/translations';
import { apiRequest } from '../../lib/api';
import { downloadSettlementPdf } from '../../lib/pdf';
import { EmptyState } from '../../components/common/MetricCard';
import type { Dispute, Language, MediationSession, Settlement, User } from '../../types';

interface Props {
  user: User;
  lang: Language;
  disputes: Dispute[];
  sessions: MediationSession[];
  onRefresh: () => void;
}

export function MediationView({ user, lang, disputes, sessions, onRefresh }: Props) {
  const t = copy[lang];
  const bn = lang === 'bn';

  const mediatedCases = disputes.filter((d) => d.mediator_id !== null);
  const [activeId, setActiveId] = useState<number | null>(mediatedCases[0]?.id ?? null);
  const [activeDispute, setActiveDispute] = useState<Dispute | null>(null);
  const [caseSessions, setCaseSessions] = useState<MediationSession[]>([]);
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Schedule Session state
  const [scheduledAt, setScheduledAt] = useState('2026-04-12T11:00');
  const [sessionMode, setSessionMode] = useState<'online_video' | 'audio_conference' | 'written_review'>('online_video');
  const [meetingRef, setMeetingRef] = useState('NitiSheba Mediation Room #402');
  const [agenda, setAgenda] = useState('');

  // Settlement Proposal state
  const [summary, setSummary] = useState('');
  const [agreedTerms, setAgreedTerms] = useState('');
  const [compensation, setCompensation] = useState('0');
  const [deadline, setDeadline] = useState('2026-04-25');

  // Session note edit
  const [noteEdits, setNoteEdits] = useState<Record<number, string>>({});

  const loadCaseMediation = async (id: number) => {
    try {
      const res = await apiRequest<{
        dispute: Dispute;
        sessions: MediationSession[];
        settlement: Settlement | null;
      }>(`/api/disputes/${id}`);
      setActiveDispute(res.dispute);
      setCaseSessions(res.sessions || []);
      setSettlement(res.settlement);
      if (res.settlement) {
        setSummary(res.settlement.summary);
        setAgreedTerms(res.settlement.agreed_terms);
        setCompensation(String(res.settlement.compensation_bdt));
        setDeadline(res.settlement.compliance_deadline);
      } else {
        setSummary('');
        setAgreedTerms('');
        setCompensation('0');
      }
    } catch {
      setActiveDispute(null);
    }
  };

  useEffect(() => {
    const targetId = activeId ?? mediatedCases[0]?.id ?? null;
    if (targetId) {
      setActiveId(targetId);
      void loadCaseMediation(targetId);
    }
  }, [activeId, disputes.length]);

  const handleScheduleSession = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeDispute) return;
    setError(null);
    try {
      await apiRequest(`/api/disputes/${activeDispute.id}/sessions`, {
        method: 'POST',
        body: JSON.stringify({
          scheduled_at: scheduledAt,
          session_mode: sessionMode,
          meeting_reference: meetingRef,
          agenda,
        }),
      });
      setAgenda('');
      await loadCaseMediation(activeDispute.id);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to schedule session.');
    }
  };

  const handleUpdateSession = async (sessionId: number, status: 'completed' | 'cancelled' | 'scheduled') => {
    setError(null);
    try {
      await apiRequest(`/api/mediation/sessions/${sessionId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          mediator_notes: noteEdits[sessionId],
        }),
      });
      if (activeDispute) await loadCaseMediation(activeDispute.id);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update session.');
    }
  };

  const handleProposeSettlement = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeDispute) return;
    setError(null);
    try {
      await apiRequest(`/api/disputes/${activeDispute.id}/settlement`, {
        method: 'POST',
        body: JSON.stringify({
          summary,
          agreed_terms: agreedTerms,
          compensation_bdt: Number(compensation),
          compliance_deadline: deadline,
        }),
      });
      await loadCaseMediation(activeDispute.id);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue settlement proposal.');
    }
  };

  const handleAcceptSettlement = async (settlementId: number) => {
    setError(null);
    try {
      await apiRequest(`/api/settlements/${settlementId}/accept`, { method: 'POST' });
      if (activeDispute) await loadCaseMediation(activeDispute.id);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to accept settlement.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t.workspace.mediation}</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          {bn
            ? 'অনলাইন মধ্যস্থতা সেশন সময়সূচি, মধ্যস্থতাকারীর নোট, নিষ্পত্তি প্রস্তাব ও উভয় পক্ষের সম্মতি।'
            : 'Schedule online mediation sessions, record mediator notes, propose terms, and finalize dual-accepted settlements.'}
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
      )}

      {/* Global Upcoming Sessions Strip */}
      {sessions.length > 0 && (
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F4C3A]">
            <CalendarClock className="w-4 h-4" />
            <span>{bn ? 'আপনার মধ্যস্থতা সেশন তালিকা' : 'Your Scheduled & Past Mediation Sessions'}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sessions.map((s) => (
              <div key={s.id} className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular font-bold text-[#0F4C3A]">{s.case_number}</span>
                  <span className="font-semibold text-slate-700">{t.statuses[s.status] || s.status}</span>
                </div>
                <div className="font-semibold text-slate-900">{s.dispute_title}</div>
                <div className="text-slate-600 font-mono-tabular">
                  {s.scheduled_at.replace('T', ' ')} · {s.session_mode.replace('_', ' ')}
                </div>
                <div className="text-slate-500">{s.meeting_reference}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {mediatedCases.length === 0 ? (
        <EmptyState
          icon={<Scale className="w-8 h-8" />}
          message={
            bn
              ? 'এখনো কোনো মামলায় মধ্যস্থতাকারী নিয়োগ দেওয়া হয়নি।'
              : 'No disputes currently have an assigned mediator.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2.5">
            {mediatedCases.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveId(c.id)}
                className={`w-full text-left p-4 rounded-xl border cursor-pointer ${
                  activeId === c.id
                    ? 'bg-white border-[#0F4C3A] ring-1 ring-[#0F4C3A]'
                    : 'bg-white border-[#E5E2DC] hover:border-slate-400'
                }`}
              >
                <div className="flex justify-between text-[11px] font-mono-tabular">
                  <span className="font-bold text-[#0F4C3A]">{c.case_number}</span>
                  <span className="text-slate-500">{t.statuses[c.status] || c.status}</span>
                </div>
                <div className="font-semibold text-sm text-slate-900 mt-1">{c.title}</div>
                <div className="text-xs text-slate-500 mt-1">
                  {bn ? 'মধ্যস্থতাকারী:' : 'Mediator:'} {c.mediator_name}
                </div>
              </button>
            ))}
          </div>

          {activeDispute && (
            <div className="lg:col-span-8 space-y-5">
              {/* Session Management for Case */}
              <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
                <div className="text-sm font-bold text-slate-900">
                  {bn ? 'সেশন ও নোট:' : 'Mediation Sessions:'} {activeDispute.case_number}
                </div>

                {caseSessions.map((ms) => (
                  <div key={ms.id} className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] space-y-2 text-xs">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-mono-tabular font-bold text-slate-900">
                        {ms.scheduled_at.replace('T', ' ')} · {ms.session_mode.replace('_', ' ')}
                      </span>
                      <span className="font-semibold text-[#0F4C3A]">{t.statuses[ms.status] || ms.status}</span>
                    </div>
                    <div className="text-slate-700">
                      <strong>{bn ? 'লিঙ্ক / কক্ষ:' : 'Room:'}</strong> {ms.meeting_reference}
                    </div>
                    <div className="text-slate-600">
                      <strong>{bn ? 'আলোচ্য বিষয়:' : 'Agenda:'}</strong> {ms.agenda}
                    </div>
                    {ms.mediator_notes && (
                      <div className="text-slate-700 bg-white p-2.5 rounded border border-[#E5E2DC]">
                        <strong>{bn ? 'মধ্যস্থতাকারীর নোট:' : 'Mediator Notes:'}</strong> {ms.mediator_notes}
                      </div>
                    )}

                    {(user.role === 'mediator' || user.role === 'admin') && (
                      <div className="pt-2 flex flex-wrap gap-2">
                        <input
                          value={noteEdits[ms.id] ?? ms.mediator_notes}
                          onChange={(e) => setNoteEdits({ ...noteEdits, [ms.id]: e.target.value })}
                          placeholder={bn ? 'সেশন নোট হালনাগাদ...' : 'Update mediator session notes...'}
                          className="flex-1 min-w-[180px] border border-[#E5E2DC] bg-white rounded-lg px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleUpdateSession(ms.id, 'completed')}
                          className="px-3 py-1.5 rounded-lg bg-[#0F4C3A] text-white font-semibold cursor-pointer"
                        >
                          {bn ? 'সম্পন্ন ও সংরক্ষণ' : 'Save & Mark Completed'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {(user.role === 'mediator' || user.role === 'admin') && (
                  <form onSubmit={handleScheduleSession} className="pt-4 border-t border-[#E5E2DC] space-y-3">
                    <div className="text-xs font-bold text-slate-800">
                      {bn ? 'নতুন মধ্যস্থতা সেশন নির্ধারণ' : 'Schedule New Mediation Session'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="datetime-local"
                        required
                        value={scheduledAt}
                        onChange={(e) => setScheduledAt(e.target.value)}
                        className="border border-[#E5E2DC] rounded-lg px-3 py-2 text-xs font-mono-tabular"
                      />
                      <select
                        value={sessionMode}
                        onChange={(e) =>
                          setSessionMode(
                            e.target.value as 'online_video' | 'audio_conference' | 'written_review'
                          )
                        }
                        className="border border-[#E5E2DC] rounded-lg px-3 py-2 text-xs bg-white"
                      >
                        <option value="online_video">Online Video</option>
                        <option value="audio_conference">Audio Conference</option>
                        <option value="written_review">Written Review</option>
                      </select>
                      <input
                        required
                        value={meetingRef}
                        onChange={(e) => setMeetingRef(e.target.value)}
                        placeholder="Room / Conference ID"
                        className="border border-[#E5E2DC] rounded-lg px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        required
                        value={agenda}
                        onChange={(e) => setAgenda(e.target.value)}
                        placeholder={bn ? 'সেশনের আলোচ্য বিষয়...' : 'Session agenda...'}
                        className="flex-1 border border-[#E5E2DC] rounded-lg px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                      >
                        {bn ? 'নির্ধারণ করুন' : 'Schedule'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Settlement Proposal & Dual Acceptance */}
              <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Handshake className="w-4 h-4 text-[#0F4C3A]" />
                    <span>{bn ? 'নিষ্পত্তি প্রস্তাব ও সনদ' : 'Mediated Settlement Agreement'}</span>
                  </div>
                  {settlement && (
                    <button
                      type="button"
                      onClick={() => downloadSettlementPdf(activeDispute, settlement)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E2DC] hover:border-[#0F4C3A] text-xs font-semibold text-slate-800 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{bn ? 'নিষ্পত্তি সনদ PDF' : 'Settlement PDF'}</span>
                    </button>
                  )}
                </div>

                {settlement ? (
                  <div className="space-y-3 text-xs">
                    <div className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] space-y-2">
                      <div className="font-semibold text-slate-900">{settlement.summary}</div>
                      <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                        {settlement.agreed_terms}
                      </p>
                      <div className="pt-2 flex flex-wrap gap-6 font-mono-tabular text-slate-700">
                        <span>
                          Adjustment: <strong>BDT {settlement.compensation_bdt.toLocaleString()}</strong>
                        </span>
                        <span>
                          Deadline: <strong>{settlement.compliance_deadline}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-4">
                        <span className={settlement.tenant_accepted ? 'text-[#0F4C3A] font-semibold' : 'text-slate-500'}>
                          {bn ? 'ভাড়াটিয়া সম্মতি:' : 'Tenant:'}{' '}
                          {settlement.tenant_accepted ? 'Accepted' : 'Pending'}
                        </span>
                        <span className={settlement.landlord_accepted ? 'text-[#0F4C3A] font-semibold' : 'text-slate-500'}>
                          {bn ? 'বাড়িওয়ালা সম্মতি:' : 'Landlord:'}{' '}
                          {settlement.landlord_accepted ? 'Accepted' : 'Pending'}
                        </span>
                      </div>

                      {((user.role === 'tenant' && !settlement.tenant_accepted) ||
                        (user.role === 'landlord' && !settlement.landlord_accepted)) && (
                        <button
                          type="button"
                          onClick={() => void handleAcceptSettlement(settlement.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{bn ? 'নিষ্পত্তি শর্ত গ্রহণ করুন' : 'Accept Settlement Terms'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    {bn ? 'এখনো কোনো নিষ্পত্তি প্রস্তাব জমা দেওয়া হয়নি।' : 'No settlement proposal drafted yet.'}
                  </p>
                )}

                {user.role === 'mediator' && (
                  <form onSubmit={handleProposeSettlement} className="pt-4 border-t border-[#E5E2DC] space-y-3">
                    <div className="text-xs font-bold text-slate-800">
                      {settlement
                        ? bn
                          ? 'নিষ্পত্তি প্রস্তাব সংশোধন'
                          : 'Update Settlement Proposal'
                        : bn
                        ? 'নতুন নিষ্পত্তি প্রস্তাব দাখিল'
                        : 'Draft Settlement Proposal'}
                    </div>
                    <input
                      required
                      minLength={10}
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      placeholder={bn ? 'নিষ্পত্তির সারসংক্ষেপ...' : 'Outcome summary...'}
                      className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-xs"
                    />
                    <textarea
                      required
                      minLength={10}
                      rows={3}
                      value={agreedTerms}
                      onChange={(e) => setAgreedTerms(e.target.value)}
                      placeholder={bn ? 'সম্মত শর্তাবলি...' : 'Agreed settlement clauses...'}
                      className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-xs"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {bn ? 'আর্থিক সমন্বয় (BDT)' : 'Compensation / Refund (BDT)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          required
                          value={compensation}
                          onChange={(e) => setCompensation(e.target.value)}
                          className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-xs font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          {bn ? 'বাস্তবায়নের শেষ তারিখ' : 'Compliance Deadline'}
                        </label>
                        <input
                          type="date"
                          required
                          value={deadline}
                          onChange={(e) => setDeadline(e.target.value)}
                          className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-xs font-mono-tabular"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
                    >
                      {bn ? 'প্রস্তাব পাঠান' : 'Submit Settlement Proposal'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
