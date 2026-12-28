import { createHash } from "node:crypto";
import { isReadingTraits, isLegacyReadingTraits, safeTraits, record } from "../../src/reading-profiles.js";
import type { MenuTraits, ReadingMenuData } from "../../src/reading-profiles.js";
import type { PriorityDocument } from "./priority-document.js";
import { judgmentSourceFingerprint } from "./priority-judgments.js";

export const PROFILE_RUBRIC = "reading-profile-v2";
const LEGACY_RUBRIC = "reading-profile-v1";
export interface ReadingProfile {
  status: "accepted" | "draft" | "rejected";
  confidence: "high" | "medium" | "low";
  rubricVersion: string;
  sourceFingerprint: string;
  evidenceFingerprint: string;
  preferencesFingerprint: string;
  judgedBy: string;
  judgedAt: string;
  evidenceRefs: string[];
  reason: string;
  traits?: MenuTraits;
  /** Podcasts horen niet in het leesmenu of de toplijsten, ook niet met een volledig transcript. */
  format?: "podcast";
}
export interface ReadingProfilesConfig { version: 1; activeRubric?: "reading-profile-v2"; items: Record<string, ReadingProfile>; }
export interface ReadingProfileEvidenceRecord {
  id: string;
  sourceFingerprint: string;
  evidenceFingerprint: string;
  preferencesFingerprint: string;
  contentError?: string | null;
  sourceStatus?: "complete" | "partial" | "missing" | "error";
}
export interface ReadingProfileCoverage {
  total: number;
  reused: number;
  toReview: number;
  incomplete: number;
  accepted: number;
  draft: number;
  rejected: number;
  missing: number;
  stale: number;
  newlyReviewed: number;
}
export function fingerprint(text: string): string { return createHash("sha256").update(text).digest("hex"); }
export function profileSourceFingerprint(doc: PriorityDocument): string { return judgmentSourceFingerprint(doc); }
export function validateReadingProfiles(value: unknown): value is ReadingProfilesConfig {
  if (!record(value) || value.version !== 1 || !record(value.items) || (value.activeRubric !== undefined && value.activeRubric !== PROFILE_RUBRIC)) { return false; }
  return Object.entries(value.items).every(([id, item]) => id.length > 0 && record(item)
    && ["accepted", "draft", "rejected"].includes(String(item.status))
    && ["high", "medium", "low"].includes(String(item.confidence))
    && [PROFILE_RUBRIC, LEGACY_RUBRIC].includes(String(item.rubricVersion))
    && [item.sourceFingerprint, item.evidenceFingerprint, item.preferencesFingerprint].every((hash) => typeof hash === "string" && /^[a-f0-9]{64}$/.test(hash))
    && typeof item.judgedBy === "string" && item.judgedBy.trim().length > 0
    && typeof item.judgedAt === "string" && Number.isFinite(Date.parse(item.judgedAt))
    && typeof item.reason === "string" && item.reason.trim().length > 0
    && Array.isArray(item.evidenceRefs) && item.evidenceRefs.every((ref) => typeof ref === "string" && ref.length > 0)
    && (item.traits === undefined || (item.rubricVersion === LEGACY_RUBRIC ? isLegacyReadingTraits(item.traits) : isReadingTraits(item.traits)))
    && (item.format === undefined || (item.format === "podcast" && item.status === "rejected"))
    && (item.status !== "accepted" || (item.traits !== undefined && item.confidence !== "low" && item.evidenceRefs.length > 0)));
}
export function profileIsCurrent(profile: ReadingProfile, doc: PriorityDocument, preferences: string): boolean {
  return profile.rubricVersion === PROFILE_RUBRIC && profile.sourceFingerprint === profileSourceFingerprint(doc)
    && profile.preferencesFingerprint === fingerprint(preferences);
}
/** Reader bewaart podcastpagina's vaak als artikel of e-mail; de beoordeling legt dan vast dat het een podcast is. */
export function podcastIds(documents: readonly PriorityDocument[], config: ReadingProfilesConfig): Set<string> {
  return new Set(documents.flatMap(({ id, category }) =>
    id && (category === "podcast" || config.items[id]?.format === "podcast") ? [id] : []));
}
export function publicReadingMenu(documents: readonly PriorityDocument[], config: ReadingProfilesConfig, preferences: string): ReadingMenuData {
  // Keep the published legacy contract usable until every current document is reviewed.
  const version = config.activeRubric === PROFILE_RUBRIC || documents.every((doc) => {
    const profile = doc.id ? config.items[doc.id] : undefined;
    return !!profile && profileIsCurrent(profile, doc, preferences);
  }) ? 2 : 1;
  const profiles: Record<string, MenuTraits> = {};
  for (const doc of documents) {
    const profile = doc.id ? config.items[doc.id] : undefined;
    const current = profile && (profileIsCurrent(profile, doc, preferences)
      || (version === 1 && profile.rubricVersion === LEGACY_RUBRIC && profile.sourceFingerprint === profileSourceFingerprint(doc) && profile.preferencesFingerprint === fingerprint(preferences)));
    if (doc.id && current && profile?.status === "accepted" && profile.confidence !== "low" && profile.traits) {
      profiles[doc.id] = safeTraits(profile.traits, version);
    }
  }
  return { version, scope: "later", complete: true, profiles };
}

export function profileNeedsSource(profile: ReadingProfile | undefined, doc: PriorityDocument, preferences: string): boolean {
  return !profile || profile.status === "draft" || !profileIsCurrent(profile, doc, preferences);
}

/**
 * Summarizes a complete Later evidence snapshot without treating operational
 * or explicit non-accepted outcomes as usable menu profiles.
 */
export function buildReadingProfileCoverage(
  evidence: readonly ReadingProfileEvidenceRecord[],
  config: ReadingProfilesConfig,
  preferences: string,
  newlyReviewedIds: readonly string[] = [],
): ReadingProfileCoverage {
  const preferencesFingerprint = fingerprint(preferences);
  const newlyReviewed = new Set(newlyReviewedIds);
  const report: ReadingProfileCoverage = {
    total: evidence.length,
    reused: 0,
    toReview: 0,
    incomplete: 0,
    accepted: 0,
    draft: 0,
    rejected: 0,
    missing: 0,
    stale: 0,
    newlyReviewed: 0,
  };
  for (const entry of evidence) {
    const profile = config.items[entry.id];
    const incomplete = entry.contentError !== undefined && entry.contentError !== null
      || (entry.sourceStatus !== undefined && entry.sourceStatus !== "complete");
    if (incomplete) { report.incomplete += 1; }
    if (!profile) {
      report.missing += 1;
      report.toReview += 1;
      continue;
    }
    const current = profile.rubricVersion === PROFILE_RUBRIC
      && profile.sourceFingerprint === entry.sourceFingerprint
      && profile.evidenceFingerprint === entry.evidenceFingerprint
      && profile.preferencesFingerprint === preferencesFingerprint;
    if (!current) {
      report.stale += 1;
      report.toReview += 1;
      continue;
    }
    if (incomplete && profile.status === "accepted") {
      report.toReview += 1;
      continue;
    }
    report[profile.status] += 1;
    if (profile.status === "accepted") {
      report.reused += 1;
    }
    if (newlyReviewed.has(entry.id)) { report.newlyReviewed += 1; }
  }
  return report;
}
