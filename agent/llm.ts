import type { ApplicantProfile, JobContext, ScannedField } from "./types.ts";

export async function isLocalLlmReachable(baseUrl: string): Promise<boolean> {
  const clean = baseUrl.replace(/\/+$/, "");
  for (const endpoint of ["/health", "/v1/models"]) {
    try {
      const res = await fetch(clean + endpoint, {
        signal: AbortSignal.timeout(1500),
      });
      if (res.ok) return true;
    } catch {
      // try next
    }
  }
  return false;
}

export type LlmAnswer = {
  value: string;
  providerLabel: string;
};

function buildPrompt(field: ScannedField, profile: ApplicantProfile, job: JobContext, hint?: string): string {
  const researchLines = job.research
    ? [
        job.research.about ? `- Company: ${job.research.about}` : "",
        job.research.product ? `- Product: ${job.research.product}` : "",
        job.research.icp ? `- Customers/ICP: ${job.research.icp}` : "",
        job.research.pitch ? `- Why this company pitch: ${job.research.pitch}` : "",
        job.research.pmFit ? `- PM background fit: ${job.research.pmFit}` : "",
      ].filter(Boolean)
    : [];

  const optionsBlock =
    field.options.length > 0
      ? `\nAvailable options (you MUST pick one exact option string from this list, or reply UNSURE):\n${field.options.map((o) => `- ${o}`).join("\n")}`
      : "";

  return [
    "You are helping Bret Kuhne fill out a real job application form accurately and truthfully.",
    "STRICT RULES:",
    "1. Use ONLY facts from Bret's profile, resume summary, and company research below. NEVER invent credentials, tools, metrics, or prior titles.",
    "2. If a question asks for sensitive/personal data not provided below, or something only Bret can decide, reply with exactly: UNSURE",
    "3. Output ONLY the exact text to enter into the form field — no quotes, no preamble, no markdown.",
    field.kind === "textarea"
      ? "4. Keep open-ended answers clear, natural, first-person, and concise (2-4 sentences)."
      : "4. Keep short field answers brief (a few words, a number, or an exact option).",
    hint ? `5. Hint: ${hint}` : "",
    "",
    "BRET'S PROFILE:",
    `- Name: ${profile.firstName} ${profile.lastName}`.trim(),
    `- Location: ${[profile.city, profile.state, profile.country].filter(Boolean).join(", ")}`,
    `- Current role: ${profile.currentTitle} at ${profile.currentCompany}`,
    `- Education: ${profile.educationDegree}, ${profile.educationSchool}`,
    `- US Work Authorized: ${profile.authorizedToWorkInUS ? "Yes" : "No"}; Requires Sponsorship: ${profile.requiresSponsorship ? "Yes" : "No"}`,
    `- Years of B2B sales experience: ${profile.yearsSalesExperience}; Years of titled SDR/BDR experience: ${profile.yearsSdrExperience}`,
    `- Summary: ${profile.resumeSummary}`,
    "",
    "TARGET JOB:",
    `- Company: ${job.company}`,
    `- Role: ${job.role}`,
    job.location ? `- Job location: ${job.location}` : "",
    ...(researchLines.length > 0 ? ["", "COMPANY RESEARCH:", ...researchLines] : []),
    "",
    "APPLICATION FORM QUESTION:",
    `- Field type: ${field.kind}`,
    `- Question / Label: ${field.label || field.ariaLabel || field.placeholder || field.name}`,
    optionsBlock,
  ]
    .filter((line) => line !== undefined)
    .join("\n");
}

async function callLocalOpenAICompat(baseUrl: string, model: string, prompt: string): Promise<string | null> {
  const clean = baseUrl.replace(/\/+$/, "");
  const res = await fetch(`${clean}/v1/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      model: model || "local-model",
      temperature: 0.2,
      max_tokens: 280,
      messages: [
        { role: "system", content: "You fill out job application fields truthfully using only provided facts." },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content?.trim();
  return text || null;
}

async function callAnthropic(prompt: string): Promise<string | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.AGENT_CLAUDE_MODEL ?? "claude-haiku-4-5-20251001";
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      model,
      max_tokens: 280,
      temperature: 0.2,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const text = json.content?.find((c) => c.type === "text")?.text?.trim();
  return text || null;
}

export async function answerFieldWithLlm(
  field: ScannedField,
  profile: ApplicantProfile,
  job: JobContext,
  hint?: string
): Promise<LlmAnswer | null> {
  if (profile.llmProvider === "none") return null;

  const prompt = buildPrompt(field, profile, job, hint);

  const tryLocal = async (): Promise<LlmAnswer | null> => {
    try {
      const ok = await isLocalLlmReachable(profile.localLlmUrl);
      if (!ok) return null;
      const value = await callLocalOpenAICompat(profile.localLlmUrl, profile.localLlmModel, prompt);
      if (!value || /^unsure\b/i.test(value)) return null;
      return { value, providerLabel: `local (${profile.localLlmUrl})` };
    } catch {
      return null;
    }
  };

  const tryAnthropic = async (): Promise<LlmAnswer | null> => {
    try {
      const value = await callAnthropic(prompt);
      if (!value || /^unsure\b/i.test(value)) return null;
      return { value, providerLabel: "Anthropic Claude" };
    } catch {
      return null;
    }
  };

  if (profile.llmProvider === "local") return tryLocal();
  if (profile.llmProvider === "anthropic") return tryAnthropic();

  // "auto": prefer local model so answers stay on this Mac, fall back to Anthropic if key is set
  const local = await tryLocal();
  if (local) return local;
  return tryAnthropic();
}
