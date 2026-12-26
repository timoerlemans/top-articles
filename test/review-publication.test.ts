import assert from "node:assert/strict";
import test from "node:test";

import { keepsAcceptedProfile, mergeReviewedConfig, type ReviewedConfigPublication } from "../scripts/lib/review-publication.js";

function config(items: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return { version: 1, items, ...extra };
}

const valid = (value: unknown): value is Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) { return false; }
  const items = (value as { items?: unknown }).items;
  return !!items && typeof items === "object" && !Array.isArray(items);
};

test("publication merges only run-produced IDs and preserves unrelated remote edits", () => {
  const publication: ReviewedConfigPublication = {
    name: "profiles",
    baseline: config({
      unchanged: { status: "accepted", score: 1 },
      reviewed: { status: "draft" },
    }, { activeRubric: "reading-profile-v2" }),
    remote: config({
      unchanged: { status: "accepted", score: 2 },
      reviewed: { status: "draft" },
      remoteOnly: { status: "accepted" },
    }, { activeRubric: "reading-profile-v2", unrelated: "keep" }),
    proposed: config({
      unchanged: { status: "accepted", score: 1 },
      reviewed: { status: "accepted", score: 4 },
    }, { activeRubric: "reading-profile-v2" }),
    producedIds: ["reviewed"],
    validate: valid,
  };

  const result = mergeReviewedConfig(publication);
  assert.deepEqual(result.conflicts, []);
  assert.deepEqual(result.changedIds, ["reviewed"]);
  assert.deepEqual(result.value, config({
    unchanged: { status: "accepted", score: 2 },
    reviewed: { status: "accepted", score: 4 },
    remoteOnly: { status: "accepted" },
  }, { activeRubric: "reading-profile-v2", unrelated: "keep" }));
});

test("publication rejects a concurrent edit to the same run-produced ID before writing", () => {
  const publication: ReviewedConfigPublication = {
    name: "judgments",
    baseline: config({ one: { status: "accepted", score: 1 } }),
    remote: config({ one: { status: "accepted", score: 3 } }),
    proposed: config({ one: { status: "accepted", score: 4 } }),
    producedIds: ["one"],
    validate: valid,
  };

  assert.throws(() => mergeReviewedConfig(publication), /judgments.*one|conflict/i);
});

test("publication requires valid proposed and merged config objects", () => {
  const publication: ReviewedConfigPublication = {
    name: "profiles",
    baseline: config({ one: { status: "draft" } }),
    remote: config({ one: { status: "draft" } }),
    proposed: { invalid: true },
    producedIds: ["one"],
    validate: valid,
  };

  assert.throws(() => mergeReviewedConfig(publication), /proposed|valid/i);
});

const profile = (status: string, overrides: Record<string, unknown> = {}) => ({
  status, rubricVersion: "reading-profile-v2", sourceFingerprint: "source", preferencesFingerprint: "preferences", ...overrides,
});
const profilePublication = (before: unknown, next: unknown): ReviewedConfigPublication => ({
  name: "profiles",
  baseline: config({ one: before }),
  remote: config({ one: before }),
  proposed: config({ one: next }),
  producedIds: ["one"],
  validate: valid,
  keepsCurrent: keepsAcceptedProfile,
});

test("publication keeps an accepted profile when a run only yields a draft for the same source", () => {
  const accepted = profile("accepted", { traits: { effort: 1 } });
  const result = mergeReviewedConfig(profilePublication(accepted, profile("draft")));
  assert.deepEqual(result.value, config({ one: accepted }));
  assert.deepEqual(result.changedIds, []);
  assert.deepEqual(result.retainedIds, ["one"]);
});

test("publication still replaces an accepted profile when its basis changed or a real verdict arrives", () => {
  const accepted = profile("accepted");
  for (const next of [
    profile("draft", { sourceFingerprint: "changed" }),
    profile("draft", { preferencesFingerprint: "changed" }),
    profile("draft", { rubricVersion: "reading-profile-v3" }),
    profile("rejected"),
    profile("accepted", { traits: { effort: 2 } }),
  ]) {
    const result = mergeReviewedConfig(profilePublication(accepted, next));
    assert.deepEqual(result.value, config({ one: next }));
    assert.deepEqual(result.retainedIds, []);
  }
});
