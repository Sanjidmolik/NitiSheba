import { useEffect, useState, type FormEvent } from 'react';
import { Download, FileUp, Lock, Plus, Scale, Send } from 'lucide-react';
import { copy } from '../../i18n/translations';
import { apiRequest, downloadProtectedEvidence } from '../../lib/api';
import { downloadDisputeSummaryPdf } from '../../lib/pdf';
import { EmptyState } from '../../components/common/MetricCard';
import type {
  Agreement,
  CaseMessage,
  Dispute,
  EvidenceFile,
  Language,
  User,
} from '../../types';

interface Props {
  user: User;
  lang: Language;
  agreements: Agreement[];
  disputes: Dispute[];
  selectedDisputeId: number | null;
  onSelectDispute: (id: number) => void;
  onRefresh: () => void;
}

const DISPUTE_CATEGORIES: Dispute['category'][] = [
  'unpaid_rent',
  'security_deposit',
  'rent_increase',
  'eviction_notice',
  'maintenance',
  'property_damage',
  'utility_billing',
  'contract_breach',
  'other',
];

export function DisputesView({
  user,
  lang,
  agreements,
  disputes,
  selectedDisputeId,
  onSelectDispute,
  onRefresh,
}: Props) {
  const t = copy[lang];
  const bn = lang === 'bn';

  const [showFileForm, setShowFileForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Dossier detail
  const [detailDispute, setDetailDispute] = useState<Dispute | null>(null);
  const [messages, setMessages] = useState<CaseMessage[]>([]);
  const [evidence, setEvidence] = useState<EvidenceFile[]>([]);

  // File Dispute form
  const [agreementId, setAgreementId] = useState<string>(
    agreements[0]?.id ? String(agreements[0].id) : ''
  );
  const [respondentEmail, setRespondentEmail] = useState('');
  const [category, setCategory] = useState<Dispute['category']>('security_deposit');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [claimedAmount, setClaimedAmount] = useState('0');

  // Message & Evidence upload
  const [messageText, setMessageText] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidenceCaption, setEvidenceCaption] = useState('');

  const activeId = selectedDisputeId ?? disputes[0]?.id ?? null;

  const loadDossier = async (id: number) => {
    try {
      const res = await apiRequest<{
        dispute: Dispute;
        messages: CaseMessage[];
        evidence: EvidenceFile[];
      }>(`/api/disputes/${id}`);
      setDetailDispute(res.dispute);
      setMessages(res.messages);
      setEvidence(res.evidence);
    } catch {
      setDetailDispute(null);
    }
  };

  useEffect(() => {
    if (activeId) {
      void loadDossier(activeId);
    } else {
      setDetailDispute(null);
    }
  }, [activeId, disputes.length]);

  const handleFileDispute = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ dispute: Dispute }>('/api/disputes', {
        method: 'POST',
        body: JSON.stringify({
          agreement_id: agreementId ? Number(agreementId) : null,
          respondent_email: !agreementId ? respondentEmail : undefined,
          category,
          title,
          description,
          claimed_amount_bdt: Number(claimedAmount),
        }),
      });
      setShowFileForm(false);
      setTitle('');
      setDescription('');
      onSelectDispute(res.dispute.id);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit dispute.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (status: Dispute['status']) => {
    if (!detailDispute) return;
    setError(null);
    try {
      await apiRequest(`/api/disputes/${detailDispute.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadDossier(detailDispute.id);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update dispute status.');
    }
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!detailDispute || !messageText.trim()) return;
    setError(null);
    try {
      await apiRequest(`/api/disputes/${detailDispute.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: messageText }),
      });
      setMessageText('');
      await loadDossier(detailDispute.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post message.');
    }
  };

  const handleUploadEvidence = async (e: FormEvent) => {
    e.preventDefault();
    if (!detailDispute || !evidenceFile) return;
    setError(null);
    const fd = new FormData();
    fd.append('file', evidenceFile);
    fd.append('caption', evidenceCaption);
    try {
      await apiRequest(`/api/disputes/${detailDispute.id}/evidence`, {
        method: 'POST',
        body: fd,
      });
      setEvidenceFile(null);
      setEvidenceCaption('');
      await loadDossier(detailDispute.id);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evidence upload failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t.workspace.disputes}</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {bn
              ? '৯টি শ্রেণিতে অভিযোগ দাখিল, গোপন প্রমাণপত্র সংরক্ষণ এবং মামলার সারসংক্ষেপ PDF ডাউনলোড।'
              : 'Categorized dispute tracking, private evidence vault, and downloadable case dossier PDFs.'}
          </p>
        </div>

        {(user.role === 'tenant' || user.role === 'landlord') && (
          <button
            type="button"
            onClick={() => setShowFileForm(!showFileForm)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{bn ? 'নতুন বিরোধ দাখিল' : 'Submit New Dispute'}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
      )}

      {showFileForm && (
        <form
          onSubmit={handleFileDispute}
          className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4"
        >
          <div className="text-sm font-bold text-slate-900">
            {bn ? 'নতুন ভাড়া বিরোধ অভিযোগ ফর্ম' : 'Submit Tenancy Dispute'}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'চুক্তিপত্র (ঐচ্ছিক)' : 'Linked Agreement (Optional)'}
              </label>
              <select
                value={agreementId}
                onChange={(e) => setAgreementId(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="">{bn ? 'স্বতন্ত্র / ইমেইল দিয়ে' : 'Standalone (Use Email)'}</option>
                {agreements.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.agreement_code} — {a.property_title}
                  </option>
                ))}
              </select>
            </div>
            {!agreementId && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bn ? 'অপর পক্ষের ইমেইল' : 'Counterparty Email'}
                </label>
                <input
                  type="email"
                  required
                  value={respondentEmail}
                  onChange={(e) => setRespondentEmail(e.target.value)}
                  className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'বিরোধের শ্রেণি' : 'Dispute Category'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Dispute['category'])}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm bg-white"
              >
                {DISPUTE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t.categories[c] || c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'দাবিকৃত অর্থ (BDT)' : 'Claimed Amount (BDT)'}
              </label>
              <input
                type="number"
                min={0}
                value={claimedAmount}
                onChange={(e) => setClaimedAmount(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bn ? 'শিরোনাম' : 'Dispute Title'}
            </label>
            <input
              required
              minLength={5}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bn ? 'বিস্তারিত বিবরণ' : 'Factual Summary & Requested Outcome'}
            </label>
            <textarea
              required
              minLength={15}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowFileForm(false)}
              className="px-4 py-2 rounded-lg border border-[#E5E2DC] text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
            >
              {bn ? 'অভিযোগ জমা দিন' : 'Submit Case'}
            </button>
          </div>
        </form>
      )}

      {disputes.length === 0 ? (
        <EmptyState
          icon={<Scale className="w-8 h-8" />}
          message={bn ? 'কোনো বিরোধ মামলা নেই।' : 'No dispute cases associated with your account.'}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Case Selector */}
          <div className="lg:col-span-4 space-y-2.5">
            {disputes.map((d) => {
              const selected = activeId === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onSelectDispute(d.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-white border-[#0F4C3A] ring-1 ring-[#0F4C3A]'
                      : 'bg-white border-[#E5E2DC] hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                    <span className="font-bold text-[#0F4C3A]">{d.case_number}</span>
                    <span className="text-slate-500">{t.statuses[d.status] || d.status}</span>
                  </div>
                  <div className="font-semibold text-sm text-slate-900 mt-1">{d.title}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    {t.categories[d.category] || d.category} · BDT {d.claimed_amount_bdt.toLocaleString()}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Case Dossier */}
          {detailDispute && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E5E2DC]">
                  <div>
                    <div className="text-xs font-mono-tabular text-[#0F4C3A] font-bold">
                      {detailDispute.case_number} · {t.statuses[detailDispute.status] || detailDispute.status}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mt-1">{detailDispute.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {detailDispute.filed_by_name} vs. {detailDispute.respondent_name} ·{' '}
                      {detailDispute.mediator_name
                        ? `${bn ? 'মধ্যস্থতাকারী:' : 'Mediator:'} ${detailDispute.mediator_name}`
                        : bn
                        ? 'মধ্যস্থতাকারী এখনো নিযুক্ত হননি'
                        : 'Mediator pending admin assignment'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadDisputeSummaryPdf(detailDispute, messages, evidence)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E2DC] hover:border-[#0F4C3A] text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{bn ? 'মামলার সারসংক্ষেপ PDF' : 'Case Summary PDF'}</span>
                  </button>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {detailDispute.description}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E2DC] text-xs">
                  <span className="font-mono-tabular font-semibold text-slate-700">
                    {bn ? 'দাবিকৃত অর্থ:' : 'Claimed:'} BDT {detailDispute.claimed_amount_bdt.toLocaleString()}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleStatusChange('direct_negotiation')}
                      className="px-2.5 py-1 rounded border border-[#E5E2DC] hover:border-[#0F4C3A] text-slate-700 cursor-pointer"
                    >
                      {bn ? 'সরাসরি আলোচনা' : 'Direct Negotiation'}
                    </button>
                    {(user.role === 'mediator' || user.role === 'admin') && (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange('resolved')}
                        className="px-2.5 py-1 rounded bg-[#0F4C3A] text-white font-semibold cursor-pointer"
                      >
                        {bn ? 'নিষ্পত্তি ঘোষণা' : 'Mark Resolved'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Private Evidence Vault */}
              <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Lock className="w-4 h-4 text-[#0F4C3A]" />
                  <span>{bn ? 'গোপন প্রমাণপত্র ভল্ট' : 'Private Evidence Vault'}</span>
                </div>

                {evidence.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {bn ? 'এখনো কোনো প্রমাণপত্র আপলোড করা হয়নি।' : 'No evidence documents uploaded yet.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {evidence.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">{ev.original_filename}</div>
                          <div className="text-slate-500">
                            {ev.caption || ev.mime_type} · {Math.round(ev.file_size_bytes / 1024)} KB ·{' '}
                            {ev.uploaded_by_name}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void downloadProtectedEvidence(ev.id, ev.original_filename)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E5E2DC] bg-white hover:border-[#0F4C3A] font-semibold text-slate-800 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>{bn ? 'ডাউনলোড' : 'Download'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleUploadEvidence} className="pt-3 border-t border-[#E5E2DC] flex flex-wrap gap-2">
                  <input
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp"
                    onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                    className="text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#E5E2DC] file:bg-[#FAF9F6] file:text-xs file:font-semibold"
                  />
                  <input
                    value={evidenceCaption}
                    onChange={(e) => setEvidenceCaption(e.target.value)}
                    placeholder={bn ? 'প্রমাণপত্রের বিবরণ...' : 'Evidence caption...'}
                    className="flex-1 min-w-[160px] border border-[#E5E2DC] rounded-lg px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!evidenceFile}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>{bn ? 'আপলোড' : 'Upload'}</span>
                  </button>
                </form>
              </div>

              {/* Case Chronological Log */}
              <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
                <div className="text-sm font-bold text-slate-900">
                  {bn ? 'মামলার আলোচনা ও লগ' : 'Case Message & Event Log'}
                </div>
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-lg border text-xs ${
                        m.message_type === 'system_event'
                          ? 'bg-[#FAF9F6] border-[#E5E2DC] text-slate-600'
                          : m.message_type === 'mediator_note'
                          ? 'bg-emerald-50/50 border-emerald-200 text-slate-800'
                          : 'bg-white border-[#E5E2DC] text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                        <span className="font-semibold text-slate-800">
                          {m.sender_name} ({m.sender_role})
                        </span>
                        <span className="font-mono-tabular">{m.created_at.slice(0, 16).replace('T', ' ')}</span>
                      </div>
                      <p>{m.body}</p>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSendMessage} className="flex gap-2">
                  <input
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder={bn ? 'মামলা সংক্রান্ত বার্তা লিখুন...' : 'Write a case note or reply...'}
                    className="flex-1 border border-[#E5E2DC] rounded-lg px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{bn ? 'পাঠান' : 'Send'}</span>
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
