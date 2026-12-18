import type { ApplicantProfile, JobContext, ScannedField } from "./types.ts";

export type FieldMatchResult =
  | { action: "fill"; value: string; source: "profile" | "custom_qa" }
  | { action: "upload"; fileType: "resume" | "coverLetter" }
  | { action: "eeo"; decline: boolean }
  | { action: "llm"; promptHint?: string }
  | { action: "needs_review"; reason: string };

function combinedText(field: ScannedField): string {
  return [field.label, field.ariaLabel, field.placeholder, field.name, field.id]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function isEeoField(text: string): boolean {
  return /\b(gender|sex\b|pronoun|race|ethnic|hispanic|latino|veteran|disability|disabled|demographic|self[- ]?identif|eeo|equal employment|sexual orientation|lgbtq|transgender)\b/i.test(
    text
  );
}

export function matchOption(options: string[], desired: string): string | null {
  if (!desired.trim() || options.length === 0) return null;
  const target = norm(desired);
  if (!target) return null;

  // 1. Exact normalized match
  for (const opt of options) {
    if (norm(opt) === target) return opt;
  }

  // 2. Yes / No normalization
  if (target === "yes" || target === "true") {
    const yes = options.find((o) => /^(yes|i am|authorized|true)\b/i.test(o.trim()));
    if (yes) return yes;
  }
  if (target === "no" || target === "false") {
    const no = options.find((o) => /^(no|i do not|not required|false)\b/i.test(o.trim()));
    if (no) return no;
  }

  // 3. Decline / prefer not to answer for EEO
  if (target === "decline") {
    const dec = options.find((o) =>
      /(decline|prefer not|do not wish|don't wish|choose not|rather not|not to disclose|not to self)/i.test(o)
    );
    if (dec) return dec;
  }

  // 4. Starts-with or substring match (ignore placeholder options like "Select...")
  const validOptions = options.filter((o) => !/^(select|choose|--|please select)/i.test(o.trim()));
  for (const opt of validOptions) {
    const n = norm(opt);
    if (n && (n.startsWith(target) || target.startsWith(n))) return opt;
  }
  for (const opt of validOptions) {
    const n = norm(opt);
    if (n && (n.includes(target) || target.includes(n))) return opt;
  }

  return null;
}

export function matchFieldDeterministic(
  field: ScannedField,
  profile: ApplicantProfile,
  job: JobContext
): FieldMatchResult {
  const text = combinedText(field);
  const low = text.toLowerCase();

  // 1. File uploads
  if (field.kind === "file") {
    if (/cover\s*letter/i.test(low)) {
      return { action: "upload", fileType: "coverLetter" };
    }
    if (/resume|cv\b|curriculum|attach|upload|document/i.test(low) || !low) {
      return { action: "upload", fileType: "resume" };
    }
    return { action: "needs_review", reason: "Unrecognized file upload field" };
  }

  // 2. Voluntary EEO / demographic questions
  if (isEeoField(low)) {
    return { action: "eeo", decline: profile.eeoPolicy === "decline" };
  }

  // 3. Contact & identity fields
  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(" ").trim();
  const fullLocation = [profile.city, profile.state].filter(Boolean).join(", ").trim();

  if (/\b(first|given)\s*name\b|\bfname\b/i.test(low)) {
    return profile.firstName
      ? { action: "fill", value: profile.firstName, source: "profile" }
      : { action: "needs_review", reason: "First name not set in profile" };
  }
  if (/\b(last|family|sur)\s*name\b|\blname\b/i.test(low)) {
    return profile.lastName
      ? { action: "fill", value: profile.lastName, source: "profile" }
      : { action: "needs_review", reason: "Last name not set in profile" };
  }
  if (/\b(preferred\s*name|nickname)\b/i.test(low)) {
    return profile.firstName
      ? { action: "fill", value: profile.firstName, source: "profile" }
      : { action: "needs_review", reason: "Preferred name not set in profile" };
  }
  if (
    (/\bfull\s*name\b|\byour\s*name\b|\blegal\s*name\b|^name\b/i.test(low) ||
      field.name.toLowerCase() === "name") &&
    !/company|school|university|employer|referral|manager|contact/i.test(low)
  ) {
    return fullName
      ? { action: "fill", value: fullName, source: "profile" }
      : { action: "needs_review", reason: "Full name not set in profile" };
  }

  if (field.kind === "email" || /\be-?mail\b/i.test(low)) {
    return profile.email
      ? { action: "fill", value: profile.email, source: "profile" }
      : { action: "needs_review", reason: "Email not set in profile" };
  }

  if (field.kind === "tel" || /\b(phone|mobile|cell|telephone)\b/i.test(low)) {
    return profile.phone
      ? { action: "fill", value: profile.phone, source: "profile" }
      : { action: "needs_review", reason: "Phone number not set in profile" };
  }

  if (/linkedin/i.test(low)) {
    return profile.linkedinUrl
      ? { action: "fill", value: profile.linkedinUrl, source: "profile" }
      : { action: "needs_review", reason: "LinkedIn URL not set in profile" };
  }
  if (/github/i.test(low)) {
    return profile.githubUrl
      ? { action: "fill", value: profile.githubUrl, source: "profile" }
      : { action: "needs_review", reason: "GitHub URL not set in profile" };
  }
  if (/\b(portfolio|personal\s*website|website|homepage)\b/i.test(low)) {
    const url = profile.portfolioUrl || profile.linkedinUrl;
    return url
      ? { action: "fill", value: url, source: "profile" }
      : { action: "needs_review", reason: "Website/portfolio URL not set in profile" };
  }

  // 4. Address / Location fields
  if (/\b(zip|postal)\b/i.test(low)) {
    return profile.zip
      ? { action: "fill", value: profile.zip, source: "profile" }
      : { action: "needs_review", reason: "ZIP / postal code not set in profile" };
  }
  if (/\b(street\s*address|mailing\s*address|home\s*address)\b/i.test(low)) {
    return profile.address
      ? { action: "fill", value: profile.address, source: "profile" }
      : { action: "needs_review", reason: "Street address not set in profile" };
  }
  if (/\bcity\b/i.test(low) && !/state/i.test(low)) {
    return profile.city
      ? { action: "fill", value: profile.city, source: "profile" }
      : { action: "needs_review", reason: "City not set in profile" };
  }
  if (/\b(state|province)\b/i.test(low) && !/united states|authorized|city/i.test(low)) {
    return profile.state
      ? { action: "fill", value: profile.state, source: "profile" }
      : { action: "needs_review", reason: "State not set in profile" };
  }
  if (/\bcountry\b/i.test(low) && !/authorized|sponsor|visa/i.test(low)) {
    return profile.country
      ? { action: "fill", value: profile.country, source: "profile" }
      : { action: "needs_review", reason: "Country not set in profile" };
  }
  if (/\b(location|where are you located|current location|city,\s*state)\b/i.test(low) && !/relocat/i.test(low)) {
    return fullLocation
      ? { action: "fill", value: fullLocation, source: "profile" }
      : { action: "needs_review", reason: "Location not set in profile" };
  }

  // 5. Work history & education
  if (/\b(current\s*company|most\s*recent\s*company|current\s*employer|organization)\b/i.test(low)) {
    return profile.currentCompany
      ? { action: "fill", value: profile.currentCompany, source: "profile" }
      : { action: "needs_review", reason: "Current company not set in profile" };
  }
  if (/\b(current\s*title|most\s*recent\s*title|current\s*role|job\s*title)\b/i.test(low)) {
    return profile.currentTitle
      ? { action: "fill", value: profile.currentTitle, source: "profile" }
      : { action: "needs_review", reason: "Current title not set in profile" };
  }
  if (/\b(school|university|college|institution)\b/i.test(low)) {
    return profile.educationSchool
      ? { action: "fill", value: profile.educationSchool, source: "profile" }
      : { action: "needs_review", reason: "School not set in profile" };
  }
  if (/\b(degree|highest\s*level\s*of\s*education)\b/i.test(low)) {
    return profile.educationDegree
      ? { action: "fill", value: profile.educationDegree, source: "profile" }
      : { action: "needs_review", reason: "Degree not set in profile" };
  }
  if (/\b(major|discipline|field\s*of\s*study)\b/i.test(low)) {
    return profile.educationMajor
      ? { action: "fill", value: profile.educationMajor, source: "profile" }
      : { action: "needs_review", reason: "Major not set in profile" };
  }

  // 6. Work authorization, visa sponsorship, relocation
  if (/\b(sponsor|sponsorship|visa)\b/i.test(low)) {
    return {
      action: "fill",
      value: profile.requiresSponsorship ? "Yes" : "No",
      source: "profile",
    };
  }
  if (/\b(authorized|eligible|legally\s*(permitted|allowed|entitled))\b.*\b(work|employ)/i.test(low)) {
    return {
      action: "fill",
      value: profile.authorizedToWorkInUS ? "Yes" : "No",
      source: "profile",
    };
  }
  if (/\b(relocat\w*|commut\w*|onsite|on-site|in-?person|hybrid|office\s*days)\b/i.test(low)) {
    if (profile.willingToRelocate === "yes") {
      return { action: "fill", value: "Yes", source: "profile" };
    }
    if (profile.willingToRelocate === "no") {
      return { action: "fill", value: "No", source: "profile" };
    }
    return {
      action: "needs_review",
      reason: "Relocation / onsite question — set to 'Ask me' in your profile",
    };
  }

  // 7. Compensation, start date, referral source
  if (/\b(salary|compensation|pay\s*expectation|desired\s*pay|ote)\b/i.test(low)) {
    return profile.desiredSalary
      ? { action: "fill", value: profile.desiredSalary, source: "profile" }
      : { action: "needs_review", reason: "Desired salary not set in profile" };
  }
  if (/\b(start\s*date|when\s*can\s*you\s*start|earliest\s*start|notice\s*period|availability)\b/i.test(low)) {
    return profile.startDate
      ? { action: "fill", value: profile.startDate, source: "profile" }
      : { action: "needs_review", reason: "Start date not set in profile" };
  }
  if (/\b(how\s*did\s*you\s*hear|referral\s*source|where\s*did\s*you\s*(find|see|hear))\b/i.test(low)) {
    return profile.howDidYouHear
      ? { action: "fill", value: profile.howDidYouHear, source: "profile" }
      : { action: "needs_review", reason: "Referral source not set in profile" };
  }

  // 8. Years of experience (distinguish titled SDR/BDR quota experience vs general sales)
  if (/\byears?\b.*\b(experience|sales|sdr|bdr|outbound)\b/i.test(low)) {
    if (/\b(sdr|bdr|sales\s*development|business\s*development|quota[- ]?carrying)\b/i.test(low)) {
      return profile.yearsSdrExperience !== ""
        ? { action: "fill", value: profile.yearsSdrExperience, source: "profile" }
        : { action: "needs_review", reason: "Years of SDR/BDR experience not set in profile" };
    }
    return profile.yearsSalesExperience !== ""
      ? { action: "fill", value: profile.yearsSalesExperience, source: "profile" }
      : { action: "needs_review", reason: "Years of sales experience not set in profile" };
  }

  // 9. User-defined custom Q&A rules
  for (const qa of profile.customQA) {
    const pat = qa.pattern.trim();
    if (!pat || !qa.answer.trim()) continue;
    try {
      const re = new RegExp(pat, "i");
      if (re.test(text)) {
        return { action: "fill", value: qa.answer.trim(), source: "custom_qa" };
      }
    } catch {
      if (low.includes(pat.toLowerCase())) {
        return { action: "fill", value: qa.answer.trim(), source: "custom_qa" };
      }
    }
  }

  // 10. Cover letter / "Why this company" textarea
  if (field.kind === "textarea" && /why.*(company|interest|role|apply|work\s*(here|at|for|with)|join|us\b)/i.test(low)) {
    if (job.research?.pitch && profile.llmProvider === "none") {
      return { action: "fill", value: job.research.pitch, source: "profile" };
    }
    return { action: "llm", promptHint: "Use the company research and Bret's pitch to answer concisely." };
  }

  // 11. Checkboxes (consent, privacy policy, terms) — flag for manual review so user confirms legal attestations
  if (field.kind === "checkbox") {
    return {
      action: "needs_review",
      reason: "Checkbox / attestation — please review and check manually if appropriate",
    };
  }

  // 12. Remaining questions -> delegate to LLM if available, else needs_review
  return { action: "llm" };
}
