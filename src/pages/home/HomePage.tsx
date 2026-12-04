import { ArrowRight, CheckCircle2, FileText, Globe, Receipt, Scale, ShieldCheck } from 'lucide-react';
import { copy } from '../../i18n/translations';
import { PolarityWord, InverseTiltFrame } from '../../components/common/Paradox';
import { ScrubReveal, TimeReversalSteps } from '../../components/common/TimeReversal';
import { useScrollScrub } from '../../lib/scrollScrub';
import { RightsKnowledgeBase } from '../../modules/legal-resources/RightsKnowledgeBase';
import type { Language, LegalArticle } from '../../types';
import type { PublicPageId } from '../../layouts/PublicLayout';

interface Props {
  lang: Language;
  articles: LegalArticle[];
  onToggleLanguage: (lang: Language) => void;
  onOpenPortal: () => void;
  onNavigate: (page: PublicPageId) => void;
}

export function HomePage({ lang, articles, onToggleLanguage, onOpenPortal, onNavigate }: Props) {
  const t = copy[lang];
  const heroRef = useScrollScrub<HTMLElement>('hero');

  // Hover Paradox: each problem rolls into its resolution on hover / focus / tap
  const paradoxPairs =
    lang === 'bn'
      ? [
          { from: 'মৌখিক প্রতিশ্রুতি', to: 'লিখিত নথি' },
          { from: 'বিরোধ', to: 'নিষ্পত্তি' },
          { from: 'অনুমান', to: 'যাচাইকৃত রসিদ' },
        ]
      : [
          { from: 'Verbal promise', to: 'Written record' },
          { from: 'Dispute', to: 'Settlement' },
          { from: 'Guesswork', to: 'Numbered receipt' },
        ];

  return (
    <div>
      {/* Editorial Hero */}
      <section ref={heroRef} className="max-w-[1200px] mx-auto px-6 pt-10 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-[#E5E2DC]">
          <p className="text-xs font-medium text-slate-600">
            {t.hero.kicker} · Dhaka · Chattogram · Sylhet · Nationwide
          </p>
          <div className="flex items-center gap-2 text-xs">
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <button
              type="button"
              onClick={() => onToggleLanguage('en')}
              className={`px-2 py-1 rounded transition-all duration-200 cursor-pointer ${
                lang === 'en'
                  ? 'bg-slate-900 text-white font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onToggleLanguage('bn')}
              className={`px-2 py-1 rounded transition-all duration-200 cursor-pointer ${
                lang === 'bn'
                  ? 'bg-slate-900 text-white font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              বাংলা
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="hero-scrub-text lg:col-span-7 space-y-6">
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.15] text-slate-900">
              {t.hero.title}
            </h1>
            <p className="text-base md:text-lg text-slate-600 leading-relaxed max-w-2xl">
              {t.hero.subtitle}
            </p>
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                <span className="h-px w-7 bg-current opacity-40" />
                {lang === 'bn' ? 'সমস্যা থেকে প্রমাণে' : 'From problem to proof'}
                <span className="normal-case tracking-normal font-medium opacity-70">
                  · {lang === 'bn' ? 'হোভার বা ট্যাপ করুন' : 'hover or tap'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {paradoxPairs.map((pair) => (
                  <PolarityWord key={pair.from} from={pair.from} to={pair.to} />
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenPortal}
                className="group inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 cursor-pointer"
              >
                <span>{t.hero.primaryCta}</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('legal-awareness')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white border border-[#E5E2DC] hover:border-[#0F4C3A]/50 hover:bg-[#FAF9F6] text-slate-800 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm active:translate-y-0 cursor-pointer"
              >
                <span>{t.hero.secondaryCta}</span>
              </button>
            </div>
          </div>

          <div className="hero-scrub-media lg:col-span-5">
            <InverseTiltFrame>
              <div className="rounded-xl overflow-hidden border border-[#E5E2DC] bg-white">
                <div className="overflow-hidden">
                  <img
                    src="/src/assets/images/hero_dhaka_civic_1796184841884.jpg"
                    alt="Dhaka residential apartment and tenancy governance overview"
                    referrerPolicy="no-referrer"
                    className="w-full h-64 sm:h-72 object-cover"
                  />
                </div>
                <div className="p-4 border-t border-[#E5E2DC] flex items-center justify-between text-xs text-slate-600">
                  <span className="font-medium text-slate-800">
                    {lang === 'bn' ? 'আবাসিক ও বাণিজ্যিক খাত' : 'Residential & Commercial Leasing'}
                  </span>
                  <span className="font-mono-tabular">BDT Ledger · PDF</span>
                </div>
              </div>
            </InverseTiltFrame>
          </div>
        </div>

        {/* 4-column Civic Summary Strip */}
        <div className="hero-scrub-strip paradox-group mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E5E2DC] rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E5E2DC] overflow-hidden">
          {t.hero.metrics.map((m, i) => (
            <div
              key={i}
              className="paradox-invert p-5 space-y-1"
            >
              <div className="pi-title font-mono-tabular text-lg font-bold text-[#0F4C3A]">{m.value}</div>
              <div className="pi-title text-sm font-semibold text-slate-900">{m.label}</div>
              <div className="pi-body text-xs text-slate-500">{m.context}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Services & How It Works */}
      <section className="py-16 bg-white border-t border-[#E5E2DC]">
        <div className="max-w-[1200px] mx-auto px-6 space-y-10">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#0F4C3A] mb-2">
              {lang === 'bn' ? 'কার্যপ্রণালী ও সেবাসমূহ' : 'Services & Workflow'}
            </div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
              {t.workflowSection.title}
            </h2>
            <p className="mt-2 text-sm md:text-base text-slate-600">{t.workflowSection.subtitle}</p>
          </div>

          <TimeReversalSteps steps={t.workflowSection.steps} lang={lang} />

          {/* Core Services Summary Cards */}
          <ScrubReveal className="paradox-group grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
            <div className="paradox-invert p-6 rounded-xl border border-[#E5E2DC] bg-white space-y-2">
              <FileText className="w-5 h-5 text-[#0F4C3A]" />
              <h3 className="pi-title text-sm font-bold text-slate-900">
                {lang === 'bn' ? 'চুক্তি ও নবায়ন ব্যবস্থাপনা' : 'Agreement & Renewal Registry'}
              </h3>
              <p className="pi-body text-xs text-slate-600 leading-relaxed">
                {lang === 'bn'
                  ? 'উভয় পক্ষের সম্মতিতে চুক্তি সক্রিয়করণ, নবায়ন ইতিহাস ও রেকর্ড সংরক্ষণ PDF।'
                  : 'Dual-confirmed lease issuance, parent-linked renewals, and recordkeeping PDF exports.'}
              </p>
            </div>
            <div className="paradox-invert p-6 rounded-xl border border-[#E5E2DC] bg-white space-y-2">
              <Receipt className="w-5 h-5 text-[#0F4C3A]" />
              <h3 className="pi-title text-sm font-bold text-slate-900">
                {lang === 'bn' ? 'ভাড়ার হিসাব ও রসিদ' : 'Rent Ledger & PDF Receipts'}
              </h3>
              <p className="pi-body text-xs text-slate-600 leading-relaxed">
                {lang === 'bn'
                  ? 'অনলাইন পেমেন্ট ছাড়াই নিরাপদ ভাড়া হিসাব, বকেয়া সতর্কতা ও ক্রমিক নম্বরযুক্ত রসিদ।'
                  : 'Transparent payment recordkeeping with outstanding rent tracking and downloadable receipts.'}
              </p>
            </div>
            <div className="paradox-invert p-6 rounded-xl border border-[#E5E2DC] bg-white space-y-2">
              <ShieldCheck className="w-5 h-5 text-[#0F4C3A]" />
              <h3 className="pi-title text-sm font-bold text-slate-900">
                {lang === 'bn' ? 'সুরক্ষিত প্রমাণ ও মধ্যস্থতা' : 'Private Evidence & Mediation'}
              </h3>
              <p className="pi-body text-xs text-slate-600 leading-relaxed">
                {lang === 'bn'
                  ? '৯টি শ্রেণিতে অভিযোগ দাখিল, গোপন প্রমাণ সংরক্ষণ ও যাচাইকৃত মধ্যস্থতাকারী।'
                  : '9-category dispute resolution, private evidence vault, and neutral online mediation sessions.'}
              </p>
            </div>
          </ScrubReveal>

          {/* Residential & Commercial Context */}
          <ScrubReveal className="paradox-group grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            <div className="paradox-invert rounded-xl border border-[#E5E2DC] overflow-hidden bg-white flex flex-col sm:flex-row">
              <img
                src="/src/assets/images/property_residential_dhaka_1796184841289.jpg"
                alt="Residential Apartment Lease Management"
                referrerPolicy="no-referrer"
                className="w-full sm:w-44 h-44 sm:h-auto object-cover"
              />
              <div className="p-5 space-y-2">
                <div className="pi-title text-xs font-semibold uppercase tracking-wider text-[#0F4C3A]">
                  {lang === 'bn' ? 'আবাসিক ফ্ল্যাট ও বাসা' : 'Residential Tenancies'}
                </div>
                <h3 className="pi-title text-base font-bold text-slate-900">
                  {lang === 'bn' ? 'পরিবার ও কর্মজীবী ভাড়াটিয়াদের সুরক্ষা' : 'Structured Family & Flat Leases'}
                </h3>
                <p className="pi-body text-xs text-slate-600 leading-relaxed">
                  {lang === 'bn'
                    ? 'অগ্রিম জামানত, সার্ভিস চার্জ, ইউটিলিটি মিটার ও ২ মাসের নোটিশ শর্ত স্পষ্টভাবে লিপিবদ্ধ করুন।'
                    : 'Document security deposits, monthly service charges, utility responsibilities, and notice windows clearly.'}
                </p>
              </div>
            </div>

            <div className="paradox-invert rounded-xl border border-[#E5E2DC] overflow-hidden bg-white flex flex-col sm:flex-row">
              <img
                src="/src/assets/images/property_commercial_dhaka_1796184841358.jpg"
                alt="Commercial Shop and Office Tenancy"
                referrerPolicy="no-referrer"
                className="w-full sm:w-44 h-44 sm:h-auto object-cover"
              />
              <div className="p-5 space-y-2">
                <div className="pi-title text-xs font-semibold uppercase tracking-wider text-[#0F4C3A]">
                  {lang === 'bn' ? 'বাণিজ্যিক দোকান ও অফিস' : 'Commercial Leases'}
                </div>
                <h3 className="pi-title text-base font-bold text-slate-900">
                  {lang === 'bn' ? 'ব্যবসায়িক স্থান ও নিবন্ধন সচেতনতা' : 'Shop, Showroom & Office Compliance'}
                </h3>
                <p className="pi-body text-xs text-slate-600 leading-relaxed">
                  {lang === 'bn'
                    ? '১ বছরের বেশি মেয়াদি বাণিজ্যিক লিজের নিবন্ধন নির্দেশিকা, বার্ষিক বৃদ্ধি সীমা ও কর-ভ্যাট তথ্য।'
                    : 'Track multi-year lease awareness under the Registration Act, 1908, annual increment caps, and trade obligations.'}
                </p>
              </div>
            </div>
          </ScrubReveal>
        </div>
      </section>

      {/* Preview of Legal Knowledge Base */}
      <RightsKnowledgeBase articles={articles.slice(0, 6)} lang={lang} />

      {/* Mediation Highlight */}
      <section className="py-16 bg-white border-t border-[#E5E2DC]">
        <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <ScrubReveal variant="develop" className="rounded-xl overflow-hidden border border-[#E5E2DC]">
              <img
                src="/src/assets/images/mediation_chamber_editorial_1796184841707.jpg"
                alt="Online Mediation Review and Case Dossier"
                referrerPolicy="no-referrer"
                className="w-full h-72 object-cover"
              />
            </ScrubReveal>
          </div>
          <ScrubReveal className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F4C3A]">
              <Scale className="w-4 h-4" />
              <span>{lang === 'bn' ? 'নিরপেক্ষ অনলাইন মধ্যস্থতা' : 'Verified Online Mediation'}</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
              {t.mediationSection.title}
            </h2>
            <p className="text-sm md:text-base text-slate-600 leading-relaxed">
              {t.mediationSection.subtitle}
            </p>
            <ul className="space-y-2.5">
              {t.mediationSection.points.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-[#0F4C3A] shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={onOpenPortal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>{t.mediationSection.cta}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </ScrubReveal>
        </div>
      </section>
    </div>
  );
}
