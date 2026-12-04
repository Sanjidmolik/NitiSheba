import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Plus, Receipt } from 'lucide-react';
import { copy } from '../../i18n/translations';
import { apiRequest } from '../../lib/api';
import { downloadReceiptPdf, downloadRentHistoryReportPdf } from '../../lib/pdf';
import { EmptyState } from '../../components/common/MetricCard';
import type { Agreement, Language, OutstandingRent, Payment, User } from '../../types';

interface Props {
  user: User;
  lang: Language;
  agreements: Agreement[];
  payments: Payment[];
  outstanding: OutstandingRent[];
  onRefresh: () => void;
}

export function PaymentsView({ user, lang, agreements, payments, outstanding, onRefresh }: Props) {
  const t = copy[lang];
  const bn = lang === 'bn';
  const [showLog, setShowLog] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'recorded' | 'verified'>('all');
  const [page, setPage] = useState(1);
  const pageSize = 8;
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeAgreements = agreements.filter(
    (a) => a.status === 'active' || a.status === 'pending_tenant'
  );
  const [agreementId, setAgreementId] = useState(
    activeAgreements[0]?.id ? String(activeAgreements[0].id) : ''
  );
  const [billingMonth, setBillingMonth] = useState(new Date().toISOString().slice(0, 7));
  const [amountBdt, setAmountBdt] = useState(
    String(activeAgreements[0]?.monthly_rent_bdt || 25000)
  );
  const [utilityBdt, setUtilityBdt] = useState(
    String(activeAgreements[0]?.service_charge_bdt || 3000)
  );
  const [method, setMethod] = useState<'bkash' | 'nagad' | 'bank_transfer' | 'cash' | 'cheque'>('bkash');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [referenceNote, setReferenceNote] = useState('');

  const handleLogPayment = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiRequest('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          agreement_id: Number(agreementId || activeAgreements[0]?.id),
          billing_month: billingMonth,
          amount_bdt: Number(amountBdt),
          utility_amount_bdt: Number(utilityBdt),
          payment_method: method,
          payment_date: paymentDate,
          reference_note: referenceNote,
        }),
      });
      setShowLog(false);
      setReferenceNote('');
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record rent payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (paymentId: number) => {
    setError(null);
    try {
      await apiRequest(`/api/payments/${paymentId}/verify`, { method: 'POST' });
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify payment.');
    }
  };

  const filteredPayments = payments.filter((p) =>
    statusFilter === 'all' ? true : p.status === statusFilter
  );
  const totalPages = Math.max(1, Math.ceil(filteredPayments.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedPayments = filteredPayments.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{t.workspace.payments}</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {bn
              ? 'মাসিক ভাড়া ও ইউটিলিটি পরিশোধের হিসাব লিপিবদ্ধ করুন, যাচাই করুন এবং PDF রসিদ সংগ্রহ করুন।'
              : 'Log monthly rent & utility records, track due balances, verify receipts, and export reports.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {payments.length > 0 && (
            <button
              type="button"
              onClick={() => downloadRentHistoryReportPdf(filteredPayments, user.full_name)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E2DC] hover:border-[#0F4C3A] bg-white text-xs font-semibold text-slate-800 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{bn ? 'পূর্ণ হিসাব PDF' : 'Export History PDF'}</span>
            </button>
          )}
          {(user.role === 'tenant' || user.role === 'landlord') && activeAgreements.length > 0 && (
            <button
              type="button"
              onClick={() => setShowLog(!showLog)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{bn ? 'ভাড়া পরিশোধ নথিভুক্ত' : 'Log Payment Record'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Ledger-Only Disclaimer */}
      <div className="p-3.5 rounded-lg bg-[#F3F1EC] border border-[#E5E2DC] text-xs text-slate-700 leading-relaxed">
        {bn
          ? 'হিসাব-বহি বিজ্ঞপ্তি: নীতিসেবা কেবল পরিশোধিত ভাড়ার তথ্য সংরক্ষণ ও রসিদ প্রদান করে; এটি কোনো সরাসরি অনলাইন অর্থ স্থানান্তর বা পেমেন্ট গেটওয়ে পরিচালনা করে না।'
          : 'Ledger-Only Notice: NitiSheba records completed rent payments (bKash, Nagad, Bank, Cash, Cheque) and generates receipts. It does not process or transfer money online.'}
      </div>

      {/* Current Month Outstanding Alert */}
      {outstanding.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
            <AlertCircle className="w-4 h-4" />
            <span>
              {bn
                ? 'চলতি মাসের বকেয়া ভাড়া সতর্কতা'
                : 'Current Month Outstanding Rent Tracker'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {outstanding.map((o) => (
              <div
                key={o.agreement_id}
                className="bg-white border border-amber-200 rounded-lg p-3 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900">{o.property_title}</div>
                  <div className="text-slate-500 font-mono-tabular">
                    {o.agreement_code} · {o.billing_month} · Due day {o.rent_due_day}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono-tabular font-bold text-amber-800">
                    BDT {o.outstanding_bdt.toLocaleString()} due
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono-tabular">
                    Paid {o.paid_bdt.toLocaleString()} / {o.expected_rent_bdt.toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
      )}

      {showLog && (
        <form
          onSubmit={handleLogPayment}
          className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4"
        >
          <div className="text-sm font-bold text-slate-900">
            {bn ? 'ভাড়া ও ইউটিলিটি পরিশোধ নথিভুক্তকরণ' : 'Record Rent & Utility Payment'}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'চুক্তিপত্র' : 'Agreement'}
              </label>
              <select
                value={agreementId || String(activeAgreements[0]?.id || '')}
                onChange={(e) => {
                  setAgreementId(e.target.value);
                  const found = activeAgreements.find((a) => String(a.id) === e.target.value);
                  if (found) {
                    setAmountBdt(String(found.monthly_rent_bdt));
                    setUtilityBdt(String(found.service_charge_bdt));
                  }
                }}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm bg-white"
              >
                {activeAgreements.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.agreement_code} — {a.property_title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'বিলের মাস (YYYY-MM)' : 'Billing Month (YYYY-MM)'}
              </label>
              <input
                type="month"
                required
                value={billingMonth}
                onChange={(e) => setBillingMonth(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'পরিশোধের তারিখ' : 'Payment Date'}
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'মূল ভাড়া (BDT)' : 'Base Rent (BDT)'}
              </label>
              <input
                type="number"
                required
                value={amountBdt}
                onChange={(e) => setAmountBdt(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'সার্ভিস ও ইউটিলিটি (BDT)' : 'Utilities / Service (BDT)'}
              </label>
              <input
                type="number"
                required
                value={utilityBdt}
                onChange={(e) => setUtilityBdt(e.target.value)}
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {bn ? 'মাধ্যম' : 'Payment Channel'}
              </label>
              <select
                value={method}
                onChange={(e) =>
                  setMethod(e.target.value as 'bkash' | 'nagad' | 'bank_transfer' | 'cash' | 'cheque')
                }
                className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {bn ? 'লেনদেন রেফারেন্স / নোট (TrxID)' : 'Transaction Reference / TrxID'}
            </label>
            <input
              value={referenceNote}
              onChange={(e) => setReferenceNote(e.target.value)}
              placeholder="e.g. bKash TrxID BKA77102938"
              className="w-full border border-[#E5E2DC] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowLog(false)}
              className="px-4 py-2 rounded-lg border border-[#E5E2DC] text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white text-xs font-semibold cursor-pointer"
            >
              {bn ? 'রসিদ সংরক্ষণ' : 'Save Ledger Entry'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex items-center gap-2">
        {(['all', 'recorded', 'verified'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              setStatusFilter(st);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              statusFilter === st
                ? 'bg-[#0F4C3A] text-white'
                : 'bg-white border border-[#E5E2DC] text-slate-700'
            }`}
          >
            {st === 'all' ? (bn ? 'সকল' : 'All Entries') : t.statuses[st] || st}
          </button>
        ))}
      </div>

      {filteredPayments.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-8 h-8" />}
          message={bn ? 'কোনো ভাড়া পরিশোধের রেকর্ড নেই।' : 'No payment records match the current filter.'}
        />
      ) : (
        <div className="bg-white border border-[#E5E2DC] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-slate-600">
                  <th className="py-3 px-4 font-semibold">{bn ? 'রসিদ নম্বর' : 'Receipt'}</th>
                  <th className="py-3 px-4 font-semibold">{bn ? 'সম্পত্তি ও মাস' : 'Property & Month'}</th>
                  <th className="py-3 px-4 font-semibold">{bn ? 'মাধ্যম' : 'Channel'}</th>
                  <th className="py-3 px-4 font-semibold text-right">{bn ? 'মোট (BDT)' : 'Total (BDT)'}</th>
                  <th className="py-3 px-4 font-semibold">{bn ? 'অবস্থা' : 'Status'}</th>
                  <th className="py-3 px-4 font-semibold text-right">{bn ? 'কার্যক্রম' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2DC]">
                {paginatedPayments.map((pay) => {
                  const total = pay.amount_bdt + pay.utility_amount_bdt;
                  return (
                    <tr key={pay.id} className="hover:bg-[#FAF9F6]/60">
                      <td className="py-3.5 px-4 font-mono-tabular font-semibold text-slate-900">
                        {pay.receipt_number}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{pay.property_title}</div>
                        <div className="text-slate-500 font-mono-tabular">
                          {pay.billing_month} · {pay.agreement_code}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="uppercase font-medium text-slate-800">
                          {pay.payment_method.replace('_', ' ')}
                        </div>
                        <div className="text-slate-500 font-mono-tabular">{pay.payment_date}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular font-bold text-slate-900">
                        {total.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-semibold ${
                            pay.status === 'verified' ? 'text-[#0F4C3A]' : 'text-amber-700'
                          }`}
                        >
                          {t.statuses[pay.status] || pay.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => downloadReceiptPdf(pay)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E5E2DC] hover:border-[#0F4C3A] text-slate-800 font-semibold cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>PDF</span>
                          </button>
                          {pay.status !== 'verified' &&
                            (user.role === 'landlord' || user.role === 'admin') && (
                              <button
                                type="button"
                                onClick={() => void handleVerify(pay.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#0F4C3A] text-white font-semibold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{bn ? 'যাচাই' : 'Verify'}</span>
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-[#E5E2DC] bg-[#FAF9F6] flex items-center justify-between text-xs text-slate-600">
              <span className="font-mono-tabular">
                Page {safePage} of {totalPages} · {filteredPayments.length} records
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded border border-[#E5E2DC] bg-white disabled:opacity-40 font-semibold cursor-pointer"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1 rounded border border-[#E5E2DC] bg-white disabled:opacity-40 font-semibold cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
