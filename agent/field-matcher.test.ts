import assert from "node:assert/strict";
import test from "node:test";
import { isEeoField, matchFieldDeterministic, matchOption } from "./field-matcher.ts";
import { DEFAULT_PROFILE } from "./profile-store.ts";
import type { ApplicantProfile, JobContext, ScannedField } from "./types.ts";

const profile: ApplicantProfile = {
  ...DEFAULT_PROFILE,
  email: "keepdevops@gmail.com",
  phone: "310-555-0199",
  linkedinUrl: "https://www.linkedin.com/in/bretkuhne",
  zip: "90277",
  resumePath: "/tmp/resume.pdf",
};

const job: JobContext = {
  company: "Mapbox",
  role: "Sales Development Representative",
  url: "https://jobs.ashbyhq.com/mapbox/d150976a-219c-4370-8c23-3e82942f3eed",
  research: {
    pitch: "I have 20+ years of outbound B2B sales and build agentic AI tools.",
  },
};

function makeField(overrides: Partial<ScannedField>): ScannedField {
  return {
    key: "f_0",
    kind: "text",
    label: "",
    name: "",
    id: "",
    placeholder: "",
    ariaLabel: "",
    required: false,
    currentValue: "",
    options: [],
    ...overrides,
  };
}

test("isEeoField detects voluntary demographic prompts", () => {
  assert.equal(isEeoField("Gender identity"), true);
  assert.equal(isEeoField("Are you Hispanic or Latino?"), true);
  assert.equal(isEeoField("Veteran Status"), true);
  assert.equal(isEeoField("Voluntary Self-Identification of Disability"), true);
  assert.equal(isEeoField("LinkedIn Profile URL"), false);
});

test("matchOption normalizes Yes/No, Decline, and substrings", () => {
  assert.equal(matchOption(["Select...", "Yes, I am authorized", "No"], "Yes"), "Yes, I am authorized");
  assert.equal(matchOption(["Yes", "No, I will not require sponsorship"], "No"), "No, I will not require sponsorship");
  assert.equal(
    matchOption(["Male", "Female", "I don't wish to answer"], "decline"),
    "I don't wish to answer"
  );
  assert.equal(matchOption(["Select state", "California", "New York"], "California"), "California");
});

test("matchFieldDeterministic maps contact, auth, experience, custom Q&A, and file inputs", () => {
  assert.deepEqual(matchFieldDeterministic(makeField({ label: "First Name" }), profile, job), {
    action: "fill",
    value: "Bret",
    source: "profile",
  });
  assert.deepEqual(matchFieldDeterministic(makeField({ kind: "email", label: "Email Address" }), profile, job), {
    action: "fill",
    value: "keepdevops@gmail.com",
    source: "profile",
  });
  assert.deepEqual(matchFieldDeterministic(makeField({ kind: "file", label: "Resume / CV" }), profile, job), {
    action: "upload",
    fileType: "resume",
  });
  assert.deepEqual(
    matchFieldDeterministic(
      makeField({ kind: "radio", label: "Are you legally authorized to work in the United States?" }),
      profile,
      job
    ),
    { action: "fill", value: "Yes", source: "profile" }
  );
  assert.deepEqual(
    matchFieldDeterministic(
      makeField({ kind: "radio", label: "Will you now or in the future require visa sponsorship?" }),
      profile,
      job
    ),
    { action: "fill", value: "No", source: "profile" }
  );
  assert.deepEqual(
    matchFieldDeterministic(
      makeField({ label: "How many years of quota-carrying SDR experience do you have?" }),
      profile,
      job
    ),
    { action: "fill", value: "0", source: "profile" }
  );
  assert.deepEqual(
    matchFieldDeterministic(
      makeField({ label: "How many years of B2B sales experience do you have?" }),
      profile,
      job
    ),
    { action: "fill", value: "20", source: "profile" }
  );
  assert.equal(
    matchFieldDeterministic(makeField({ label: "Tell us about your Salesforce experience" }), profile, job).action,
    "fill"
  );
  assert.deepEqual(
    matchFieldDeterministic(makeField({ kind: "select", label: "Gender" }), profile, job),
    { action: "eeo", decline: false }
  );
  assert.equal(
    matchFieldDeterministic(makeField({ label: "Are you willing to relocate to New York?" }), profile, job).action,
    "needs_review"
  );
});
