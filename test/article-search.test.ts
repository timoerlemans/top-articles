import assert from "node:assert/strict";
import test from "node:test";

import { createArticleSearch } from "../src/article-search.js";

const item = (id: string, overrides: Record<string, unknown> = {}) => ({
  id, title: id, author: null, siteName: null, summary: null, whyRead: null, tags: [] as string[], ...overrides,
});
const items = [
  item("in-summary", { title: "Rust", summary: "Hoe slaap je geheugen versterkt." }),
  item("in-title", { title: "Slaap en herstel", author: "Anna Müller", tags: ["health & wellness"] }),
  item("in-why", { title: "Nacht", whyRead: "Praktische kijk op geheugen en slaap" }),
  item("other", { title: "Agile coaching" }),
];
const ids = (query: string) => {
  const search = createArticleSearch(items);
  return items.filter((entry) => search(entry.id, query) !== null).map(({ id }) => id);
};

test("zoekt ook in samenvatting en leesreden", () => {
  assert.deepEqual(ids("slaap"), ["in-summary", "in-title", "in-why"]);
});

test("alle woorden moeten voorkomen, ongeacht volgorde en veld", () => {
  assert.deepEqual(ids("slaap geheugen"), ["in-summary", "in-why"]);
  assert.deepEqual(ids("muller herstel"), ["in-title"]);
  assert.deepEqual(ids("slaap agile"), []);
});

test("negeert hoofdletters, accenten en extra witruimte", () => {
  assert.deepEqual(ids("  MÜLLER  "), ["in-title"]);
  assert.deepEqual(ids("müller   SLAAP"), ["in-title"]);
});

test("een treffer in titel, auteur, site of tags gaat voor een treffer in de tekst", () => {
  const search = createArticleSearch(items);
  assert.equal(search("in-title", "slaap"), 0);
  assert.equal(search("in-title", "wellness anna"), 0);
  assert.equal(search("in-summary", "slaap"), 1);
  assert.equal(search("in-summary", "rust geheugen"), 1);
});

test("een lege zoekopdracht laat alles door en een onbekend artikel niets", () => {
  const search = createArticleSearch(items);
  assert.equal(search("other", "   "), 0);
  assert.equal(search("missing", "slaap"), null);
});
