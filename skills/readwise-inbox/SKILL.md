---
name: readwise-inbox
description: Use when the user wants to fully process the Readwise inbox unattended — enrich and triage every inbox document in one run, with triage decisions applied automatically instead of asked per document. Triggers — "clear the inbox", "process inbox autonomously/automatisch", "enrich and triage inbox", "run the inbox pipeline", "ruim de inbox op zonder te vragen".
---

# Readwise Inbox

## V2 inboxcontract

Read [`../readwise-reference.md`](../readwise-reference.md) before invoking the sub-skills in the repository checkout. When installed separately, locate the repository through the current valid worktree, `TOP_ARTICLES_REPO`, or `/mnt/c/dev/top-articles`, then read `<repository>/skills/readwise-reference.md`; do not assume the relative link exists. The reference's V2 verrijkingscontract and V2 triageroutering govern this pipeline, including the strict target-page/doelpagina gate. Full-source coverage and evidence-based targeted rereading replace any legacy fixed pass requirement; a document is complete only when its actual source, result, errors, metadata write, and move outcome are recorded in the manifest. Preserve personal notes/feedback and non-content tags, and do not route a failed or incomplete document as successfully processed.

## Overview

Chains **readwise-enrich** and **readwise-triage** against Reader's `location=new` (the user-facing Inbox) in one unattended run. Process documents from oldest to newest by `saved_at`. For each document, finish enrichment first and then triage that same document immediately, before starting the next one. Triage routes podcasts and Tier 1 to Archive and every other successfully processed document to Later, without waiting for a per-document user decision.

**REQUIRED SUB-SKILLS:** readwise-enrich, readwise-triage. This skill fixes both sub-skills to `location=new` and uses the standard automatic route. Invoke each sub-skill for one exact document ID at a time. Every other rule in both sub-skills — taxonomy, note format, source/manifest contract, podcast handling, linked-article extraction, logging, and controlled moves — applies unmodified.

## When to Use

- User asks to run enrich + triage on the inbox back-to-back
- User says "autonomous"/"autonoom", "automatisch", "zonder te vragen" together with inbox processing
- **Not** for `feed` or `later` — this skill is inbox-only. For other locations, or if the user wants to review triage picks interactively, invoke readwise-enrich / readwise-triage directly instead.

## Direct output

Before any tool call: output exactly `Inbox-pipeline starten...`

## Step 1: Enrich and triage one document at a time, oldest first

Maak een verse, volledige gepagineerde snapshot van `new`, met per document minimaal het ID en `saved_at`. Sorteer op de oudste `saved_at` eerst; gebruik bij gelijke tijdstippen het document-ID oplopend als vaste tie-breaker. Als `saved_at` ontbreekt of ongeldig is, haal de metadata opnieuw op. Blijft de tijd onbekend, markeer het document als onvolledig en rapporteer het apart; verwerk het niet op een gegokte positie.

Verwerk daarna de wachtende snapshot-ID's één voor één in deze volgorde:

1. Invoke readwise-enrich met Reader location pre-set to `new` en het huidige document-ID. Do **not** ask its location question. Preserve unknown or personal notes by default. Run its Steps 1–7 exactly as documented for this single document.
2. Controleer de feitelijke bronstatus, analyse-uitkomst en metadata-/highlight-writes in het manifest. Als brondekking of een vereiste write ontbreekt of faalde, markeer het document als onvolledig, laat het in `new` staan en ga door met het volgende ID; triageer of verplaats dit document niet.
3. Na een complete, geslaagde enrichment invoke readwise-triage onmiddellijk voor hetzelfde document-ID, met de locatiecontext vastgezet op `new`. Gebruik het single-ID-pad van die skill en verwerk uitsluitend dit document. Doe ook de per-document duplicaatcontrole uit Phase 2 (`reader_search_documents` op de `source_url`) en de toepasselijke Tier 1-controles; doorloop daarna presentatie, gecontroleerde automatische move en Phase H-linkpass. Vervang de afsluitende keuzevraag door de auto-action-regel uit Step 2. Wacht tot de triage-uitkomst en move-uitkomst in het manifest staan voordat je de volgende enrichment start.

