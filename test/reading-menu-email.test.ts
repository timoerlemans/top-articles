import assert from "node:assert/strict";
import test from "node:test";

import { buildReadingMenuEmail, planDailyMenu, ROTATION_DAYS } from "../scripts/lib/reading-menu-email.js";
import type { MenuInputs } from "../src/reading-menu.js";
import type { ReadingTraits } from "../src/reading-profiles.js";
import type { ArticleItem } from "../src/types/browser-data.js";

const WORKDAY = new Date("2026-12-28T10:00:00Z");
const SATURDAY = new Date("2027-01-02T10:00:00Z");
const DAY_MS = 86_400_000;

function article(id: string, minutes: number, overrides: Partial<ArticleItem> = {}): ArticleItem {
  return { id, title: `Artikel ${id}`, readingMinutes: minutes, category: "article", position: null, author: null, siteName: null, language: null, readingTime: null, wordCount: null, publishedDate: null, savedDate: "2020-01-01", imageUrl: null, sourceUrl: null, readwiseUrl: `https://read.readwise.io/read/${id}`, summary: null, whyRead: null, bestMoment: null, tags: [], coreInterests: [], alsoIn: [], ...overrides };
}
const traits: ReadingTraits = { effort: 1, emotionalWeight: 0, tone: "warm", activation: 1, interruptibility: 3, needFit: { ontspannen: 3, afleiding: 3, herkenning: 3, verkennen: 3, verdieping: 3 } };
function inputs(items: readonly ArticleItem[]): MenuInputs {
  return { catalog: items, profiles: Object.fromEntries(items.map(({ id }) => [id, traits])), scores: {}, readIds: [] };
}
const many = (prefix: string, count: number, minutes: number): ArticleItem[] =>
  Array.from({ length: count }, (_, index) => article(`${prefix}-${String(index)}`, minutes));

test("een werkdag krijgt een kort begin, een hoofdstuk tot 20 minuten en een korte afsluiter", () => {
  const menu = planDailyMenu(inputs([article("kort-a", 3), article("kort-b", 4), article("midden", 12), article("lang", 35)]), WORKDAY);
  assert.deepEqual(menu.map(({ course }) => course), ["voorgerecht", "hoofdgerecht", "nagerecht"]);
  assert.equal(menu[1]?.item.id, "midden");
  assert.equal(new Set(menu.map(({ item }) => item.id)).size, 3);
});

test("het weekend biedt ruimte voor een langer hoofdstuk, naar de datum in Amsterdam", () => {
  const data = inputs([article("midden", 12), article("lang", 35)]);
  assert.deepEqual(planDailyMenu(data, SATURDAY).map(({ item }) => item.id), ["lang"]);
  // Vrijdag 23:30 UTC is in Amsterdam al zaterdag.
  assert.deepEqual(planDailyMenu(data, new Date("2027-01-01T23:30:00Z")).map(({ item }) => item.id), ["lang"]);
});

test("dezelfde dag geeft hetzelfde menu, ook bij een latere run", () => {
  const data = inputs([...many("kort", 60, 4), ...many("midden", 60, 12)]);
  assert.deepEqual(planDailyMenu(data, WORKDAY), planDailyMenu(data, new Date(WORKDAY.getTime() + 6 * 3_600_000)));
});

test("binnen veertien dagen komt geen artikel terug zolang elke dag iets aan de beurt is", () => {
  const data = inputs([...many("kort", 400, 4), ...many("midden", 400, 16)]);
  const ids = Array.from({ length: ROTATION_DAYS }, (_, offset) => planDailyMenu(data, new Date(WORKDAY.getTime() + offset * DAY_MS)))
    .flatMap((menu) => menu.map(({ item }) => item.id));
  assert.equal(ids.length, ROTATION_DAYS * 3);
  assert.equal(new Set(ids).size, ids.length);
});

