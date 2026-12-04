import { useMemo, useState } from 'react';
import { BookOpen, CheckSquare, FileText, HelpCircle, Scale, Search } from 'lucide-react';
import { copy } from '../../i18n/translations';
import type { Language, LegalArticle } from '../../types';

interface Props {
  articles: LegalArticle[];
  lang: Language;
  compact?: boolean;
}

const CATEGORIES = [
  'all',
  'security_deposit',
  'rent_increase',
  'eviction',
  'repairs',
  'utilities',
  'commercial',
  'notice_template',
];

export function RightsKnowledgeBase({ articles, lang, compact = false }: Props) {
  const t = copy[lang];
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [articleType, setArticleType] = useState<'all' | 'guide' | 'faq' | 'template'>('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      if (category !== 'all' && a.category !== category) return false;
      if (articleType !== 'all' && a.article_type !== articleType) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        a.title_en.toLowerCase().includes(q) ||
        a.title_bn.toLowerCase().includes(q) ||
        a.summary_en.toLowerCase().includes(q) ||
        a.summary_bn.toLowerCase().includes(q) ||
        a.content_en.toLowerCase().includes(q) ||
        a.legal_reference.toLowerCase().includes(q)
      );
    });
  }, [articles, category, articleType, query]);

  const activeArticle =
    filtered.find((a) => a.id === selectedId) || (filtered.length > 0 ? filtered[0] : null);

  const typeLabel = (tp: LegalArticle['article_type']) => {
    if (lang === 'bn') {
      return tp === 'faq' ? 'প্রশ্নোত্তর' : tp === 'template' ? 'নমুনা নোটিশ' : 'আইনি নির্দেশিকা';
    }
    return tp === 'faq' ? 'FAQ' : tp === 'template' ? 'Notice Template' : 'Legal Guide';
  };

  return (
    <section className={compact ? 'space-y-6' : 'py-16 border-t border-[#E5E2DC] bg-[#FAF9F6]'}>
      <div className={compact ? '' : 'max-w-[1200px] mx-auto px-6 space-y-8'}>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F4C3A] mb-2">
              <Scale className="w-4 h-4" />
              <span>{lang === 'bn' ? 'বাংলাদেশ ভাড়া আইন সহায়িকা' : 'Bangladesh Tenancy Legal Desk'}</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900">
              {t.rightsSection.title}
            </h2>
            <p className="mt-2 text-sm md:text-base text-slate-600">{t.rightsSection.subtitle}</p>
          </div>
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.rightsSection.searchPlaceholder}
              aria-label={t.rightsSection.searchPlaceholder}
              className="w-full bg-white border border-[#E5E2DC] rounded-lg pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#0F4C3A]"
            />
          </div>
        </div>

        {/* Type Filter + Category Filter */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'guide', 'faq', 'template'] as const).map((tp) => {
              const active = articleType === tp;
              const label =
                tp === 'all'
                  ? lang === 'bn'
                    ? 'সকল ধরন'
                    : 'All Formats'
                  : typeLabel(tp);
              return (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setArticleType(tp)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F4C3A] text-white'
                      : 'bg-white border border-[#E5E2DC] text-slate-700 hover:border-slate-400'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              const label = cat === 'all' ? t.rightsSection.allCategories : t.categories[cat] || cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-[#F3F1EC] text-slate-700 hover:bg-[#E5E2DC]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Educational Disclaimer Banner */}
        <div className="p-3.5 rounded-lg bg-[#F3F1EC] border border-[#E5E2DC] text-xs text-slate-700 leading-relaxed">
          {t.rightsSection.disclaimer}
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 bg-white border border-[#E5E2DC] rounded-xl text-center text-sm text-slate-600">
            {t.rightsSection.empty}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-3">
              {filtered.map((item) => {
                const isSelected = activeArticle?.id === item.id;
                const title = lang === 'bn' ? item.title_bn : item.title_en;
                const summary = lang === 'bn' ? item.summary_bn : item.summary_en;
                const Icon =
                  item.article_type === 'faq'
                    ? HelpCircle
                    : item.article_type === 'template'
                    ? FileText
                    : BookOpen;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white border-[#0F4C3A] ring-1 ring-[#0F4C3A]'
                        : 'bg-white border-[#E5E2DC] hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500">
                      <span className="inline-flex items-center gap-1.5 text-[#0F4C3A] font-semibold">
                        <Icon className="w-3.5 h-3.5" />
                        {typeLabel(item.article_type)} · {t.categories[item.category] || item.category}
                      </span>
                      <span className="font-mono-tabular">{item.effective_date}</span>
                    </div>
                    <h3 className="font-semibold text-sm md:text-base text-slate-900 mt-1.5">{title}</h3>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{summary}</p>
                  </button>
                );
              })}
            </div>

            {activeArticle && (
              <article className="lg:col-span-7 bg-white border border-[#E5E2DC] rounded-xl p-6 md:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E5E2DC]">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#0F4C3A]">
                    {typeLabel(activeArticle.article_type)} · {t.categories[activeArticle.category] || activeArticle.category}
                  </span>
                  <span className="text-xs font-mono-tabular text-slate-500">
                    {activeArticle.legal_reference}
                  </span>
                </div>

                <div>
                  <h3 className="text-xl md:text-2xl font-bold text-slate-900">
                    {lang === 'bn' ? activeArticle.title_bn : activeArticle.title_en}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {lang === 'bn' ? activeArticle.summary_bn : activeArticle.summary_en}
                  </p>
                </div>

                <div className="text-sm md:text-[15px] text-slate-800 leading-relaxed whitespace-pre-line">
                  {lang === 'bn' ? activeArticle.content_bn : activeArticle.content_en}
                </div>

                {(lang === 'bn' ? activeArticle.checklist_bn : activeArticle.checklist_en) && (
                  <div className="pt-5 border-t border-[#E5E2DC] space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-900">
                      <CheckSquare className="w-4 h-4 text-[#0F4C3A]" />
                      <span>{t.rightsSection.checklistTitle}</span>
                    </div>
                    <ul className="space-y-2">
                      {(lang === 'bn' ? activeArticle.checklist_bn : activeArticle.checklist_en)
                        .split('|')
                        .map((item) => item.trim())
                        .filter(Boolean)
                        .map((item, idx) => (
                          <li key={idx} className="text-sm text-slate-700 flex items-start gap-2.5">
                            <span className="font-mono-tabular text-xs font-semibold text-[#0F4C3A] mt-0.5">
                              0{idx + 1}.
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}

                <div className="pt-4 border-t border-[#E5E2DC] flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {lang === 'bn' ? 'তথ্যসূত্র:' : 'Source:'} {activeArticle.source_name}
                  </span>
                  <span className="font-mono-tabular">
                    {lang === 'bn' ? 'কার্যকর:' : 'Effective:'} {activeArticle.effective_date}
                  </span>
                </div>
              </article>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
