import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ApplicantProfile } from "./types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(__dirname, "..");
export const DATA_DIR = path.join(PROJECT_ROOT, "data");
export const PROFILE_PATH = path.join(DATA_DIR, "applicant-profile.json");
export const SCREENSHOTS_DIR = path.join(DATA_DIR, "screenshots");
export const CHROME_PROFILE_DIR = path.join(DATA_DIR, "chrome-profile");

export const DEFAULT_PROFILE: ApplicantProfile = {
  firstName: "Bret",
  lastName: "Kuhne",
  email: "",
  phone: "",
  address: "",
  city: "Redondo Beach",
  state: "CA",
  zip: "",
  country: "United States",
  linkedinUrl: "",
  githubUrl: "",
  portfolioUrl: "",
  currentCompany: "ABQ Maintenance",
  currentTitle: "Founder & CEO",
  educationSchool: "Embry-Riddle Aeronautical University",
  educationDegree: "M.S. in Project Management",
  educationMajor: "Project Management",
  resumePath: "",
  coverLetterPath: "",
  authorizedToWorkInUS: true,
  requiresSponsorship: false,
  willingToRelocate: "ask",
  yearsSalesExperience: "20",
  yearsSdrExperience: "0",
  desiredSalary: "",
  startDate: "Immediately",
  howDidYouHear: "Company Career Page",
  eeoPolicy: "skip",
  resumeSummary:
    "Founder & CEO of ABQ Maintenance (20+ years): outbound B2B sales to national accounts including Fortune 500 clients, lead qualification, client management, negotiation, and full-cycle recruiting/onboarding/training. M.S. in Project Management from Embry-Riddle Aeronautical University. Recently built agentic AI systems using Claude Code, Gemini, Grok, Cursor, AWS, and Kubernetes. Currently training on Salesforce CRM via Trailhead and practicing MEDDICC / cold-call discovery.",
  customQA: [
    {
      id: "qa-salesforce",
      pattern: "salesforce|sfdc",
      answer:
        "I am actively training on Salesforce CRM through Trailhead and hands-on Developer Edition exercises; I do not yet have formal on-the-job Salesforce admin/rep experience.",
    },
  ],
  llmProvider: "auto",
  localLlmUrl: process.env.AGENT_LOCAL_LLM_URL ?? "http://127.0.0.1:8080",
  localLlmModel: process.env.AGENT_LOCAL_LLM_MODEL ?? "local-model",
};

export function ensureDataDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  fs.mkdirSync(CHROME_PROFILE_DIR, { recursive: true });
}

export function loadProfile(): ApplicantProfile {
  ensureDataDirs();
  if (!fs.existsSync(PROFILE_PATH)) {
    return { ...DEFAULT_PROFILE, customQA: [...DEFAULT_PROFILE.customQA] };
  }
  try {
    const raw = fs.readFileSync(PROFILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<ApplicantProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      customQA: Array.isArray(parsed.customQA) ? parsed.customQA : DEFAULT_PROFILE.customQA,
    };
  } catch {
    return { ...DEFAULT_PROFILE, customQA: [...DEFAULT_PROFILE.customQA] };
  }
}

export function saveProfile(patch: Partial<ApplicantProfile>): ApplicantProfile {
  ensureDataDirs();
  const next: ApplicantProfile = {
    ...loadProfile(),
    ...patch,
    customQA: Array.isArray(patch.customQA) ? patch.customQA : loadProfile().customQA,
  };
  fs.writeFileSync(PROFILE_PATH, JSON.stringify(next, null, 2) + "\n", {
    encoding: "utf8",
    mode: 0o600,
  });
  return next;
}

export function expandLocalPath(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("~/")) {
    const home = process.env.HOME ?? "";
    return home ? path.join(home, trimmed.slice(2)) : trimmed;
  }
  return path.resolve(trimmed);
}

export function fileExistsAt(rawPath: string): boolean {
  const resolved = expandLocalPath(rawPath);
  if (!resolved) return false;
  try {
    return fs.statSync(resolved).isFile();
  } catch {
    return false;
  }
}
