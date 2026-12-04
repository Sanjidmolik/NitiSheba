import { useEffect, useState, type FormEvent } from 'react';
import { Camera, CheckCircle2, MailCheck, UserCheck, ShieldCheck } from 'lucide-react';
import { copy } from '../../i18n/translations';
import { apiRequest, fetchProtectedAvatarUrl } from '../../lib/api';
import type { Language, User, UserProfile } from '../../types';

interface Props {
  user: User;
  lang: Language;
  onUserUpdated: (user: User) => void;
}

export function ProfileSettingsView({ user, lang, onUserUpdated }: Props) {
  const t = copy[lang];
  const bn = lang === 'bn';

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone);
  const [nid, setNid] = useState(user.nid_number || '');
  const [preferredLang, setPreferredLang] = useState<Language>(user.preferred_language);
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Dhaka');
  const [occupation, setOccupation] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [verifyCode, setVerifyCode] = useState('');
  const [phoneCode, setPhoneCode] = useState('');
  const [phonePreviewCode, setPhonePreviewCode] = useState<string | null>(null);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [verificationApps, setVerificationApps] = useState<Array<{id:number;verification_type:string;status:string;rejection_reason:string;created_at:string}>>([]);
  const [identityDocument, setIdentityDocument] = useState<File | null>(null);
  const [landlordDocument, setLandlordDocument] = useState<File | null>(null);
  const [mediatorDocument, setMediatorDocument] = useState<File | null>(null);
  const [verificationNotes, setVerificationNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = async () => {
    try {
      const res = await apiRequest<{ user: User; profile: UserProfile }>('/api/profile');
      setProfile(res.profile);
      setFullName(res.user.full_name);
      setPhone(res.user.phone);
      setNid(res.user.nid_number || '');
      setPreferredLang(res.user.preferred_language);
      if (res.profile) {
        setAddress(res.profile.address || '');
        setCity(res.profile.city || 'Dhaka');
        setOccupation(res.profile.occupation || '');
        setEmergencyContact(res.profile.emergency_contact || '');
        setBio(res.profile.bio || '');
        if (res.profile.avatar_filename) {
          const url = await fetchProtectedAvatarUrl(res.profile.avatar_filename);
          setAvatarUrl(url);
        }
      }
    } catch {
      // ignore initial read error
    }
  };

  const loadVerification = async () => {
    try {
      const res = await apiRequest<{ phoneVerified: boolean; applications: Array<{id:number;verification_type:string;status:string;rejection_reason:string;created_at:string}> }>('/api/verification/me');
      setPhoneVerified(res.phoneVerified);
      setVerificationApps(res.applications || []);
    } catch { /* keep profile usable if verification endpoint is unavailable */ }
  };

  useEffect(() => {
    void loadProfile();
    void loadVerification();
  }, [user.id]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiRequest<{ user: User; profile: UserProfile }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: fullName,
          phone,
          nid_number: nid,
          preferred_language: preferredLang,
          address,
          city,
          occupation,
          emergency_contact: emergencyContact,
          bio,
        }),
      });
      setProfile(res.profile);
      onUserUpdated(res.user);
      void loadVerification();
      setMessage(bn ? 'প্রোফাইল সফলভাবে হালনাগাদ হয়েছে।' : 'Profile details saved successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setMessage(null);
    const fd = new FormData();
    fd.append('avatar', file);
    try {
      const res = await apiRequest<{ user: User; avatar_filename: string }>('/api/profile/avatar', {
        method: 'POST',
        body: fd,
      });
      onUserUpdated(res.user);
      const url = await fetchProtectedAvatarUrl(res.avatar_filename);
      setAvatarUrl(url);
      setMessage(bn ? 'প্রোফাইল ছবি আপলোড হয়েছে।' : 'Profile avatar updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Avatar upload failed.');
    }
  };

  const handleRequestEmailCode = async () => {
    setError(null);
    try {
      const res = await apiRequest<{ message: string }>(
        '/api/auth/verify-email/request',
        { method: 'POST' }
      );
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request verification code.');
    }
  };

  const handleConfirmEmail = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiRequest<{ user: User }>('/api/auth/verify-email/confirm', {
        method: 'POST',
        body: JSON.stringify({ code: verifyCode }),
      });
      onUserUpdated(res.user);
      setVerifyCode('');
      setMessage(bn ? 'ইমেইল যাচাইকরণ সম্পন্ন হয়েছে।' : 'Email address verified.');
      void loadProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  const requestPhoneCode = async () => {
    setError(null);
    try {
      const res = await apiRequest<{message:string;previewCode?:string}>('/api/verification/phone/request', { method: 'POST' });
      setPhonePreviewCode(res.previewCode || null);
      if (res.previewCode) setPhoneCode(res.previewCode);
      setMessage(res.message);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not send phone code.'); }
  };

  const confirmPhoneCode = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/api/verification/phone/confirm', { method: 'POST', body: JSON.stringify({code:phoneCode}) });
      setPhoneVerified(true); setPhoneCode(''); setPhonePreviewCode(null);
      setMessage(bn ? 'ফোন নম্বর যাচাই হয়েছে।' : 'Phone number verified.');
      void loadVerification();
    } catch (err) { setError(err instanceof Error ? err.message : 'Phone verification failed.'); }
  };

  const submitVerification = async (type: 'identity'|'landlord'|'mediator') => {
    const file = type === 'identity' ? identityDocument : type === 'landlord' ? landlordDocument : mediatorDocument;
    if (!file) { setError('Please select a supporting document first.'); return; }
    const fd = new FormData();
    fd.append('document', file); fd.append('nid_number', nid); fd.append('notes', verificationNotes);
    setError(null); setMessage(null);
    try {
      await apiRequest(`/api/verification/applications/${type}`, { method:'POST', body:fd });
      setMessage('Verification application submitted for admin review.');
      setIdentityDocument(null); setLandlordDocument(null); setMediatorDocument(null);
      setVerificationNotes(''); void loadVerification();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not submit verification.'); }
  };

  const latestApp = (type: string) => verificationApps.find((a) => a.verification_type === type);
  const isEmailVerified = Boolean(profile?.email_verified ?? user.email_verified);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t.workspace.profileSettings}</h2>
        <p className="text-xs text-slate-600 mt-1">
          {user.email} · {t.auth[user.role]}
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
      )}
      {message && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {message}
        </div>
      )}

      {/* Avatar & Email Verification Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 flex items-center gap-4">
          <div className="w-16 h-16 rounded-xl border border-[#E5E2DC] bg-[#F3F1EC] overflow-hidden flex items-center justify-center shrink-0">
            {avatarUrl ? (
              <img src={avatarUrl} alt={user.full_name} className="w-full h-full object-cover" />
            ) : (
              <UserCheck className="w-6 h-6 text-slate-400" />
            )}
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-900">
              {bn ? 'প্রোফাইল ছবি' : 'Profile Photo'}
            </div>
            <p className="text-[11px] text-slate-500">PNG, JPG, WEBP (max 2 MB)</p>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E2DC] hover:border-[#0F4C3A] text-xs font-semibold text-slate-800 cursor-pointer">
              <Camera className="w-3.5 h-3.5" />
              <span>{bn ? 'ছবি পরিবর্তন' : 'Upload Photo'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleAvatarUpload(e.target.files?.[0] || null)}
              />
            </label>
          </div>
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">
              {bn ? 'ইমেইল যাচাইকরণ অবস্থা' : 'Email Verification Status'}
            </span>
            {isEmailVerified ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C3A]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {bn ? 'যাচাইকৃত' : 'Verified'}
              </span>
            ) : (
              <span className="text-xs font-semibold text-amber-700">
                {bn ? 'যাচাই বাকি' : 'Unverified'}
              </span>
            )}
          </div>

          {!isEmailVerified && (
            <form onSubmit={handleConfirmEmail} className="space-y-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleRequestEmailCode}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E2DC] text-xs font-semibold text-slate-700 hover:border-[#0F4C3A] cursor-pointer"
                >
                  <MailCheck className="w-3.5 h-3.5" />
                  <span>{bn ? 'কোড পাঠান' : 'Send Code'}</span>
                </button>
                <input
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="6-digit code"
                  className="flex-1 border border-[#E5E2DC] rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
                >
                  {bn ? 'যাচাই' : 'Verify'}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">{bn ? 'আপনার ইমেইল ইনবক্সে পাঠানো ৬ সংখ্যার কোডটি লিখুন।' : 'Enter the 6-digit code sent to your email inbox.'}</p>
            </form>
          )}
        </div>
      </div>

      {/* Identity, phone and role verification */}
      <section className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-5">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#0F4C3A]"/> {bn ? 'পরিচয় ও অ্যাকাউন্ট যাচাইকরণ' : 'Identity & Account Verification'}</h3>
          <p className="text-xs text-slate-500 mt-1">{bn ? 'নথি প্রশাসক পর্যালোচনা করবেন। এটি সরকারি NID ডাটাবেস যাচাই নয়।' : 'Documents are reviewed by NitiSheba administrators. This is not an automated government NID database check.'}</p>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-lg border border-[#E5E2DC] p-4 space-y-2">
            <div className="flex items-center justify-between"><span className="text-xs font-bold">Phone OTP</span><span className={`text-xs font-semibold ${phoneVerified?'text-emerald-700':'text-amber-700'}`}>{phoneVerified?'Verified':'Not verified'}</span></div>
            {!phoneVerified && <form onSubmit={confirmPhoneCode} className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void requestPhoneCode()} className="px-3 py-2 rounded-lg border text-xs font-semibold">Send SMS code</button>
              <input value={phoneCode} onChange={e=>setPhoneCode(e.target.value)} maxLength={6} placeholder="6-digit code" className="min-w-0 flex-1 border rounded-lg px-2 text-xs"/>
              <button className="px-3 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold">Verify</button>
            </form>}
            {phonePreviewCode && <p className="text-[11px] text-slate-500">Development code: <b>{phonePreviewCode}</b></p>}
            {!phoneVerified && <p className="text-[11px] text-slate-500">Save a Bangladesh mobile number in your profile first. Live SMS requires Twilio configuration.</p>}
          </div>
          <div className="rounded-lg border border-[#E5E2DC] p-4 space-y-2">
            <div className="flex items-center justify-between"><span className="text-xs font-bold">NID identity review</span><span className="text-xs font-semibold capitalize">{latestApp('identity')?.status || 'Not submitted'}</span></div>
            {latestApp('identity')?.status !== 'approved' && <>
              <input value={nid} onChange={e=>setNid(e.target.value)} placeholder="NID number (10–17 digits)" className="w-full border rounded-lg px-3 py-2 text-xs"/>
              <input type="file" accept=".pdf,image/png,image/jpeg,image/webp" onChange={e=>setIdentityDocument(e.target.files?.[0]||null)} className="w-full text-xs"/>
              <button type="button" onClick={()=>void submitVerification('identity')} className="px-3 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold">Submit NID for review</button>
            </>}
            {latestApp('identity')?.rejection_reason && <p className="text-xs text-red-700">Reason: {latestApp('identity')?.rejection_reason}</p>}
          </div>
        </div>
        {user.role === 'landlord' && <div className="rounded-lg border border-[#E5E2DC] p-4 space-y-2">
          <div className="flex items-center justify-between"><span className="text-xs font-bold">Landlord / Property authorization</span><span className="text-xs font-semibold capitalize">{latestApp('landlord')?.status || 'Not submitted'}</span></div>
          {latestApp('landlord')?.status !== 'approved' && <>
            <p className="text-xs text-slate-500">Upload a deed, holding-tax record, utility bill, or written authorization/management document.</p>
            <input type="file" accept=".pdf,image/png,image/jpeg,image/webp" onChange={e=>setLandlordDocument(e.target.files?.[0]||null)} className="w-full text-xs"/>
            <button type="button" onClick={()=>void submitVerification('landlord')} className="px-3 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold">Submit landlord documents</button>
          </>}
          {latestApp('landlord')?.rejection_reason && <p className="text-xs text-red-700">Reason: {latestApp('landlord')?.rejection_reason}</p>}
        </div>}
        {user.role === 'mediator' && <div className="rounded-lg border border-[#E5E2DC] p-4 space-y-2">
          <div className="flex items-center justify-between"><span className="text-xs font-bold">Mediator professional credentials</span><span className="text-xs font-semibold capitalize">{latestApp('mediator')?.status || user.mediator_status || 'Not submitted'}</span></div>
          {latestApp('mediator')?.status !== 'approved' && <>
            <p className="text-xs text-slate-500">Upload your professional license, bar membership, appointment letter, or relevant credentials.</p>
            <input type="file" accept=".pdf,image/png,image/jpeg,image/webp" onChange={e=>setMediatorDocument(e.target.files?.[0]||null)} className="w-full text-xs"/>
            <button type="button" onClick={()=>void submitVerification('mediator')} className="px-3 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold">Submit mediator credentials</button>
          </>}
          {latestApp('mediator')?.rejection_reason && <p className="text-xs text-red-700">Reason: {latestApp('mediator')?.rejection_reason}</p>}
        </div>}
        <p className="text-[11px] text-slate-500">Accepted formats: PDF, JPG, PNG, WEBP · Maximum 5 MB. Documents are private and accessible only to authorized administrators.</p>
      </section>

      {/* Main Profile Form */}
      <form onSubmit={handleSave} className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.nid}</label>
            <input
              value={nid}
              onChange={(e) => setNid(e.target.value)}
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bn ? 'পছন্দের ভাষা' : 'Preferred Language'}
            </label>
            <select
              value={preferredLang}
              onChange={(e) => setPreferredLang(e.target.value as Language)}
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="en">English (EN)</option>
              <option value="bn">বাংলা (BN)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bn ? 'শহর / জেলা' : 'City / District'}
            </label>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bn ? 'পেশা' : 'Occupation'}
            </label>
            <input
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bn ? 'বর্তমান ঠিকানা' : 'Current Mailing Address'}
            </label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bn ? 'জরুরি যোগাযোগ নম্বর' : 'Emergency Contact'}
            </label>
            <input
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {bn ? 'সংক্ষিপ্ত পরিচিতি' : 'Profile Bio / Notes'}
          </label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
        >
          {saving ? '...' : t.workspace.saveProfile}
        </button>
      </form>
    </div>
  );
}
