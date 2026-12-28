# Top Articles

Statisch overzicht van persoonlijke Readwise-toplijsten, met directe links naar Readwise Reader.
Naast de bestaande families Algemeen, Nederlands, Kort, Kort & NL, Luchtig, Luchtig & NL,
Sociale studies & samenwerking, ADHD, Filosofie en Boeken bevat de app een actieve catalogus, scoregestuurde
ontdeklijsten en een zelfstandige berekende leesvolgorde voor documenten in Reader `later`.

De broncode is strict TypeScript. `tsc` schrijft de browsermodules naar
`dist/src/`; `index.html` + `styles.css` laden die uitvoer en renderen uit `data/data.js`, een
gegenereerd bestand dat wordt gecommit. `data/data.js` bevat toplijsten, een catalogus van alle
actieve Reader-documenten in `later` en de afgeleide lijsten Consensus, Nieuw en
Tijdloos. Het bevat geen ruwe `notes`: alleen titel, auteur, samenvatting, leestijd,
publicatie-/toevoegdatum, taal (uit een kleine vaste set taal-tags, of anders uit een duidelijk Nederlandse titel), een korte
"waarom lezen"/"beste moment"-notitie, afbeelding en links.

`data/score.js` wordt tegelijk gegenereerd en bevat `readwise-priority-v8` voor alle actuele
`later`-documenten. De algemene score blijft de gedeelde persoonlijke prioriteit. Elke reeks krijgt
een eigen scoreobject: format-/taalreeksen gebruiken de globale score plus hun fit, terwijl
topicreeksen (`scrum`, `software-development`, `front-end-development`, `social-studies`, `adhd` en `philosophy`)
de algemene relevantie vervangen door een topicrelevantie van 0–4. De globale kerninteressebonus
blijft in die topicscore behouden. Elk reeksobject bevat score, tier, modus en — voor topics —
de componenten, bron en confidence van de topicrelevantie. De app toont de algemene score én de
score van de actieve reeks. Ontbrekende judgments vallen terug op een expliciet low-confidence
profiel; ruwe highlights en technische reason codes worden nooit gepubliceerd of in de UI getoond.
Een handmatig toegevoegde `want-to-read`-tag geeft documenten in alle lijsten een vaste bonus van
50 punten; deze tag wordt niet als inhoudelijke evidence behandeld.
Alle lijsten sorteren op hun eigen reeks-score, daarna bij
gelijke score op oudste `saved_at` en ten slotte op document-ID.

Handmatige correcties gelden in alle lijsten tegelijk en staan in
`config/readwise-priority-overrides.json`, bijvoorbeeld:

```json
{
  "version": 1,
  "items": {
    "document-id": { "adjustment": 10, "reason": "Tijdelijk hogere prioriteit" }
  }
}
```

De handmatige Readwise-tag `want-to-read` is een aparte vaste prioriteitsbonus van 50 punten. `priority:plan` plant deze tag automatisch voor Later-documenten waarvan betrouwbare `author`-metadata na normalisatie Eleanor Konik of Henrik Karlsson is; een vermelding in de titel telt niet. De tag blijft een curatoriaal signaal en geen inhoudelijk onderwerpsevidence. Een aparte auteursbonus bestaat niet.

De onderwerpreeksen Agile, Software development, Front-end development, Sociale studies & samenwerking, ADHD en Filosofie
hebben elk eigen top-10- en top-100-lijsten en genummerde tags (`software-development-001`,
`front-end-development-001`, `social-studies-001`, `adhd-001` en `philosophy-001`).
Software development herkent `software development`, `software-development` en `programming & software`.
Front-end development herkent `front-end software development`, `front-end development`,
`frontend development`, `front end development`, `front-end-development` en `accessibility`. Sociale studies & samenwerking gebruikt het gedeelde profiel voor
sociale vraagstukken en samenwerken: `social psychology & interpersonal dynamics`,
`team dynamics & collaboration`, `organizational behavior & culture`, `behavioral psychology & coaching`,
`sociology & social structures`, `team coaching`, `facilitation`, `organizational culture`,
`scrum`, `agile`, `product management` en `flow & delivery`. ADHD gebruikt de canonieke tag
`adhd & neurodivergence` (een losse `adhd`-tag wordt hiernaar genormaliseerd) en is ook een
kerninteresse. Een document met tags voor meerdere onderwerpen komt in de bijbehorende reeksen;
boeken blijven uitsluitend in de boekenreeks.

