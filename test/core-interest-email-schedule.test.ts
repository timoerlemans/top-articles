import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

test("de mail wordt verstuurd ongeacht het tijdstip waarop de run start", async () => {
  // Zonder Resend-sleutel is de verzendpoging zichtbaar als fout, zonder dat er iets verstuurd wordt.
  const env = { ...process.env, RESEND_API_KEY: "", MAIL_FROM: "", MAIL_TO: "", FORCE_SEND: "" };
  await assert.rejects(
    execFileAsync(process.execPath, [join(process.cwd(), "dist/scripts/send-core-interest-email.js")], { env }),
    /RESEND_API_KEY ontbreekt/,
  );
});

test("één dagelijkse planning voorkomt dubbele mails nu de tijdcontrole weg is", async () => {
  const workflow = await readFile(join(process.cwd(), ".github/workflows/core-interest-email.yml"), "utf8");
  assert.equal(workflow.match(/^\s*- cron:/gm)?.length, 1);
});
