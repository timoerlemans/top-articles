import { rankMenuCandidates } from "../../src/reading-menu.js";
import type { Course, MenuInputs, ReadingMoment } from "../../src/reading-menu.js";
import type { ArticleItem } from "../../src/types/browser-data.js";
import { amsterdamDateKey, escapeHtml } from "./core-interest-email.js";
import type { ReadingEmail } from "./core-interest-email.js";
import type { CleanUpArticle, CleanUpReason } from "./clean-up.js";
import type { StartedArticle } from "./continue-reading.js";

export interface DailyMenuEntry { course: Course; item: ArticleItem; minutes: number; }

/** Een artikel is maar één op de zoveel dagen aan de beurt, zodat de mail zonder verzendgeschiedenis niet herhaalt. */
export const ROTATION_DAYS = 14;
/** Binnen een beurt wisselen de best passende artikelen elkaar per ronde af. */
const ALTERNATIVES = 3;
const DAY_MS = 86_400_000;
const SITE_MENU_URL = "https://timoerlemans.github.io/top-articles/#/leesmenu";

interface CourseRule { course: Course; label: string; moment: ReadingMoment; minimumMinutes: number; }

const OPENER: CourseRule = {
  course: "voorgerecht", label: "Voorgerecht", minimumMinutes: 0,
  moment: { energy: "weinig", mood: null, need: "ontspannen", budget: 7 },
};
const WORKDAY_MAIN: CourseRule = {
  course: "hoofdgerecht", label: "Hoofdgerecht", minimumMinutes: 8,
  moment: { energy: "gemiddeld", mood: null, need: "verkennen", budget: 20 },
};
const WEEKEND_MAIN: CourseRule = {
  course: "hoofdgerecht", label: "Hoofdgerecht", minimumMinutes: 15,
  moment: { energy: "veel", mood: null, need: "verdieping", budget: 45 },
};
const CLOSER: CourseRule = {
  course: "nagerecht", label: "Nagerecht", minimumMinutes: 0,
  moment: { energy: "gemiddeld", mood: null, need: "afleiding", budget: 7 },
};
const COURSE_LABELS: Readonly<Record<Course, string>> = {
  voorgerecht: OPENER.label, hoofdgerecht: WORKDAY_MAIN.label, nagerecht: CLOSER.label,
};

export function stableHash(text: string): number {
  let hash = 2_166_136_261;
  for (const character of text) {
    hash = Math.imul(hash ^ (character.codePointAt(0) ?? 0), 16_777_619) >>> 0;
  }
  // Extra menging: zonder deze stap hangt de rest bij deling vooral van de laatste tekens af.
  hash = Math.imul(hash ^ (hash >>> 16), 2_246_822_507) >>> 0;
  return (hash ^ (hash >>> 13)) >>> 0;
}

/** 0 = vandaag aan de beurt; hoger = de beurt ligt verder van vandaag, vooruit of terug. */
function turnDistance(id: string, day: number): number {
  const offset = (((stableHash(id) - day) % ROTATION_DAYS) + ROTATION_DAYS) % ROTATION_DAYS;
  return Math.min(offset, ROTATION_DAYS - offset);
}

function pickForDay(ranked: readonly ArticleItem[], day: number): ArticleItem | null {
  if (ranked.length === 0) { return null; }
  const distances = ranked.map(({ id }) => turnDistance(id, day));
  // Is er vandaag niets aan de beurt, neem dan wat het verst van zijn eigen beurt af ligt.
  const wanted = distances.includes(0) ? 0 : Math.max(...distances);
  const options = ranked.filter((_, index) => distances[index] === wanted).slice(0, ALTERNATIVES);
  return options[Math.floor(day / ROTATION_DAYS) % options.length] ?? null;
}

/** Stelt het menu van een kalenderdag (Amsterdam) samen; een herhaalde run op dezelfde dag geeft hetzelfde menu. */
export function planDailyMenu(inputs: MenuInputs, date: Date): DailyMenuEntry[] {
  const calendarDay = new Date(`${amsterdamDateKey(date)}T00:00:00Z`);
  const day = Math.round(calendarDay.getTime() / DAY_MS);
  const weekend = [0, 6].includes(calendarDay.getUTCDay());
  const picked: string[] = [];
  return [OPENER, weekend ? WEEKEND_MAIN : WORKDAY_MAIN, CLOSER].flatMap((rule) => {
    const ranked = rankMenuCandidates(inputs, rule.moment, picked)
      .filter(({ readingMinutes }) => readingMinutes !== null && readingMinutes >= rule.minimumMinutes);
    const item = pickForDay(ranked, day);
    if (!item || item.readingMinutes === null) { return []; }
    picked.push(item.id);
    return [{ course: rule.course, item, minutes: Math.max(1, Math.round(item.readingMinutes)) }];
  });
}

function description({ whyRead, summary }: ArticleItem): string | null {
  const text = (whyRead?.trim() || summary?.trim() || "").replace(/\s+/g, " ");
  if (!text) { return null; }
  return text.length <= 280 ? text : `${text.slice(0, 280).replace(/\s+\S*$/, "")}…`;
}

