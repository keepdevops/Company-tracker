export type LlmProvider = "auto" | "local" | "anthropic" | "none";
export type EeoPolicy = "skip" | "decline";
export type RelocationPolicy = "ask" | "yes" | "no";

export type CustomQA = {
  id: string;
  pattern: string;
  answer: string;
};

export type ApplicantProfile = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  currentCompany: string;
  currentTitle: string;
  educationSchool: string;
  educationDegree: string;
  educationMajor: string;
  resumePath: string;
  coverLetterPath: string;
  authorizedToWorkInUS: boolean;
  requiresSponsorship: boolean;
  willingToRelocate: RelocationPolicy;
  yearsSalesExperience: string;
  yearsSdrExperience: string;
  desiredSalary: string;
  startDate: string;
  howDidYouHear: string;
  eeoPolicy: EeoPolicy;
  resumeSummary: string;
  customQA: CustomQA[];
  llmProvider: LlmProvider;
  localLlmUrl: string;
  localLlmModel: string;
};

export type JobContext = {
  appId?: string;
  company: string;
  role: string;
  url: string;
  location?: string;
  notes?: string;
  research?: {
    about?: string;
    product?: string;
    icp?: string;
    pitch?: string;
    pmFit?: string;
  };
};

export type FieldKind =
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

export type ScannedField = {
  key: string;
  kind: FieldKind;
  label: string;
  name: string;
  id: string;
  placeholder: string;
  ariaLabel: string;
  required: boolean;
  currentValue: string;
  options: string[];
};

export type FieldOutcomeStatus =
  | "filled"
  | "uploaded"
  | "llm_filled"
  | "already_filled"
  | "skipped_eeo"
  | "needs_review"
  | "error";

export type FieldResult = {
  label: string;
  kind: FieldKind;
  required: boolean;
  status: FieldOutcomeStatus;
  value?: string;
  reason?: string;
  source?: "profile" | "custom_qa" | "llm" | "file" | "eeo" | "none";
};

export type RunLogEntry = {
  ts: string;
  level: "info" | "warn" | "error";
  message: string;
};

export type RunStatus =
  | "starting"
  | "navigating"
  | "filling"
  | "ready_for_review"
  | "closed"
  | "error";

export type FillRun = {
  id: string;
  job: JobContext;
  ats: string;
  status: RunStatus;
  startedAt: string;
  finishedAt?: string;
  pageUrl?: string;
  pageTitle?: string;
  hasScreenshot: boolean;
  screenshotVersion: number;
  warnings: string[];
  fields: FieldResult[];
  logs: RunLogEntry[];
  error?: string;
  llmUsed: string | null;
};

export type HealthResponse = {
  ok: boolean;
  chromeFound: boolean;
  chromePath: string;
  localLlmReachable: boolean;
  localLlmUrl: string;
  anthropicConfigured: boolean;
  resumeFileExists: boolean;
  coverLetterFileExists: boolean;
  activeRuns: number;
};
