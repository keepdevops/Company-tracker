import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { closeSharedBrowser, runFillAgent, screenshotPathFor } from "./filler.ts";
import { DEFAULT_PROFILE } from "./profile-store.ts";
import type { ApplicantProfile, FillRun } from "./types.ts";

let submitClicked = false;

const MOCK_FORM_HTML = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>Mock Greenhouse Application — Mapbox SDR</title></head>
<body style="font-family: system-ui; max-width: 680px; margin: 24px auto; padding: 16px;">
  <h1>Sales Development Representative — Mapbox</h1>
  <form id="app-form" method="POST" action="/submit">
    <p><label for="first_name">First Name *</label><br /><input id="first_name" name="first_name" required /></p>
    <p><label for="last_name">Last Name *</label><br /><input id="last_name" name="last_name" required /></p>
    <p><label for="email">Email *</label><br /><input id="email" name="email" type="email" required /></p>
    <p><label for="phone">Phone</label><br /><input id="phone" name="phone" type="tel" /></p>
    <p><label for="linkedin">LinkedIn Profile</label><br /><input id="linkedin" name="linkedin" type="url" /></p>
    <p><label for="resume">Resume / CV *</label><br /><input id="resume" name="resume" type="file" required /></p>
    <p>
      <label for="sponsorship">Will you require visa sponsorship? *</label><br />
      <select id="sponsorship" name="sponsorship" required>
        <option value="">Select...</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>
    </p>
    <fieldset>
      <legend>Are you legally authorized to work in the United States?</legend>
      <label><input type="radio" name="work_auth" value="yes" /> Yes</label>
      <label><input type="radio" name="work_auth" value="no" /> No</label>
    </fieldset>
    <p><label for="why">Why do you want to work at Mapbox?</label><br /><textarea id="why" name="why" rows="3"></textarea></p>
    <p>
      <label for="gender">Gender (Voluntary EEO)</label><br />
      <select id="gender" name="gender">
        <option value="">Select...</option>
        <option value="male">Male</option>
        <option value="decline">Decline to self-identify</option>
      </select>
    </p>
    <p><button type="submit">Submit Application</button></p>
  </form>
</body>
</html>`;

async function main() {
  const tmpResume = path.join(os.tmpdir(), "bret-smoke-resume.pdf");
  fs.writeFileSync(tmpResume, "%PDF-1.4\n% mock resume for smoke test\n", "utf8");

  const server = http.createServer((req, res) => {
    if (req.url === "/submit") {
      submitClicked = true;
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("submitted");
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(MOCK_FORM_HTML);
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  const formUrl = `http://127.0.0.1:${port}/`;

  const profile: ApplicantProfile = {
    ...DEFAULT_PROFILE,
    email: "keepdevops@gmail.com",
    phone: "310-555-0199",
    linkedinUrl: "https://www.linkedin.com/in/bretkuhne",
    resumePath: tmpResume,
    llmProvider: "none",
  };

  const run: FillRun = {
    id: "smoke_test_run",
    job: {
      company: "Mapbox",
      role: "Sales Development Representative",
      url: formUrl,
      research: {
        pitch: "20+ years of outbound B2B sales plus deep AI/developer fluency.",
      },
    },
    ats: "Web Form",
    status: "starting",
    startedAt: new Date().toISOString(),
    hasScreenshot: false,
    screenshotVersion: 0,
    warnings: [],
    fields: [],
    logs: [],
    llmUsed: null,
  };

  try {
    await runFillAgent(run, profile, { headless: true });

    assert.equal(run.status, "ready_for_review", `Expected ready_for_review, got ${run.status}: ${run.error}`);
    assert.equal(submitClicked, false, "SAFETY FAILURE: Submit button must NEVER be clicked!");
    assert.equal(run.hasScreenshot, true, "Expected screenshot to be captured");
    assert.equal(fs.existsSync(screenshotPathFor(run.id)), true, "Expected screenshot PNG on disk");

    const byLabel = (sub: string) => run.fields.find((f) => f.label.toLowerCase().includes(sub.toLowerCase()));
    assert.equal(byLabel("first name")?.status, "filled");
    assert.equal(byLabel("last name")?.status, "filled");
    assert.equal(byLabel("email")?.status, "filled");
    assert.equal(byLabel("resume")?.status, "uploaded");
    assert.equal(byLabel("sponsorship")?.value, "No");
    assert.equal(byLabel("authorized")?.value, "Yes");
    assert.equal(byLabel("why do you want")?.status, "filled");
    assert.equal(byLabel("gender")?.status, "skipped_eeo");

    console.log("Smoke test passed:", {
      status: run.status,
      fieldsDetected: run.fields.length,
      filledOrUploaded: run.fields.filter((f) => f.status === "filled" || f.status === "uploaded").length,
      eeoSkipped: run.fields.filter((f) => f.status === "skipped_eeo").length,
      submitClicked,
    });
  } finally {
    await closeSharedBrowser();
    server.close();
    fs.rmSync(tmpResume, { force: true });
    fs.rmSync(screenshotPathFor(run.id), { force: true });
  }
}

void main().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
