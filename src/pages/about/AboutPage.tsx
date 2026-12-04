import { ArrowRight, Lock, Scale, ShieldCheck, Users } from 'lucide-react';
import type { Language } from '../../types';

interface Props {
  lang: Language;
  onOpenPortal: () => void;
}

export function AboutPage({ lang, onOpenPortal }: Props) {
  const bn = lang === 'bn';

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-12 space-y-12">
      <div className="max-w-3xl space-y-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#0F4C3A]">
          {bn ? 'নীতিসেবা সম্পর্কে' : 'About NitiSheba'}
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900">
          {bn
            ? 'বাংলাদেশের ভাড়া খাতে নৈতিকতা, স্বচ্ছতা ও ন্যায়বিচারের ডিজিটাল অবকাঠামো'
            : 'Ethical, transparent tenancy governance and dispute resolution built for Bangladesh'}
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          {bn
            ? 'বাংলাদেশের শহরাঞ্চলে অধিকাংশ আবাসিক ও বাণিজ্যিক ভাড়া সম্পর্ক মৌখিক প্রতিশ্রুতি বা অসম্পূর্ণ চুক্তির ওপর নির্ভরশীল। নীতিসেবা ভাড়াটিয়া, বাড়িওয়ালা, যাচাইকৃত মধ্যস্থতাকারী এবং প্রশাসকদের জন্য একটি কেন্দ্রীভূত ও নথিভিত্তিক ব্যবস্থা প্রদান করে।'
            : 'Across Dhaka, Chattogram, and major Bangladeshi cities, everyday rental arrangements often break down over unrecorded rent receipts, sudden deposit deductions, or unclear notice periods. NitiSheba provides one verifiable workspace where tenants, landlords, and neutral mediators maintain clear records.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-2.5">
          <Scale className="w-5 h-5 text-[#0F4C3A]" />
          <h3 className="text-base font-bold text-slate-900">{bn ? 'নিরপেক্ষ মধ্যস্থতা' : 'Strict Neutrality'}</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {bn
              ? 'বিরোধ নিষ্পত্তির জন্য প্রশাসক কর্তৃক যাচাইকৃত নিরপেক্ষ মধ্যস্থতাকারী নিয়োগ করা হয়; কোনো পক্ষ এককভাবে নিয়ন্ত্রণ করে না।'
              : 'Administrators assign verified mediators to disputes. Neither tenant nor landlord controls mediator selection.'}
          </p>
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-2.5">
          <Lock className="w-5 h-5 text-[#0F4C3A]" />
          <h3 className="text-base font-bold text-slate-900">{bn ? 'গোপন প্রমাণ সংরক্ষণ' : 'Private Evidence Vault'}</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {bn
              ? 'ভাড়া চুক্তি, ব্যাংক স্লিপ ও মামলার প্রমাণপত্র কেবল সংশ্লিষ্ট মামলার অনুমোদিত পক্ষই দেখতে পারেন।'
              : 'Uploaded rental receipts, inspection photos, and legal notices are served only to authorized case participants.'}
          </p>
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-2.5">
          <ShieldCheck className="w-5 h-5 text-[#0F4C3A]" />
          <h3 className="text-base font-bold text-slate-900">{bn ? 'অপরিবর্তনযোগ্য হিসাব' : 'Audit & Accountability'}</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {bn
              ? 'চুক্তি সম্মতি, রসিদ যাচাই এবং নিষ্পত্তি সনদসমূহ তারিখ ও সময়সহ অডিট লগে সংরক্ষিত থাকে।'
              : 'Dual lease confirmations, payment verifications, and settlement certificates create an auditable history.'}
          </p>
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-2.5">
          <Users className="w-5 h-5 text-[#0F4C3A]" />
          <h3 className="text-base font-bold text-slate-900">{bn ? 'দ্বিভাষিক প্রবেশযোগ্যতা' : 'Bilingual Equity'}</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {bn
              ? 'বাংলা ও ইংরেজি উভয় ভাষায় আইনি নির্দেশিকা ও ড্যাশবোর্ড থাকায় সকল নাগরিক সহজে ব্যবহার করতে পারেন।'
              : 'Full Bangla and English parity ensures tenants, property owners, and legal advocates share the same clarity.'}
          </p>
        </div>
      </div>

      <div className="bg-white border border-[#E5E2DC] rounded-xl p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="text-xl font-bold text-slate-900">
            {bn ? 'আজই আপনার ভাড়া নথি ও অধিকার সুরক্ষিত করুন' : 'Start documenting tenancies with clarity'}
          </h2>
          <p className="text-sm text-slate-600">
            {bn
              ? 'নমুনা ভাড়াটিয়া, বাড়িওয়ালা বা মধ্যস্থতাকারী অ্যাকাউন্ট দিয়ে পোর্টালটি পরীক্ষা করুন অথবা নতুন অ্যাকাউন্ট খুলুন।'
              : 'Explore the full portal using sample Tenant, Landlord, or Mediator profiles, or register your own account.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPortal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-sm font-semibold cursor-pointer shrink-0"
        >
          <span>{bn ? 'পোর্টালে প্রবেশ করুন' : 'Open Portal Workspace'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