function minutesLabel(minutes: number): string {
  return minutes === 1 ? "1 minuut" : `${String(minutes)} minuten`;
}

interface ListSection { title: string; url: string; status: string; }

/** Een compacte lijst onder het menu; zonder stukken blijft ook het kopje weg. */
function buildList(heading: string, intro: string | null, sections: readonly ListSection[]): { html: string; text: string } {
  if (sections.length === 0) { return { html: "", text: "" }; }
  return {
    html: `
  <div style="padding: 16px 0; border-top: 1px solid #e5e5e5;">
    <h2 style="font-size: 16px; margin: 0;">${escapeHtml(heading)}</h2>${intro ? `
    <p style="font-size: 13px; color: #666; margin: 4px 0 0;">${escapeHtml(intro)}</p>` : ""}${sections.map((section) => `
    <p style="font-size: 15px; margin: 12px 0 0;"><a href="${escapeHtml(section.url)}" style="color: #111;">${escapeHtml(section.title)}</a></p>
    <p style="font-size: 13px; color: #666; margin: 2px 0 0;">${escapeHtml(section.status)}</p>`).join("")}
  </div>`,
    text: `${[heading, intro].filter(Boolean).join("\n")}\n\n${sections.map(({ title, status, url }) => `${title}\n${status}\n${url}`).join("\n\n")}\n\n`,
  };
}

const CLEAN_UP_REASONS: Readonly<Record<CleanUpReason, string>> = {
  uitgelezen: "Al uitgelezen", langst: "Ligt er al lang", prioriteit: "Lage leesprioriteit",
};
const SAVED_MONTH = new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", month: "long", year: "numeric" });

function cleanUpStatus({ reason, savedAt, minutes, source }: CleanUpArticle): string {
  return [CLEAN_UP_REASONS[reason], `bewaard in ${SAVED_MONTH.format(savedAt)}`, minutesLabel(Math.max(1, Math.round(minutes))), source].filter(Boolean).join(" · ");
}

export interface MenuExtras { started?: readonly StartedArticle[]; cleanUp?: readonly CleanUpArticle[]; }

export function buildReadingMenuEmail(menu: readonly DailyMenuEntry[], dateLabel: string, { started = [], cleanUp = [] }: MenuExtras = {}): ReadingEmail {
  const total = minutesLabel(menu.reduce((sum, { minutes }) => sum + minutes, 0));
  const sections = menu.map(({ course, item, minutes }) => ({
    label: COURSE_LABELS[course], title: item.title, url: item.readwiseUrl ?? "", minutes: minutesLabel(minutes),
    source: item.author ?? item.siteName, description: description(item),
  }));
  const rows = sections.map((section) => `
  <div style="padding: 16px 0; border-top: 1px solid #e5e5e5;">
    <p style="font-size: 13px; color: #666; margin: 0;">${escapeHtml(section.label)} · ${escapeHtml(section.minutes)}</p>
    <p style="font-size: 18px; margin: 4px 0;"><a href="${escapeHtml(section.url)}" style="color: #111;">${escapeHtml(section.title)}</a></p>
    ${section.source ? `<p style="font-size: 13px; color: #666; margin: 0 0 4px;">${escapeHtml(section.source)}</p>` : ""}
    ${section.description ? `<p style="font-size: 14px; color: #444; margin: 0;">${escapeHtml(section.description)}</p>` : ""}
  </div>`).join("");
  const textSections = sections.map((section) => [
    `${section.label} · ${section.minutes}`, section.title, section.source, section.url, section.description,
  ].filter(Boolean).join("\n"));
  const startedList = buildList("Verder lezen", null, started.map((article) => ({
    title: article.title, url: article.url,
    status: [`${String(article.percent)}% gelezen`, `nog ${minutesLabel(article.minutesLeft)}`, article.source].filter(Boolean).join(" · "),
  })));
  const cleanUpList = buildList(
    "Opruimen: lezen of archiveren?", "Je wekelijkse selectie uit Later. Archiveren doe je zelf in Reader.",
    cleanUp.map((article) => ({ title: article.title, url: article.url, status: cleanUpStatus(article) })),
  );
  return {
    subject: `Je leesmenu — ${dateLabel} — ${total}`,
    html: `<!doctype html>
<html lang="nl"><body style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
  <h1 style="font-size: 20px;">Je leesmenu</h1>
  <p style="color: #666; font-size: 13px;">${escapeHtml(dateLabel)} · samen ${escapeHtml(total)}</p>${rows}${startedList.html}${cleanUpList.html}
  <p style="font-size: 13px; border-top: 1px solid #e5e5e5; padding-top: 16px;"><a href="${SITE_MENU_URL}" style="color: #444;">Liever iets anders? Stel zelf een menu samen</a></p>
</body></html>`,
    text: `Je leesmenu (${dateLabel}, samen ${total})\n\n${textSections.join("\n\n")}\n\n${startedList.text}${cleanUpList.text}Liever iets anders? ${SITE_MENU_URL}\n`,
  };
}
