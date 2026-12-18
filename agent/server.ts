import crypto from "node:crypto";
import fs from "node:fs";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { URL, fileURLToPath } from "node:url";
import {
  closeRunPage,
  closeSharedBrowser,
  detectAts,
  findChromePath,
  refreshRunScreenshot,
  runFillAgent,
  screenshotPathFor,
} from "./filler.ts";
import { isLocalLlmReachable } from "./llm.ts";
import { ensureDataDirs, fileExistsAt, loadProfile, saveProfile } from "./profile-store.ts";
import type { ApplicantProfile, FillRun, HealthResponse, JobContext } from "./types.ts";

const HOST = "127.0.0.1";
const PORT = Number(process.env.AGENT_PORT ?? 4321);

const runs = new Map<string, FillRun>();
const runOrder: string[] = [];

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(payload);
}

async function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 2 * 1024 * 1024) {
      throw new Error("Request body too large");
    }
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString("utf8").trim();
  if (!text) return {} as T;
  return JSON.parse(text) as T;
}

export function createAgentServer() {
  ensureDataDirs();

  return http.createServer(async (req, res) => {
    try {
      const method = req.method ?? "GET";
      const parsed = new URL(req.url ?? "/", `http://${HOST}:${PORT}`);
      const pathname = parsed.pathname;

      if (method === "GET" && pathname === "/api/health") {
        const profile = loadProfile();
        const chromePath = findChromePath();
        const localLlmReachable = await isLocalLlmReachable(profile.localLlmUrl);
        const activeRuns = Array.from(runs.values()).filter(
          (r) => !["closed", "error"].includes(r.status)
        ).length;
        const payload: HealthResponse = {
          ok: true,
          chromeFound: Boolean(chromePath),
          chromePath,
          localLlmReachable,
          localLlmUrl: profile.localLlmUrl,
          anthropicConfigured: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
          resumeFileExists: fileExistsAt(profile.resumePath),
          coverLetterFileExists: fileExistsAt(profile.coverLetterPath),
          activeRuns,
        };
        sendJson(res, 200, payload);
        return;
      }

      if (method === "GET" && pathname === "/api/profile") {
        sendJson(res, 200, loadProfile());
        return;
      }

      if (method === "PUT" && pathname === "/api/profile") {
        const body = await readJsonBody<Partial<ApplicantProfile>>(req);
        const saved = saveProfile(body);
        sendJson(res, 200, saved);
        return;
      }

      if (method === "GET" && pathname === "/api/runs") {
        const list = runOrder
          .slice()
          .reverse()
          .map((id) => runs.get(id))
          .filter((r): r is FillRun => Boolean(r));
        sendJson(res, 200, { runs: list });
        return;
      }

      if (method === "POST" && pathname === "/api/runs") {
        const body = await readJsonBody<{ job?: JobContext; headless?: boolean }>(req);
        const job = body.job;
        if (!job || !job.url || !/^https?:\/\//i.test(job.url.trim())) {
          sendJson(res, 400, { error: "A valid http(s) application URL is required." });
          return;
        }
        const id = "run_" + crypto.randomBytes(6).toString("hex");
        const run: FillRun = {
          id,
          job: {
            appId: job.appId,
            company: (job.company || "Application").trim(),
            role: (job.role || "").trim(),
            url: job.url.trim(),
            location: job.location,
            notes: job.notes,
            research: job.research,
          },
          ats: detectAts(job.url),
          status: "starting",
          startedAt: new Date().toISOString(),
          hasScreenshot: false,
          screenshotVersion: 0,
          warnings: [],
          fields: [],
          logs: [{ ts: new Date().toISOString(), level: "info", message: "Run queued." }],
          llmUsed: null,
        };
        runs.set(id, run);
        runOrder.push(id);

        const profile = loadProfile();
        // Fire and forget; UI polls /api/runs/:id for live progress
        void runFillAgent(run, profile, { headless: Boolean(body.headless) });
        sendJson(res, 202, run);
        return;
      }

      const runMatch = pathname.match(/^\/api\/runs\/([a-zA-Z0-9_-]+)(\/(screenshot|close))?$/);
      if (runMatch) {
        const runId = runMatch[1];
        const action = runMatch[3];
        const run = runs.get(runId);
        if (!run) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }

        if (!action && method === "GET") {
          sendJson(res, 200, run);
          return;
        }

        if (action === "screenshot" && method === "GET") {
          const imgPath = screenshotPathFor(runId);
          if (!fs.existsSync(imgPath)) {
            sendJson(res, 404, { error: "No screenshot available yet" });
            return;
          }
          res.writeHead(200, {
            "content-type": "image/png",
            "cache-control": "no-store",
          });
          fs.createReadStream(imgPath).pipe(res);
          return;
        }

        if (action === "screenshot" && method === "POST") {
          const ok = await refreshRunScreenshot(run);
          if (!ok) {
            sendJson(res, 409, { error: "Browser tab is no longer open" });
            return;
          }
          sendJson(res, 200, run);
          return;
        }

        if (action === "close" && method === "POST") {
          await closeRunPage(run);
          sendJson(res, 200, run);
          return;
        }
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      sendJson(res, 500, { error: message });
    }
  });
}

const isMain =
  Boolean(process.argv[1]) &&
  fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url));

if (isMain) {
  const server = createAgentServer();
  server.listen(PORT, HOST, () => {
    console.log(`[agent] Application Auto-fill Agent listening on http://${HOST}:${PORT}`);
    console.log(`[agent] Chrome: ${findChromePath() || "NOT FOUND"}`);
  });

  const shutdown = async () => {
    console.log("\n[agent] Shutting down...");
    await closeSharedBrowser();
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
