import { normalizeText } from "./article-search.js";

export type RelatableArticle = {
  id: string;
  title: string;
  summary: string | null;
  category: string | null;
  tags: readonly string[];
};
export type RelatedArticle<Item> = { item: Item; sharedTags: string[] };

const MAX_RELATED = 3;
// Tags zijn breed (één tag dekt soms 85 stukken), dus één gedeelde tag zegt te weinig.
const MIN_SHARED_TAGS = 2;
// Woorden overlappen veel minder dan tags; zonder extra gewicht beslissen ze vrijwel nooit.
const TEXT_WEIGHT = 2;

/** Vergelijkt termen op overlap, waarbij een zeldzame term zwaarder telt dan een algemene. */
function createSimilarity(termSets: readonly ReadonlySet<string>[]) {
  const counts = new Map<string, number>();
  for (const terms of termSets) {
    for (const term of terms) { counts.set(term, (counts.get(term) ?? 0) + 1); }
  }
  const weight = (term: string) => Math.log(termSets.length / (counts.get(term) ?? 1)) ** 2;
  const lengths = new Map(termSets.map((terms) => [terms, Math.sqrt([...terms].reduce((sum, term) => sum + weight(term), 0))]));
  return (left: ReadonlySet<string>, right: ReadonlySet<string>): number => {
    const shared = [...left].reduce((sum, term) => sum + (right.has(term) ? weight(term) : 0), 0);
    return shared === 0 ? 0 : shared / ((lengths.get(left) ?? 1) * (lengths.get(right) ?? 1));
  };
}

/** Zoekt per artikel hooguit drie stukken over hetzelfde onderwerp. Boeken doen niet mee. */
export function createRelatedArticles<Item extends RelatableArticle>(items: readonly Item[]): (id: string) => RelatedArticle<Item>[] {
  const entries = items.filter((item) => item.category !== "epub").map((item) => ({
    item,
    title: normalizeText(item.title).trim(),
    tags: new Set(item.tags),
    words: new Set(normalizeText(`${item.title} ${item.summary ?? ""}`).match(/\p{L}{3,}/gu) ?? []),
  }));
  const byId = new Map(entries.map((entry) => [entry.item.id, entry]));
  const tagSimilarity = createSimilarity(entries.map(({ tags }) => tags));
  const wordSimilarity = createSimilarity(entries.map(({ words }) => words));

  return (id) => {
    const source = byId.get(id);
    if (!source) { return []; }
    const candidates = entries.flatMap((entry) => {
      const sharedTags = [...source.tags].filter((tag) => entry.tags.has(tag));
      if (sharedTags.length < MIN_SHARED_TAGS) { return []; }
      const similarity = tagSimilarity(source.tags, entry.tags) + TEXT_WEIGHT * wordSimilarity(source.words, entry.words);
      return [{ ...entry, sharedTags, similarity }];
    }).sort((left, right) => right.similarity - left.similarity);

    // Hetzelfde stuk kan dubbel zijn opgeslagen, bijvoorbeeld als mail en als artikel.
    const seenTitles = new Set([source.title]);
    const related: RelatedArticle<Item>[] = [];
    for (const { item, title, sharedTags } of candidates) {
      if (seenTitles.has(title)) { continue; }
      seenTitles.add(title);
      related.push({ item, sharedTags });
      if (related.length === MAX_RELATED) { break; }
    }
    return related;
  };
}