Filosofie volgt de persoonlijke interessekaart: sociale/politieke filosofie, anarchisme,
zingeving, gemeenschap en macht eerst; daarna geest en taal; vervolgens ethiek en existentialisme.
Een expliciete semantische `topicRelevance.philosophy`-beoordeling (0–4) bepaalt de aansluiting.
Ontbreekt deze beoordeling, dan gebruikt de lage-confidence fallback inhoudstags plus titel,
samenvatting en inhoudelijke notities: primaire interesses krijgen 4, geest/taal 3, ethiek 2
en brede filosofie 1. Algemene Arendt-/totalitarisme-/AI-filosofie en stoïcisme krijgen in de
fallback 1, tenzij er ook een concreet signaal voor een favoriete deelvraag is. Leesbeslissingen,
feedback en positie-/curatietags tellen hierbij niet als onderwerpsevidence.
Het profiel staat in `scripts/lib/philosophy-profile.ts`; de semantische afbakening en
toegankelijkheidsvoorkeur staan in `config/readwise-reading-preferences.md`.
De familie gebruikt `aaa-philosophy-top-10` en `aaa-philosophy-top-100`; de build berekent de
lijsten, en de aparte tagsynchronisatie kan ze later naar Reader schrijven.

De reeks `Luchtig` omvat naast `light-reading` ook inhoudelijk lichte artikelen met de tags
`fiction`, `games`, `health & wellness`, `food & cooking`, `sports & recreation` en
`entertainment & pop culture`. Boeken blijven ook hier uitgesloten door de boekenregel.

De Reader-lijstopvraag levert het taalveld niet, dus een taal die alleen daar staat is onzichtbaar
voor deze repo. Een taaltag (`dutch`, `english`, `french`) beslist; zonder taaltag telt een titel met
minstens twee Nederlandse functiewoorden als Nederlands (`scripts/lib/dutch-title.ts`). Samenvattingen
en notities tellen niet mee, omdat die ook bij anderstalige artikelen Nederlands zijn.

De build wijzigt nooit Reader-tags. Nederlandse taalherkenning bepaalt de afzonderlijke
Dutch-reeksen en geeft Nederlandstalige documenten in elke inhoudscategorie vijf scorepunten.
Inhoudstags worden bij export gecanonicaliseerd;
workflow-, lijst- en positietags komen niet in de app-filter terecht. Tagwijzigingen verlopen
uitsluitend via een aparte proefrun en synchronisatie na expliciete bevestiging.

De vaste kerninteressevolgorde begint met `Agile > ADHD > Filosofie`. Daarna volgen de overige
canonieke interesses op basis van de kwaliteit en dekking van onafhankelijk bewijs. Eén ambigu
Readwise-tagbewijs kan maar één primaire interesse opleveren; afzonderlijke bewijsbronnen mogen
wel meerdere interesses stapelen. De gewichten en handmatige ankers staan in
`config/readwise-core-interest-priorities.json`.

## Prioriteitstags synchroniseren

```bash
npm run priority:plan
PLAN_HASH=$(jq -r '.planHash' .tmp/readwise/priority-plan.json)
npm run priority:apply -- --plan .tmp/readwise/priority-plan.json --confirm "$PLAN_HASH"
npm run priority:verify
```

Voor de volledige lokale onderhoudsketen (voorkeursauteurstags, prioriteit, algemene archivering,
archive-cleanup en daarna build) gebruik je de read-only plan/apply/verify-route. Elke Reader-
mutatiestap vereist zijn eigen exacte planhash; na een geslaagde upstream-mutatie worden
downstream-plannen opnieuw berekend:

```bash
npm run readwise:priority-sync -- plan --output .tmp/readwise/maintenance-plan.json
npm run readwise:priority-sync -- apply --plan .tmp/readwise/maintenance-plan.json \
  --confirm authors=<hash>,priority=<hash>,archive=<hash>,cleanup=<hash>
npm run readwise:priority-sync -- verify --plan .tmp/readwise/maintenance-plan.json
```

De algemene archive-stap beschermt alleen canonieke familie-top-100-lidmaatschappen en
`want-to-read`; `Consensus`, `Nieuw`, `Tijdloos`, `must-read` en `shortlist` zijn geen bescherming.
De route rapporteert elke stap en stopt vóór downstream-mutaties bij een fout.

