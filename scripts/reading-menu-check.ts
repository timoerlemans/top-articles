#!/usr/bin/env node
// Faalt wanneer het gepubliceerde leesmenu (vrijwel) leeg is; de overige sitechecks merken dat niet.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import { readingMenuProblem } from "./lib/reading-menu-check.js";

const source = await readFile(fileURLToPath(new URL("../../data/data.js", import.meta.url)), "utf8");
const context: { window: { TOP_ARTICLES?: unknown } } = { window: {} };
vm.runInNewContext(source, context);
// Via JSON terug naar deze realm, zodat de parsers gewone objecten zien.
const problem = readingMenuProblem(JSON.parse(JSON.stringify(context.window.TOP_ARTICLES ?? null)));
if (problem) {
  console.error(problem);
  process.exitCode = 1;
} else {
  console.log("Het leesmenu is voldoende gevuld.");
}
