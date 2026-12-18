import fs from "node:fs";
import path from "node:path";
import { chromium, type BrowserContext, type Frame, type Page } from "playwright-core";
import { matchFieldDeterministic, matchOption } from "./field-matcher.ts";
import { answerFieldWithLlm } from "./llm.ts";
import {
  CHROME_PROFILE_DIR,
  SCREENSHOTS_DIR,
  ensureDataDirs,
  expandLocalPath,
  fileExistsAt,
} from "./profile-store.ts";
import type {
  ApplicantProfile,
  FieldResult,
  FillRun,
  ScannedField,
} from "./types.ts";

const CHROME_CANDIDATES = [
  process.env.AGENT_CHROME_PATH ?? "",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
].filter(Boolean);

export function findChromePath(): string {
  for (const candidate of CHROME_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return "";
}

export function detectAts(url: string): string {
  const u = url.toLowerCase();
  if (u.includes("greenhouse.io") || u.includes("gh_jid=")) return "Greenhouse";
  if (u.includes("ashbyhq.com")) return "Ashby";
  if (u.includes("lever.co")) return "Lever";
  if (u.includes("workable.com")) return "Workable";
  if (u.includes("smartrecruiters.com")) return "SmartRecruiters";
  if (u.includes("myworkdayjobs.com") || u.includes("workday")) return "Workday";
  if (u.includes("linkedin.com")) return "LinkedIn";
  if (u.includes("icims.com")) return "iCIMS";
  return "Web Form";
}

let sharedContext: BrowserContext | null = null;
const openPages = new Map<string, Page>();

async function getBrowserContext(headless: boolean): Promise<BrowserContext> {
  if (sharedContext) {
    try {
      // Verify the browser is still alive
      sharedContext.pages();
      return sharedContext;
    } catch {
      sharedContext = null;
    }
  }
  ensureDataDirs();
  const executablePath = findChromePath();
  if (!executablePath) {
    throw new Error(
      "Google Chrome was not found at /Applications/Google Chrome.app. Set AGENT_CHROME_PATH to your Chrome/Chromium binary."
    );
  }
  sharedContext = await chromium.launchPersistentContext(CHROME_PROFILE_DIR, {
    executablePath,
    headless,
    viewport: { width: 1280, height: 900 },
    args: ["--disable-blink-features=AutomationControlled", "--no-first-run"],
  });
  sharedContext.on("close", () => {
    sharedContext = null;
    openPages.clear();
  });
  return sharedContext;
}

export async function closeSharedBrowser(): Promise<void> {
  for (const [, page] of openPages) {
    try {
      await page.close();
    } catch {
      // ignore
    }
  }
  openPages.clear();
  if (sharedContext) {
    try {
      await sharedContext.close();
    } catch {
      // ignore
    }
    sharedContext = null;
  }
}

export function screenshotPathFor(runId: string): string {
  return path.join(SCREENSHOTS_DIR, `${runId}.png`);
}

function logRun(run: FillRun, level: "info" | "warn" | "error", message: string): void {
  run.logs.push({ ts: new Date().toISOString(), level, message });
}

async function captureScreenshot(run: FillRun, page: Page): Promise<void> {
  try {
    ensureDataDirs();
    await page.screenshot({ path: screenshotPathFor(run.id), fullPage: false });
    run.hasScreenshot = true;
    run.screenshotVersion += 1;
  } catch (err) {
    logRun(run, "warn", `Could not capture screenshot: ${String(err)}`);
  }
}

export async function refreshRunScreenshot(run: FillRun): Promise<boolean> {
  const page = openPages.get(run.id);
  if (!page || page.isClosed()) return false;
  await captureScreenshot(run, page);
  return true;
}

export async function closeRunPage(run: FillRun): Promise<void> {
  const page = openPages.get(run.id);
  if (page && !page.isClosed()) {
    try {
      await page.close();
    } catch {
      // ignore
    }
  }
  openPages.delete(run.id);
  run.status = "closed";
  logRun(run, "info", "Closed browser tab.");
}

async function countVisibleFormFields(frame: Frame): Promise<number> {
  try {
    return await frame.evaluate(() => {
      const els = Array.from(
        document.querySelectorAll("input, textarea, select, [role='combobox'], [role='radiogroup']")
      );
      return els.filter((el) => {
        const htmlEl = el as HTMLElement;
        if (el.tagName === "INPUT") {
          const type = ((el as HTMLInputElement).type || "text").toLowerCase();
          if (["hidden", "submit", "button", "reset", "image"].includes(type)) return false;
          if (type === "file") return true;
        }
        const rect = htmlEl.getBoundingClientRect();
        const style = window.getComputedStyle(htmlEl);
        return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
      }).length;
    });
  } catch {
    return 0;
  }
}

async function findBestFormFrame(page: Page): Promise<{ frame: Frame; count: number }> {
  let bestFrame: Frame = page.mainFrame();
  let bestCount = await countVisibleFormFields(bestFrame);

  for (const frame of page.frames()) {
    if (frame === page.mainFrame()) continue;
    const count = await countVisibleFormFields(frame);
    if (count > bestCount) {
      bestFrame = frame;
      bestCount = count;
    }
  }
  return { frame: bestFrame, count: bestCount };
}

async function tryNavigateToApplicationForm(page: Page, run: FillRun): Promise<void> {
  // Look for safe "Apply for this job" / "Application" buttons or tabs (NEVER a form submit button)
  const candidates = [
    { desc: "Application tab", selector: "[role='tab']:has-text('Application'), a:has-text('Application')" },
    { desc: "Apply for this job", selector: "a:has-text('Apply for this job'), button:not([type='submit']):has-text('Apply for this job')" },
    { desc: "Apply now", selector: "a:has-text('Apply now'), button:not([type='submit']):has-text('Apply now')" },
    { desc: "Apply button", selector: "a:has-text('Apply'), button:not([type='submit']):has-text('Apply')" },
  ];

  for (const c of candidates) {
    try {
      const loc = page.locator(c.selector).first();
      if (await loc.isVisible({ timeout: 800 })) {
        const text = (await loc.innerText()).trim();
        if (/submit/i.test(text)) continue;
        logRun(run, "info", `Clicking "${text}" (${c.desc}) to open the application form...`);
        await loc.click({ timeout: 5000 });
        await page.waitForLoadState("domcontentloaded", { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(1500);
        return;
      }
    } catch {
      // try next candidate
    }
  }
}

async function scanFieldsInFrame(frame: Frame): Promise<ScannedField[]> {
  return frame.evaluate(() => {
    // Clear any old tags
    document.querySelectorAll("[data-hub-field-key]").forEach((el) => el.removeAttribute("data-hub-field-key"));

    const clean = (s: string | null | undefined) => (s || "").replace(/\s+/g, " ").trim();

    const getLabelText = (el: HTMLElement): string => {
      const id = el.getAttribute("id");
      if (id) {
        const forLabel = document.querySelector(`label[for="${CSS.escape(id)}"]`);
        if (forLabel) {
          const t = clean(forLabel.textContent);
          if (t) return t;
        }
      }
      const labelledBy = el.getAttribute("aria-labelledby");
      if (labelledBy) {
        const parts = labelledBy
          .split(/\s+/)
          .map((ref) => clean(document.getElementById(ref)?.textContent))
          .filter(Boolean);
        if (parts.length > 0) return parts.join(" ");
      }
      const aria = clean(el.getAttribute("aria-label"));
      if (aria) return aria;

      const closestLabel = el.closest("label");
      if (closestLabel) {
        const clone = closestLabel.cloneNode(true) as HTMLElement;
        clone.querySelectorAll("input, select, textarea, button").forEach((n) => n.remove());
        const t = clean(clone.textContent);
        if (t) return t;
      }

      const fieldset = el.closest("fieldset");
      if (fieldset) {
        const legend = fieldset.querySelector("legend");
        if (legend) {
          const t = clean(legend.textContent);
          if (t) return t;
        }
      }

      // Walk up up to 3 containers to find a nearby label/heading/question text
      let parent: HTMLElement | null = el.parentElement;
      for (let depth = 0; depth < 3 && parent; depth++) {
        const labelEl = parent.querySelector("label, legend, [class*='label'], [class*='question']");
        if (labelEl && !labelEl.contains(el)) {
          const t = clean(labelEl.textContent);
          if (t && t.length < 240) return t;
        }
        parent = parent.parentElement;
      }

      return clean(el.getAttribute("placeholder")) || clean(el.getAttribute("name")) || clean(id);
    };

    const isVisible = (el: HTMLElement, allowFile: boolean): boolean => {
      if (allowFile && el.tagName === "INPUT" && (el as HTMLInputElement).type === "file") {
        return !(el as HTMLInputElement).disabled;
      }
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };

    const results: Array<{
      key: string;
      kind:
        | "text"
        | "email"
        | "tel"
        | "url"
        | "number"
        | "textarea"
        | "select"
        | "combobox"
        | "radio"
        | "checkbox"
        | "file";
      label: string;
      name: string;
      id: string;
      placeholder: string;
      ariaLabel: string;
      required: boolean;
      currentValue: string;
      options: string[];
    }> = [];

    const seenRadioNames = new Set<string>();
    let idx = 0;
    const nextKey = () => `f_${idx++}`;

    const candidates = Array.from(
      document.querySelectorAll("input, textarea, select, [role='combobox']")
    ) as HTMLElement[];

    for (const el of candidates) {
      if ((el as HTMLInputElement).disabled || (el as HTMLInputElement).readOnly) continue;

      if (el.tagName === "INPUT") {
        const input = el as HTMLInputElement;
        const type = (input.type || "text").toLowerCase();
        if (["hidden", "submit", "button", "reset", "image", "search"].includes(type)) continue;
        if (!isVisible(input, true)) continue;

        if (type === "radio") {
          const groupName = input.name || `__radio_${idx}`;
          if (seenRadioNames.has(groupName)) continue;
          seenRadioNames.add(groupName);

          const groupInputs = input.name
            ? (Array.from(document.querySelectorAll(`input[type="radio"][name="${CSS.escape(input.name)}"]`)) as HTMLInputElement[])
            : [input];
          const key = nextKey();
          const options: string[] = [];
          let currentValue = "";

          groupInputs.forEach((r, rIdx) => {
            r.setAttribute("data-hub-field-key", `${key}__opt_${rIdx}`);
            const optLabel =
              (r.id ? clean(document.querySelector(`label[for="${CSS.escape(r.id)}"]`)?.textContent) : "") ||
              clean(r.closest("label")?.textContent) ||
              clean(r.value);
            options.push(optLabel);
            if (r.checked) currentValue = optLabel;
          });

          const fieldset = input.closest("fieldset");
          const groupLabel =
            clean(fieldset?.querySelector("legend")?.textContent) ||
            clean(input.closest("[role='radiogroup']")?.getAttribute("aria-label")) ||
            getLabelText(fieldset || input);

          results.push({
            key,
            kind: "radio",
            label: groupLabel,
            name: input.name || "",
            id: input.id || "",
            placeholder: "",
            ariaLabel: clean(input.getAttribute("aria-label")),
            required: input.required || groupInputs.some((r) => r.required),
            currentValue,
            options,
          });
          continue;
        }

        const key = nextKey();
        input.setAttribute("data-hub-field-key", key);
        const role = (input.getAttribute("role") || "").toLowerCase();
        const kind =
          type === "file"
            ? "file"
            : type === "checkbox"
              ? "checkbox"
              : role === "combobox"
                ? "combobox"
                : type === "email"
                  ? "email"
                  : type === "tel"
                    ? "tel"
                    : type === "url"
                      ? "url"
                      : type === "number"
                        ? "number"
                        : "text";

        results.push({
          key,
          kind,
          label: getLabelText(input),
          name: input.name || "",
          id: input.id || "",
          placeholder: clean(input.placeholder),
          ariaLabel: clean(input.getAttribute("aria-label")),
          required: input.required || input.getAttribute("aria-required") === "true",
          currentValue: type === "checkbox" ? (input.checked ? "checked" : "") : clean(input.value),
          options: [],
        });
        continue;
      }

      if (el.tagName === "TEXTAREA") {
        const ta = el as HTMLTextAreaElement;
        if (!isVisible(ta, false)) continue;
        const key = nextKey();
        ta.setAttribute("data-hub-field-key", key);
        results.push({
          key,
          kind: "textarea",
          label: getLabelText(ta),
          name: ta.name || "",
          id: ta.id || "",
          placeholder: clean(ta.placeholder),
          ariaLabel: clean(ta.getAttribute("aria-label")),
          required: ta.required || ta.getAttribute("aria-required") === "true",
          currentValue: clean(ta.value),
          options: [],
        });
        continue;
      }

      if (el.tagName === "SELECT") {
        const sel = el as HTMLSelectElement;
        if (!isVisible(sel, false)) continue;
        const key = nextKey();
        sel.setAttribute("data-hub-field-key", key);
        const options = Array.from(sel.options).map((o) => clean(o.textContent || o.label || o.value));
        const selectedOpt = sel.options[sel.selectedIndex];
        const selectedText = selectedOpt ? clean(selectedOpt.textContent || selectedOpt.value) : "";
        const isPlaceholder = !sel.value || /^(select|choose|--|please select)/i.test(selectedText);
        results.push({
          key,
          kind: "select",
          label: getLabelText(sel),
          name: sel.name || "",
          id: sel.id || "",
          placeholder: "",
          ariaLabel: clean(sel.getAttribute("aria-label")),
          required: sel.required || sel.getAttribute("aria-required") === "true",
          currentValue: isPlaceholder ? "" : selectedText,
          options,
        });
        continue;
      }

      if (el.getAttribute("role") === "combobox") {
        if (!isVisible(el, false)) continue;
        if (el.hasAttribute("data-hub-field-key")) continue;
        const key = nextKey();
        el.setAttribute("data-hub-field-key", key);
        results.push({
          key,
          kind: "combobox",
          label: getLabelText(el),
          name: el.getAttribute("name") || "",
          id: el.id || "",
          placeholder: clean(el.getAttribute("placeholder")),
          ariaLabel: clean(el.getAttribute("aria-label")),
          required: el.getAttribute("aria-required") === "true",
          currentValue: clean(el.textContent),
          options: [],
        });
      }
    }

    return results;
  });
}

async function applyFieldValue(
  frame: Frame,
  field: ScannedField,
  value: string
): Promise<{ ok: boolean; appliedValue?: string; reason?: string }> {
  try {
    if (field.kind === "select") {
      const matched = matchOption(field.options, value);
      if (!matched) {
        return { ok: false, reason: `No matching option for "${value}"` };
      }
      const loc = frame.locator(`[data-hub-field-key="${field.key}"]`).first();
      await loc.selectOption({ label: matched }, { timeout: 3000 });
      return { ok: true, appliedValue: matched };
    }

    if (field.kind === "radio") {
      const matched = matchOption(field.options, value);
      if (!matched) {
        return { ok: false, reason: `No matching radio choice for "${value}"` };
      }
      const optIndex = field.options.indexOf(matched);
      const loc = frame.locator(`[data-hub-field-key="${field.key}__opt_${optIndex}"]`).first();
      await loc.check({ force: true, timeout: 3000 });
      return { ok: true, appliedValue: matched };
    }

    if (field.kind === "combobox") {
      const loc = frame.locator(`[data-hub-field-key="${field.key}"]`).first();
      await loc.click({ timeout: 3000 });
      const tag = await loc.evaluate((el) => el.tagName);
      if (tag === "INPUT") {
        await loc.fill(value, { timeout: 3000 });
      } else {
        await loc.pressSequentially(value, { delay: 20 });
      }
      await frame.waitForTimeout(350);
      const options = frame.locator("[role='option']");
      const count = await options.count();
      if (count > 0) {
        const texts: string[] = [];
        for (let i = 0; i < Math.min(count, 25); i++) {
          texts.push((await options.nth(i).innerText()).trim());
        }
        const matched = matchOption(texts, value) ?? texts[0];
        const idx = texts.indexOf(matched);
        await options.nth(Math.max(0, idx)).click({ timeout: 2500 });
        return { ok: true, appliedValue: matched };
      }
      return { ok: true, appliedValue: value };
    }

    // Standard text / email / tel / url / number / textarea
    const loc = frame.locator(`[data-hub-field-key="${field.key}"]`).first();
    await loc.fill(value, { timeout: 3000 });
    return { ok: true, appliedValue: value };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }
}

export async function runFillAgent(
  run: FillRun,
  profile: ApplicantProfile,
  opts?: { headless?: boolean }
): Promise<void> {
  const headless = opts?.headless ?? false;
  run.status = "navigating";
  run.ats = detectAts(run.job.url);
  logRun(run, "info", `Opening ${run.job.url} (${run.ats}) in ${headless ? "headless" : "visible"} Chrome...`);

  try {
    const context = await getBrowserContext(headless);
    const page = await context.newPage();
    openPages.set(run.id, page);

    page.on("close", () => {
      openPages.delete(run.id);
      if (run.status === "ready_for_review") {
        run.status = "closed";
      }
    });

    await page.goto(run.job.url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(1800);

    run.pageUrl = page.url();
    run.pageTitle = await page.title().catch(() => "");
    run.ats = detectAts(run.pageUrl);
    logRun(run, "info", `Loaded "${run.pageTitle || run.pageUrl}".`);

    // Detect login wall or CAPTCHA early
    const pageSignals = await page
      .evaluate(() => {
        const body = (document.body?.innerText || "").toLowerCase();
        const url = window.location.href.toLowerCase();
        const hasLoginWall =
          url.includes("/login") ||
          url.includes("authwall") ||
          (body.includes("sign in") && body.includes("password") && !body.includes("resume"));
        const hasCaptcha =
          !!document.querySelector("iframe[src*='recaptcha'], iframe[src*='hcaptcha'], iframe[src*='turnstile']") ||
          body.includes("verify you are human");
        return { hasLoginWall, hasCaptcha };
      })
      .catch(() => ({ hasLoginWall: false, hasCaptcha: false }));

    if (pageSignals.hasLoginWall) {
      const msg = "This page requires signing in first. Sign in inside the open Chrome window, then re-run the agent.";
      run.warnings.push(msg);
      logRun(run, "warn", msg);
    }
    if (pageSignals.hasCaptcha) {
      const msg = "CAPTCHA / human verification detected. Complete it manually in Chrome before clicking Submit.";
      run.warnings.push(msg);
      logRun(run, "warn", msg);
    }

    let { frame, count } = await findBestFormFrame(page);
    if (count < 3 && !pageSignals.hasLoginWall) {
      await tryNavigateToApplicationForm(page, run);
      run.pageUrl = page.url();
      run.ats = detectAts(run.pageUrl);
      ({ frame, count } = await findBestFormFrame(page));
    }

    run.status = "filling";
    const scanned = await scanFieldsInFrame(frame);
    logRun(run, "info", `Detected ${scanned.length} form field(s) in ${run.ats} frame.`);

    if (scanned.length === 0) {
      const msg =
        "No visible application form fields were detected on this page. Navigate to the application form in the open Chrome window or check if the job posting has closed.";
      run.warnings.push(msg);
      logRun(run, "warn", msg);
    }

    for (const field of scanned) {
      const displayLabel = field.label || field.ariaLabel || field.placeholder || field.name || "(unlabeled field)";

      if (field.kind !== "file" && field.currentValue && field.kind !== "checkbox") {
        run.fields.push({
          label: displayLabel,
          kind: field.kind,
          required: field.required,
          status: "already_filled",
          value: field.currentValue,
          source: "none",
        });
        continue;
      }

      const match = matchFieldDeterministic(field, profile, run.job);

      if (match.action === "upload") {
        const rawPath = match.fileType === "coverLetter" ? profile.coverLetterPath : profile.resumePath;
        const resolved = expandLocalPath(rawPath);
        if (!rawPath.trim()) {
          run.fields.push({
            label: displayLabel,
            kind: field.kind,
            required: field.required,
            status: "needs_review",
            reason:
              match.fileType === "coverLetter"
                ? "No cover letter file path set in profile (optional)"
                : "Set your local resume PDF/DOCX path in Applicant Profile to auto-upload",
            source: "file",
          });
          continue;
        }
        if (!fileExistsAt(rawPath)) {
          run.fields.push({
            label: displayLabel,
            kind: field.kind,
            required: field.required,
            status: "error",
            reason: `File not found on disk: ${resolved}`,
            source: "file",
          });
          continue;
        }
        try {
          await frame.locator(`[data-hub-field-key="${field.key}"]`).first().setInputFiles(resolved);
          run.fields.push({
            label: displayLabel,
            kind: field.kind,
            required: field.required,
            status: "uploaded",
            value: path.basename(resolved),
            source: "file",
          });
          logRun(run, "info", `Uploaded ${path.basename(resolved)} to "${displayLabel}".`);
        } catch (err) {
          run.fields.push({
            label: displayLabel,
            kind: field.kind,
            required: field.required,
            status: "error",
            reason: err instanceof Error ? err.message : String(err),
            source: "file",
          });
        }
        continue;
      }

      if (match.action === "eeo") {
        if (match.decline && (field.kind === "select" || field.kind === "radio")) {
          const applied = await applyFieldValue(frame, field, "decline");
          if (applied.ok) {
            run.fields.push({
              label: displayLabel,
              kind: field.kind,
              required: field.required,
              status: "filled",
              value: applied.appliedValue,
              source: "eeo",
            });
            continue;
          }
        }
        run.fields.push({
          label: displayLabel,
          kind: field.kind,
          required: field.required,
          status: "skipped_eeo",
          reason: "Voluntary EEO / demographic field left for your choice",
          source: "eeo",
        });
        continue;
      }

      if (match.action === "fill") {
        const applied = await applyFieldValue(frame, field, match.value);
        if (applied.ok) {
          run.fields.push({
            label: displayLabel,
            kind: field.kind,
            required: field.required,
            status: "filled",
            value: applied.appliedValue ?? match.value,
            source: match.source,
          });
          logRun(run, "info", `Filled "${displayLabel}".`);
        } else {
          run.fields.push({
            label: displayLabel,
            kind: field.kind,
            required: field.required,
            status: "needs_review",
            value: match.value,
            reason: applied.reason,
            source: match.source,
          });
        }
        continue;
      }

      if (match.action === "needs_review") {
        run.fields.push({
          label: displayLabel,
          kind: field.kind,
          required: field.required,
          status: "needs_review",
          reason: match.reason,
          source: "none",
        });
        continue;
      }

      // match.action === "llm"
      const llmAns = await answerFieldWithLlm(field, profile, run.job, match.promptHint);
      if (!llmAns) {
        run.fields.push({
          label: displayLabel,
          kind: field.kind,
          required: field.required,
          status: "needs_review",
          reason:
            profile.llmProvider === "none"
              ? "Custom question (LLM disabled)"
              : "Needs your answer (start local llama-server or add a Custom Q&A rule)",
          source: "none",
        });
        continue;
      }

      run.llmUsed = llmAns.providerLabel;
      const applied = await applyFieldValue(frame, field, llmAns.value);
      if (applied.ok) {
        run.fields.push({
          label: displayLabel,
          kind: field.kind,
          required: field.required,
          status: "llm_filled",
          value: applied.appliedValue ?? llmAns.value,
          source: "llm",
        });
        logRun(run, "info", `Drafted answer for "${displayLabel}" via ${llmAns.providerLabel}.`);
      } else {
        run.fields.push({
          label: displayLabel,
          kind: field.kind,
          required: field.required,
          status: "needs_review",
          value: llmAns.value,
          reason: applied.reason,
          source: "llm",
        });
      }
    }

    // Safety guarantee: NEVER click submit. Capture screenshot and pause for human review.
    await captureScreenshot(run, page);
    run.status = "ready_for_review";
    run.finishedAt = new Date().toISOString();

    const filledCount = run.fields.filter((f) =>
      ["filled", "uploaded", "llm_filled"].includes(f.status)
    ).length;
    const reviewCount = run.fields.filter((f) => f.status === "needs_review" || f.status === "error").length;

    logRun(
      run,
      "info",
      `Paused before Submit. Filled ${filledCount} field(s); ${reviewCount} field(s) need your review in Chrome.`
    );
  } catch (err) {
    run.status = "error";
    run.error = err instanceof Error ? err.message : String(err);
    run.finishedAt = new Date().toISOString();
    logRun(run, "error", `Agent error: ${run.error}`);
  }
}
