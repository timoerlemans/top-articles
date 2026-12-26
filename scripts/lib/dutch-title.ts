/** Functiewoorden die Nederlands zijn en in Engelse, Duitse of Franse titels niet als gewoon woord voorkomen. */
const DISTINCTIVE_WORDS = new Set([
  "bestaan", "deze", "een", "geen", "geworden", "heeft", "het", "hoe", "hun", "jouw", "kunt", "maar", "mensen", "naar", "niet",
  "ons", "onze", "ook", "tegen", "tussen", "uit", "voor", "waarom", "wel", "weer", "wij", "worden", "wordt", "zelfs", "zijn", "zonder",
]);
/** Tellen alleen mee naast minstens één onderscheidend woord. */
const SUPPORTING_WORDS = new Set([
  "aan", "alle", "bij", "dat", "de", "en", "er", "ik", "je", "met", "nog", "om", "onder", "op", "te", "van", "wat", "wie",
]);
const OTHER_LANGUAGE_WORDS = new Set([
  "and", "are", "for", "from", "how", "of", "our", "that", "the", "this", "to", "what", "why", "with", "you", "your",
  "der", "das", "ist", "und", "et", "la", "le", "les",
]);
const MINIMUM_DUTCH_WORDS = 2;

/**
 * Herkent een duidelijk Nederlandse titel. Samenvattingen en notities blijven buiten
 * beschouwing: die zijn ook bij anderstalige documenten in het Nederlands geschreven.
 */
export function isDutchTitle(title: string | null | undefined): boolean {
  const words = (title ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z]+/g) ?? [];
  if (words.some((word) => OTHER_LANGUAGE_WORDS.has(word))) { return false; }
  const distinctive = words.filter((word) => DISTINCTIVE_WORDS.has(word)).length;
  const supporting = words.filter((word) => SUPPORTING_WORDS.has(word)).length;
  return distinctive > 0 && distinctive + supporting >= MINIMUM_DUTCH_WORDS;
}
