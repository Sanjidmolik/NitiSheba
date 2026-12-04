import { useEffect, useState } from 'react';
import { CheckCircle2, FileText, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { apiRequest, downloadProtectedVerificationDocument } from '../../lib/api';

interface VerificationApplication {
  id: number;
  user_id: number;
  verification_type: 'identity' | 'landlord' | 'mediator';
  status: 'pending' | 'approved' | 'rejected';
  nid_number: string;
  document_original_name: string;
  submitted_notes: string;
  rejection_reason: string;
  created_at: string;
  full_name: string;
  email: string;
  phone: string;
  role: string;
}

export function VerificationQueue() {
  const [items, setItems] = useState<VerificationApplication[]>([]);
  const [reason, setReason] = useState<Record<number,string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number|null>(null);

  const load = async () => {
    try {
      const result = await apiRequest<{applications:VerificationApplication[]}>('/api/admin/verifications');
      setItems(result.applications || []);
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load verification queue.'); }
  };
  useEffect(() => { void load(); }, []);

  const review = async (id:number, status:'approved'|'rejected') => {
    setBusy(id); setError('');
    try {
      await apiRequest(`/api/admin/verifications/${id}/review`, {
        method:'PATCH',
        body:JSON.stringify({status,rejection_reason:reason[id]||''}),
      });
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Review failed.'); }
    finally { setBusy(null); }
  };

  return <section className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="w-4 h-4 text-[#0F4C3A]"/> Identity & Document Verification</div>
      <button onClick={()=>void load()} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold"><RefreshCw className="w-3 h-3"/> Refresh</button>
    </div>
    {error && <p className="text-xs text-red-700 bg-red-50 p-3 rounded-lg">{error}</p>}
    {items.length===0 && <p className="text-xs text-slate-500">No verification applications submitted yet.</p>}
    <div className="space-y-3">
      {items.map(item=><div key={item.id} className="border border-[#E5E2DC] rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-slate-900">{item.full_name} <span className="text-xs font-normal text-slate-500">· {item.role}</span></div>
            <div className="text-xs text-slate-600">{item.email} · {item.phone}</div>
            <div className="text-xs text-slate-500 mt-1 capitalize">{item.verification_type} verification · {new Date(item.created_at).toLocaleString()}</div>
            {item.nid_number && <div className="text-xs mt-1">NID: <span className="font-mono">{item.nid_number}</span></div>}
          </div>
          <span className={`text-xs font-semibold capitalize px-2 py-1 rounded-full ${item.status==='approved'?'bg-emerald-50 text-emerald-700':item.status==='rejected'?'bg-red-50 text-red-700':'bg-amber-50 text-amber-700'}`}>{item.status}</span>
        </div>
        <button onClick={()=>void downloadProtectedVerificationDocument(item.id,item.document_original_name||`verification-${item.id}`)} className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F4C3A] underline"><FileText className="w-4 h-4"/> Download private document: {item.document_original_name}</button>
        {item.submitted_notes && <p className="text-xs text-slate-600">{item.submitted_notes}</p>}
        {item.status==='pending' && <div className="flex flex-wrap gap-2">
          <input value={reason[item.id]||''} onChange={e=>setReason(v=>({...v,[item.id]:e.target.value}))} placeholder="Rejection reason (required to reject)" className="flex-1 min-w-[220px] border rounded-lg px-3 py-2 text-xs"/>
          <button disabled={busy===item.id} onClick={()=>void review(item.id,'approved')} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold disabled:opacity-50"><CheckCircle2 className="w-3 h-3"/> Approve</button>
          <button disabled={busy===item.id || (reason[item.id]||'').trim().length<3} onClick={()=>void review(item.id,'rejected')} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold disabled:opacity-50"><XCircle className="w-3 h-3"/> Reject</button>
        </div>}
        {item.status==='rejected' && <p className="text-xs text-red-700">Rejection reason: {item.rejection_reason}</p>}
      </div>)}
    </div>
  </section>;
}
