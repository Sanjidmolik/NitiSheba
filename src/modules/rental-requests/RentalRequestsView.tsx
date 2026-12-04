import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, ClipboardList, MapPin, XCircle } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { Language, User } from '../../types';

type RentalRequest = {
  id: number; preferred_move_in_date: string | null; message: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled'; landlord_response: string; created_at: string;
  property_title: string; property_area: string; property_district: string; base_rent_bdt: number;
  security_deposit_bdt: number; image_url: string; tenant_name: string; tenant_email: string;
  tenant_phone: string; landlord_name: string; landlord_email: string; landlord_phone: string;
};
interface Props { user: User; lang: Language; onRefresh: () => void; onOpenAgreements: () => void; }

export function RentalRequestsView({ user, lang, onRefresh, onOpenAgreements }: Props) {
  const bn = lang === 'bn';
  const [items, setItems] = useState<RentalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [responses, setResponses] = useState<Record<number, string>>({});
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await apiRequest<{ requests: RentalRequest[] }>('/api/rental-requests'); setItems(result.requests); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load rental requests.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const respond = async (item: RentalRequest, decision: 'accepted' | 'rejected') => {
    setBusyId(item.id); setError('');
    try { await apiRequest(`/api/rental-requests/${item.id}/respond`, { method: 'PATCH', body: JSON.stringify({ decision, response: responses[item.id] || '' }) }); await load(); onRefresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to update request.'); }
    finally { setBusyId(null); }
  };
  const cancel = async (item: RentalRequest) => {
    setBusyId(item.id); setError('');
    try { await apiRequest(`/api/rental-requests/${item.id}/cancel`, { method: 'PATCH' }); await load(); onRefresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to cancel request.'); }
    finally { setBusyId(null); }
  };
  const statusLabel: Record<RentalRequest['status'], string> = bn
    ? { pending: 'অপেক্ষমাণ', accepted: 'গৃহীত', rejected: 'প্রত্যাখ্যাত', cancelled: 'বাতিল' }
    : { pending: 'Pending', accepted: 'Accepted', rejected: 'Declined', cancelled: 'Cancelled' };
  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold text-slate-900">{bn ? 'ভাড়ার আবেদন' : 'Rental Requests'}</h2><p className="mt-1 text-xs text-slate-500">{user.role === 'landlord' ? (bn ? 'আপনার সম্পত্তির জন্য আসা আবেদন পর্যালোচনা করুন।' : 'Review applications submitted for your properties.') : (bn ? 'আপনার পাঠানো আবেদন এবং অবস্থা দেখুন।' : 'Track the rental applications you have submitted.')}</p></div><button onClick={() => void load()} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50">{bn ? 'রিফ্রেশ' : 'Refresh'}</button></div>
    {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {loading ? <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">{bn ? 'লোড হচ্ছে...' : 'Loading requests...'}</div> : items.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center"><ClipboardList className="mx-auto mb-3 h-9 w-9 text-slate-300"/><h3 className="font-semibold text-slate-800">{bn ? 'এখনো কোনো ভাড়ার আবেদন নেই' : 'No rental requests yet'}</h3><p className="mt-1 text-xs text-slate-500">{user.role === 'landlord' ? (bn ? 'ভাড়াটিয়ারা আবেদন করলে এখানে দেখাবে।' : 'Applications from interested tenants will appear here.') : (bn ? 'সম্পত্তির বিস্তারিত থেকে Request to Rent নির্বাচন করুন।' : 'Open a property and select Request to Rent to apply.')}</p></div> : <div className="space-y-4">{items.map((item) => <article key={item.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="grid gap-4 p-4 sm:grid-cols-[150px_1fr]"><div className="h-32 overflow-hidden rounded-lg bg-slate-100"><img src={item.image_url} alt={item.property_title} className="h-full w-full object-cover"/></div><div className="min-w-0"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-bold text-slate-900">{item.property_title}</h3><p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><MapPin className="h-3.5 w-3.5"/>{[item.property_area,item.property_district].filter(Boolean).join(', ')}</p></div><span className={`rounded-full px-3 py-1 text-[11px] font-bold ${item.status === 'accepted' ? 'bg-emerald-50 text-emerald-700' : item.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{statusLabel[item.status]}</span></div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600"><span>৳{Number(item.base_rent_bdt).toLocaleString()} / {bn ? 'মাস' : 'month'}</span><span>{bn ? 'জামানত' : 'Deposit'}: ৳{Number(item.security_deposit_bdt).toLocaleString()}</span>{item.preferred_move_in_date && <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5"/>{item.preferred_move_in_date}</span>}</div>
      <p className="mt-3 text-xs text-slate-600">{user.role === 'landlord' ? <><strong>{item.tenant_name}</strong> · {item.tenant_email} · {item.tenant_phone}</> : <><strong>{item.landlord_name}</strong> · {item.landlord_email} · {item.landlord_phone}</>}</p>{item.message && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">{item.message}</p>}{item.landlord_response && <p className="mt-2 text-xs text-slate-600"><strong>{bn ? 'মালিকের উত্তর:' : 'Landlord response:'}</strong> {item.landlord_response}</p>}<p className="mt-2 text-[11px] text-slate-400">{bn ? 'আবেদনের তারিখ' : 'Submitted'}: {new Date(item.created_at).toLocaleString(bn ? 'bn-BD' : 'en-GB')}</p></div></div>
      {user.role === 'landlord' && item.status === 'pending' && <div className="border-t border-slate-100 bg-slate-50 p-4"><label className="mb-1 block text-xs font-semibold text-slate-700">{bn ? 'উত্তর (ঐচ্ছিক)' : 'Response (optional)'}</label><textarea value={responses[item.id] || ''} onChange={(e) => setResponses((old) => ({...old,[item.id]:e.target.value}))} rows={2} maxLength={1000} className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs"/><div className="mt-3 flex justify-end gap-2"><button disabled={busyId === item.id} onClick={() => void respond(item,'rejected')} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"><XCircle className="h-4 w-4"/>{bn ? 'প্রত্যাখ্যান' : 'Decline'}</button><button disabled={busyId === item.id} onClick={() => void respond(item,'accepted')} className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C3A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0B3B2D] disabled:opacity-50"><CheckCircle2 className="h-4 w-4"/>{bn ? 'গ্রহণ করুন' : 'Accept request'}</button></div></div>}
      {user.role === 'tenant' && item.status === 'pending' && <div className="flex justify-end border-t border-slate-100 p-3"><button disabled={busyId === item.id} onClick={() => void cancel(item)} className="text-xs font-semibold text-red-700 hover:underline disabled:opacity-50">{bn ? 'আবেদন বাতিল করুন' : 'Cancel request'}</button></div>}
      {user.role === 'tenant' && item.status === 'accepted' && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-100 bg-emerald-50/60 p-3"><span className="text-xs font-medium text-emerald-800">{bn ? 'আপনার আবেদন গৃহীত হয়েছে। এখন চুক্তি প্রস্তুত করা যেতে পারে।' : 'Your request is approved. The landlord can now prepare the rental agreement.'}</span><button onClick={onOpenAgreements} className="rounded-lg bg-[#0F4C3A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0B3B2D]">{bn ? 'চুক্তি দেখুন' : 'Go to Agreements'}</button></div>}
      {user.role === 'landlord' && item.status === 'accepted' && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-100 bg-emerald-50/60 p-3"><span className="text-xs font-medium text-emerald-800">{bn ? 'আবেদন গ্রহণ করা হয়েছে। এখন ভাড়াটিয়ার ইমেইল ব্যবহার করে চুক্তি তৈরি করুন।' : 'Request approved. You can now create an agreement using the tenant email above.'}</span><button onClick={onOpenAgreements} className="rounded-lg bg-[#0F4C3A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0B3B2D]">{bn ? 'চুক্তি তৈরি করুন' : 'Create Agreement'}</button></div>}
    </article>)}</div>}
  </div>;
}
