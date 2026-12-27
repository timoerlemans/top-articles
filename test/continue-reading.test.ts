import assert from "node:assert/strict";
import test from "node:test";

import { loadStartedArticles, pickStartedArticles } from "../scripts/lib/continue-reading.js";
import type { ReadwiseDocument } from "../scripts/lib/external-schemas.js";

const TODAY = new Date("2026-12-28T10:00:00Z");
const DAY_MS = 86_400_000;

function doc(id: string, overrides: Partial<ReadwiseDocument> = {}): ReadwiseDocument {
  return { id, title: `Artikel ${id}`, category: "article", url: `https://read.readwise.io/read/${id}`, reading_time: "10 mins", reading_progress: 0.4, last_opened_at: "2026-10-01T10:00:00Z", tags: {}, ...overrides };
}
const ids = (documents: readonly ReadwiseDocument[], date = TODAY, excluded: readonly string[] = []): string[] =>
  pickStartedArticles(documents, date, excluded).map(({ id }) => id);

test("alleen echt begonnen en nog niet uitgelezen artikelen tellen mee", () => {
  const documents = [
    doc("geopend", { reading_progress: 0.09 }), doc("begonnen", { reading_progress: 0.1 }),
    doc("bijna", { reading_progress: 0.94 }), doc("uit", { reading_progress: 0.95 }),
    doc("onbekend", { reading_progress: null }),
  ];
  assert.deepEqual(ids(documents).sort(), ["begonnen", "bijna"]);
});

test("boeken, video's, stukken zonder leestijd of Reader-link en het menu van vandaag vallen af", () => {
  const documents = [
    doc("epub", { category: "epub" }), doc("artikel-boek", { tags: { book: {} } }), doc("video", { category: "video" }),
    doc("geen-tijd", { reading_time: null }), doc("geen-link", { url: null }), doc("in-menu"), doc("mail", { category: "email" }),
  ];
  assert.deepEqual(ids(documents, TODAY, ["in-menu"]), ["mail"]);
});

test("toont percentage, bron en resterende leestijd", () => {
  assert.deepEqual(pickStartedArticles([doc("a", { reading_progress: 0.72, reading_time: "22 mins", author: "Schrijver" })], TODAY), [
    { id: "a", title: "Artikel a", url: "https://read.readwise.io/read/a", source: "Schrijver", percent: 72, minutesLeft: 6 },
  ]);
});

test("het laatst geopende artikel staat voorop en de rest wisselt per dag", () => {
  const documents = [doc("recent", { last_opened_at: "2026-12-25T10:00:00Z" }), ...["a", "b", "c", "d"].map((id) => doc(id))];
  const today = ids(documents);
  const tomorrow = ids(documents, new Date(TODAY.getTime() + DAY_MS));
  assert.equal(today.length, 3);
  assert.equal(today[0], "recent");
  assert.equal(tomorrow[0], "recent");
  assert.deepEqual([...today.slice(1), ...tomorrow.slice(1)].sort(), ["a", "b", "c", "d"]);
});

test("een lang geleden geopend artikel blijft niet elke dag bovenaan staan", () => {
  const documents = ["a", "b", "c", "d", "e", "f"].map((id) => doc(id));
  const seen = [...ids(documents), ...ids(documents, new Date(TODAY.getTime() + DAY_MS))];
  assert.equal(new Set(seen).size, 6);
});

test("een kleine voorraad geeft geen dubbele artikelen", () => {
  assert.deepEqual(ids([doc("a"), doc("b")]).sort(), ["a", "b"]);
  assert.deepEqual(ids([]), []);
});

test("haalt alleen de benodigde velden uit Later op", async () => {
  const calls: (readonly string[])[] = [];
  const result = await loadStartedArticles((args) => {
    calls.push(args);
    return Promise.resolve({ stdout: JSON.stringify({ results: [doc("a")] }) });
  }, TODAY);
  assert.deepEqual(result?.map(({ id }) => id), ["a"]);
  const call = calls[0] ?? [];
  assert.equal(call[call.indexOf("--location") + 1], "later");
  assert.equal(call[call.indexOf("--response-fields") + 1], "title,author,site_name,url,category,reading_time,reading_progress,last_opened_at,tags");
});

test("een storing bij Readwise geeft null in plaats van een fout, want de mail moet door", async () => {
  assert.equal(await loadStartedArticles(() => Promise.reject(new Error("Privétitel")), TODAY), null);
  assert.equal(await loadStartedArticles(() => Promise.resolve({ stdout: "Privétitel, geen JSON" }), TODAY), null);
});
