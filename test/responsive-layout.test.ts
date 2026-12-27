import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const cssPromise = readFile(new URL("../../styles.css", import.meta.url), "utf8");

test("alle desktopbediening deelt een container en vijf uitgelijnde filterkolommen", async () => {
  const css = await cssPromise;

  assert.match(css, /--content-width:\s*820px/);
  assert.match(css, /--content-gutter:\s*1\.25rem/);
  assert.match(css, /grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.desktop-sort-controls\s*\{[^}]*display:\s*grid/s);
  assert.match(css, /\.search-input\s*\{[^}]*max-width:\s*none/s);
});

test("mobiel gebruikt een inklapbaar tweekolomsmenu en uitgelijnde sorteerknoppen", async () => {
  const css = await cssPromise;
  const mobileStart = css.indexOf("@media (max-width: 640px)");
  assert.notEqual(mobileStart, -1, "mobiele breakpoint ontbreekt");
  const mobileCss = css.slice(mobileStart);

  assert.match(mobileCss, /\.mobile-menu-toggle\s*\{[^}]*display:\s*flex/s);
  assert.match(
    mobileCss,
    /\.tabs\.mobile-open\s*\{[^}]*display:\s*grid[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s
  );
  assert.match(
    mobileCss,
    /\.sort-chip-list\s*\{[^}]*display:\s*grid[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s
  );
  assert.match(mobileCss, /\.filter-field select\s*\{[^}]*width:\s*100%[^}]*min-height:\s*44px/s);
});

test("discover-controls en size-toggle blijven echt verborgen als het hidden-attribuut aan staat", async () => {
  const css = await cssPromise;
  // .discover-controls en .size-toggle zetten zelf display:flex, wat de
  // ingebouwde UA-regel [hidden]{display:none} overschrijft zodra het
  // hidden-attribuut door app.js wordt gezet — zonder expliciete
  // [hidden]-override blijft het element zichtbaar (en klikbaar, maar inert).
  assert.match(css, /\.discover-controls\[hidden\]\s*\{[^}]*display:\s*none/s);
  assert.match(css, /\.size-toggle\[hidden\]\s*\{[^}]*display:\s*none/s);
});

test("zoeken en filteren blijft op elke schermbreedte bereikbaar", async () => {
  const css = await cssPromise;
  const base = css.slice(0, css.indexOf("@media (max-width: 640px)"));
  // De globale [hidden]-regel sluit het paneel ook op desktop; zonder zichtbare
  // knop is het zoekveld daar niet te openen.
  assert.match(base, /\.toggle-search-btn\s*\{[^}]*display:\s*inline-flex/s);
  assert.doesNotMatch(css, /\.search-filters-panel\[hidden\]\s*\{[^}]*display:\s*flex/s);
});

function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(left: string, right: string): number {
  const [dark = 0, light = 0] = [luminance(left), luminance(right)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

test("tekstkleuren halen in licht en donker thema minstens 4,5:1", async () => {
  const css = await cssPromise;
  const themes = [...css.matchAll(/:root\s*\{([^}]*)\}/g)].map((match) => match[1] ?? "");
  assert.equal(themes.length, 2);
  for (const theme of themes) {
    const color = (name: string): string => {
      const value = theme.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{3,6});`))?.[1];
      assert.ok(value, `--${name} ontbreekt`);
      return value.length === 4 ? value.replace(/[0-9a-f]/g, "$&$&") : value;
    };
    for (const [text, background] of [
      ["text", "surface"], ["text-muted", "surface"], ["text-dim", "surface"], ["text-dim", "bg"],
      ["accent", "surface"], ["on-accent", "accent"],
    ] as const) {
      const ratio = contrast(color(text), color(background));
      assert.ok(ratio >= 4.5, `${text} op ${background}: ${ratio.toFixed(2)}`);
    }
  }
});

test("de hoofdnavigatie heeft vier weergaven en mobiel klapt de lijstkeuze in", async () => {
  const css = await cssPromise;
  const source = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
  const views = source.slice(source.indexOf("const VIEWS = ["), source.indexOf("function renderViewTabs("));
  assert.deepEqual([...views.matchAll(/label: "([^"]+)"/g)].map((match) => match[1]), ["Leesmenu", "Toplijsten", "Leesvolgorde", "Ontdek"]);
  const mobileCss = css.slice(css.indexOf("@media (max-width: 640px)"));
  assert.match(mobileCss, /\.priority-sequence-chips:not\(\.mobile-open\)\s*\{[^}]*display:\s*none/s);
});
