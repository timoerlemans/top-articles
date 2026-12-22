import { classifyReaderDocument } from "./reader-document-classification.js";
import type { DirectDomain } from "./priority-document.js";
import type { ReadwiseDocument } from "./external-schemas.js";
import { publicReadingNotes } from "./reader-notes.js";

export interface CatalogItem {
  position: number | null;
  id: string;
  title: string;
  author: string | null;
  siteName: string | null;
  category: string | null;
  language: string | null;
  readingTime: string | null;
  readingMinutes: number | null;
  wordCount: number | null;
  publishedDate: string | null;
  savedDate: string | null;
  imageUrl: string | null;
  sourceUrl: string | null;
  readwiseUrl: string | null;
  summary: string | null;
  whyRead: string | null;
  bestMoment: string | null;
  tags: string[];
  coreInterests: DirectDomain[];
  alsoIn: string[];
}

/** Doorgestuurde e-mails en eigen uploads hebben geen publieke bron-URL. */
function hasPrivateSource(doc: ReadwiseDocument): boolean {
  return /^(?:mailto|private):/i.test(doc.source_url?.trim() ?? "");
}

/** Convert one Reader document to the public catalog shape without exposing raw workflow data. */
export function toCatalogItem(doc: ReadwiseDocument, position: number | null): CatalogItem {
  const classification = classifyReaderDocument(doc);
  // De site is publiek: van privébronnen verschijnt geen inhoud, alleen basismetadata.
  const isPrivate = hasPrivateSource(doc);
  const { whyRead, bestMoment } = publicReadingNotes(isPrivate ? null : doc.notes);

  return {
    position,
    id: doc.id,
    title: doc.title ?? "(zonder titel)",
    author: doc.author ?? null,
    siteName: doc.site_name ?? null,
    category: doc.category ?? null,
    language: classification.language,
    readingTime: doc.reading_time ?? null,
    readingMinutes: classification.readingMinutes,
    wordCount: doc.word_count ?? null,
    publishedDate: doc.published_date ?? null,
    savedDate: doc.saved_at ?? null,
    imageUrl: doc.image_url ?? null,
    sourceUrl: isPrivate ? null : doc.source_url ?? null,
    readwiseUrl: doc.url ?? null,
    summary: isPrivate ? null : doc.summary ?? null,
    whyRead,
    bestMoment,
    tags: [...classification.interestTags],
    coreInterests: [...classification.tagDomains],
    alsoIn: [],
  };
}
