import {
  Section,
  Text,
  Table,
  Callout,
  Status,
  CodeBlock,
  NumberedList,
  Select,
  Input,
  Button,
  useState,
  useEffect,
  useGrokTheme,
  type ChangeEvent,
  type CSSProperties,
} from "grok/canvas";
import {
  closeRun,
  fetchHealth,
  fetchProfile,
  fetchRun,
  fetchRuns,
  refreshRunScreenshot,
  screenshotUrl,
  startFillRun,
  updateProfile,
  type ApplicantProfile,
  type FillRun,
  type HealthResponse,
  type JobContext,
} from "../lib/agent-api";

export type TrackerJobOption = {
  id: string;
  company: string;
  role: string;
  link: string;
  location?: string;
  status: string;
  notes?: string;
  research?: JobContext["research"];
};

function fieldStatusTone(status: string): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "filled" || status === "uploaded") return "success";
  if (status === "llm_filled") return "info";
  if (status === "needs_review") return "warning";
  if (status === "error") return "danger";
  return "neutral";
}

function fieldStatusLabel(status: string): string {
  switch (status) {
    case "filled":
      return "Filled";
    case "uploaded":
      return "Uploaded";
    case "llm_filled":
      return "AI drafted (review)";
    case "already_filled":
      return "Already filled";
    case "skipped_eeo":
      return "EEO skipped";
    case "needs_review":
      return "Needs your input";
    case "error":
      return "Error";
    default:
      return status;
  }
}

function runStatusTone(status: FillRun["status"]): "success" | "warning" | "danger" | "info" | "neutral" {
  if (status === "ready_for_review") return "success";
  if (status === "error") return "danger";
  if (status === "closed") return "neutral";
  return "info";
}

function trackerLaunchDisabledReason(
  serverError: string,
  launching: boolean,
  selectedJob: TrackerJobOption | undefined
): string | null {
  if (launching) return null;
  if (serverError) {
    return "Local agent server offline — run npm run dev from the project folder, then Retry connection below.";
  }
  if (!selectedJob) return "Pick a job in the Tracked job dropdown, or use Fill with Agent on a tracker row.";
  if (!selectedJob.link?.trim()) {
    return "This tracker row has no posting URL. Edit it in Application tracker and add an https:// application link.";
  }
  if (!/^https?:\/\//i.test(selectedJob.link.trim())) {
    return "Posting link must start with http:// or https:// (LinkedIn-only links often need the direct Greenhouse/Ashby URL).";
  }
  return null;
}