Neem vóór een enrichment of move de live locatie van het ID door. Als het document intussen niet meer in `new` staat, verander de locatie niet; registreer het conflict en verwerk de resterende inbox verder.

Na elk afgehandeld ID haal je opnieuw een volledige gepagineerde `new`-snapshot op. Voeg nog niet geziene ID's toe aan de wachtende lijst en sorteer alle wachtende, dated ID's opnieuw op `saved_at` oplopend, met hetzelfde ID-tie-breaker. Verwerk geen nieuwer bekend document zolang er een ouder bekend wachtend document is. Houd onvolledige ID's apart zodat ze de wachtrij niet blokkeren of een herhaal-lus veroorzaken. Stop pas wanneer een volledige refresh geen nieuwe verwerkbare ID's oplevert. Bewaar `source_status`, snapshots, provenance, broncache, één verantwoordelijke linkpass en move-uitkomsten in hetzelfde runmanifest; skips en fouten blijven zichtbaar.

**Brondekking is een harde poort:** voor ieder document dat deze pipeline wil doorgeven, moet `readwise-enrich` de volledige beschikbare bron, de feitelijke notitie/highlight-uitkomst en fouten of onzekerheden hebben geregistreerd. Bij ontbrekende bron of een mislukte write: markeer het document onvoltooid en **triage of verplaats het document niet**. Een vast aantal scanpasses is geen vervanging voor bewijs; dit geldt ook voor podcasts en documenten met bestaande notities.

## Step 2: Per-document autonomous triage (location fixed, Phase G overridden)

Invoke readwise-triage immediately after each complete enrichment, with Reader location context pre-set to `new` and the current document ID supplied. Do not ask its location question. Use its single-ID path and process only that document: perform its per-document duplicate check and applicable Tier 1 checks, then complete source processing, manifest/reporting, and the controlled move. Apply the shared standard route without waiting for input:

| result | Action |
|---|---|
| podcast or Tier 1 | Move to `archive` with the controlled Reader-move operation |
| other complete success | Move to `later` with the controlled Reader-move operation |
| partial, missing, error, or failed write | Do not move; keep manifest/provenance visible |

Boeken/EPUB's worden nooit automatisch gearchiveerd; routeer ze naar `later`, ook wanneer ze door
een Tier-1-filter worden geraakt. Alleen een expliciete handmatige opdracht van de gebruiker mag
een boek naar `archive` verplaatsen. Classificeer hiervoor met de canonieke `isBook`-detector in
`scripts/lib/priority-document.ts`; die herkent EPUB's en `book`/`books`-tags en behoudt de bestaande
PDF-uitzondering.

Replace Phase F's closing question with a one-line auto-action note instead of presenting choices to the user:

`↳ Autonoom: {actie} (aanbeveling: {recommendation}).`

Everything else in readwise-triage remains active:
- Former Tier 2 candidates are ordinary Later documents, never an automatic archive class.
- Konik/Karlsson have no absolute triage protection; their regular Later documents are protected by the automatic `want-to-read` priority flow.
- Paywall/Tier 1 handling uses the controlled Reader move and records its result; incomplete or failed work is not counted as successful.
- Phase H (linked articles) uses the strict target-page gate and full library/Feed/run deduplication.

## Step 3: Later review is a publication job

After the per-document enrich/triage loop has ended and the inbox documents have been routed, inspect the complete current `later` collection — not only IDs moved by this inbox run. This step is a publication job whenever semantic review is invoked. The inbox request itself is explicit authorization to publish the resulting validated review; do not ask for a second confirmation.

**Scope:** review only articles (including RSS), emails and PDFs. Never review books (EPUBs, book-tagged documents) or videos: `prepare-review` excludes them, and they never count as missing coverage or block publication.

```bash
npm run priority:judge -- prepare-review --all-later --run-dir <private-run-directory>
npm run priority:judge -- fetch-review-sources --run-dir <private-run-directory>
npm run priority:judge -- review-status --run-dir <private-run-directory>
npm run reading:profiles -- prepare --all-later --fetch-content --evidence-dir <profile-run-directory>
npm run reading:profiles -- validate --require-all-reviewed --evidence-dir <profile-run-directory>
npm run review:publish -- publish --run-dir <private-run-directory> --output-dir <isolated-output> --expected-remote <remote-main-sha>
```

