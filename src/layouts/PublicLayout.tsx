import type { ReactNode } from 'react';
import { Scale } from 'lucide-react';
import { copy } from '../i18n/translations';
import { PillNav } from '../components/common/PillNav';
import { ThemeToggle } from '../components/common/ThemeToggle';
import type { Language } from '../types';

export type PublicPageId = 'home' | 'about' | 'legal-awareness' | 'contact';

interface Props {
  lang: Language;
  activePage: PublicPageId;
  isAuthenticated: boolean;
  onNavigate: (page: PublicPageId) => void;
  onOpenPortal: () => void;
  children: ReactNode;
}

export function PublicLayout({
  lang,
  activePage,
  isAuthenticated,
  onNavigate,
  onOpenPortal,
  children,
}: Props) {
  const t = copy[lang];

  const navItems: Array<{ id: PublicPageId; label: string }> = [
    { id: 'home', label: t.nav.home },
    { id: 'about', label: t.nav.about },
    { id: 'legal-awareness', label: t.nav.rights },
    { id: 'contact', label: t.nav.contact },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-slate-900">
      {/* Strict 3-Zone Top Bar: Wordmark | 4 Single-Line Links | 1 Primary CTA */}
      <header className="sticky top-0 z-30 h-16 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E5E2DC]">
        <div className="max-w-[1200px] mx-auto h-full px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="no-glass flex items-center gap-2.5 text-left cursor-pointer shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-[#0F4C3A] text-white flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </span>
            <span className="font-bold text-lg tracking-tight text-slate-900">{t.brand}</span>
          </button>

          <div className="hidden md:block">
            <PillNav
              ariaLabel="Primary Navigation"
              items={navItems.map((item) => ({ id: item.id, content: <span>{item.label}</span> }))}
              activeId={activePage}
              onSelect={(id) => onNavigate(id as PublicPageId)}
            />
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <ThemeToggle lang={lang} />
          <button
            type="button"
            onClick={onOpenPortal}
            className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0B3B2D] text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
          >
            {isAuthenticated ? (lang === 'bn' ? 'ড্যাশবোর্ডে যান' : 'Go to Workspace') : t.nav.openPortal}
          </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Strip */}
      <div className="md:hidden border-b border-[#E5E2DC] bg-white px-3 py-2 overflow-x-auto">
        <PillNav
          ariaLabel="Mobile Navigation"
          className="min-w-max mx-auto w-fit"
          items={navItems.map((item) => ({ id: item.id, content: <span>{item.label}</span> }))}
          activeId={activePage}
          onSelect={(id) => onNavigate(id as PublicPageId)}
        />
      </div>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#E5E2DC] bg-white py-10">
        <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 md:grid-cols-12 gap-8 text-xs text-slate-600">
          <div className="md:col-span-6 space-y-2">
            <div className="font-bold text-sm text-slate-900">{t.brand}</div>
            <p className="leading-relaxed">{t.tagline}</p>
            <p className="text-[11px] text-slate-500">
              {lang === 'bn'
                ? 'সতর্কতা: এই পোর্টালের চুক্তির নমুনা ও আইনি নির্দেশিকা কেবল নথি সংরক্ষণ ও শিক্ষামূলক সচেতনতার জন্য। এটি আনুষ্ঠানিক আইনি পরামর্শ বা অনলাইন অর্থ লেনদেন সেবা নয়।'
                : 'Disclaimer: Agreement templates and legal resources are provided strictly for recordkeeping and educational awareness. NitiSheba does not provide formal legal representation or process live money transfers.'}
            </p>
          </div>
          <div className="md:col-span-3 space-y-1.5">
            <div className="font-semibold text-slate-900 mb-2">
              {lang === 'bn' ? 'পোর্টাল পৃষ্ঠাসমূহ' : 'Portal Pages'}
            </div>
            {navItems.map((item) => (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className="no-glass hover:text-[#0F4C3A] cursor-pointer"
                >
                  {item.label}
                </button>
              </div>
            ))}
          </div>
          <div className="md:col-span-3 space-y-1.5">
            <div className="font-semibold text-slate-900 mb-2">
              {lang === 'bn' ? 'আইনি সূত্রসমূহ' : 'Referenced Statutes'}
            </div>
            <div>Premises Rent Control Act, 1991</div>
            <div>Transfer of Property Act, 1882</div>
            <div>Registration Act, 1908</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
