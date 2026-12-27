#!/usr/bin/env node
// Verstuurt bij iedere run het leesmenu van de dag. Zonder bruikbaar hoofdgerecht valt de mail
// terug op één willekeurig kort artikel uit een willekeurig gekozen kerninteresse.

import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { z } from "zod";

import { buildCoreInterestEmail, CORE_INTEREST_LABELS, coreInterestRandomFor, selectCoreInterestArticle } from "./lib/core-interest-email.js";
import type { CoreInterestCandidate, CoreInterestPriorityWeights } from "./lib/core-interest-email.js";
import { buildReadingMenuEmail, planDailyMenu } from "./lib/reading-menu-email.js";
import { pickCleanUpArticles } from "./lib/clean-up.js";
import { loadLaterDocuments, pickStartedArticles } from "./lib/continue-reading.js";
import { createReadwiseRequester } from "./lib/readwise-request.js";
import { parseTopArticlePriority, parseTopArticles } from "../src/types/browser-data.js";
import { DIRECT_DOMAIN_TAGS } from "./lib/priority-document.js";
import type { DirectDomain } from "./lib/priority-document.js";
import { resendEmailResponseSchema } from "./lib/external-schemas.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "../..");
const DATA_FILE = join(ROOT, "data", "data.js");
const PRIORITY_FILE = join(ROOT, "data", "score.js");
const TIME_ZONE = "Europe/Amsterdam";
const execFileAsync = promisify(execFile);
const runReadwise = createReadwiseRequester({
  exec: (commandArgs) => execFileAsync("readwise", commandArgs, { maxBuffer: 16 * 1024 * 1024, timeout: 60_000 }),
});

const directDomainSchema = z.enum(Object.keys(DIRECT_DOMAIN_TAGS) as [DirectDomain, ...DirectDomain[]]);
const articleSchema = z.object({
  id: z.string(),
  title: z.string(),
  readwiseUrl: z.url().nullable(),
  whyRead: z.string().nullable(),
  readingMinutes: z.number().nullable(),
  savedDate: z.string().nullable(),
  coreInterests: z.array(directDomainSchema),
});
const dataSchema = z.object({
  generatedAt: z.iso.datetime(),
  catalog: z.object({ items: z.array(articleSchema) }),
});
const coreInterestPrioritySchema = z.object({
  version: z.literal(1),
  generatedAt: z.string(),
  order: z.array(directDomainSchema),
  weights: z.record(z.string(), z.number()),
  entries: z.array(z.object({
    interest: directDomainSchema,
    label: z.string(),
    rank: z.number().int(),
    weight: z.number().int().positive(),
    source: z.enum(["manual", "derived"]),
    evidenceDocumentCount: z.number().int().nonnegative(),
    evidenceScore: z.number().int(),
  })),
});
const prioritySchema = z.object({
  generatedAt: z.string(),
  model: z.literal("readwise-priority-v8"),
  scope: z.literal("later"),
  coreInterestPriority: coreInterestPrioritySchema,
  items: z.record(z.string(), z.object({
    score: z.number(),
    actualPositions: z.record(z.string(), z.number()),
    coreInterestMatches: z.array(z.object({
      interest: directDomainSchema,
      weight: z.number().int().positive(),
      qualityScore: z.number(),
      evidence: z.array(z.object({
        kind: z.enum(["readwise-tag", "semantic-signal"]),
        source: z.string().min(1),
        label: z.string().min(1),
      })),
    })),
  })),
});

async function loadGenerated(path: string, globalName: string): Promise<unknown> {
  const raw = await readFile(path, "utf8");
  const match = raw.match(new RegExp(`${globalName}\\s*=\\s*(\\{[\\s\\S]*\\});?\\s*$`));
  if (!match?.[1]) {
    throw new Error(`Kon ${globalName} niet vinden in ${path}`);
  }
  return JSON.parse(match[1]);
}

