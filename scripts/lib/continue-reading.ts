import { classifyReaderDocument } from "./reader-document-classification.js";
import type { ReadwiseDocument } from "./external-schemas.js";
import { fetchReadwiseDocuments } from "./readwise-documents.js";
import type { ReadwiseExecutor } from "./readwise-request.js";

export interface StartedArticle { id: string; title: string; url: string; source: string | null; percent: number; minutesLeft: number; }

/** Daaronder is een stuk alleen even geopend; daarboven is het op de voettekst na uitgelezen. */
const STARTED_FROM = 0.1;
const FINISHED_FROM = 0.95;
const MAXIMUM_ITEMS = 3;
/** Zo lang houdt het laatst geopende artikel zijn vaste plek bovenaan. */
const RECENT_DAYS = 14;
const DAY_MS = 86_400_000;
const CATEGORIES: readonly string[] = ["article", "email", "rss", "pdf"];

function openedAt({ last_opened_at: value }: ReadwiseDocument): number {
  const time = Date.parse(value ?? "");
  return Number.isFinite(time) ? time : 0;
}

function toStartedArticle(document: ReadwiseDocument): StartedArticle | null {
  const progress = document.reading_progress ?? 0;
  const url = document.url ?? "";
  if (progress < STARTED_FROM || progress >= FINISHED_FROM || !url.startsWith("https://read.readwise.io/read/")) { return null; }
  const { category, isBook, readingMinutes } = classifyReaderDocument(document);
  if (isBook || !CATEGORIES.includes(category) || readingMinutes === null || readingMinutes <= 0) { return null; }
  return {
    id: document.id, title: document.title ?? "(zonder titel)", url,
    source: document.author ?? document.site_name ?? null,
    percent: Math.round(progress * 100), minutesLeft: Math.max(1, Math.round(readingMinutes * (1 - progress))),
  };
}

/** Kiest het laatst geopende artikel, aangevuld met oudere die elkaar per dag afwisselen. */
export function pickStartedArticles(documents: readonly ReadwiseDocument[], date: Date, excludedIds: readonly string[] = []): StartedArticle[] {
  const started = documents
    .filter(({ id }) => !excludedIds.includes(id))
    .toSorted((a, b) => openedAt(b) - openedAt(a) || a.id.localeCompare(b.id))
    .flatMap((document) => {
      const article = toStartedArticle(document);
      return article ? [{ article, opened: openedAt(document) }] : [];
    });
  const newest = started[0];
  const fixed = newest && date.getTime() - newest.opened <= RECENT_DAYS * DAY_MS ? 1 : 0;
  const rest = started.slice(fixed);
  const free = Math.min(MAXIMUM_ITEMS - fixed, rest.length);
  const start = rest.length === 0 ? 0 : (Math.floor(date.getTime() / DAY_MS) * free) % rest.length;
  return [...started.slice(0, fixed), ...rest.slice(start), ...rest.slice(0, start)]
    .slice(0, fixed + free)
    .map(({ article }) => article);
}

/**
 * Haalt de leesvoortgang live op. Die is privé en mag niet in `data/` of in de publieke workflowlogs
 * komen; daarom gaat bij een storing ook de foutmelding niet mee, maar alleen `null`.
 */
export async function loadStartedArticles(
  runReadwise: ReadwiseExecutor<{ stdout: string }>, date: Date, excludedIds: readonly string[] = [],
): Promise<StartedArticle[] | null> {
  try {
    return pickStartedArticles(await fetchReadwiseDocuments(runReadwise, { profile: "progress", location: "later" }), date, excludedIds);
  } catch { return null; }
}
