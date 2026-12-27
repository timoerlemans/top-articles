import assert from "node:assert/strict";
import test from "node:test";

import { pickCleanUpArticles } from "../scripts/lib/clean-up.js";
import type { ReadwiseDocument } from "../scripts/lib/external-schemas.js";

const SATURDAY = new Date("2027-01-02T10:00:00Z");
const WEEK_MS = 7 * 86_400_000;
const WEEKS = [0, 1, 2, 3].map((week) => new Date(SATURDAY.getTime() + week * WEEK_MS));

function doc(id: string, overrides: Partial<ReadwiseDocument> = {}): ReadwiseDocument {
  return { id, title: `Artikel ${id}`, category: "article", url: `https://read.readwise.io/read/${id}`, reading_time: "10 mins", reading_progress: 0, saved_at: "2026-06-01T10:00:00Z", tags: {}, ...overrides };
}
/** Alles wat in vier weken voorbijkomt; daarin is ieder stuk precies één week aan de beurt. */
const seenIn = (documents: readonly ReadwiseDocument[], scores: Record<string, { score: number }> = {}, excluded: readonly string[] = []): string[] =>
  WEEKS.flatMap((date) => pickCleanUpArticles(documents, scores, date, excluded).map(({ id }) => id));
const many = (count: number): ReadwiseDocument[] =>
  Array.from({ length: count }, (_, index) => doc(`stuk-${String(index)}`, { saved_at: new Date(Date.parse("2026-01-01T10:00:00Z") + index * 3_600_000).toISOString() }));

test("de opruimlijst komt alleen op zaterdag, naar de datum in Amsterdam", () => {
  const documents = many(80);
  assert.equal(pickCleanUpArticles(documents, {}, new Date("2027-01-03T10:00:00Z")).length, 0);
  assert.ok(pickCleanUpArticles(documents, {}, SATURDAY).length > 0);
  // Vrijdag 23:30 UTC is in Amsterdam al zaterdag.
  assert.deepEqual(pickCleanUpArticles(documents, {}, new Date("2027-01-01T23:30:00Z")), pickCleanUpArticles(documents, {}, SATURDAY));
});

test("alleen ongelezen stukken van minstens negentig dagen oud en uitgelezen stukken doen mee", () => {
  const documents = [
    doc("oud"), doc("nieuw", { saved_at: "2026-12-20T10:00:00Z" }), doc("zonder-datum", { saved_at: null }),
    doc("begonnen", { reading_progress: 0.4 }), doc("uit", { reading_progress: 0.95, saved_at: "2026-12-20T10:00:00Z" }),
    doc("boek", { category: "epub" }), doc("video", { category: "video" }), doc("geen-link", { url: null }), doc("in-menu"),
  ];
  assert.deepEqual(seenIn(documents, {}, ["in-menu"]).sort(), ["oud", "uit"]);
});

test("een week biedt de twee oudste stukken en vult aan met de laagste leesprioriteit", () => {
  const documents = many(200);
  const scores = Object.fromEntries(documents.map(({ id }, index) => [id, { score: 200 - index }]));
  const picked = pickCleanUpArticles(documents, scores, SATURDAY);
  assert.deepEqual(picked.map(({ reason }) => reason), ["langst", "langst", "prioriteit", "prioriteit", "prioriteit"]);
  const order = picked.map(({ id }) => Number(id.replace("stuk-", "")));
  assert.ok(Math.max(...order.slice(0, 2)) < 50, order.join());
  assert.ok(Math.min(...order.slice(2)) > 150, order.join());
});

test("uitgelezen stukken gaan voor", () => {
  const documents = [...many(80), ...many(20).map((document) => ({ ...document, id: `uit-${document.id}`, reading_progress: 1 }))];
  const picked = pickCleanUpArticles(documents, {}, SATURDAY);
  assert.equal(picked[0]?.reason, "uitgelezen");
  assert.equal(picked.length, 5);
});

test("wie niets opruimt, ziet vier weken lang steeds andere stukken en daarna dezelfde", () => {
  const documents = many(200);
  const scores = Object.fromEntries(documents.map(({ id }, index) => [id, { score: index }]));
  const seen = seenIn(documents, scores);
  assert.equal(seen.length, 20);
  assert.equal(new Set(seen).size, 20);
  assert.deepEqual(
    pickCleanUpArticles(documents, scores, new Date(SATURDAY.getTime() + 4 * WEEK_MS)),
    pickCleanUpArticles(documents, scores, SATURDAY),
  );
});

test("een stuk zonder score telt niet als laagste leesprioriteit", () => {
  for (const date of WEEKS) {
    assert.ok(pickCleanUpArticles(many(80), {}, date).every(({ reason }) => reason === "langst"));
  }
});
