import assert from "node:assert/strict";
import test from "node:test";

import { isDutchTitle } from "../scripts/lib/dutch-title.js";
import { classifyReaderDocument } from "../scripts/lib/reader-document-classification.js";

test("herkent Nederlandse titels aan meerdere functiewoorden", () => {
  for (const title of [
    "Kantoorplicht lost de leegte niet op",
    "Geld is onze god geworden. Hoe worden we weer vrij?",
    "Interessante dingen bestaan niet; geïnteresseerde mensen wel",
    "De beste series van 2026 en hun veranderlessen - deel 3",
    "Hoe de paniek rond AI-teksten ons slechtere schrijvers maakt",
  ]) {
    assert.equal(isDutchTitle(title), true, title);
  }
});

test("laat andere talen, leenwoorden en te weinig bewijs onbeslist", () => {
  for (const title of [
    "How to Give and Receive Criticism",
    "The Van Gogh Museum and De Stijl",
    "Vincent van Gogh in de Provence",
    "Die Zeit ist aus den Fugen",
    "Wie man in der Zeit bleibt",
    "Au bout de la nuit et en silence",
    "Walden",
    "Agile, van Scrum to Kanban",
    "",
    null,
  ]) {
    assert.equal(isDutchTitle(title), false, String(title));
  }
});

test("de titel bepaalt de taal alleen wanneer taalveld en taaltags ontbreken", () => {
  const document = (overrides: object) => ({
    id: "doc", title: "Kantoorplicht lost de leegte niet op", category: "article", reading_time: "4 mins", tags: [], ...overrides,
  });
  const detected = classifyReaderDocument(document({}));
  assert.equal(detected.language, "Nederlands");
  assert.equal(detected.isDutch, true);
  assert.ok(detected.sequences.includes("dutch"));
  assert.ok(detected.sequences.includes("short-dutch"));
  for (const explicit of [{ language: "en" }, { tags: ["english"] }]) {
    const result = classifyReaderDocument(document(explicit));
    assert.equal(result.language, "Engels");
    assert.equal(result.sequences.includes("dutch"), false);
  }
});

test("een Nederlandse samenvatting bij een Engelse titel telt niet als bewijs", () => {
  const result = classifyReaderDocument({ id: "doc", title: "What is culture?", summary: "Dit is een Nederlandse samenvatting van het artikel.", category: "article" });
  assert.equal(result.language, null);
});