For priority confidence and semantic review, follow `<repository>/docs/priority-review.md` through the canonical priority-judge skill. Reuse only current `full-source-v1` judgments; legacy semantic v2 alone is not full-source coverage. Codex reads and judges any targeted sources when semantic review is in scope. Preserve private draft attempts alongside existing accepted scores. Reuse complete reading-profile-v2 outcomes within their own scope. A fallback with operational `accepted` status never counts as semantic review coverage. The priority topic set includes philosophy. Keep evidence/source caches and manifests until the included assessments and reports finish.

### Publication gate

1. Create the runmap and both run-start config baselines before judging. Record the remote `main` SHA and the exact produced IDs; preserve unrelated local edits.
2. Before writing any accepted judgment, make the run publishable: every produced priority judgment must be current, `full-source-v1`, medium/high confidence, complete for all six topics, and accepted; every produced profile must pass the v2 schema with an explicit accepted/draft/rejected outcome. Missing or stale source coverage is a blocker, not a draft to carry toward publication.
3. Run both validators against the proposed run output. A failed validator means the semantic review is incomplete: resolve the source/review problem or stop. Do not import partial results into the active config and do not report the review as finished.
4. Run `review:publish` into an isolated output directory. Re-check the remote tip, merge only the run-produced IDs, validate the isolated configs, commit only those two config files in a clean temporary worktree, push `HEAD:main`, and verify the remote SHA after the push.
5. The final report must include the pushed commit and verified remote SHA. “Evidence prepared”, “locally imported”, or “output written” is not publication.

Do not write Reader tags, locations, notes, highlights, or active config during the review itself. The only config write is the isolated publication merge described above. Preserve unrelated remote edits and stop on same-ID conflicts. If publication cannot complete, report the run as incomplete and leave the review private; never leave a successful-looking local-only review behind.

**Geen automatische reorder:** noch deze skill, noch readwise-triage roept `readwise-priority-sync` of `readwise-reorder` aan voor nieuw naar `later` verplaatste documenten. Wil de gebruiker dat die alsnog een `lees-`/`boek-`-positie krijgen, dan is dat een losse, expliciete vervolgstap (`readwise-priority-sync`) — nooit stilzwijgend meelopen in deze pipeline.

**Autonomous removes the wait for user confirmation. It does not remove any safety check, beschermregel, or tagging rule** — those exist independent of who makes the move-decision.

## Step 4: Combined Report

After the inbox loop and Later review finish, report one summary instead of the two separate skills' own summaries:

**Inbox klaar — {n} verrijkt, {m} getriaged**
- Verrijkt: {x} met notitie, {y} overgeslagen
- Brondekking: {z}/{n} documenten volledig verwerkt; onvolledige/foutieve documenten apart gerapporteerd
- Getriaged: {a} gearchiveerd, {b} naar later, {c} shortlist, {d} must-read
- ↳ {totaal aantal links toegevoegd aan inbox over beide fases}

Both sub-skills still write their own Obsidian-lognotities (enrich log + triage log) — don't duplicate that content here, just summarize counts.

## Common Mistakes

- Asking the location question for either sub-skill — both are fixed to Reader location `new`, never ask.
- Treating "autonomous" as license to skip the source/manifest contract, paywall check, or controlled move result — only the *user-confirmation wait* is removed, nothing else.
- Presenting Phase F's normal multiple-choice question ("Archive / Later / Shortlist / ...") — replace it with the one-line auto-action note instead.
- Enriching the whole inbox before triage — finish enrichment and triage for each ID before starting the next ID, so triage sees that document's up-to-date notes/tags (e.g. `light-reading`) and confirmed write outcomes.
- Processing the Reader response order — sort every pending snapshot by `saved_at` ascending and re-sort when refreshed snapshots add IDs.
- Een document triagen zonder bevestigde brondekking en write-resultaat — een gedeeltelijke enrich is niet voldoende voor autonome verplaatsing.
- Re-adding an automatic call to `readwise-priority-sync` or `readwise-reorder` at the end of Step 2 or Step 3 — that call was deliberately removed; positioning only ever runs as an explicit, separate step the user asks for.
