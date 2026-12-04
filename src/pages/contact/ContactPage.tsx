import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, MapPin, Phone, Send } from 'lucide-react';
import type { Language } from '../../types';

interface Props {
  lang: Language;
}

export function ContactPage({ lang }: Props) {
  const bn = lang === 'bn';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('general');
  const [message, setMessage] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || message.trim().length < 10) {
      setError(
        bn
          ? 'অনুগ্রহ করে আপনার নাম, সঠিক ইমেইল এবং কমপক্ষে ১০ অক্ষরের বার্তা লিখুন।'
          : 'Please enter your name, a valid email address, and a message of at least 10 characters.'
      );
      return;
    }
    setError(null);
    setSubmittedRef(`NS-INQ-${Math.floor(100000 + Math.random() * 900000)}`);
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-12 space-y-10">
      <div className="max-w-2xl space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#0F4C3A]">
          {bn ? 'যোগাযোগ ও সহায়তা' : 'Contact & Help Desk'}
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          {bn ? 'নীতিসেবা সহায়তা কেন্দ্রের সাথে যোগাযোগ করুন' : 'Reach the NitiSheba Governance Desk'}
        </h1>
        <p className="text-sm md:text-base text-slate-600">
          {bn
            ? 'মধ্যস্থতাকারী প্যানেল যাচাইকরণ, প্রাতিষ্ঠানিক সহায়তা বা পোর্টাল ব্যবহার সংক্রান্ত যেকোনো প্রশ্নের জন্য বার্তা পাঠান।'
            : 'Send inquiries regarding mediator panel verification, platform guidance, or tenancy documentation standards.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#0F4C3A] mt-1 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900">{bn ? 'কার্যালয় ঠিকানা' : 'Governance Office'}</div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Level 4, Civic Legal Wing, Segunbagicha, Dhaka 1000, Bangladesh
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#0F4C3A] mt-1 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900">{bn ? 'সহায়তা ইমেইল' : 'Support Email'}</div>
                <div className="text-xs text-slate-600 font-mono-tabular mt-0.5">support@nitisheba.bd</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#0F4C3A] mt-1 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900">{bn ? 'হেল্পলাইন' : 'Helpline Hours'}</div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Sunday – Thursday · 09:30 AM – 05:30 PM BST
                </div>
              </div>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#F3F1EC] border border-[#E5E2DC] text-xs text-slate-600 leading-relaxed">
            {bn
              ? 'দ্রষ্টব্য: চলমান বিরোধ মামলা বা প্রমাণপত্র সংক্রান্ত বার্তা অবশ্যই আপনার লগইনকৃত ওয়ার্কস্পেসের “বার্তা” বা “বিরোধ” বিভাগ থেকে পাঠান।'
              : 'Note: Case-specific evidence and active dispute correspondence must be submitted inside your authenticated Workspace under Disputes or Messages.'}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E5E2DC] rounded-xl p-6 md:p-8">
          {submittedRef ? (
            <div className="py-8 text-center space-y-3">
              <div className="flex justify-center text-[#0F4C3A]">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                {bn ? 'আপনার বার্তা গ্রহণ করা হয়েছে' : 'Inquiry Recorded'}
              </h2>
              <p className="text-xs text-slate-600">
                {bn ? 'রেফারেন্স নম্বর:' : 'Reference Code:'}{' '}
                <span className="font-mono-tabular font-semibold text-slate-900">{submittedRef}</span>
              </p>
              <button
                type="button"
                onClick={() => setSubmittedRef(null)}
                className="px-4 py-2 rounded-lg border border-[#E5E2DC] text-xs font-semibold text-slate-700 hover:bg-[#FAF9F6] cursor-pointer"
              >
                {bn ? 'আরেকটি বার্তা পাঠান' : 'Send Another Inquiry'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bn ? 'আপনার নাম' : 'Your Name'}
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full border border-[#E5E2DC] rounded-lg px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {bn ? 'ইমেইল ঠিকানা' : 'Email Address'}
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-[#E5E2DC] rounded-lg px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bn ? 'বিষয়' : 'Inquiry Topic'}
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full border border-[#E5E2DC] rounded-lg px-3.5 py-2 text-sm bg-white"
                >
                  <option value="general">{bn ? 'সাধারণ তথ্য' : 'General Platform Guidance'}</option>
                  <option value="mediator">{bn ? 'মধ্যস্থতাকারী প্যানেল নিবন্ধন' : 'Mediator Panel Verification'}</option>
                  <option value="legal">{bn ? 'আইনি সচেতনতা বিষয়বস্তু' : 'Legal Resource Feedback'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bn ? 'বার্তা' : 'Message'}
                </label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full border border-[#E5E2DC] rounded-lg px-3.5 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-sm font-semibold cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{bn ? 'বার্তা পাঠান' : 'Submit Inquiry'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
