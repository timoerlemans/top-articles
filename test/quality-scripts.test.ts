import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import test from "node:test";
import assert from "node:assert/strict";

const execFileAsync = promisify(execFile);
const repositoryRoot = process.cwd();
const scriptsRoot = resolve(repositoryRoot, ".github/scripts");

test("resolve-parent-context writes validated GitHub outputs", async () => {
  const directory = await mkdtemp(join(tmpdir(), "top-articles-quality-"));
  const chainFile = join(directory, "maintenance-run.json");
  const outputFile = join(directory, "github-output");
  await writeFile(chainFile, JSON.stringify({ finalSha: "a".repeat(40), branch: "main" }));

  await execFileAsync("bash", [join(scriptsRoot, "resolve-parent-context.sh"), chainFile], {
    cwd: repositoryRoot,
    env: { ...process.env, GITHUB_OUTPUT: outputFile },
  });

  assert.equal(await readFile(outputFile, "utf8"), "final_sha=" + "a".repeat(40) + "\nbranch=main\n");
});

test("write-maintenance-run writes the chain manifest with a nullable parent", async () => {
  const directory = await mkdtemp(join(tmpdir(), "top-articles-quality-"));
  const outputFile = join(directory, "maintenance-run.json");

  await execFileAsync("bash", [join(scriptsRoot, "write-maintenance-run.sh")], {
    cwd: repositoryRoot,
    env: {
      ...process.env,
      MAINTENANCE_RUN_FILE: outputFile,
      WORKFLOW: "Synchroniseer Readwise-prioriteit",
      RUN_ID: "123",
      BRANCH: "main",
      INITIAL_SHA: "b".repeat(40),
      FINAL_SHA: "c".repeat(40),
      STATUS: "success",
      PARENT_RUN_ID: "",
    },
  });

  assert.deepEqual(JSON.parse(await readFile(outputFile, "utf8")), {
    version: 1,
    workflow: "Synchroniseer Readwise-prioriteit",
    runId: "123",
    parentRunId: null,
    branch: "main",
    initialSha: "b".repeat(40),
    finalSha: "c".repeat(40),
    status: "success",
  });
});

test("maintenance workflows call the versioned shell scripts", async () => {
  const workflows = await Promise.all([
    readFile(resolve(repositoryRoot, ".github/workflows/priority-sync.yml"), "utf8"),
    readFile(resolve(repositoryRoot, ".github/workflows/archive-lees.yml"), "utf8"),
    readFile(resolve(repositoryRoot, ".github/workflows/archive-cleanup.yml"), "utf8"),
    readFile(resolve(repositoryRoot, ".github/workflows/refresh.yml"), "utf8"),
  ]);

  assert.match(workflows[0], /run-priority-maintenance\.sh/);
  assert.ok(workflows.slice(1).every((workflow) => workflow.includes("resolve-parent-context.sh")));
  assert.ok(workflows.every((workflow) => workflow.includes("write-maintenance-run.sh")));
});

test("resolve-parent-context rejects branch names with shell or output syntax", async () => {
  const directory = await mkdtemp(join(tmpdir(), "top-articles-quality-"));
  const chainFile = join(directory, "maintenance-run.json");
  for (const branch of ["main$(id)", "main\nfinal_sha=x", "--force", "a..b", "main\n", ""]) {
    await writeFile(chainFile, JSON.stringify({ finalSha: "a".repeat(40), branch }));
    await assert.rejects(execFileAsync("bash", [join(scriptsRoot, "resolve-parent-context.sh"), chainFile], {
      cwd: repositoryRoot,
      env: { ...process.env, GITHUB_OUTPUT: join(directory, "github-output") },
    }), `branch ${JSON.stringify(branch)} werd geaccepteerd`);
  }
});

test("prepare-debug-artifact strips titles and document content at every level", async () => {
  const directory = await mkdtemp(join(tmpdir(), "top-articles-quality-"));
  const target = join(directory, "debug");
  await writeFile(join(directory, "plan.json"), JSON.stringify({ title: "geheim", items: [{ id: "a", title: "geheim", notes: "geheim", source_url: "mailto:geheim" }] }));
  await execFileAsync("bash", [join(scriptsRoot, "prepare-debug-artifact.sh"), directory, target], { cwd: repositoryRoot });
  assert.deepEqual(JSON.parse(await readFile(join(target, "plan.json"), "utf8")), { items: [{ id: "a" }] });
});

test("workflows pin actions to commit SHAs and log in only after the checks", async () => {
  const directory = resolve(repositoryRoot, ".github/workflows");
  for (const name of await readdir(directory)) {
    const workflow = await readFile(join(directory, name), "utf8");
    for (const [, reference] of workflow.matchAll(/uses:\s*(\S+)/g)) {
      assert.match(reference ?? "", /@[0-9a-f]{40}$/, name);
    }
    assert.doesNotMatch(workflow, /npm install -g/, name);
    const login = workflow.indexOf("readwise login-with-token");
    if (login >= 0) {
      const check = workflow.indexOf("npm run check");
      assert.ok(check >= 0 && check < login, name);
    }
  }
});
