import { parseReadingMenu, record } from "../../src/reading-profiles.js";

/** Gelijk aan de maximale aanvullende lijst; met minder profielen blijven leesmomenten vrijwel leeg. */
export const MINIMUM_MENU_PROFILES = 25;

/** Beschrijft waarom het gepubliceerde leesmenu niet bruikbaar is, of `null` als het voldoende gevuld is. */
export function readingMenuProblem(data: unknown): string | null {
  const menu = record(data) ? parseReadingMenu(data.readingMenu) : null;
  if (!menu) { return "De leesmenudata ontbreekt of is ongeldig."; }
  const count = Object.keys(menu.profiles).length;
  return count < MINIMUM_MENU_PROFILES
    ? `Het leesmenu bevat ${String(count)} leesprofielen; minimaal ${String(MINIMUM_MENU_PROFILES)} zijn nodig.`
    : null;
}