function dateLabel(date: Date): string {
  return new Intl.DateTimeFormat("nl-NL", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function menuDateLabel(date: Date): string {
  return new Intl.DateTimeFormat("nl-NL", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long" }).format(date);
}

interface MailSettings { apiKey: string; from: string; to: string; }

function readMailSettings(): MailSettings {
  const required = (name: string): string => {
    const value = process.env[name];
    if (!value) { throw new Error(`${name} ontbreekt`); }
    return value;
  };
  return { apiKey: required("RESEND_API_KEY"), from: required("MAIL_FROM"), to: required("MAIL_TO") };
}

async function sendEmail({ apiKey, from, to }: MailSettings, { subject, html, text }: { subject: string; html: string; text: string }): Promise<void> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to, subject, html, text }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend gaf ${String(response.status)}: ${body}`);
  }
  resendEmailResponseSchema.parse(await response.json());
}

async function main(): Promise<void> {
  const now = new Date();
  const mailSettings = readMailSettings();

  const [rawData, rawPriority] = await Promise.all([
    loadGenerated(DATA_FILE, "window.TOP_ARTICLES"),
    loadGenerated(PRIORITY_FILE, "window.TOP_ARTICLE_PRIORITY"),
  ]);
  const articles = parseTopArticles(rawData);
  const scores = parseTopArticlePriority(rawPriority)?.items ?? {};
  const menu = articles?.readingMenu
    ? planDailyMenu({
      catalog: articles.catalog.items,
      profiles: articles.readingMenu.profiles,
      scores,
      readIds: [],
    }, now)
    : [];
  if (menu.some(({ course }) => course === "hoofdgerecht")) {
    const menuIds = menu.map(({ item }) => item.id);
    const later = await loadLaterDocuments(runReadwise);
    if (later === null) { console.warn("Later niet beschikbaar; de mail gaat zonder \"Verder lezen\" en opruimlijst."); }
    await sendEmail(mailSettings, buildReadingMenuEmail(menu, menuDateLabel(now), {
      started: pickStartedArticles(later ?? [], now, menuIds),
      cleanUp: pickCleanUpArticles(later ?? [], scores, now, menuIds),
    }));
    console.log(`Leesmenu verstuurd met ${String(menu.length)} gangen.`);
    return;
  }
  console.warn("Geen bruikbaar leesmenu; de mail valt terug op één kerninteresse-artikel.");

  const data = dataSchema.parse(rawData);
  const priority = prioritySchema.parse(rawPriority);
  const coreInterestPriority: CoreInterestPriorityWeights = {
    order: priority.coreInterestPriority.order,
    weights: priority.coreInterestPriority.weights,
  };
  const candidates: CoreInterestCandidate[] = data.catalog.items.flatMap((article) => {
    const itemPriority = priority.items[article.id];
    const score = itemPriority?.score;
    if (article.readwiseUrl === null || itemPriority === undefined || score === undefined) {
      return [];
    }
    return [{
      article: {
        id: article.id,
        title: article.title,
        readwiseUrl: article.readwiseUrl,
        whyRead: article.whyRead,
        readingMinutes: article.readingMinutes,
        savedDate: article.savedDate,
        coreInterests: itemPriority.coreInterestMatches.map(({ interest }) => interest),
      },
      priority: {
        score,
        actualPositions: itemPriority.actualPositions,
      },
    }];
  });
  const selected = selectCoreInterestArticle(candidates, coreInterestRandomFor(now), coreInterestPriority);
  if (!selected) {
    console.log("Geen geschikt kerninteresse-artikel gevonden — geen mail verstuurd.");
    return;
  }

  const email = buildCoreInterestEmail(selected, dateLabel(now));
  await sendEmail(mailSettings, email);
  console.log(`Mail verstuurd: ${CORE_INTEREST_LABELS[selected.interest]} · ${selected.tag} — ${selected.article.title}`);
}

main().catch((error: unknown) => {
  console.error("Versturen mislukt:", error);
  process.exit(1);
});
