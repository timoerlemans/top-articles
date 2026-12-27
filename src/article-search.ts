export type SearchableArticle = {
  id: string;
  title: string;
  author: string | null;
  siteName: string | null;
  summary: string | null;
  whyRead: string | null;
  tags: readonly string[];
};

/** 0: alle woorden staan in titel, auteur, site of tags. 1: minstens één woord staat alleen in de tekst. */
export type SearchRank = 0 | 1;

export function normalizeText(text: string): string {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function joinNormalized(parts: readonly (string | null)[]): string {
  return normalizeText(parts.filter(Boolean).join("\n"));
}

/** Bouwt de doorzoekbare tekst eenmalig op, zodat een toetsaanslag alleen nog hoeft te vergelijken. */
export function createArticleSearch(items: readonly SearchableArticle[]): (id: string, query: string) => SearchRank | null {
  const index = new Map(items.map((item) => {
    const heading = joinNormalized([item.title, item.author, item.siteName, ...item.tags]);
    return [item.id, { heading, full: `${heading}\n${joinNormalized([item.summary, item.whyRead])}` }];
  }));
  return (id, query) => {
    const words = normalizeText(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) { return 0; }
    const text = index.get(id);
    if (!text || !words.every((word) => text.full.includes(word))) { return null; }
    return words.every((word) => text.heading.includes(word)) ? 0 : 1;
  };
}
