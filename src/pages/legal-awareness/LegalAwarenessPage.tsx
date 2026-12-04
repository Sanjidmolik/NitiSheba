import { RightsKnowledgeBase } from '../../modules/legal-resources/RightsKnowledgeBase';
import type { Language, LegalArticle } from '../../types';

interface Props {
  lang: Language;
  articles: LegalArticle[];
}

export function LegalAwarenessPage({ lang, articles }: Props) {
  return (
    <div className="min-h-[70vh]">
      <RightsKnowledgeBase articles={articles} lang={lang} />
    </div>
  );
}