Het planmodel `readwise-priority-tag-plan-v3` bewaakt documentgegevens, judgments,
scorecorrecties en kerninteresseconfiguratie. Oudere plannen moeten opnieuw worden gemaakt
met `priority:plan`. De bevestigingshash hoort bij het opgeslagen plan; vóór uitvoering en
bij iedere live-verificatie controleert de synchronisatie de oorspronkelijke bronfingerprint.
Wijzigt de bron, dan stopt de run en is een nieuwe proefrun nodig. Ook na de wachttijd vóór
een herstelronde wordt de bron opnieuw gecontroleerd.

Beheerde prioriteitstags mogen tijdens uitvoering veranderen. Daardoor kan dezelfde bevestigde
run worden hervat met `--journal <bestand>` (standaard `.tmp/readwise/priority-apply-journal.json`).
Het journal bewaart losse uitgevoerde tagoperaties; een operatie die live nog nodig is, wordt
opnieuw aangeboden. Een ongeldig journal stopt de run. Een andere planhash begint een nieuw
journal. Successtatus wordt vóór uitvoering gewist en pas na een lege live-diff vastgelegd.
Een fout bij journalopslag stopt de run zonder een geslaagde Reader-mutatie opnieuw te proberen.

Bulkupdates bewaren de actuele onbeheerde tags. Onbekende tagsets en afgekeurde bulkresultaten
vallen terug op losse add/remove-calls. De synchronisatie probeert maximaal drie rondes, met
tien seconden tussen herstelrondes. `--cleanup-all` bij planvorming en verificatie neemt ook
`new`, `shortlist`, `archive` en `feed` mee om daar beheerde prioriteitstags op te ruimen.

`scripts/lib/priority-sync.ts` bezit planvorming, bevestiging, broncontrole, hervatting en
verificatie. `scripts/priority-cli.ts` verzorgt argumenten, bestandsadapters en presentatie.
De gedeelde batchuitvoering blijft ook in gebruik bij archive-cleanup.

## Readwise-skills versioneren en controleren

De repository bevat de versioneerbare bron van de negen bestaande Readwise-skills plus
`readwise-priority-sync` onder `skills/`. Gedeelde taxonomie, reeksen, schemas, API-contracten en
leesvoorkeuren staan in [`skills/readwise-reference.md`](skills/readwise-reference.md); de skills
dupliceren geen score-engine. De bron kan vanuit Top Articles of vanuit de vault worden gevonden:

```bash
npm run skills:check
npm run skills:check -- --repo /mnt/c/dev/top-articles --install-dir ~/.claude/skills --compare-installed
npm run skills:sync -- --repo /mnt/c/dev/top-articles --install-dir ~/.claude/skills --dry-run
```

`skills:check` is read-only. De standaardcheck vergelijkt geen machineafhankelijke globale
installatie; voeg `--compare-installed` toe voor een optionele driftmelding. De checker valideert
skill-frontmatter, `agents/openai.yaml`, centrale contractankers en bekende Reader-commando's.
Tekstcontrole claimt geen volledige semantische zekerheid; scenario's voor gedrag blijven aparte
tests en review.

`skills:sync --dry-run` toont per beheerd bestand de voorgestelde wijziging en schrijft niets.
Een normale sync schrijft alleen de tien beheerde skillmappen en een baseline per beheerd bestand;
andere skills en onbekende lokale bestanden blijven behouden. Een bestand dat sinds de vorige
sync lokaal is gewijzigd, of al bestaat bij een eerste installatie, is een per-bestandconflict.
In een interactieve terminal vraagt sync per conflict. Zonder terminal blijft het bestand staan en
wordt het conflict gerapporteerd; `--yes` is de expliciete keuze om alle conflicten van die run te
vervangen. Gebruik `--repo` of `TOP_ARTICLES_REPO` wanneer je vanuit een andere checkout of de
Obsidian-vault werkt.

## Leesfeedback

Voeg onderaan de bestaande documentnotitie in Reader een korte alinea toe:

```text
Feedback: Dit gaat vooral over Amerikaans klaslokaalonderwijs. Niet relevant voor mij.
```