export function AgentTab(props: {
  jobs: TrackerJobOption[];
  selectedJobId: string;
  onSelectJobId: (id: string) => void;
  onMarkApplied: (appId: string) => void;
  focusLaunch?: boolean;
  onFocusLaunchClear?: () => void;
}) {
  const t = useGrokTheme();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [serverError, setServerError] = useState<string>("");
  const [profile, setProfile] = useState<ApplicantProfile | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");
  const [runs, setRuns] = useState<FillRun[]>([]);
  const [activeRunId, setActiveRunId] = useState<string>("");
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [customCompany, setCustomCompany] = useState("");
  const [customRole, setCustomRole] = useState("");
  const [newQaPattern, setNewQaPattern] = useState("");
  const [newQaAnswer, setNewQaAnswer] = useState("");

  const activeRun = runs.find((r) => r.id === activeRunId) ?? runs[0] ?? null;

  const loadAll = async () => {
    try {
      const [h, p, r] = await Promise.all([fetchHealth(), fetchProfile(), fetchRuns()]);
      setHealth(h);
      setProfile(p);
      setRuns(r.runs);
      setServerError("");
      if (!activeRunId && r.runs.length > 0) setActiveRunId(r.runs[0].id);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Local agent server is not reachable.");
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  // Poll active run while it is starting / navigating / filling
  useEffect(() => {
    if (!activeRun) return;
    if (!["starting", "navigating", "filling"].includes(activeRun.status)) return;
    const timer = window.setInterval(async () => {
      try {
        const latest = await fetchRun(activeRun.id);
        setRuns((prev) => prev.map((r) => (r.id === latest.id ? latest : r)));
      } catch {
        // ignore transient poll error
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeRun?.id, activeRun?.status]);

  const selectedJob = props.jobs.find((j) => j.id === props.selectedJobId);

  const handleSaveProfile = async () => {
    if (!profile) return;
    setSavingProfile(true);
    setProfileNotice("");
    try {
      const saved = await updateProfile(profile);
      setProfile(saved);
      const h = await fetchHealth();
      setHealth(h);
      setProfileNotice("Profile saved to data/applicant-profile.json.");
    } catch (err) {
      setProfileNotice(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const launchForJob = async (job: JobContext) => {
    setLaunchError("");
    setLaunching(true);
    props.onFocusLaunchClear?.();
    try {
      const created = await startFillRun(job);
      setRuns((prev) => [created, ...prev]);
      setActiveRunId(created.id);
    } catch (err) {
      setLaunchError(err instanceof Error ? err.message : "Could not launch agent.");
    } finally {
      setLaunching(false);
    }
  };

  const handleLaunchTrackerJob = () => {
    if (!selectedJob) return;
    if (!selectedJob.link || !/^https?:\/\//i.test(selectedJob.link)) {
      setLaunchError("This application row does not have an http(s) posting link yet. Add one in the tracker or paste a custom URL below.");
      return;
    }
    void launchForJob({
      appId: selectedJob.id,
      company: selectedJob.company,
      role: selectedJob.role,
      url: selectedJob.link,
      location: selectedJob.location,
      notes: selectedJob.notes,
      research: selectedJob.research,
    });
  };

  const handleLaunchCustom = () => {
    if (!/^https?:\/\//i.test(customUrl.trim())) {
      setLaunchError("Enter a valid http(s) job application URL.");
      return;
    }
    void launchForJob({
      company: customCompany.trim() || "Custom Application",
      role: customRole.trim(),
      url: customUrl.trim(),
    });
  };

  const handleRefreshShot = async () => {
    if (!activeRun) return;
    try {
      const updated = await refreshRunScreenshot(activeRun.id);
      setRuns((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      setLaunchError(err instanceof Error ? err.message : "Could not refresh screenshot.");
    }
  };

  const handleCloseTab = async () => {
    if (!activeRun) return;
    try {
      const updated = await closeRun(activeRun.id);
      setRuns((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch {
      // ignore
    }
  };

  const addCustomQA = () => {
    if (!profile || !newQaPattern.trim() || !newQaAnswer.trim()) return;
    const next = {
      ...profile,
      customQA: [
        ...profile.customQA,
        { id: "qa_" + Date.now().toString(36), pattern: newQaPattern.trim(), answer: newQaAnswer.trim() },
      ],
    };
    setProfile(next);
    setNewQaPattern("");
    setNewQaAnswer("");
  };

  const removeCustomQA = (id: string) => {
    if (!profile) return;
    setProfile({ ...profile, customQA: profile.customQA.filter((q) => q.id !== id) });
  };

  const trackerLaunchBlocked = trackerLaunchDisabledReason(serverError, launching, selectedJob);
  const canStartTrackerJob = !trackerLaunchBlocked;

  const gridStyle: CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: 12,
  };
  const launchPanelStyle: CSSProperties = {
    border:
      props.focusLaunch && selectedJob
        ? "2px solid " + t.border.focus
        : "1px solid " + t.border.subtle,
    borderRadius: t.radius.lg,
    padding: props.focusLaunch && selectedJob ? 14 : 0,
    boxSizing: "border-box",
  };
  const fieldStyle: CSSProperties = {
    fontFamily: t.font.family,
    fontSize: t.font.body1.fontSize,
    color: t.text.primary,
    background: t.bg.base,
    border: "1px solid " + t.border.default,
    borderRadius: t.radius.md,
    padding: "8px 10px",
    width: "100%",
    boxSizing: "border-box",
  };

  return (
    <>
      <Callout tone="info" lead="Two different “submit” actions">
        <strong>Start a fill run in this hub:</strong> Application tracker → Fill with Agent on a row, then Auto-fill Agent →{" "}
        <strong>Start fill in Chrome</strong> (or paste a custom URL below). That tells the local agent to open Chrome and fill the form.
        <br />
        <br />
        <strong>Submit the job application:</strong> only in the Chrome window — review every field, handle CAPTCHA/EEO, then click the employer&apos;s Submit/Apply button. The hub intentionally never clicks Submit (safety rule).
      </Callout>

      <div style={launchPanelStyle}>
        <Section
          heading="1. Start application fill"
          caption="Pick a tracked job or paste a posting URL, then start the agent. Chrome opens on your Mac; nothing is submitted until you click Submit on the employer's site."
        >
          {props.focusLaunch && selectedJob ? (
            <Callout tone="success" lead={`Ready: ${selectedJob.company}`}>
              You opened this from the tracker. Click <strong>Start fill in Chrome</strong> below — that is the button that launches the agent (there is no separate Submit in this tab).
            </Callout>
          ) : null}
          <div style={gridStyle}>
            <Select
              label="Tracked job"
              options={[
                { value: "", label: "Select a job from tracker…" },
                ...props.jobs.map((j) => ({
                  value: j.id,
                  label: `${j.company} — ${j.role || "Role"} (${j.status})`,
                })),
              ]}
              value={props.selectedJobId}
              onChange={props.onSelectJobId}
            />
          </div>
          {selectedJob ? (
            <Text>
              <strong>{selectedJob.company}</strong> — {selectedJob.role || "Role not set"} ·{" "}
              {selectedJob.link ? (
                <a href={selectedJob.link} target="_blank" rel="noreferrer">
                  {selectedJob.link}
                </a>
              ) : (
                "No posting link saved"
              )}
            </Text>
          ) : null}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <Button
              label={launching ? "Launching Chrome…" : "Start fill in Chrome"}
              icon="plus"
              variant="primary"
              disabled={!canStartTrackerJob}
              onClick={handleLaunchTrackerJob}
            />
            {trackerLaunchBlocked ? (
              <span style={{ fontSize: t.font.subtext.fontSize, color: t.text.warning, maxWidth: 520 }}>
                {trackerLaunchBlocked}
              </span>
            ) : (
              <span style={{ fontSize: t.font.subtext.fontSize, color: t.text.secondary }}>
                Opens Google Chrome and fills the form — you submit in Chrome when ready.
              </span>
            )}
          </div>

          <div style={{ borderTop: "1px solid " + t.border.subtle, paddingTop: 12, display: "grid", gap: 10 }}>
            <Text>
              <strong>Or fill any custom posting URL</strong>
            </Text>
            <div style={gridStyle}>
              <Input
                label="Application URL"
                value={customUrl}
                onChange={setCustomUrl}
                placeholder="https://job-boards.greenhouse.io/..."
              />
              <Input label="Company (optional)" value={customCompany} onChange={setCustomCompany} placeholder="e.g. Mapbox" />
              <Input label="Role (optional)" value={customRole} onChange={setCustomRole} placeholder="e.g. SDR" />
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <Button
                label="Start custom URL in Chrome"
                variant="primary"
                disabled={launching || Boolean(serverError) || !customUrl.trim()}
                onClick={handleLaunchCustom}
              />
              {serverError ? (
                <span style={{ fontSize: t.font.subtext.fontSize, color: t.text.warning }}>{trackerLaunchBlocked}</span>
              ) : !customUrl.trim() ? (
                <span style={{ fontSize: t.font.subtext.fontSize, color: t.text.secondary }}>Paste a direct application URL first.</span>
              ) : null}
            </div>
          </div>
          {launchError ? <Callout tone="danger" lead="Could not start run">{launchError}</Callout> : null}
        </Section>
      </div>

      <Section
        heading="2. Local agent status"
        caption="Runs locally on http://127.0.0.1:4321 using your installed Google Chrome. Your profile stays on disk in data/applicant-profile.json (gitignored)."
      >
        {serverError ? (
          <>
            <Callout tone="warning" lead="Local agent server is offline">
              {serverError} Start both the Hub UI and the local agent server together from Terminal:
            </Callout>
            <CodeBlock language="bash">{"cd /Users/polar-bear/brets-search-hub && npm run dev"}</CodeBlock>
            <div>
              <Button label="Retry connection" onClick={() => void loadAll()} />
            </div>
          </>
        ) : health ? (
          <>
            <Table
              columns={["Component", "Status", "Detail"]}
              rows={[
                [
                  "Google Chrome",
                  health.chromeFound ? { text: "Ready", tone: "success" } : { text: "Not found", tone: "danger" },
                  health.chromePath || "Install Google Chrome or set AGENT_CHROME_PATH",
                ],
                [
                  "Resume file",
                  health.resumeFileExists ? { text: "Found", tone: "success" } : { text: "Not set", tone: "warning" },
                  profile?.resumePath || "Set your PDF/DOCX resume path below to enable auto-upload",
                ],
                [
                  "Local LLM (llama-server)",
                  health.localLlmReachable ? { text: "Connected", tone: "success" } : { text: "Offline (optional)", tone: "neutral" },
                  health.localLlmReachable
                    ? health.localLlmUrl
                    : `Start with \`npm run dev local\` to answer open-ended questions locally via phi-4`,
                ],
                [
                  "Anthropic API fallback",
                  health.anthropicConfigured ? { text: "Configured", tone: "info" } : { text: "Not set", tone: "neutral" },
                  health.anthropicConfigured ? "ANTHROPIC_API_KEY detected" : "Optional — set ANTHROPIC_API_KEY if you want cloud fallback",
                ],
              ]}
            />
            <div>
              <Button label="Refresh status" variant="quiet" onClick={() => void loadAll()} />
            </div>
          </>
        ) : (
          <Text>Checking local agent server…</Text>
        )}
      </Section>

      {activeRun ? (
        <Section
          heading={`3. Active run: ${activeRun.job.company}${activeRun.job.role ? " — " + activeRun.job.role : ""}`}
          caption={`ATS: ${activeRun.ats} · Run ID: ${activeRun.id}${activeRun.llmUsed ? " · AI answers via " + activeRun.llmUsed : ""}`}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <Status tone={runStatusTone(activeRun.status)}>
                {activeRun.status === "ready_for_review" ? "Ready for your review in Chrome (NOT submitted)" : activeRun.status}
              </Status>
              {activeRun.pageUrl ? (
                <a href={activeRun.pageUrl} target="_blank" rel="noreferrer" style={{ fontSize: t.font.subtext.fontSize }}>
                  {activeRun.pageUrl}
                </a>
              ) : null}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {activeRun.job.appId ? (
                <Button
                  label="Mark Applied in Tracker"
                  variant="primary"
                  onClick={() => props.onMarkApplied(activeRun.job.appId!)}
                />
              ) : null}
              <Button label="Refresh screenshot" variant="quiet" onClick={() => void handleRefreshShot()} />
              {activeRun.status !== "closed" ? (
                <Button label="Close browser tab" variant="quiet" onClick={() => void handleCloseTab()} />
              ) : null}
            </div>
          </div>

          {activeRun.status === "ready_for_review" ? (
            <Callout tone="success" lead="Fill complete — submit in Chrome, not here">
              <NumberedList
                items={[
                  "Bring the Chrome window the agent opened to the front (check your Dock if you do not see it).",
                  "Review every field, complete any CAPTCHA, and answer voluntary EEO/demographic questions yourself.",
                  "Click the employer's Submit / Apply / Send application button on their form.",
                  "After the site confirms submission, return here and click Mark Applied in Tracker (optional).",
                ]}
              />
            </Callout>
          ) : null}
          {activeRun.error ? <Callout tone="danger" lead="Agent error">{activeRun.error}</Callout> : null}
          {activeRun.warnings.map((w, idx) => (
            <Callout key={idx} tone="warning" lead="Attention needed">
              {w}
            </Callout>
          ))}

          {activeRun.fields.length > 0 ? (
            <Table
              columns={["Field", "Type", "Status", "Value / Note"]}
              rows={activeRun.fields.map((f) => [
                <span>
                  {f.label}
                  {f.required ? " *" : ""}
                </span>,
                f.kind,
                { text: fieldStatusLabel(f.status), tone: fieldStatusTone(f.status) },
                f.value ? `${f.value}${f.reason ? ` (${f.reason})` : ""}` : f.reason || "—",
              ])}
            />
          ) : null}

          {activeRun.hasScreenshot ? (
            <div style={{ display: "grid", gap: 6 }}>
              <Text>
                <strong>Latest Chrome screenshot</strong>
              </Text>
              <img
                src={screenshotUrl(activeRun.id, activeRun.screenshotVersion)}
                alt="Filled application preview"
                style={{
                  width: "100%",
                  maxWidth: 920,
                  borderRadius: t.radius.md,
                  border: "1px solid " + t.border.default,
                }}
              />
            </div>
          ) : null}

          <details style={{ border: "1px solid " + t.border.subtle, borderRadius: t.radius.md, padding: "8px 12px" }}>
            <summary style={{ cursor: "pointer", fontSize: t.font.subtext.fontSize, color: t.text.secondary }}>
              Step log ({activeRun.logs.length})
            </summary>
            <div style={{ marginTop: 8, fontFamily: "ui-monospace, monospace", fontSize: 12, display: "grid", gap: 4 }}>
              {activeRun.logs.map((l, i) => (
                <div key={i} style={{ color: l.level === "error" ? t.text.danger : l.level === "warn" ? t.text.warning : t.text.secondary }}>
                  [{l.ts.slice(11, 19)}] {l.message}
                </div>
              ))}
            </div>
          </details>
        </Section>
      ) : null}

      {runs.length > 1 ? (
        <Section heading="Recent agent runs" collapsible defaultOpen={false}>
          <Table
            columns={["Started", "Company", "Role", "ATS", "Status", ""]}
            rows={runs.map((r) => [
              r.startedAt.slice(0, 16).replace("T", " "),
              r.job.company,
              r.job.role || "—",
              r.ats,
              { text: r.status, tone: runStatusTone(r.status) },
              <Button label="Inspect" variant="quiet" onClick={() => setActiveRunId(r.id)} />,
            ])}
          />
        </Section>
      ) : null}

      {profile ? (
        <Section
          heading="Applicant profile & resume settings"
          caption="Saved locally to data/applicant-profile.json (never committed). Fill in your email, phone, LinkedIn, and local resume file path once."
          collapsible
          defaultOpen={!health?.resumeFileExists || !profile.email}
        >
          <div style={gridStyle}>
            <Input label="First name" value={profile.firstName} onChange={(v) => setProfile({ ...profile, firstName: v })} />
            <Input label="Last name" value={profile.lastName} onChange={(v) => setProfile({ ...profile, lastName: v })} />
            <Input label="Email" type="email" value={profile.email} onChange={(v) => setProfile({ ...profile, email: v })} placeholder="keepdevops@gmail.com" />
            <Input label="Phone" type="tel" value={profile.phone} onChange={(v) => setProfile({ ...profile, phone: v })} placeholder="(555) 555-5555" />
            <Input label="City" value={profile.city} onChange={(v) => setProfile({ ...profile, city: v })} />
            <Input label="State" value={profile.state} onChange={(v) => setProfile({ ...profile, state: v })} />
            <Input label="ZIP / Postal" value={profile.zip} onChange={(v) => setProfile({ ...profile, zip: v })} />
            <Input label="Country" value={profile.country} onChange={(v) => setProfile({ ...profile, country: v })} />
            <Input label="Street address (optional)" value={profile.address} onChange={(v) => setProfile({ ...profile, address: v })} />
            <Input label="LinkedIn URL" value={profile.linkedinUrl} onChange={(v) => setProfile({ ...profile, linkedinUrl: v })} placeholder="https://www.linkedin.com/in/..." />
            <Input label="GitHub URL (optional)" value={profile.githubUrl} onChange={(v) => setProfile({ ...profile, githubUrl: v })} />
            <Input label="Portfolio / Website (optional)" value={profile.portfolioUrl} onChange={(v) => setProfile({ ...profile, portfolioUrl: v })} />
            <Input label="Current company" value={profile.currentCompany} onChange={(v) => setProfile({ ...profile, currentCompany: v })} />
            <Input label="Current title" value={profile.currentTitle} onChange={(v) => setProfile({ ...profile, currentTitle: v })} />
            <Input label="School" value={profile.educationSchool} onChange={(v) => setProfile({ ...profile, educationSchool: v })} />
            <Input label="Degree" value={profile.educationDegree} onChange={(v) => setProfile({ ...profile, educationDegree: v })} />
            <Input label="Major / Field of study" value={profile.educationMajor} onChange={(v) => setProfile({ ...profile, educationMajor: v })} />
          </div>

          <div style={gridStyle}>
            <Input
              label="Resume file path on this Mac (PDF or DOCX)"
              value={profile.resumePath}
              onChange={(v) => setProfile({ ...profile, resumePath: v })}
              placeholder="/Users/polar-bear/Documents/Bret_Kuhne_Resume.pdf"
            />
            <Input
              label="Cover letter file path (optional)"
              value={profile.coverLetterPath}
              onChange={(v) => setProfile({ ...profile, coverLetterPath: v })}
              placeholder="/Users/polar-bear/Documents/Cover_Letter.pdf"
            />
          </div>

          <div style={gridStyle}>
            <Select
              label="Authorized to work in the US?"
              options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]}
              value={profile.authorizedToWorkInUS ? "yes" : "no"}
              onChange={(v) => setProfile({ ...profile, authorizedToWorkInUS: v === "yes" })}
            />
            <Select
              label="Require visa sponsorship?"
              options={[{ value: "no", label: "No" }, { value: "yes", label: "Yes" }]}
              value={profile.requiresSponsorship ? "yes" : "no"}
              onChange={(v) => setProfile({ ...profile, requiresSponsorship: v === "yes" })}
            />
            <Select
              label="Relocation / onsite questions"
              options={[
                { value: "ask", label: "Leave for me to answer (recommended)" },
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
              ]}
              value={profile.willingToRelocate}
              onChange={(v) => setProfile({ ...profile, willingToRelocate: v as ApplicantProfile["willingToRelocate"] })}
            />
            <Select
              label="Voluntary EEO / demographic fields"
              options={[
                { value: "skip", label: "Leave untouched for me" },
                { value: "decline", label: "Auto-pick Decline / Prefer not to answer" },
              ]}
              value={profile.eeoPolicy}
              onChange={(v) => setProfile({ ...profile, eeoPolicy: v as ApplicantProfile["eeoPolicy"] })}
            />
            <Input label="Years of B2B sales experience" value={profile.yearsSalesExperience} onChange={(v) => setProfile({ ...profile, yearsSalesExperience: v })} />
            <Input label="Years of titled SDR/BDR experience" value={profile.yearsSdrExperience} onChange={(v) => setProfile({ ...profile, yearsSdrExperience: v })} />
            <Input label="Desired salary / OTE (optional)" value={profile.desiredSalary} onChange={(v) => setProfile({ ...profile, desiredSalary: v })} placeholder="Leave blank to review per job" />
            <Input label="Start date / availability" value={profile.startDate} onChange={(v) => setProfile({ ...profile, startDate: v })} />
            <Input label="How did you hear about us?" value={profile.howDidYouHear} onChange={(v) => setProfile({ ...profile, howDidYouHear: v })} />
          </div>

          <div style={gridStyle}>
            <Select
              label="AI backend for custom screening questions"
              options={[
                { value: "auto", label: "Auto (local llama-server, then Anthropic if set)" },
                { value: "local", label: "Local llama-server only" },
                { value: "anthropic", label: "Anthropic Claude API only" },
                { value: "none", label: "Disabled (profile + Custom Q&A only)" },
              ]}
              value={profile.llmProvider}
              onChange={(v) => setProfile({ ...profile, llmProvider: v as ApplicantProfile["llmProvider"] })}
            />
            <Input
              label="Local LLM URL"
              value={profile.localLlmUrl}
              onChange={(v) => setProfile({ ...profile, localLlmUrl: v })}
              placeholder="http://127.0.0.1:8080"
            />
            <Input
              label="Local LLM model name"
              value={profile.localLlmModel}
              onChange={(v) => setProfile({ ...profile, localLlmModel: v })}
            />
          </div>

          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ ...t.font.label, color: t.text.secondary }}>Resume summary (grounding facts for AI answers)</span>
            <textarea
              rows={4}
              value={profile.resumeSummary}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setProfile({ ...profile, resumeSummary: e.target.value })}
              style={{ ...fieldStyle, resize: "vertical" }}
            />
          </label>

          <div style={{ display: "grid", gap: 8 }}>
            <Text>
              <strong>Custom Q&A rules</strong> (exact keyword/regex match before calling AI)
            </Text>
            {profile.customQA.length > 0 ? (
              <Table
                columns={["Question pattern", "Answer", ""]}
                rows={profile.customQA.map((q) => [
                  q.pattern,
                  q.answer,
                  <Button label="Remove" variant="quiet" onClick={() => removeCustomQA(q.id)} />,
                ])}
              />
            ) : null}
            <div style={gridStyle}>
              <Input label="Match pattern (keyword or regex)" value={newQaPattern} onChange={setNewQaPattern} placeholder="e.g. cold call|dialer" />
              <Input label="Answer to enter" value={newQaAnswer} onChange={setNewQaAnswer} placeholder="Your truthful answer" />
            </div>
            <div>
              <Button label="Add Q&A rule" variant="quiet" onClick={addCustomQA} disabled={!newQaPattern.trim() || !newQaAnswer.trim()} />
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <Button
              label={savingProfile ? "Saving…" : "Save profile"}
              variant="primary"
              disabled={savingProfile}
              onClick={() => void handleSaveProfile()}
            />
            {profileNotice ? <span style={{ fontSize: t.font.subtext.fontSize, color: t.text.secondary }}>{profileNotice}</span> : null}
          </div>
        </Section>
      ) : null}
    </>
  );
}
