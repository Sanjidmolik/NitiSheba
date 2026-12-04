import { useEffect, useState, type FormEvent } from 'react';
import { VerificationQueue } from './VerificationQueue';
import { Activity, BarChart3, BookOpen, Settings, ShieldCheck, Trash2, Users } from 'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { MetricCard } from '../../components/common/MetricCard';
import { copy } from '../../i18n/translations';
import { apiRequest } from '../../lib/api';
import type {
  AuditLogEntry,
  Dispute,
  Language,
  LegalArticle,
  MediatorRecord,
  PlatformSetting,
  User,
} from '../../types';

interface Props {
  lang: Language;
  articles: LegalArticle[];
  onRefreshAll: () => void;
}

interface AdminStats {
  totalUsers: number;
  tenantCount: number;
  landlordCount: number;
  mediatorCount: number;
  totalProperties: number;
  activeAgreements: number;
  totalPaymentsBdt: number;
  openDisputes: number;
  resolvedDisputes: number;
  scheduledSessions: number;
}

export function AdminGovernanceView({ lang, articles, onRefreshAll }: Props) {
  const t = copy[lang];
  const bn = lang === 'bn';

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [mediators, setMediators] = useState<MediatorRecord[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [settingsMap, setSettingsMap] = useState<Record<string, string>>({});
  const [selectedMediatorForCase, setSelectedMediatorForCase] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [userPage, setUserPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);
  const [pendingArticleDelete, setPendingArticleDelete] = useState<LegalArticle | null>(null);
  const [pendingUserToggle, setPendingUserToggle] = useState<User | null>(null);

  // Legal CMS form
  const [articleType, setArticleType] = useState<'guide' | 'faq' | 'template'>('guide');
  const [category, setCategory] = useState('security_deposit');
  const [titleEn, setTitleEn] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [summaryEn, setSummaryEn] = useState('');
  const [summaryBn, setSummaryBn] = useState('');
  const [contentEn, setContentEn] = useState('');
  const [contentBn, setContentBn] = useState('');
  const [legalRef, setLegalRef] = useState('Premises Rent Control Act, 1991');
  const [sourceName, setSourceName] = useState('Bangladesh Code / Legislative Division');
  const [effectiveDate, setEffectiveDate] = useState('2026-01-01');

  const loadOverview = async () => {
    try {
      const res = await apiRequest<{
        stats: AdminStats;
        users: User[];
        mediators: MediatorRecord[];
        disputes: Dispute[];
        auditLogs: AuditLogEntry[];
        settings: PlatformSetting[];
      }>('/api/admin/overview');
      setStats(res.stats);
      setUsers(res.users);
      setMediators(res.mediators);
      setDisputes(res.disputes);
      setAuditLogs(res.auditLogs || []);
      const sMap: Record<string, string> = {};
      for (const s of res.settings || []) {
        sMap[s.setting_key] = s.setting_value;
      }
      setSettingsMap(sMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load governance overview.');
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const handleVerifyMediator = async (
    mediatorId: number,
    verificationStatus: 'verified' | 'suspended' | 'pending'
  ) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/mediators/${mediatorId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ verification_status: verificationStatus }),
      });
      await loadOverview();
      onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update mediator verification.');
    }
  };

  const handleAssignMediator = async (disputeId: number) => {
    const verifiedMeds = mediators.filter((m) => m.verification_status === 'verified');
    const chosenUserId = Number(selectedMediatorForCase[disputeId] || verifiedMeds[0]?.user_id);
    if (!chosenUserId) {
      setError('No verified mediator available.');
      return;
    }
    setError(null);
    try {
      await apiRequest(`/api/admin/disputes/${disputeId}/assign-mediator`, {
        method: 'POST',
        body: JSON.stringify({ mediator_user_id: chosenUserId }),
      });
      await loadOverview();
      onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mediator assignment failed.');
    }
  };

  const handleConfirmToggleUser = async () => {
    if (!pendingUserToggle) return;
    setError(null);
    try {
      await apiRequest(`/api/admin/users/${pendingUserToggle.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: pendingUserToggle.is_active ? 0 : 1 }),
      });
      setPendingUserToggle(null);
      await loadOverview();
    } catch (err) {
      setPendingUserToggle(null);
      setError(err instanceof Error ? err.message : 'Unable to update user status.');
    }
  };

  const handleCreateArticle = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/legal-articles', {
        method: 'POST',
        body: JSON.stringify({
          article_type: articleType,
          category,
          title_en: titleEn,
          title_bn: titleBn,
          summary_en: summaryEn,
          summary_bn: summaryBn || summaryEn,
          content_en: contentEn,
          content_bn: contentBn || contentEn,
          legal_reference: legalRef,
          source_name: sourceName,
          effective_date: effectiveDate,
        }),
      });
      setTitleEn('');
      setTitleBn('');
      setSummaryEn('');
      setSummaryBn('');
      setContentEn('');
      setContentBn('');
      setNotice(bn ? 'আইনি নিবন্ধ প্রকাশিত হয়েছে।' : 'Legal article published.');
      onRefreshAll();
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish legal article.');
    }
  };

  const handleConfirmDeleteArticle = async () => {
    if (!pendingArticleDelete) return;
    await apiRequest(`/api/legal-articles/${pendingArticleDelete.id}`, { method: 'DELETE' });
    setPendingArticleDelete(null);
    onRefreshAll();
    await loadOverview();
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ settings: settingsMap }),
      });
      setNotice(bn ? 'প্ল্যাটফর্ম সেটিংস সংরক্ষিত হয়েছে।' : 'Platform settings saved.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    }
  };

  const verifiedMediators = mediators.filter((m) => m.verification_status === 'verified');

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t.workspace.adminPanel}</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          {bn
            ? 'ভূমিকাভিত্তিক পরিসংখ্যান, মধ্যস্থতাকারী যাচাই, মামলা বণ্টন, ব্যবহারকারী নিয়ন্ত্রণ, আইনি সিএমএস এবং অডিট লগ।'
            : 'Role-by-role governance analytics, mediator verification, neutral assignment, legal CMS, audit logs, and platform settings.'}
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
      )}
      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      {stats && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <MetricCard label={bn ? 'ভাড়াটিয়া' : 'Tenants'} value={stats.tenantCount} />
            <MetricCard label={bn ? 'বাড়িওয়ালা' : 'Landlords'} value={stats.landlordCount} />
            <MetricCard label={bn ? 'মধ্যস্থতাকারী' : 'Mediators'} value={stats.mediatorCount} />
            <MetricCard label={bn ? 'সক্রিয় চুক্তি' : 'Active Leases'} value={stats.activeAgreements} accent="emerald" />
            <MetricCard label={bn ? 'নিবন্ধিত সম্পত্তি' : 'Properties'} value={stats.totalProperties} />
            <MetricCard label={bn ? 'খোলা বিরোধ' : 'Open Disputes'} value={stats.openDisputes} accent="amber" />
            <MetricCard label={bn ? 'নিষ্পত্তিকৃত' : 'Resolved Disputes'} value={stats.resolvedDisputes} accent="emerald" />
            <MetricCard
              label={bn ? 'নথিভুক্ত ভাড়া (BDT)' : 'Ledger Volume (BDT)'}
              value={stats.totalPaymentsBdt.toLocaleString()}
            />
          </div>

          {/* Live Data Distribution Bar Chart */}
          <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <BarChart3 className="w-4 h-4 text-[#0F4C3A]" />
                <span>{bn ? 'ভূমিকাভিত্তিক অ্যাকাউন্ট অনুপাত' : 'Registered Role Distribution'}</span>
              </div>
              {[
                { label: bn ? 'ভাড়াটিয়া' : 'Tenants', count: stats.tenantCount },
                { label: bn ? 'বাড়িওয়ালা' : 'Landlords', count: stats.landlordCount },
                { label: bn ? 'মধ্যস্থতাকারী' : 'Mediators', count: stats.mediatorCount },
              ].map((row) => {
                const pct = stats.totalUsers > 0 ? Math.round((row.count / stats.totalUsers) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-700">{row.label}</span>
                      <span className="font-mono-tabular font-semibold text-slate-900">
                        {row.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F3F1EC] overflow-hidden">
                      <div className="h-full bg-[#0F4C3A]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <BarChart3 className="w-4 h-4 text-[#0F4C3A]" />
                <span>{bn ? 'বিরোধ নিষ্পত্তি অগ্রগতি' : 'Dispute Resolution Breakdown'}</span>
              </div>
              {(() => {
                const totalD = stats.openDisputes + stats.resolvedDisputes;
                const openPct = totalD > 0 ? Math.round((stats.openDisputes / totalD) * 100) : 0;
                const resPct = totalD > 0 ? Math.round((stats.resolvedDisputes / totalD) * 100) : 0;
                return (
                  <>
                    <div className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">{bn ? 'খোলা মামলা' : 'Open / Active Disputes'}</span>
                        <span className="font-mono-tabular font-semibold text-amber-700">
                          {stats.openDisputes} ({openPct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F3F1EC] overflow-hidden">
                        <div className="h-full bg-amber-600" style={{ width: `${openPct}%` }} />
                      </div>
                    </div>
                    <div className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium text-slate-700">{bn ? 'নিষ্পত্তিকৃত' : 'Resolved via Mediation'}</span>
                        <span className="font-mono-tabular font-semibold text-[#0F4C3A]">
                          {stats.resolvedDisputes} ({resPct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F3F1EC] overflow-hidden">
                        <div className="h-full bg-[#0F4C3A]" style={{ width: `${resPct}%` }} />
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </>
      )}

      {/* Mediator Verification Queue */}
      <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <ShieldCheck className="w-4 h-4 text-[#0F4C3A]" />
          <span>{bn ? 'মধ্যস্থতাকারী যাচাই প্যানেল' : 'Mediator Verification Queue'}</span>
        </div>
        <div className="space-y-3">
          {mediators.map((m) => (
            <div
              key={m.id}
              className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div>
                <div className="font-bold text-slate-900">
                  {m.full_name} · <span className="font-mono-tabular text-[#0F4C3A]">{m.license_no}</span>
                </div>
                <div className="text-slate-600">
                  {m.organization} · {m.specialization} · Resolved: {m.cases_resolved}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700">
                  {t.statuses[m.verification_status] || m.verification_status}
                </span>
                {m.verification_status !== 'verified' && (
                  <button
                    type="button"
                    onClick={() => void handleVerifyMediator(m.id, 'verified')}
                    className="px-3 py-1.5 rounded-lg bg-[#0F4C3A] text-white font-semibold cursor-pointer"
                  >
                    {bn ? 'অনুমোদন' : 'Verify'}
                  </button>
                )}
                {m.verification_status === 'verified' && (
                  <button
                    type="button"
                    onClick={() => void handleVerifyMediator(m.id, 'suspended')}
                    className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 font-semibold cursor-pointer"
                  >
                    {bn ? 'স্থগিত' : 'Suspend'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <VerificationQueue />

      {/* Dispute Assignment */}
      <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
        <div className="text-sm font-bold text-slate-900">
          {bn ? 'নিরপেক্ষ মধ্যস্থতাকারী নিয়োগ' : 'Neutral Dispute Assignment'}
        </div>
        <div className="space-y-3">
          {disputes.map((d) => (
            <div
              key={d.id}
              className="p-4 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div>
                <div className="font-mono-tabular font-bold text-[#0F4C3A]">
                  {d.case_number} · {t.statuses[d.status] || d.status}
                </div>
                <div className="font-semibold text-slate-900">{d.title}</div>
                <div className="text-slate-600">
                  {d.filed_by_name} vs. {d.respondent_name} ·{' '}
                  {d.mediator_name ? `Mediator: ${d.mediator_name}` : 'Unassigned'}
                </div>
              </div>
              {verifiedMediators.length > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    value={selectedMediatorForCase[d.id] || String(verifiedMediators[0].user_id)}
                    onChange={(e) =>
                      setSelectedMediatorForCase({ ...selectedMediatorForCase, [d.id]: e.target.value })
                    }
                    className="border border-[#E5E2DC] bg-white rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    {verifiedMediators.map((vm) => (
                      <option key={vm.user_id} value={vm.user_id}>
                        {vm.full_name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleAssignMediator(d.id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                  >
                    {bn ? 'নিয়োগ' : 'Assign'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* User Management */}
      <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Users className="w-4 h-4 text-[#0F4C3A]" />
          <span>{bn ? 'ব্যবহারকারী অ্যাকাউন্ট নিয়ন্ত্রণ' : 'User Accounts'}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E5E2DC] text-slate-500">
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2DC]">
              {users.slice((userPage - 1) * 8, userPage * 8).map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">{u.full_name}</td>
                  <td className="py-2.5 pr-3 font-mono-tabular text-slate-600">{u.email}</td>
                  <td className="py-2.5 pr-3 uppercase font-medium">{u.role}</td>
                  <td className="py-2.5 pr-3">{u.is_active ? 'Active' : 'Suspended'}</td>
                  <td className="py-2.5 text-right">
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={() => setPendingUserToggle(u)}
                        className="px-2.5 py-1 rounded border border-[#E5E2DC] hover:border-[#0F4C3A] font-semibold cursor-pointer"
                      >
                        {u.is_active ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {users.length > 8 && (
          <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-[#E5E2DC]">
            <span className="font-mono-tabular">
              Page {userPage} of {Math.ceil(users.length / 8)}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={userPage <= 1}
                onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-[#E5E2DC] disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={userPage >= Math.ceil(users.length / 8)}
                onClick={() => setUserPage((p) => p + 1)}
                className="px-2.5 py-1 rounded border border-[#E5E2DC] disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Legal CMS & Platform Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <BookOpen className="w-4 h-4 text-[#0F4C3A]" />
            <span>{bn ? 'আইনি নির্দেশিকা প্রকাশ (CMS)' : 'Legal Awareness CMS'}</span>
          </div>

          <form onSubmit={handleCreateArticle} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={articleType}
                onChange={(e) => setArticleType(e.target.value as 'guide' | 'faq' | 'template')}
                className="border border-[#E5E2DC] rounded-lg px-3 py-2 bg-white"
              >
                <option value="guide">Guide</option>
                <option value="faq">FAQ</option>
                <option value="template">Notice Template</option>
              </select>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="border border-[#E5E2DC] rounded-lg px-3 py-2 bg-white"
              >
                <option value="security_deposit">Security Deposit</option>
                <option value="rent_increase">Rent Increase</option>
                <option value="eviction">Eviction & Notice</option>
                <option value="repairs">Repairs</option>
                <option value="utilities">Utilities</option>
                <option value="commercial">Commercial</option>
                <option value="notice_template">Notice Template</option>
              </select>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="border border-[#E5E2DC] rounded-lg px-3 py-2 font-mono-tabular"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="Title (English)"
                className="border border-[#E5E2DC] rounded-lg px-3 py-2"
              />
              <input
                required
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                placeholder="Title (Bangla)"
                className="border border-[#E5E2DC] rounded-lg px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={summaryEn}
                onChange={(e) => setSummaryEn(e.target.value)}
                placeholder="Summary (English)"
                className="border border-[#E5E2DC] rounded-lg px-3 py-2"
              />
              <input
                value={summaryBn}
                onChange={(e) => setSummaryBn(e.target.value)}
                placeholder="Summary (Bangla)"
                className="border border-[#E5E2DC] rounded-lg px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                value={legalRef}
                onChange={(e) => setLegalRef(e.target.value)}
                placeholder="Statutory Reference"
                className="border border-[#E5E2DC] rounded-lg px-3 py-2"
              />
              <input
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                placeholder="Source Name"
                className="border border-[#E5E2DC] rounded-lg px-3 py-2"
              />
            </div>
            <textarea
              required
              rows={2}
              value={contentEn}
              onChange={(e) => setContentEn(e.target.value)}
              placeholder="Detailed legal guidance (English)..."
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2"
            />
            <textarea
              rows={2}
              value={contentBn}
              onChange={(e) => setContentBn(e.target.value)}
              placeholder="Detailed legal guidance (Bangla)..."
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold cursor-pointer"
            >
              {bn ? 'প্রকাশ করুন' : 'Publish Article'}
            </button>
          </form>

          <div className="pt-3 border-t border-[#E5E2DC] space-y-2 max-h-56 overflow-y-auto">
            {articles.map((art) => (
              <div key={art.id} className="flex items-center justify-between text-xs py-1.5">
                <span className="truncate pr-2">
                  <strong className="uppercase text-[#0F4C3A]">{art.article_type}</strong> · {art.title_en}
                </span>
                <button
                  type="button"
                  onClick={() => setPendingArticleDelete(art)}
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                  aria-label="Delete legal article"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Platform Settings & Audit Logs */}
        <div className="lg:col-span-5 space-y-6">
          <form onSubmit={handleSaveSettings} className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-3 text-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Settings className="w-4 h-4 text-[#0F4C3A]" />
              <span>{bn ? 'প্ল্যাটফর্ম সেটিংস' : 'Platform Settings'}</span>
            </div>
            {Object.entries(settingsMap).map(([key, val]) => (
              <div key={key}>
                <label className="block font-mono-tabular text-[11px] font-semibold text-slate-600 mb-1">
                  {key}
                </label>
                <input
                  value={val}
                  onChange={(e) => setSettingsMap({ ...settingsMap, [key]: e.target.value })}
                  className="w-full border border-[#E5E2DC] rounded-lg px-3 py-1.5 text-xs"
                />
              </div>
            ))}
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
            >
              {bn ? 'সেটিংস সংরক্ষণ' : 'Save Settings'}
            </button>
          </form>

          <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Activity className="w-4 h-4 text-[#0F4C3A]" />
              <span>{bn ? 'সাম্প্রতিক অডিট লগ' : 'Governance Audit Log'}</span>
            </div>
            <div className="space-y-2 text-[11px]">
              {auditLogs.slice((auditPage - 1) * 6, auditPage * 6).map((log) => (
                <div key={log.id} className="p-2.5 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC]">
                  <div className="flex justify-between font-mono-tabular text-slate-500">
                    <span className="font-bold text-[#0F4C3A]">{log.action}</span>
                    <span>{log.created_at.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <div className="text-slate-700 mt-0.5">{log.details}</div>
                  {log.actor_name && (
                    <div className="text-slate-500">
                      Actor: {log.actor_name} ({log.actor_role})
                    </div>
                  )}
                </div>
              ))}
            </div>
            {auditLogs.length > 6 && (
              <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-[#E5E2DC]">
                <span className="font-mono-tabular">
                  Page {auditPage} of {Math.ceil(auditLogs.length / 6)}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={auditPage <= 1}
                    onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded border border-[#E5E2DC] disabled:opacity-40 cursor-pointer"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={auditPage >= Math.ceil(auditLogs.length / 6)}
                    onClick={() => setAuditPage((p) => p + 1)}
                    className="px-2.5 py-1 rounded border border-[#E5E2DC] disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingUserToggle)}
        title={bn ? 'অ্যাকাউন্ট অবস্থা পরিবর্তন' : 'Confirm Account Status Change'}
        message={
          pendingUserToggle
            ? `Are you sure you want to ${pendingUserToggle.is_active ? 'suspend' : 'reactivate'} ${pendingUserToggle.full_name} (${pendingUserToggle.email})?`
            : ''
        }
        confirmLabel={pendingUserToggle?.is_active ? 'Suspend Account' : 'Activate Account'}
        cancelLabel={bn ? 'বাতিল' : 'Cancel'}
        destructive={Boolean(pendingUserToggle?.is_active)}
        onConfirm={() => void handleConfirmToggleUser()}
        onCancel={() => setPendingUserToggle(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingArticleDelete)}
        title={bn ? 'আইনি নিবন্ধ অপসারণ' : 'Confirm Article Removal'}
        message={
          pendingArticleDelete
            ? `Are you sure you want to remove "${pendingArticleDelete.title_en}" from Legal Awareness?`
            : ''
        }
        confirmLabel={bn ? 'অপসারণ' : 'Delete Article'}
        cancelLabel={bn ? 'বাতিল' : 'Cancel'}
        destructive
        onConfirm={() => void handleConfirmDeleteArticle()}
        onCancel={() => setPendingArticleDelete(null)}
      />
    </div>
  );
}