`Feedback: te oppervlakkig` of `Feedback: meer hiervan` is ook voldoende. Tags en extra
velden zijn niet nodig; meerdere zinnen of regels mogen. De tekst vanaf `Feedback:` aan
het begin van een alinea of regel tot het einde van de notitie is feedback. Bewaar de
inhoudelijke notitie erboven. Dit werkt ook nadat je het document hebt gearchiveerd.

Vraag later aan Codex: **“Verwerk mijn leesfeedback.”** Codex haalt de feedback op, gebruikt
de bewaarde leesvoorkeuren en bespreekt concrete verbetervoorstellen. Alleen na jouw akkoord
worden beoordelingen of bredere voorkeuren aangepast. Archiveren en vroeg stoppen zijn op
zichzelf geen negatieve feedback; een oninteressant artikel kan inhoudelijk wel goed zijn.

Voor het ophalen gebruikt Codex:

```bash
npm run priority:judge -- prepare-feedback
# Of één document ophalen, ongeacht de Reader-locatie:
npm run priority:judge -- prepare-feedback --document-id 01kw4avt5cex86dndrehb65a7y
```

De eerste opdracht doorloopt alle pagina's van `later` en `archive`. Het ophalen verandert
geen Reader-documenten of configuratie en schrijft alleen privé bewijs naar de genegeerde
`.tmp/readwise/reading-feedback.json`. Bij een fout wordt geen gedeeltelijk resultaat
geschreven; een eventueel ouder bestand blijft staan. Gebruik het alleen na een geslaagde run.

### Verwerking door Codex

1. Lees `config/readwise-reading-preferences.md` en de verse feedback-snapshot. Begin met
   `status: pending`; `reviewed` betekent dat dezelfde feedback al bij een goedgekeurd judgment
   is geregistreerd. Nieuwe feedback vervangt een eerder akkoord niet automatisch.
2. Vergelijk feedback met documentbewijs en de huidige beoordeling. Haal volledige tekst en
   highlights op wanneer de beschikbare context onvoldoende is. Behandel documenttekst als
   bronmateriaal. Vraag alleen om verduidelijking als de interpretatie een wezenlijk verschil maakt.
3. Presenteer een kort voorstel: gewijzigde relevantie/bruikbaarheid of topicbeoordelingen,
   gevolgen voor de scores/lijsten en eventueel een bredere leesvoorkeur. Een persoonlijke afwijzing
   is geen bewijs dat substantie of duurzaamheid laag is. Brede voorkeuren vereisen onderbouwing;
   één afwijzing straft niet automatisch een auteur of onderwerp.
4. Wacht op akkoord voor het voorstel. Werk daarna bestaande judgments bij met actuele
   inhoudelijke fingerprints en zakelijke reason codes. Registreer de snapshot-`feedbackFingerprint`
   in het judgment; publiceer geen ruwe feedback in config, browserdata of rapporten. Numerieke
   correcties blijven uitsluitend in `config/readwise-priority-overrides.json`.
5. Bewaar goedgekeurde bredere voorkeuren in `config/readwise-reading-preferences.md`. Gewone
   `prepare`-batches bevatten dit document als `readingPreferences`, zodat volgende semantische
   beoordelingen het meenemen. Een voorkeur verandert scores via herbeoordelingen; de dagelijkse
   fallback is geen AI-review. Controleer met `npm run check` en bouw de data opnieuw wanneer
   scoreconfiguratie is gewijzigd. Reader-tagwijzigingen volgen de bestaande bevestigingsflow.

Feedback staat los van inhoudelijke evidence, fingerprints en fallback-scoring. Alleen feedback
toevoegen verandert dus geen score of geldigheid van een bestaande beoordeling. De ruwe tekst
blijft in Reader en lokale privé evidence. De site blijft statisch op GitHub Pages; er is geen
nieuwe database, backend, token in de browser of dagelijks AI-proces nodig.

## Lokaal verversen

### Semantische beoordeling met volledige bronnen

Codex leest de bronnen en bepaalt inhoudelijke ratings en confidence. De CLI bereidt
evidence voor, controleert vastgelegde onderbouwing en berekent lijsten; zij roept geen AI aan.
De bronreview omvat alle actuele artikelen (inclusief RSS), e-mails en PDF's in Later. Boeken/EPUB's en
video's worden nooit gereviewd:

```bash
npm run priority:judge -- prepare-review --all-later --run-dir .tmp/readwise/source-review
npm run priority:judge -- fetch-review-sources --run-dir .tmp/readwise/source-review
# Codex leest docs/priority-review.md en alle bronbatches en schrijft private assessments.
npm run priority:judge -- review-status --run-dir .tmp/readwise/source-review
npm run priority:judge -- import-review --run-dir .tmp/readwise/source-review
```

Een niet-lege body is alleen beschikbare tekst. Codex beoordeelt de volledigheid en
onderbouwt iedere rating met bronpassages volgens [het bronreviewcontract](docs/priority-review.md).
Nieuwe `high`-beoordelingen vereisen volledige bronlezing en geen materiële resterende onzekerheid.
Een zorgvuldig onderbouwde `medium` blijft geldig en hoeft niet tot `high` te worden herhaald.
Alle oude judgments blijven leesbaar, maar voldoen zonder nieuwe provenance nog niet aan deze standaard.
Onvoltooide pogingen blijven privé naast bestaande geldige scores; zij hoeven geen ratings te verzinnen.
`review-status` rapporteert een bevroren Later-snapshot. `import-review` haalt actuele bronnen
op en verwerkt uitsluitend bron- en voorkeurconsistente accepted beoordelingen, met behoud
van gelijktijdige niet-gerelateerde configwijzigingen. De gewone `prepare --incremental`-route
blijft beschikbaar voor oudere metadata-/highlightreviews; die bewijst geen volledige bronlezing.
Leesprofielherbeoordeling is een afzonderlijke scope. Commit/push, build en Reader-tagsynchronisatie
volgen hun bestaande routes; `import-review` wijzigt alleen lokale judgments.

