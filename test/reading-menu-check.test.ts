import assert from "node:assert/strict";
import test from "node:test";

import { MINIMUM_MENU_PROFILES, readingMenuProblem } from "../scripts/lib/reading-menu-check.js";

const traits = { effort: 1, emotionalWeight: 0, tone: "warm", needFit: { ontspannen: 4, afleiding: 3, herkenning: 2, verkennen: 2, verdieping: 0 }, activation: 1, interruptibility: 3 };
const menu = (count: number) => ({
  readingMenu: { version: 2, scope: "later", complete: true, profiles: Object.fromEntries(Array.from({ length: count }, (_, index) => [`doc-${String(index)}`, traits])) },
});

test("een leeg of bijna leeg leesmenu wordt gemeld met het aantal profielen", () => {
  assert.match(readingMenuProblem(menu(0)) ?? "", /0 leesprofielen/);
  assert.match(readingMenuProblem(menu(MINIMUM_MENU_PROFILES - 1)) ?? "", /24 leesprofielen/);
});

test("een voldoende gevuld leesmenu geeft geen melding", () => {
  assert.equal(readingMenuProblem(menu(MINIMUM_MENU_PROFILES)), null);
});

test("ontbrekende of ongeldige menudata wordt gemeld", () => {
  for (const data of [null, {}, { readingMenu: { version: 9 } }]) {
    assert.match(readingMenuProblem(data) ?? "", /ongeldig/);
  }
});
