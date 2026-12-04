import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, ShieldAlert, X } from 'lucide-react';
import { copy } from '../../i18n/translations';
import { apiRequest, setAuthToken } from '../../lib/api';
import type { Language, User } from '../../types';

interface Props {
  open: boolean;
  lang: Language;
  onClose: () => void;
  onAuthenticated: (user: User) => void;
}

type ModalTab = 'signin' | 'register' | 'reset' | 'admin';

export function AuthModal({ open, lang, onClose, onAuthenticated }: Props) {
  const t = copy[lang];
  const [tab, setTab] = useState<ModalTab>('signin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [adminBootstrap, setAdminBootstrap] = useState<{
    needsClaim: boolean;
    hasEnvPasscode: boolean;
  } | null>(null);

  // Sign-In state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register state
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [phone, setPhone] = useState('+8801');
  const [nid, setNid] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [role, setRole] = useState<'tenant' | 'landlord' | 'mediator'>('tenant');
  const [licenseNo, setLicenseNo] = useState('');
  const [specialization, setSpecialization] = useState('Residential & Commercial Tenancy');
  const [organization, setOrganization] = useState('');

  // Reset password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [previewResetCode, setPreviewResetCode] = useState<string | null>(null);

  // Admin state
  const [adminPasscode, setAdminPasscode] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimName, setClaimName] = useState('NitiSheba System Administrator');

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNotice(null);
    apiRequest<{ needsClaim: boolean; hasEnvPasscode: boolean }>('/api/auth/bootstrap-status')
      .then(setAdminBootstrap)
      .catch(() => setAdminBootstrap(null));
  }, [open]);

  if (!open) return null;

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName,
          email: regEmail,
          phone,
          nid_number: nid,
          password: regPassword,
          role,
          preferred_language: lang,
          license_no: role === 'mediator' ? licenseNo : undefined,
          specialization: role === 'mediator' ? specialization : undefined,
          organization: role === 'mediator' ? organization : undefined,
        }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoRole: 'tenant' | 'landlord' | 'mediator') => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/demo-signin', {
        method: 'POST',
        body: JSON.stringify({ role: demoRole }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login unavailable.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string; previewResetCode?: string }>(
        '/api/auth/password-reset/request',
        {
          method: 'POST',
          body: JSON.stringify({ email: resetEmail }),
        }
      );
      setNotice(res.message);
      if (res.previewResetCode) {
        setPreviewResetCode(res.previewResetCode);
        setResetToken(res.previewResetCode);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/password-reset/confirm', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail, token: resetToken, new_password: newPassword }),
      });
      setNotice(res.message);
      setLoginEmail(resetEmail);
      setResetToken('');
      setNewPassword('');
      setPreviewResetCode(null);
      setTab('signin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset confirmation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (adminBootstrap?.needsClaim) {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/claim-admin', {
          method: 'POST',
          body: JSON.stringify({ full_name: claimName, password: claimPassword }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/admin-login', {
          method: 'POST',
          body: JSON.stringify({ passcode: adminPasscode }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Administrator authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-[#E5E2DC] rounded-2xl shadow-lg overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-[#E5E2DC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#0F4C3A]" />
            <h2 id="auth-modal-title" className="text-base font-bold text-slate-900">
              {t.brand} — {t.nav.openPortal}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-[#E5E2DC] bg-[#FAF9F6] text-xs font-semibold overflow-x-auto">
          {(['signin', 'register', 'reset', 'admin'] as ModalTab[]).map((key) => {
            const label =
              key === 'signin'
                ? t.auth.signIn
                : key === 'register'
                ? t.auth.register
                : key === 'reset'
                ? t.auth.resetPassword
                : t.auth.adminAccess;
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setError(null);
                  setNotice(null);
                }}
                className={`flex-1 py-3 px-2.5 text-center whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F4C3A] border-b-2 border-[#0F4C3A]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {notice}
            </div>
          )}

          {tab === 'signin' && (
            <>
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.auth.email}</label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="tanvir.tenant@nitisheba.bd"
                    className="w-full border border-[#E5E2DC] rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.auth.password}</label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full border border-[#E5E2DC] rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {loading ? '...' : t.auth.submitSignIn}
                </button>
              </form>

              <div className="pt-4 border-t border-[#E5E2DC] space-y-2.5">
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {t.auth.demoHeading}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin('tenant')}
                    className="px-3 py-2 rounded-lg border border-[#E5E2DC] hover:border-[#0F4C3A] text-xs font-medium text-slate-800 bg-[#FAF9F6] cursor-pointer"
                  >
                    {t.auth.demoTenant}
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin('landlord')}
                    className="px-3 py-2 rounded-lg border border-[#E5E2DC] hover:border-[#0F4C3A] text-xs font-medium text-slate-800 bg-[#FAF9F6] cursor-pointer"
                  >
                    {t.auth.demoLandlord}
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin('mediator')}
                    className="px-3 py-2 rounded-lg border border-[#E5E2DC] hover:border-[#0F4C3A] text-xs font-medium text-slate-800 bg-[#FAF9F6] cursor-pointer"
                  >
                    {t.auth.demoMediator}
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.role}</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['tenant', 'landlord', 'mediator'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                        role === r
                          ? 'bg-[#0F4C3A] border-[#0F4C3A] text-white'
                          : 'bg-white border-[#E5E2DC] text-slate-700'
                      }`}
                    >
                      {t.auth[r]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.fullName}</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.phone}</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.email}</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.nid}</label>
                  <input
                    value={nid}
                    onChange={(e) => setNid(e.target.value)}
                    className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.password}</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
                />
              </div>

              {role === 'mediator' && (
                <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E5E2DC] space-y-2.5">
                  <div className="text-xs font-semibold text-[#0F4C3A]">
                    {lang === 'bn'
                      ? 'মধ্যস্থতাকারী যোগ্যতা (প্রশাসক কর্তৃক যাচাইকৃত)'
                      : 'Mediator Credentials (Verified by Admin)'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      required
                      placeholder={t.auth.licenseNo}
                      value={licenseNo}
                      onChange={(e) => setLicenseNo(e.target.value)}
                      className="w-full border border-[#E5E2DC] bg-white rounded-lg px-3 py-2 text-xs"
                    />
                    <input
                      required
                      placeholder={t.auth.organization}
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      className="w-full border border-[#E5E2DC] bg-white rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                  <input
                    required
                    placeholder={t.auth.specialization}
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    className="w-full border border-[#E5E2DC] bg-white rounded-lg px-3 py-2 text-xs"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {loading ? '...' : t.auth.submitRegister}
              </button>
            </form>
          )}

          {tab === 'reset' && (
            <div className="space-y-4">
              <form onSubmit={handleRequestReset} className="space-y-3">
                <p className="text-xs text-slate-600">
                  {lang === 'bn'
                    ? 'আপনার নিবন্ধিত ইমেইল দিয়ে রিসেট কোড তৈরি করুন।'
                    : 'Request a time-limited reset code for your registered Tenant, Landlord, or Mediator account.'}
                </p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder={t.auth.email}
                    className="flex-1 border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-4 py-2 rounded-lg border border-[#E5E2DC] hover:border-[#0F4C3A] text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    {lang === 'bn' ? 'কোড পাঠান' : 'Send Code'}
                  </button>
                </div>
              </form>

              {previewResetCode && (
                <div className="p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] text-xs text-slate-700">
                  {lang === 'bn' ? 'ডেভেলপমেন্ট রিসেট কোড:' : 'Development Reset Code:'}{' '}
                  <span className="font-mono-tabular font-bold text-[#0F4C3A]">{previewResetCode}</span>
                </div>
              )}

              <form onSubmit={handleConfirmReset} className="space-y-3 pt-3 border-t border-[#E5E2DC]">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'রিসেট কোড' : 'Reset Code'}
                  </label>
                  <input
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)' : 'New Password (min 8 characters)'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-sm font-semibold cursor-pointer"
                >
                  {lang === 'bn' ? 'পাসওয়ার্ড পরিবর্তন করুন' : 'Confirm Password Reset'}
                </button>
              </form>
            </div>
          )}

          {tab === 'admin' && (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              {adminBootstrap?.needsClaim ? (
                <>
                  <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E5E2DC] space-y-1">
                    <div className="text-xs font-bold text-[#0F4C3A]">{t.auth.claimAdminTitle}</div>
                    <p className="text-xs text-slate-600">{t.auth.claimAdminDesc}</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.fullName}</label>
                    <input
                      required
                      value={claimName}
                      onChange={(e) => setClaimName(e.target.value)}
                      className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.auth.password} (min 8 chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={claimPassword}
                      onChange={(e) => setClaimPassword(e.target.value)}
                      className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-sm font-semibold cursor-pointer"
                  >
                    {t.auth.claimAdminBtn}
                  </button>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-600">
                    {lang === 'bn'
                      ? 'প্রশাসক কনসোলে প্রবেশের জন্য আপনার নির্ধারিত অ্যাডমিন পাসকোড দিন।'
                      : 'Enter your configured Administrator passcode or ADMIN_PASSCODE secret to manage platform governance.'}
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.adminPasscode}</label>
                    <input
                      type="password"
                      required
                      value={adminPasscode}
                      onChange={(e) => setAdminPasscode(e.target.value)}
                      className="w-full border border-[#E5E2DC] rounded-lg px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
                  >
                    {t.auth.adminAccess}
                  </button>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