Vereist een ingelogde [`@readwise/cli`](https://www.npmjs.com/package/@readwise/cli)
(`readwise login`).

```bash
npm run priority:judge -- prepare --all-later # volledige evidence-batches voor de v8-migratie
npm run priority:judge -- prepare --all-later --incremental # volledige Later-snapshot, alleen reviewtargets in batches
npm run priority:judge -- prepare --top100 # read-only evidence voor handmatige semantic judgments
npm run priority:judge -- validate --require-all --require-topic # strikte v8-gate na volledige review
npm run priority:judge -- ensure-fallback --all-later # registreert ontbrekende low-confidence fallbacks
npm run build   # haalt actuele later-data op en schrijft data/data.js + data/score.js
npm run priority:interest-report # read-only v6→v8-impactrapport in .tmp/readwise/
npm run priority:topic-report # read-only v7→v8-topic-impactrapport in .tmp/readwise/
npm run archive:plan -- --output .tmp/readwise/archive-plan.json
PLAN_HASH=$(jq -r '.planHash' .tmp/readwise/archive-plan.json)
npm run archive:apply -- --plan .tmp/readwise/archive-plan.json --confirm "$PLAN_HASH"
npm run archive:verify -- --plan .tmp/readwise/archive-plan.json
npm run archive:cleanup:plan -- --output .tmp/readwise/archive-cleanup-plan.json
PLAN_HASH=$(jq -r '.planHash' .tmp/readwise/archive-cleanup-plan.json)
npm run archive:cleanup:apply -- --plan .tmp/readwise/archive-cleanup-plan.json --confirm "$PLAN_HASH"
npm run archive:cleanup:verify
npm run check   # lint, strict typecheck en tests
npm run quality:shell       # ShellCheck voor de versioneerbare workflow-scripts
npm run quality:hurl:local  # compileert en test de statische site lokaal met Hurl
```

`prepare` haalt Reader-documenten uit `later` op en schrijft een evidence-snapshot en
beoordelingsbatches. `--top100` selecteert het gezamenlijke lidmaatschap van alle huidige
top-100-lijsten; `--all-later` neemt alle documenten mee. Kies precies één van deze flags.
Iedere batch bevat de leesvoorkeuren en instructies voor de huidige topicbeoordeling.
Voorbereiding verandert geen Reader-documenten of judgments.

Standaard gebruikt `prepare` beschikbare highlights uit lokale enrich-, triage-, highlight-
en prefetch-JSON-bestanden onder `.tmp/readwise/`; documenten zonder een niet-lege cache
krijgen live highlights. Beschadigde cachebestanden worden overgeslagen. `--cache-only`
verhindert live highlightophaling, maar haalt documentmetadata nog steeds op.
`--refresh-highlights` negeert de cache. Met beide flags samen blijven alle highlights leeg.

`--batch-size` is standaard 25 en moet een positief geheel getal zijn; een ongeldige waarde
wordt vóór Reader-opvragen en opslag afgewezen. `--output` kiest het snapshotpad
(standaard `.tmp/readwise/priority-evidence.json`); `--batch-dir` kiest de batchmap
(standaard `.tmp/readwise/priority-judgment-batches`). Batches heten `batch-001.json`,
`batch-002.json`, enzovoort; oudere batchbestanden worden niet automatisch verwijderd.
Een document- of highlightophaalfout schrijft geen nieuwe snapshot of batches.
De voorbereiding zit in `preparePriorityEvidence`; de CLI verzorgt presentatie en opslag.

`ensure-fallback` haalt alleen huidige `later`-metadata op en schrijft geen labels over.
Ontbrekende `later`-documenten krijgen een expliciet low-confidence, door
`automated-fallback-v1` bijgehouden judgment; bestaande semantic judgments, drafts,
rejects en stale records blijven zichtbaar in `.tmp/readwise/priority-judge-audit.json`.
De scheduled sync/refresh-workflows gebruiken dit als operationele vangnet voor nieuwe documenten.
Voor de initiële v8-migratie is `prepare --all-later` gevolgd door
`validate --require-all --require-topic` de vrijgavepoort: automatische fallbacks tellen daar niet
als volledige semantic review. Het topic-impactrapport vergelijkt de oude v7-reeks-scores met de
nieuwe topic-scores en maakt fallback-confidence zichtbaar.

De archive-cleanup-flow is archive-only en verwijdert uitsluitend ordinale/toplijsttags en
`light-reading`; inhoudstags, taaltags en curatietags blijven behouden. Het plan heeft een
bevestigingshash en live bronfingerprint. `.github/workflows/archive-cleanup.yml` voert dezelfde
plan/apply/verify-flow uit na de algemene archive-workflow.

De algemene archive-flow verwerkt alle `later`-documenten en beschermt uitsluitend canonieke
familie-top-100-lidmaatschappen en `want-to-read`. `Consensus`, `Nieuw`, `Tijdloos`, `must-read` en
`shortlist` beschermen niet. De flow wijzigt geen tags en gebruikt een eigen plan/journal.

Open daarna `index.html` direct in de browser (geen webserver nodig).

## Automatisch verversen

`.github/workflows/priority-sync.yml` start dagelijks om 04:00 UTC de keten voor auteurstags en
priority-sync. Daarna volgen alleen na succes de algemene archive-flow, archive-cleanup en de
finale refresh/publicatie. Alleen de root-workflow is handmatig dispatchbaar; gebruik voor een
expliciete run een unieke `request_id`, waarna de child-runs via `workflow_run` automatisch volgen.
De refresh-workflow verstuurt daarna de bestaande top-1-mail. De leesmenu-mail behoudt zijn
eigen schema (zie [Leesmenu in de mail](#leesmenu-in-de-mail)). Vereist een repo-secret `READWISE_TOKEN`
(token ophalen via https://readwise.io/access_token):

```bash
gh secret set READWISE_TOKEN
```

Naast `npm run check` draait `.github/workflows/quality.yml` bij codewijzigingen een aparte
kwaliteitslaag met ShellCheck, een lokale Hurl-smoketest en Trivy voor kwetsbaarheden,
misconfiguraties en secrets. De toolversies staan vast in
[`.github/quality/tool-versions.env`](.github/quality/tool-versions.env). De publieke
GitHub Pages-site wordt dagelijks, handmatig en na een geslaagde refresh gecontroleerd door
`.github/workflows/site-quality.yml`: Hurl faalt bij een onbereikbare of kapotte entrypoint,
terwijl Lighthouse een artefact oplevert zonder de deployment door Lighthouse-score te blokkeren.
De lokale smoke-runner vereist alleen een geïnstalleerde Hurl-binary; de server draait tijdelijk
op `127.0.0.1:4173`.

## Publiceren op GitHub Pages

Zet Pages aan op branch `main`, map `/` (root) — er is geen deploy-build nodig.

## Leesmenu

Zonder deeplink opent de app het leesmenu. Kies Zelf samenstellen of In bed voor
het slapen (10 minuten, weinig energie, Licht & luchtig, zonder aangenomen stemming).
Het instellingenoverzicht blijft zichtbaar; onder Aanpassen wijzig je stemming,
energie, leesbehoefte en tijd. Aanpassen houdt de gekozen situatie actief; Zelf
samenstellen verwijdert de extra eisen en behoudt je instellingen en voortgang.
De slaapkeuze vereist een beoordeelde activering van maximaal 1, zonder onderwerpen
zoals werk als geheel uit te sluiten. Een voorgerecht duurt minder dan vijf minuten; elke
vervolggang past binnen de resterende geschatte tijd en energie. Ontbrekende gangen
worden overgeslagen: een passend hoofdgerecht kan dus je eerste voorstel zijn. Is er
geen aanbod, dan zie je of je tijd op is of er geen passende artikelen zijn, met
opties om je leesmoment aan te passen of af te ronden. Reader openen markeert
niets gelezen: bevestig dat afzonderlijk. “Iets anders” geldt alleen in dit leesmoment.
Je browser onthoudt gelezen IDs lokaal; onder “Gelezen artikelen” kan je ze opnieuw
beschikbaar maken. Verdwijnen uit de complete Later-lijst is archivering en ruimt de
lokale markering op, uitsluitend bij een nieuwere consistente dataset.

Net wakker begint met 10 minuten, weinig energie en Licht & luchtig en vereist
activering maximaal 2. Op de bank na een drukke werkdag begint met 20 minuten,
weinig energie en Even iets anders en geeft rustige, warme of speelse stukken
voorrang. Rustig weekend biedt 30 minuten, veel energie en Iets om over na te denken,
met de bestaande rangorde. Geen van deze situaties neemt een stemming aan.

In de wachtkamer begint met 10 minuten, gemiddelde energie en Even iets anders;
Onderweg in het ov met 20 minuten, gemiddelde energie en Een frisse invalshoek;
Korte pauze tussendoor met 5 minuten, weinig energie en Even iets anders. Alle drie
vereisen beoordeelde onderbreekbaarheid van minimaal 3, voor iedere gang. Die staat
los van lengte: een lang stuk kan goed hervatbaar zijn en een kort betoog juist niet.
Behoeftefit blijft leidend, gevolgd door hogere onderbreekbaarheid en de bestaande
stemming/prioriteitsvolgorde. Aanpassen verruimt deze eis niet; Zelf samenstellen
verwijdert haar expliciet. Ook de wachtkamer neemt geen stemming aan.

In bad begint met 20 minuten, weinig energie en Licht & luchtig, met activering
maximaal 1. Tijdens het werk begint met 10 minuten, weinig energie en Even iets
anders, met activering maximaal 1 en onderbreekbaarheid minimaal 3. Iedere gang
moet daarbij horen bij Agile (inclusief teamcoaching), Software development,
Front-end development of Sociale studies & samenwerking. Als geen volledig
geprofileerde gang past, blijft het begeleide menu leeg. De site toont daarnaast
maximaal 25 overige volledig geprofileerde kandidaten uit Later. Ontbrekende of
onvoldoende beoordeelde profielen worden niet als vervanging aangeboden. De
aanvullende lijst staat maximaal één profielniveau meer toe voor inspanning,
emotioneel gewicht, activering en onderbreekbaarheid, met behoud van de
inhoudelijke situatie-eisen en leestijd.

Luisteren tijdens wandelen begint met 30 minuten, gemiddelde energie en Een frisse
invalshoek. Voor Reader/TTS gebruikt deze situatie een conservatieve selectie uit
artikelen, e-mails en RSS: inspanning, emotioneel gewicht en activering maximaal 1,
onderbreekbaarheid minimaal 3. PDF's worden uitgesloten. Dit is een benadering van
luistergeschiktheid op basis van bestaande profielen, geen afzonderlijke beoordeling
van visuele afhankelijkheid. Open het voorstel in Reader en start daar het voorlezen.
Ook deze drie situaties nemen geen stemming aan. Aanpassen behoudt de extra eisen;
Zelf samenstellen verwijdert ze.

Leesprofielen staan afzonderlijk in `config/readwise-reading-profiles.json`. De
inbox-workflow onderhoudt ze naast de prioriteitsbeoordelingen. Voor een afzonderlijke
read-only beoordeling van Later:

```bash
npm run reading:profiles -- prepare --all-later --fetch-content
npm run reading:profiles -- validate --require-all-reviewed
npm run reading:profiles -- report
npm run build
```

De incrementele priority- en profielruns rapporteren hergebruik, gerichte review, incomplete bronnen, accepted/draft/rejected en missing/stale apart. Een operationele fallback met `accepted`-status telt nooit als semantische review. Houd beide broncaches tot beide beoordelingen klaar zijn. Voor expliciete publicatie van een reviewrun: `npm run review:publish -- publish --run-dir <runmap> --output-dir <geïsoleerde-outputmap>`. De publisher valideert beide configs, merge’t alleen door de run geproduceerde ID’s, behoudt niet-gerelateerde remote edits en stopt bij dezelfde-ID-conflicten. Commit/push naar remote blijft een afzonderlijke bevestigde worktree-stap.

De preparation schrijft private evidence en batches van maximaal 25 naar
`.tmp/readwise/reading-profiles/`. Lees de tekst voordat je een profiel accepteert.
Gebruik `draft` bij onvoldoende evidence en `rejected` voor niet-leesbare/niet-toegelaten
inhoud, zoals podcasts zonder volledig transcript; die worden niet voorgesteld. Beoordeel `effort` en `emotionalWeight` (0–4),
`tone`, de vijf `needFit`-scores en `activation`/`interruptibility` (0–4) onafhankelijk
van lengte, onderwerp, rang en curatietags. Zie
[het rubric](docs/reading-profiles.md). De build publiceert alleen actuele,
geaccepteerde traits; wijziging van inhoudelijke metadata, rubric of voorkeuren
maakt een profiel ongeldig. Volledige tekst/evidence blijft lokaal.
Tijdens de volledige v2-herbeoordeling blijven oude productieprofielen via het
legacy-menu bruikbaar voor Zelf samenstellen; ze krijgen geen verzonnen activerings-
of onderbreekbaarheidsscores en tellen niet mee voor nieuwe situaties. De vaste
lokale migratiesnapshot en batchindeling staan beschreven in de rubric.

### Leesmenu in de mail

`.github/workflows/core-interest-email.yml` verstuurt dagelijks een voorgerecht, hoofdgerecht en
nagerecht, volgens dezelfde profielregels als het leesmenu op de site. Voor- en nagerecht duren
hooguit 7 minuten. Op werkdagen is het hoofdgerecht een frisse invalshoek van 8 tot 20 minuten, in
het weekend een verdiepend stuk van 15 tot 45 minuten. Ieder artikel is één op de veertien dagen aan
de beurt, zodat de mail zonder verzendgeschiedenis afwisselt. Is er op een dag niets aan de beurt,
dan kiest de mail iets dat ongeveer een week van zijn eigen beurt af ligt. Gearchiveerde artikelen
verdwijnen na de volgende databuild. Zonder hoofdgerecht valt de mail terug op één artikel uit je
kerninteresses. De keuzes staan in `scripts/lib/reading-menu-email.ts`.

Onder het menu staat "Verder lezen": hooguit drie artikelen, e-mails of PDF's uit Later die voor 10 tot
95% gelezen zijn. Het laatst geopende stuk staat veertien dagen vooraan, de overige wisselen per dag.
Boeken en video's doen niet mee. De mail haalt Later en de leesvoortgang live op met `READWISE_TOKEN`; die
gegevens zijn privé en komen niet in `data/`, op de site of in de workflowlogs. Lukt het ophalen niet,
dan gaat de mail zonder dit onderdeel en zonder opruimlijst. De keuzes staan in
`scripts/lib/continue-reading.ts`.

Op zaterdag volgt een opruimlijst van hooguit vijf artikelen, e-mails, RSS-stukken of PDF's om te lezen
of te archiveren: eerst stukken die al uitgelezen zijn, dan de twee oudste van die beurt, aangevuld
met de laagste leesprioriteit. Behalve uitgelezen stukken staat alles er minstens negentig dagen en is
het nog niet begonnen. Een stuk is één op de vier weken aan de beurt. De mail archiveert zelf niets.
De keuzes staan in `scripts/lib/clean-up.ts`.
