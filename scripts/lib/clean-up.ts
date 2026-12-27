import { FINISHED_FROM, STARTED_FROM, toReadableArticle } from "./continue-reading.js";
import type { ReadableArticle } from "./continue-reading.js";
import { amsterdamDateKey } from "./core-interest-email.js";
import type { ReadwiseDocument } from "./external-schemas.js";
import { stableHash } from "./reading-menu-email.js";

export type CleanUpReason = "uitgelezen" | "langst" | "prioriteit";
export interface CleanUpArticle extends ReadableArticle { savedAt: number; reason: CleanUpReason; }

const SATURDAY = 6;
const MINIMUM_AGE_DAYS = 90;
const MAXIMUM_ITEMS = 5;
/** Oude stukken scoren vaak hoog en zouden op leesprioriteit alleen nooit aan bod komen. */
const OLDEST_ITEMS = 2;
/** Ieder stuk is één op de zoveel weken aan de beurt, zodat de mail zonder verzendgeschiedenis afwisselt. */
const ROTATION_WEEKS = 4;
const DAY_MS = 86_400_000;

/** Kiest op zaterdag stukken om te lezen of te archiveren; op andere dagen is de lijst leeg. */
export function pickCleanUpArticles(
  documents: readonly ReadwiseDocument[],
  scores: Readonly<Record<string, { score: number }>>,
  date: Date,
  excludedIds: readonly string[] = [],
): CleanUpArticle[] {
  const calendarDay = new Date(`${amsterdamDateKey(date)}T00:00:00Z`);
  if (calendarDay.getUTCDay() !== SATURDAY) { return []; }
  const week = Math.floor(calendarDay.getTime() / DAY_MS / 7);

  const candidates = documents.flatMap((document) => {
    const savedAt = Date.parse(document.saved_at ?? "");
    if (excludedIds.includes(document.id) || !Number.isFinite(savedAt) || stableHash(document.id) % ROTATION_WEEKS !== week % ROTATION_WEEKS) { return []; }
    const article = toReadableArticle(document);
    return article ? [{ ...article, savedAt }] : [];
  }).toSorted((a, b) => a.savedAt - b.savedAt || a.id.localeCompare(b.id));

  const finished = candidates.filter(({ progress }) => progress >= FINISHED_FROM).slice(0, MAXIMUM_ITEMS);
  const unread = candidates.filter(({ progress, savedAt }) => progress < STARTED_FROM && calendarDay.getTime() - savedAt >= MINIMUM_AGE_DAYS * DAY_MS);
  const oldest = unread.slice(0, Math.min(OLDEST_ITEMS, MAXIMUM_ITEMS - finished.length));
  const lowest = unread.slice(oldest.length)
    .flatMap((article) => {
      const score = scores[article.id]?.score;
      return score === undefined ? [] : [{ article, score }];
    })
    .toSorted((a, b) => a.score - b.score)
    .slice(0, MAXIMUM_ITEMS - finished.length - oldest.length)
    .map(({ article }) => article);
  const withReason = (articles: typeof candidates, reason: CleanUpReason): CleanUpArticle[] => articles.map((article) => ({ ...article, reason }));
  return [...withReason(finished, "uitgelezen"), ...withReason(oldest, "langst"), ...withReason(lowest, "prioriteit")];
}
