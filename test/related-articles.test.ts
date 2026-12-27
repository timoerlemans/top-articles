import assert from "node:assert/strict";
import test from "node:test";

import { createRelatedArticles } from "../src/related-articles.js";

const item = (id: string, tags: string[], overrides: Record<string, unknown> = {}) => ({
  id, title: `Titel ${id}`, summary: null as string | null, category: "article" as string | null, tags, ...overrides,
});
const filler = Array.from({ length: 10 }, (_, index) => item(`filler-${index}`, ["algemeen", `los-${index}`]));
const ids = (items: ReturnType<typeof item>[], id: string) =>
  createRelatedArticles([...items, ...filler])(id).map((related) => related.item.id);

test("alleen stukken met minstens twee gedeelde tags zijn verwant", () => {
  const items = [item("bron", ["agile", "scrum"]), item("twee", ["agile", "scrum"]), item("een", ["agile", "kunst"])];
  assert.deepEqual(ids(items, "bron"), ["twee"]);
});

test("toont hooguit drie stukken en nooit het artikel zelf", () => {
  const items = ["a", "b", "c", "d", "e"].map((id) => item(id, ["agile", "scrum"]));
  assert.deepEqual(ids(items, "a"), ["b", "c", "d"]);
});

test("zeldzame gedeelde tags wegen zwaarder dan algemene", () => {
  const items = [
    item("bron", ["algemeen", "agile", "stoicisme"]),
    item("breed", ["algemeen", "agile"]),
    item("specifiek", ["agile", "stoicisme"]),
  ];
  assert.deepEqual(ids(items, "bron"), ["specifiek", "breed"]);
});

test("overeenkomst in titel en samenvatting beslist bij dezelfde tags", () => {
  const items = [
    item("bron", ["agile", "scrum"], { title: "Kantoorplicht en thuiswerken" }),
    item("ander", ["agile", "scrum"], { title: "Retrospectives begeleiden" }),
    item("zelfde", ["agile", "scrum"], { summary: "Wat THUISWERKEN doet met teams." }),
  ];
  assert.deepEqual(ids(items, "bron"), ["zelfde", "ander"]);
});

test("boeken doen niet mee, als bron noch als suggestie", () => {
  const items = [item("artikel", ["agile", "scrum"]), item("boek", ["agile", "scrum"], { category: "epub" }), item("video", ["agile", "scrum"], { category: "video" })];
  assert.deepEqual(ids(items, "artikel"), ["video"]);
  assert.deepEqual(ids(items, "boek"), []);
});

test("een dubbel opgeslagen stuk verschijnt niet bij zichzelf en niet tweemaal", () => {
  const items = [
    item("bron", ["agile", "scrum"], { title: "Vier vragen" }),
    item("kopie", ["agile", "scrum"], { title: "vier vragen " }),
    item("ander", ["agile", "scrum"], { title: "Ander stuk" }),
    item("ander-kopie", ["agile", "scrum"], { title: "Ander stuk" }),
  ];
  assert.deepEqual(ids(items, "bron"), ["ander"]);
});

test("geeft de gedeelde tags mee en voor een onbekend artikel niets", () => {
  const related = createRelatedArticles([item("bron", ["scrum", "kunst", "agile"]), item("twee", ["agile", "scrum"]), ...filler]);
  assert.deepEqual(related("bron").map(({ sharedTags }) => sharedTags), [["scrum", "agile"]]);
  assert.deepEqual(related("onbekend"), []);
});
