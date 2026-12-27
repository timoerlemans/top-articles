export function normalizeText(text) {
    return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function joinNormalized(parts) {
    return normalizeText(parts.filter(Boolean).join("\n"));
}
/** Bouwt de doorzoekbare tekst eenmalig op, zodat een toetsaanslag alleen nog hoeft te vergelijken. */
export function createArticleSearch(items) {
    const index = new Map(items.map((item) => {
        const heading = joinNormalized([item.title, item.author, item.siteName, ...item.tags]);
        return [item.id, { heading, full: `${heading}\n${joinNormalized([item.summary, item.whyRead])}` }];
    }));
    return (id, query) => {
        const words = normalizeText(query).split(/\s+/).filter(Boolean);
        if (words.length === 0) {
            return 0;
        }
        const text = index.get(id);
        if (!text || !words.every((word) => text.full.includes(word))) {
            return null;
        }
        return words.every((word) => text.heading.includes(word)) ? 0 : 1;
    };
}