test("een kleine voorraad levert elke dag toch een hoofdgerecht", () => {
  const data = inputs(many("midden", 2, 16));
  for (let offset = 0; offset < ROTATION_DAYS; offset++) {
    assert.equal(planDailyMenu(data, new Date(WORKDAY.getTime() + offset * DAY_MS)).length, 1);
  }
});

test("zonder leesprofielen is er geen menu", () => {
  assert.deepEqual(planDailyMenu({ ...inputs(many("midden", 5, 12)), profiles: {} }, WORKDAY), []);
});

test("de mail toont gangen, leestijd, links en toelichting, met veilige HTML", () => {
  const email = buildReadingMenuEmail([
    { course: "voorgerecht", item: article("a", 3, { title: "Kort & <b>goed</b>", whyRead: "Daarom." }), minutes: 3 },
    { course: "hoofdgerecht", item: article("b", 12, { summary: "woord ".repeat(100), author: "Schrijver" }), minutes: 12 },
  ], "maandag 28 december");
  assert.equal(email.subject, "Je leesmenu — maandag 28 december — 15 minuten");
  assert.match(email.html, /Kort &amp; &lt;b&gt;goed&lt;\/b&gt;/);
  assert.match(email.html, /Voorgerecht · 3 minuten/);
  assert.doesNotMatch(email.html, /Nagerecht/);
  assert.match(email.html, /href="https:\/\/read\.readwise\.io\/read\/b"/);
  assert.match(email.text, /Hoofdgerecht · 12 minuten\nArtikel b\nSchrijver\n/);
  assert.match(email.text, /woord…/);
  assert.match(email.text, /Daarom\./);
});

test("de mail toont begonnen artikelen onder het menu en laat het kopje anders weg", () => {
  const menu = [{ course: "hoofdgerecht" as const, item: article("b", 12), minutes: 12 }];
  const email = buildReadingMenuEmail(menu, "maandag 28 december", { started: [
    { id: "c", title: "Half & <i>af</i>", url: "https://read.readwise.io/read/c", source: "Bron", percent: 72, minutesLeft: 1 },
  ] });
  assert.equal(email.subject, "Je leesmenu — maandag 28 december — 12 minuten");
  assert.match(email.html, /Hoofdgerecht[\s\S]*Verder lezen[\s\S]*Half &amp; &lt;i&gt;af&lt;\/i&gt;[\s\S]*Liever iets anders/);
  assert.match(email.html, /72% gelezen · nog 1 minuut · Bron/);
  assert.match(email.text, /Verder lezen\n\nHalf & <i>af<\/i>\n72% gelezen · nog 1 minuut · Bron\nhttps:\/\/read\.readwise\.io\/read\/c\n/);
  assert.doesNotMatch(buildReadingMenuEmail(menu, "maandag 28 december").html, /Verder lezen/);
});

test("de opruimlijst staat onderaan met reden, bewaarmaand en leestijd", () => {
  const menu = [{ course: "hoofdgerecht" as const, item: article("b", 12), minutes: 12 }];
  const email = buildReadingMenuEmail(menu, "zaterdag 2 januari", { cleanUp: [
    { id: "d", title: "Oud & <i>lang</i>", url: "https://read.readwise.io/read/d", source: "Bron", minutes: 15, progress: 0, savedAt: Date.parse("2025-09-30T10:00:00Z"), reason: "langst" },
  ] });
  assert.match(email.html, /Hoofdgerecht[\s\S]*Opruimen: lezen of archiveren\?[\s\S]*Oud &amp; &lt;i&gt;lang&lt;\/i&gt;[\s\S]*Liever iets anders/);
  assert.match(email.text, /Ligt er al lang · bewaard in september 2025 · 15 minuten · Bron\nhttps:\/\/read\.readwise\.io\/read\/d\n/);
  assert.doesNotMatch(buildReadingMenuEmail(menu, "zaterdag 2 januari").html, /Opruimen/);
});
