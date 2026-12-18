import {
  Page, Section, Text, Table, Rows, Callout, BulletList, Status, CodeBlock, NumberedList,
  Segmented, Select, Input, Button, Bars, Fragment,
  useState, useEffect, useGrokTheme,
  type ChangeEvent, type CSSProperties, type ReactNode,
} from "grok/canvas";
import { AgentTab } from "./components/AgentTab";

// ---------- types ----------
type RoleType = "SDR" | "BDR" | "Recruiter" | "Other";
type AppStatus = "Saved" | "Applied" | "Phone screen" | "Interview" | "Offer" | "Rejected" | "Ghosted";
type Application = {
  id: string; company: string; role: string; type: RoleType; link: string; dateApplied: string;
  status: AppStatus; nextStep: string; followUp: string; contact: string; notes: string;
  location?: string;
};
type Stage = "New" | "Contacted" | "Engaged" | "Meeting booked" | "Disqualified";
type Prospect = {
  id: string; name: string; title: string; company: string; persona: string; stage: Stage;
  done: number[]; notes: string; sample: boolean; salesNavUrl?: string;
};
type Activity = { id: string; date: string; prospectId: string; dials: number; connects: number; emails: number; meetings: number };
type Goals = { dials: number; connects: number; emails: number; meetings: number };
type HubData = {
  apps: Application[];
  prospects: Prospect[];
  activity: Activity[];
  goals: Goals;
  answers: Record<string, string>;
  salesforceDone?: Record<string, boolean>;
  deletedSeedApps?: string[];
  researchNotes?: Record<string, string>;
  planning?: Planning;
  salesforceDoneAt?: Record<string, string>;
  resumeDocs?: Record<string, { status?: ResumeDocStatus; link?: string }>;
  helpOpen?: Record<string, boolean>;
  meddecPractice?: Record<string, { practiced?: boolean; score?: string }>;
};

const ROLE_TYPES: RoleType[] = ["SDR", "BDR", "Recruiter", "Other"];
const STATUSES: AppStatus[] = ["Saved", "Applied", "Phone screen", "Interview", "Offer", "Rejected", "Ghosted"];
const CLOSED: AppStatus[] = ["Offer", "Rejected", "Ghosted"];
const STAGES: Stage[] = ["New", "Contacted", "Engaged", "Meeting booked", "Disqualified"];
const STORE_KEY = "bret-job-search-hub-v1";

// Practice prospects: example data for learning the SDR workflow, not real people.
const SAMPLE_PROSPECTS: Prospect[] = [
  { id: "s1", name: "Alex Rivera (practice)", title: "VP of Sales", company: "Example Co. A", persona: "Economic buyer", stage: "New", done: [], notes: "", sample: true },
  { id: "s2", name: "Jordan Lee (practice)", title: "Sales Operations Manager", company: "Example Co. B", persona: "Champion / user", stage: "Contacted", done: [0, 1], notes: "Replied to first email asking for a one-pager.", sample: true },
  { id: "s3", name: "Sam Patel (practice)", title: "Head of Talent Acquisition", company: "Example Co. C", persona: "Hiring leader", stage: "Engaged", done: [0, 1, 2, 3], notes: "Took a call, wants to see pricing.", sample: true },
  { id: "s4", name: "Casey Nguyen (practice)", title: "Director of Operations", company: "Example Co. D", persona: "Technical evaluator", stage: "New", done: [], notes: "", sample: true },
];

const EMPTY: HubData = {
  apps: [],
  prospects: SAMPLE_PROSPECTS,
  activity: [],
  goals: { dials: 60, connects: 6, emails: 40, meetings: 1 },
  answers: {},
  deletedSeedApps: [],
  researchNotes: {},
};
// ---------- applications imported from Gmail (confirmation emails, Dec 16, 2026) ----------
const SEED_APPS: Application[] = [
  { id: "seed-gh-swoogo-20261216", company: "Swoogo", role: "Sales Development Representative (SDR)", type: "SDR", link: "https://swoogo.events/careers/job-listing/4760289005/?gh_jid=4760289005", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "", notes: "Greenhouse confirmation. Bret confirmed this was an SDR role; Swoogo's Greenhouse board lists one SDR opening: Sales Development Representative (SDR), Remote US." },
  { id: "seed-gh-siteline-20261216", company: "Siteline", role: "Sales Development Representative (SDR), Inbound", type: "SDR", link: "http://siteline.com/careers-listing?gh_jid=4736437006", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "", notes: "Greenhouse confirmation sent from siteline.com. Role named in the email." },
  { id: "seed-gh-ascend-20261216", company: "Ascend", role: "Sales Development Representative", type: "SDR", link: "https://job-boards.greenhouse.io/ascend21/jobs/5511703008", dateApplied: "2026-12-16", status: "Rejected", nextStep: "", followUp: "", contact: "", notes: "Rejected Dec 17, 2026 (3:19 PM PT, no-reply@useascend.com, \"Update From Ascend\": not moving forward for Sales Development Representative). Original Greenhouse confirmation Dec 16, 2026." },
  { id: "seed-gh-remotepeople-20261216", company: "Remote People", role: "Sales Development Representative (SDR) US", type: "SDR", link: "https://job-boards.greenhouse.io/remotepeople/jobs/5071799101", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "", notes: "Greenhouse (EU) confirmation. Role named in the email." },
  { id: "seed-gh-uareai-20261216", company: "Uare.ai", role: "Sales Development Representative (SMB)", type: "SDR", link: "https://job-boards.greenhouse.io/uareai/jobs/4391176009", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "", notes: "Greenhouse confirmation. Bret confirmed this was an SDR role; Uare.ai's Greenhouse board lists one SDR opening: Sales Development Representative (SMB), Los Altos, CA." },
  { id: "seed-gh-upkeep-20261216", company: "UpKeep", role: "Sales Development Representative", type: "SDR", link: "https://job-boards.greenhouse.io/upkeep/jobs/5506695008", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "", notes: "Greenhouse confirmation. Bret confirmed this was an SDR role; UpKeep's Greenhouse board lists one SDR opening: Sales Development Representative, Los Angeles / Hybrid." },
  { id: "seed-gh-monograph-20261216", company: "Monograph", role: "Sales Development Representative", type: "SDR", link: "https://monograph.com/careers-post?gh_jid=6284291004", dateApplied: "2026-12-16", status: "Rejected", nextStep: "", followUp: "", contact: "Jovena & Jeff (signed the confirmation)", notes: "Rejected Dec 17, 2026 (1:35 PM PT, no-reply@monograph.com, \"Thank you for your interest in Monograph\": explicitly named Sales Development Representative position; not moving forward at this time). Original Greenhouse confirmation Dec 16, 2026." },
  { id: "seed-gh-amarok-20261216", company: "AMAROK", role: "Sales Development Representative", type: "SDR", link: "", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "", notes: "Greenhouse confirmation. Bret confirmed this was an SDR role. Possible postings: Outside Sales Development Representative, Orange County & San Diego https://job-boards.greenhouse.io/amarok/jobs/6280127004 or Outside Sales Development Representative, Phoenix https://job-boards.greenhouse.io/amarok/jobs/6266584004." },
  { id: "seed-gh-orkes-20261216", company: "Orkes", role: "Sales Development Representative", type: "SDR", link: "https://job-boards.greenhouse.io/orkes/jobs/4422314008", dateApplied: "2026-12-16", status: "Rejected", nextStep: "", followUp: "", contact: "", notes: "Rejected Dec 17, 2026 (9:00 AM PT, no-reply@us.greenhouse-mail.io, \"Your application to Orkes\": moving forward with other candidates). Original Greenhouse confirmation Dec 16, 2026." },
  // Found postings from the daily job routine, Dec 17, 2026 (LinkedIn). Not yet applied: status Saved.
  { id: "seed-li-vertafore-20261217", company: "Vertafore", role: "Sales Development Representative (2/22/2027 start)", type: "SDR", link: "https://www.linkedin.com/jobs/view/sales-development-representative-2-22-2027-start-at-vertafore-4502333268", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "Denver, CO", notes: "Applied Dec 17, 2026. Gmail confirmation from Vertafore (Hirebridge): \"Profile submitted to Vertafore for Sales Development Representative (2/22/2027 start)\", Dec 17, 2026 12:14 PM PT. Source: LinkedIn. Posted Dec 17, 2026. Pay: $70k OTE. Start date Feb 22, 2027. From the daily job postings." },
  { id: "seed-li-landing-20261217", company: "Landing", role: "Business Development Representative (SDR)", type: "SDR", link: "https://www.linkedin.com/jobs/view/business-development-representative-sdr-at-landing-4503294008", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Birmingham, AL (HQ daily)", notes: "Found, not yet applied. Source: LinkedIn. Posted Dec 16, 2026. Pay: $60k base / ~$105.8k OTE. From the daily job postings." },
  { id: "seed-li-atlassian-20261217", company: "Atlassian", role: "Sales Development Representative, Mid Market", type: "SDR", link: "https://www.linkedin.com/jobs/view/sales-development-representative-mid-market-at-atlassian-4503233266", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote US", notes: "Found, not yet applied. Source: LinkedIn. Posted Dec 16, 2026. Pay: $53,100–$83,425 base, depending on location. From the daily job postings." },
  { id: "seed-li-toro-20261217", company: "The Toro Company", role: "Corporate Recruiter", type: "SDR", link: "https://www.linkedin.com/jobs/view/corporate-recruiter-the-toro-company-at-the-toro-company-4479225124", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Bloomington, MN (hybrid)", notes: "Found, not yet applied. Source: LinkedIn. Posted Dec 17, 2026. Pay: $60k–$85k. Recruiter role; tracked as SDR per Bret. From the daily job postings." },
  // Found postings from the Greenhouse, Ashby and Workable job boards, Dec 17, 2026. Not yet applied: status Saved.
  { id: "seed-ats-servicetitan-inbound-20261217", company: "ServiceTitan", role: "Inbound Sales Development Representative", type: "SDR", link: "https://jobs.ashbyhq.com/ServiceTitan/2e1ce7a3-44cd-485a-93e9-e4c104867142", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "Glendale, CA (onsite; 1–2 office days/week if near a hub)", notes: "Applied Dec 17, 2026. Source: Ashby. Posted Dec 14, 2026. Pay: $26.93–$28.85/hr." },
  { id: "seed-ats-classpass-20261217", company: "ClassPass", role: "Corporate Sales Development Representative", type: "SDR", link: "https://jobs.ashbyhq.com/ClassPass/021c46a8-1ce5-4bea-abde-00729c1d97ff", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up after 2-week review window", followUp: "2026-12-31", contact: "", location: "Remote US", notes: "Applied Dec 17, 2026. Gmail confirmation from ClassPass Hiring Team (no-reply@ashbyhq.com, \"Thank you for applying to Playlist\") notes they collect applications for 2 weeks before a dedicated recruiter reviews. Source: Ashby. Posted Dec 16, 2026. Pay: $33,750–$50,000 base plus bonus." },
  { id: "seed-ats-roommaster-20261217", company: "roommaster (Valsoft)", role: "Business Development Representative (BDR)", type: "SDR", link: "https://apply.workable.com/j/B86E4D5363", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "Remote US", notes: "Applied Dec 17, 2026. Source: Workable. Posted Dec 17, 2026. No salary listed." },
  { id: "seed-ats-box-sf-20261217", company: "Box", role: "Business Development Representative (San Francisco, CA)", type: "SDR", link: "https://job-boards.greenhouse.io/boxinc/jobs/8384633", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "San Francisco, CA (hybrid, 3+ office days)", notes: "Applied Dec 17, 2026. Gmail confirmation 6:50 PM PT from no-reply@box.com (\"Thank you for applying to Box!\" — Business Development Representative, San Francisco, CA). Source: Greenhouse. Posted Dec 10, 2026. Pay: $65,000–$101,500." },
  { id: "seed-ats-box-chicago-20261217", company: "Box", role: "Business Development Representative (Chicago, IL)", type: "SDR", link: "https://job-boards.greenhouse.io/boxinc/jobs/8375618", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Chicago, IL (hybrid, 3+ office days)", notes: "Found, not yet applied. Source: Greenhouse. Posted Dec 10, 2026. Pay: $65,000–$101,500." },
  { id: "seed-ats-doordash-20261217", company: "DoorDash", role: "Sales Development Representative", type: "SDR", link: "https://job-boards.greenhouse.io/doordashusa/jobs/8493625", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Tempe, AZ", notes: "Found, not yet applied. Source: Greenhouse. Posted Dec 16, 2026. Pay: $31.30–$46 (posting doesn't say hourly or salary)." },
  { id: "seed-ats-tanium-fed-20261217", company: "Tanium", role: "Sales Development Representative - FED", type: "SDR", link: "https://job-boards.greenhouse.io/tanium/jobs/8369411", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "Addison, TX", notes: "Applied Dec 17, 2026. Gmail confirmation 6:25 PM PT from no-reply@us.greenhouse-mail.io (\"Thank you for applying to Tanium\" — Sales Development Representative - FED). Source: Greenhouse. Posted Dec 11, 2026. Pay: $41,000–$63,000 base plus commission." },
  { id: "seed-ats-mongodb-20261217", company: "MongoDB", role: "Associate Recruiter", type: "SDR", link: "https://job-boards.greenhouse.io/mongodb/jobs/8477445", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "United States (hybrid)", notes: "Applied Dec 17, 2026. Gmail confirmation 6:33 PM PT from no-reply@us.greenhouse-mail.io (\"Thank you for applying to MongoDB\"). Source: Greenhouse. Posted Dec 11, 2026. No salary listed. Recruiter role; tracked as SDR per Bret." },
  { id: "seed-ats-mongodb-2nd-20261217", company: "MongoDB", role: "Second MongoDB application (role not named in email)", type: "SDR", link: "https://job-boards.greenhouse.io/mongodb", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "United States", notes: "Applied Dec 17, 2026. Second Gmail confirmation at 6:55 PM PT (22 minutes after the 6:33 PM receipt) from no-reply@us.greenhouse-mail.io (\"Thank you for applying to MongoDB\"). Edit this row to enter the exact role title." },
  // Found postings from RepVue, Wellfound, YC Work at a Startup, Built In LA, Welcome to the Jungle, Indeed and other job systems, Dec 17, 2026. Not yet applied: status Saved.
  { id: "seed-more-leap-20261217", company: "LEAP Legal Software", role: "Business Development Representative", type: "SDR", link: "https://apply.workable.com/leap-legal-software/j/F7EC2BCE63", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "Remote US", notes: "Applied Dec 17, 2026. Source: Built In LA (Workable posting). Posted Dec 15, 2026. Pay: $55k–$57k base + commission." },
  { id: "seed-more-evernest-20261217", company: "Evernest", role: "Sales Development Representative", type: "SDR", link: "https://jobs.lever.co/evernest/68a237fc-14ed-4bd0-bf48-d64aa28692d3", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "Remote US", notes: "Applied Dec 17, 2026. Source: Built In LA (Lever posting). Posted Dec 4, 2026. Pay: $21.50–$24.00/hr base, OTE $60k–$70k." },
  { id: "seed-more-socket-20261217", company: "Socket", role: "Sales Development Representative", type: "SDR", link: "https://jobs.ashbyhq.com/socket/0b13de87-8bab-4d0b-8670-c45cd04c2243", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "Remote US", notes: "Applied Dec 17, 2026. Source: Built In LA (Ashby posting). Posted Dec 14, 2026. Pay: $94K plus equity and commission." },
  { id: "seed-more-mapbox-20261217", company: "Mapbox", role: "Sales Development Representative", type: "SDR", link: "https://jobs.ashbyhq.com/mapbox/d150976a-219c-4370-8c23-3e82942f3eed", dateApplied: "", status: "Saved", nextStep: "Re-apply (manual submission did not record)", followUp: "", contact: "", location: "Remote US", notes: "Not yet submitted — manual application on Dec 17, 2026 did not record and no confirmation email arrived in Gmail. Source: Built In LA (Ashby posting). Posted Dec 11, 2026. Pay: $106K–$144K (as listed on Built In)." },
  { id: "seed-more-versa-pnw-20261217", company: "Versa Networks", role: "Business Development Representative (BDR/SDR) - Pacific NW/Rockies", type: "SDR", link: "https://apply.workable.com/versa-networks/j/BF4346C1AF", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "Remote US (Pacific or Mountain time zone)", notes: "Applied Dec 17, 2026. Source: Welcome to the Jungle (Workable posting). Posted Dec 4, 2026. Pay: $60,000–$90,000." },
  { id: "seed-more-netwrix-20261217", company: "Netwrix", role: "BDR I - East", type: "SDR", link: "https://ats.rippling.com/netwrix-corporation/jobs/94b2f75c-179c-43dd-9727-73907fb12a6a", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote US", notes: "Found, not yet applied. Source: Built In LA (Rippling posting). Posted Dec 10, 2026. No salary listed." },
  { id: "seed-more-netgear-20261217", company: "NETGEAR", role: "Business Development Representative (BDR), Exium", type: "SDR", link: "https://jobs.ashbyhq.com/netgear/cb48de30-f92e-46d2-8c1d-f0a8ebe9e5d5", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote US", notes: "Found, not yet applied. Source: Built In LA (Ashby posting). Posted Dec 15, 2026. Pay: $25–$35 per hour." },
  { id: "seed-more-therealreal-20261217", company: "The RealReal", role: "Business Development Representative - West", type: "SDR", link: "https://therealreal.wd1.myworkdayjobs.com/en-US/Careers/job/Business-Development-Representative---West_R13747", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote (West region, incl. CA)", notes: "Found, not yet applied. Source: Built In LA (Workday posting). Posted Dec 17, 2026. Pay: $21/hr base + commission." },
  { id: "seed-more-relx-20261217", company: "RELX (LexisNexis)", role: "Sales Development Representative", type: "SDR", link: "https://relx.wd3.myworkdayjobs.com/en-US/LexisNexisLegal/job/Sales-Development-Representative_R121331-1", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Home-based (incl. California) or Horsham, PA", notes: "Found, not yet applied. Source: Built In LA (Workday posting). Posted Dec 8, 2026. Pay: $41K–$109K (as listed on Built In)." },
  { id: "seed-more-sana-20261217", company: "Sana Benefits", role: "Broker Sales Development Representative", type: "SDR", link: "https://jobs.lever.co/sanabenefits/1f0df0d7-321d-484b-93f1-91f43c32a67a", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "Remote US", notes: "Applied Dec 17, 2026. Source: Built In LA (Lever posting). Posted Dec 11, 2026. Pay: $55,000–$60,000." },
  { id: "seed-more-zip-20261217", company: "Zip", role: "Business Development Representative", type: "SDR", link: "https://jobs.ashbyhq.com/zip/92a29f76-06f2-4b39-92b4-243642d1da81", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "San Francisco, CA (onsite)", notes: "Found, not yet applied. Source: YC Work at a Startup (Ashby posting). Posted Dec 15, 2026. Pay: $90,000–$100,000 OTE." },
  { id: "seed-more-sharpperformance-20261217", company: "Sharp Performance", role: "Field Business Development Representative (BDR)", type: "SDR", link: "https://ats.rippling.com/sharp-performance/jobs/4b621bc2-d8c4-4661-b3e5-e3a16ba09e1c", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote US", notes: "Found, not yet applied. Source: Built In LA (Rippling posting). Posted Dec 15, 2026. Pay: $70,000–$75,000." },
  { id: "seed-more-northwood-20261217", company: "Northwood Space", role: "Recruiting Coordinator (Contract)", type: "SDR", link: "https://jobs.ashbyhq.com/northwoodspace/e43ab872-e513-46ef-af50-0037b8ce1259", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Torrance, CA (onsite 5 days)", notes: "Found, not yet applied. Source: Built In LA (Ashby posting). Posted Dec 15, 2026. Pay: $35–$40 per hour. 6-month contract. Recruiter role; tracked as SDR per Bret." },
  { id: "seed-more-sbtglobal-20261217", company: "SBT Global", role: "HR / Recruiting Coordinator", type: "SDR", link: "https://jobs.smartrecruiters.com/SBTGlobalInc/3743990017288696-hr-recruiting-coordinator-", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Cerritos, CA (onsite)", notes: "Found, not yet applied. Source: Built In LA (SmartRecruiters posting). Posted Dec 7, 2026. Pay: $60K (as listed on Built In). Recruiter role; tracked as SDR per Bret." },
];
const SEED_IDS = new Set(SEED_APPS.map((a) => a.id));

// Rows removed under Bret's rule (Dec 17, 2026): postings whose title or description mentions new grad / recent graduate /
// internship. Also dropped from any copy already saved in the browser, unless Bret moved the row past "Saved".
const EXCLUDED_SEED_APP_IDS = new Set([
  "seed-li-artera-20261217",
  "seed-li-kikoff-20261217",
  "seed-li-haynesboone-20261217",
  "seed-li-universallogistics-20261217",
  "seed-li-freightflex-20261217",
  "seed-ats-servicetitan-remote-20261217",
  "seed-ats-verkada-20261217",
  "seed-ats-skydio-20261217",
  // Removed at Bret's request (Dec 17, 2026): "Eliminate Canary". Research entry kept.
  "seed-li-canary-20261217",
]);

// Seed values as first imported (v1). Used to tell an untouched imported entry from one Bret edited.
const SEED_APPS_V1: Application[] = [
  { id: "seed-gh-swoogo-20261216", company: "Swoogo", role: "Not named in confirmation email", type: "Other", link: "", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "", notes: "Greenhouse confirmation (\"Thanks for taking the time to apply to Swoogo\"). Swoogo's Greenhouse board lists one SDR opening: Sales Development Representative (SDR), Remote US." },
  { id: "seed-gh-uareai-20261216", company: "Uare.ai", role: "Not named in confirmation email", type: "Other", link: "", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "", notes: "Greenhouse confirmation. Uare.ai's Greenhouse board lists one SDR opening: Sales Development Representative (SMB), Los Altos, CA." },
  { id: "seed-gh-upkeep-20261216", company: "UpKeep", role: "Not named in confirmation email", type: "Other", link: "", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "", notes: "Greenhouse confirmation. UpKeep's Greenhouse board lists one SDR opening: Sales Development Representative, Los Angeles / Hybrid." },
  { id: "seed-gh-monograph-20261216", company: "Monograph", role: "Not named in confirmation email", type: "Other", link: "", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "Jovena & Jeff (signed the confirmation)", notes: "Greenhouse confirmation. Monograph's board lists two SDR openings in Phoenix: Sales Development Representative and Associate Sales Development Representative." },
  { id: "seed-gh-amarok-20261216", company: "AMAROK", role: "Not named in confirmation email", type: "Other", link: "", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "", notes: "Greenhouse confirmation. AMAROK's board lists Outside Sales Development Representative openings (Orange County & San Diego; Phoenix) plus many account executive roles." },
  { id: "seed-more-socket-20261217", company: "Socket", role: "Sales Development Representative", type: "SDR", link: "https://jobs.ashbyhq.com/socket/0b13de87-8bab-4d0b-8670-c45cd04c2243", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote US", notes: "Found, not yet applied. Source: Built In LA (Ashby posting). Posted Dec 14, 2026. Pay: $94K plus equity and commission." },
  { id: "seed-more-mapbox-20261217", company: "Mapbox", role: "Sales Development Representative", type: "SDR", link: "https://jobs.ashbyhq.com/mapbox/d150976a-219c-4370-8c23-3e82942f3eed", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote US", notes: "Found, not yet applied. Source: Built In LA (Ashby posting). Posted Dec 11, 2026. Pay: $106K–$144K (as listed on Built In)." },
  { id: "seed-ats-servicetitan-inbound-20261217", company: "ServiceTitan", role: "Inbound Sales Development Representative", type: "SDR", link: "https://jobs.ashbyhq.com/ServiceTitan/2e1ce7a3-44cd-485a-93e9-e4c104867142", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Glendale, CA (onsite; 1–2 office days/week if near a hub)", notes: "Found, not yet applied. Source: Ashby. Posted Dec 14, 2026. Pay: $26.93–$28.85/hr." },
  { id: "seed-more-leap-20261217", company: "LEAP Legal Software", role: "Business Development Representative", type: "SDR", link: "https://apply.workable.com/leap-legal-software/j/F7EC2BCE63", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote US", notes: "Found, not yet applied. Source: Built In LA (Workable posting). Posted Dec 15, 2026. Pay: $55k–$57k base + commission." },
  { id: "seed-more-sana-20261217", company: "Sana Benefits", role: "Broker Sales Development Representative", type: "SDR", link: "https://jobs.lever.co/sanabenefits/1f0df0d7-321d-484b-93f1-91f43c32a67a", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote US", notes: "Found, not yet applied. Source: Built In LA (Lever posting). Posted Dec 11, 2026. Pay: $55,000–$60,000." },
  { id: "seed-ats-classpass-20261217", company: "ClassPass", role: "Corporate Sales Development Representative", type: "SDR", link: "https://jobs.ashbyhq.com/ClassPass/021c46a8-1ce5-4bea-abde-00729c1d97ff", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote US", notes: "Found, not yet applied. Source: Ashby. Posted Dec 16, 2026. Pay: $33,750–$50,000 base plus bonus." },
  { id: "seed-more-versa-pnw-20261217", company: "Versa Networks", role: "Business Development Representative (BDR/SDR) - Pacific NW/Rockies", type: "SDR", link: "https://apply.workable.com/versa-networks/j/BF4346C1AF", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote US (Pacific or Mountain time zone)", notes: "Found, not yet applied. Source: Welcome to the Jungle (Workable posting). Posted Dec 4, 2026. Pay: $60,000–$90,000." },
  { id: "seed-more-evernest-20261217", company: "Evernest", role: "Sales Development Representative", type: "SDR", link: "https://jobs.lever.co/evernest/68a237fc-14ed-4bd0-bf48-d64aa28692d3", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote US", notes: "Found, not yet applied. Source: Built In LA (Lever posting). Posted Dec 4, 2026. Pay: $21.50–$24.00/hr base, OTE $60k–$70k." },
  { id: "seed-ats-roommaster-20261217", company: "roommaster (Valsoft)", role: "Business Development Representative (BDR)", type: "SDR", link: "https://apply.workable.com/j/B86E4D5363", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Remote US", notes: "Found, not yet applied. Source: Workable. Posted Dec 17, 2026. No salary listed." },
  { id: "seed-li-vertafore-20261217", company: "Vertafore", role: "Sales Development Representative (2/22/2027 start)", type: "SDR", link: "https://www.linkedin.com/jobs/view/sales-development-representative-2-22-2027-start-at-vertafore-4502333268", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Denver, CO", notes: "Found, not yet applied. Source: LinkedIn. Posted Dec 17, 2026. Pay: $70k OTE. Start date Feb 22, 2027. From the daily job postings." },
];
// Prior Dec 17 pre-Gmail-audit snapshots so browsers with existing localStorage upgrade cleanly to verified statuses.
const SEED_APPS_V2: Application[] = [
  { id: "seed-gh-ascend-20261216", company: "Ascend", role: "Sales Development Representative", type: "SDR", link: "https://job-boards.greenhouse.io/ascend21/jobs/5511703008", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "", notes: "Greenhouse confirmation sent from useascend.com. Role named in the email." },
  { id: "seed-gh-monograph-20261216", company: "Monograph", role: "Sales Development Representative", type: "SDR", link: "", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "Jovena & Jeff (signed the confirmation)", notes: "Greenhouse confirmation. Bret confirmed this was an SDR role. Possible postings (Phoenix): Sales Development Representative https://monograph.com/careers-post?gh_jid=6284291004 or Associate Sales Development Representative https://monograph.com/careers-post?gh_jid=6284318004." },
  { id: "seed-gh-orkes-20261216", company: "Orkes", role: "Sales Development Representative", type: "SDR", link: "https://job-boards.greenhouse.io/orkes/jobs/4422314008", dateApplied: "2026-12-16", status: "Applied", nextStep: "", followUp: "", contact: "", notes: "Greenhouse confirmation. Role named in the email." },
  { id: "seed-ats-classpass-20261217", company: "ClassPass", role: "Corporate Sales Development Representative", type: "SDR", link: "https://jobs.ashbyhq.com/ClassPass/021c46a8-1ce5-4bea-abde-00729c1d97ff", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "Remote US", notes: "Applied Dec 17, 2026. Source: Ashby. Posted Dec 16, 2026. Pay: $33,750–$50,000 base plus bonus." },
  { id: "seed-ats-box-sf-20261217", company: "Box", role: "Business Development Representative (San Francisco, CA)", type: "SDR", link: "https://job-boards.greenhouse.io/boxinc/jobs/8384633", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "San Francisco, CA (hybrid, 3+ office days)", notes: "Found, not yet applied. Source: Greenhouse. Posted Dec 10, 2026. Pay: $65,000–$101,500." },
  { id: "seed-ats-tanium-fed-20261217", company: "Tanium", role: "Sales Development Representative - FED", type: "SDR", link: "https://job-boards.greenhouse.io/tanium/jobs/8369411", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "Addison, TX", notes: "Found, not yet applied. Source: Greenhouse. Posted Dec 11, 2026. Pay: $41,000–$63,000 base plus commission." },
  { id: "seed-ats-mongodb-20261217", company: "MongoDB", role: "Associate Recruiter", type: "SDR", link: "https://job-boards.greenhouse.io/mongodb/jobs/8477445", dateApplied: "", status: "Saved", nextStep: "Apply", followUp: "", contact: "", location: "United States (hybrid)", notes: "Found, not yet applied. Source: Greenhouse. Posted Dec 11, 2026. No salary listed. Recruiter role; tracked as SDR per Bret." },
  { id: "seed-more-mapbox-20261217", company: "Mapbox", role: "Sales Development Representative", type: "SDR", link: "https://jobs.ashbyhq.com/mapbox/d150976a-219c-4370-8c23-3e82942f3eed", dateApplied: "2026-12-17", status: "Applied", nextStep: "Follow up", followUp: "", contact: "", location: "Remote US", notes: "Applied Dec 17, 2026. Source: Built In LA (Ashby posting). Posted Dec 11, 2026. Pay: $106K–$144K (as listed on Built In)." },
];
const SEED_PREV_BY_ID = new Map<string, Application[]>();
for (const prev of [...SEED_APPS_V1, ...SEED_APPS_V2]) {
  const list = SEED_PREV_BY_ID.get(prev.id) ?? [];
  list.push(prev);
  SEED_PREV_BY_ID.set(prev.id, list);
}
const SEED_FIELDS: (keyof Application)[] = ["company", "role", "type", "link", "dateApplied", "status", "nextStep", "followUp", "contact", "notes"];

// Bring a saved copy of an imported entry up to the current seed, field by field, but only where the saved
// value still equals a prior imported seed value (fields Bret changed himself are kept).
function upgradeSeed(saved: Application, seed: Application): Application {
  const priors = SEED_PREV_BY_ID.get(seed.id);
  if (!priors || priors.length === 0) return saved;
  const out: Application = { ...saved };
  for (const k of SEED_FIELDS) {
    if (saved[k] !== seed[k] && priors.some((p) => saved[k] === p[k])) {
      (out as Record<string, unknown>)[k] = seed[k];
    }
  }
  return out;
}

// Add seeded applications that are missing, keep the user's own copy of any seeded entry, and skip seeds the user deleted.
function mergeSeedApps(d: HubData): HubData {
  const deleted = new Set(d.deletedSeedApps ?? []);
  const seedById = new Map(SEED_APPS.map((s) => [s.id, s]));
  const apps = d.apps.map((a) => { const s = seedById.get(a.id); return s ? upgradeSeed(a, s) : a; })
    .filter((a) => !(EXCLUDED_SEED_APP_IDS.has(a.id) && a.status === "Saved"));
  const present = new Set(apps.map((a) => a.id));
  const missing = SEED_APPS.filter((s) => !present.has(s.id) && !deleted.has(s.id));
  return { ...d, apps: missing.length ? [...apps, ...missing] : apps };
}


const CADENCE: { day: number; channel: string; touch: string }[] = [
  { day: 1, channel: "Call", touch: "First dial, leave a short voicemail if no answer" },
  { day: 1, channel: "Email", touch: "Intro email: one problem, one relevant result, one question" },
  { day: 2, channel: "LinkedIn", touch: "View profile and send a connection request with a short note" },
  { day: 3, channel: "Call", touch: "Second dial at a different time of day" },
  { day: 5, channel: "Email", touch: "Value email: a customer story or a useful insight for their role" },
  { day: 7, channel: "LinkedIn", touch: "Comment on or share something they posted" },
  { day: 9, channel: "Call", touch: "Third dial, reference the earlier email" },
  { day: 11, channel: "Email", touch: "Different angle: another pain point or a new contact at the account" },
  { day: 14, channel: "Call", touch: "Final dial plus a polite break-up email" },
];

const QUESTIONS: { id: string; group: string; q: string; guide: string }[] = [
  { id: "q1", group: "SDR / BDR", q: "Tell me about yourself.", guide: "Give a 60–90 second story: where you have been, what you are good at (organizing complex work, following through, communicating with stakeholders), and why an SDR/BDR role is the next step. End on what you want to learn in sales." },
  { id: "q2", group: "SDR / BDR", q: "Why sales, and why this company?", guide: "Name what draws you to a quota-carrying, measurable role. For the company, cite something specific: their product, customers, recent news, or how they train new reps. Show you researched them." },
  { id: "q3", group: "SDR / BDR", q: "Walk me through how you would research and reach a new prospect.", guide: "Describe a repeatable process: define the ideal customer, find the right persona, look for a trigger (funding, hiring, a new initiative), personalize the opener, and plan a multi-channel cadence. Mention logging every touch in the CRM." },
  { id: "q4", group: "SDR / BDR", q: "How do you handle rejection or a string of no's?", guide: "Show resilience and a learning habit: review recordings or notes, adjust the opener or targeting, keep activity consistent, and ask a manager or peer for feedback. A short real example is best." },
  { id: "q5", group: "SDR / BDR", q: "Tell me about a time you hit or missed a goal.", guide: "Use a project from your PM background: the target, the plan, what you tracked, what changed when you fell behind, and the result. Tie it to owning a quota." },
  { id: "q6", group: "SDR / BDR", q: "How do you stay organized with many prospects and follow-ups?", guide: "This is where project management shines: prioritization, task lists with due dates, tracking status, and follow-up discipline. Describe the system you use and how you decide who to contact first." },
  { id: "q7", group: "SDR / BDR", q: "Sell me this pen. (or: pitch our product in 60 seconds)", guide: "Ask questions first to learn what the buyer needs, then connect the product to that need, and close by asking for a next step. Avoid listing features before you know the problem." },
  { id: "q8", group: "SDR / BDR", q: "What does a good discovery call look like?", guide: "Rapport, an agenda, open questions about their situation and pain, confirming fit, and agreeing on a clear next step with a date." },
  { id: "r1", group: "Recruiter", q: "How would you source candidates for a hard-to-fill role?", guide: "Outline building a target profile with the hiring manager, searching LinkedIn and job boards with Boolean strings, referrals, talent communities, and personalized outreach. Mention tracking the funnel." },
  { id: "r2", group: "Recruiter", q: "How do you keep candidates engaged through a long process?", guide: "Set expectations early, give regular updates even when there is no news, be responsive, and share why the role and company are worth the wait." },
  { id: "r3", group: "Recruiter", q: "Tell me about a time you managed several priorities with deadlines.", guide: "Use a project management example with competing deadlines: how you prioritized, communicated status to stakeholders, and delivered. Recruiters juggle many requisitions the same way." },
  { id: "r4", group: "Recruiter", q: "How do you evaluate whether a candidate is a good fit?", guide: "Structured questions tied to the role's requirements, evidence from past work, consistency across interviewers, and checking motivation and logistics such as location and start date." },
  { id: "r5", group: "Recruiter", q: "How would you handle a hiring manager who keeps changing requirements?", guide: "Go back to the agreed intake, ask what changed and why, show the impact on the pipeline and timeline, and re-confirm the profile in writing." },
  { id: "r6", group: "Recruiter", q: "What recruiting metrics would you track?", guide: "Time to fill, source of hire, response rate, interview-to-offer ratio, offer acceptance rate, and pipeline volume per requisition." },
];

// ---------- helpers ----------
function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function todayISO(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + m + "-" + day;
}
function fmtDate(iso: string): string {
  if (!iso) return "—";
  const p = iso.split("-");
  if (p.length !== 3) return iso;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return months[Number(p[1]) - 1] + " " + Number(p[2]) + ", " + p[0];
}
function num(v: string): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}
function loadData(): HubData | null {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HubData>;
    return {
      apps: Array.isArray(parsed.apps) ? parsed.apps : [],
      prospects: Array.isArray(parsed.prospects) ? parsed.prospects : SAMPLE_PROSPECTS,
      activity: Array.isArray(parsed.activity) ? parsed.activity : [],
      goals: parsed.goals ?? EMPTY.goals,
      answers: parsed.answers ?? {},
      salesforceDone: parsed.salesforceDone ?? {},
      deletedSeedApps: Array.isArray(parsed.deletedSeedApps) ? parsed.deletedSeedApps : [],
      researchNotes: parsed.researchNotes ?? {},
      planning: parsed.planning,
      salesforceDoneAt: parsed.salesforceDoneAt ?? {},
      resumeDocs: parsed.resumeDocs ?? {},
      helpOpen: parsed.helpOpen ?? {},
      meddecPractice: parsed.meddecPractice ?? {},
    };
  } catch {
    return null;
  }
}

const SEED_REVISION = "2026-12-17-gmail-v2";

function useHub(): [HubData, (next: HubData) => void, boolean] {
  const [data, setData] = useState<HubData>(EMPTY);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const saved = loadData();
    const merged = mergeSeedApps(saved ?? EMPTY);
    setData(merged);
    if (saved && JSON.stringify(saved.apps) !== JSON.stringify(merged.apps)) {
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(merged));
      } catch {
        // storage unavailable
      }
    }
    setReady(true);
  }, [SEED_REVISION]);
  const update = (next: HubData) => {
    setData(next);
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(next));
    } catch {
      // storage unavailable: changes last for this visit only
    }
  };
  return [data, update, ready];
}

// ---------- small custom inputs (kit has no date or multiline field) ----------
function Field(props: { label: string; children: ReactNode }) {
  const t = useGrokTheme();
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
      <span style={{ ...t.font.label, color: t.text.secondary }}>{props.label}</span>
      {props.children}
    </label>
  );
}
function useFieldStyle(): CSSProperties {
  const t = useGrokTheme();
  return {
    fontFamily: t.font.family, fontSize: t.font.body1.fontSize, color: t.text.primary,
    background: t.bg.base, border: "1px solid " + t.border.default, borderRadius: t.radius.md,
    padding: "8px 10px", width: "100%", boxSizing: "border-box",
  };
}
function DateField(props: { label: string; value: string; onChange: (v: string) => void }) {
  const s = useFieldStyle();
  return (
    <Field label={props.label}>
      <input type="date" value={props.value} onChange={(e: ChangeEvent<HTMLInputElement>) => props.onChange(e.target.value)} style={s} />
    </Field>
  );
}
function TextArea(props: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  const s = useFieldStyle();
  return (
    <Field label={props.label}>
      <textarea
        value={props.value}
        rows={props.rows ?? 4}
        placeholder={props.placeholder}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => props.onChange(e.target.value)}
        style={{ ...s, resize: "vertical" }}
      />
    </Field>
  );
}
function FormGrid(props: { children: ReactNode }) {
  return <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>{props.children}</div>;
}
function ButtonRow(props: { children: ReactNode }) {
  return <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>{props.children}</div>;
}

// ---------- tracker table layout ----------
// Locations come from the job research already on this Page (posting locations).
const SEED_LOCATIONS: Record<string, string> = {
  "seed-gh-swoogo-20261216": "Remote US",
  "seed-gh-siteline-20261216": "Remote",
  "seed-gh-ascend-20261216": "San Francisco (onsite)",
  "seed-gh-remotepeople-20261216": "Remote - US",
  "seed-gh-uareai-20261216": "Los Altos, CA (in person)",
  "seed-gh-upkeep-20261216": "Los Angeles / Hybrid",
  "seed-gh-monograph-20261216": "Phoenix (possible postings)",
  "seed-gh-amarok-20261216": "OC & San Diego or Phoenix (possible postings)",
  "seed-gh-orkes-20261216": "Remote - US",
};
function locationOf(a: Application): string {
  return (a.location ?? "").trim() || SEED_LOCATIONS[a.id] || "—";
}
function previewText(s: string, n = 40): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t;
}

function AppTable(props: { columns: string[]; widths: string[]; rows: ReactNode[][]; details: (ReactNode | null)[] }) {
  const t = useGrokTheme();
  const cell: CSSProperties = {
    padding: "10px 8px", textAlign: "left", verticalAlign: "top", borderBottom: "1px solid " + t.border.subtle,
    fontSize: t.font.table.fontSize, lineHeight: t.font.table.lineHeight, color: t.text.primary,
    overflowWrap: "anywhere", whiteSpace: "normal",
  };
  return (
    <div style={{ width: "100%", overflowX: "auto" }}>
      <table style={{ width: "100%", tableLayout: "fixed", borderCollapse: "collapse", fontFamily: t.font.family }}>
        <colgroup>{props.widths.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
        <thead>
          <tr>{props.columns.map((c, i) => (
            <th key={i} style={{ ...cell, fontSize: t.font.subtext.fontSize, fontWeight: t.weight.medium, color: t.text.secondary, borderBottom: "1px solid " + t.border.default }}>{c}</th>
          ))}</tr>
        </thead>
        <tbody>
          {props.rows.map((r, i) => (
            <Fragment key={i}>
              <tr>{r.map((c, j) => <td key={j} style={cell}>{c}</td>)}</tr>
              {props.details[i] ? <tr><td colSpan={props.columns.length} style={{ ...cell, background: t.bg.subtle }}>{props.details[i]}</td></tr> : null}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- tracker grouping by date and job type (display only; stored rows are not changed) ----------
// Job type shown in the tracker is read from the job title. The stored role type field stays as saved.
type DisplayJobType = "SDR" | "BDR" | "Recruiter" | "Other";
const DISPLAY_JOB_TYPES: DisplayJobType[] = ["SDR", "BDR", "Recruiter", "Other"];
function jobTypeOf(a: Application): DisplayJobType {
  const t = a.role || "";
  if (/\bBDR\b|business development/i.test(t)) return "BDR";
  if (/recruit|\btalent\b|sourcer/i.test(t)) return "Recruiter";
  if (/\bSDR\b|sales development/i.test(t)) return "SDR";
  return "Other";
}
const MONTH_NUM: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};
// Posted date written in the notes, e.g. "Posted Dec 17, 2026" or "posted Dec 14".
function postedDateOf(a: Application): string {
  const m = (a.notes || "").match(/\bposted(?:\s+on)?\s*:?\s*([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\b/i);
  if (!m) return "";
  const mon = MONTH_NUM[m[1].toLowerCase()];
  if (!mon) return "";
  const year = m[3] || (a.dateApplied ? a.dateApplied.slice(0, 4) : "2026");
  return year + "-" + String(mon).padStart(2, "0") + "-" + String(Number(m[2])).padStart(2, "0");
}
// Date used for grouping: posted date from the notes, else date applied, else "" (Undated).
function groupDateOf(a: Application): string {
  const posted = postedDateOf(a);
  if (posted) return posted;
  const applied = (a.dateApplied || "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(applied) ? applied : "";
}
type TrackerGroupMode = "date" | "type" | "applied" | "flat";
const TRACKER_GROUP_MODES: { value: TrackerGroupMode; label: string }[] = [
  { value: "date", label: "Group by date" }, { value: "type", label: "Group by job type" }, { value: "applied", label: "By date applied" }, { value: "flat", label: "Flat" },
];
const TRACKER_VIEW_KEY = "bret-job-search-hub-tracker-view";
// Remember the chosen tracker view in this browser (view only; no row data is touched).
function loadTrackerView(): TrackerGroupMode {
  try {
    const v = window.localStorage.getItem(TRACKER_VIEW_KEY);
    if (v === "date" || v === "type" || v === "applied" || v === "flat") return v;
  } catch { /* storage unavailable */ }
  return "date";
}
function saveTrackerView(v: TrackerGroupMode): void {
  try { window.localStorage.setItem(TRACKER_VIEW_KEY, v); } catch { /* storage unavailable */ }
}
// Date applied as YYYY-MM-DD, or "" when the row has no date applied (not applied yet).
function appliedDateOf(a: Application): string {
  const d = (a.dateApplied || "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "";
}
// Posted date for ordering, falling back to the grouping date (posted, else applied).
function postedOrderOf(a: Application): string {
  return postedDateOf(a) || groupDateOf(a);
}
function byPostedDesc(rows: Application[]): Application[] {
  return [...rows].sort((a, b) => {
    const pa = postedOrderOf(a); const pb = postedOrderOf(b);
    if (!pa && !pb) return 0;
    if (!pa) return 1;
    if (!pb) return -1;
    return pb.localeCompare(pa);
  });
}
function byAppliedDate(rows: Application[]): TrackerGroup[] {
  const applied = rows.filter((a) => appliedDateOf(a) !== "");
  const notYet = byPostedDesc(rows.filter((a) => appliedDateOf(a) === ""));
  const dates = Array.from(new Set(applied.map(appliedDateOf))).sort((a, b) => b.localeCompare(a));
  const out: TrackerGroup[] = dates.map((d) => {
    const r = applied.filter((a) => appliedDateOf(a) === d);
    return { key: "applied-" + d, label: fmtDate(d), rows: r, subs: byType(r) };
  });
  if (notYet.length > 0) out.push({ key: "applied-none", label: "Not applied yet", rows: notYet, subs: byType(notYet) });
  return out;
}
type TrackerGroup = { key: string; label: string; rows: Application[]; subs: { key: string; label: string; rows: Application[] }[] };
function sortGroupDates(keys: string[]): string[] {
  const dated = keys.filter((k) => k !== "").sort((a, b) => b.localeCompare(a));
  return keys.includes("") ? [...dated, ""] : dated;
}
function dateLabel(k: string): string {
  return k ? fmtDate(k) : "Undated";
}
function byType(rows: Application[]): { key: string; label: string; rows: Application[] }[] {
  return DISPLAY_JOB_TYPES.map((t) => ({ key: t, label: t, rows: rows.filter((a) => jobTypeOf(a) === t) })).filter((g) => g.rows.length > 0);
}
function byDate(rows: Application[]): { key: string; label: string; rows: Application[] }[] {
  return sortGroupDates(Array.from(new Set(rows.map(groupDateOf)))).map((d) => ({ key: d || "undated", label: dateLabel(d), rows: rows.filter((a) => groupDateOf(a) === d) }));
}
function buildTrackerGroups(rows: Application[], mode: TrackerGroupMode): TrackerGroup[] {
  if (mode === "flat") return [];
  if (mode === "applied") return byAppliedDate(rows);
  if (mode === "type") {
    return byType(rows).map((g) => ({ key: "type-" + g.key, label: g.label, rows: g.rows, subs: byDate(g.rows) }));
  }
  return byDate(rows).map((g) => ({ key: "date-" + g.key, label: g.label, rows: g.rows, subs: byType(g.rows) }));
}

// ---------- 1. application tracker ----------
const BLANK_APP: Application = { id: "", company: "", role: "", type: "SDR", link: "", dateApplied: "", status: "Saved", nextStep: "", followUp: "", contact: "", notes: "" };

function Tracker(props: { data: HubData; update: (d: HubData) => void; openResearch: (id: string) => void; openAgent: (id: string) => void }) {
  const { data, update, openResearch, openAgent } = props;
  const apps = data.apps;
  const [draft, setDraft] = useState<Application>(BLANK_APP);
  const [editing, setEditing] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [typeFilter, setTypeFilter] = useState<string>("All");
  const [sortBy, setSortBy] = useState<string>("followUp");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [tailorId, setTailorId] = useState<string | null>(null);
  const today = todayISO();
  const docs = data.resumeDocs ?? {};
  const setDoc = (id: string, patch: { status?: ResumeDocStatus; link?: string }) => update({ ...data, resumeDocs: { ...docs, [id]: { ...(docs[id] ?? {}), ...patch } } });
  const tailorApp = tailorId ? apps.find((a) => a.id === tailorId) : undefined;
  const [detailId, setDetailId] = useState<string | null>(null);
  const t = useGrokTheme();
  const [groupMode, setGroupModeState] = useState<TrackerGroupMode>(loadTrackerView);
  const setGroupMode = (v: TrackerGroupMode) => { setGroupModeState(v); saveTrackerView(v); };
  const [kindFilter, setKindFilter] = useState<string>("All");

  const isOverdue = (a: Application) => !!a.followUp && a.followUp < today && !CLOSED.includes(a.status);
  const set = (patch: Partial<Application>) => setDraft({ ...draft, ...patch });

  const openNew = () => { setDraft({ ...BLANK_APP, dateApplied: "" }); setEditing(null); setFormOpen(true); };
  const openEdit = (a: Application) => { setDraft({ ...a, location: a.location ?? (SEED_LOCATIONS[a.id] ?? "") }); setEditing(a.id); setFormOpen(true); };
  const cancel = () => { setFormOpen(false); setEditing(null); setDraft(BLANK_APP); };
  const save = () => {
    if (!draft.company.trim()) return;
    if (editing) update({ ...data, apps: apps.map((a) => (a.id === editing ? { ...draft, id: editing } : a)) });
    else update({ ...data, apps: [...apps, { ...draft, id: uid() }] });
    cancel();
  };
  const remove = (id: string) => {
    const deletedSeedApps = SEED_IDS.has(id) ? Array.from(new Set([...(data.deletedSeedApps ?? []), id])) : data.deletedSeedApps;
    update({ ...data, apps: apps.filter((a) => a.id !== id), deletedSeedApps });
    setConfirmDelete(null); if (editing === id) cancel();
  };

  const renderApps = (list: Application[]) => (
            <AppTable
              columns={["Company", "Role", "Location", "Status", "Applied", "Next follow-up", "Actions"]}
              widths={["13%", "20%", "14%", "10%", "11%", "13%", "19%"]}
              details={list.map((a) => detailId !== a.id ? null : (
                <div style={{ display: "grid", gap: 6 }}>
                  <div><strong>Role type:</strong> {a.type}</div>
                  <div><strong>Contact:</strong> {a.contact || "—"}</div>
                  <div><strong>Next step:</strong> {a.nextStep || "—"}</div>
                  <div><strong>Posting:</strong> {a.link ? <a href={a.link} target="_blank" rel="noreferrer">{a.link}</a> : "—"}</div>
                  <div style={{ whiteSpace: "pre-wrap" }}><strong>Notes:</strong> {a.notes || "—"}</div>
                  <FormGrid>
                    <Select<ResumeDocStatus> label="Resume/cover letter status" options={RESUME_STATUSES} value={docs[a.id]?.status ?? "Not started"} onChange={(v) => setDoc(a.id, { status: v })} />
                    <Input label="Link to final docs" value={docs[a.id]?.link ?? ""} onChange={(v) => setDoc(a.id, { link: v })} placeholder="https://" />
                  </FormGrid>
                  {(docs[a.id]?.link ?? "").trim() ? <div>{docsLinkCell(docs[a.id]?.link)}</div> : null}
                </div>
              ))}
              rows={list.map((a) => {
                const od = isOverdue(a);
                const docStatus = docs[a.id]?.status ?? "Not started";
                return [
                  a.link ? <a href={a.link} target="_blank" rel="noreferrer">{a.company}</a> : a.company,
                  <span>{a.role || "—"}{a.notes ? <><br /><span style={{ opacity: 0.7 }} title={a.notes}>{previewText(a.notes)}</span></> : null}</span>,
                  locationOf(a),
                  <span>{a.status}{docStatus !== "Not started" ? <><br /><span style={{ opacity: 0.7 }}>{docStatus}</span></> : null}</span>,
                  fmtDate(a.dateApplied),
                  <span>
                    {od ? <Status tone="danger">{"Overdue: " + fmtDate(a.followUp)}</Status> : (a.followUp ? fmtDate(a.followUp) : "—")}
                    {a.nextStep ? <><br /><span style={{ opacity: 0.7 }}>{previewText(a.nextStep, 30)}</span></> : null}
                  </span>,
                  confirmDelete === a.id ? (
                    <ButtonRow>
                      <Button label="Delete" onClick={() => remove(a.id)} />
                      <Button label="Keep" variant="quiet" onClick={() => setConfirmDelete(null)} />
                    </ButtonRow>
                  ) : (
                    <ButtonRow>
                      <Button label={detailId === a.id ? "Hide details" : "Details"} variant="quiet" onClick={() => setDetailId(detailId === a.id ? null : a.id)} />
                      <Button label="Fill with Agent" variant="secondary" onClick={() => openAgent(a.id)} />
                      <Button label="Tailor with Resume Bot" variant="quiet" onClick={() => setTailorId(a.id)} />
                      <Button label="Research" variant="quiet" onClick={() => openResearch(a.id)} />
                      <Button label="Edit" variant="quiet" onClick={() => openEdit(a)} />
                      <Button label="Delete" variant="quiet" onClick={() => setConfirmDelete(a.id)} />
                    </ButtonRow>
                  ),
                ];
              })}
            />
  );

  const count = (s: AppStatus) => apps.filter((a) => a.status === s).length;
  const overdueCount = apps.filter(isOverdue).length;
  const active = apps.filter((a) => a.status !== "Rejected" && a.status !== "Ghosted").length;

  let shown = apps.filter((a) => (statusFilter === "All" || a.status === statusFilter) && (typeFilter === "All" || a.type === typeFilter));
  shown = [...shown].sort((a, b) => {
    if (sortBy === "company") return a.company.localeCompare(b.company);
    if (sortBy === "status") return STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status);
    if (sortBy === "applied") {
      const ad = appliedDateOf(a); const bd = appliedDateOf(b);
      if (!ad && !bd) return 0;
      if (!ad) return 1;
      if (!bd) return -1;
      return bd.localeCompare(ad);
    }
    const af = a.followUp || "9999"; const bf = b.followUp || "9999";
    return af.localeCompare(bf);
  });
  const kindBase = shown.filter((a) => statusFilter === "All" || a.status === statusFilter);
  shown = shown.filter((a) => kindFilter === "All" || jobTypeOf(a) === kindFilter);
  const kindChips: string[] = ["All", "SDR", "BDR", "Recruiter", ...(apps.some((a) => jobTypeOf(a) === "Other") ? ["Other"] : [])];
  const groups = buildTrackerGroups(shown, groupMode);

  return (
    <>
      <HelpPanel id="tracker" data={data} update={update} />
      <Section heading="Application tracker" caption="Add each role you save or apply to. Changes are saved in this browser and are here when you come back.">
        <Table
          columns={["Total", "Active", "Applied", "Phone screen", "Interview", "Offer", "Rejected", "Ghosted", "Overdue follow-ups"]}
          align={["end", "end", "end", "end", "end", "end", "end", "end", "end"]}
          rows={[[
            String(apps.length), String(active), String(count("Applied")), String(count("Phone screen")), String(count("Interview")),
            String(count("Offer")), String(count("Rejected")), String(count("Ghosted")),
            overdueCount > 0 ? { text: String(overdueCount), tone: "danger" } : "0",
          ]]}
        />
        <ButtonRow>
          <Button label="Add application" icon="plus" variant="primary" onClick={openNew} />
        </ButtonRow>
        {formOpen ? (
          <>
            <Text>{editing ? "Edit application" : "New application"}</Text>
            <FormGrid>
              <Input label="Company" value={draft.company} onChange={(v) => set({ company: v })} />
              <Input label="Role" value={draft.role} onChange={(v) => set({ role: v })} />
              <Select<RoleType> label="Role type" options={ROLE_TYPES} value={draft.type} onChange={(v) => set({ type: v })} />
              <Input label="Posting link" value={draft.link} onChange={(v) => set({ link: v })} placeholder="https://" />
              <DateField label="Date applied" value={draft.dateApplied} onChange={(v) => set({ dateApplied: v })} />
              <Select<AppStatus> label="Status" options={STATUSES} value={draft.status} onChange={(v) => set({ status: v })} />
              <Input label="Next step" value={draft.nextStep} onChange={(v) => set({ nextStep: v })} placeholder="e.g. Follow up with recruiter" />
              <DateField label="Follow-up date" value={draft.followUp} onChange={(v) => set({ followUp: v })} />
              <Input label="Contact name" value={draft.contact} onChange={(v) => set({ contact: v })} />
              <Input label="Location" value={draft.location ?? ""} onChange={(v) => set({ location: v })} placeholder="e.g. Remote US" />
            </FormGrid>
            <TextArea label="Notes" value={draft.notes} onChange={(v) => set({ notes: v })} rows={3} />
            <ButtonRow>
              <Button label={editing ? "Save changes" : "Save application"} variant="primary" onClick={save} disabled={!draft.company.trim()} />
              <Button label="Cancel" variant="quiet" onClick={cancel} />
            </ButtonRow>
          </>
        ) : null}
      </Section>

      {apps.length > 0 ? (
        <Section heading="Your applications">
          <FormGrid>
            <Select label="Filter by status" options={["All", ...STATUSES]} value={statusFilter} onChange={setStatusFilter} />
            <Select label="Filter by role type" options={["All", ...ROLE_TYPES]} value={typeFilter} onChange={setTypeFilter} />
            <Select
              label="Sort by"
              options={[{ value: "followUp", label: "Follow-up date" }, { value: "applied", label: "Date applied (newest)" }, { value: "company", label: "Company" }, { value: "status", label: "Status" }]}
              value={sortBy}
              onChange={setSortBy}
            />
          </FormGrid>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
            <Segmented<TrackerGroupMode> options={TRACKER_GROUP_MODES} value={groupMode} onChange={setGroupMode} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }} role="group" aria-label="Filter by job type">
              {kindChips.map((k) => {
                const on = kindFilter === k;
                const n = k === "All" ? kindBase.length : kindBase.filter((a) => jobTypeOf(a) === k).length;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setKindFilter(k)}
                    style={{
                      cursor: "pointer", padding: "4px 12px", borderRadius: t.radius.full, fontFamily: t.font.family,
                      fontSize: t.font.subtext.fontSize, border: "1px solid " + (on ? t.fill.primary : t.border.default),
                      background: on ? t.fill.primary : "transparent", color: on ? t.text.onPrimary : t.text.primary,
                    }}
                  >
                    {k + " (" + n + ")"}
                  </button>
                );
              })}
            </div>
          </div>
          <div style={{ fontSize: t.font.subtext.fontSize, color: t.text.secondary }}>{"Job type comes from the job title. Dates are the posted date when the notes give one, otherwise the date applied."}</div>
          {shown.length > 0 ? (
            groupMode === "flat" ? renderApps(shown) : (
              <div style={{ display: "grid", gap: 12 }}>
                {groups.map((g) => (
                  <details key={g.key} open style={{ border: "1px solid " + t.border.default, borderRadius: t.radius.lg, padding: "10px 14px", color: t.text.primary, fontFamily: t.font.family }}>
                    <summary style={{ cursor: "pointer", fontWeight: t.weight.semibold, fontSize: t.font.body1.fontSize }}>
                      {g.label + " "}<span style={{ fontWeight: t.weight.regular, color: t.text.secondary }}>{"(" + g.rows.length + ")"}</span>
                    </summary>
                    <div style={{ display: "grid", gap: 10, marginTop: 8 }}>
                      {g.subs.map((s) => (
                        <details key={s.key} open>
                          <summary style={{ cursor: "pointer", fontWeight: t.weight.medium, fontSize: t.font.table.fontSize, color: t.text.secondary }}>
                            {s.label + " (" + s.rows.length + ")"}
                          </summary>
                          <div style={{ marginTop: 4 }}>{renderApps(s.rows)}</div>
                        </details>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            )
          ) : (
            <Text>No applications match these filters.</Text>
          )}
          <Text>{"Today is " + fmtDate(today) + ". A follow-up is marked overdue when its date has passed and the application is not Offer, Rejected, or Ghosted."}</Text>
        </Section>
      ) : null}
      {tailorApp ? <ResumeBotPanel data={data} update={update} appId={tailorApp.id} job={tailorApp} onClose={() => setTailorId(null)} /> : null}
    </>
  );
}

// ---------- 2. SDR training CRM ----------
const BLANK_PROSPECT: Prospect = { id: "", name: "", title: "", company: "", persona: "", stage: "New", done: [], notes: "", sample: false, salesNavUrl: "" };

const SALES_NAV_HOME = "https://www.linkedin.com/sales/home";
const SALES_NAV_LISTS = "https://www.linkedin.com/sales/lists/people";

// Search keywords from the prospect's name and company; the "(practice)" marker is left out of the search.
function prospectKeywords(p: Prospect): string {
  return [p.name.replace(/\s*\(practice\)\s*/gi, " ").trim(), p.company.trim()].filter(Boolean).join(" ");
}
function salesNavSearchUrl(p: Prospect): string {
  return "https://www.linkedin.com/sales/search/people?keywords=" + encodeURIComponent(prospectKeywords(p));
}
function linkedInSearchUrl(p: Prospect): string {
  return "https://www.linkedin.com/search/results/people/?keywords=" + encodeURIComponent(prospectKeywords(p));
}
function salesNavLeadUrl(p: Prospect): string {
  const saved = (p.salesNavUrl ?? "").trim();
  if (!saved) return salesNavSearchUrl(p);
  return /^https?:\/\//i.test(saved) ? saved : "https://" + saved;
}

function ExtLink(props: { href: string; children: string; button?: boolean }) {
  const t = useGrokTheme();
  const style: CSSProperties = props.button
    ? {
        display: "inline-flex", alignItems: "center", padding: "8px 16px", borderRadius: t.radius.full,
        background: t.fill.primary, color: t.text.onPrimary, textDecoration: "none",
        fontFamily: t.font.family, fontSize: t.font.body1.fontSize, fontWeight: t.weight.medium,
      }
    : { color: t.text.accent, textDecoration: "underline", whiteSpace: "nowrap" };
  return <a href={props.href} target="_blank" rel="noopener noreferrer" style={style}>{props.children}</a>;
}

// ---------- MEDDEC practice deals: one per company Bret applied to ----------
// Product, ICP and news come from the Research tab. Prospect companies and buyers are fictional practice scenarios.
type PracticeDeal = {
  id: string; seller: string; product: string; prospect: string; setup: string;
  buyer: string; persona: string; framework: "MEDDICC" | "BANT"; frameworkWhy: string;
  facts: { label: string; text: string }[]; gaps: string[];
};

const PRACTICE_DEALS: PracticeDeal[] = [
  {
    id: "swoogo", seller: "Swoogo",
    product: "Event management platform: registration, event marketing, logistics, analytics and integrations for in-person, digital and hybrid events, plus a native MCP server that connects live event data to AI tools (launched April 2026).",
    prospect: "Northstar Media Events (fictional)",
    setup: "You are an SDR at Swoogo. You are on a discovery call with Northstar Media Events (fictional), a B2B media company that runs about 30 conferences and webinars a year. They downloaded Swoogo's event marketing guide, and you are qualifying them for an AE demo.",
    buyer: "Director of Events", persona: "Event owner: juggling registrations, sponsors, vendors and deadlines across many events; cares about attendee experience and proving event ROI.",
    framework: "MEDDICC", frameworkWhy: "Multi-event B2B program with several stakeholders.",
    facts: [
      { label: "Pain", text: "Registration and check-in data live in three tools, so post-event reports take the team days to build. Sponsor reports are late, and sponsors complained after the fall conference." },
      { label: "Metrics", text: "Example numbers: about 30 events a year; post-event reporting takes about 4 days per event; goal is under 1 day by Q3 2027. Nobody has confirmed these numbers yet." },
      { label: "Economic buyer", text: "Probably the VP of Marketing, but you have not met them." },
      { label: "Decision criteria", text: "Ease of building branded registration pages, integrations with their CRM, and reliable onsite check-in." },
      { label: "Decision process", text: "Demo with the events team, then a trial on one spring event. Decision timeline not confirmed." },
      { label: "Paper process", text: "Not discussed." },
      { label: "Champion", text: "The Director of Events is enthusiastic and asked for pricing, but has not introduced anyone else." },
      { label: "Competition", text: "Their current registration tool plus spreadsheets. Other vendors: unknown." },
    ],
    gaps: ["Metrics not confirmed by anyone at the customer", "Economic buyer not met", "Decision timeline and compelling event missing", "Paper process not discussed", "Champion has not acted for you"],
  },
  {
    id: "siteline", seller: "Siteline",
    product: "Billing, pay applications and collections software for commercial trade contractors, aimed at getting subcontractors paid faster (the posting says customers average 55 days to payment versus about 96 days industry-wide).",
    prospect: "Ridgeline Mechanical (fictional)",
    setup: "You are an inbound SDR at Siteline. Ridgeline Mechanical (fictional), a commercial HVAC subcontractor, requested a demo after downloading Siteline's 2026 State of Subcontractor Billing report. You are qualifying the request before routing it to an AE.",
    buyer: "Controller", persona: "Finance lead at a subcontractor: owns pay applications, lien waivers and chasing general contractors for payment; cares about cash flow and payroll.",
    framework: "BANT", frameworkWhy: "Inbound request from a smaller contractor; a short budget, authority, need and timeline check fits.",
    facts: [
      { label: "Need", text: "Pay applications are built in spreadsheets, and payments from general contractors often arrive late. The Controller said, \"We're basically financing our GCs.\"" },
      { label: "Cost of the problem", text: "Example numbers: about 90 days to get paid on average; roughly $400K outstanding in receivables at any time." },
      { label: "Budget", text: "No budget mentioned. The Controller said they would \"see what it costs.\"" },
      { label: "Authority", text: "The Controller handles billing. Who signs off on software purchases is unknown." },
      { label: "Timeline", text: "Would like something before the busy summer season, but no date was given." },
      { label: "Competition", text: "Spreadsheets and email today." },
    ],
    gaps: ["Budget unknown", "Decision maker not identified", "No target date", "No one has confirmed next steps"],
  },
  {
    id: "ascend", seller: "Ascend",
    product: "Financial operations platform for insurance: accounting automation, embedded payments, invoicing and premium financing, covering workflows from collection to close.",
    prospect: "Harborline Insurance Agency (fictional)",
    setup: "You are an SDR at Ascend. Harborline Insurance Agency (fictional), a mid-size independent agency, replied to an outbound email about premium collections. You are on the discovery call and want to book an AE meeting.",
    buyer: "Director of Accounting", persona: "Agency accounting lead: reconciles premium payments, trust accounts and carrier payables; cares about close time and errors.",
    framework: "MEDDICC", frameworkWhy: "Finance and accounting purchase with several approvers.",
    facts: [
      { label: "Pain", text: "Premium payments come in by check and card across several systems, and month-end reconciliation takes the accounting team most of a week." },
      { label: "Metrics", text: "Example numbers: month-end close takes about 8 business days; goal is 3 days. The Director of Accounting gave these numbers on the call." },
      { label: "Economic buyer", text: "The agency's CFO, named by title only. Not met." },
      { label: "Decision criteria", text: "Integration with their agency management system, payment options for insureds, and audit trail." },
      { label: "Decision process", text: "Accounting review, then CFO approval. No dates yet." },
      { label: "Paper process", text: "Not discussed." },
      { label: "Champion", text: "The Director of Accounting said, \"If this cuts our close in half, I'll push for it.\"" },
      { label: "Competition", text: "Unknown. Asked about the planned merger with Honor Capital and what it means for customers." },
    ],
    gaps: ["Economic buyer not met", "Decision dates missing", "Paper process not discussed", "Competitors unknown"],
  },
  {
    id: "remotepeople", seller: "Remote People",
    product: "Employer of Record (contracts, payroll, benefits, compliance) plus recruitment, contractor management, US PEO, global mobility and entity incorporation across 150+ countries.",
    prospect: "Brightpath Analytics (fictional)",
    setup: "You are an outbound SDR at Remote People, generating pipeline for US Account Executives. You reached the Head of People at Brightpath Analytics (fictional), a US software company that wants to hire engineers in Poland and Brazil. You are on the discovery call.",
    buyer: "Head of People", persona: "HR leader at a growing company hiring abroad for the first time; cares about compliance, speed to hire and employee experience.",
    framework: "MEDDICC", frameworkWhy: "Cross-border hiring involves finance, legal and HR stakeholders.",
    facts: [
      { label: "Pain", text: "They made offers to two engineers abroad but have no local entity, and setting one up looks slow and expensive. Contractors are an option, but misclassification worries them." },
      { label: "Metrics", text: "Example numbers: 6 international hires planned over the next 12 months; offers already delayed about 5 weeks." },
      { label: "Economic buyer", text: "Unknown. The Head of People said finance will be involved." },
      { label: "Decision criteria", text: "Country coverage, compliance track record, price per employee per month, and benefits quality." },
      { label: "Decision process", text: "Head of People evaluates vendors, then finance reviews. Steps not confirmed." },
      { label: "Paper process", text: "Not discussed." },
      { label: "Champion", text: "The Head of People is engaged and shared their hiring plan." },
      { label: "Competition", text: "Setting up their own entities, or hiring through contractors. Other EOR providers: unknown." },
    ],
    gaps: ["Economic buyer unknown", "Decision process not confirmed", "Paper process not discussed", "Other EOR competitors unknown"],
  },
  {
    id: "uareai", seller: "Uare.ai",
    product: "Individual AI: professionals capture how they think and work, and Uare.ai turns it into their own AI that handles client intake, tutoring, answering client questions and paid services.",
    prospect: "Bright Path Coaching (fictional)",
    setup: "You are an SMB SDR at Uare.ai, and the role is full-cycle: prospect, run discovery and demos, and close. Bright Path Coaching (fictional), a small executive coaching practice, booked a call from your outreach. You are running discovery.",
    buyer: "Founder and lead coach", persona: "Owner-operator of a small practice; spends evenings answering client emails and doing intake; wants to grow without hiring.",
    framework: "BANT", frameworkWhy: "Small founder-led deal where the buyer is the decision maker.",
    facts: [
      { label: "Need", text: "The founder answers the same client questions over and over and turns away intake calls when fully booked." },
      { label: "Cost of the problem", text: "Example numbers: about 10 hours a week on repeat questions; about 5 intake requests a month go unanswered." },
      { label: "Budget", text: "The founder said they pay for a few software tools already, but gave no number." },
      { label: "Authority", text: "The founder makes the decisions." },
      { label: "Timeline", text: "Interested before the new year, when new clients sign up, but nothing confirmed." },
      { label: "Competition", text: "Generic AI chat tools and doing nothing." },
    ],
    gaps: ["Budget amount unknown", "Cost of the problem not confirmed by the buyer", "No confirmed target date or next steps"],
  },
  {
    id: "upkeep", seller: "UpKeep",
    product: "AI-native CMMS and asset operations platform: maintenance management plus UpKeep Safety, UpKeep Learn, UpKeep Studio and Supernova, its AI platform with an agent for managers.",
    prospect: "Crestview Food Processing (fictional)",
    setup: "You are an SDR at UpKeep. A maintenance supervisor at Crestview Food Processing (fictional), a manufacturer with three plants, filled out a demo form. You are on the discovery call to qualify and book an AE demo.",
    buyer: "Maintenance Manager", persona: "Runs technicians and work orders across plants; cares about downtime, preventive maintenance and technician productivity.",
    framework: "MEDDICC", frameworkWhy: "Multi-site manufacturing purchase with operations and IT approvers.",
    facts: [
      { label: "Pain", text: "Work orders are tracked on paper and in spreadsheets, preventive maintenance is often missed, and unplanned downtime is rising." },
      { label: "Metrics", text: "Example numbers: about 20 hours of unplanned downtime a month; about 40% of work orders are reactive. Goal: cut unplanned downtime in half within a year. Not confirmed by anyone senior." },
      { label: "Economic buyer", text: "Probably the VP of Operations. Not met." },
      { label: "Decision criteria", text: "Mobile app technicians will actually use, preventive maintenance scheduling, and reporting across plants." },
      { label: "Decision process", text: "Pilot at one plant, then roll out. IT will review security. Dates unknown." },
      { label: "Paper process", text: "Not discussed." },
      { label: "Champion", text: "The Maintenance Manager wants a pilot and offered to bring the plant manager to the demo." },
      { label: "Competition", text: "Current paper process. Another CMMS was mentioned but not named." },
    ],
    gaps: ["Metrics not confirmed by a senior stakeholder", "Economic buyer not met", "Decision dates missing", "Paper process not discussed", "Competing CMMS not identified"],
  },
  {
    id: "monograph", seller: "Monograph",
    product: "Firm management software for architecture and engineering firms: project budgeting, time tracking, invoicing and project accounting.",
    prospect: "Larkspur Architecture Studio (fictional)",
    setup: "You are an outbound SDR at Monograph, based in Phoenix. The principal of Larkspur Architecture Studio (fictional), a 25-person architecture firm, agreed to a call after your third touch. You are on discovery and want to book a demo.",
    buyer: "Principal and co-owner", persona: "Firm leader who also designs; cares about project profitability, utilization and getting invoices out on time.",
    framework: "BANT", frameworkWhy: "Small firm where the principal is the decision maker.",
    facts: [
      { label: "Need", text: "Project budgets, timesheets and invoices live in separate spreadsheets, and the principal only learns a project lost money at the end." },
      { label: "Cost of the problem", text: "Example numbers: invoices go out about 2 weeks late; two projects last year ran over budget without warning." },
      { label: "Budget", text: "Not discussed." },
      { label: "Authority", text: "The principal is a co-owner; the other co-owner may need to agree." },
      { label: "Timeline", text: "Would like to switch at the start of a new fiscal year, but no date given." },
      { label: "Competition", text: "Spreadsheets and their current accounting software." },
    ],
    gaps: ["Budget not discussed", "Second decision maker (co-owner) not engaged", "No confirmed date", "Cost of the problem not quantified in dollars"],
  },
  {
    id: "amarok", seller: "AMAROK",
    product: "Perimeter security: installs, operates, monitors and maintains solar-powered electric fences (the Electric Guard Dog Fence) for commercial and industrial properties, increasingly layered with AI video monitoring.",
    prospect: "Sundown Logistics Yard (fictional)",
    setup: "You are an outside SDR at AMAROK. During a site visit you met the operations manager at Sundown Logistics Yard (fictional), a trucking and equipment storage yard, and booked a follow-up call. You are qualifying the opportunity for an AE.",
    buyer: "Operations Manager", persona: "Runs yard operations; deals with theft, trespassing and insurance; cares about protecting equipment and keeping drivers safe.",
    framework: "MEDDICC", frameworkWhy: "Physical security purchase with property, finance and possibly insurer stakeholders.",
    facts: [
      { label: "Pain", text: "Two thefts of equipment and fuel in the past six months, mostly at night. Their camera system records incidents but does not stop them." },
      { label: "Metrics", text: "Example numbers: about $85K in stolen equipment and fuel this year; insurance premium went up after the claims." },
      { label: "Economic buyer", text: "The property owner, who is rarely on site. Not met." },
      { label: "Decision criteria", text: "Deterrence, monitoring coverage, installation time, and monthly cost." },
      { label: "Decision process", text: "Site survey, then proposal to the owner. Dates unknown." },
      { label: "Paper process", text: "Not discussed." },
      { label: "Champion", text: "The Operations Manager wants a site survey." },
      { label: "Competition", text: "Security guards and cameras. Doing nothing is also possible." },
    ],
    gaps: ["Economic buyer (owner) not met", "Decision dates and compelling event missing", "Paper process not discussed", "Champion influence over the owner unknown"],
  },
  {
    id: "orkes", seller: "Orkes",
    product: "Workflow and agent orchestration: Conductor and the Orkes platform for scaling durable, distributed, event-driven workflows and running AI agents reliably in production (Agentspan, a durable runtime for AI agents, was open-sourced in April 2026).",
    prospect: "Vantage Pay Systems (fictional)",
    setup: "You are an SDR at Orkes. A staff engineer at Vantage Pay Systems (fictional), a payments company, starred Orkes Conductor on GitHub and attended a webinar. You are on the discovery call to qualify and book a meeting with an AE.",
    buyer: "Staff Software Engineer", persona: "Technical evaluator building workflows and AI agents; cares about reliability, retries, observability and developer speed.",
    framework: "MEDDICC", frameworkWhy: "Platform purchase with engineering leadership and procurement involved.",
    facts: [
      { label: "Pain", text: "Their in-house job queue loses tasks during deploys, and engineers spend time rebuilding retry and monitoring logic. New AI agent workflows make this worse." },
      { label: "Metrics", text: "Example numbers: about 3 incidents a month from lost tasks; about 2 engineer-days a month spent on queue maintenance." },
      { label: "Economic buyer", text: "Unknown. Likely the VP of Engineering." },
      { label: "Decision criteria", text: "Reliability, observability, language SDKs, cloud or self-hosted deployment, and security review." },
      { label: "Decision process", text: "Engineers evaluate, then architecture review. Dates unknown." },
      { label: "Paper process", text: "Security review expected, but nothing started." },
      { label: "Champion", text: "The staff engineer is keen and asked about a proof of concept." },
      { label: "Competition", text: "Keeping the in-house queue, or other open-source workflow engines." },
    ],
    gaps: ["Economic buyer unknown and not met", "Decision dates missing", "Paper process not started", "Champion's influence with leadership unknown"],
  },
];

function practiceDealText(d: PracticeDeal): string {
  const lines = [
    "PRACTICE DEAL (role-play)",
    "Deal name for MEDDEC: Practice - " + d.seller + " SDR - " + d.prospect,
    "Framework to pick when adding the deal: " + d.framework,
    "",
    "Setup: " + d.setup,
    "Seller: " + d.seller + " - " + d.product,
    "Prospect: " + d.prospect + " - made-up company for practice",
    "Buyer: " + d.buyer + " (" + d.persona + ")",
    "",
    "Discovery-call notes (any numbers are example numbers):",
    ...d.facts.map((f) => "- " + f.label + ": " + f.text),
    "",
    "Use these notes to answer the coach's questions one at a time. If the notes don't cover a question, say what you would ask the buyer next.",
  ];
  return lines.join("\n");
}

function PracticeDealCard(props: { deal: PracticeDeal; state: { practiced?: boolean; score?: string }; onChange: (patch: { practiced?: boolean; score?: string }) => void }) {
  const { deal: d, state } = props;
  const t = useGrokTheme();
  const [showText, setShowText] = useState(false);
  const [copyMsg, setCopyMsg] = useState("");
  const text = practiceDealText(d);
  const copy = () => {
    const fallback = () => { setShowText(true); setCopyMsg("Copying isn't available here. Select the text below and copy it."); };
    try {
      const clip = navigator.clipboard;
      if (!clip || !clip.writeText) { fallback(); return; }
      clip.writeText(text).then(() => setCopyMsg("Copied. Paste it into MEDDEC as you answer, or keep it beside you."), () => fallback());
    } catch {
      fallback();
    }
  };
  const box: CSSProperties = { border: "1px solid " + t.border.default, borderRadius: t.radius.lg, padding: 14, display: "grid", gap: 8 };
  const muted: CSSProperties = { color: t.text.secondary };
  return (
    <div style={box}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "baseline", justifyContent: "space-between" }}>
        <strong>{d.seller + " → " + d.prospect}</strong>
        <Status tone={state.practiced ? "success" : "neutral"}>{state.practiced ? "Practiced" : "Not practiced yet"}</Status>
      </div>
      <div><strong>Role-play setup:</strong> {d.setup}</div>
      <div style={muted}><strong>What you sell:</strong> {d.product}</div>
      <div><strong>Buyer:</strong> {d.buyer + ". " + d.persona}</div>
      <div>
        <strong>Deal facts to feed the coach (discovery-call notes):</strong>
        <ul style={{ margin: "4px 0 0", paddingLeft: 20 }}>
          {d.facts.map((f, i) => <li key={i}><strong>{f.label}:</strong> {f.text}</li>)}
        </ul>
      </div>
      <div><strong>Gaps left for the coach to catch:</strong> {d.gaps.join("; ")}.</div>
      <div><strong>Suggested framework:</strong> {d.framework + " (" + d.frameworkWhy + ")"} Pick it in MEDDEC's framework menu when you add the deal; it can't be changed later.</div>
      <ButtonRow>
        <Button label="Copy deal for MEDDEC" onClick={copy} />
        <Button label={showText ? "Hide deal text" : "Show deal text"} variant="quiet" onClick={() => setShowText(!showText)} />
        <ExtLink href="http://127.0.0.1:4317">Open MEDDEC coach</ExtLink>
      </ButtonRow>
      {copyMsg ? <div style={muted}>{copyMsg}</div> : null}
      {showText ? <CodeBlock>{text}</CodeBlock> : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end" }}>
        <label style={{ display: "inline-flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
          <input type="checkbox" checked={!!state.practiced} onChange={(e: ChangeEvent<HTMLInputElement>) => props.onChange({ practiced: e.currentTarget.checked })} />
          Practiced
        </label>
        <div style={{ minWidth: 180 }}>
          <Input label="Last score" value={state.score ?? ""} onChange={(v) => props.onChange({ score: v })} placeholder="e.g. 58 amber" />
        </div>
      </div>
    </div>
  );
}

function MeddecPracticeDeals(props: { data: HubData; update: (d: HubData) => void }) {
  const { data, update } = props;
  const saved = data.meddecPractice ?? {};
  const done = PRACTICE_DEALS.filter((d) => saved[d.id]?.practiced).length;
  const setDeal = (id: string, patch: { practiced?: boolean; score?: string }) =>
    update({ ...data, meddecPractice: { ...saved, [id]: { ...(saved[id] ?? {}), ...patch } } });
  return (
    <Section heading="Practice deals: your applied companies" caption={"Role-play scenarios where you are the SDR at each company you applied to, selling to a fictional buyer. Practiced: " + done + " of " + PRACTICE_DEALS.length + "."}>
      <Text>In MEDDEC, type a deal name, pick the framework from the menu next to it, and click Add deal. MEDDEC has no notes field: it then asks its questions one at a time, starting with Metrics for MEDDICC or Budget for BANT. Copy a deal below and use its notes to answer each question. Grades count only when the coach can quote your answer, so answer in your own words from the notes.</Text>
      <div style={{ display: "grid", gap: 12 }}>
        {PRACTICE_DEALS.map((d) => <PracticeDealCard key={d.id} deal={d} state={saved[d.id] ?? {}} onChange={(patch) => setDeal(d.id, patch)} />)}
      </div>
    </Section>
  );
}

function TrainingCRM(props: { data: HubData; update: (d: HubData) => void }) {
  const { data, update } = props;
  const prospects = data.prospects;
  const today = todayISO();
  const [pDraft, setPDraft] = useState<Prospect>(BLANK_PROSPECT);
  const [pEditing, setPEditing] = useState<string | null>(null);
  const [pOpen, setPOpen] = useState(false);
  const [stageFilter, setStageFilter] = useState<string>("All");
  const [selected, setSelected] = useState<string>(prospects[0]?.id ?? "");
  const [log, setLog] = useState({ date: today, prospectId: "", dials: "", connects: "", emails: "", meetings: "" });
  const [tip, setTip] = useState<string>("cadence");

  const todays = data.activity.filter((a) => a.date === today);
  const sum = (k: keyof Goals) => todays.reduce((s, a) => s + (a[k] || 0), 0);
  const keys: (keyof Goals)[] = ["dials", "connects", "emails", "meetings"];
  const labels: Record<keyof Goals, string> = { dials: "Dials", connects: "Connects", emails: "Emails sent", meetings: "Meetings booked" };

  const saveProspect = () => {
    if (!pDraft.name.trim()) return;
    if (pEditing) update({ ...data, prospects: prospects.map((p) => (p.id === pEditing ? { ...pDraft, id: pEditing } : p)) });
    else update({ ...data, prospects: [...prospects, { ...pDraft, id: uid(), sample: false }] });
    setPOpen(false); setPEditing(null); setPDraft(BLANK_PROSPECT);
  };
  const setStage = (id: string, stage: Stage) => update({ ...data, prospects: prospects.map((p) => (p.id === id ? { ...p, stage } : p)) });
  const toggleTouch = (id: string, i: number) => update({
    ...data,
    prospects: prospects.map((p) => (p.id === id ? { ...p, done: p.done.includes(i) ? p.done.filter((x) => x !== i) : [...p.done, i] } : p)),
  });
  const addLog = () => {
    const entry: Activity = { id: uid(), date: log.date || today, prospectId: log.prospectId, dials: num(log.dials), connects: num(log.connects), emails: num(log.emails), meetings: num(log.meetings) };
    if (entry.dials + entry.connects + entry.emails + entry.meetings === 0) return;
    update({ ...data, activity: [...data.activity, entry] });
    setLog({ ...log, dials: "", connects: "", emails: "", meetings: "" });
  };
  const removeLog = (id: string) => update({ ...data, activity: data.activity.filter((a) => a.id !== id) });
  const setGoal = (k: keyof Goals, v: string) => update({ ...data, goals: { ...data.goals, [k]: num(v) } });
  const clearSamples = () => update({ ...data, prospects: prospects.filter((p) => !p.sample) });

  const shown = prospects.filter((p) => stageFilter === "All" || p.stage === stageFilter);
  const sel = prospects.find((p) => p.id === selected) ?? prospects[0];
  const nameOf = (id: string) => prospects.find((p) => p.id === id)?.name ?? (id ? "Removed prospect" : "General");
  const recent = [...data.activity].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
  const stageCounts = STAGES.map((s) => ({ label: s, value: prospects.filter((p) => p.stage === s).length, display: String(prospects.filter((p) => p.stage === s).length) }));

  return (
    <>
      <HelpPanel id="crm" data={data} update={update} />
      <Section heading="LinkedIn Sales Navigator" caption="Opens in a new tab. Sales Navigator needs a subscription or free trial; the LinkedIn links on each prospect work without one.">
        <ButtonRow>
          <ExtLink href={SALES_NAV_HOME} button>Open Sales Navigator</ExtLink>
          <ExtLink href={SALES_NAV_LISTS}>Lead lists</ExtLink>
        </ButtonRow>
        <Callout lead="Using Sales Navigator for SDR prospecting">
          <BulletList items={[
            "Filters: narrow lead searches by current title, seniority level, function, geography, and company headcount or industry so your list matches your ideal customer profile.",
            "Saved searches: save a filtered search and Sales Navigator will show you new people who match it, which keeps a steady supply of fresh prospects.",
            "Lead lists: save promising leads into lists (for example by persona or campaign) and work them through your cadence.",
            "TeamLink: see which leads are connected to people at your company, so you can ask for a warm introduction.",
            "Buyer intent and alerts: watch for signals such as a lead changing jobs, posting, or showing interest in your company, and use them as a timely reason to reach out.",
            "Sales Navigator requires a paid subscription or a free trial.",
          ]} />
        </Callout>
      </Section>

      <Section heading="MEDDEC deal coach" caption="Your own MEDDICC deal coach, running on your Mac with your local model.">
        <Text>An AI interviews you about a deal, scores it with the framework you pick (MEDDICC, BANT, CHAMP, or SPICED), and lists each gap with a fix and a question to ask the customer.</Text>
        <ButtonRow>
          <ExtLink href="http://127.0.0.1:4317" button>Open MEDDEC coach</ExtLink>
          <ExtLink href="https://github.com/keepdevops/MEDDEC">GitHub repo</ExtLink>
        </ButtonRow>
        <Text>The link opens in a new tab and only works on your Mac while MEDDEC is running. If it doesn't load, start it in Terminal:</Text>
        <CodeBlock language="bash">{"cd ~/MEDDEC && CARI_LLAMA_BIN=/Users/caribou/llama.cpp/build/bin/llama-server CARI_LLAMA_MODEL=/Users/caribou/agent-smith/models/phi-4-Q5_K_M.gguf scripts/cari_start.sh local"}</CodeBlock>
        <Text>The two path settings point at the llama.cpp build and the Phi-4 model in /Users/caribou, because they aren't in your own home folder. If the model server is already running, the script reuses it. Press Ctrl-C in that Terminal window to stop it.</Text>
      </Section>

      <MeddecPracticeDeals data={data} update={update} />

      <Section heading="Today's activity vs. goals" caption={"Practice metrics for " + fmtDate(today) + ". Edit the goals to match a typical SDR target."}>
        <Table
          columns={["Metric", "Today", "Goal", "Progress"]}
          align={["start", "end", "end", "start"]}
          rows={keys.map((k) => {
            const g = data.goals[k]; const v = sum(k);
            const pct = g > 0 ? Math.round((v / g) * 100) : 0;
            return [labels[k], String(v), String(g), g > 0 ? (v >= g ? { text: pct + "% · goal met", tone: "success" as const } : pct + "%") : "—"];
          })}
        />
        <FormGrid>
          {keys.map((k) => (
            <Input key={k} label={labels[k] + " goal / day"} type="number" value={String(data.goals[k])} onChange={(v) => setGoal(k, v)} />
          ))}
        </FormGrid>
      </Section>

      <Section heading="Log activity">
        <FormGrid>
          <DateField label="Date" value={log.date} onChange={(v) => setLog({ ...log, date: v })} />
          <Select label="Prospect (optional)" options={[{ value: "", label: "General" }, ...prospects.map((p) => ({ value: p.id, label: p.name }))]} value={log.prospectId} onChange={(v) => setLog({ ...log, prospectId: v })} />
          <Input label="Dials" type="number" value={log.dials} onChange={(v) => setLog({ ...log, dials: v })} />
          <Input label="Connects" type="number" value={log.connects} onChange={(v) => setLog({ ...log, connects: v })} />
          <Input label="Emails" type="number" value={log.emails} onChange={(v) => setLog({ ...log, emails: v })} />
          <Input label="Meetings booked" type="number" value={log.meetings} onChange={(v) => setLog({ ...log, meetings: v })} />
        </FormGrid>
        <ButtonRow><Button label="Log activity" icon="plus" variant="primary" onClick={addLog} /></ButtonRow>
        {recent.length > 0 ? (
          <Table
            columns={["Date", "Prospect", "Dials", "Connects", "Emails", "Meetings", ""]}
            align={["start", "start", "end", "end", "end", "end", "end"]}
            rows={recent.map((a) => [fmtDate(a.date), nameOf(a.prospectId), String(a.dials), String(a.connects), String(a.emails), String(a.meetings), <Button label="Remove" variant="quiet" onClick={() => removeLog(a.id)} />])}
          />
        ) : null}
      </Section>

      <Section heading="Practice prospect pipeline" caption="Prospects marked (practice) are example data for learning the workflow. Add your own practice prospects anytime.">
        {prospects.length > 0 ? <Bars bars={stageCounts} /> : null}
        <ButtonRow>
          <Button label="Add prospect" icon="plus" variant="primary" onClick={() => { setPDraft(BLANK_PROSPECT); setPEditing(null); setPOpen(true); }} />
          {prospects.some((p) => p.sample) ? <Button label="Remove practice examples" variant="quiet" onClick={clearSamples} /> : null}
        </ButtonRow>
        {pOpen ? (
          <>
            <FormGrid>
              <Input label="Name" value={pDraft.name} onChange={(v) => setPDraft({ ...pDraft, name: v })} />
              <Input label="Title" value={pDraft.title} onChange={(v) => setPDraft({ ...pDraft, title: v })} />
              <Input label="Company" value={pDraft.company} onChange={(v) => setPDraft({ ...pDraft, company: v })} />
              <Input label="Persona" value={pDraft.persona} onChange={(v) => setPDraft({ ...pDraft, persona: v })} placeholder="e.g. Economic buyer" />
              <Select<Stage> label="Stage" options={STAGES} value={pDraft.stage} onChange={(v) => setPDraft({ ...pDraft, stage: v })} />
              <Input label="Sales Nav URL (optional)" value={pDraft.salesNavUrl ?? ""} onChange={(v) => setPDraft({ ...pDraft, salesNavUrl: v })} placeholder="Paste the lead profile link" />
            </FormGrid>
            <TextArea label="Notes" value={pDraft.notes} onChange={(v) => setPDraft({ ...pDraft, notes: v })} rows={2} />
            <ButtonRow>
              <Button label={pEditing ? "Save changes" : "Save prospect"} variant="primary" onClick={saveProspect} disabled={!pDraft.name.trim()} />
              <Button label="Cancel" variant="quiet" onClick={() => { setPOpen(false); setPEditing(null); }} />
            </ButtonRow>
          </>
        ) : null}
        {prospects.length > 0 ? (
          <>
            <Select label="Filter by stage" options={["All", ...STAGES]} value={stageFilter} onChange={setStageFilter} />
            <Table
              columns={["Prospect", "Title / company", "Persona", "Stage", "Cadence progress", "LinkedIn", ""]}
              rows={shown.map((p) => [
                <span>{p.name}{p.sample ? <><br /><Status tone="neutral">Practice example</Status></> : null}</span>,
                (p.title || "—") + " · " + (p.company || "—"),
                p.persona || "—",
                <Select<Stage> options={STAGES} value={p.stage} onChange={(v) => setStage(p.id, v)} />,
                p.done.length + " of " + CADENCE.length + " touches",
                <span>
                  <ExtLink href={salesNavLeadUrl(p)}>{(p.salesNavUrl ?? "").trim() ? "Open Sales Nav lead" : "Find in Sales Navigator"}</ExtLink>
                  <br />
                  <ExtLink href={linkedInSearchUrl(p)}>LinkedIn</ExtLink>
                </span>,
                <ButtonRow>
                  <Button label="Edit" variant="quiet" onClick={() => { setPDraft({ ...p, salesNavUrl: p.salesNavUrl ?? "" }); setPEditing(p.id); setPOpen(true); }} />
                  <Button label="Delete" variant="quiet" onClick={() => update({ ...data, prospects: prospects.filter((x) => x.id !== p.id) })} />
                </ButtonRow>,
              ])}
            />
          </>
        ) : null}
      </Section>

      <Section heading="Cadence" caption="A sample 14-day, multi-channel cadence. Pick a prospect and mark each touch done as you practice it.">
        {prospects.length > 0 ? (
          <Select label="Prospect" options={prospects.map((p) => ({ value: p.id, label: p.name }))} value={sel ? sel.id : ""} onChange={setSelected} />
        ) : null}
        <Table
          columns={["Day", "Channel", "Touch", sel ? "Done for " + sel.name : ""]}
          align={["end", "start", "start", "start"]}
          rows={CADENCE.map((c, i) => [
            String(c.day), c.channel, c.touch,
            sel ? <Button label={sel.done.includes(i) ? "Done" : "Mark done"} variant={sel.done.includes(i) ? "primary" : "quiet"} onClick={() => toggleTouch(sel.id, i)} /> : "",
          ])}
        />
      </Section>

      <Section heading="Coaching tips">
        <Segmented
          options={[{ value: "cadence", label: "Cadences" }, { value: "openers", label: "Cold-call openers" }, { value: "objections", label: "Objections" }, { value: "qual", label: "Qualification" }]}
          value={tip}
          onChange={setTip}
        />
        {tip === "cadence" ? (
          <BulletList items={[
            "Mix channels. Calls, emails, and LinkedIn touches together reach people who ignore one channel.",
            "Space touches out: heavier in the first week, lighter later, so you stay present without becoming noise.",
            "Give every touch a reason, such as a trigger event, a relevant result, or a useful insight for their role.",
            "Vary the time of day you call; early morning and late afternoon often catch people at their desks.",
            "Log every touch and set the next one, so no prospect quietly falls out of the pipeline.",
            "End with a polite break-up message; it often gets a reply and frees you to move on.",
          ]} />
        ) : null}
        {tip === "openers" ? (
          <BulletList items={[
            "Say who you are and why you are calling in the first few seconds, then ask for a moment of their time.",
            "Permission-based opener: \"Hi Jordan, this is Bret with [Company]. I know I'm calling out of the blue. Do you have 30 seconds so I can tell you why, and you can decide if it's worth continuing?\"",
            "Trigger-based opener: \"I saw you're hiring three account executives this quarter, and I work with teams scaling outbound. Is that a priority for you right now?\"",
            "Sound calm and conversational. Smile while you talk; it carries into your tone.",
            "After the opener, ask a question and listen more than you talk.",
            "Aim for a next step, usually a short meeting, not a sale on the first call.",
          ]} />
        ) : null}
        {tip === "objections" ? (
          <BulletList items={[
            { text: "\"I'm not interested.\"", items: ["Acknowledge it, then ask one curious question: \"Totally fair, you weren't expecting my call. Out of curiosity, is it the timing, or is [problem] just not an issue for you?\""] },
            { text: "\"Send me an email.\"", items: ["Agree, then earn a reason to follow up: \"Happy to. So I send the right thing, what's the biggest challenge you're seeing with [area]?\""] },
            { text: "\"We already use something.\"", items: ["Don't knock the competitor. Ask what works well and what they would change, and look for a gap."] },
            { text: "\"No budget.\"", items: ["Explore priority and timing: \"Understood. If budget opened up next quarter, would this be worth a look?\""] },
            { text: "\"Call me later.\"", items: ["Pin down a time: \"Sure. Is next Tuesday morning better, or Wednesday afternoon?\""] },
            "A simple pattern: acknowledge, ask a question, respond with value, then ask for the next step.",
          ]} />
        ) : null}
        {tip === "qual" ? (
          <>
            <Text>BANT is a quick check of whether a prospect is worth a meeting.</Text>
            <Table columns={["BANT", "What to learn", "Example question"]} rows={[
              ["Budget", "Can they pay for a solution like this?", "How do you usually budget for tools like this?"],
              ["Authority", "Who decides, and who influences the decision?", "Who else would be involved in evaluating this?"],
              ["Need", "What problem are they trying to solve?", "What's the biggest challenge with [area] today?"],
              ["Timeline", "When do they need to solve it?", "When would you want this in place?"],
            ]} />
            <Text>MEDDIC goes deeper and is common in complex B2B deals.</Text>
            <Table columns={["MEDDIC", "What to learn"]} rows={[
              ["Metrics", "The measurable result they want, such as more pipeline or lower cost."],
              ["Economic buyer", "The person who controls the budget and can say yes."],
              ["Decision criteria", "How they will compare options."],
              ["Decision process", "The steps and approvals needed to buy."],
              ["Identify pain", "The problem that makes doing nothing costly."],
              ["Champion", "Someone inside the account who wants you to win and will sell for you."],
            ]} />
            <Text>For an SDR, the goal is usually not to complete every field but to confirm enough fit and pain to book a good meeting for the account executive.</Text>
            <Text>Practice MEDDIC on a real or practice deal with the <ExtLink href="http://127.0.0.1:4317">MEDDEC deal coach</ExtLink> (runs on your Mac; see the MEDDEC deal coach section above).</Text>
          </>
        ) : null}
      </Section>
    </>
  );
}

// ---------- 4. Salesforce training ----------
const TH = "https://trailhead.salesforce.com/content/learn/";
const SF_PATH: { id: string; title: string; href: string; why: string }[] = [
  { id: "m1", title: "Salesforce CRM", href: TH + "modules/lex_implementation_basics", why: "What a CRM is, how to navigate Salesforce, and a day in the life of using it." },
  { id: "m2", title: "Salesforce User Basics", href: TH + "modules/lex_salesforce_basics", why: "Getting started as an everyday Salesforce user." },
  { id: "m3", title: "Sales Cloud Basics", href: TH + "modules/sales-cloud-platform-quick-look", why: "A short overview of Sales Cloud (now called Agentforce Sales) and the sales metrics it tracks." },
  { id: "m4", title: "Leads and Opportunities", href: TH + "modules/leads_opportunities_lightning_experience", why: "Creating and converting leads, and working opportunities: the core SDR/BDR records." },
  { id: "m5", title: "Sales Productivity", href: TH + "modules/sales_admin_maximize_productivity", why: "The activity timeline, calendar and events, and sending email through Salesforce." },
  { id: "m6", title: "Opportunities List View: Step-by-Step", href: TH + "modules/opportunities-list-view-step-by-step", why: "Using list views to organize and prioritize pipeline." },
  { id: "m7", title: "Reports & Dashboards for Lightning Experience", href: TH + "modules/lex_implementation_reports_dashboards", why: "Building reports, report charts, and dashboards to show your activity and results." },
  { id: "m8", title: "Sales Engagement Basics", href: TH + "modules/high-velocity-sales", why: "How cadences and work queues help inside sales reps work prospects." },
  { id: "m9", title: "Quick Cadences for Sales Teams", href: TH + "modules/quick-cadences-for-sales-teams", why: "Adding outreach calls, emails, and LinkedIn tasks to a work queue." },
  { id: "m10", title: "Salesforce Mobile App Basics", href: TH + "modules/lex_salesforce1_basics", why: "Finding records and collaborating from the mobile app." },
];

const SF_START: { id: string; text: string }[] = [
  { id: "s1", text: "Create a free Trailhead account" },
  { id: "s2", text: "Sign up for a free Salesforce Developer Edition org" },
  { id: "s3", text: "Open a Trailhead Playground and find your way around the Sales app" },
];

const SF_EXERCISES: { id: string; title: string; detail: string }[] = [
  { id: "e1", title: "Create leads", detail: "In the Leads tab, create a lead for each prospect in your practice CRM: name, title, company, and Lead Source (for example, Sales Navigator or Cold Call). Set a Lead Status such as New." },
  { id: "e2", title: "Log calls and emails as activities", detail: "Open a lead and use the activity panel to log a call and send or log an email. Add a follow-up task with a due date, the same way you plan next steps in the practice CRM." },
  { id: "e3", title: "Convert a lead", detail: "When a practice prospect books a meeting, convert the lead. Salesforce creates an account, a contact, and optionally an opportunity. Check that your logged activities carried over." },
  { id: "e4", title: "Build a list view of today's follow-ups", detail: "On Leads, create a new list view filtered to leads with a follow-up or open task due today, and show columns such as name, company, status, and owner. This mirrors the follow-up dates in your application tracker." },
  { id: "e5", title: "Build an activity report and dashboard", detail: "Create a report of tasks and logged calls by day or by lead, add a chart, then put it on a dashboard so you can compare your activity with your daily goals." },
];

const SF_GLOSSARY: string[][] = [
  ["Lead", "A person or company that might become a customer but has not been qualified yet. SDRs usually start here."],
  ["Contact", "A qualified person linked to an account, created when a lead is converted."],
  ["Account", "A company or organization, holding its contacts and opportunities."],
  ["Opportunity", "A potential deal with an amount, stage, and expected close date."],
  ["Task / Activity", "A logged call, email, or to-do tied to a record. Activities also include calendar events."],
  ["Campaign", "A marketing effort, such as a webinar or email blast, with the leads and contacts who responded."],
  ["List View", "A filtered, saved list of records, such as today's follow-ups."],
  ["Report", "A summary of records with filters, grouping, and charts; reports can be shown on dashboards."],
];

function SalesforceTraining(props: { data: HubData; update: (d: HubData) => void }) {
  const { data, update } = props;
  const done = data.salesforceDone ?? {};
  const toggle = (id: string) => {
    const at = { ...(data.salesforceDoneAt ?? {}) };
    if (done[id]) delete at[id]; else at[id] = todayISO();
    update({ ...data, salesforceDone: { ...done, [id]: !done[id] }, salesforceDoneAt: at });
  };
  const all = [...SF_START.map((s) => s.id), ...SF_PATH.map((m) => m.id), ...SF_EXERCISES.map((e) => e.id)];
  const completed = all.filter((id) => done[id]).length;
  const mark = (id: string) => <Button label={done[id] ? "Done" : "Mark done"} variant={done[id] ? "primary" : "quiet"} onClick={() => toggle(id)} />;

  return (
    <>
      <HelpPanel id="sf" data={data} update={update} />
      <Section heading="Getting started with Salesforce" caption="Salesforce training is free on Trailhead, and a Developer Edition org gives you a real Salesforce environment to practice in.">
        <Table columns={["Step", "How"]} rows={[
          ["1. Create a free Trailhead account", <span>Go to <ExtLink href="https://trailhead.salesforce.com/">trailhead.salesforce.com</ExtLink> and choose Sign Up for Free. You can sign up with email, Google, LinkedIn, or Apple.</span>],
          ["2. Sign up for a free Developer Edition org", <span>Use the <ExtLink href="https://developer.salesforce.com/signup">Developer Edition signup</ExtLink>. Use a real email and a username in email format that is unique across Salesforce.</span>],
          ["3. Use Trailhead Playgrounds", <span>A Trailhead Playground is a practice org you can launch from a Trailhead challenge to try things hands-on. See <ExtLink href={TH + "modules/trailhead_playground_management"}>Trailhead Playground Management</ExtLink>.</span>],
        ]} />
        <Table columns={["Setup step", "Status", ""]} rows={SF_START.map((s) => [s.text, done[s.id] ? { text: "Done", tone: "success" as const } : "Not yet", mark(s.id)])} />
      </Section>

      <Section heading="Learning path" caption="Real Trailhead modules in a suggested order for SDR/BDR work. Links open in a new tab.">
        <Table
          columns={["#", "Module", "Why it helps an SDR", "Status", ""]}
          align={["end", "start", "start", "start", "start"]}
          rows={SF_PATH.map((m, i) => [String(i + 1), <ExtLink href={m.href}>{m.title}</ExtLink>, m.why, done[m.id] ? { text: "Done", tone: "success" as const } : "Not yet", mark(m.id)])}
        />
        <Text>Optional next step: the entry-level Salesforce Certified Platform Foundations credential (formerly the Salesforce Certified Associate). See <ExtLink href="https://trailhead.salesforce.com/credentials/platformfoundations">Salesforce Certified Platform Foundations</ExtLink> and the prep trail <ExtLink href={TH + "trails/prepare-for-your-salesforce-platform-foundations-certification"}>Prepare for your Salesforce Platform Foundations Certification</ExtLink>. The exam has a fee.</Text>
      </Section>

      <Section heading="Hands-on SDR exercises" caption="Do these in your Developer Edition org or Playground, using the prospects from your SDR training CRM.">
        <Table
          columns={["Exercise", "What to do", "Status", ""]}
          rows={SF_EXERCISES.map((e) => [e.title, e.detail, done[e.id] ? { text: "Done", tone: "success" as const } : "Not yet", mark(e.id)])}
        />
      </Section>

      <Section heading="Your Salesforce progress" caption="Progress is saved in this browser, the same way as the rest of this hub.">
        <Bars bars={[
          { label: "Setup", value: SF_START.filter((s) => done[s.id]).length, display: SF_START.filter((s) => done[s.id]).length + " of " + SF_START.length },
          { label: "Learning path", value: SF_PATH.filter((m) => done[m.id]).length, display: SF_PATH.filter((m) => done[m.id]).length + " of " + SF_PATH.length },
          { label: "Exercises", value: SF_EXERCISES.filter((e) => done[e.id]).length, display: SF_EXERCISES.filter((e) => done[e.id]).length + " of " + SF_EXERCISES.length },
        ]} />
        <Text>{completed + " of " + all.length + " steps complete."}</Text>
      </Section>

      <Section heading="Salesforce glossary">
        <Table columns={["Term", "What it means"]} rows={SF_GLOSSARY} />
      </Section>
    </>
  );
}

// ---------- 3. interview prep ----------
function InterviewPrep(props: { data: HubData; update: (d: HubData) => void }) {
  const { data, update } = props;
  const [group, setGroup] = useState<string>("All");
  const [open, setOpen] = useState<string | null>(QUESTIONS[0].id);
  const shown = QUESTIONS.filter((q) => group === "All" || q.group === group);
  const answered = QUESTIONS.filter((q) => (data.answers[q.id] ?? "").trim()).length;
  const setAnswer = (id: string, v: string) => update({ ...data, answers: { ...data.answers, [id]: v } });

  return (
    <>
      <HelpPanel id="prep" data={data} update={update} />
      <Section heading="Your project management background, translated" caption="MS in Project Management, Embry-Riddle.">
        <Text>Project management and SDR, BDR, and recruiting work share the same core skills: setting targets, running a repeatable process, tracking progress, following up, and keeping stakeholders informed. Frame your experience in the language of each role.</Text>
        <Table
          columns={["Project management strength", "How it shows up in SDR / BDR work", "How it shows up in recruiting"]}
          rows={[
            ["Planning and schedules", "Building and sticking to outreach cadences and daily activity plans", "Managing requisition timelines and interview schedules"],
            ["Tracking status and metrics", "Logging activity in the CRM and working toward quota", "Tracking pipeline, time to fill, and conversion rates"],
            ["Stakeholder communication", "Clear, tailored messages to prospects and clean handoffs to account executives", "Keeping candidates and hiring managers updated"],
            ["Risk and follow-through", "Spotting stalled deals early and following up on time", "Catching candidates who are losing interest and re-engaging them"],
            ["Prioritization", "Deciding which accounts and prospects to work first", "Balancing several open roles and deadlines"],
          ]}
        />
        <Callout lead="Story angle">Pick one project where you set a goal, tracked progress, adjusted when things slipped, and delivered. Tell it in about a minute, then connect the ending to hitting a sales quota or filling roles on time.</Callout>
      </Section>

      <Section heading="Common interview questions" caption={answered + " of " + QUESTIONS.length + " answers drafted. Your answers save automatically in this browser."}>
        <Segmented options={["All", "SDR / BDR", "Recruiter"]} value={group} onChange={setGroup} />
        {shown.map((q) => (
          <Section key={q.id} heading={q.q} collapsible defaultOpen={open === q.id}>
            <Text>{q.guide}</Text>
            <TextArea label="Your answer" value={data.answers[q.id] ?? ""} onChange={(v) => { setAnswer(q.id, v); setOpen(q.id); }} placeholder="Write your answer here" rows={5} />
          </Section>
        ))}
      </Section>

      <Section heading="Mock cold call: role-play">
        <Text>Scenario: you are an SDR calling the VP of Sales at a 200-person software company that just posted several new sales openings. Your product helps sales teams find and prioritize accounts. Practice both sides out loud, then write how you would handle each moment.</Text>
        <Rows rows={[
          { lead: "1", title: "Prospect answers: \"Hello, this is Dana.\"", detail: "Open with your name, company, and a permission-based line. Keep it short." },
          { lead: "2", title: "Dana: \"I'm pretty busy. What's this about?\"", detail: "Give a one-sentence reason tied to their hiring, then ask a question about their current prospecting." },
          { lead: "3", title: "Dana: \"We already have a data provider.\"", detail: "Acknowledge, ask what works and what doesn't, and look for a gap such as prioritization or data freshness." },
          { lead: "4", title: "Dana: \"Okay, maybe. What would a meeting look like?\"", detail: "Qualify briefly with BANT-style questions, then propose two specific times for a 20-minute call." },
          { lead: "5", title: "Close", detail: "Confirm the time, who will attend, and that you will send a calendar invite. Log the outcome in the CRM." },
        ]} />
        <TextArea label="Your cold-call script and notes" value={data.answers["mock"] ?? ""} onChange={(v) => setAnswer("mock", v)} placeholder="Write your opener, questions, and responses to each objection" rows={8} />
      </Section>
    </>
  );
}


// ---------- 5. research ----------
type Src = { label: string; href: string };
type Research = {
  role: string; posting?: Src;
  about: string; product: string; icp: string; size: string;
  news: { text: string; src: Src }[];
  org: string; people: string; pmFit: string; questions: string[]; pitch: string;
  sources: Src[];
  // Optional extra sections (added for later research, e.g. Canary Technologies). Rendered only when present.
  extra?: { heading: string; text?: string; items?: string[]; qa?: { q: string; a: string }[] }[];
};
const UNKNOWN = "Not found in public sources checked on Dec 16, 2026.";
const RESEARCH: Record<string, Research> = {
  "seed-gh-swoogo-20261216": {
    role: "Sales Development Representative (SDR), Remote US. Bret confirmed this application was an SDR role; this is the only SDR opening on Swoogo's Greenhouse board.",
    posting: { label: "Swoogo SDR posting", href: "https://swoogo.events/careers/job-listing/4760289005/?gh_jid=4760289005" },
    about: "Swoogo is an event management platform for B2B event teams, founded in 2015 and based in Los Angeles.",
    product: "Tools for event registration, marketing, logistics, data analytics, and integrations across in-person, digital, and hybrid events. In April 2026 it launched a native MCP server that connects live event data to AI tools.",
    icp: "B2B event teams; CB Insights lists enterprise, media, education, technology, and manufacturing as sectors served.",
    size: "CB Insights: Series B, about $20M total raised; investors listed include CIBC Innovation Banking, Bain Capital, M2O, Search Fund Partners, and Relay Investments. HQ Los Angeles. Headcount " + UNKNOWN,
    news: [
      { text: "Apr 6, 2026: Swoogo launched a native MCP server so event teams can query registrations and attendance and build event sites with AI tools such as Claude, ChatGPT, and Gemini.", src: { label: "PR Newswire", href: "https://www.prnewswire.com/news-releases/swoogo-launches-native-mcp-server-becoming-the-first-and-only-event-platform-to-connect-live-event-data-to-ai-tools-302734709.html" } },
    ],
    org: "The SDR posting describes prospecting through cold outbound, ABM, gifting, and content, converting inbound leads from downloads, webinars, and events, and collaborating with AEs on account mapping and multi-threading.",
    people: "CEO Chris Sykes is named in the April 2026 press release. Recruiter or hiring manager: " + UNKNOWN,
    pmFit: "Event teams live and die by timelines, and your MSPM in project management gives you a shared vocabulary with planners juggling registrations, vendors, and deadlines. Running a prospecting cadence is itself a small project: lists, milestones, and follow-ups tracked to a date. Your habit of tracking metrics maps to the posting's ask to track results and refine outreach based on data.",
    questions: [
      "How is the SDR team split between outbound/ABM prospecting and converting inbound leads from webinars and content?",
      "Which metrics define a successful SDR here, and what does ramp look like in the first 90 days?",
      "How has the MCP server launch changed the conversations SDRs have with event teams?",
      "Which event segments or account sizes are the priority for new pipeline this year?",
      "How do SDRs and AEs collaborate on account mapping and multi-threading?",
    ],
    pitch: "I'm drawn to Swoogo because it sells to the people who run complex, deadline-driven projects, and that's the world I studied in my master's in project management. I like that Swoogo is pushing event data into the AI tools planners already use. As an SDR I'd bring organized, data-tracked outreach and a genuine understanding of how event teams plan their work.",
    sources: [
      { label: "Swoogo SDR posting (Greenhouse)", href: "https://swoogo.events/careers/job-listing/4760289005/?gh_jid=4760289005" },
      { label: "CB Insights: Swoogo profile", href: "https://www.cbinsights.com/company/swoogo" },
      { label: "PR Newswire: MCP server launch", href: "https://www.prnewswire.com/news-releases/swoogo-launches-native-mcp-server-becoming-the-first-and-only-event-platform-to-connect-live-event-data-to-ai-tools-302734709.html" },
    ],
  },
  "seed-gh-siteline-20261216": {
    role: "Sales Development Representative (SDR), Inbound (named in the confirmation email). Remote.",
    posting: { label: "Siteline SDR, Inbound posting", href: "http://siteline.com/careers-listing?gh_jid=4736437006" },
    about: "Siteline is a Series A startup building billing and collections software for commercial trade contractors (subcontractors). The posting says it is headquartered in San Francisco.",
    product: "Billing, pay applications, and collections workflows for subcontractors, aimed at getting them paid faster. The posting says Siteline customers average 55 days to payment versus an industry wait of about 96 days.",
    icp: "Specialty trade contractors and subcontractors, a segment the posting says construction software has historically overlooked in favor of general contractors.",
    size: "Series A; raised $18.4M (BusinessWire, Feb 2022). HQ San Francisco. Headcount " + UNKNOWN,
    news: [
      { text: "Aug 13, 2026: Siteline released its 2026 State of Subcontractor Billing report (survey of 492 professionals): 92% of subcontractors floated payroll while waiting to be paid, and 56% missed a mechanic's lien deadline in the past two years.", src: { label: "Siteline blog", href: "https://www.siteline.com/blog/92-percent-of-subcontractors-floated-payroll-last-year-new-siteline-report-finds" } },
    ],
    org: "This opening is the inbound SDR role, so expect to qualify and route inbound interest, for example from demo requests and report downloads. Sales org size and SDR team structure: " + UNKNOWN,
    people: UNKNOWN,
    pmFit: "Subcontractor billing is project administration: pay apps, deadlines, lien dates, and retainage. Your project management training helps you understand why a missed deadline pushes payment out 30 days, which makes your inbound conversations more credible. Qualifying inbound leads quickly and following up on schedule also rewards the organization and prioritization skills from an MSPM.",
    questions: [
      "Where do most inbound leads come from today, and how quickly is an inbound SDR expected to respond?",
      "What qualifies an inbound lead to be handed to an account executive?",
      "Who is usually the buyer at a subcontractor: the owner, a CFO or controller, or a billing manager?",
      "How do you use the State of Subcontractor Billing report in conversations with prospects?",
      "What does the path from inbound SDR to the next role look like on the team?",
    ],
    pitch: "Siteline solves a problem I understand from project management: work gets done, but payment and paperwork lag behind. Your research showing subcontractors floating payroll makes the value very concrete. I'd bring a project manager's eye for deadlines and follow-through, plus organized, fast responses to inbound interest.",
    sources: [
      { label: "Siteline SDR, Inbound posting", href: "http://siteline.com/careers-listing?gh_jid=4736437006" },
      { label: "BusinessWire: Siteline raises $18.4M (2022)", href: "https://www.businesswire.com/news/home/20220224005099/en/Siteline-Raises-%2418.4M-to-Reimagine-Construction-Finance" },
      { label: "Siteline blog: 2026 billing report", href: "https://www.siteline.com/blog/92-percent-of-subcontractors-floated-payroll-last-year-new-siteline-report-finds" },
    ],
  },
  "seed-gh-ascend-20261216": {
    role: "Sales Development Representative (named in the confirmation email). San Francisco; the posting says the team is onsite in San Francisco.",
    posting: { label: "Ascend SDR posting", href: "https://job-boards.greenhouse.io/ascend21/jobs/5511703008" },
    about: "Ascend builds a financial operations platform for insurance, founded in 2021 by Andrew Wynn and Praveen Chekuri.",
    product: "Accounting automation, embedded payments, invoicing, and premium financing for insurance businesses, covering workflows from collection to close.",
    icp: "Insurers, MGAs, agencies, and brokers. The posting says over 4,000 businesses, including more than half of the 50 largest brokers in the country, use Ascend.",
    size: "On Sep 29, 2026 Ascend announced an agreement to merge with Honor Capital. Funding total and headcount " + UNKNOWN,
    news: [
      { text: "Sep 29, 2026: Ascend announced a definitive agreement to merge with Honor Capital, described as the fourth largest premium finance company in the US. Praveen Chekuri leads as CEO, with Tony M. Perez and Andrew Wynn as Co-Presidents.", src: { label: "Ascend blog", href: "https://www.useascend.com/blog/announcing-our-agreement-to-merge-with-honor-capital-creating-the-first-complete-financial-operations-platform-for-insurance" } },
    ],
    org: "SDR team size and structure: " + UNKNOWN,
    people: UNKNOWN,
    pmFit: "Ascend sells process improvement: replacing PDFs, email threads, and manual reconciliation with one workflow. A project management background trains you to map a process, find the bottlenecks, and quantify the gain, which is how you would frame Ascend's value to a finance or operations lead at an agency.",
    questions: [
      "How does the Honor Capital merger change what SDRs pitch and who they target?",
      "Which segment is the priority for new pipeline: agencies, MGAs, or carriers?",
      "What does a typical day look like for an SDR on the onsite San Francisco team?",
      "How is SDR success measured, and how do SDRs work with account executives?",
      "What ramp and training do new SDRs get on insurance finance concepts?",
    ],
    pitch: "Ascend is modernizing how money moves through insurance, and the Honor Capital merger shows real momentum. I come from project management, where the job is making messy processes run on time and with fewer handoffs, so I relate to what Ascend does for finance teams. I'd bring structured outreach, disciplined follow-up, and curiosity about the industry.",
    sources: [
      { label: "Ascend SDR posting (Greenhouse)", href: "https://job-boards.greenhouse.io/ascend21/jobs/5511703008" },
      { label: "Ascend blog: merger with Honor Capital", href: "https://www.useascend.com/blog/announcing-our-agreement-to-merge-with-honor-capital-creating-the-first-complete-financial-operations-platform-for-insurance" },
    ],
  },
  "seed-gh-remotepeople-20261216": {
    role: "Sales Development Representative (SDR) US (named in the confirmation email). Remote - US.",
    posting: { label: "Remote People SDR US posting", href: "https://job-boards.greenhouse.io/remotepeople/jobs/5071799101" },
    about: "Remote People is an Employer of Record and global hiring platform, founded in November 2018 by Antoine Boquen and Pierre Pradier and formerly known as Horizons. It rebranded as Remote People in February 2026.",
    product: "Employer of Record (contracts, payroll, benefits, compliance) plus recruitment, contractor management, US PEO, global mobility, and entity incorporation across 150+ countries.",
    icp: "Companies hiring internationally without opening a local entity. The company says it serves 3,000+ companies.",
    size: "250+ professionals across 30 countries; profitable since 2020. HQ New York, with an APAC HQ in Singapore.",
    news: [
      { text: "Feb 9, 2026: Horizons rebranded as Remote People, positioning itself as a full-lifecycle global hiring platform that recruits, employs, and supports incorporation.", src: { label: "PR Newswire", href: "https://www.prnewswire.com/news-releases/horizons-rebrands-as-remote-people-expanding-beyond-eor-to-full-service-global-hiring-302681408.html" } },
    ],
    org: "The posting describes the role as 100% outbound, generating qualified pipeline for Account Executives in the US market for HRTech.",
    people: UNKNOWN,
    pmFit: "International hiring involves coordination across countries, timelines, and compliance steps, which is project work. Your MSPM helps you talk credibly with operations and HR leaders about reducing coordination overhead. Outbound prospecting also benefits from planning target lists, sequencing touches, and tracking conversion.",
    questions: [
      "How has the rebrand from Horizons changed the US go-to-market message?",
      "Which buyer personas respond best to outbound: HR leaders, finance, or founders?",
      "What activity and meeting targets does a US SDR carry?",
      "Which tools does the SDR team use for prospecting and CRM?",
      "How do SDRs hand qualified meetings to Account Executives?",
    ],
    pitch: "Remote People makes hiring across borders simple, and I like that it has grown profitably since 2020. My project management background gives me a practical view of the coordination global teams deal with. For a fully outbound SDR role, I'd bring organized list building, consistent multichannel follow-up, and clear tracking of what's working.",
    sources: [
      { label: "Remote People SDR US posting (Greenhouse)", href: "https://job-boards.greenhouse.io/remotepeople/jobs/5071799101" },
      { label: "Remote People: About", href: "https://remotepeople.com/about/" },
      { label: "PR Newswire: Horizons rebrands as Remote People", href: "https://www.prnewswire.com/news-releases/horizons-rebrands-as-remote-people-expanding-beyond-eor-to-full-service-global-hiring-302681408.html" },
    ],
  },
  "seed-gh-uareai-20261216": {
    role: "Sales Development Representative (SMB), Los Altos, CA, in person 5 days a week. Bret confirmed this application was an SDR role; this is the only SDR opening on Uare.ai's Greenhouse board.",
    posting: { label: "Uare.ai SDR (SMB) posting", href: "https://job-boards.greenhouse.io/uareai/jobs/4391176009" },
    about: "Uare.ai builds Individual AI: a person's own AI built from their knowledge, voice, and judgment. Founded in 2023 as Eternos and later renamed; founder and CEO Rob LoCascio founded LivePerson. Public since July 2026.",
    product: "Professionals capture how they think and work, and Uare.ai turns it into their own AI that handles client intake, tutoring, answering client questions, and paid services.",
    icp: "Coaches, consultants, tutors and educators, accounting and tax firms, and enterprise training teams, often small founder-led businesses.",
    size: "$10.3M seed led by Mayfield and Boldstart Ventures (Nov 2025). Los Altos / San Francisco, CA. Headcount " + UNKNOWN,
    news: [
      { text: "July 2026: Uare.ai launched publicly, per the SDR posting and the company's llms.txt.", src: { label: "Uare.ai llms.txt", href: "https://app.uare.ai/llms.txt" } },
      { text: "Nov 12, 2025: Announced $10.3M seed funding led by Mayfield and Boldstart Ventures.", src: { label: "Uare.ai blog", href: "https://www.uare.ai/blog/we-just-raised-10-3m-to-build-the-future-of-individual-ai" } },
    ],
    org: "The SDR (SMB) posting says the role reports to the Head of Sales, is one of the first SDR hires, and is full-cycle: prospect, run discovery and demos, and close, with a target of 4 deals a month after a one-month ramp. Pipeline is kept in HubSpot. Listed pay: $80K-$95K base, $130K-$160K OTE plus equity.",
    people: "Head of Sales is the hiring manager per the posting; name " + UNKNOWN,
    pmFit: "An early SDR who helps build process where there isn't one yet is doing project setup: defining steps, tracking pipeline, and iterating. Your MSPM supports that process-building mindset, and your organization skills fit the posting's emphasis on keeping the pipeline current.",
    questions: [
      "Since the public launch in July, which customer segments have converted best?",
      "How do the SDR and Head of Sales split prospecting, demos, and closing?",
      "What does the one-month ramp include?",
      "How is the 4-deals-a-month target tracked, and what support is there to hit it?",
      "What would you want the first SDRs to help build in the sales process?",
    ],
    pitch: "Uare.ai is early, just launched publicly, and is hiring its first SDRs, which is where someone who likes building process can make a real mark. My master's in project management trained me to set up structure, track progress, and adjust based on results. I'd bring that plus a willingness to prospect, demo, and close with small business owners.",
    sources: [
      { label: "Uare.ai SDR (SMB) posting (Greenhouse)", href: "https://job-boards.greenhouse.io/uareai/jobs/4391176009" },
      { label: "Uare.ai blog: $10.3M seed", href: "https://www.uare.ai/blog/we-just-raised-10-3m-to-build-the-future-of-individual-ai" },
      { label: "Uare.ai llms.txt", href: "https://app.uare.ai/llms.txt" },
    ],
  },
  "seed-gh-upkeep-20261216": {
    role: "Sales Development Representative, Los Angeles / Hybrid. Bret confirmed this application was an SDR role; this is the only SDR opening on UpKeep's Greenhouse board.",
    posting: { label: "UpKeep SDR posting", href: "https://job-boards.greenhouse.io/upkeep/jobs/5506695008" },
    about: "UpKeep is an AI-native CMMS (computerized maintenance management system) and asset operations platform, founded by CEO Ryan Chan and based in Los Angeles.",
    product: "Maintenance management plus UpKeep Safety, UpKeep Learn, UpKeep Studio, and Supernova, its AI platform with an agent for managers.",
    icp: "Maintenance, facilities, and frontline operations teams. Customers named by UpKeep include Unilever, Chevron, Caterpillar, and McDonald's.",
    size: "100+ employees (posting); used by more than 400,000 people across 60 countries. Backed by Insight Partners, Emergence Capital, and Y Combinator; strategic growth investment from Accel-KKR in May 2026. HQ Los Angeles.",
    news: [
      { text: "May 21, 2026: UpKeep announced a strategic growth investment from Accel-KKR to expand its AI-native asset operations platform.", src: { label: "Accel-KKR", href: "https://www.accel-kkr.com/upkeep-announces-strategic-growth-investment-from-accel-kkr/" } },
    ],
    org: "The board lists SDR, Manager of Business Development, and several AE roles, suggesting a BDR/SDR team feeding AEs. Team size: " + UNKNOWN,
    people: UNKNOWN,
    pmFit: "Maintenance and asset operations are scheduling, prioritization, and uptime, all project management concerns. Your MSPM helps you speak to operations managers about planning work and reducing downtime. Being in the Los Angeles area also fits a hybrid LA role.",
    questions: [
      "How is the SDR team structured after the Accel-KKR investment, and is it growing?",
      "What does the hybrid schedule in Los Angeles look like?",
      "Which industries or company sizes are the priority for SDR outbound?",
      "How do SDRs work with the Manager of Business Development and AEs?",
      "What metrics matter most for SDRs in the first quarter?",
    ],
    pitch: "UpKeep helps the teams that keep the physical world running, and its recent investment from Accel-KKR signals growth. I'm local to Los Angeles and trained in project management, so planning, scheduling, and keeping operations on track are familiar ground. I'd bring organized outreach and a practical understanding of the operational problems UpKeep solves.",
    sources: [
      { label: "UpKeep SDR posting (Greenhouse)", href: "https://job-boards.greenhouse.io/upkeep/jobs/5506695008" },
      { label: "Accel-KKR: investment in UpKeep", href: "https://www.accel-kkr.com/upkeep-announces-strategic-growth-investment-from-accel-kkr/" },
    ],
  },
  "seed-gh-monograph-20261216": {
    role: "Sales Development Representative (Bret confirmed this was an SDR role). Monograph's board lists two possible Phoenix postings, both outbound: Sales Development Representative and Associate Sales Development Representative.",
    posting: { label: "Monograph SDR posting", href: "https://monograph.com/careers-post?gh_jid=6284291004" },
    about: "Monograph is firm management software for architecture and engineering (A&E) firms, founded in 2019 and based in San Francisco. In August 2026 it joined forces with Total Synergy.",
    product: "Project budgeting, time tracking, invoicing, and project accounting for A&E practices.",
    icp: "Architecture and engineering firms and their principals and operations leads.",
    size: "CB Insights: about $49.3M total raised; investors listed include Base10 Partners, Homebrew, and Index Ventures. HQ San Francisco. Headcount " + UNKNOWN,
    news: [
      { text: "Aug 14, 2026: Total Synergy and Monograph announced they are joining forces to build a global, AI-enabled A&E practice management company, alongside Factor A/E.", src: { label: "Total Synergy blog", href: "https://totalsynergy.com/resources/blog/total-synergy-and-monograph-join-forces-to-build-a-global-ae" } },
    ],
    org: "Both SDR postings describe outbound SDR roles based in Phoenix, AZ. Team size: " + UNKNOWN,
    people: "The confirmation email is signed \"Jovena & Jeff\". A LinkedIn post by Jovena Natal mentions growing Monograph teams, but no source confirms she is the recruiter for this role.",
    pmFit: "Monograph is project management software for architects and engineers: budgets, time, and resources. Your MSPM is directly relevant, because you understand project budgets, schedules, and resource planning from the practitioner's side, which helps you ask better questions and earn credibility with firm leaders.",
    questions: [
      "How does the combination with Total Synergy affect the SDR team's targets and territories?",
      "What does the Phoenix-based SDR role involve day to day, and is it onsite?",
      "How do you distinguish the SDR and Associate SDR roles?",
      "Which firm sizes are the main outbound focus?",
      "How does Monograph measure SDR performance and readiness for promotion?",
    ],
    pitch: "Monograph builds the project management tools architecture and engineering firms rely on, and I hold a master's in project management, so the product's purpose is close to what I studied. I understand budgets, timelines, and resource planning, which helps me talk with firm leaders about the problems Monograph solves. I'd bring that domain understanding and disciplined outbound follow-up.",
    sources: [
      { label: "Monograph SDR posting", href: "https://monograph.com/careers-post?gh_jid=6284291004" },
      { label: "Monograph Associate SDR posting", href: "https://monograph.com/careers-post?gh_jid=6284318004" },
      { label: "CB Insights: Monograph profile", href: "https://www.cbinsights.com/company/monograph" },
      { label: "Total Synergy blog: joining forces with Monograph", href: "https://totalsynergy.com/resources/blog/total-synergy-and-monograph-join-forces-to-build-a-global-ae" },
    ],
  },
  "seed-gh-amarok-20261216": {
    role: "Sales Development Representative (Bret confirmed this was an SDR role). AMAROK's board lists two possible postings: Outside Sales Development Representative in Orange County & San Diego and in Phoenix.",
    posting: { label: "AMAROK Outside SDR (Orange County & San Diego)", href: "https://job-boards.greenhouse.io/amarok/jobs/6280127004" },
    about: "AMAROK is a perimeter security company that installs, operates, monitors, and maintains solar-powered electric fences for commercial and industrial properties. Majority owned by funds managed by Northleaf and AVALT since 2021.",
    product: "The Electric Guard Dog Fence and perimeter security solutions, increasingly layered with AI video monitoring.",
    icp: "Commercial and industrial property owners and operators. The SDR posting says AMAROK serves more than 8,000 commercial and industrial locations in 48 states and Canada.",
    size: "HQ Columbia, South Carolina. Employee count " + UNKNOWN,
    news: [
      { text: "Apr 23, 2026: AMAROK completed a strategic investment in Evolon Technology, acquiring a 45% stake; Evolon provides AI-powered video monitoring and virtual guarding.", src: { label: "PR Newswire", href: "https://www.prnewswire.com/news-releases/amarok-invests-in-evolon-uniting-industry-leaders-to-redefine-commercial-security-302751018.html" } },
    ],
    org: "The Outside SDR postings describe high-volume outbound prospecting including site visits, 25-35 daily touchpoints minimum, handing qualified leads to Account Executives, and Salesforce (preferred). Listed pay: $75K-$85K base, uncapped commission, $125K+ OTE. The company cites 80% of sellers achieving quota over five years.",
    people: UNKNOWN,
    pmFit: "Selling perimeter security to commercial sites involves site assessments, installation scheduling, and ongoing service agreements. A project management background helps you understand how facility and operations managers plan and budget for site projects. The role's daily activity targets also suit someone used to planning and tracking work.",
    questions: [
      "How do Outside SDRs split time between calls, email, and site visits in this territory?",
      "What does the SPARK selling method involve?",
      "How are territories assigned, and how do SDRs coordinate with Account Executives?",
      "How does the Evolon investment change the offering SDRs describe to prospects?",
      "What does a typical promotion path from SDR look like?",
    ],
    pitch: "AMAROK protects commercial properties before crime happens, and its track record of sellers hitting quota stands out. I'm based in the South Bay, close to the Orange County and San Diego territory. My project management background helps me understand how facility managers plan site improvements, and I'd bring disciplined, high-volume outreach and careful CRM tracking.",
    sources: [
      { label: "AMAROK Outside SDR posting, OC & San Diego (Greenhouse)", href: "https://job-boards.greenhouse.io/amarok/jobs/6280127004" },
      { label: "AMAROK Outside SDR posting, Phoenix (Greenhouse)", href: "https://job-boards.greenhouse.io/amarok/jobs/6266584004" },
      { label: "Northleaf: acquisition of AMAROK (2021)", href: "https://www.northleafcapital.com/news/northleaf-and-avalt-announce-acquisition-amarok" },
      { label: "PR Newswire: AMAROK invests in Evolon", href: "https://www.prnewswire.com/news-releases/amarok-invests-in-evolon-uniting-industry-leaders-to-redefine-commercial-security-302751018.html" },
    ],
  },
  "seed-gh-orkes-20261216": {
    role: "Sales Development Representative (named in the confirmation email). Remote - US.",
    posting: { label: "Orkes SDR posting", href: "https://job-boards.greenhouse.io/orkes/jobs/4422314008" },
    about: "Orkes is the company behind a platform built on the open-source orchestration engine Conductor, used to build durable, distributed, event-driven applications and, increasingly, AI and agentic systems.",
    product: "Workflow and agent orchestration: Conductor and Orkes platform for scaling workflows and running AI agents reliably in production.",
    icp: "Developers and engineering teams building distributed applications and AI agents. Buyer titles: " + UNKNOWN,
    size: "$60M Series B in April 2026, led by AVP with Prosperity7 Ventures, Nexus Venture Partners, Battery Ventures, and Vertex Ventures US. HQ Santa Clara, CA (per job locations). Headcount " + UNKNOWN,
    news: [
      { text: "Apr 23, 2026: Orkes raised a $60M Series B led by AVP.", src: { label: "Fenwick", href: "https://www.fenwick.com/insights/experience/fenwick-represents-orkes-in-60m-series-b-funding" } },
      { text: "Apr 3, 2026: Orkes open-sourced Agentspan, a durable runtime for AI agents, now part of Orkes Conductor.", src: { label: "Orkes blog", href: "https://orkes.io/blog/open-sourcing-agentspan-durable-ai-agents" } },
    ],
    org: "The SDR posting says the mission is to book first meetings and demos, working inbound and outbound leads by phone, email, LinkedIn, and chat, collaborating with marketing and ABM campaigns, and maintaining CRM records.",
    people: UNKNOWN,
    pmFit: "Workflow orchestration is about sequencing tasks, handling failures, and tracking progress, which mirrors project management. Your MSPM and technical background give you a way into conversations with engineering leaders about reliability and delivery. Managing outreach across inbound and outbound channels also benefits from structured planning.",
    questions: [
      "How has the Series B changed the SDR team's goals and hiring plans?",
      "What share of SDR pipeline comes from inbound versus outbound and ABM?",
      "Which personas do SDRs target most: developers, platform leaders, or engineering executives?",
      "How technical are SDR conversations expected to be?",
      "How do SDRs and AEs coordinate on target accounts?",
    ],
    pitch: "Orkes helps engineering teams run workflows and AI agents reliably, and its $60M Series B shows strong momentum. With a master's in project management, I think in terms of workflows, dependencies, and reliable delivery, which is the problem Orkes solves. I'd bring organized, personalized outreach across inbound and outbound and careful CRM discipline.",
    sources: [
      { label: "Orkes SDR posting (Greenhouse)", href: "https://job-boards.greenhouse.io/orkes/jobs/4422314008" },
      { label: "Fenwick: Orkes $60M Series B", href: "https://www.fenwick.com/insights/experience/fenwick-represents-orkes-in-60m-series-b-funding" },
      { label: "Orkes blog: Agentspan", href: "https://orkes.io/blog/open-sourcing-agentspan-durable-ai-agents" },
    ],
  },
  // Research added Dec 17, 2026 for every Saved row (batch research, shorter than Canary).
  "seed-li-vertafore-20261217": {"role":"Sales Development Representative (2/22/2027 start), Denver, CO. Open on LinkedIn on Dec 17, 2026 (posted 14 hours earlier). Pay range $70,000 OTE; start February 22nd. SDRs handle warm inbound accounts and cold outreach to agencies, qualify pipeline, discover agency challenges and buying-process players, and route leads to sales reps. Targets are monthly and/or quarterly: pipeline, conversion rates and stage-zero opportunities. Requirements: bachelor's preferred, track record of goals or quotas, previous sales a plus, comfort with Salesforce and CRM tools. Travel up to 10%. LinkedIn seniority: entry level.","posting":{"label":"Vertafore SDR posting on LinkedIn","href":"https://www.linkedin.com/jobs/view/sales-development-representative-2-22-2027-start-at-vertafore-4502333268"},"about":"Vertafore sells insurance distribution software to agencies, MGAs and carriers. It is headquartered in Denver, with offices across the U.S., Canada and India, and says over 95% of the top agencies and insurers and 50% of industry compliance transactions run through it. It has been part of Roper Technologies since the acquisition completed in September 2020.","product":"Agency management systems (AMS360, QQCatalyst, Sagitta), BenefitPoint, WorkSmart workflow, InsurLink client portal, AgencyZoom sales CRM, rating tools, Sircon licensing and compliance, and Velocity AI agents for MGAs.","icp":"Independent insurance agencies and brokerages, MGAs and carriers. Buyers are typically agency owners, principals and operations leaders (suggested). Competitors include Applied Systems (Applied Epic, EZLynx) and HawkSoft.","size":"Employee count not found. Ownership: subsidiary of Roper Technologies (NYSE: ROP).","news":[{"text":"Dec 3, 2026: Vertafore launched the Velocity Configuration Agent in Surefyre, an AI agent that helps MGAs make program configuration changes in plain language.","src":{"label":"Vertafore press release","href":"https://www.vertafore.com/resources/press-releases/vertafore-advances-its-digital-underwriter-vision-latest-velocity-ai-agent"}},{"text":"Aug 13, 2020: Vertafore announced it would be acquired by Roper Technologies from Bain Capital and Vista Equity Partners.","src":{"label":"Vertafore press release","href":"https://www.vertafore.com/resources/press-releases/vertafore-be-acquired-roper-technologies"}}],"org":"SDRs sit between Marketing and Sales, follow the Vertafore Lead & Opportunity Management process, and are prepared for promotion to a sales team. Commission plans are tailored by role and include quota and MBOs.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"The posting values a track record of goals or quotas and sales experience, and as CEO and founder of ABQ Maintenance (1999–2020) you did outbound B2B account acquisition with Fortune 500 national accounts. Your MSPM supports the planning and closed-loop reporting the role describes. You sell AI-era products credibly because you have built agentic AI systems at Coficube. The main gap is location: the job is in Denver, far from Redondo Beach.","questions":["Is the role strictly in Denver, or would remote or another office be considered?","What are the monthly or quarterly SDR targets, and what share of SDRs hit them?","Is the $70,000 OTE split into base and variable, and what is the split?","Is relocation assistance offered, and is the Feb 22, 2027 start flexible?","How long do SDRs typically take to move into a sales team?"],"pitch":"I'm interested in Vertafore because it is the backbone for insurance agencies and is adding AI agents to that work. I spent two decades running a B2B services company, where I won national accounts, including Fortune 500 clients, through outbound selling. I hold a master's in project management, so I plan daily and weekly activity and track conversions, and I've built agentic AI systems myself.","sources":[{"label":"Vertafore SDR posting (LinkedIn)","href":"https://www.linkedin.com/jobs/view/sales-development-representative-2-22-2027-start-at-vertafore-4502333268"},{"label":"QuoteSweep: Vertafore profile, products, owner and alternatives","href":"https://www.quotesweep.com/insurtech/vertafore"},{"label":"Vertafore: Velocity Configuration Agent (Dec 3, 2026)","href":"https://www.vertafore.com/resources/press-releases/vertafore-advances-its-digital-underwriter-vision-latest-velocity-ai-agent"},{"label":"Vertafore to be acquired by Roper Technologies (2020)","href":"https://www.vertafore.com/resources/press-releases/vertafore-be-acquired-roper-technologies"},{"label":"Glassdoor: Working at Vertafore","href":"https://www.glassdoor.com/Overview/Working-at-Vertafore-EI_IE35307.11,20.htm"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Denver, CO. The posting says \"Located and working from Denver, CO.\" Vertafore describes a Flexible First environment, but this posting ties the role to Denver. (LinkedIn posting)","Pay range: $70,000 on-target earnings. Base/variable split not stated.","Start date February 22, 2027.","For you: this would mean relocating from Redondo Beach unless they confirm otherwise."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.3/5 from 1,175 reviews; 50% positive business outlook. (Glassdoor)","RepVue: not checked.","Layoffs: none found in public sources checked on Dec 17, 2026. Growth: AI agent launches for MGAs in 2026."]},{"heading":"Talking points for your application","items":["Quota track record: two decades of outbound B2B account acquisition as founder and CEO of ABQ Maintenance.","Enterprise comfort: sold to national accounts including Fortune 500 clients, useful when calling larger agencies and brokerages.","AI fluency: you build agentic AI systems, and Vertafore is selling AI agents to insurers."]},{"heading":"Sample 30-second cold-call opener to an independent agency principal","text":"\"Hi [Name], this is Bret with Vertafore. I'll be brief. We work with insurance agencies on their management systems, rating and workflow tools, and our AI agents. Many agency owners tell us their staff lose hours to re-keying data and chasing renewals. How are you handling that in your agency today? If it's a pain, could we find 15 minutes next week to look at it?\""},{"heading":"MEDDIC sketch for a typical Vertafore prospect (suggested, not sourced)","items":["Metrics: staff hours per policy or renewal, retention rate, policies per employee, quote turnaround time.","Economic buyer: agency owner or principal; for MGAs, the COO or head of underwriting operations.","Decision criteria: carrier integrations, ease of migration, support, compliance features, price.","Decision process: principal evaluates demos, often with an operations manager; contract signed by ownership.","Identify pain: legacy AMS, manual workflows, slow quoting, compliance tracking.","Champion: operations manager or lead CSR who uses the system daily."]},{"heading":"Red flags and open questions","items":["Location: Denver-based, which likely means relocating.","Start date is Feb 22, 2027, later than most roles.","Glassdoor rating is moderate at 3.3.","Open questions: base/variable split, quota, relocation help, remote flexibility."]}]},
  "seed-li-landing-20261217": {"role":"Business Development Representative (SDR), Autopilot Sales, Birmingham, AL. Open: LinkedIn listing live on Dec 17, 2026, and Landing's own careers page lists the Birmingham BDR (SDR) opening. BDRs make the first call to apartment owners and operators, pitch Autopilot, qualify, and hand off to AEs. Weekly: at least 80 touches and at least 10 pitches. Tools: HubSpot, CoStar, ZoomInfo. Entry level. A separate San Francisco BDR opening lists $80,000 base and about $125,800 OTE and asks for at least a year of full-time outbound sales.","posting":{"label":"Landing BDR (SDR) posting on LinkedIn","href":"https://www.linkedin.com/jobs/view/business-development-representative-sdr-at-landing-4503294008"},"about":"Landing is a nationwide hospitality platform offering fully furnished, flexible-lease apartments for a week or a year, headquartered in Birmingham. Its site lists 9,000+ available apartments, 250+ cities and 300+ team members.","product":"Furnished apartment stays for residents and corporate housing, plus Autopilot, the owner partnership program that turns owners' units into furnished homes and fills them with Landing's demand.","icp":"Apartment owners, ownership groups and property operators (multifamily). Competitors in corporate and furnished housing listed by Landing include Blueground, Kasa, Placemakr, Sentral, Anyplace, Level and National Corporate Housing.","size":"300+ team members (Landing site). $180M in debt financing announced May 20, 2025. Privately held.","news":[{"text":"Apr 28, 2026: Landing announced key hires including a new CFO, an EVP of Strategic Accounts and a corporate housing business development leader to support expansion.","src":{"label":"GlobeNewswire","href":"https://www.globenewswire.com/news-release/2026/04/28/3282730/0/en/landing-announces-strategic-new-hires-to-accelerate-next-phase-of-growth.html"}},{"text":"May 20, 2025: Landing announced $180M in debt financing to scale its flexible-stay apartment network, sales force and marketing.","src":{"label":"GlobeNewswire","href":"https://www.globenewswire.com/news-release/2025/05/20/3084929/0/en/landing-secures-180m-in-new-financing-to-scale-flexible-stay-apartment-network.html"}}],"org":"Autopilot Sales team. BDRs open doors and AEs close. Commission is uncapped, plus bonuses for every new partner signed.","people":"Landing's leadership page lists Bill Smith (Founder & CEO) and Marcus Higgins (President & Co-Founder). BDR manager or recruiter: Not found in public sources checked on Dec 17, 2026.","pmFit":"The posting says you don't need sales experience but values having hit a number or built something. As founder and CEO of ABQ Maintenance you built a business and did outbound B2B account acquisition with national accounts. It also favors people who use AI tools and build workflows, and you have built agentic AI systems at Coficube. The gap is location: daily at the Birmingham HQ.","questions":["Would Landing consider a remote BDR, or is the San Francisco office an option for someone in LA?","What is the monthly target for qualified opportunities or signed partners?","How is commission calculated per unit or partner, and when is it paid?","What share of BDRs reach the $105,800 OTE?","Is relocation assistance offered?"],"pitch":"I like that Landing's BDRs talk directly with owners about occupancy and revenue, which is the kind of business conversation I've had for years. I founded and ran a B2B services company for about 20 years, winning national accounts through outbound selling. I use AI tools and have built agentic AI systems, and I run my outreach with a project plan and weekly numbers.","sources":[{"label":"Landing BDR (SDR) posting (LinkedIn)","href":"https://www.linkedin.com/jobs/view/business-development-representative-sdr-at-landing-4503294008"},{"label":"Landing careers page (current openings)","href":"https://landing.applytojob.com/apply"},{"label":"Landing: Birmingham BDR (SDR) on careers site","href":"https://landing.applytojob.com/apply/id1pwl0Nqo/Business-Development-Representative-SDR"},{"label":"Landing: San Francisco BDR (SDR) on careers site","href":"https://landing.applytojob.com/apply/1Jp7m2aPa4/Business-Development-Representative-SDR"},{"label":"Landing: About","href":"https://www.hellolanding.com/p/about/"},{"label":"Landing blog: corporate housing companies compared","href":"https://www.hellolanding.com/blog/corporate-housing-companies/"},{"label":"GlobeNewswire: Landing strategic hires (Apr 2026)","href":"https://www.globenewswire.com/news-release/2026/04/28/3282730/0/en/landing-announces-strategic-new-hires-to-accelerate-next-phase-of-growth.html"},{"label":"GlobeNewswire: Landing $180M financing (May 2025)","href":"https://www.globenewswire.com/news-release/2025/05/20/3084929/0/en/landing-secures-180m-in-new-financing-to-scale-flexible-stay-apartment-network.html"},{"label":"Glassdoor: Landing reviews","href":"https://www.glassdoor.ie/Reviews/Landing-Reviews-E3167940.htm"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Birmingham, AL, working daily from HQ. (LinkedIn posting)","$60,000 base plus uncapped commission of about $45,800 at target, about $105,800 OTE, plus bonuses per new partner signed.","Landing also lists a San Francisco BDR (SDR) opening at $80,000 base and about $125,800 OTE, daily in the SF office. (Landing careers)","For you: relocating to Birmingham, or asking about SF, which is still far from Redondo Beach but in California."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.9/5 from 290 reviews; 76% would recommend. (Glassdoor)","Growth: 2026 leadership hires to scale; $180M debt financing in 2025. Layoffs: none found in public sources checked on Dec 17, 2026."]},{"heading":"Talking points for your application","items":["Built something: founded and ran ABQ Maintenance for about 20 years, which matches \"built something because you wanted it.\"","Owner conversations: outbound selling to business owners and national accounts.","AI workflows: built agentic AI systems, matching the posting's wish for people who build AI workflows."]},{"heading":"Sample 30-second cold-call opener to a multifamily owner or operator","text":"\"Hi [Name], this is Bret with Landing. I'll be quick. We partner with apartment owners through our Autopilot program: we furnish your vacant units, fill them with guests from our nationwide network, and handle turnover. Owners we work with tell us vacancy was costing them every month. How are you handling vacant units in your portfolio right now?\""},{"heading":"MEDDIC sketch for a typical Landing prospect (suggested, not sourced)","items":["Metrics: occupancy, revenue per vacant unit, days vacant, turnover cost.","Economic buyer: owner, asset manager or regional property operator.","Decision criteria: revenue share or terms, operational lift, unit condition after stays, brand fit.","Decision process: regional manager pilots a few units or properties, ownership approves expansion.","Identify pain: rising vacancy, slow lease-up of new construction, resident turnover.","Champion: property or regional manager measured on occupancy."]},{"heading":"Red flags and open questions","items":["Daily onsite in Birmingham, AL, far from Redondo Beach.","High activity minimums and phone-heavy days.","Open questions: remote or SF options, quota, commission mechanics, relocation help."]}]},
  "seed-li-atlassian-20261217": {"role":"Sales Development Representative, Mid Market. Open on LinkedIn on Dec 17, 2026 (posted Dec 16, 2026 per listing data). Remote position; not eligible for visa sponsorship. SDRs partner with Sales and Success Account Teams on meeting setting, outbound prospecting, conversion, quota and activity metrics; write emails and do video prospecting; use SFDC, Gong, Outreach and LinkedIn Navigator; report to a Sales Development Manager. Previous SDR experience is not required.","posting":{"label":"Atlassian SDR, Mid Market posting on LinkedIn","href":"https://www.linkedin.com/jobs/view/sales-development-representative-mid-market-at-atlassian-4503233266"},"about":"Atlassian makes team collaboration and work-management software and is a public company (NASDAQ: TEAM). It says more than 350,000 customers, including 85% of the Fortune 500, use its products. Employees can choose to work in an office, from home, or a mix.","product":"Jira, Confluence, Service Collection, Teamwork Collection, and Rovo AI agents, positioned as a System of Work for humans and agents.","icp":"Mid-market companies and teams across software, IT, service and business functions. Buyers are typically engineering, IT or operations leaders (suggested). Competitors: not verified in sources checked.","size":"Headcount not found in sources checked. Public company; Q1 FY27 subscription ARR grew 22.5% year over year.","news":[{"text":"Nov 5, 2026: Atlassian reported Q1 FY27 results with subscription ARR up 22.5%, cloud revenue up 30.5% and RPO up 44.4% year over year.","src":{"label":"Atlassian Q1 FY27 shareholder letter","href":"https://www.atlassian.com/blog/company-news/shareholder-letter-q1fy27"}},{"text":"Mar 11, 2026: Atlassian cut about 10% of its team (about 1,600 employees) to self-fund investment in AI and enterprise sales.","src":{"label":"Inside Atlassian","href":"https://www.atlassian.com/blog/company-news/atlassian-team-update-march-2026"}}],"org":"SDRs report to a Sales Development Manager and partner with Sales and Success Account Teams. The March 2026 restructuring said it would invest more in enterprise sales.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"The posting welcomes people \"looking to transition their skills into the software sales industry,\" which fits your career change. Your outbound B2B account acquisition with Fortune 500 national accounts as CEO of ABQ Maintenance shows you can reach mid-market decision makers. You have built agentic AI systems at Coficube, which helps you talk about Rovo agents. Remote US is the easiest setup from Redondo Beach.","questions":["What is the SDR quota for meetings or pipeline, and what share of mid-market SDRs hit it?","Which pay zone applies to Redondo Beach, and what is the on-target commission on top of base?","Were SDR roles affected by the March 2026 layoff, and have there been changes since?","What does the path from SDR to AE look like and how long does it take?","Is the role fully remote, or are there occasional office visits?"],"pitch":"I'm drawn to Atlassian because its tools are used by most of the Fortune 500 and it is now building a system of work for humans and AI agents. I founded and ran a B2B services company for about 20 years, doing outbound selling to national accounts, including Fortune 500 clients. I hold a master's in project management, so planning work and tracking progress is familiar, and I've built agentic AI systems myself.","sources":[{"label":"Atlassian SDR, Mid Market posting (LinkedIn)","href":"https://www.linkedin.com/jobs/view/sales-development-representative-mid-market-at-atlassian-4503233266"},{"label":"Atlassian Q1 FY27 shareholder letter (Nov 5, 2026)","href":"https://www.atlassian.com/blog/company-news/shareholder-letter-q1fy27"},{"label":"Atlassian team update (Mar 11, 2026)","href":"https://www.atlassian.com/blog/company-news/atlassian-team-update-march-2026"},{"label":"Glassdoor: Working at Atlassian","href":"https://www.glassdoor.com/Overview/Working-at-Atlassian-EI_IE115699.11,20.htm"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Remote US. (LinkedIn posting) LinkedIn shows the location as Austin, TX.","Base pay by zone: Zone A $63,900–$83,425; Zone B $57,600–$75,200; Zone C $53,100–$69,325. The role may also be eligible for bonuses, commissions and equity.","For you: remote is ideal from Redondo Beach; confirm which zone applies."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.2/5 from 3,831 reviews; culture 2.9/5 as of December 2026. (Glassdoor)","Layoff: about 1,600 employees (about 10%) in March 2026. (Inside Atlassian)","Growth: Q1 FY27 subscription ARR up 22.5% and cloud revenue up 30.5% year over year. (Atlassian)"]},{"heading":"Talking points for your application","items":["Career transition welcome: the posting invites people moving into software sales; frame your move from running ABQ Maintenance.","Results and accountability: outbound account acquisition with national accounts, including Fortune 500 clients.","AI fluency: built agentic AI systems, relevant to Atlassian's Rovo agents.","Project management: MSPM supports routines, goals and pipeline hygiene in SFDC."]},{"heading":"Sample 30-second cold-call opener to a mid-market IT or operations leader","text":"\"Hi [Name], this is Bret with Atlassian. I'll be brief. We help mid-market teams run projects, service requests and workflows in Jira and Confluence, now with Rovo AI agents working alongside them. Many leaders I talk to say work is spread across too many tools and handoffs get lost. How are your teams tracking work across departments today?\""},{"heading":"MEDDIC sketch for a typical Atlassian mid-market prospect (suggested, not sourced)","items":["Metrics: cycle time, tickets resolved, tool sprawl and license costs, adoption.","Economic buyer: VP of Engineering, CIO or head of operations.","Decision criteria: integrations, security and admin controls, AI features, migration effort, price per user.","Decision process: team trial, IT/security review, procurement approval.","Identify pain: scattered tools, poor visibility across teams, manual service workflows.","Champion: team lead or admin who manages the current tools."]},{"heading":"Red flags and open questions","items":["March 2026 layoff of about 1,600; ask about team stability.","Glassdoor 3.2 overall and 2.9 culture.","Pay zone for your location not confirmed; OTE not stated.","Open questions: quota, attainment, promotion path."]}]},
  "seed-li-toro-20261217": {"role":"Corporate Recruiter, The Toro Company, Bloomington, MN, hybrid. Open on LinkedIn on Dec 17, 2026 (listing dated Dec 17, 2026). Recruiters source through the career site, referrals, job fairs and other sources, screen candidates, partner with HR and hiring managers, and help make offers. Requirements: bachelor's with 0–2 years recruiting (Recruiter I) or 2–4 years (Recruiter II); ATS proficiency; knowledge of employment laws. Limited travel to TTC sites may be required. Pay range $60,000–$85,000.","posting":{"label":"Toro Corporate Recruiter posting on LinkedIn","href":"https://www.linkedin.com/jobs/view/corporate-recruiter-the-toro-company-at-the-toro-company-4479225124"},"about":"The Toro Company is a Minnesota-based manufacturer in business since 1914, making equipment for residential lawns and gardens and professional venues. It is a public company (NYSE: TTC).","product":"Lawn, landscape, turf, irrigation and construction equipment for residential and professional customers.","icp":"Not applicable in the sales sense: this is an internal recruiting role serving hiring managers across the company. Toro competitors: not verified in sources checked.","size":"Fiscal 2026 net sales $4.85 billion. Employee count not found.","news":[{"text":"Dec 16, 2026: Toro reported record fiscal 2026 net sales of $4.85 billion, up 7.5%, and expects 3% to 5% organic sales growth in fiscal 2027.","src":{"label":"TradingView (summary of SEC 8-K)","href":"https://www.tradingview.com/news/tradingview:167b76e1a2152:0-toro-reports-record-fiscal-2026-results-raises-adjusted-eps-12-to-4-70/"}},{"text":"Nov 14, 2024: Toro filed a California WARN notice covering 122 workers for a site closure on Jan 6, 2025; no WARN notices filed in 2026 per NewsIntel.","src":{"label":"NewsIntel: Toro layoffs","href":"https://newsintel.org/company/toro-co"}}],"org":"Talent acquisition team based at the Bloomington HQ, working with HR business leaders and hiring managers. The team is implementing a hybrid schedule.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"You ran full-cycle recruiting and training as CEO and founder of ABQ Maintenance, which maps directly to sourcing, screening and partnering with hiring managers. Your MSPM supports prioritizing requisition loads and process improvement, both listed duties. The gap is location: hybrid in Bloomington, MN.","questions":["How many days a week is the team in the office, and would remote be considered?","Is this hired at Recruiter I or Recruiter II level, and where in the pay range?","What types of roles does this recruiter fill, and how many requisitions at a time?","Which ATS does the team use?","Is relocation assistance offered?"],"pitch":"I'm interested in Toro because it is a long-standing company with record results and a recruiter role that uses skills I built as a business owner. As founder and CEO of ABQ Maintenance, I ran full-cycle recruiting and training for my teams. My master's in project management helps me manage multiple requisitions, deadlines and hiring-manager relationships.","sources":[{"label":"Toro Corporate Recruiter posting (LinkedIn)","href":"https://www.linkedin.com/jobs/view/corporate-recruiter-the-toro-company-at-the-toro-company-4479225124"},{"label":"TradingView: Toro record fiscal 2026 results","href":"https://www.tradingview.com/news/tradingview:167b76e1a2152:0-toro-reports-record-fiscal-2026-results-raises-adjusted-eps-12-to-4-70/"},{"label":"NewsIntel: Toro layoffs and executive changes","href":"https://newsintel.org/company/toro-co"},{"label":"Glassdoor: Working at The Toro Company","href":"https://www.glassdoor.ca/Overview/Working-at-The-Toro-Company-EI_IE670.11,27.htm"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Bloomington, MN HQ; the team is implementing a hybrid schedule. (LinkedIn posting)","Pay range $60,000–$85,000; may be eligible for an incentive program.","For you: would likely require relocating to Minnesota."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.6/5 from 383 reviews; work-life balance 4.2/5. (Glassdoor)","Growth: record fiscal 2026 sales. Layoffs: a 2024 California WARN notice for 122 workers; none in 2026 per NewsIntel."]},{"heading":"Talking points for your application","items":["Full-cycle recruiting and training at ABQ Maintenance.","Relationship building with leaders, from working with national-account clients.","Project management: MSPM supports managing requisition loads and process improvements."]},{"heading":"Sample 30-second cold-call opener to a passive candidate","text":"\"Hi [Name], this is Bret, a corporate recruiter with The Toro Company. I'll keep it short. I'm reaching out because your background caught my eye for a role on our team in Bloomington. Would you be open to a quick conversation about what you're looking for next in your career?\""},{"heading":"MEDDIC sketch for a typical Toro prospect (suggested, not sourced)","items":["Not a sales role. For recruiting, the equivalent stakeholders are:","Metrics: time to fill, quality of hire, offer acceptance rate.","Economic buyer: hiring manager and HR business partner.","Decision criteria: skills match, culture fit, compensation expectations.","Decision process: phone screen, behavioral interviews, offer approval.","Identify pain: hard-to-fill roles or thin candidate pipelines.","Champion: hiring manager who needs the role filled."]},{"heading":"Red flags and open questions","items":["Hybrid in Minnesota, far from Redondo Beach.","Recruiter role, not SDR; tracked as SDR per Bret.","Open questions: office days, level (I or II), relocation help."]}]},
  "seed-ats-servicetitan-inbound-20261217": {"role":"Inbound Sales Development Representative, Glendale, CA. Open: listed on ServiceTitan's Ashby board on Dec 17, 2026 (published Dec 14, 2026). The description calls the role Marketing Development Representative (MDR): qualify inbound leads, do discovery, and book demos with AEs; also source leads. Daily KPIs and a monthly quota for qualified meetings and pipeline. Includes a structured 2-month enablement program (Salesforce, Salesloft, Gong, ChiliPiper). Ashby workplace type: OnSite; the text says those within ~40 miles of a hub go in 1–2 days a week. Applications are considered for MDR roles across ServiceTitan, Aspire, FieldRoutes and Convex.","posting":{"label":"ServiceTitan Inbound SDR posting on Ashby","href":"https://jobs.ashbyhq.com/ServiceTitan/2e1ce7a3-44cd-485a-93e9-e4c104867142"},"about":"ServiceTitan (NASDAQ: TTAN) is a software platform for home and commercial contractors in the trades, based in Los Angeles. Its subsidiaries named in the posting are Aspire, FieldRoutes and Convex.","product":"All-in-one software for contractors covering operations and customer workflows, plus AI capabilities such as Max.","icp":"Home and commercial trade contractors (e.g., HVAC, plumbing). Buyers are typically owners or general managers of contracting businesses (suggested). Competitors include Housecall Pro and Jobber (per fieldservicesoftware.io comparisons).","size":"Headcount not found. Fiscal Q3 2027 total revenue $296.0 million, up 19% year over year.","news":[{"text":"Dec 3, 2026: ServiceTitan reported fiscal Q3 2027 revenue of $296.0 million, up 19%, net dollar retention above 110%, and about 500 enrolled Max locations.","src":{"label":"ServiceTitan earnings release","href":"https://servicetitan.gcs-web.com/news-releases/news-release-details/servicetitan-announces-fiscal-third-quarter-financial-results-0"}}],"org":"Sales Development team. MDRs convert marketing-generated opportunities into qualified meetings for AEs; advancement paths named include Account Executive, Sales Manager or Customer Success.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Glendale is in the LA area, close to Redondo Beach. Your background running ABQ Maintenance, a services business, gives you a feel for how trade and service business owners think. Your outbound B2B account acquisition and full-cycle training experience fit a role built around coaching and enablement. The role is framed as a first step in a sales career, so be ready to explain why you want an entry-level seat.","questions":["How many office days a week would someone in Redondo Beach be expected onsite in Glendale?","Is the hourly rate plus commission, and what is the typical OTE?","What is the monthly quota for qualified meetings, and what share of MDRs hit it?","Which company and vertical would I likely support: ServiceTitan, Aspire, FieldRoutes or Convex?","How long does promotion to AE typically take?"],"pitch":"I'm interested in ServiceTitan because it helps contractors in the trades run and grow their businesses, and I ran a services business myself for about 20 years. As founder and CEO of ABQ Maintenance I did outbound selling to national accounts, including Fortune 500 clients, and trained my own teams. I hold a master's in project management, so I work to daily and monthly numbers.","sources":[{"label":"ServiceTitan Inbound SDR posting (Ashby)","href":"https://jobs.ashbyhq.com/ServiceTitan/2e1ce7a3-44cd-485a-93e9-e4c104867142"},{"label":"ServiceTitan fiscal Q3 2027 results (Dec 3, 2026)","href":"https://servicetitan.gcs-web.com/news-releases/news-release-details/servicetitan-announces-fiscal-third-quarter-financial-results-0"},{"label":"RepVue: ServiceTitan","href":"https://www.repvue.com/companies/ServiceTitan"},{"label":"Glassdoor: ServiceTitan reviews","href":"https://www.glassdoor.co.uk/Reviews/ServiceTitan-Reviews-E969695.htm"},{"label":"fieldservicesoftware.io: ServiceTitan competitors","href":"https://fieldservicesoftware.io/comparisons/servicetitan-competitors/"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Glendale, CA. Ashby lists the workplace type as OnSite; the description says people within ~40 miles of a Hub office must go in 1–2 days a week.","$28.85 per hour in California; $26.93 per hour in other US locations. Commission not stated.","For you: LA-area, a short drive from Redondo Beach."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.4/5 from 882 reviews. (Glassdoor)","RepVue: score 83.68 from 660 ratings; overall 3.7/5; product-market fit 4.1; says quota attainment far exceeds the industry average. (RepVue)","Growth: Q3 FY27 revenue up 19%. Layoffs: no company-wide layoff found in public sources checked on Dec 17, 2026."]},{"heading":"Talking points for your application","items":["You understand service-business owners from running ABQ Maintenance.","Coachability and training: you ran full-cycle recruiting and training.","Local: based near Redondo Beach, close to Glendale."]},{"heading":"Sample 30-second cold-call opener to a contractor owner (follow-up on an inbound inquiry)","text":"\"Hi [Name], this is Bret with ServiceTitan, following up on your interest in our software. I'll be brief. We help contractors manage scheduling, dispatch, invoicing and customer communication in one place. What prompted you to look at new software for your business right now?\""},{"heading":"MEDDIC sketch for a typical ServiceTitan prospect (suggested, not sourced)","items":["Metrics: jobs per technician per day, average ticket, revenue growth, office admin hours.","Economic buyer: owner or general manager of the contracting business.","Decision criteria: ease of use for field techs, integrations, reporting, price, onboarding support.","Decision process: demo, trial or evaluation with office staff, owner decides.","Identify pain: paper or spreadsheet processes, missed calls, slow invoicing.","Champion: office manager or dispatcher."]},{"heading":"Red flags and open questions","items":["Hourly pay of $28.85 in CA, roughly $60k a year full time before any commission (calculated).","Entry-level framing may mean interviewers question fit for a senior career changer.","Onsite vs. 1–2 days hybrid is ambiguous in the posting.","Open questions: commission, quota, assigned business unit."]}]},
  "seed-ats-classpass-20261217": {"role":"Corporate Sales Development Representative, United States - Remote. Open: listed on ClassPass's Ashby board on Dec 17, 2026 (published Dec 16, 2026). Described as an early-career sales role on the ClassPass Corporate team: research and engage prospective clients by outbound calls and emails, manage opportunities in Salesforce, grow pipeline, craft email proposals, and meet monthly sales goals and daily KPIs. Travel to trade shows and team events on the West Coast as needed.","posting":{"label":"ClassPass Corporate SDR posting on Ashby","href":"https://jobs.ashbyhq.com/ClassPass/021c46a8-1ce5-4bea-abde-00729c1d97ff"},"about":"ClassPass is a fitness and wellness platform, part of Playlist, the parent company of Mindbody, Booker and ClassPass. Playlist merged with EGYM, with the deal closing March 31, 2026, in a transaction valuing the combined enterprise at $7.5 billion.","product":"ClassPass Corporate Wellness Program: employer-sponsored memberships giving employees credits for gyms, studios, salons and spas, with an account manager and usage dashboard.","icp":"Companies and employers offering wellness benefits; buyers are typically HR or benefits leaders (suggested). Competitor: Wellhub (formerly Gympass), which publishes a Wellhub vs ClassPass comparison.","size":"Combined Playlist/EGYM company has over 3,000 employees globally and over 88,000 venues listed on ClassPass. (Playlist press release)","news":[{"text":"Mar 31, 2026: Playlist completed its merger with EGYM, valuing the combined enterprise at $7.5 billion, with over 3,000 employees globally.","src":{"label":"Playlist press release","href":"https://www.playlist.com/press/playlist-and-egym-complete-merger-power-worlds-most-comprehensive-fitness-and-wellness"}}],"org":"ClassPass Corporate Sales team; SDRs build pipeline for Corporate Sales.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Remote US suits you from Redondo Beach. The role is outbound calls and emails to businesses, close to your outbound B2B account acquisition as CEO of ABQ Maintenance. West Coast travel fits your location. The early-career label and low base are the drawbacks.","questions":["What is the on-target earnings including bonus, and how is the bonus calculated?","What are the monthly sales goals, and what share of SDRs hit them?","Is this role affected by integration after the EGYM merger?","What does the path from SDR to account executive look like?","How much West Coast travel is typical?"],"pitch":"I'm interested in ClassPass Corporate because it sells employers a wellness benefit their employees actually use. I founded and ran a B2B services company for about 20 years, doing outbound selling to national accounts, including Fortune 500 clients. I hold a master's in project management, so I run prospecting with clear goals and tracked daily activity.","sources":[{"label":"ClassPass Corporate SDR posting (Ashby)","href":"https://jobs.ashbyhq.com/ClassPass/021c46a8-1ce5-4bea-abde-00729c1d97ff"},{"label":"ClassPass Corporate Wellness Program","href":"https://classpass.com/corporate-wellness"},{"label":"Playlist and EGYM complete merger (Mar 31, 2026)","href":"https://www.playlist.com/press/playlist-and-egym-complete-merger-power-worlds-most-comprehensive-fitness-and-wellness"},{"label":"Glassdoor: Working at ClassPass","href":"https://www.glassdoor.ca/Overview/Working-at-ClassPass-EI_IE844999.11,20.htm"},{"label":"Wellhub vs ClassPass","href":"https://wellhub.com/en-us/resources/wellhub-vs-classpass/"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Remote, United States; West Coast trade show and team event travel as needed. (Ashby posting)","Base salary $33,750–$50,000; may include a performance bonus.","For you: remote is easy from Redondo Beach, but pay is below the other roles in this batch."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.3/5 from 289 reviews. (Glassdoor)","Growth: Playlist–EGYM merger closed March 2026. Layoffs: not verified in sources checked on Dec 17, 2026."]},{"heading":"Talking points for your application","items":["Outbound prospecting experience with business buyers from ABQ Maintenance.","Relationship-based selling to national accounts, including Fortune 500 clients.","Organized pipeline management supported by your MSPM."]},{"heading":"Sample 30-second cold-call opener to an HR or benefits leader","text":"\"Hi [Name], this is Bret with ClassPass Corporate. I'll be brief. We help companies offer employees flexible access to gyms, studios, spas and wellness services as a benefit. Many HR leaders tell us they want benefits employees actually use and that support well-being. How are you handling wellness benefits for your team today?\""},{"heading":"MEDDIC sketch for a typical ClassPass Corporate prospect (suggested, not sourced)","items":["Metrics: benefit utilization, employee engagement, retention, wellness program cost.","Economic buyer: head of HR, benefits or total rewards.","Decision criteria: network coverage, flexibility, cost per employee, reporting.","Decision process: HR evaluates, finance approves budget, often aligned to benefits renewal cycle.","Identify pain: low engagement with existing wellness perks, retention pressure.","Champion: benefits manager or employee experience lead."]},{"heading":"Red flags and open questions","items":["Low base: $33,750–$50,000.","Labeled early-career, which may affect how a senior career changer is viewed.","Open questions: OTE, quota, team stability."]}]},
  "seed-ats-roommaster-20261217": {"role":"Business Development Representative (BDR), roommaster, United States (Remote). Open: listed on Valsoft's Workable board on Dec 17, 2026 (published Dec 17, 2026). 100% new-business prospecting to independent hotels, motels, inns, boutique properties and smaller portfolios; cold calling, email, LinkedIn; discovery; book qualified demos for AEs; HubSpot CRM. Prefers 1–3 years in business development, sales development, inside sales or outbound sales. Compensation, activity standards and quarterly targets are in a separate BDR Compensation & KPI Plan.","posting":{"label":"roommaster BDR posting on Workable","href":"https://apply.workable.com/valsoft-corp/j/B86E4D5363"},"about":"roommaster (formerly InnQuest) is an all-in-one hotel management software company for independent hotels and hotel groups, founded in 1994. It is part of Aspire Software under Valsoft Corporation, a Canadian acquirer of vertical market software businesses. The posting says it serves more than 5,500 properties globally.","product":"Hotel PMS, booking engine, channel manager, revenue management, AI website builder, guest app and AI concierge; an AI Connector launched October 2026.","icp":"Independent hotels, motels, inns, boutique properties and smaller lodging portfolios. Buyers: hotel owners, general managers and other stakeholders (posting). Competitors for independent hotels include Cloudbeds and ThinkReservations, which roommaster compares itself against on its site.","size":"roommaster employee count not found. Valsoft is privately held.","news":[{"text":"Nov 11, 2026: roommaster appointed Pawel Brzeminski as CEO as it delivers a major platform upgrade and builds an AI-first platform.","src":{"label":"Hotel Speak","href":"https://www.hotelspeak.com/2026/11/roommaster-appoints-pawel-brzeminski-as-chief-executive/"}},{"text":"Oct 19, 2026: roommaster introduced its AI Connector, linking its PMS to AI assistants.","src":{"label":"roommaster news","href":"https://www.roommaster.com/news"}},{"text":"Jan 7, 2026: Valsoft acquired Jazzware, a hospitality communications software provider, adding it to Aspire Software.","src":{"label":"Valsoft news","href":"https://www.valsoftcorp.com/news/valsoft-corporation-acquires-jazzware-expanding-its-hospitality-technology-portfolio"}}],"org":"roommaster sales team within Valsoft; BDRs hand net-new demos to AEs, who own the close.","people":"Pawel Brzeminski is roommaster CEO (Nov 2026). BDR manager or recruiter: Not found in public sources checked on Dec 17, 2026.","pmFit":"Remote US suits you. The role is pure new-logo outbound prospecting, close to your outbound B2B account acquisition as CEO of ABQ Maintenance. It values a hunter mentality and comfort with metrics, and your MSPM supports organized pipeline work. The AI-first direction fits your agentic AI work at Coficube. You would want the comp plan before deciding.","questions":["Can you share the BDR Compensation & KPI Plan, including base, variable and OTE?","What are the quarterly targets for qualified demos, and what share of BDRs hit them?","How are leads and territories assigned, and how many BDRs are on the team?","What does the career path from BDR look like at roommaster?","How has the new CEO changed the sales team?"],"pitch":"I'm interested in roommaster because it is rebuilding its platform as AI-first for independent hotels, and new-logo prospecting is work I know well. I founded and ran a B2B services company for about 20 years, winning national accounts through outbound selling. I've also built agentic AI systems, so I can talk about roommaster's AI tools with hotel owners.","sources":[{"label":"roommaster BDR posting (Workable)","href":"https://apply.workable.com/valsoft-corp/j/B86E4D5363"},{"label":"Hotel Speak: roommaster appoints Pawel Brzeminski as CEO","href":"https://www.hotelspeak.com/2026/11/roommaster-appoints-pawel-brzeminski-as-chief-executive/"},{"label":"roommaster news","href":"https://www.roommaster.com/news"},{"label":"Valsoft acquires Jazzware (Jan 2026)","href":"https://www.valsoftcorp.com/news/valsoft-corporation-acquires-jazzware-expanding-its-hospitality-technology-portfolio"},{"label":"roommaster vs ThinkReservations","href":"https://www.roommaster.com/alternatives/roommaster-vs-thinkreservations"},{"label":"Glassdoor: Valsoft reviews","href":"https://www.glassdoor.com/Overview/Working-at-Valsoft-EI_IE2564742.11,18.htm"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Remote, United States. (Workable posting)","No salary listed; performance-based compensation; details in a separate BDR Compensation & KPI Plan.","For you: remote is easy; ask for the comp plan early."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: Valsoft 2.6/5 from 210 reviews; 36% positive business outlook. This is the parent company, not roommaster specifically. (Glassdoor)","Growth: new CEO and platform upgrade in 2026; Valsoft hospitality acquisitions. Layoffs: none found in public sources checked on Dec 17, 2026."]},{"heading":"Talking points for your application","items":["Hunter mentality: outbound new-account acquisition as founder and CEO of ABQ Maintenance.","Owner-operator conversations with business owners and national accounts.","AI fluency: built agentic AI systems, relevant to roommaster's AI-first platform."]},{"heading":"Sample 30-second cold-call opener to an independent hotel owner or GM","text":"\"Hi [Name], this is Bret with roommaster. I'll be brief. We provide hotel management software for independent hotels, including the PMS, booking engine and channel manager, plus AI tools for guest requests. Many independent owners tell us they're juggling too many separate systems. How are you managing reservations and guest communication at your property today?\""},{"heading":"MEDDIC sketch for a typical roommaster prospect (suggested, not sourced)","items":["Metrics: direct bookings, occupancy, ADR/RevPAR, front-desk hours.","Economic buyer: hotel owner or general manager.","Decision criteria: ease of use, OTA/channel integrations, support, price, AI features.","Decision process: GM or owner takes a demo, compares vendors, owner signs.","Identify pain: outdated PMS, high OTA commissions, slow support.","Champion: front office manager."]},{"heading":"Red flags and open questions","items":["No pay listed.","Valsoft Glassdoor rating of 2.6.","Quota and activity standards not disclosed in the posting.","Open questions: comp plan, targets, team size."]}]},
  "seed-ats-box-sf-20261217": {"role":"Business Development Representative (San Francisco, CA), Box Greenhouse posting, first published Dec 10, 2026. Open when checked on Dec 17, 2026. Outbound role: generate sales-ready meetings and opportunities for Mid-Market or Enterprise Account Executives, start exploratory conversations with decision-makers, build target account lists in a territory, reach prospects by phone and email, and use Salesforce. Experience: no prior experience required; preferred 1+ year in sales or business development, customer-facing experience, and a track record in a metrics-driven role. Hybrid: Boxers work from their assigned office at least 3 days a week. Pay range listed: $65,000 to $101,500 USD (San Francisco Pay Range); eligible for equity and benefits.","posting":{"label":"Box BDR posting, San Francisco, CA (Greenhouse)","href":"https://job-boards.greenhouse.io/boxinc/jobs/8384633"},"about":"Box (NYSE: BOX) calls itself the leader in Intelligent Content Management. Founded in 2005 and headquartered in Redwood City, CA. Its platform helps organizations collaborate, manage the content lifecycle, secure content and automate workflows with enterprise AI. Named customers include JLL, Morgan Stanley and Nationwide. (Box posting)","product":"Intelligent Content Management: file collaboration, content lifecycle management, security and governance, workflows, and enterprise AI features such as Box AI agents and Box Context Retrieval mentioned in its Dec 2026 results. (Box posting; Box Q3 FY27 release)","icp":"Mid-market and enterprise organizations, sold by IT, security and business leaders who own content and collaboration. Competitors commonly named: Microsoft SharePoint/OneDrive, Google Drive, Dropbox and Egnyte. (StackBriefly 2026 comparison)","size":"Public company (NYSE: BOX). 2,912 employees at the end of fiscal 2026, up 4% in a year, per RepMath. Q3 fiscal 2027 revenue $333 million, up 11% year over year (reported Dec 1, 2026).","news":[{"text":"Dec 1, 2026: Box reported Q3 fiscal 2027 revenue of $333 million, up 11% year over year, and remaining performance obligations of $1.7 billion, up 15%; CFO said constant-currency revenue growth accelerated for a sixth straight quarter.","src":{"label":"Box IR: Q3 FY27 results","href":"https://www.boxinvestorrelations.com/news-and-media/news/press-release-details/2026/Box-Reports-Third-Quarter-Fiscal-2027-Financial-Results/default.aspx"}},{"text":"No layoffs reported at Box since Dec 7, 2021, per RepMath; headcount up 4% in fiscal 2026.","src":{"label":"RepMath: Box layoffs","href":"https://www.repmath.com/en/layoffs/box"}}],"org":"BDRs (called Outbound Business Representatives in the posting) generate meetings for Mid-Market or Enterprise AEs and work with Marketing. Box says it provides comprehensive training, tools and mentorship. Quota: not stated in the posting.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Box says no prior experience is required and prefers 1+ year in sales or business development, so your years of outbound B2B account acquisition with Fortune 500 national accounts as CEO of ABQ Maintenance (1999-2020) exceed the bar. Your MSPM supports building territory account lists and tracking Salesforce metrics. Box pitches enterprise AI, and you have built agentic AI systems at Coficube, which helps you talk about Box's AI features. The gap is location: the role is hybrid with 3+ office days in San Francisco, CA, not near Redondo Beach.","questions":["What is the monthly or quarterly meeting quota for BDRs, and what share of the team hit it last quarter?","Is the $65,000 to $101,500 range base salary or OTE, and how is base versus variable split?","Would Box consider a Los Angeles-area or remote arrangement, or is relocation to San Francisco, CA required?","What does the promotion path from BDR to Account Executive look like and how long does it take?"],"pitch":"I spent about 20 years as founder and CEO of ABQ Maintenance, winning B2B accounts through outbound outreach, including Fortune 500 national accounts. I like target-driven work, and I run it with the planning discipline from my master's in project management. Box's move into enterprise AI interests me because I've built agentic AI systems myself, so I can explain that value to IT and business buyers.","sources":[{"label":"Box BDR posting, San Francisco, CA (Greenhouse)","href":"https://job-boards.greenhouse.io/boxinc/jobs/8384633"},{"label":"Box IR: Q3 FY27 results (Dec 1, 2026)","href":"https://www.boxinvestorrelations.com/news-and-media/news/press-release-details/2026/Box-Reports-Third-Quarter-Fiscal-2027-Financial-Results/default.aspx"},{"label":"RepMath: Box layoffs and headcount","href":"https://www.repmath.com/en/layoffs/box"},{"label":"Glassdoor: Box reviews","href":"https://www.glassdoor.com/Reviews/Box-Reviews-E254092.htm"},{"label":"RepVue: Box","href":"https://www.repvue.com/companies/Box"},{"label":"RepVue: Box SDR salary","href":"https://www.repvue.com/companies/Box/salaries/sales-development-representative"},{"label":"StackBriefly: file sharing comparison 2026","href":"https://stackbriefly.com/blog/file-sharing-software-2026-dropbox-google-drive-onedrive-box-egnyte"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Hybrid in San Francisco, CA: at least 3 office days a week; the application asks whether you can go into the office at least 3 days a week. (Box posting)","San Francisco Pay Range: $65,000 to $101,500 USD; the posting says the figure is base salary or OTE depending on role, and the role is equity eligible. (Box posting)","RepVue SDR data (search snippet): median base about $60K, median OTE about $87K, 69/31 split. (RepVue)","For you: San Francisco is in California but not commutable from Redondo Beach, so this likely means relocating or a long arrangement; ask."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.8/5 from about 1,370 reviews (search snippet). (Glassdoor)","RepVue reviews describe Box SDR/BDR quota as very attainable, and RepVue says attainment is above the software-industry average (search snippet). (RepVue)","Growth: Q3 FY27 revenue up 11%; no layoffs reported since 2021. (Box IR; RepMath)"]},{"heading":"Talking points for your application","items":["Outbound B2B selling to national accounts, including Fortune 500 clients, as CEO of ABQ Maintenance, well above the 1+ year preferred.","Metrics discipline: weekly targets, account lists and CRM tracking, backed by your MSPM.","AI fluency: you build agentic AI systems, and Box positions itself as AI-first for content."]},{"heading":"Sample 30-second cold-call opener to an IT or content leader","text":"\"Hi [Name], this is Bret Kuhne with Box. I'll be brief. We help companies like JLL and Morgan Stanley manage, secure and collaborate on their content, and now add AI on top of it. The reason for my call: many IT leaders tell us files are scattered across tools, which makes security and AI projects harder. How are you handling content management and governance today?\""},{"heading":"MEDDIC sketch for a typical Box prospect (suggested, not sourced)","items":["Metrics: time spent finding files, external collaboration volume, security incidents, content storage costs.","Economic buyer: CIO, CISO or head of IT; sometimes a line-of-business leader.","Decision criteria: security and governance, integrations (Microsoft 365, Google), AI features, cost versus bundled suites.","Decision process: IT evaluation and security review, then procurement approval.","Identify pain: content sprawl, risky external sharing, compliance gaps, slow workflows.","Champion: IT or content operations manager who owns the file platform."]},{"heading":"Red flags and open questions","items":["Location: hybrid with 3+ office days in San Francisco, CA; relocation likely for you.","Pay range is wide ($65,000 to $101,500) and not labeled base or OTE.","The application form asks about past Box employment 'including ... intern, grad'; this is a form question, not the description, so not flagged under your rule.","Open questions: quota, base versus OTE split, relocation support."]}]},
  "seed-ats-box-chicago-20261217": {"role":"Business Development Representative (Chicago, IL), Box Greenhouse posting, first published Dec 10, 2026. Open when checked on Dec 17, 2026. Outbound role: generate sales-ready meetings and opportunities for Mid-Market or Enterprise Account Executives, start exploratory conversations with decision-makers, build target account lists in a territory, reach prospects by phone and email, and use Salesforce. Experience: no prior experience required; preferred 1+ year in sales or business development, customer-facing experience, and a track record in a metrics-driven role. Hybrid: Boxers work from their assigned office at least 3 days a week. Pay range listed: $65,000 to $101,500 USD (Chicago Pay Range); eligible for equity and benefits.","posting":{"label":"Box BDR posting, Chicago, IL (Greenhouse)","href":"https://job-boards.greenhouse.io/boxinc/jobs/8375618"},"about":"Box (NYSE: BOX) calls itself the leader in Intelligent Content Management. Founded in 2005 and headquartered in Redwood City, CA. Its platform helps organizations collaborate, manage the content lifecycle, secure content and automate workflows with enterprise AI. Named customers include JLL, Morgan Stanley and Nationwide. (Box posting)","product":"Intelligent Content Management: file collaboration, content lifecycle management, security and governance, workflows, and enterprise AI features such as Box AI agents and Box Context Retrieval mentioned in its Dec 2026 results. (Box posting; Box Q3 FY27 release)","icp":"Mid-market and enterprise organizations, sold by IT, security and business leaders who own content and collaboration. Competitors commonly named: Microsoft SharePoint/OneDrive, Google Drive, Dropbox and Egnyte. (StackBriefly 2026 comparison)","size":"Public company (NYSE: BOX). 2,912 employees at the end of fiscal 2026, up 4% in a year, per RepMath. Q3 fiscal 2027 revenue $333 million, up 11% year over year (reported Dec 1, 2026).","news":[{"text":"Dec 1, 2026: Box reported Q3 fiscal 2027 revenue of $333 million, up 11% year over year, and remaining performance obligations of $1.7 billion, up 15%; CFO said constant-currency revenue growth accelerated for a sixth straight quarter.","src":{"label":"Box IR: Q3 FY27 results","href":"https://www.boxinvestorrelations.com/news-and-media/news/press-release-details/2026/Box-Reports-Third-Quarter-Fiscal-2027-Financial-Results/default.aspx"}},{"text":"No layoffs reported at Box since Dec 7, 2021, per RepMath; headcount up 4% in fiscal 2026.","src":{"label":"RepMath: Box layoffs","href":"https://www.repmath.com/en/layoffs/box"}}],"org":"BDRs (called Outbound Business Representatives in the posting) generate meetings for Mid-Market or Enterprise AEs and work with Marketing. Box says it provides comprehensive training, tools and mentorship. Quota: not stated in the posting.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Box says no prior experience is required and prefers 1+ year in sales or business development, so your years of outbound B2B account acquisition with Fortune 500 national accounts as CEO of ABQ Maintenance (1999-2020) exceed the bar. Your MSPM supports building territory account lists and tracking Salesforce metrics. Box pitches enterprise AI, and you have built agentic AI systems at Coficube, which helps you talk about Box's AI features. The gap is location: the role is hybrid with 3+ office days in Chicago, IL, not near Redondo Beach.","questions":["What is the monthly or quarterly meeting quota for BDRs, and what share of the team hit it last quarter?","Is the $65,000 to $101,500 range base salary or OTE, and how is base versus variable split?","Would Box consider a Los Angeles-area or remote arrangement, or is relocation to Chicago, IL required?","What does the promotion path from BDR to Account Executive look like and how long does it take?"],"pitch":"I spent about 20 years as founder and CEO of ABQ Maintenance, winning B2B accounts through outbound outreach, including Fortune 500 national accounts. I like target-driven work, and I run it with the planning discipline from my master's in project management. Box's move into enterprise AI interests me because I've built agentic AI systems myself, so I can explain that value to IT and business buyers.","sources":[{"label":"Box BDR posting, Chicago, IL (Greenhouse)","href":"https://job-boards.greenhouse.io/boxinc/jobs/8375618"},{"label":"Box IR: Q3 FY27 results (Dec 1, 2026)","href":"https://www.boxinvestorrelations.com/news-and-media/news/press-release-details/2026/Box-Reports-Third-Quarter-Fiscal-2027-Financial-Results/default.aspx"},{"label":"RepMath: Box layoffs and headcount","href":"https://www.repmath.com/en/layoffs/box"},{"label":"Glassdoor: Box reviews","href":"https://www.glassdoor.com/Reviews/Box-Reviews-E254092.htm"},{"label":"RepVue: Box","href":"https://www.repvue.com/companies/Box"},{"label":"RepVue: Box SDR salary","href":"https://www.repvue.com/companies/Box/salaries/sales-development-representative"},{"label":"StackBriefly: file sharing comparison 2026","href":"https://stackbriefly.com/blog/file-sharing-software-2026-dropbox-google-drive-onedrive-box-egnyte"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Hybrid in Chicago, IL: at least 3 office days a week; the application asks whether you can go into the office at least 3 days a week. (Box posting)","Chicago Pay Range: $65,000 to $101,500 USD; the posting says the figure is base salary or OTE depending on role, and the role is equity eligible. (Box posting)","RepVue SDR data (search snippet): median base about $60K, median OTE about $87K, 69/31 split. (RepVue)","For you: neither city is near Redondo Beach, so this likely means relocating."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.8/5 from about 1,370 reviews (search snippet). (Glassdoor)","RepVue reviews describe Box SDR/BDR quota as very attainable, and RepVue says attainment is above the software-industry average (search snippet). (RepVue)","Growth: Q3 FY27 revenue up 11%; no layoffs reported since 2021. (Box IR; RepMath)"]},{"heading":"Talking points for your application","items":["Outbound B2B selling to national accounts, including Fortune 500 clients, as CEO of ABQ Maintenance, well above the 1+ year preferred.","Metrics discipline: weekly targets, account lists and CRM tracking, backed by your MSPM.","AI fluency: you build agentic AI systems, and Box positions itself as AI-first for content."]},{"heading":"Sample 30-second cold-call opener to an IT or content leader","text":"\"Hi [Name], this is Bret Kuhne with Box. I'll be brief. We help companies like JLL and Morgan Stanley manage, secure and collaborate on their content, and now add AI on top of it. The reason for my call: many IT leaders tell us files are scattered across tools, which makes security and AI projects harder. How are you handling content management and governance today?\""},{"heading":"MEDDIC sketch for a typical Box prospect (suggested, not sourced)","items":["Metrics: time spent finding files, external collaboration volume, security incidents, content storage costs.","Economic buyer: CIO, CISO or head of IT; sometimes a line-of-business leader.","Decision criteria: security and governance, integrations (Microsoft 365, Google), AI features, cost versus bundled suites.","Decision process: IT evaluation and security review, then procurement approval.","Identify pain: content sprawl, risky external sharing, compliance gaps, slow workflows.","Champion: IT or content operations manager who owns the file platform."]},{"heading":"Red flags and open questions","items":["Location: hybrid with 3+ office days in Chicago, IL; relocation likely for you.","Pay range is wide ($65,000 to $101,500) and not labeled base or OTE.","The application form asks about past Box employment 'including ... intern, grad'; this is a form question, not the description, so not flagged under your rule.","Open questions: quota, base versus OTE split, relocation support."]}]},
  "seed-ats-doordash-20261217": {"role":"Sales Development Representative, Outside Sales team, Tempe, AZ. Open when checked on Dec 17, 2026; first published Dec 16, 2026; applications accepted on an ongoing basis. Sources and qualifies new SMB restaurant merchants and books meetings for field sellers in an assigned region. High-volume cold calling (65+ dials per day) and emailing; Salesforce and Google tools; occasional field exposure. Requires 1+ years of high-volume outbound cold calling and a track record of exceeding daily, weekly or monthly goals. Expects travel as needed for trainings and offsites. The Greenhouse listing gives the job location as a Tempe, AZ office address; the posting itself does not say onsite, hybrid or remote, and one aggregator (Thuolo) labels it onsite.","posting":{"label":"DoorDash SDR posting (Greenhouse)","href":"https://job-boards.greenhouse.io/doordashusa/jobs/8493625"},"about":"DoorDash is a technology and logistics company that started with food delivery and is expanding to deliver any goods. Its mission is to empower local economies, serving Dashers, merchant partners and consumers. (DoorDash posting)","product":"For this role, the product is DoorDash's merchant marketplace: listing restaurants so consumers can order delivery. The SDR team feeds the Outside Sales team, which builds local relationships with SMB restaurants. (DoorDash posting)","icp":"Small and mid-size restaurant owners and decision makers in each region. Competitors for restaurant delivery partnerships include Uber Eats and Grubhub. (DoorDash merchant blog fee comparison)","size":"Public company (NASDAQ: DASH). Q3 2026 revenue $4.616 billion, up 34% year over year. Employee count: not found in sources checked.","news":[{"text":"Q3 2026 results: revenue $4.616 billion, up 34% year over year, with Marketplace GOV up 36%.","src":{"label":"DoorDash IR: Q3 2026 results","href":"https://ir.doordash.com/news/news-details/2026/DoorDash-Releases-Third-Quarter-2026-Financial-Results/default.aspx"}},{"text":"Dec 3, 2026: Senate Democrats urged the DOJ to probe DoorDash's proposed $17 billion acquisition of Instacart as possibly violating antitrust law.","src":{"label":"Reuters via Investing.com","href":"https://www.investing.com/news/stock-market-news/doordashinstacart-deal-appears-illegal-top-senate-democrats-tell-doj-5065369"}},{"text":"Dec 7, 2026: TechCrunch reported a DoorDash data breach affecting more than 273 million customers, per Have I Been Pwned.","src":{"label":"TechCrunch: DoorDash data breach","href":"https://techcrunch.com/2026/12/07/doordash-data-breach-leaks-over-273m-users-addresses/"}},{"text":"2026: DoorDash announced plans to wind down Deliveroo and Wolt operations in four countries, with job cuts outside the US.","src":{"label":"DoorDash IR: wind-down","href":"https://ir.doordash.com/news/news-details/2026/DoorDash-to-Wind-Down-Deliveroo-and-Wolt-Operations-in-Four-Countries/default.aspx"}}],"org":"SDR team sits in Outside Sales and drives top of funnel for field sellers. Activity expectation stated: 65+ dials per day. Meeting quota: not stated.","people":"Hiring manager listed in the posting's Greenhouse metadata: Yansy Chiang, Senior Manager, Sales Development. Recruiter: not found in public sources checked on Dec 17, 2026.","pmFit":"The role asks for 1+ years of high-volume outbound cold calling, and you spent about 20 years as CEO of ABQ Maintenance doing outbound B2B account acquisition. You are used to goal tracking and rejection, and you practice cold calls with MEDDIC. The fit gaps are location (Tempe, AZ, with an office address listed) and the buyer: small restaurant owners rather than the enterprise accounts you sold to.","questions":["Is the $31.30-$46 range hourly or annual, and is there commission or bonus on top?","Is the role onsite in Tempe every day, and is relocation assistance offered?","What is the weekly or monthly quota for qualified meetings, and what share of SDRs hit it?","What is the typical path from SDR to field seller or Account Executive?"],"pitch":"I've spent my career doing outbound selling. As founder and CEO of ABQ Maintenance I acquired B2B accounts through persistent outreach and learned how small business owners decide. I like high-activity, goal-driven work, and I practice structured qualification on cold calls, so I'd aim to book meetings that field sellers can close.","sources":[{"label":"DoorDash SDR posting (Greenhouse)","href":"https://job-boards.greenhouse.io/doordashusa/jobs/8493625"},{"label":"DoorDash IR: Q3 2026 results","href":"https://ir.doordash.com/news/news-details/2026/DoorDash-Releases-Third-Quarter-2026-Financial-Results/default.aspx"},{"label":"Reuters via Investing.com: Instacart deal scrutiny","href":"https://www.investing.com/news/stock-market-news/doordashinstacart-deal-appears-illegal-top-senate-democrats-tell-doj-5065369"},{"label":"TechCrunch: DoorDash data breach","href":"https://techcrunch.com/2026/12/07/doordash-data-breach-leaks-over-273m-users-addresses/"},{"label":"DoorDash IR: Deliveroo and Wolt wind-down","href":"https://ir.doordash.com/news/news-details/2026/DoorDash-to-Wind-Down-Deliveroo-and-Wolt-Operations-in-Four-Countries/default.aspx"},{"label":"Glassdoor: DoorDash reviews","href":"https://www.glassdoor.com/Reviews/DoorDash-Reviews-E813073.htm"},{"label":"DoorDash merchant blog: delivery fee comparison","href":"https://merchants.doordash.com/en-us/blog/food-delivery-service-fees-comparison"},{"label":"Thuolo: DoorDash SDR Tempe (onsite label)","href":"https://thuolo.com/job/23c5f9d5-f046-4486-9455-be11503e3d1d"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Tempe, AZ; the listing's job location is a Tempe office address, and Thuolo labels it onsite. The posting says the role will travel as needed for trainings and offsites. (Greenhouse; Thuolo)","National base pay range $31.30-$46 USD. The posting does not label the unit; the figures match an hourly rate, and it includes a section on hourly-role vacation accrual. (DoorDash posting)","For you: relocating to Arizona, far from Redondo Beach."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.6/5 from about 4,998 reviews, 59% would recommend, senior management 3.0 (search snippet). (Glassdoor)","RepVue: not checked.","Growth: Q3 2026 revenue up 34%. Layoffs in 2026 were outside the US (Deliveroo and Wolt country exits). (DoorDash IR)"]},{"heading":"Talking points for your application","items":["Two decades of outbound B2B account acquisition as founder and CEO of ABQ Maintenance.","Comfort with high-volume calling and daily goals; 65+ dials a day is the stated activity level.","Small-business empathy: you ran your own business, which helps when talking with restaurant owners."]},{"heading":"Sample 30-second cold-call opener to a restaurant owner","text":"\"Hi [Name], this is Bret with DoorDash. I'll be quick. We help local restaurants reach new customers who order delivery and pickup through our app. The reason for my call: many owners tell us they want more orders during slow hours without adding staff. How are you handling delivery orders at your restaurant today?\""},{"heading":"MEDDIC sketch for a typical DoorDash merchant prospect (suggested, not sourced)","items":["Metrics: order volume, delivery reach, revenue in slow periods, commission cost.","Economic buyer: restaurant owner or operator.","Decision criteria: commission rates, delivery coverage, order volume, ease of setup.","Decision process: owner decides, often quickly, sometimes after comparing Uber Eats or Grubhub.","Identify pain: slow periods, limited marketing reach, staffing for delivery.","Champion: owner or general manager interested in new revenue."]},{"heading":"Red flags and open questions","items":["Location: Tempe, AZ, likely onsite; relocation.","Pay range looks hourly and low compared with SaaS SDR roles.","SMB restaurant selling is different from enterprise SaaS sales.","Open questions: commission, quota, onsite schedule."]}]},
  "seed-ats-tanium-fed-20261217": {"role":"Sales Development Representative - FED, Addison, TX. Open when checked on Dec 17, 2026; first published Dec 11, 2026. Schedules qualified meetings for field sales using a defined sales methodology, manages inbound lead follow-up for a territory, uses Salesforce, ZoomInfo, Outreach and LinkedIn Navigator, supports campaigns and field events, and must meet or exceed minimum weekly activity metrics (calls, emails, conversations, meetings). Requires a bachelor's degree or equivalent experience; 1+ years of enterprise SaaS or security experience preferred. The title says FED (likely federal), but the description does not mention federal accounts or a clearance. Work arrangement (onsite/hybrid/remote) is not stated; the office is listed as Addison, TX Office.","posting":{"label":"Tanium SDR - FED posting (Greenhouse)","href":"https://job-boards.greenhouse.io/tanium/jobs/8369411"},"about":"Tanium describes itself as Agentic Defense at Machine Speed: real-time visibility and control of endpoints on one platform, with Tanium Atlas as its agentic intelligence layer. It serves large enterprises and governments. (Tanium posting)","product":"Unified platform for security operations, exposure management, endpoint management and integrations, with Atlas connecting external data and AI models. Named a Leader in the 2026 Gartner Magic Quadrant for Endpoint Management Tools, IDC MarketScape 2025-2026 and Forrester Wave Q2 2026. (Tanium posting)","icp":"Large organizations and government agencies; IT and security operators. Alternatives commonly compared: CrowdStrike Falcon, Microsoft Intune/Defender, Qualys. (AIMultiple alternatives)","size":"Private, venture-backed; last valued at $9 billion (PitchBook lists 2,365 employees, updated Mar 2026; a secondary-market source cites about 1,900).","news":[{"text":"Jun 2026: Business Insider reported a leadership reshuffle after Tanium lost five top executives.","src":{"label":"Business Insider: leadership changes","href":"https://www.businessinsider.com/tanium-undergoes-leadership-changes-executive-exits-2026-6"}},{"text":"Aug 2026: cofounder Orion Hindawi returned as CEO, replacing Dan Streetman; reports say about 35 R&D jobs were cut.","src":{"label":"Business Insider: Hindawi returns as CEO","href":"https://www.businessinsider.com/tanium-cofounder-orion-hindawi-returns-as-ceo-leadership-shift-2026-8"}}],"org":"SDRs schedule meetings for field sales, work inbound leads, and are measured on weekly activity metrics. Quota numbers: not stated.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"The posting asks for a bachelor's degree or equivalent experience, and you hold an MSPM. Your outbound B2B selling to Fortune 500 national accounts matches enterprise prospecting. You have built agentic AI systems at Coficube, and Tanium markets an agentic platform, which gives you a talking point. Gaps: you have no listed enterprise SaaS or security experience (preferred), and the role is in Addison, TX.","questions":["Does FED mean federal accounts, and is a security clearance required?","Is the role onsite or hybrid in Addison, and how many office days?","What is the OTE on top of the $41,000-$63,000 base, and what is the meeting quota?","How have the August 2026 leadership change and job cuts affected the SDR team?"],"pitch":"I ran ABQ Maintenance as founder and CEO for about 20 years, winning B2B accounts through outbound outreach, including Fortune 500 national accounts. I bring discipline from my master's in project management and hands-on experience building agentic AI systems, which connects to Tanium's agentic defense message. I'd bring persistence on calls and organized follow-up to book qualified meetings for the field team.","sources":[{"label":"Tanium SDR - FED posting (Greenhouse)","href":"https://job-boards.greenhouse.io/tanium/jobs/8369411"},{"label":"Business Insider: Hindawi returns as CEO","href":"https://www.businessinsider.com/tanium-cofounder-orion-hindawi-returns-as-ceo-leadership-shift-2026-8"},{"label":"Dealroom: Tanium cuts 35 jobs","href":"https://app.dealroom.co/news/feed/tanium-brings-back-cofounder-as-ceo-cuts-35-jobs-amid-ai-upheaval"},{"label":"Business Insider: leadership changes","href":"https://www.businessinsider.com/tanium-undergoes-leadership-changes-executive-exits-2026-6"},{"label":"Glassdoor: Tanium reviews","href":"https://www.glassdoor.com/Reviews/Tanium-Reviews-E952409.htm"},{"label":"RepVue: Tanium SDR salary","href":"https://www.repvue.com/companies/Tanium/salaries/sales-development-representative"},{"label":"PitchBook: Tanium profile","href":"https://pitchbook.com/profiles/company/64152-28"},{"label":"AIMultiple: Tanium alternatives","href":"https://aimultiple.com/tanium-alternatives"},{"label":"Tanium: federal government","href":"https://www.tanium.com/solutions/federal-government"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Addison, TX office. Onsite/hybrid/remote not stated in the posting; a search summary says Tanium's hybrid policy requires 3+ office days for staff near an office (unverified).","Base $41,000-$63,000 plus commission eligibility; non-exempt and overtime eligible. (Tanium posting)","RepVue SDR data (search snippet): median base about $55,000, median OTE about $80,000.","For you: relocation to Texas."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.9/5 from 899 reviews (search snippet). (Glassdoor)","Leadership turnover in 2026 and about 35 R&D job cuts in Aug 2026. (Business Insider; Dealroom)","Private; last valued at $9 billion. No new 2026 funding round found."]},{"heading":"Talking points for your application","items":["Enterprise-style outbound selling to national accounts, including Fortune 500 clients.","Agentic AI familiarity from building agentic AI systems at Coficube.","Structured process and reporting skills from your MSPM and running a company."]},{"heading":"Sample 30-second cold-call opener to an IT or security leader","text":"\"Hi [Name], this is Bret Kuhne with Tanium. I'll be brief. We give IT and security teams real-time visibility and control of every endpoint, so they can find and fix issues in seconds. The reason for my call: many teams tell us they can't be sure which devices are patched or exposed at any moment. How are you getting real-time visibility across your endpoints today?\""},{"heading":"MEDDIC sketch for a typical Tanium prospect (suggested, not sourced)","items":["Metrics: time to detect and remediate, patch compliance, number of unmanaged endpoints.","Economic buyer: CISO or CIO; for federal, agency IT or security leadership.","Decision criteria: real-time visibility, scale, consolidation of tools, compliance authorizations.","Decision process: technical evaluation or proof of concept, security review, procurement (lengthy for federal).","Identify pain: blind spots in endpoint inventory, slow patching, tool sprawl.","Champion: endpoint or security operations manager."]},{"heading":"Red flags and open questions","items":["Low base pay range; relocation to Texas.","2026 executive exits, CEO change and R&D layoffs.","FED focus unclear; clearance not stated.","Open questions: OTE, quota, office schedule."]}]},
  "seed-ats-mongodb-20261217": {"role":"Associate Recruiter, Talent Discovery team, People department. Open when checked on Dec 17, 2026 (MongoDB careers page lists it); first published Dec 11, 2026. Passive talent sourcing and full-lifecycle recruiting across technical and non-technical roles, working with hiring managers, talent mapping and pipelining. Prefers (not requires) passive sourcing expertise and Greenhouse and Gem proficiency; wants high-volume experience and strong organization. Candidates must be US-based for a hybrid working model. Greenhouse metadata lists Employment Type: Contract, Working Model Eligibility: Flexible and Fully Remote, and Department ID: Early Talent Recruiting. The description itself does not say contract.","posting":{"label":"MongoDB Associate Recruiter posting (MongoDB careers)","href":"https://www.mongodb.com/careers/jobs/8477445"},"about":"MongoDB (NASDAQ: MDB) provides a data platform for the AI era; its cloud platform MongoDB Atlas runs across AWS, Google Cloud and Microsoft Azure. Over 67,000 customers, including 75% of the Fortune 100. (MongoDB posting)","product":"MongoDB database and Atlas cloud data platform for application developers and enterprises. (MongoDB posting)","icp":"As a recruiter role, the 'buyers' are candidates and hiring managers, not customers. Database competitors commonly compared include PostgreSQL, Oracle and cloud providers' managed databases. (Exasol comparison)","size":"Public company. Q3 fiscal 2027 revenue $781.7 million, up 24% year over year. Headcount 5,636 as of Jan 31, 2026 per search summary of company filings.","news":[{"text":"Dec 1, 2026: MongoDB reported Q3 fiscal 2027 revenue of $781.7 million, up 24%, with Atlas up 29%, and raised full-year guidance.","src":{"label":"MongoDB IR: Q3 FY27 results","href":"https://investors.mongodb.com/news-releases/news-release-details/mongodb-inc-announces-third-quarter-fiscal-2027-financial"}},{"text":"Spring 2026: employee posts on Reddit and LinkedIn reported layoffs at MongoDB, with one Reddit post citing about 35 employees; no official announcement found.","src":{"label":"Reddit r/Layoffs: MongoDB layoffs","href":"https://www.reddit.com/r/Layoffs/comments/1t5e7f0/silent_layoffs_at_mongodb_followed_by_immediate/"}}],"org":"Associate Recruiters pivot across hiring needs, sourcing passively and supporting full-lifecycle recruiting with coordinators, hiring managers and interviewers. (MongoDB posting)","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"You are targeting recruiting roles as well as SDR/BDR, and as CEO of ABQ Maintenance you ran full-cycle recruiting and training, which maps directly to this role's lifecycle recruiting and sourcing. Your MSPM supports juggling multiple priorities, which the posting requires. The work model may suit you if fully remote is allowed, but the posting says hybrid.","questions":["Is this a contract role, and if so what is the duration and chance of conversion to full time?","What is the pay rate, since the posting shows a placeholder range?","Which office would I be hybrid to, and how many days a week? Is fully remote possible from Los Angeles?","Which roles would I recruit for, and what sourcing targets are expected?"],"pitch":"As founder and CEO of ABQ Maintenance, I ran full-cycle recruiting and training for about 20 years, alongside outbound B2B sales. Sourcing is a lot like prospecting: finding the right people, reaching out persistently and building relationships. My master's in project management helps me manage several searches at once, and I'm excited to build a career in technical recruiting.","sources":[{"label":"MongoDB Associate Recruiter posting","href":"https://www.mongodb.com/careers/jobs/8477445"},{"label":"Greenhouse API: MongoDB job metadata","href":"https://boards-api.greenhouse.io/v1/boards/mongodb/jobs/8477445"},{"label":"Emploive: Associate Recruiter (Hybrid, Contract)","href":"https://emploive.com/jobs/11152646/associate-recruiter-mongodb"},{"label":"MongoDB IR: Q3 FY27 results","href":"https://investors.mongodb.com/news-releases/news-release-details/mongodb-inc-announces-third-quarter-fiscal-2027-financial"},{"label":"Reddit: MongoDB layoffs","href":"https://www.reddit.com/r/Layoffs/comments/1t5e7f0/silent_layoffs_at_mongodb_followed_by_immediate/"},{"label":"Glassdoor: MongoDB reviews","href":"https://www.glassdoor.com/Reviews/MongoDB-Reviews-E433703.htm"},{"label":"Exasol: enterprise database comparison","href":"https://www.exasol.com/hub/database/popular-enterprise-databases/"},{"label":"Huzzle: Associate Recruiter listing","href":"https://www.huzzle.com/jobs/associate-recruiter-talent-discovery-team-406345"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["United States, hybrid working model per the posting. Greenhouse lists the office as Remote North America and working model eligibility as Flexible and Fully Remote, so ask whether remote from LA is possible.","Pay: not found. The posting lists $0.01-$0.01 USD.","Employment type listed as Contract in Greenhouse metadata and on Emploive."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.9/5 from about 2,630 reviews, 73% would recommend (search snippet). (Glassdoor)","Revenue growing: Q3 FY27 up 24%. Layoffs reported by employees in spring 2026, unconfirmed officially."]},{"heading":"Talking points for your application","items":["Full-cycle recruiting and training as founder and CEO of ABQ Maintenance (1999-2020).","Outbound prospecting skills transfer to passive candidate sourcing.","Organization and prioritization from your MSPM."]},{"heading":"Sample 30-second cold-call opener to a passive candidate","text":"\"Hi [Name], this is Bret Kuhne, a recruiter with MongoDB. I'll be brief. We're growing our engineering and go-to-market teams, and your background caught my eye. I'm not sure you're looking, but would you be open to a short conversation about what we're building and what matters to you in your next role?\""},{"heading":"MEDDIC sketch for a typical MongoDB recruiting prospect (suggested, not sourced)","items":["Metrics: candidate response rate, pipeline size, time to fill, offer acceptance.","Economic buyer: hiring manager who approves candidates.","Decision criteria (candidate side): role scope, compensation, remote flexibility, growth.","Decision process: sourcing, screen, interviews, offer.","Identify pain: hard-to-fill niche roles, slow pipelines.","Champion: engaged candidate or hiring manager."]},{"heading":"Red flags and open questions","items":["Contract role, duration not stated.","No pay disclosed.","Hybrid versus remote unclear.","Department listed as Early Talent Recruiting in metadata; not a new-grad mention in the description."]}]},
  "seed-more-leap-20261217": {"role":"Business Development Representative, United States, remote. Open when checked on Dec 17, 2026 (Workable state: published; published Dec 15, 2026). High volume of outbound calls to prospective law firms, generating qualified leads and scheduling meetings for the Business Development team; LinkedIn/Sales Navigator outreach; weekly and monthly KPIs; attend events where needed; attend in-person sales training twice a year at the Jersey City office. Wants CRM/Salesforce experience and a specialist with professional services exposure (legal, financial, medical). Salary range $55k-$57k base + sales commission target. Uncapped commissions.","posting":{"label":"LEAP BDR posting (Workable)","href":"https://apply.workable.com/leap-legal-software/j/F7EC2BCE63"},"about":"LEAP calls itself the leading provider of legal practice productivity solutions, part of ATI, and says its software is used by more than 100,000 lawyers and staff in small and medium law firms, with more than 1,000 employees across seven countries. (LEAP posting)","product":"Legal practice management software for small and medium law firms: matter management, documents, accounting and integrations. (LEAP posting; LEAP press release)","icp":"Lawyers and staff at small and medium-sized law firms; typically the firm's partners or practice managers decide. Competitors include Clio, MyCase and ActionStep; Smokeball is in the same ATI portfolio. (LawSites ownership scorecard; ATI)","size":"More than 1,000 employees (LEAP posting). Owned by Australian Technology Innovators (ATI), a private group (search summary). Funding: not applicable/not found.","news":[{"text":"Jan 22, 2026: LEAP launched an integration with Lawmatics to streamline client data management for law firms.","src":{"label":"PR Newswire: LEAP and Lawmatics","href":"https://www.prnewswire.com/news-releases/leap-legal-software-launches-integration-with-lawmatics-to-streamline-client-data-management-for-law-firms-302668346.html"}}],"org":"BDRs feed the Business Development team with qualified meetings, measured on weekly and monthly KPIs. Quota numbers: not stated.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"This is remote in the US, which is easiest for you from Redondo Beach. It is phone-heavy outbound calling to small business owners, close to the outbound B2B account acquisition you did as CEO of ABQ Maintenance, and you ran a small business yourself, so you understand owner-operators. The posting wants professional services exposure, which you can speak to through B2B client work.","questions":["What is the commission target and typical OTE, and what is the meeting quota?","What share of BDRs hit quota, and how long is ramp?","Are regional events frequent, and who covers travel costs?","What is the promotion path from BDR to the Business Development team?"],"pitch":"I spent about 20 years as founder and CEO of ABQ Maintenance, winning B2B accounts through outbound outreach and managing client relationships. I know how owners of small businesses think about time and cost, which matters when calling law firms. I like phone-driven, KPI-based work and bring organized follow-up from my master's in project management.","sources":[{"label":"LEAP BDR posting (Workable)","href":"https://apply.workable.com/leap-legal-software/j/F7EC2BCE63"},{"label":"PR Newswire: LEAP Lawmatics integration","href":"https://www.prnewswire.com/news-releases/leap-legal-software-launches-integration-with-lawmatics-to-streamline-client-data-management-for-law-firms-302668346.html"},{"label":"ATI: About","href":"https://ati-global.com/about/"},{"label":"Glassdoor: LEAP reviews","href":"https://www.glassdoor.com/Reviews/LEAP-Legal-Software-Reviews-E405928.htm"},{"label":"LawSites: law practice management ownership","href":"https://www.lawnext.com/2024/09/the-shrinking-ownership-of-law-practice-management-technology-part-2-of-4-a-scorecard-of-who-owns-what.html"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Remote, United States. (Workable)","$55k-$57k base + sales commission target; uncapped commissions. (LEAP posting)","In-person sales training twice a year in Jersey City; regional events as needed.","Benefits listed: medical, dental, vision, 401k match, flexible PTO, company shares opportunity."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 4.0/5 from 449 reviews, 76% recommend; some reviews cite slow salary growth (search snippet). (Glassdoor)","Layoffs: not found in sources checked."]},{"heading":"Talking points for your application","items":["Outbound B2B account acquisition over two decades as founder and CEO.","Small-business owner perspective for talking with law firm partners.","KPI discipline and Salesforce-style pipeline tracking."]},{"heading":"Sample 30-second cold-call opener to a small law firm partner","text":"\"Hi [Name], this is Bret with LEAP Legal Software. I'll be brief. We help small and medium law firms run matters, documents and billing in one system, and more than 100,000 lawyers and staff use LEAP. The reason for my call: many firms tell us admin work eats into billable time. How are you managing matters and documents at your firm today?\""},{"heading":"MEDDIC sketch for a typical LEAP prospect (suggested, not sourced)","items":["Metrics: billable hours lost to admin, time to open matters, collection speed.","Economic buyer: managing partner or firm owner.","Decision criteria: ease of use, legal-specific features, integrations, price, data migration.","Decision process: demo, partner discussion, contract terms.","Identify pain: scattered tools, manual documents, billing delays.","Champion: office manager or tech-minded partner."]},{"heading":"Red flags and open questions","items":["Base pay modest; commission target not stated.","High-volume calling culture ('relentlessly competitive').","Travel to Jersey City twice a year and regional events."]}]},
  "seed-more-evernest-20261217": {"role":"Sales Development Representative, United States, remote, full-time, inbound. Open when checked on Dec 17, 2026 (Lever page live). First human point of contact for new inbound leads: respond within 60 seconds, lightly qualify, warm transfer or schedule with a Business Development Manager, keep CRM hygiene and follow-up cadence. Be client-ready within 30 days. Entry-level compensation: base $21.50-$24.00/hr, OTE $60,000-$70,000 with incentives eligible after 90 days; pay growth to $70,000-$80,000 OTE after KPIs and obtaining a real estate license.","posting":{"label":"Evernest SDR posting (Lever)","href":"https://jobs.lever.co/evernest/68a237fc-14ed-4bd0-bf48-d64aa28692d3"},"about":"Evernest is a full-service real estate and property management company operating in 50+ markets and managing over 12,000 homes, with a goal of 250,000 homes by 2030. Founder/CEO Matthew Whitaker (per his LinkedIn headline in search results). (Evernest posting)","product":"Property management for rental home owners: leasing, rent collection, maintenance and communication. (Evernest posting)","icp":"Rental property owners (inbound leads) who want management. Competitors in single-family rental management include Mynd and Darwin Homes. (search summary)","size":"Privately held; LL Funds invested $15 million alongside the Poplar Homes acquisition (HousingWire). Employee count: not found.","news":[{"text":"Jul 31, 2026: KKR moved management of Avenue One homes in-house; Evernest managed about 3,500 of roughly 10,000 affected homes.","src":{"label":"Peter Lohmann blog","href":"https://www.peterlohmann.com/blog/institutional-sfr-property-management-risk"}},{"text":"Aug 1, 2026: a former corporate controller posted that Evernest went through a major reduction in force.","src":{"label":"LinkedIn: former controller post","href":"https://www.linkedin.com/feed/update/urn:li:activity:7489429911003222016"}},{"text":"Feb 19, 2026: Evernest expanded Second Nature's group-rate internet nationwide.","src":{"label":"Evernest newsroom","href":"https://www.evernest.co/evernest-newsroom/evernest-expands-second-natures-group-rate-internet-nationwide"}}],"org":"SDRs handle inbound leads and hand off to Business Development Managers. Speed-to-lead within 60 seconds is a key measure. Quota: not stated.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Remote US suits you. You are confident on the phone and ran client relationships as CEO of ABQ Maintenance, which helps with property owners. But the role is inbound and labeled entry-level, with hourly pay, so it uses less of your outbound experience.","questions":["How did the August 2026 reduction in force affect the sales development team?","What are the KPIs and incentives behind the $60,000-$70,000 OTE?","Is a real estate license required, and who pays for it?","What are the coverage hours, and is there a path to BDM?"],"pitch":"I ran ABQ Maintenance as founder and CEO for about 20 years, handling client relationships and outbound sales. I'm comfortable on the phone, respond quickly, and keep organized records, which fits a speed-to-lead role. My master's in project management supports consistent follow-up and CRM accuracy.","sources":[{"label":"Evernest SDR posting (Lever)","href":"https://jobs.lever.co/evernest/68a237fc-14ed-4bd0-bf48-d64aa28692d3"},{"label":"Peter Lohmann: KKR insourcing","href":"https://www.peterlohmann.com/blog/institutional-sfr-property-management-risk"},{"label":"LinkedIn: Evernest reduction in force","href":"https://www.linkedin.com/feed/update/urn:li:activity:7489429911003222016"},{"label":"Evernest newsroom: Second Nature","href":"https://www.evernest.co/evernest-newsroom/evernest-expands-second-natures-group-rate-internet-nationwide"},{"label":"Glassdoor: Evernest reviews","href":"https://www.glassdoor.com/Reviews/Evernest-Reviews-E5293956.htm"},{"label":"HousingWire: Evernest Poplar Homes and funding","href":"https://www.housingwire.com/articles/evernest-acquires-poplar-homes-15-million-ll-funds/"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Remote, United States. (Lever)","Base $21.50-$24.00/hr; OTE $60,000-$70,000; after KPIs and a real estate license, OTE $70,000-$80,000 and +$2.50/hr. (Lever)"]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.3/5 from 54 reviews, 45% recommend (search snippet). (Glassdoor)","Major reduction in force in Aug 2026 after losing a large institutional portfolio. (LinkedIn; Peter Lohmann)"]},{"heading":"Talking points for your application","items":["Client-facing phone skills and relationship building from running a services business.","Reliability and process discipline from your MSPM."]},{"heading":"Sample 30-second cold-call opener to an inbound rental property owner","text":"\"Hi [Name], this is Bret with Evernest, returning your inquiry about property management. Thanks for reaching out. I'd love to learn a bit about your rental property and what you're hoping for, so I can connect you with the right local manager. Do you have two minutes?\""},{"heading":"MEDDIC sketch for a typical Evernest prospect (suggested, not sourced)","items":["Metrics: vacancy days, rent collected, maintenance costs.","Economic buyer: property owner.","Decision criteria: management fee, tenant quality, responsiveness, local coverage.","Decision process: inquiry, BDM consultation, agreement.","Identify pain: problem tenants, vacancies, time spent self-managing.","Champion: owner ready to outsource."]},{"heading":"Red flags and open questions","items":["August 2026 layoffs and lost portfolio.","Entry-level hourly pay; inbound rather than outbound.","Real estate license linked to pay growth."]}]},
  "seed-more-socket-20261217": {"role":"Sales Development Representative, Go-to-Market, Sales Development team, full time, United States (Remote). Listed on Ashby's job board when checked on Dec 17, 2026; published Dec 14, 2026 (UTC). SDRs are the first point of contact for new business prospects, engage prospects to create leads and sales openings, work with the sales team on industry-specific outreach, present the product, and research new leads. Requirements: 1+ years of sales experience, preferably an SDR role in the security industry; strong communication; self-motivated and driven to achieve sales targets; CRM experience. Nice to have: open source or software development knowledge, familiarity with Socket, fast-growing startup experience. Interview process: talent team phone screen, hiring manager, mock and peer interview, Head of Sales, debrief, final call with the founder, references.","posting":{"label":"Socket SDR posting (Ashby)","href":"https://jobs.ashbyhq.com/socket/0b13de87-8bab-4d0b-8670-c45cd04c2243"},"about":"Socket helps developers and security teams find, audit and manage open source code safely, and says thousands of organizations use it. Founded in 2020 by Feross Aboukhadijeh, it is headquartered in San Francisco and remote-first, with quarterly team off-sites. (Socket posting)","product":"Software supply chain security: Socket analyzes the behavior of open source dependencies before they enter a codebase to catch malicious packages and supply chain risk, combining AI-assisted analysis with human verification. (Series C release)","icp":"Software and security teams at startups to large enterprises. Named customers include Anthropic, xAI, Replit, Cursor, Figma, Vercel, Gusto and Fortune 100 companies in financial services and media. (Series C release) Socket publishes comparisons against Snyk and Dependabot. (Socket)","size":"Venture-backed; $60M Series C at a $1B valuation on May 20, 2026, led by Thrive Capital, with a16z, Abstract Ventures and Capital One Ventures. RepVue lists about 121 employees. (Series C release; RepVue)","news":[{"text":"May 20, 2026: Socket raised a $60M Series C at a $1B valuation led by Thrive Capital; it said the Axios package compromise led more than 2,000 organizations to onboard within 24 hours.","src":{"label":"Socket: $60M Series C press release (May 20, 2026)","href":"https://www.socket.dev/blog/socket-raises-60m-series-c-press-release"}}],"org":"SDRs work with the sales team on outreach strategies and are the first contact for new prospects. A LinkedIn post by a Socket SDR recruiter about 9 months ago described the SDR job as fully remote with lots of cold calling. Quota: not stated in the posting.","people":"A LinkedIn post by Nick Hurley said he was hiring SDRs and an SDR Manager at Socket (about 9 months before this check; his current title not confirmed). (LinkedIn)","pmFit":"Remote US suits you from Redondo Beach. You have far more than the 1+ years of sales asked: as CEO and founder of ABQ Maintenance (1999-2020) you did outbound B2B account acquisition with Fortune 500 national accounts. The security-industry preference is a gap, so lead with your business-owner experience selling to large accounts. You have built agentic AI systems at Coficube, which helps you talk with engineering and security teams about AI-driven code and supply chain risk.","questions":["What is the SDR quota for meetings or qualified opportunities, and what share of SDRs hit it?","How much of the $94K on-target earnings is base versus commission?","Is security-industry SDR experience required, or will B2B sales experience count?","What does the mock interview involve, and who is the SDR manager?"],"pitch":"I ran ABQ Maintenance as founder and CEO for about 20 years, winning B2B accounts through outbound outreach, including Fortune 500 national accounts, and running full-cycle recruiting and training. I have a master's in project management, so I plan outreach with targets and tracked numbers, and I practice cold calls with MEDDIC. I've also built agentic AI systems, so I understand the teams adopting AI coding tools that Socket helps secure.","sources":[{"label":"Socket SDR posting (Ashby)","href":"https://jobs.ashbyhq.com/socket/0b13de87-8bab-4d0b-8670-c45cd04c2243"},{"label":"Socket: $60M Series C press release (May 20, 2026)","href":"https://www.socket.dev/blog/socket-raises-60m-series-c-press-release"},{"label":"Glassdoor: Socket overview","href":"https://www.glassdoor.com/Overview/Working-at-Socket-EI_IE2449176.11,17.htm"},{"label":"RepVue: Socket","href":"https://www.repvue.com/companies/socket-dev"},{"label":"LinkedIn: Nick Hurley post, hiring SDRs and an SDR Manager at Socket","href":"https://www.linkedin.com/posts/nick-hurley-7332b6156_were-hiring-sdrs-and-an-sdr-manager-at-activity-7431013164781043712-OYgx"},{"label":"Socket: Socket vs Snyk comparison","href":"https://socket.dev/compare/socket-vs-snyk"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Remote, United States. (Ashby)","On-target earnings $94K, plus equity and commission. Base versus variable split not stated. (Ashby)","Benefits listed: health coverage, flexible time off and winter shutdown, parental leave, remote-first with quarterly off-sites. (Ashby)"]},{"heading":"Signals: ratings, layoffs, growth","items":["RepVue: score 97.74, 98th percentile of companies on RepVue, from 32 ratings; inbound lead flow 96th percentile in software; most categories trending down over 6 months. (RepVue)","Glassdoor: 4.9/5 from 7 reviews, 100% would recommend. (Glassdoor)","Growth: $1B valuation Series C in May 2026. No layoffs found. (Series C release)"]},{"heading":"Talking points for your application","items":["Two decades of outbound B2B selling to national accounts, including Fortune 500 clients, as CEO of ABQ Maintenance.","Self-starter who sets targets and tracks them, matching the posting's drive to achieve sales targets.","Hands-on agentic AI builder, relevant to a product sold into teams using AI coding tools."]},{"heading":"Sample 30-second cold-call opener to a security or engineering leader","text":"\"Hi [Name], this is Bret Kuhne with Socket. I'll be brief. We help engineering and security teams catch malicious open source packages before they reach production, and customers include Anthropic, Figma and Vercel. The reason for my call: with AI tools writing more code, teams are pulling in more dependencies than anyone can review by hand. How is your team checking new open source packages today?\""},{"heading":"MEDDIC sketch for a typical Socket prospect (suggested, not sourced)","items":["Metrics: time spent triaging dependency alerts, number of malicious or risky packages blocked, developer time lost to security reviews.","Economic buyer: CISO, VP of Engineering or head of application security.","Decision criteria: detection of novel malicious packages, developer workflow fit (GitHub, CI), false positive rate, price.","Decision process: security or platform team trial, then security leadership and procurement approval.","Identify pain: supply chain attacks through dependencies, alert noise from known-vulnerability scanners, AI-generated code adding dependencies.","Champion: application security engineer or platform lead."]},{"heading":"Red flags and open questions","items":["Prefers SDR experience in the security industry, which you don't list.","Long interview loop ending with the founder and references. (Ashby)","A Glassdoor review called it a grind culture while praising flexibility. (Glassdoor)","Open questions: quota, base/commission split, promotion path."]}]},
  "seed-more-mapbox-20261217": {"role":"Sales Development Representative, Customer Engagement, Account Management team, full time, remote (Mapbox US). Listed on Ashby's job board when checked on Dec 17, 2026; published Dec 11, 2026 (UTC). SDRs prospect inbound and outbound using email, dialer, LinkedIn and AI-driven intent signals, use AI to personalize outreach, experiment with AI tools and automation, qualify leads, book meetings for the sales team, keep Salesforce current, and meet weekly and monthly KPIs for leads, meetings and opportunities. Requirements: 1+ years in sales development, business development or similar, ideally SaaS or tech; cold outreach by email, phone and social; CRM and tools such as Apollo, Outreach, Gong or LinkedIn Sales Navigator; baseline understanding of AI tools; bachelor's degree or equivalent work experience.","posting":{"label":"Mapbox SDR posting (Ashby)","href":"https://jobs.ashbyhq.com/mapbox/d150976a-219c-4370-8c23-3e82942f3eed"},"about":"Mapbox is a real-time location platform and says more than 4 million registered developers use it. It says nearly 40 percent of Fortune 500 companies have chosen Mapbox. (Mapbox posting; Series E release)","product":"Maps, navigation, search and location data delivered as applications, data, SDKs and APIs for mobile apps, logistics, automotive and business intelligence; in 2026 it launched an agentic mapping engine and location services for AI applications and agents. (Mapbox posting; Mapbox AI release)","icp":"Developers and product teams at companies building location-aware apps, plus automotive, logistics and delivery businesses. Named customers include Toyota, General Motors, BMW, The Weather Company and Instacart. (Series E release; BMW release) Alternatives commonly compared include Google Maps Platform, HERE and TomTom. (Bluenose Analytics)","size":"Private, venture-backed. $280M Series E led by SoftBank on Sep 19, 2023. RepVue lists about 970 employees. (Series E release; RepVue)","news":[{"text":"Oct 14, 2026: Mapbox said its 3D Live Navigation powers BMW Maps in Neue Klasse vehicles.","src":{"label":"Mapbox: 3D Live Navigation in BMW Neue Klasse (Oct 14, 2026)","href":"https://www.mapbox.com/press-releases/mapbox-launches-3d-live-navigation-in-neue-klasse-bmw-vehicles"}},{"text":"Sep 17, 2026: Mapbox introduced location infrastructure for AI, including an agentic mapping engine and a public preview of its Places API.","src":{"label":"Mapbox: Location Infrastructure for AI (Sep 17, 2026)","href":"https://www.mapbox.com/press-releases/mapbox-announces-location-infrastructure-for-ai"}},{"text":"Jan 12, 2023: Mapbox cut about 64 employees in Washington, D.C.; an earlier round was reported in April 2020.","src":{"label":"LayoffCheck: Mapbox layoffs","href":"https://layoffcheck.com/companies/mapbox"}}],"org":"SDRs work with Account Executives and a Manager of SDRs, and handle both inbound and outbound leads. KPIs are weekly and monthly for leads generated, meetings booked and opportunities created; exact quotas not stated.","people":"A RocketReach search result lists Paul Rosa as Senior Manager, Sales Development at Mapbox; not confirmed on a profile.","pmFit":"Remote US works well from Redondo Beach, and the base range is the highest in this batch. You exceed the 1+ year bar through outbound B2B account acquisition with Fortune 500 national accounts as CEO of ABQ Maintenance (1999-2020). The posting wants SDRs who use AI tools to personalize outreach and automate tasks, and you have built agentic AI systems at Coficube, which is a direct talking point.","questions":["What are the weekly and monthly SDR KPIs, and what share of SDRs hit them?","How is the $106,250-$143,750 base paired with variable pay?","Which segments do SDRs cover: developers, automotive, logistics or enterprise?","How has the SDR team changed since the 2023 layoffs?"],"pitch":"I spent about 20 years as founder and CEO of ABQ Maintenance, doing outbound B2B selling to national accounts, including Fortune 500 clients. I have a master's in project management and run outreach as a plan with targets and tracked KPIs. Recently I've built agentic AI systems, so I'm comfortable using AI tools to research accounts and personalize outreach, which this role emphasizes.","sources":[{"label":"Mapbox SDR posting (Ashby)","href":"https://jobs.ashbyhq.com/mapbox/d150976a-219c-4370-8c23-3e82942f3eed"},{"label":"Mapbox: $280M Series E (Sep 19, 2023)","href":"https://www.mapbox.com/blog/mapbox-announces-series-e-funding"},{"label":"Mapbox: 3D Live Navigation in BMW Neue Klasse (Oct 14, 2026)","href":"https://www.mapbox.com/press-releases/mapbox-launches-3d-live-navigation-in-neue-klasse-bmw-vehicles"},{"label":"Mapbox: Location Infrastructure for AI (Sep 17, 2026)","href":"https://www.mapbox.com/press-releases/mapbox-announces-location-infrastructure-for-ai"},{"label":"Glassdoor: Mapbox overview","href":"https://www.glassdoor.com/Overview/Working-at-Mapbox-EI_IE870890.11,17.htm"},{"label":"RepVue: Mapbox","href":"https://www.repvue.com/companies/Mapbox"},{"label":"LayoffCheck: Mapbox layoffs","href":"https://layoffcheck.com/companies/mapbox"},{"label":"Scoutify: Mapbox careers (Dec 2026)","href":"https://scoutify.com/companies/mapbox/"},{"label":"Bluenose Analytics: Mapbox alternatives 2026","href":"https://www.bluenoseanalytics.com/blog/mapbox-alternatives/"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Remote, United States; benefits mention hybrid/remote options. (Ashby)","Annual base $106,250-$143,750 for most US locations, 5% to 10% higher in higher-cost US locations. Commission not stated. (Ashby)","Mapbox says it uses AI-assisted tools in recruiting, with decisions made by people. (Ashby)"]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.4/5 from 316 ratings, 55% would recommend, 49% approve of the CEO. (Glassdoor)","RepVue: score 76.88, 47th percentile overall, from 65 ratings; culture and leadership 25th percentile, training 35th percentile; all categories trending down over 6 months. (RepVue)","Layoffs: about 64 employees in Jan 2023 and a round in April 2020. (LayoffCheck)"]},{"heading":"Talking points for your application","items":["Outbound B2B account acquisition with Fortune 500 national accounts as CEO of ABQ Maintenance.","AI-forward prospecting: you build agentic AI systems, matching the role's AI outreach and automation focus.","KPI discipline backed by your MSPM: weekly and monthly targets tracked in Salesforce."]},{"heading":"Sample 30-second cold-call opener to a product or engineering leader","text":"\"Hi [Name], this is Bret Kuhne with Mapbox. I'll be brief. We provide maps, navigation and location data that companies like BMW and Instacart build into their products, and we just launched location services for AI apps and agents. The reason for my call: teams adding maps or location features often find the costs and limits of their current provider add up as usage grows. How are you handling maps and location data in your product today?\""},{"heading":"MEDDIC sketch for a typical Mapbox prospect (suggested, not sourced)","items":["Metrics: map load and usage costs, delivery or routing efficiency, user engagement with maps.","Economic buyer: VP of Product, CTO or head of engineering; for automotive, a program or platform leader.","Decision criteria: map quality and freshness, customization, pricing by usage, privacy, SDK support.","Decision process: developer evaluation or proof of concept, then product and procurement approval.","Identify pain: high mapping costs, limited styling or data control, poor routing for logistics.","Champion: lead developer or product manager who owns the map experience."]},{"heading":"Red flags and open questions","items":["Culture and leadership rated low on RepVue; Glassdoor reviews mention micromanagement and a chaotic environment (review titles).","Past layoffs in 2020 and 2023.","Open questions: quota, variable pay, segment assignment."]}]},
  "seed-more-versa-pnw-20261217": {"role":"Business Development Representative (BDR/SDR) - Pacific NW/Rockies, Sales, full time, remote. Workable listing published and state published when checked on Dec 17, 2026; published Dec 4, 2026. BDRs partner with an AE on target accounts, do high-volume outbound cold calls to network and security professionals at enterprise companies, qualify prospects, set meetings with decision makers, educate prospects on Versa's SASE, SD-WAN and SSE solutions, and track activity in Salesforce. Qualifications: clear track record of overachievement in college or career; bachelor's degree; coachable; strong communication. Location: United States, Pacific or Mountain time zone; must be authorized to work in the US.","posting":{"label":"Versa Networks BDR/SDR Pacific NW/Rockies posting (Workable)","href":"https://apply.workable.com/versa-networks/j/BF4346C1AF"},"about":"Versa Networks sells secure networking and security, and describes its mission as secure anywhere, anytime access to anything. It says it was founded by industry veterans, is backed by premier venture capital firms, and is positioning itself for a future IPO. Headquarters Santa Clara, CA. (Versa posting; RepVue)","product":"Secure SD-WAN, SSE (Secure Service Edge), SASE (Secure Access Service Edge) and next-generation managed services, delivered through the VersaONE Universal SASE Platform. (Versa posting; Versa release)","icp":"Enterprises and service providers connecting and securing branches, remote workers and applications. The posting targets network and security professionals at enterprise companies. Versa compares itself with Palo Alto Networks. (Versa posting; Versa)","size":"Private. Raised $120M led by BlackRock in Oct 2022 while eyeing an IPO (Reuters headline). RepVue lists about 891 employees. (Reuters; RepVue)","news":[{"text":"Feb 26, 2026: Versa announced general availability of Sovereign SASE-as-a-Service for data and control within a region's jurisdiction.","src":{"label":"Versa: Sovereign SASE-as-a-Service (Feb 26, 2026)","href":"https://versa-networks.com/news/2026/versa-introduces-worlds-first-sovereign-sase-as-a-service/"}},{"text":"Feb 10, 2026: Versa announced AI-driven enhancements across its VersaONE Universal SASE Platform.","src":{"label":"Versa: VersaONE AI-ready release (Feb 10, 2026)","href":"https://versa-networks.com/news/2026/versa-delivers-security-and-networking-innovations-for-the-ai-ready-enterprise/"}},{"text":"Oct 27, 2022: Versa raised $120 million led by BlackRock, eyeing an IPO.","src":{"label":"Reuters: Versa raises $120M led by BlackRock (Oct 27, 2022)","href":"https://www.reuters.com/markets/us/versa-networks-raises-120-million-led-by-blackrock-eyeing-ipo-2022-10-27/"}}],"org":"BDRs work with an assigned AE on a territory and fill the pipeline through cold calling supported by LinkedIn and email. Quota: not stated in the posting.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Remote in Pacific time suits you from Redondo Beach, but the territory is Pacific NW/Rockies, so ask whether that matters for hours or travel. The posting asks for overachievement in college or career; your 20 years running ABQ Maintenance, with outbound B2B account acquisition with Fortune 500 national accounts, fits that. Your MSPM in project management shows territory planning discipline, and you practice cold calls with MEDDIC, which suits high-volume enterprise calling.","questions":["Does the Pacific NW/Rockies territory affect working hours, travel or account lists for someone in Southern California?","What is the BDR meeting quota, and what share of BDRs hit it?","Is the $60,000-$90,000 range base or OTE, and how is commission paid?","Does my MSPM meet the bachelor's degree requirement?"],"pitch":"I founded and ran ABQ Maintenance for about 20 years, winning B2B accounts through outbound outreach, including Fortune 500 national accounts. I'm comfortable on the phone and practice cold calls using MEDDIC to qualify pain, buyers and decision process. I also hold a master's in project management, which helps me plan a territory and keep Salesforce accurate.","sources":[{"label":"Versa Networks BDR/SDR Pacific NW/Rockies posting (Workable)","href":"https://apply.workable.com/versa-networks/j/BF4346C1AF"},{"label":"Versa: VersaONE AI-ready release (Feb 10, 2026)","href":"https://versa-networks.com/news/2026/versa-delivers-security-and-networking-innovations-for-the-ai-ready-enterprise/"},{"label":"Versa: Sovereign SASE-as-a-Service (Feb 26, 2026)","href":"https://versa-networks.com/news/2026/versa-introduces-worlds-first-sovereign-sase-as-a-service/"},{"label":"Reuters: Versa raises $120M led by BlackRock (Oct 27, 2022)","href":"https://www.reuters.com/markets/us/versa-networks-raises-120-million-led-by-blackrock-eyeing-ipo-2022-10-27/"},{"label":"Glassdoor: Versa Networks overview","href":"https://www.glassdoor.co.uk/Overview/Working-at-Versa-Networks-EI_IE920407.11,25.htm"},{"label":"RepVue: Versa Networks","href":"https://www.repvue.com/companies/VersaNetworks"},{"label":"Versa: Versa versus Palo Alto Networks","href":"https://versa-networks.com/versa-vs-palo-alto-networks/"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Remote, United States, Pacific or Mountain time zone. (Workable)","Pay range at start for California, Washington or New York City: $60,000 to $90,000; base or OTE not stated. Incentives and pre-IPO equity mentioned in benefits. (Workable)","Territory: Pacific NW/Rockies, not the LA area. (Workable)"]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.8/5 from 208 ratings, 55% would recommend, 92% approve of the CEO. (Glassdoor)","RepVue: score 79.60, from 53 ratings; base compensation 92nd percentile in its industry; inbound lead flow 30th percentile; all categories trending down over 6 months. (RepVue)","Layoffs: not found in sources checked on Dec 17, 2026."]},{"heading":"Talking points for your application","items":["Track record of building a business through outbound B2B selling to national accounts, including Fortune 500 clients.","Persistence on high-volume cold calls, practiced with MEDDIC.","Organized territory and pipeline management backed by your MSPM."]},{"heading":"Sample 30-second cold-call opener to a network or security leader","text":"\"Hi [Name], this is Bret Kuhne with Versa Networks. I'll be brief. We help enterprises connect and secure branches, remote users and cloud applications on one SASE platform, combining SD-WAN and security. The reason for my call: many network teams tell us they're juggling separate networking and security tools across sites, which adds cost and complexity. How are you handling secure connectivity across your locations today?\""},{"heading":"MEDDIC sketch for a typical Versa prospect (suggested, not sourced)","items":["Metrics: network and security tooling costs, site outages, time to bring new branches online.","Economic buyer: CIO, CISO or VP of network infrastructure.","Decision criteria: unified networking and security, performance, security features, managed service options, price.","Decision process: technical evaluation or proof of concept, security review, procurement; sometimes through a service provider.","Identify pain: aging MPLS or firewall setups, tool sprawl, remote-work security gaps.","Champion: network or security architect."]},{"heading":"Red flags and open questions","items":["Territory is Pacific NW/Rockies rather than Southern California.","Bachelor's degree required; confirm your MSPM qualifies.","Low inbound lead flow rating on RepVue means mostly self-sourced outreach.","Open questions: quota, base versus OTE, territory expectations."]}]},
  "seed-more-netwrix-20261217": {"role":"BDR I - East, Sales, Remote (United States). The Rippling posting loaded when checked on Dec 17, 2026; created Dec 10, 2026 (PT). Employment type listed as hourly, full-time. BDRs start the sales cycle by qualifying companies, partner with AEs and account managers, meet activity KPIs (dials, calls, follow-ups, emails, meetings), research and maintain target account lists, and log activity in the CRM. Qualifications: minimum one year in a related field preferred (sales or SaaS); Microsoft Office; strong communication; self-driven and competitive.","posting":{"label":"Netwrix BDR I - East posting (Rippling)","href":"https://ats.rippling.com/netwrix-corporation/jobs/94b2f75c-179c-43dd-9727-73907fb12a6a"},"about":"Netwrix says its mission is to revolutionize data security by placing identity at the core. Its solutions are used by security professionals at more than 13,500 organizations in over 100 countries. It is backed by private equity firms TA Associates and Centerbridge Partners and is remote-first. Headquarters Frisco, TX. (Netwrix posting; Netwrix news)","product":"Data and identity security through the 1Secure platform, including data access governance, and in 2026 identity security for AI agents. (Netwrix posting; Netwrix news)","icp":"Security and IT professionals at organizations protecting sensitive data, including mid-sized organizations. Netwrix sells through partners and MSPs as well as direct. Competitors include Varonis, per Netwrix's own alternatives article. (Netwrix posting; Netwrix)","size":"Private equity-backed (TA Associates and Centerbridge Partners). The posting says over 900 employees; RepVue lists about 763. (Netwrix posting; RepVue)","news":[{"text":"Dec 7, 2026: Netwrix announced agentic AI security with 1Secure at the Gartner Identity & Access Management Summit.","src":{"label":"Netwrix: News","href":"https://netwrix.com/en/resources/news/"}},{"text":"Nov 9, 2026: Netwrix appointed former Google executive Tony Orlando as Chief Revenue Officer to lead its global revenue organization.","src":{"label":"PR Newswire: Netwrix appoints Tony Orlando as CRO (Nov 9, 2026)","href":"https://www.prnewswire.com/news-releases/netwrix-appoints-former-google-executive-tony-orlando-as-chief-revenue-officer-302932371.html"}},{"text":"A LinkedIn post by a former employee says they were impacted by a workforce reduction at Netwrix; date and scale not confirmed.","src":{"label":"LinkedIn: employee post about a Netwrix workforce reduction","href":"https://www.linkedin.com/posts/jasonvalls_opentowork-cybersecurity-securityleadership-activity-7511854745805021184-GJO2"}}],"org":"BDRs pass qualified opportunities to field reps and are measured on activity KPIs. Quota: not stated.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Remote US is convenient from Redondo Beach, but an East territory likely means calling Eastern accounts early in Pacific time. The one-year preference is easy for you: you did outbound B2B account acquisition with Fortune 500 national accounts as CEO of ABQ Maintenance (1999-2020). Netwrix is adding agentic AI security, and you have built agentic AI systems at Coficube, which gives you a relevant angle.","questions":["What hours are expected for an East territory BDR working from Pacific time?","What is the hourly pay and commission plan, and what is the meeting quota?","What share of BDRs hit quota last quarter?","How has the BDR team changed under the new CRO or any workforce reduction?"],"pitch":"I ran ABQ Maintenance as founder and CEO for about 20 years, doing outbound B2B selling to national accounts, including Fortune 500 clients, and leading recruiting and training. I have a master's in project management and keep activity and pipeline organized in a CRM. I've also built agentic AI systems, which helps me understand the AI-agent security problems Netwrix now addresses.","sources":[{"label":"Netwrix BDR I - East posting (Rippling)","href":"https://ats.rippling.com/netwrix-corporation/jobs/94b2f75c-179c-43dd-9727-73907fb12a6a"},{"label":"PR Newswire: Netwrix appoints Tony Orlando as CRO (Nov 9, 2026)","href":"https://www.prnewswire.com/news-releases/netwrix-appoints-former-google-executive-tony-orlando-as-chief-revenue-officer-302932371.html"},{"label":"Netwrix: News","href":"https://netwrix.com/en/resources/news/"},{"label":"Glassdoor: Netwrix reviews","href":"https://www.glassdoor.co.uk/Reviews/Netwrix-Reviews-E475526.htm"},{"label":"RepVue: Netwrix","href":"https://www.repvue.com/companies/Netwrix"},{"label":"LinkedIn: employee post about a Netwrix workforce reduction","href":"https://www.linkedin.com/posts/jasonvalls_opentowork-cybersecurity-securityleadership-activity-7511854745805021184-GJO2"},{"label":"Netwrix: Varonis alternatives","href":"https://netwrix.com/en/resources/blog/varonis-alternatives/"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Remote (United States); title says East, so the territory is likely Eastern accounts. (Rippling)","No salary listed; the posting data lists the role as hourly, full-time. The application asks for your desired salary range. (Rippling)","RepVue SDR benchmark for companies like Netwrix: base up to $55,000, OTE up to $80,000 (industry comparison figures, not Netwrix-specific medians). (RepVue)"]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.0/5 from 213 reviews, 41% would recommend, 33% positive business outlook; Nov and Dec 2026 reviews criticize leadership. (Glassdoor)","RepVue: score 73.38, 32nd percentile overall, from 123 ratings; base and incentive compensation in the 23rd-24th percentile; trending down. (RepVue)","A former employee posted on LinkedIn about being affected by a Netwrix workforce reduction. (LinkedIn)"]},{"heading":"Talking points for your application","items":["Outbound B2B selling to national accounts, including Fortune 500 clients, as CEO of ABQ Maintenance.","Activity discipline: dials, follow-ups and CRM hygiene tracked against KPIs.","Agentic AI experience, relevant to Netwrix's AI-agent security messaging."]},{"heading":"Sample 30-second cold-call opener to a security or IT leader","text":"\"Hi [Name], this is Bret Kuhne with Netwrix. I'll be brief. We help security teams see who has access to sensitive data and control it, across identity and data, and more than 13,500 organizations use our solutions. The reason for my call: as companies roll out AI agents, many teams aren't sure which sensitive data those agents can reach. How are you keeping track of access to sensitive data today?\""},{"heading":"MEDDIC sketch for a typical Netwrix prospect (suggested, not sourced)","items":["Metrics: audit findings, time spent on access reviews, incidents involving sensitive data.","Economic buyer: CISO, CIO or IT director.","Decision criteria: coverage across Microsoft and hybrid environments, ease of deployment, compliance reporting, price.","Decision process: trial or evaluation by IT/security, then leadership approval; often via a partner or MSP.","Identify pain: over-permissioned users, failed audits, unknown AI agent access.","Champion: security or systems administrator who runs audits."]},{"heading":"Red flags and open questions","items":["East territory may mean early morning calls from Pacific time.","Pay not listed.","Weak and declining ratings; reports of a workforce reduction.","Open questions: pay, quota, hours."]}]},
  "seed-more-netgear-20261217": {"role":"Business Development Representative (BDR), Exium, Enterprise, Security team, contract, US Remote. Listed on Ashby's job board when checked on Dec 17, 2026; published Dec 15, 2026 (UTC). Contract length 6 months. The BDR runs high-volume outbound by phone, email and LinkedIn, books meetings for the Exium Sales Lead and Technical team, follows up with partners and schedules partner training, reviews and revives stale Salesforce opportunities, and contacts new trial customers. Required: comfort with high-volume cold calling, tenacity, organization, Salesforce or similar CRM. Preferred: 1-3 years in a BDR, SDR, inside sales or similar outbound role; networking, cybersecurity, SASE or cloud security familiarity; channel partner or MSP experience; bachelor's or equivalent experience.","posting":{"label":"NETGEAR BDR, Exium posting (Ashby)","href":"https://jobs.ashbyhq.com/netgear/cb48de30-f92e-46d2-8c1d-f0a8ebe9e5d5"},"about":"NETGEAR (NASDAQ: NTGR), based in San Jose, CA, makes networking products for home and business. It says it is transforming into a software-differentiated, Enterprise-led company. (NETGEAR Q3 release; RepVue)","product":"Exium is NETGEAR's secure networking platform for businesses and their partners. NETGEAR's Exium license adds cloud-delivered security such as web filtering, intrusion detection and SASE cloud security to its Pro Routers, managed in NETGEAR Insight. (NETGEAR posting; PR30SG release)","icp":"Small and mid-size businesses, lean IT teams, branch offices, and MSPs that manage customer networks. (PR30SG release; NETGEAR posting)","size":"Public company (NASDAQ: NTGR). Q3 2026 net revenue $167.3 million. (Q3 release)","news":[{"text":"Nov 4, 2026: NETGEAR reported Q3 2026 revenue of $167.3 million, down 9.3% year over year, citing supply constraints; Enterprise was over 54% of revenue.","src":{"label":"NETGEAR: Q3 2026 results (Nov 4, 2026)","href":"https://investor.netgear.com/releases/news-details/2026/NETGEAR-Reports-Third-Quarter-2026-Results/"}},{"text":"Oct 15, 2026: NETGEAR introduced the PR30SG gateway with cloud-delivered security powered by NETGEAR Exium, aimed at small offices and MSP-managed branches.","src":{"label":"NETGEAR: PR30SG gateway with Exium security (Oct 15, 2026)","href":"https://www.netgear.com/hub/pressroom/enterprise/pr30sg-gateway-pr/"}}],"org":"The BDR is described as the front door of the Exium sales motion and also supports partners and trials. Daily targets: 50 to 70 outbound dials and 25 or more prospects engaged; net new customers are the primary metric, at 20 per month.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Remote US works from Redondo Beach. You bring more outbound experience than the preferred 1-3 years: outbound B2B account acquisition with Fortune 500 national accounts as CEO of ABQ Maintenance (1999-2020), plus full-cycle recruiting and training, which relates to scheduling partner enablement. The contract and hourly pay are the main drawbacks for a career move.","questions":["Can the 6-month contract convert to a full-time role, and how often does that happen?","Is there commission on top of the $25-$35 hourly rate?","How is the 20 net new customers per month target attributed to the BDR, and is it being met?","Are benefits offered to contract BDRs?"],"pitch":"I founded and ran ABQ Maintenance for about 20 years, winning B2B accounts through outbound outreach, including Fortune 500 national accounts, and running recruiting and training. I'm comfortable with high-volume calling and follow-up, and I practice calls with MEDDIC. My master's in project management helps me keep many partner, trial and opportunity follow-ups organized in Salesforce.","sources":[{"label":"NETGEAR BDR, Exium posting (Ashby)","href":"https://jobs.ashbyhq.com/netgear/cb48de30-f92e-46d2-8c1d-f0a8ebe9e5d5"},{"label":"Built In: NETGEAR BDR, Exium","href":"https://builtin.com/job/business-development-representative-bdr-exium/13579720"},{"label":"NETGEAR: Q3 2026 results (Nov 4, 2026)","href":"https://investor.netgear.com/releases/news-details/2026/NETGEAR-Reports-Third-Quarter-2026-Results/"},{"label":"NETGEAR: PR30SG gateway with Exium security (Oct 15, 2026)","href":"https://www.netgear.com/hub/pressroom/enterprise/pr30sg-gateway-pr/"},{"label":"Glassdoor: NETGEAR overview","href":"https://www.glassdoor.co.uk/Overview/Working-at-NETGEAR-EI_IE12666.11,18.htm"},{"label":"RepVue: NETGEAR","href":"https://www.repvue.com/companies/NETGEARInc"},{"label":"SASE Solutions: Exium SASE vendor profile","href":"https://sasesolutions.co.uk/sase-vendors/exium-sase/"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["US Remote; 6-month contract. (Ashby)","$25-$35 per hour. Commission not stated. (Ashby)","At full-time hours, $25-$35 per hour works out to roughly $52,000-$72,800 a year before any commission (my calculation, assuming 2,080 hours)."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 3.3/5 from 322 ratings, 39% would recommend, 65% approve of the CEO. (Glassdoor)","RepVue: score 67.95 from only 3 ratings, trending down. (RepVue)","Q3 2026 revenue down 9.3% year over year; supply constraints expected to normalize by Q1 2027. (Q3 release)"]},{"heading":"Talking points for your application","items":["Two decades of outbound B2B selling and relationship follow-up as CEO of ABQ Maintenance.","Training experience from full-cycle recruiting and training, relevant to partner enablement.","Organized pipeline follow-up across many open conversations, backed by your MSPM."]},{"heading":"Sample 30-second cold-call opener to an MSP or small-business IT lead","text":"\"Hi [Name], this is Bret Kuhne with NETGEAR. I'll be brief. Our Exium platform puts networking and cloud-delivered security on one system, managed in NETGEAR Insight, and MSPs can manage multiple customer networks from one dashboard. The reason for my call: many small offices and MSPs tell us they want security at branch sites without sending a technician or adding a separate security stack. How are you securing your sites or your clients' sites today?\""},{"heading":"MEDDIC sketch for a typical Exium prospect (suggested, not sourced)","items":["Metrics: number of sites, technician visits, security incidents, cost of separate security tools.","Economic buyer: business owner, IT manager, or MSP owner.","Decision criteria: ease of setup, combined networking and security, multi-site management, price.","Decision process: trial, technical session, then purchase directly or through a partner.","Identify pain: lean IT staff, unsecured small sites, onsite setup costs.","Champion: IT generalist or MSP technician."]},{"heading":"Red flags and open questions","items":["6-month contract, hourly pay, no stated commission or benefits.","Primary success metric of 20 net new customers per month is high for a BDR; ask how it's measured.","Company revenue declined in Q3 2026.","Open questions: conversion to full-time, commission, benefits."]}]},
  "seed-more-therealreal-20261217": {"role":"Business Development Representative - West. The Workday posting returned HTTP 429 on repeated checks on Dec 17, 2026, so status is based on Built In, which showed it posted about 15 hours earlier and accepting applicants. Fully remote; West eligible states include California. BDRs are the first point of contact for leads interested in consigning, qualify marketing-generated leads, field inbound inquiries, nurture leads by phone, text and email, and pass qualified leads to the sales channel. Requirements: professional phone demeanor, organization, customer service, Salesforce/CRM comfort, full-time 40 hours, and one weekend day (Tuesday-Saturday or Sunday-Thursday). Preferred: luxury fashion familiarity, lead qualification experience. Built In labels it entry level.","posting":{"label":"The RealReal BDR - West posting (Workday)","href":"https://therealreal.wd1.myworkdayjobs.com/en-US/Careers/job/Business-Development-Representative---West_R13747"},"about":"The RealReal (Nasdaq: REAL) calls itself the world's largest online marketplace for authenticated, resale luxury goods, with 40 million members. Headquarters San Francisco. (Built In listing; Q3 release)","product":"Consignment and resale of authenticated luxury fashion, jewelry, watches, art and home goods, with free virtual appointments, in-home pickup, drop-off and direct shipping. (Built In listing)","icp":"This BDR role targets individual consignors (consumers) with luxury items to sell, not businesses. Competing luxury resale platforms include Fashionphile and Vestiaire Collective. (Built In listing; RetailBoss)","size":"Public company. RepVue lists about 2,652 employees. Q3 2026 revenue $206 million. (RepVue; Q3 release)","news":[{"text":"Oct 29, 2026: The RealReal reported record Q3 2026 results, with GMV up 23% and revenue up 19% year over year, and raised its full-year outlook.","src":{"label":"The RealReal: Q3 2026 results (Oct 29, 2026)","href":"https://investor.therealreal.com/news/news-details/2026/THE-REALREAL-ANNOUNCES-THIRD-QUARTER-2026-RESULTS/default.aspx"}}],"org":"BDRs qualify marketing-generated and inbound consignor leads and hand them to the sales channel. Quota not stated beyond $800/month commission at target.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Remote with California eligible suits you from Redondo Beach. The work is phone-based lead qualification, and your recruiting background at ABQ Maintenance involved screening and talking with many people by phone. But it is consumer consignment rather than B2B SDR work, entry level, and low paid, so it is weaker for a B2B SDR career move.","questions":["What is the monthly target behind the $800 commission, and what share of BDRs reach it?","Which weekend day and shift would I work?","What is the path from BDR to other sales roles?","Is the Workday posting still accepting applications?"],"pitch":"I spent about 20 years running ABQ Maintenance, where I handled outbound calls, won accounts, and recruited and trained staff, so I'm comfortable qualifying people by phone and following up persistently. I'm organized and track my numbers, supported by my master's in project management.","sources":[{"label":"The RealReal BDR - West posting (Workday)","href":"https://therealreal.wd1.myworkdayjobs.com/en-US/Careers/job/Business-Development-Representative---West_R13747"},{"label":"Built In: The RealReal BDR - West","href":"https://builtin.com/job/business-development-representative-west/13694188"},{"label":"Notify: The RealReal BDR - West","href":"https://notify.careers/postings/b3fa5d36-11c5-43f6-b9ea-2e047c0d64f1"},{"label":"The RealReal: Q3 2026 results (Oct 29, 2026)","href":"https://investor.therealreal.com/news/news-details/2026/THE-REALREAL-ANNOUNCES-THIRD-QUARTER-2026-RESULTS/default.aspx"},{"label":"Glassdoor: The RealReal overview","href":"https://www.glassdoor.com/Overview/Working-at-The-RealReal-EI_IE729017.11,23.htm"},{"label":"RepVue: The RealReal","href":"https://www.repvue.com/companies/therealreal"},{"label":"RetailBoss: Fashionphile vs The RealReal vs Vestiaire Collective","href":"https://retailboss.co/fashionphile-vs-the-realreal-vs-vestiaire-collective/"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Fully remote; West eligible locations include CA. (Built In)","$21 per hour base plus uncapped commission; $800/month commission at target. (Built In)","Must work one weekend day; shifts are Tuesday-Saturday or Sunday-Thursday. (Built In)"]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 2.8/5 from 1,642 ratings, 35% would recommend. (Glassdoor)","RepVue: score 73.25 from 23 ratings; base compensation 11th percentile in retail/automotive. (RepVue)","Growth: record Q3 2026, GMV up 23%, revenue up 19%. (Q3 release)"]},{"heading":"Talking points for your application","items":["Phone-based qualification and persistent follow-up from running ABQ Maintenance.","Recruiting and training experience, useful for customer-facing conversations.","Organization and tracking, backed by your MSPM."]},{"heading":"Sample 30-second cold-call opener to a prospective consignor","text":"\"Hi [Name], this is Bret with The RealReal, following up on your interest in consigning. I'll be brief. We handle authentication, pricing, photography, listing and shipping for you, and we work with 40 million members. What items were you thinking of consigning, and would a quick overview of how it works help?\""},{"heading":"MEDDIC sketch for a typical The RealReal prospect (suggested, not sourced)","items":["Metrics: expected payout, time and effort to sell items.","Economic buyer: the individual consignor.","Decision criteria: payout percentage, accepted brands, convenience of pickup or drop-off, trust in authentication.","Decision process: consignor decides, sometimes after comparing other resale options.","Identify pain: unused luxury items, hassle of selling privately, worry about fakes or low offers.","Champion: the consignor themselves."]},{"heading":"Red flags and open questions","items":["Low base pay ($21/hr) and consumer-facing work rather than B2B SDR.","Weekend shift required.","Low Glassdoor rating.","Notify, a job aggregator, lists levels as 'Entry / New grad'; the employer's description does not use new grad or internship language, so not flagged under your rule. Built In labels it entry level.","Workday posting could not be loaded directly (HTTP 429); confirm it is still open."]}]},
  "seed-more-relx-20261217": {"role":"Sales Development Representative, LexisNexis Intellectual Property Solutions, full time. Open on Dec 17, 2026: Workday shows canApply true, posted Dec 8, 2026. Primary location Horsham, PA; additional locations include Home based-California. Outreach to IP and legal teams at large technology companies, corporations and leading law firms about patent data, analytics and LLM-powered tools. Build target lists in Salesforce, LinkedIn and ZoomInfo; run campaigns by email, HubSpot, LinkedIn and phone; qualify and deliver a consistent volume of meetings for Enterprise Account Managers; respond to marketing leads. Requires about 12 months of B2B internal sales and meeting weekly and monthly targets. U.S. national base $42,600-$70,800; total target cash $65,600-$109,000; geographic differentials may apply. The posting frames it as a start for someone early in a sales career.","posting":{"label":"RELX Workday posting: Sales Development Representative (R121331)","href":"https://relx.wd3.myworkdayjobs.com/en-US/LexisNexisLegal/job/Sales-Development-Representative_R121331-1"},"about":"LexisNexis Legal & Professional, part of RELX, provides legal, regulatory and business information and analytics. This role sits in LexisNexis Intellectual Property Solutions. (Posting)","product":"Patent data, analytics, and tools powered by large language models that help IP and legal teams answer complex patent questions. (Posting)","icp":"IP and legal teams at large technology companies and corporations, and leading law firms. (Posting)","size":"Not found for the IP Solutions team. Parent is RELX, a large public company; employee count not checked.","news":[{"text":"Jul 23, 2026: LexisNexis Legal & Professional reported the fastest growth in its history, driven by Lexis+ with Protege; AI-related products account for 90% of new business.","src":{"label":"LexisNexis news, Jul 23, 2026: Legal AI propels LexisNexis to fastest growth in history","href":"https://www.lexisnexis.com/news/en-us/legal-ai-propels-lexisnexis-to-fastest-growth-in-history"}},{"text":"Jul 24, 2026: LexisNexis revenue grew 10% in H1 to underlying revenue of 959 million pounds, making it RELX's fastest-growing division. RELX shares fell more than 14% in early February after Anthropic unveiled Claude for Legal.","src":{"label":"The Global Legal Post, Jul 24, 2026: LexisNexis posts 10% H1 revenue jump","href":"https://www.globallegalpost.com/news/lexisnexis-posts-10-h1-revenue-jump-as-ai-drives-growth-615264851"}}],"org":"SDRs deliver meetings to Enterprise Account Managers. Manager name not stated.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Your MSPM and two decades running ABQ Maintenance support the project discipline of weekly and monthly targets, and your Fortune 500 national-account outreach is close to selling into large corporate IP teams.","questions":["Is Home based-California confirmed for this requisition, and does a geographic pay differential apply?","What is the split between base and variable pay, and what are the weekly and monthly meeting targets?","Does running outbound account acquisition as a business owner count toward the roughly 12 months of B2B internal sales?","How much of the pipeline is inbound marketing leads versus self-sourced outreach?"],"pitch":"I spent 21 years as founder and CEO of ABQ Maintenance winning and keeping Fortune 500 national accounts through outbound B2B selling. I now practice cold calls with MEDDIC and have built agentic AI systems, which fits a team selling AI-powered patent tools to enterprise buyers.","sources":[{"label":"RELX Workday posting: Sales Development Representative (R121331)","href":"https://relx.wd3.myworkdayjobs.com/en-US/LexisNexisLegal/job/Sales-Development-Representative_R121331-1"},{"label":"LexisNexis news, Jul 23, 2026: Legal AI propels LexisNexis to fastest growth in history","href":"https://www.lexisnexis.com/news/en-us/legal-ai-propels-lexisnexis-to-fastest-growth-in-history"},{"label":"The Global Legal Post, Jul 24, 2026: LexisNexis posts 10% H1 revenue jump","href":"https://www.globallegalpost.com/news/lexisnexis-posts-10-h1-revenue-jump-as-ai-drives-growth-615264851"},{"label":"RepVue: LexisNexis","href":"https://www.repvue.com/companies/lexisnexis"},{"label":"Glassdoor: LexisNexis Legal & Professional reviews","href":"https://www.glassdoor.com/Reviews/LexisNexis-Legal-and-Professional-Reviews-E4146.htm"},{"label":"Clarivate: Derwent patent analytics","href":"https://clarivate.com/intellectual-property/derwent/patent-analytics/"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Open on Dec 17, 2026. Locations include Home based-California and Horsham, PA, so remote from Redondo Beach appears possible. (Workday)","U.S. national base pay $42,600-$70,800; total target cash $65,600-$109,000. Geographic differentials may apply; the pay mix varies by role. (Posting)","Asks about 12 months of B2B internal sales, ideally SaaS, software, data analytics or subscription. (Posting)"]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: LexisNexis Legal & Professional 3.6/5 from 3,444 reviews; 63% would recommend; 74% approve of the CEO. (Glassdoor)","RepVue: score 78.01 from 304 ratings; quota attainment described as better than industry average; base compensation 2.4 (7th percentile); training 3.5. (RepVue)","Growth: LexisNexis reported its fastest growth in history in July 2026. Layoffs specific to this team: not found. (LexisNexis news)","Competitor named by Clarivate: Derwent patent analytics. Others not confirmed."]},{"heading":"Talking points for your application","items":["Lead with outbound B2B account acquisition of Fortune 500 national accounts at ABQ Maintenance, framed as enterprise prospecting.","Mention agentic AI systems you built at Coficube, since the role asks for familiarity with AI in sales and sells LLM-powered tools.","Use MEDDIC language to show how you qualify and brief an account manager."]},{"heading":"Sample 30-second cold-call opener to a corporate IP leader","text":"Hi, this is Bret with LexisNexis Intellectual Property Solutions. I work with IP teams at large companies that spend a lot of time answering patent questions across crowded technology areas. We combine patent data and analytics with AI tools so those teams can get to a decision faster. I am not asking for a commitment today. Would you be open to 20 minutes to see how teams like yours use it, or is patent analysis handled differently on your side?"},{"heading":"MEDDIC sketch for a typical LexisNexis IP prospect (suggested, not sourced)","items":["Metrics: time spent on patent searches and analysis, outside counsel spend, portfolio decisions. Suggested.","Economic buyer: head of IP, chief patent counsel, or a law firm IP practice leader. Suggested.","Decision criteria: data coverage, accuracy, workflow fit, AI trust and confidentiality. Suggested.","Decision process: evaluation by the IP team, legal and procurement review, often a subscription renewal cycle. Suggested.","Identify pain: slow patent questions, incomplete landscape views, pressure to do more with the same team. Suggested.","Champion: an IP analyst or patent attorney who uses the tools daily. Suggested."]},{"heading":"Red flags and open questions","items":["Experience bar: about 12 months of B2B internal sales. Your owner-led outbound history may or may not be counted.","Base compensation scores low on RepVue (2.4), so ask how the variable portion is earned.","Confirm California home-based status and any geographic pay adjustment.","Open questions: quota, ramp, and who manages the SDR team."]}]},
  "seed-more-sana-20261217": {"role":"Broker Sales Development Representative, Remote, full time, Sales. Open on Dec 17, 2026: the Lever page still shows Apply for this job. Build broker lead lists, make outbound calls and emails to broker partners, and set appointments for account executives. High-volume role expected to make about 50 calls per day. Commission is based on meetings set and the lead accepted by the account executive. Asks 1-3 years of professional experience, ideally sales-related. Pay $55,000-$60,000 base plus variable commission and equity.","posting":{"label":"Sana Benefits Lever posting: Broker Sales Development Representative","href":"https://jobs.lever.co/sanabenefits/1f0df0d7-321d-484b-93f1-91f43c32a67a"},"about":"Founded in 2017, Sana is a health plan built for small and midsize businesses around its integrated primary care service, Sana Care. Remote-first with a fully distributed US team. (Posting)","product":"Health plan for small and midsize businesses with integrated primary care, Sana Care. (Posting)","icp":"This SDR prospects insurance brokers and brokerages that advise small and midsize employers, not the employers directly. (Posting)","size":"Not found for 2026. Coverager reported Sana served over 1,000 businesses at the time of the 2023 layoffs.","news":[{"text":"Jun 15, 2022: Sana closed a $60 million Series B growth round.","src":{"label":"BusinessWire, Jun 15, 2022: Sana closes $60 million Series B","href":"https://www.businesswire.com/news/home/20220615005120/en/Sana-Closes-%2460-Million-Series-B-Growth-Round-as-"}},{"text":"Nov 2023: Sana laid off 73 employees; Silicon Hills News described it as about half of its staff, after an earlier 2023 cut of about 19%.","src":{"label":"Silicon Hills News, Nov 4, 2023: Sana lays off half of its staff","href":"https://www.siliconhillsnews.com/2023/11/04/sana-lays-off-half-of-its-staff/"}}],"org":"Broker SDRs set meetings for account executives. The posting says the broker operation is being built from the ground up.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Remote fits your preference, and full-cycle recruiting plus outbound selling at ABQ Maintenance shows you can manage a high-volume pipeline. Health insurance experience is listed only as a plus.","questions":["What is the monthly meeting target, and how is a meeting defined as accepted by the AE?","What does on-target commission add to the $55,000-$60,000 base?","How has headcount and funding changed since the 2023 layoffs?","Is the broker channel new, and how many SDRs are on the team?"],"pitch":"I built ABQ Maintenance by acquiring B2B accounts through outbound outreach and by recruiting and training my own team. I am comfortable with structured, high-volume calling and I qualify conversations with MEDDIC, which fits a broker-partner SDR role.","sources":[{"label":"Sana Benefits Lever posting: Broker Sales Development Representative","href":"https://jobs.lever.co/sanabenefits/1f0df0d7-321d-484b-93f1-91f43c32a67a"},{"label":"Glassdoor: Sana Benefits reviews","href":"https://www.glassdoor.com/Reviews/Sana-Benefits-Reviews-E1799796.htm"},{"label":"Coverager: Sana Benefits lays off 73 employees","href":"https://coverager.com/sana-benefits-lays-off-73-employees/"},{"label":"Silicon Hills News, Nov 4, 2023: Sana lays off half of its staff","href":"https://www.siliconhillsnews.com/2023/11/04/sana-lays-off-half-of-its-staff/"},{"label":"BusinessWire, Jun 15, 2022: Sana closes $60 million Series B","href":"https://www.businesswire.com/news/home/20220615005120/en/Sana-Closes-%2460-Million-Series-B-Growth-Round-as-"},{"label":"QuoteSweep: Gravie vs Sana Benefits","href":"https://www.quotesweep.com/blog/gravie-vs-sana"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Remote US, fully distributed team, no return-to-office mandate. Good fit from Redondo Beach. (Posting)","$55,000-$60,000 base plus variable commission and equity. Equity offered to all employees. (Posting)","About 50 calls per day expected. 1-3 years of professional experience, ideally sales-related. (Posting)"]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 4.0/5 from 135 reviews; 80% would recommend; CEO Will Young 84% approval. (Glassdoor)","Layoffs: 73 employees in late 2023, described as about half of staff, after an earlier cut of about 19% in 2023. (Coverager; Silicon Hills News)","Funding after the June 2022 Series B: not found. RepVue: not checked.","A comparison article discusses Gravie as an alternative for small-business health plans. (QuoteSweep)"]},{"heading":"Talking points for your application","items":["Show you can sustain outbound volume: you acquired B2B accounts yourself as owner of ABQ Maintenance.","Broker relationships are partnerships; your national-account work required building trust with business buyers.","Mention MEDDIC practice as a way to qualify whether a brokerage is worth an AE meeting."]},{"heading":"Sample 30-second cold-call opener to a benefits broker","text":"Hi, this is Bret with Sana Benefits. I talk with brokers who place health plans for small and midsize employers and keep hearing that renewals are hard to explain when costs keep rising. Sana offers a health plan built for those businesses around integrated primary care, Sana Care. Would it be worth 15 minutes to see whether it fits any of your groups at renewal, or are you already set with your current carriers?"},{"heading":"MEDDIC sketch for a typical Sana broker prospect (suggested, not sourced)","items":["Metrics: client retention, renewal increases, time spent servicing small groups. Suggested.","Economic buyer: brokerage principal or benefits practice leader. Suggested.","Decision criteria: plan cost, care access for members, ease of quoting, broker support. Suggested.","Decision process: broker evaluates, then recommends to employer clients at renewal. Suggested.","Identify pain: rising premiums, member complaints about access to care, limited options for small groups. Suggested.","Champion: a producer who serves small and midsize employers. Suggested."]},{"heading":"Red flags and open questions","items":["Company health: large layoffs in 2023; newer funding or headcount not found.","Pay: base is $55,000-$60,000, below several other roles in this batch.","Commission depends on meetings set and AE acceptance, so ask how often leads are rejected.","Open questions: quota, ramp, and stability of the broker team."]}]},
  "seed-more-zip-20261217": {"role":"Business Development Representative, San Francisco, onsite, full time. Open on Dec 17, 2026: Ashby lists the posting (isListed true). Outbound prospecting and booking meetings for account executives. The posting says 75 dials before noon is a normal morning and that BDRs are measured on qualified pipeline, not activity. Qualifications: 2+ years of full-time professional experience in any field; it says it does not care about a degree or previous sales experience. Career switchers welcome. Must work from the downtown office five days a week. AE-ready by month 18. Salary range $90,000-$100,000 OTE. Reports to the Director of Business Development.","posting":{"label":"Zip Ashby posting: Business Development Representative","href":"https://jobs.ashbyhq.com/zip/92a29f76-06f2-4b39-92b4-243642d1da81"},"about":"Zip is the AI platform for enterprise procurement. It says customers including T-Mobile, OpenAI, AMD, Mars and Dollar Tree have saved over $8 billion and processed over $500 billion in spend. (Posting)","product":"AI platform that orchestrates procurement across teams, tools and suppliers. (Posting)","icp":"Enterprise buyers in procurement, finance, legal, IT and security; the posting names senior buyers such as a CFO or a head of procurement. (Posting)","size":"Not confirmed. The posting says Zip raised $371 million, most recently at a $2.2 billion valuation, backed by Adams Street, Alkeon, BOND, CRV, DST, Tiger Global and Y Combinator.","news":[{"text":"Funding and valuation as stated in the posting checked Dec 17, 2026: $371 million raised, most recently at a $2.2 billion valuation. A separate dated news article was not confirmed.","src":{"label":"Zip Ashby posting: Business Development Representative","href":"https://jobs.ashbyhq.com/zip/92a29f76-06f2-4b39-92b4-243642d1da81"}}],"org":"BDRs build pipeline for account executives and report to the Director of Business Development, who is not named.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Zip wants proof of AI fluency and welcomes career switchers with 2+ years of professional experience. Your agentic AI work at Coficube and your MSPM fit that ask, but the San Francisco onsite requirement works against a Redondo Beach base.","questions":["Is there any remote or Los Angeles option, or is five days onsite in San Francisco required?","How is the $90,000-$100,000 OTE split between base and variable?","What is the qualified pipeline target in the first two months?","What share of BDRs move to AE, and on what timeline?"],"pitch":"I have built agentic AI systems at Coficube, and I ran ABQ Maintenance for 21 years, acquiring Fortune 500 national accounts through outbound selling. I am changing careers into sales development and practice cold calls with MEDDIC, and I want the path to account executive.","sources":[{"label":"Zip Ashby posting: Business Development Representative","href":"https://jobs.ashbyhq.com/zip/92a29f76-06f2-4b39-92b4-243642d1da81"},{"label":"Glassdoor: Zip HQ reviews","href":"https://www.glassdoor.com/Reviews/Zip-HQ-Reviews-E6906094.htm"},{"label":"Zip: compare Zip to other solutions","href":"https://zip.com/compare"},{"label":"Zip: why companies choose Zip over ORO Labs","href":"https://zip.com/versus/oro-labs"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Onsite in downtown San Francisco five days a week. This is the main drawback from Redondo Beach. (Posting)","$90,000-$100,000 OTE, plus startup equity. Base versus variable split not stated. (Posting)","2+ years of professional experience in any field; previous sales experience not required. (Posting)"]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor Zip HQ: 4.0/5 from 134 reviews; 77% would recommend; 90% approve of the CEO. Glassdoor's summary says reviews often describe a demanding, high-speed environment. (Glassdoor)","Do not use RepVue results for Zip Co, the Australian payments company; that is a different Zip.","Layoffs: not found in sources checked.","Zip publishes comparisons with other procurement tools, including ORO Labs. (Zip)"]},{"heading":"Talking points for your application","items":["Bring a concrete example of agentic AI systems you built at Coficube, because the posting asks candidates to show something they built.","Frame 21 years as CEO of ABQ Maintenance as proof of drive, ownership and outbound account acquisition.","Say you want to become an AE and describe MEDDIC practice as preparation for senior-buyer conversations."]},{"heading":"Sample 30-second cold-call opener to a head of procurement","text":"Hi, this is Bret with Zip. I speak with procurement leaders who are trying to get purchase requests through finance, legal and IT without long email chains. Zip is an AI platform for enterprise procurement that orchestrates that process across teams, tools and suppliers. I am curious how requests move through your team today. Would you be open to a short conversation to see if there is a fit?"},{"heading":"MEDDIC sketch for a typical Zip prospect (suggested, not sourced)","items":["Metrics: cycle time for purchase approvals, spend under management, savings. Suggested.","Economic buyer: CFO or chief procurement officer. Suggested.","Decision criteria: integration with existing finance systems, adoption, controls, security. Suggested.","Decision process: procurement evaluates with finance, legal, IT and security; the posting describes long sales cycles. Suggested.","Identify pain: slow intake, scattered approvals, poor spend visibility. Suggested.","Champion: a procurement operations leader who owns intake. Suggested."]},{"heading":"Red flags and open questions","items":["Location: five days a week onsite in San Francisco.","Intensity: 75 dials before noon described as normal; senior buyers and long sales cycles.","OTE split not stated.","Open questions: relocation expectations, quota, and promotion timing."]}]},
  "seed-more-sharpperformance-20261217": {"role":"Field Business Development Representative (BDR), Remote United States, Growth Marketing. Open on Dec 17, 2026: the Rippling page still shows the full description and Apply now. Be the face of Sharp at public safety conferences, about 60 events a year, with travel expected every other week and expenses covered. Engage police chiefs, fire chiefs, command staff and agency executives; generate leads and book meetings for account executives; pre-event outreach; log leads in HubSpot. Ideal backgrounds: military, law enforcement or fire service. Bonus: sales, business development, recruiting or field marketing. Measured on qualified leads, meetings booked, pipeline and CRM accuracy. Pay $70,000-$75,000 per year.","posting":{"label":"Sharp Performance Rippling posting: Field Business Development Representative (BDR)","href":"https://ats.rippling.com/sharp-performance/jobs/4b621bc2-d8c4-4661-b3e5-e3a16ba09e1c"},"about":"Sharp Performance provides confidential coaching to first responders and their spouses through a mobile platform. Coaches have backgrounds in the work. Early-stage. (Posting)","product":"Confidential performance coaching for law enforcement, firefighters and other frontline professionals, delivered through a mobile platform. (Posting)","icp":"Police and fire departments and EMS agencies; buyers include chiefs, command staff and agency executives. The company says it works with 115+ public safety agencies. (Posting)","size":"Team size not found. Over 115 police, fire and EMS departments as of Oct 8, 2026. (Sharp blog)","news":[{"text":"Oct 8, 2026: Sharp announced an $18 million Series A led by Hidden Variable, with Andreessen Horowitz and others, bringing total funding to $30 million. Over 115 departments, more than twice as many as a year ago.","src":{"label":"Sharp blog, Oct 8, 2026: Sharp raises $18M Series A","href":"https://www.sharpperformance.com/blog/sharp-series-a"}}],"org":"Reports to the Growth Marketing team and works with Marketing and Sales.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Recruiting is listed as a bonus, and you did full-cycle recruiting at ABQ Maintenance. You do not have the military, law enforcement or fire background the posting calls ideal.","questions":["How strongly is a military, law enforcement or fire background weighted?","Is the $70,000-$75,000 range base pay, and is there a bonus tied to leads or meetings?","Which events are on the calendar, and how much weekend travel is typical?","How are event lead and meeting targets set?"],"pitch":"I spent 21 years leading ABQ Maintenance, where I acquired B2B accounts and recruited and trained the team. I am comfortable starting conversations with senior decision makers and following up carefully, and I would bring that discipline to pre-event outreach and post-event follow-up.","sources":[{"label":"Sharp Performance Rippling posting: Field Business Development Representative (BDR)","href":"https://ats.rippling.com/sharp-performance/jobs/4b621bc2-d8c4-4661-b3e5-e3a16ba09e1c"},{"label":"Sharp blog, Oct 8, 2026: Sharp raises $18M Series A","href":"https://www.sharpperformance.com/blog/sharp-series-a"},{"label":"Axios Pro, Oct 15, 2026: Sharp Performance $18M first responder coaching","href":"https://www.axios.com/pro/all-deals/2026/10/15/sharp-performance-18m-first-responder-coaching"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Remote US, but travel to about 60 conferences a year, expected every other week, with some evenings and weekends. (Posting)","Pay range $70,000-$75,000 per year. Business travel expenses covered. (Posting)","Based in Southern California, frequent national travel is the main lifestyle cost."]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor and RepVue ratings: not found.","Growth: $18 million Series A on Oct 8, 2026; total funding $30 million; agencies more than doubled in a year. (Sharp blog)","Layoffs: not found.","Competitors: not found in sources checked."]},{"heading":"Talking points for your application","items":["Point to recruiting experience as a bonus qualification, and to outbound B2B account acquisition.","Emphasize follow-up and organization, since success measures include 48-hour follow-up and CRM accuracy.","Be ready to explain why you can build credibility with public safety leaders without a first-responder background."]},{"heading":"Sample 30-second cold-call opener to a police or fire chief","text":"Hi, this is Bret with Sharp Performance. We will be at the upcoming public safety conference, and I wanted to introduce Sharp before we meet. Sharp gives first responders and their spouses confidential coaching from coaches who have done the job, through a mobile platform. Many chiefs are looking for ways to support their people outside the department. Would you have 15 minutes at the event, or a short call before it, to see if this is useful for your agency?"},{"heading":"MEDDIC sketch for a typical Sharp Performance prospect (suggested, not sourced)","items":["Metrics: retention, wellness participation, coaching sessions used. Suggested.","Economic buyer: police chief, fire chief or agency executive who controls budget. Suggested.","Decision criteria: confidentiality, coach credibility, member engagement, cost. Suggested.","Decision process: agency leadership review, possibly city or county budget approval. Suggested.","Identify pain: stress and burnout, limited confidential support, recruiting and retention pressure. Suggested.","Champion: a wellness coordinator, peer support lead or command staff member. Suggested."]},{"heading":"Red flags and open questions","items":["Role fit: ideal candidate has military, law enforcement or fire experience.","Travel: about every other week, occasional evenings and weekends.","Early-stage company; ratings not found.","Open questions: whether pay is base only, and event targets."]}]},
  "seed-more-northwood-20261217": {"role":"Recruiting Coordinator (Contract), Torrance, CA, in person five days a week. Open on Dec 17, 2026: Ashby lists the posting (isListed true). Six-month contract with possibility of extension or conversion. Schedule interviews, own candidate experience, coordinate candidate travel, keep the ATS accurate, support offer and onboarding logistics, and automate coordination with AI tools. No years of experience stated. Pay $35-$40 per hour. ITAR: must be a U.S. citizen, lawful permanent resident, protected individual, or eligible for State Department authorization. Tracked as a recruiting role.","posting":{"label":"Northwood Space Ashby posting: Recruiting Coordinator (Contract)","href":"https://jobs.ashbyhq.com/northwoodspace/e43ab872-e513-46ef-af50-0037b8ce1259"},"about":"Northwood is a space infrastructure company building a global network of phased array and parabolic ground stations for satellite missions such as national security, global connectivity and disaster response. (Posting)","product":"Ground station network and vertically integrated systems that connect satellites to Earth. (Posting)","icp":"For this recruiting role, the counterpart is candidates and hiring teams, not buyers. Customers include U.S. government agencies, commercial new-space operators and traditional satellite operators. (Northwood blog)","size":"More than 140 employees, with plans to add 400 jobs in Torrance and Washington, DC over three years. (Northwood blog)","news":[{"text":"Nov 2, 2026: Northwood raised a $375 million Series C co-led by Andreessen Horowitz and DFJ Growth at a $2 billion valuation.","src":{"label":"TechCrunch, Nov 2, 2026: Northwood Space raises $375M Series C at a $2B valuation","href":"https://techcrunch.com/2026/11/02/northwood-space-raises-375m-series-c-at-a-2b-valuation-from-a16z-and-dfj-growth/"}},{"text":"Jan 27, 2026: Northwood secured a $100 million Series B and a $50 million Space Force contract.","src":{"label":"TechCrunch, Jan 27, 2026: Northwood Space secures a $100M Series B and a $50M Space Force contract","href":"https://techcrunch.com/2026/01/27/northwood-space-secures-a-100m-series-b-and-a-50m-space-force-contract/"}}],"org":"Recruiting coordinator partners with recruiters and hiring managers. Founded 2022; CEO Bridgit Mendler per TechCrunch.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Torrance is close to Redondo Beach. The role asks for AI tools to automate workflows, which matches your agentic AI work, and for coordination across teams, which matches your project-management background and recruiting at ABQ Maintenance.","questions":["What share of coordinators have been extended or converted to full time?","Are benefits included for contractors, and is the contract through Northwood or an agency?","How large is the recruiting team, and what hiring volume is expected with the planned growth?","Which AI tools does the team already use for scheduling?"],"pitch":"I ran full-cycle recruiting and training as founder and CEO of ABQ Maintenance, I hold an MS in Project Management, and I have built agentic AI systems at Coficube. I would use that mix to keep interview scheduling accurate and to automate repeatable coordination work.","sources":[{"label":"Northwood Space Ashby posting: Recruiting Coordinator (Contract)","href":"https://jobs.ashbyhq.com/northwoodspace/e43ab872-e513-46ef-af50-0037b8ce1259"},{"label":"TechCrunch, Nov 2, 2026: Northwood Space raises $375M Series C at a $2B valuation","href":"https://techcrunch.com/2026/11/02/northwood-space-raises-375m-series-c-at-a-2b-valuation-from-a16z-and-dfj-growth/"},{"label":"TechCrunch, Jan 27, 2026: Northwood Space secures a $100M Series B and a $50M Space Force contract","href":"https://techcrunch.com/2026/01/27/northwood-space-secures-a-100m-series-b-and-a-50m-space-force-contract/"},{"label":"Northwood blog: Series C announcement","href":"https://www.northwoodspace.io/blog/northwood-series-c"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Torrance, CA, in person five days a week. Close to Redondo Beach. (Posting)","$35-$40 per hour for a 6-month contract, with possible extension or conversion. (Posting)","ITAR eligibility is required. (Posting)"]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor and RepVue ratings: not found.","Growth: Series C of $375 million at a $2 billion valuation on Nov 2, 2026; more than 140 employees and plans to add 400 jobs. (TechCrunch; Northwood blog)","Layoffs: not found.","Competitors: not confirmed in sources checked."]},{"heading":"Talking points for your application","items":["Lead with full-cycle recruiting and training at ABQ Maintenance.","Show an example of AI workflow automation from your agentic AI work at Coficube.","Use the MSPM to support scheduling across teams and time zones."]},{"heading":"Sample 30-second outreach to a candidate Northwood would recruit","text":"Hi, this is Bret, recruiting coordinator at Northwood Space. Thank you for your interest in Northwood. I am reaching out to schedule your next interview with the team. We are flexible across time zones, and if the interview is onsite in Torrance I can help with travel details. Could you share a few times that work for you this week? I will confirm the schedule and send everything you need before the conversation."},{"heading":"Hiring-manager sketch for a typical Northwood recruiting need (suggested, not sourced)","items":["This is a recruiting coordinator role, so MEDDIC is adapted to a hiring manager. Suggested, not sourced.","Hiring manager goal: fill RF engineering, manufacturing, software and site operations roles as the team grows. Suggested.","What they need from coordination: fast scheduling, prepared candidates, accurate ATS status. Suggested.","Decision process for hires: recruiter screen, interviews across teams, offer with People Operations. Suggested.","Pain: scheduling conflicts, candidate drop-off, slow feedback. Suggested.","Champion: the recruiter who owns the requisition. Suggested."]},{"heading":"Red flags and open questions","items":["Contract: six months, conversion not guaranteed.","Onsite five days, though Torrance is nearby.","Hourly pay; benefits for contractors not stated.","Open questions: conversion history and contractor benefits."]}]},
  "seed-more-sbtglobal-20261217": {"role":"HR / Recruiting Coordinator, Cerritos, CA, full time, Monday-Friday onsite. Open on Dec 17, 2026: SmartRecruiters API shows active true, released Dec 7, 2026. Support full-cycle recruiting: sourcing, job boards, resume review, initial screens, interview coordination, ATS, reference checks and offers; plus onboarding, HR records, and payroll and benefits support as needed. Bachelor's preferred or equivalent; 1+ years of HR, recruiting, staffing or administrative experience preferred. Compensation $60,000 DOE. A different SmartRecruiters posting with a similar title exists; this is the tracked posting.","posting":{"label":"SBT Global SmartRecruiters posting: HR / Recruiting Coordinator","href":"https://jobs.smartrecruiters.com/SBTGlobalInc/3743990017288696-hr-recruiting-coordinator-"},"about":"A third-party job profile describes SBT Global Co., Ltd. as a South Korean IT consulting company providing SAP, ERP, ITO, data, AI and digital-transformation services, founded 2004, headquartered in Seongnam. (Weekday) The company's own overview page did not yield a usable description.","product":"IT consulting and services per the third-party profile. Not confirmed on the company site.","icp":"For this recruiting role, counterparts are candidates and hiring managers. Many public SBT Global listings are staffing-style roles, including Korean-bilingual positions; that pattern is an observation from job boards, not a company statement.","size":"Third-party profiles conflict or are small: Weekday lists 18 employees and Base Career lists 34 employees. Neither is confirmed. Base Career tracked 172 active SBT Global listings on Dec 17, 2026.","news":[{"text":"No dated company news found. Base Career shows tracked active listings rising from 8 on Aug 31, 2026 to a peak of 248 on Nov 14, 2026, then 172 on Dec 17, 2026.","src":{"label":"Base Career: SBT Global, Inc. jobs and hiring trends","href":"https://basecareer.co/companies/sbt-global"}}],"org":"Not found.","people":"Not found in public sources checked on Dec 17, 2026.","pmFit":"Cerritos is in the LA area. The duties match full-cycle recruiting you did at ABQ Maintenance, and 1+ years of recruiting experience is only preferred.","questions":["Are the people recruited placed at client companies, and which clients?","Is Korean language ability expected, even though this posting does not list it?","What is the split between recruiting and HR administration, payroll and benefits?","Who does the role report to, and how is performance measured?"],"pitch":"As founder and CEO of ABQ Maintenance I handled full-cycle recruiting and training, and I am moving into recruiting work. I am organized, careful with confidential information, and comfortable coordinating candidates, hiring managers and onboarding.","sources":[{"label":"SBT Global SmartRecruiters posting: HR / Recruiting Coordinator","href":"https://jobs.smartrecruiters.com/SBTGlobalInc/3743990017288696-hr-recruiting-coordinator-"},{"label":"SmartRecruiters API record for posting 3743990017288696","href":"https://api.smartrecruiters.com/v1/companies/SBTGlobalInc/postings/3743990017288696"},{"label":"Weekday job listing: SBT Global Co., Ltd. HR / Recruiting Coordinator, with company profile","href":"https://jobs.weekday.works/sbt-global%2C-inc.-hr-%2F-recruiting-coordinator-92jr"},{"label":"Base Career: SBT Global, Inc. jobs and hiring trends","href":"https://basecareer.co/companies/sbt-global"},{"label":"Glassdoor: SBT Global reviews","href":"https://www.glassdoor.com/Reviews/SBT-Global-Reviews-E9070085.htm"},{"label":"USAKIM, Dec 8, 2026: Korean-language SBT Global HR recruiting listing, Cerritos","href":"https://www.usakim.com/jobs/24830"}],"extra":[{"heading":"Location, pay, and what it means for you","items":["Cerritos, CA, onsite Monday-Friday. LA area, a drive from Redondo Beach. (Posting)","Compensation $60,000 DOE. (Posting)","1+ years of HR, recruiting, staffing or administrative experience preferred. (Posting)"]},{"heading":"Signals: ratings, layoffs, growth","items":["Glassdoor: 5.0 from 1 review dated Aug 27, 2023. Too few reviews to judge. (Glassdoor)","RepVue: not applicable or not found.","Hiring volume on Base Career rose sharply from late September 2026 and later declined from the November peak. (Base Career)","Layoffs and funding: not found. Competitors: not found."]},{"heading":"Talking points for your application","items":["Lead with full-cycle recruiting and training at ABQ Maintenance.","Mention organization and confidentiality, both named in the posting.","Note comfort with job boards and candidate communication."]},{"heading":"Sample 30-second outreach to a candidate SBT Global would recruit","text":"Hi, this is Bret, HR and recruiting coordinator at SBT Global. I reviewed your background and wanted to see if you are open to a conversation about a current opening. I can walk you through the role, the location and next steps, and I will keep the process straightforward. Do you have 10 minutes today or tomorrow for an initial screen?"},{"heading":"Hiring-manager sketch for a typical SBT Global recruiting need (suggested, not sourced)","items":["This is a recruiting role, so MEDDIC is adapted to a hiring manager. Suggested, not sourced.","Hiring manager goal: fill open roles quickly with qualified candidates. Suggested.","What they need: screened candidates, scheduled interviews, completed references and onboarding paperwork. Suggested.","Process: job posting, resume review, screen, interview, reference check, offer. Suggested.","Pain: slow pipelines, missed follow-up, incomplete records. Suggested.","Champion: the hiring manager or staffing lead waiting on candidates. Suggested."]},{"heading":"Red flags and open questions","items":["Company information is thin and third-party employee counts are small and inconsistent.","A Korean-language listing dated Dec 8, 2026 advertises an HR recruiting role in Cerritos; ask whether Korean is expected. (USAKIM)","Onsite five days.","Open questions: client placement model, reporting line, and benefits."]}]},
  "seed-li-canary-20261217": {
    role: "Sales Development Representative, Sales team, Full Time, New York, NY, Hybrid. Canary's Lever posting lists the role as hybrid, and its application form says the team is typically in the office Mondays, Wednesdays and Thursdays. The Lever posting was created Nov 25, 2026 (PT); the LinkedIn listing is dated Dec 17, 2026. What you'll do: persistent outreach to targeted prospects (dials and email); communicate the value proposition to decision makers and qualify them; deliver against a quota for qualified leads; research companies and identify key decision makers with prospecting tools; work closely with Account Executives; help improve the sales development approach; use Salesforce for lead and pipeline management and forecasting; join knowledge sharing, training and process optimization. Requirements: 1+ years of work experience; sales, expert network, or recruiting experience preferred; hospitality or software experience preferred but not required; adaptable and eager to learn; experience qualifying leads; excellent verbal and written communication; grit; weekly self-accountability; assertive, persistent, persuasive, and a good listener; confident overcoming objections and rejection over the phone.",
    posting: { label: "Canary SDR posting on Lever (full description)", href: "https://jobs.lever.co/canarytechnologies/d7761d81-8688-48fb-9ace-ab1d3a7bf190" },
    about: "Canary Technologies calls itself the leading agentic AI platform for hotel and guest management. Founded in 2017 by Harman Singh Narula (CEO) and SJ Sawhney (President), it is headquartered in San Francisco and New York City, with offices in London, Dallas, Manila, Singapore, Gurugram and Mexico City. It says it powers more than 20,000 hotels in 125+ countries.",
    product: "A guest management suite covering mobile check-in, tablet registration and kiosks, mobile key (expanded by the Feb 2026 OpenKey acquisition), dynamic upsells, digital tipping, guest messaging (SMS, WhatsApp, LINE, WeChat), digital authorizations and fraud prevention. AI products include AI Voice (answers hotel phone calls), AI Guest Messaging, AI Webchat, AI Contracts, and the Agentic Sales Coordinator for group and event sales (launched June 2026).",
    icp: "Hotels, from independents to enterprise brands and management companies. Named customers include Marriott International, Four Seasons, Wyndham Hotels & Resorts, Hilton, Choice Hotels, BWH Hotels (Best Western), IHG, Aimbridge Hospitality and TUI Hotels & Resorts. Buyer titles are not stated in the sources checked; hotel general managers and operations or revenue leaders are the usual buyers for this kind of software. Competitors by module (per eTip, a tipping vendor): Duve (guest experience and check-in), Mews and Stayntouch (PMS with check-in), Sertifi by Flywire (payments and fraud), Conduit.ai and Intelity (messaging), and eTip (tipping). Mews also lists Canary in its marketplace as an integration.",
    size: "Nearly $200M raised to date, per the SDR posting. Rounds: $50M Series C in June 2024 led by Insight Partners; $80M Series D in June 2025 led by Brighton Park Capital at an approximate $600M valuation. Investors include Insight Partners, Brighton Park Capital, F-Prime Capital, Thayer Ventures, Y Combinator and Commerce Ventures. Headcount: third-party estimates range from about 290 (TrueUp) to 374 (Wrangle) to 400+; treat as unverified. No layoffs found in public sources checked on Dec 17, 2026.",
    news: [
      { text: "Jun 15, 2026: Canary launched the Agentic Sales Coordinator, which autonomously handles hotel group and event sales inquiries from first contact to booking.", src: { label: "PR Newswire", href: "https://www.prnewswire.com/news-releases/canary-technologies-launches-agentic-sales-coordinator-for-hotel-group-and-event-sales-302799864.html" } },
      { text: "Feb 3, 2026: Canary acquired the assets of OpenKey, a mobile-key pioneer, to support more door-lock models.", src: { label: "Canary press release", href: "https://www.canarytechnologies.com/press/canary-technologies-expands-mobile-key-capabilities-with-acquisition-of-openkey" } },
      { text: "Jan 12, 2026: Canary swept the 2026 HotelTechAwards, including Best Guest Experience Platform, Best Guest Messaging, Best Upselling, Best Voice Bot, Best Contactless Check-In and Best Digital Tipping, plus a Top 10 Best Places to Work spot.", src: { label: "Canary press release", href: "https://www.canarytechnologies.com/press/canary-sweeps-hoteltechawards-2026" } },
      { text: "Jun 12, 2025: $80M Series D led by Brighton Park Capital, about $600M valuation, citing partnerships with Best Western, Aimbridge, Marriott, Wyndham and TUI.", src: { label: "Canary press release", href: "https://www.canarytechnologies.com/press/canary-raises-series-d" } },
      { text: "Jun 12, 2024: $50M Series C led by Insight Partners, bringing total funding to nearly $100M at the time.", src: { label: "Canary press release", href: "https://www.canarytechnologies.com/press/canary-raises-50m-ai-hotel-technology" } },
    ],
    org: "The SDR posting says SDRs do persistent dials and email outreach, qualify decision makers, carry a quota for qualified leads, and work closely with Account Executives. RepVue reports SDR pay on a 68/32 base/variable mix, with variable pay tied to activity volume (calls, emails), converted and created opportunities, and scheduled meetings; activity volume is the metric SDRs say most directly drives variable pay, and accelerators typically apply above 100% of target. A 2024 former-SDR RepVue review says commission was paid only when the booked meeting occurred.",
    people: "LinkedIn search results name Marcus Harmon (Senior Manager, Sales Development), Tara Glickman (Sales Development Manager) and Charles Collins (Sales Development Manager). Titles come from search snippets and were not confirmed on the profiles. Recruiter for this opening: not found in public sources checked on Dec 17, 2026.",
    pmFit: "Your background lines up with what the posting prefers. It lists sales or recruiting experience as preferred, and as CEO and founder of ABQ Maintenance (1999–2020) you did outbound B2B account acquisition with Fortune 500 national accounts and ran full-cycle recruiting and training. Your MSPM in project management shows up in how you run outreach: target lists, cadences, milestones and weekly numbers tracked in Salesforce, which the posting names as the CRM. Canary sells agentic AI, and you have built agentic AI systems at Coficube, so you can talk credibly about AI Voice and AI guest messaging with hotel operators. The main gap is location: you are near Redondo Beach and this is a hybrid New York role.",
    questions: [
      "What is the monthly or weekly SDR quota for qualified leads or meetings held, and what share of the SDR team hit it last quarter?",
      "How often have SDR quotas or commission rules changed in the past year, and how is the team told?",
      "What does the path from SDR look like (SDR to ISR to AE, or SDR to AE), and how long does it usually take?",
      "Is relocation assistance offered, or is the role only open to people already in New York? The application asks whether you'd relocate at your own expense.",
      "Which hotel segments and personas do New York SDRs target: independent hotels, management companies, or enterprise brands?",
      "What does ramp and training look like in the first 90 days?",
    ],
    pitch: "I'm drawn to Canary because it sells hotels something measurable: faster check-in, more upsell revenue, and AI that answers guest calls and messages when the front desk is stretched. I spent two decades running a B2B services company, where I did outbound selling to national accounts, including Fortune 500 clients, and ran recruiting and training. I also hold a master's in project management, so I run outreach as a plan with targets, cadences and tracked numbers. And I've built agentic AI systems myself, so I can explain Canary's AI products in plain terms to a hotel GM. I'd bring persistence on the phones, organized follow-up, and real curiosity about how hotels operate.",
    sources: [
      { label: "Canary SDR posting (Lever)", href: "https://jobs.lever.co/canarytechnologies/d7761d81-8688-48fb-9ace-ab1d3a7bf190" },
      { label: "Canary SDR application form (Lever)", href: "https://jobs.lever.co/canarytechnologies/d7761d81-8688-48fb-9ace-ab1d3a7bf190/apply" },
      { label: "LinkedIn: Canary SDR", href: "https://www.linkedin.com/jobs/view/sales-development-representative-at-canary-technologies-4494689856" },
      { label: "Built In NYC: Canary SDR (hybrid, $75K–$80K)", href: "https://www.builtinnyc.com/job/sales-development-representative/12489169" },
      { label: "Canary: About us and offices", href: "https://www.canarytechnologies.com/company" },
      { label: "RepVue: Canary Technologies", href: "https://www.repvue.com/companies/CanaryTechnologies" },
      { label: "RepVue: Canary SDR salary", href: "https://www.repvue.com/companies/CanaryTechnologies/salaries/sales-development-representative" },
      { label: "RepVue: former SDR review (2024)", href: "https://www.repvue.com/companies/CanaryTechnologies/reviews/canarytechnologies-review-m95gexy3" },
      { label: "Glassdoor: Canary reviews", href: "https://www.glassdoor.com/Reviews/Canary-Technologies-Reviews-E2588377.htm" },
      { label: "Glassdoor: Canary reviews mentioning colleagues (SDR quota comments)", href: "https://www.glassdoor.com/Reviews/Canary-Technologies-colleague-Reviews-EI_IE2588377.0,19_KH20,29.htm" },
      { label: "Glassdoor: Canary SDR interview experiences", href: "https://www.glassdoor.com/Interview/Canary-Technologies-Sales-Development-Representative-SDR-Interview-Questions-EI_IE2588377.0,19_KO20,56.htm" },
      { label: "eTip: Canary competitors (2026)", href: "https://etip.com/canary-technologies-competitors/" },
    ],
    extra: [
      { heading: "Location, pay, and what it means for you", items: [
        "Hybrid, New York, NY. The application says the team is typically in the office Mondays, Wednesdays and Thursdays and asks applicants to confirm they can commit to that schedule. (Lever application)",
        "The application asks: \"If located outside of the posting location, are you open to relocation at your own expense?\" So expect to relocate to New York at your own cost unless they say otherwise. (Lever application)",
        "Target cash compensation $75,000–$80,000, including a fixed salary and uncapped commission paid monthly, plus a stock option grant subject to board approval. (Lever posting)",
        "RepVue SDR data (5 ratings, updated Dec 2026): median base $52,500, median OTE $77,500, top performer $84,000; 68/32 mix.",
        "Perks listed: unlimited PTO, monthly company-wide Canary Days off, birthday holiday, office-exchange travel stipend, hotel discounts, learning stipend.",
      ] },
      { heading: "Signals: ratings, quota, growth", items: [
        "Glassdoor: 4.4/5 from 78 reviews, 80% would recommend, 87% approve of the CEO. Compensation and benefits is the lowest category at 3.9. (Glassdoor)",
        "RepVue: score 79.61 from 45 ratings; culture and leadership 3.8 (81st percentile of leisure/hospitality); product-market fit 4.1; professional development and training 2.8; inbound lead flow 2.4 (31st percentile). RepVue says quota attainment is better than the industry average, but the exact percentage was hidden on the page. (RepVue)",
        "Glassdoor SDR interviews: rated average difficulty, 90% positive experience, about 21 days to hire on average (10 reports). One Aug 2026 candidate had 3 interviews: two with Sales Development managers, then a sales director. One 2025 candidate had five rounds from HR to VP in two weeks. Questions reported: \"What research did you do about Canary prior to interviewing?\" and past experience related to the role. Skills tests make up 24% of reported stages. (Glassdoor)",
        "Growth: Series D at about $600M (2025), OpenKey acquisition (Feb 2026), new AI products (2026). No layoffs found.",
      ] },
      { heading: "Talking points for your application", items: [
        "Sales and recruiting experience, which the posting lists as preferred: outbound B2B selling to national accounts including Fortune 500 clients, and full-cycle recruiting, as founder and CEO of ABQ Maintenance.",
        "Quota discipline and grit: the posting stresses weekly goals and self-accountability. Talk about tracking weekly numbers and following up persistently.",
        "Agentic AI fluency: you build agentic AI systems, and Canary sells an agentic AI platform (AI Voice, AI Guest Messaging, Agentic Sales Coordinator).",
        "Project management: your MSPM supports organized prospecting, Salesforce hygiene and working to a pipeline plan with AEs.",
        "Answer the relocation question up front and honestly; decide before applying whether you'd move to New York.",
      ] },
      { heading: "Likely interview questions and suggested answers", qa: [
        { q: "Tell me about yourself.", a: "I founded and ran ABQ Maintenance for about 20 years, doing outbound B2B sales to national accounts, including Fortune 500 clients, and leading recruiting and training. I have a master's in project management, and recently I've been building agentic AI products. Now I'm moving into SDR work because I like the phone, measurable goals, and learning a sales process from the ground up." },
        { q: "What research did you do about Canary?", a: "Canary is an agentic AI guest-management platform used by more than 20,000 hotels, including Marriott, Four Seasons and Wyndham. It raised an $80M Series D in 2025, bought OpenKey in February 2026, and swept the 2026 HotelTechAwards. For SDRs I read that activity volume drives commission, so I'd expect a high-dial, phone-first role." },
        { q: "Why sales, and why an SDR role at this stage of your career?", a: "Sales has always been part of what I did as a business owner: finding accounts, cold outreach, handling objections and closing. I want to do it full time in tech, and an SDR seat is where I'd learn Canary's buyers and process while contributing pipeline right away." },
        { q: "How do you handle rejection on the phone?", a: "I treat each no as information. After a brush-off I note the objection, adjust the opener or timing, and move to the next dial. What keeps me steady is the weekly number: I focus on the activities I control." },
        { q: "Are you open to relocating to New York and working in the office Monday, Wednesday and Thursday?", a: "Answer honestly. If yes: \"Yes, I'm open to relocating to New York and can commit to the Monday, Wednesday, Thursday office schedule.\" If undecided, ask whether any remote or other-hub arrangement exists before committing." },
        { q: "Mock cold call to a hotel GM.", a: "Use a permission-based opener, ask one pain question (front desk load, upsell revenue, guest response times), qualify briefly, and ask for a specific 15–20 minute meeting time. Practice the \"send me an email\" and \"we already have a vendor\" objections." },
      ] },
      { heading: "Sample 30-second cold-call opener to a hotel GM", text: "\"Hi [Name], this is Bret Kuhne with Canary Technologies. I'll be brief. We work with hotels like Marriott, Four Seasons and Wyndham on mobile check-in, upsells and AI that answers guest calls and messages when the front desk is busy. The reason for my call: a lot of GMs tell us their team spends too much time on check-in lines and guest requests instead of selling upgrades. How are you handling check-in and guest messaging at your property today?\"" },
      { heading: "MEDDIC sketch for a typical Canary prospect (suggested, not sourced)", items: [
        "Metrics: front-desk time per check-in, upsell and upgrade revenue, guest response times, direct bookings captured by phone, staff tip income.",
        "Economic buyer: hotel GM or owner; for groups, a regional or corporate operations or technology leader.",
        "Decision criteria: PMS and door-lock integration, guest adoption, ease for staff, revenue lift, security (Canary cites SOC and PCI v4 certifications).",
        "Decision process: GM evaluates, ownership or management company approves budget; brand-level deals go through corporate.",
        "Identify pain: long check-in lines, understaffed front desk, missed upsell revenue, slow guest responses, legacy key cards.",
        "Champion: front office manager or rooms division leader who feels the daily workload.",
      ] },
      { heading: "Red flags and open questions", items: [
        "Location: hybrid in New York, three office days a week, with a relocation-at-your-own-expense question. This is the biggest issue for you from Redondo Beach.",
        "Quota complaints: former SDRs on Glassdoor (2022) described quotas changing every month or two and low morale; a 2024 employee said most of the sales team was well below targets; a 2025 former AE said few AEs hit quota. These are older, anonymous reviews. (Glassdoor)",
        "Training and inbound leads score low on RepVue (2.8 and 2.4); a 2024 former SDR said leads were recycled and training was mostly weekly metric reviews.",
        "An Aug 2026 Glassdoor review from an AE alleged undisclosed screenshot monitoring software; a 2026 review alleged poor treatment of women. Single anonymous reviews, unverified.",
        "Base pay: RepVue median SDR base is $52,500, so most of the upside depends on commission.",
        "Open questions: exact quota, share of SDRs at quota, relocation help, promotion path timing, and whether the hiring manager is one of the named sales development managers.",
      ] },
    ],
  },
};

function ResearchTab(props: { data: HubData; update: (d: HubData) => void; selectedId: string; onSelect: (id: string) => void }) {
  const { data, update, selectedId, onSelect } = props;
  const apps = data.apps;
  if (apps.length === 0) return <><HelpPanel id="research" data={data} update={update} /><Section heading="Research"><Text>Add an application in the tracker to get a research section for it.</Text></Section></>;
  const current = apps.find((a) => a.id === selectedId) ?? apps[0];
  const r = RESEARCH[current.id];
  const notes = data.researchNotes ?? {};
  const setNote = (v: string) => update({ ...data, researchNotes: { ...notes, [current.id]: v } });
  const [tailorOpen, setTailorOpen] = useState(false);
  const options = apps.map((a) => ({ value: a.id, label: a.company + (a.role && !a.role.startsWith("Not named") ? " — " + a.role : "") + (RESEARCH[a.id] ? "" : " (not researched yet)") }));
  return (
    <>
      <HelpPanel id="research" data={data} update={update} />
      <Section heading="Company research" caption="Pick a job to see its research. Each tracker row also has a Research button that opens it here.">
        <Select label="Job" options={options} value={current.id} onChange={onSelect} />
        <Text><strong>{current.company}</strong>{" · " + (current.role || "Role not set") + " · " + current.status + (current.dateApplied ? " · applied " + fmtDate(current.dateApplied) : "")}</Text>
        <ButtonRow><Button label="Tailor with Resume Bot" variant="primary" onClick={() => setTailorOpen(true)} /></ButtonRow>
      </Section>
      {tailorOpen ? <ResumeBotPanel key={current.id} data={data} update={update} appId={current.id} job={current} onClose={() => setTailorOpen(false)} /> : null}
      {r ? (
        <>
          <Section heading="Role">
            <Text>{r.role}</Text>
            {r.posting ? <Text><ExtLink href={r.posting.href}>{r.posting.label}</ExtLink></Text> : null}
          </Section>
          <Section heading="Company, product, and customers">
            <Rows rows={[
              { title: "What they do", detail: r.about },
              { title: "Product", detail: r.product },
              { title: "Target customers / buyers", detail: r.icp },
              { title: "Size, funding, HQ", detail: r.size },
            ]} />
          </Section>
          <Section heading="Recent news">
            <BulletList items={r.news.map((n) => ({ text: <>{n.text} <ExtLink href={n.src.href}>{n.src.label}</ExtLink></> }))} />
          </Section>
          <Section heading="Sales org and hiring contacts">
            <Rows rows={[
              { title: "Sales / SDR org", detail: r.org },
              { title: "Recruiter / hiring manager", detail: r.people },
            ]} />
          </Section>
          <Section heading="How your project management background fits">
            <Text>{r.pmFit}</Text>
          </Section>
          <Section heading="Questions to ask in the interview">
            <BulletList items={r.questions} />
          </Section>
          <Section heading="30-second “why this company” pitch">
            <Text>{r.pitch}</Text>
          </Section>
          {(r.extra ?? []).map((x) => (
            <Section key={x.heading} heading={x.heading}>
              {x.text ? <Text>{x.text}</Text> : null}
              {x.items ? <BulletList items={x.items} /> : null}
              {x.qa ? <Rows rows={x.qa.map((p) => ({ title: p.q, detail: p.a }))} /> : null}
            </Section>
          ))}
          <Section heading="Sources">
            <BulletList items={r.sources.map((s) => ({ text: <ExtLink href={s.href}>{s.label}</ExtLink> }))} />
          </Section>
        </>
      ) : (
        <Section heading="Not researched yet">
          <Callout tone="info" lead="Ask build bot to research this job.">
            {"This application (" + current.company + ") was added after the research was prepared. Send a message asking to research " + current.company + ", and the findings will be added here."}
          </Callout>
        </Section>
      )}
      <Section heading="My notes" caption="Your notes for this job save automatically in this browser.">
        <TextArea label={"Notes on " + current.company} value={notes[current.id] ?? ""} onChange={setNote} placeholder="Contacts, interview dates, questions, impressions" rows={6} />
      </Section>
    </>
  );
}

// ---------- 5. planning & schedule ----------
type WeekGoalKey = "applications" | "followUps" | "dials" | "emails" | "trailhead" | "networking";
type WeekGoals = Record<WeekGoalKey, number>;
type PlanBlock = { id: string; day: string; time: string; activity: string };
type PlanEvent = { id: string; date: string; time: string; company: string; type: string; link: string; notes: string };
type WeekReview = { wins: string; blockers: string; focus: string };
type Planning = {
  goals: WeekGoals;
  manual: Record<string, { followUps?: number; networking?: number }>;
  blocks: PlanBlock[];
  events: PlanEvent[];
  reviews: Record<string, WeekReview>;
  // Time blocks saved for one specific date (YYYY-MM-DD). A date without an entry uses the weekly routine for its weekday.
  dayBlocks?: Record<string, PlanBlock[]>;
};

const WEEK_GOAL_KEYS: WeekGoalKey[] = ["applications", "followUps", "dials", "emails", "trailhead", "networking"];
const WEEK_GOAL_LABELS: Record<WeekGoalKey, string> = {
  applications: "Applications submitted", followUps: "Follow-ups sent", dials: "Practice dials",
  emails: "Practice emails", trailhead: "Trailhead modules completed", networking: "Networking / LinkedIn outreach",
};
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const ALL_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function weekdayOf(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return ALL_DAYS[new Date(y, m - 1, d).getDay()];
}
function fmtDayHeading(iso: string): string {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p = iso.split("-").map(Number);
  return weekdayOf(iso) + ", " + months[p[1] - 1] + " " + p[2];
}
function defaultBlocksForWeekday(day: string): PlanBlock[] {
  return defaultBlocks().filter((b) => b.day === day);
}
const EVENT_TYPES = ["Phone screen", "Interview", "Assessment", "Networking", "Other"];

function defaultBlocks(): PlanBlock[] {
  const routine: [string, string][] = [
    ["8:00–8:30 AM", "Review daily job postings digest"],
    ["8:30–10:00 AM", "Apply and tailor resume / cover letter"],
    ["10:00–11:00 AM", "Prospecting and cold-call practice (SDR training CRM)"],
    ["11:00 AM–12:00 PM", "Salesforce / Trailhead learning"],
    ["1:00–2:00 PM", "Networking and LinkedIn outreach"],
    ["2:00–3:00 PM", "Follow-ups on applications"],
    ["3:00–4:00 PM", "Interview prep"],
  ];
  const out: PlanBlock[] = [];
  for (const day of DAYS) routine.forEach((r, i) => out.push({ id: "def-" + day + "-" + i, day, time: r[0], activity: r[1] }));
  return out;
}
const DEFAULT_PLANNING: Planning = {
  goals: { applications: 10, followUps: 5, dials: 150, emails: 100, trailhead: 2, networking: 10 },
  manual: {},
  blocks: defaultBlocks(),
  events: [],
  reviews: {},
};
function getPlanning(d: HubData): Planning {
  const p = d.planning;
  if (!p) return DEFAULT_PLANNING;
  return {
    goals: { ...DEFAULT_PLANNING.goals, ...(p.goals ?? {}) },
    manual: p.manual ?? {},
    blocks: Array.isArray(p.blocks) ? p.blocks : DEFAULT_PLANNING.blocks,
    events: Array.isArray(p.events) ? p.events : [],
    reviews: p.reviews ?? {},
    dayBlocks: p.dayBlocks ?? {},
  };
}

function isoOf(d: Date): string {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function addDaysISO(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + n);
  return isoOf(dt);
}
function mondayOf(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(y, m - 1, d).getDay();
  return addDaysISO(iso, dow === 0 ? -6 : 1 - dow);
}
function fmtTime(t: string): string {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  if (!Number.isFinite(h)) return t;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return h12 + ":" + String(m ?? 0).padStart(2, "0") + " " + suffix + " PT";
}

function TimeField(props: { label: string; value: string; onChange: (v: string) => void }) {
  const s = useFieldStyle();
  return (
    <Field label={props.label}>
      <input type="time" value={props.value} onChange={(e: ChangeEvent<HTMLInputElement>) => props.onChange(e.target.value)} style={s} />
    </Field>
  );
}

// ---------- US holidays (computed by rule for any year) ----------
type Holiday = { date: string; name: string; kind: "federal" | "slow" };

function nthWeekdayISO(year: number, month: number, weekday: number, n: number): string {
  const first = new Date(year, month - 1, 1).getDay();
  const day = 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
  return isoOf(new Date(year, month - 1, day));
}
function lastWeekdayISO(year: number, month: number, weekday: number): string {
  const last = new Date(year, month, 0);
  const back = (last.getDay() - weekday + 7) % 7;
  return isoOf(new Date(year, month - 1, last.getDate() - back));
}
function dowOf(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}
// Federal rule: Saturday holidays are observed Friday, Sunday holidays Monday.
function observedISO(iso: string): string {
  const dow = dowOf(iso);
  if (dow === 6) return addDaysISO(iso, -1);
  if (dow === 0) return addDaysISO(iso, 1);
  return iso;
}
function holidaysForYear(year: number): Holiday[] {
  const fixed: [number, number, string][] = [
    [1, 1, "New Year's Day"], [6, 19, "Juneteenth"], [7, 4, "Independence Day"], [11, 11, "Veterans Day"], [12, 25, "Christmas Day"],
  ];
  const out: Holiday[] = [];
  const addFederal = (actual: string, name: string) => {
    const obs = observedISO(actual);
    out.push({ date: actual, name: obs !== actual ? name + " (falls on a weekend)" : name, kind: "federal" });
    if (obs !== actual) out.push({ date: obs, name: name + " (observed)", kind: "federal" });
  };
  for (const [m, d, name] of fixed) addFederal(isoOf(new Date(year, m - 1, d)), name);
  out.push({ date: nthWeekdayISO(year, 1, 1, 3), name: "Martin Luther King Jr. Day", kind: "federal" });
  out.push({ date: nthWeekdayISO(year, 2, 1, 3), name: "Washington's Birthday (Presidents Day)", kind: "federal" });
  out.push({ date: lastWeekdayISO(year, 5, 1), name: "Memorial Day", kind: "federal" });
  out.push({ date: nthWeekdayISO(year, 9, 1, 1), name: "Labor Day", kind: "federal" });
  out.push({ date: nthWeekdayISO(year, 10, 1, 2), name: "Columbus Day / Indigenous Peoples' Day", kind: "federal" });
  const thanksgiving = nthWeekdayISO(year, 11, 4, 4);
  out.push({ date: thanksgiving, name: "Thanksgiving Day", kind: "federal" });
  out.push({ date: addDaysISO(thanksgiving, 1), name: "Day after Thanksgiving (slow hiring day)", kind: "slow" });
  out.push({ date: isoOf(new Date(year, 11, 24)), name: "Christmas Eve (slow hiring day)", kind: "slow" });
  out.push({ date: isoOf(new Date(year, 11, 31)), name: "New Year's Eve (slow hiring day)", kind: "slow" });
  return out;
}
function holidayMap(years: number[]): Record<string, Holiday[]> {
  const map: Record<string, Holiday[]> = {};
  for (const y of years) for (const h of holidaysForYear(y)) (map[h.date] ??= []).push(h);
  return map;
}
function holidayLabel(list: Holiday[] | undefined): string {
  return list ? list.map((h) => h.name).join(" · ") : "";
}
function upcomingHolidays(today: string, count: number): Holiday[] {
  const y = Number(today.slice(0, 4));
  const all = [...holidaysForYear(y), ...holidaysForYear(y + 1)].filter((h) => h.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const byDate: Holiday[] = [];
  for (const h of all) {
    const prev = byDate.find((x) => x.date === h.date);
    if (prev) prev.name += " · " + h.name; else byDate.push({ ...h });
  }
  return byDate.slice(0, count);
}
function monthLabel(ym: string): string {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const [y, m] = ym.split("-").map(Number);
  return months[m - 1] + " " + y;
}
function shiftMonth(ym: string, n: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}

function MiniCalendar(props: { month: string; onMonth: (ym: string) => void; selected: string; today: string; holidays: Record<string, Holiday[]>; busy: Set<string>; onPick: (iso: string) => void }) {
  const t = useGrokTheme();
  const [y, m] = props.month.split("-").map(Number);
  const firstDow = new Date(y, m - 1, 1).getDay();
  const daysInMonth = new Date(y, m, 0).getDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(props.month + "-" + String(d).padStart(2, "0"));
  while (cells.length % 7 !== 0) cells.push(null);
  const small = { fontSize: t.font.label.fontSize, lineHeight: t.font.label.lineHeight } as CSSProperties;
  return (
    <div style={{ maxWidth: 320, fontFamily: t.font.family, color: t.text.primary }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
        <button type="button" aria-label="Previous month" onClick={() => props.onMonth(shiftMonth(props.month, -1))} style={{ ...small, cursor: "pointer", background: "transparent", border: "1px solid " + t.border.default, borderRadius: t.radius.sm, color: t.text.primary, padding: "2px 8px" }}>‹</button>
        <span style={{ fontWeight: t.weight.semibold }}>{monthLabel(props.month)}</span>
        <button type="button" aria-label="Next month" onClick={() => props.onMonth(shiftMonth(props.month, 1))} style={{ ...small, cursor: "pointer", background: "transparent", border: "1px solid " + t.border.default, borderRadius: t.radius.sm, color: t.text.primary, padding: "2px 8px" }}>›</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div key={"h" + i} style={{ ...small, textAlign: "center", color: t.text.secondary }}>{d}</div>
        ))}
        {cells.map((iso, i) => {
          if (!iso) return <div key={"e" + i} />;
          const hol = props.holidays[iso];
          const isSel = iso === props.selected;
          const isToday = iso === props.today;
          const busy = props.busy.has(iso);
          return (
            <button
              key={iso}
              type="button"
              title={(fmtDayHeading(iso) + (hol ? " · " + holidayLabel(hol) : "") + (busy ? " · follow-ups or interviews" : ""))}
              onClick={() => props.onPick(iso)}
              style={{
                ...small, cursor: "pointer", padding: "3px 0 2px", borderRadius: t.radius.sm, textAlign: "center",
                color: t.text.primary,
                background: isSel ? t.fill.accentSubtle : hol ? t.fill.secondary : "transparent",
                border: isSel ? "2px solid " + t.border.focus : isToday ? "2px solid " + t.border.strong : "1px solid " + (hol ? t.border.default : "transparent"),
                fontWeight: hol || isToday ? t.weight.semibold : t.weight.regular,
                textDecoration: hol && hol.some((h) => h.kind === "federal") ? "underline" : "none",
              }}
            >
              {Number(iso.slice(8))}
              <span style={{ display: "block", height: 5 }}>
                {busy ? <span style={{ display: "inline-block", width: 4, height: 4, borderRadius: 9999, background: t.dataviz.categorical[0] }} /> : null}
              </span>
            </button>
          );
        })}
      </div>
      <div style={{ ...small, color: t.text.secondary, marginTop: 6 }}>
        Today has a dark outline, the selected day is highlighted, holidays are shaded (federal holidays underlined), and a dot marks follow-ups or interviews.
      </div>
    </div>
  );
}

const BLANK_EVENT: PlanEvent = { id: "", date: "", time: "", company: "", type: "Interview", link: "", notes: "" };
const BLANK_BLOCK: PlanBlock = { id: "", day: "Mon", time: "", activity: "" };

function PlanningTab(props: { data: HubData; update: (d: HubData) => void }) {
  const { data, update } = props;
  const plan = getPlanning(data);
  const today = todayISO();
  const thisMonday = mondayOf(today);
  const [week, setWeek] = useState<string>(thisMonday);
  const weekEnd = addDaysISO(week, 6);
  const inWeek = (iso: string) => !!iso && iso >= week && iso <= weekEnd;
  const save = (patch: Partial<Planning>) => update({ ...data, planning: { ...plan, ...patch } });

  const [evDraft, setEvDraft] = useState<PlanEvent>(BLANK_EVENT);
  const [evEditing, setEvEditing] = useState<string | null>(null);
  const [evOpen, setEvOpen] = useState(false);
  const [blDraft, setBlDraft] = useState<PlanBlock>(BLANK_BLOCK);
  const [blEditing, setBlEditing] = useState<string | null>(null);
  const [blOpen, setBlOpen] = useState(false);
  const [daySel, setDaySel] = useState<string>(todayISO());
  const [calMonth, setCalMonth] = useState<string>(todayISO().slice(0, 7));
  const theme = useGrokTheme();
  const [tailorBlock, setTailorBlock] = useState<string | null>(null);
  const [tailorPick, setTailorPick] = useState<string>("");
  const [manualJob, setManualJob] = useState<TailorJob>({ company: "", role: "", type: "SDR", link: "" });

  // goals progress
  const appsThisWeek = data.apps.filter((a) => inWeek(a.dateApplied) && a.status !== "Saved").length;
  const acts = data.activity.filter((a) => inWeek(a.date));
  const dials = acts.reduce((s, a) => s + (a.dials || 0), 0);
  const emails = acts.reduce((s, a) => s + (a.emails || 0), 0);
  const sfDone = data.salesforceDone ?? {};
  const sfDates = data.salesforceDoneAt ?? {};
  const trailhead = SF_PATH.filter((m) => sfDone[m.id] && inWeek(sfDates[m.id] ?? "")).length;
  const undated = SF_PATH.filter((m) => sfDone[m.id] && !sfDates[m.id]).length;
  const manual = plan.manual[week] ?? {};
  const actual: Record<WeekGoalKey, number> = {
    applications: appsThisWeek, followUps: manual.followUps ?? 0, dials, emails, trailhead, networking: manual.networking ?? 0,
  };
  const source: Record<WeekGoalKey, string> = {
    applications: "From tracker: applied dates this week", followUps: "Logged here", dials: "From SDR CRM activity log",
    emails: "From SDR CRM activity log", trailhead: "From Salesforce Training, modules marked done this week", networking: "Logged here",
  };
  const setManual = (k: "followUps" | "networking", v: string) => save({ manual: { ...plan.manual, [week]: { ...manual, [k]: num(v) } } });

  // agenda
  const followUps = data.apps
    .filter((a) => !!a.followUp && !CLOSED.includes(a.status))
    .sort((a, b) => a.followUp.localeCompare(b.followUp));
  const events = [...plan.events].sort((a, b) => (a.date + "T" + (a.time || "99")).localeCompare(b.date + "T" + (b.time || "99")));

  const saveEvent = () => {
    if (!evDraft.date) return;
    if (evEditing) save({ events: plan.events.map((e) => (e.id === evEditing ? { ...evDraft, id: evEditing } : e)) });
    else save({ events: [...plan.events, { ...evDraft, id: uid() }] });
    setEvOpen(false); setEvEditing(null); setEvDraft(BLANK_EVENT);
  };
  const saveBlock = () => {
    if (!blDraft.activity.trim()) return;
    const b = { ...blDraft, day: dayName };
    if (blEditing) saveDayBlocks(blocks.map((x) => (x.id === blEditing ? { ...b, id: blEditing } : x)));
    else saveDayBlocks([...blocks, { ...b, id: uid() }]);
    setBlOpen(false); setBlEditing(null); setBlDraft(BLANK_BLOCK);
  };
  const dayName = weekdayOf(daySel);
  const dayBlocksMap = plan.dayBlocks ?? {};
  const dayCustom = Object.prototype.hasOwnProperty.call(dayBlocksMap, daySel);
  const selYear = Number(daySel.slice(0, 4));
  const holidays = holidayMap([selYear - 1, selYear, selYear + 1, Number(calMonth.slice(0, 4)), Number(today.slice(0, 4)), Number(today.slice(0, 4)) + 1]);
  const dayHolidays = holidays[daySel];
  const isHoliday = !!dayHolidays && dayHolidays.length > 0;
  // Existing weekly routine blocks (saved by weekday) are shown for each matching date until that date is edited.
  // On a holiday, the default routine's apply / tailor blocks are left out.
  const routineBlocks = plan.blocks.filter((b) => b.day === dayName && !(isHoliday && /apply|tailor/i.test(b.activity)));
  const blocks: PlanBlock[] = dayCustom ? dayBlocksMap[daySel] : routineBlocks;
  const busyDates = new Set<string>([...followUps.map((a) => a.followUp), ...plan.events.map((e) => e.date)].filter(Boolean));
  const upcoming = upcomingHolidays(today, 5);
  const saveDayBlocks = (next: PlanBlock[]) => save({ dayBlocks: { ...dayBlocksMap, [daySel]: next } });
  const goDay = (iso: string) => { setDaySel(iso); setCalMonth(iso.slice(0, 7)); setBlOpen(false); setBlEditing(null); setTailorBlock(null); };
  const dayFollowUps = followUps.filter((a) => a.followUp === daySel || (daySel === today && a.followUp < today));
  const dayEvents = events.filter((e) => e.date === daySel);
  const review = plan.reviews[week] ?? { wins: "", blockers: "", focus: "" };
  const setReview = (patch: Partial<WeekReview>) => save({ reviews: { ...plan.reviews, [week]: { ...review, ...patch } } });

  return (
    <>
      <HelpPanel id="planning" data={data} update={update} />
      <Section heading="Week" caption="Goals, manual counts, and the review are kept per week (Monday to Sunday).">
        <ButtonRow>
          <Button label="Previous week" variant="quiet" onClick={() => setWeek(addDaysISO(week, -7))} />
          <Button label="This week" variant={week === thisMonday ? "primary" : "quiet"} onClick={() => setWeek(thisMonday)} />
          <Button label="Next week" variant="quiet" onClick={() => setWeek(addDaysISO(week, 7))} />
        </ButtonRow>
        <Text>{"Showing " + fmtDate(week) + " – " + fmtDate(weekEnd) + ". Today is " + fmtDate(today) + "."}</Text>
      </Section>

      <Section heading="Weekly goals" caption="Edit the targets; progress updates from your tracker, SDR CRM log, and Salesforce Training.">
        <Table
          columns={["Goal", "Target", "Progress", "Source"]}
          align={["start", "end", "start", "start"]}
          rows={WEEK_GOAL_KEYS.map((k) => {
            const g = plan.goals[k]; const v = actual[k];
            const pct = g > 0 ? Math.round((v / g) * 100) : 0;
            return [
              WEEK_GOAL_LABELS[k],
              <Input type="number" value={String(g)} onChange={(val) => save({ goals: { ...plan.goals, [k]: num(val) } })} />,
              g > 0 ? (v >= g ? { text: v + " of " + g + " · goal met", tone: "success" as const } : v + " of " + g + " · " + pct + "%") : String(v),
              source[k],
            ];
          })}
        />
        <FormGrid>
          <Input label="Follow-ups sent this week" type="number" value={String(manual.followUps ?? 0)} onChange={(v) => setManual("followUps", v)} />
          <Input label="Networking / LinkedIn outreach this week" type="number" value={String(manual.networking ?? 0)} onChange={(v) => setManual("networking", v)} />
        </FormGrid>
        {undated > 0 ? <Text>{undated + " Trailhead module" + (undated === 1 ? " was" : "s were") + " marked done before completion dates were tracked, so " + (undated === 1 ? "it is" : "they are") + " not counted toward a week."}</Text> : null}
      </Section>

      <Section heading={fmtDayHeading(daySel) + (daySel === today ? " (today)" : "")} caption="One day at a time: the time blocks, follow-ups, and interviews below are for this day. Weekends are included.">
        <ButtonRow>
          <Button label="Previous day" variant="quiet" onClick={() => goDay(addDaysISO(daySel, -1))} />
          <Button label="Today" variant={daySel === today ? "primary" : "quiet"} onClick={() => goDay(today)} />
          <Button label="Next day" variant="quiet" onClick={() => goDay(addDaysISO(daySel, 1))} />
        </ButtonRow>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "flex-start" }}>
          <MiniCalendar month={calMonth} onMonth={setCalMonth} selected={daySel} today={today} holidays={holidays} busy={busyDates} onPick={goDay} />
          <div style={{ flex: "1 1 240px", minWidth: 220 }}>
            <div style={{ fontWeight: theme.weight.semibold, marginBottom: 6 }}>Upcoming holidays</div>
            <Table
              columns={["Date", "Holiday"]}
              rows={upcoming.map((h) => [fmtDayHeading(h.date), h.name])}
            />
          </div>
        </div>
        {isHoliday ? (
          <Callout lead={holidayLabel(dayHolidays)}>
            {dayHolidays!.some((h) => h.kind === "federal")
              ? "Most recruiters are out, so make it a light day: research companies or do training."
              : "Hiring often slows down on this day, so keep it light: research companies, follow up, or do training."}
          </Callout>
        ) : null}
      </Section>

      <Section heading={"Time blocks for " + fmtDayHeading(daySel)} caption={dayCustom ? "Saved for this date. Edit, delete, or add blocks to fit your day." : isHoliday ? "Holiday: your weekly " + dayName + " routine is shown without the apply and tailor blocks." : "Showing your weekly " + dayName + " routine. Editing a block saves the change for this date only."}>
        <ButtonRow>
          <Button label="Add block" icon="plus" variant="primary" onClick={() => { setBlDraft({ ...BLANK_BLOCK, day: dayName }); setBlEditing(null); setBlOpen(true); }} />
          <Button label="Reset this day to suggested default" variant="quiet" onClick={() => saveDayBlocks(defaultBlocksForWeekday(dayName).filter((b) => !(isHoliday && /apply|tailor/i.test(b.activity))).map((b) => ({ ...b, id: uid() })))} />
          {dayCustom ? <Button label="Use weekly routine" variant="quiet" onClick={() => { const m = { ...dayBlocksMap }; delete m[daySel]; save({ dayBlocks: m }); }} /> : null}
        </ButtonRow>
        {blOpen ? (
          <>
            <FormGrid>
              <Input label="Time" value={blDraft.time} onChange={(v) => setBlDraft({ ...blDraft, time: v })} placeholder="e.g. 8:30–10:00 AM" />
              <Input label="Activity" value={blDraft.activity} onChange={(v) => setBlDraft({ ...blDraft, activity: v })} />
            </FormGrid>
            <ButtonRow>
              <Button label={blEditing ? "Save changes" : "Save block"} variant="primary" onClick={saveBlock} disabled={!blDraft.activity.trim()} />
              <Button label="Cancel" variant="quiet" onClick={() => { setBlOpen(false); setBlEditing(null); }} />
            </ButtonRow>
          </>
        ) : null}
        {blocks.length > 0 ? (
          <Table
            columns={["Time", "Activity", ""]}
            rows={blocks.map((b) => [
              b.time || "—", b.activity,
              <ButtonRow>
                {/apply|tailor/i.test(b.activity) ? <Button label="Tailor with Resume Bot" variant="quiet" onClick={() => { setTailorBlock(b.id); if (!tailorPick) setTailorPick(data.apps[0]?.id ?? "__new"); }} /> : null}
                <Button label="Edit" variant="quiet" onClick={() => { setBlDraft({ ...b }); setBlEditing(b.id); setBlOpen(true); }} />
                <Button label="Delete" variant="quiet" onClick={() => saveDayBlocks(blocks.filter((x) => x.id !== b.id))} />
              </ButtonRow>,
            ])}
          />
        ) : null}
        {tailorBlock ? (
          <>
            <Text>Choose which application to tailor for.</Text>
            <FormGrid>
              <Select
                label="Application"
                options={[...data.apps.map((a) => ({ value: a.id, label: a.company + (a.role ? " — " + a.role : "") })), { value: "__new", label: "A job not yet in the tracker" }]}
                value={tailorPick || "__new"}
                onChange={setTailorPick}
              />
            </FormGrid>
            {tailorPick === "__new" || !data.apps.some((a) => a.id === tailorPick) ? (
              <FormGrid>
                <Input label="Company" value={manualJob.company} onChange={(v) => setManualJob({ ...manualJob, company: v })} />
                <Input label="Role" value={manualJob.role} onChange={(v) => setManualJob({ ...manualJob, role: v })} />
                <Select<RoleType> label="Role type" options={ROLE_TYPES} value={manualJob.type as RoleType} onChange={(v) => setManualJob({ ...manualJob, type: v })} />
                <Input label="Posting link" value={manualJob.link} onChange={(v) => setManualJob({ ...manualJob, link: v })} placeholder="https://" />
              </FormGrid>
            ) : null}
          </>
        ) : null}
      </Section>
      {tailorBlock ? (() => {
        const picked = data.apps.find((a) => a.id === tailorPick);
        return <ResumeBotPanel key={picked ? picked.id : "new"} data={data} update={update} appId={picked ? picked.id : null} job={picked ?? manualJob} onClose={() => setTailorBlock(null)} />;
      })() : null}

      <Section heading={"Follow-ups for " + fmtDayHeading(daySel)} caption={daySel === today ? "Follow-up dates from your application tracker for this day, plus any overdue follow-ups." : "Follow-up dates from your application tracker for this day."}>
        {dayFollowUps.length > 0 ? (
          <Table
            columns={["Follow-up", "Company", "Role", "Status", "Next step", "Contact"]}
            rows={dayFollowUps.map((a) => {
              const od = a.followUp < today;
              return [
                od ? <Status tone="danger">{"Overdue: " + fmtDate(a.followUp)}</Status> : fmtDate(a.followUp) + (a.followUp === today ? " (today)" : ""),
                a.company, a.role || "—", a.status, a.nextStep || "—", a.contact || "—",
              ];
            })}
          />
        ) : (
          <Text>No follow-ups for this day. Add a follow-up date to an application in the tracker and it will appear on that day.</Text>
        )}
      </Section>

      <Section heading={"Interviews & events for " + fmtDayHeading(daySel)}>
        <ButtonRow>
          <Button label="Add event" icon="plus" variant="primary" onClick={() => { setEvDraft({ ...BLANK_EVENT, date: daySel }); setEvEditing(null); setEvOpen(true); }} />
        </ButtonRow>
        {evOpen ? null : dayEvents.length === 0 ? <Text>No interviews or events on this day.</Text> : null}
        {evOpen ? (
          <>
            <FormGrid>
              <DateField label="Date" value={evDraft.date} onChange={(v) => setEvDraft({ ...evDraft, date: v })} />
              <TimeField label="Time (PT)" value={evDraft.time} onChange={(v) => setEvDraft({ ...evDraft, time: v })} />
              <Input label="Company" value={evDraft.company} onChange={(v) => setEvDraft({ ...evDraft, company: v })} />
              <Select label="Type" options={EVENT_TYPES} value={evDraft.type} onChange={(v) => setEvDraft({ ...evDraft, type: v })} />
              <Input label="Link" value={evDraft.link} onChange={(v) => setEvDraft({ ...evDraft, link: v })} placeholder="Meeting or posting link" />
            </FormGrid>
            <TextArea label="Prep notes" value={evDraft.notes} onChange={(v) => setEvDraft({ ...evDraft, notes: v })} rows={3} />
            <ButtonRow>
              <Button label={evEditing ? "Save changes" : "Save event"} variant="primary" onClick={saveEvent} disabled={!evDraft.date} />
              <Button label="Cancel" variant="quiet" onClick={() => { setEvOpen(false); setEvEditing(null); }} />
            </ButtonRow>
          </>
        ) : null}
        {dayEvents.length > 0 ? (
          <Table
            columns={["Date", "Time", "Company", "Type", "Prep notes", ""]}
            rows={dayEvents.map((e) => [
              e.date < today ? <span style={{ opacity: 0.6 }}>{fmtDate(e.date) + " (past)"}</span> : fmtDate(e.date) + (e.date === today ? " (today)" : ""),
              e.time ? fmtTime(e.time) : "—",
              e.link ? <ExtLink href={/^https?:\/\//i.test(e.link) ? e.link : "https://" + e.link}>{e.company || "Link"}</ExtLink> : (e.company || "—"),
              e.type,
              e.notes || "—",
              <ButtonRow>
                <Button label="Edit" variant="quiet" onClick={() => { setEvDraft({ ...e }); setEvEditing(e.id); setEvOpen(true); }} />
                <Button label="Delete" variant="quiet" onClick={() => save({ events: plan.events.filter((x) => x.id !== e.id) })} />
              </ButtonRow>,
            ])}
          />
        ) : null}
      </Section>

      <Section heading="Weekly review" caption={"Reflection for the week of " + fmtDate(week) + "."}>
        <TextArea label="Wins" value={review.wins} onChange={(v) => setReview({ wins: v })} rows={3} />
        <TextArea label="Blockers" value={review.blockers} onChange={(v) => setReview({ blockers: v })} rows={3} />
        <TextArea label="Next week's focus" value={review.focus} onChange={(v) => setReview({ focus: v })} rows={3} />
      </Section>
    </>
  );
}

// ---------- 6. Resume Bot requests ----------
type ResumeDocStatus = "Not started" | "Requested" | "Draft ready" | "Sent with application";
const RESUME_STATUSES: ResumeDocStatus[] = ["Not started", "Requested", "Draft ready", "Sent with application"];
const RESUME_BOT_LINK = "grokbot://app/v1/agent?id=ca74068b-34ff-484f-9e54-95f8f664b4b4";
type TailorJob = { company: string; role: string; type: string; link: string };

function buildResumeRequest(job: TailorJob, research: Research | undefined, notes: string): string {
  const lines: string[] = [];
  lines.push("Hi Resume Bot, please tailor my resume and write a cover letter for this posting.");
  lines.push("");
  lines.push("Company: " + (job.company || "Not set"));
  lines.push("Role: " + (job.role || "Not set"));
  lines.push("Role type: " + (job.type || "Not set"));
  lines.push("Posting link: " + (job.link || "Not set"));
  lines.push("");
  lines.push("Key research points:");
  if (research) {
    lines.push("- What the company does: " + research.about + (research.product ? " " + research.product : ""));
    lines.push("- ICP / target customers: " + research.icp);
    lines.push("- Why this company (pitch): " + research.pitch);
    lines.push("- How my MS in Project Management fits: " + research.pmFit);
  } else {
    lines.push("- No research has been prepared for this job yet. Please use the posting link and the company website.");
    lines.push("- Background: I hold an MS in Project Management from Embry-Riddle; please connect planning, tracking, stakeholder communication, and follow-through to this role.");
  }
  if (notes.trim()) {
    lines.push("");
    lines.push("My notes on this job: " + notes.trim());
  }
  lines.push("");
  lines.push("Please send back a tailored resume and a cover letter for this posting.");
  return lines.join("\n");
}

function ResumeBotPanel(props: { data: HubData; update: (d: HubData) => void; appId: string | null; job: TailorJob; onClose: () => void }) {
  const { data, update, appId, job } = props;
  const app = appId ? data.apps.find((a) => a.id === appId) : undefined;
  const research = appId ? RESEARCH[appId] : undefined;
  const notes = appId ? (data.researchNotes ?? {})[appId] ?? "" : "";
  const request = buildResumeRequest(app ?? job, research, notes);
  const docs = data.resumeDocs ?? {};
  const mine = appId ? docs[appId] ?? {} : {};
  const setDocs = (patch: { status?: ResumeDocStatus; link?: string }) => {
    if (!appId) return;
    update({ ...data, resumeDocs: { ...docs, [appId]: { ...mine, ...patch } } });
  };
  return (
    <Section heading={"Tailor with Resume Bot: " + ((app ?? job).company || "new job")} collapsible defaultOpen>
      <Text>Copy the request below and paste this into Resume Bot's chat. You can also try <a href={RESUME_BOT_LINK}>Open Resume Bot</a>.</Text>
      <CodeBlock maxHeight={360}>{request}</CodeBlock>
      {appId ? (
        <FormGrid>
          <Select<ResumeDocStatus> label="Resume/cover letter status" options={RESUME_STATUSES} value={mine.status ?? "Not started"} onChange={(v) => setDocs({ status: v })} />
          <Input label="Link to final docs" value={mine.link ?? ""} onChange={(v) => setDocs({ link: v })} placeholder="https://" />
        </FormGrid>
      ) : (
        <Text>This job is not in the tracker, so there is no resume/cover letter status to save for it. Add it to the tracker to track its status.</Text>
      )}
      <ButtonRow><Button label="Close" variant="quiet" onClick={props.onClose} /></ButtonRow>
    </Section>
  );
}

function docsLinkCell(link: string | undefined) {
  const l = (link ?? "").trim();
  if (!l) return "—";
  return <ExtLink href={/^https?:\/\//i.test(l) ? l : "https://" + l}>Final docs</ExtLink>;
}

// ---------- 7. help panels ----------
type HelpContent = { purpose: string; steps: string[]; tips: string[] };
const HELP: Record<string, HelpContent> = {
  tracker: {
    purpose: "Keep every job you save or apply to in one place, with its status and next follow-up.",
    steps: [
      "Click Add application and fill in the company, role, role type, posting link, and status.",
      "Add a next step and follow-up date so you know when to check back.",
      "Update the status as things move, from Saved to Applied, Phone screen, Interview, or Offer.",
      "Use the filters and sort options to focus on one status or role type.",
      "Click Fill with Agent on a row to open the Auto-fill Agent tab with that job selected, then click Start fill in Chrome to launch Chrome (the hub never submits the employer form for you).",
      "Click Research on a row to see company research, or Tailor with Resume Bot to get a resume and cover letter request.",
    ],
    tips: [
      "The 9 Greenhouse applications already here were imported from your Gmail confirmation emails. To add new ones, ask build bot to import new applications from Gmail.",
      "Overdue follow-ups are flagged in red so you can spot them quickly.",
      "Changes save in this browser. Make a small change and reload the page to check that it sticks.",
    ],
  },
  crm: {
    purpose: "Practice the SDR prospecting workflow: prospects, cadences, activity logging, and daily goals.",
    steps: [
      "Set your daily goals for dials, connects, emails, and meetings.",
      "Add practice prospects, or use the ones marked Practice example.",
      "Open a prospect in Sales Navigator with Find in Sales Navigator, or use the LinkedIn link if you don't have a Sales Navigator seat.",
      "Work the cadence and click Mark done after each call, email, or LinkedIn touch.",
      "Practice qualifying a deal with the MEDDEC deal coach: click Open MEDDEC coach, add a deal, and answer its interview questions.",
      "Under Practice deals: your applied companies, pick one of the 9 companies, copy its deal notes with Copy deal for MEDDEC, and use them to answer the coach.",
      "Log your dials, connects, emails, and meetings, and move each prospect's stage as it progresses.",
    ],
    tips: [
      "Sales Navigator needs a subscription or free trial. Paste a lead's exact profile link into the Sales Nav URL field to open it directly.",
      "The Coaching tips section covers cadences, cold-call openers, objections, BANT, and MEDDIC.",
      "The MEDDEC deal coach link only opens on your Mac while it is running; the MEDDEC deal coach section shows how to start it.",
      "Changes save in this browser. Reload the page to check that they stick.",
    ],
  },
  prep: {
    purpose: "Get ready for SDR, BDR, and recruiter interviews with common questions, guidance, and a mock cold call.",
    steps: [
      "Read how your project management background translates to sales and recruiting.",
      "Pick All, SDR / BDR, or Recruiter to filter the questions.",
      "Read the guidance for a question, then write your own answer below it.",
      "Practice the mock cold call out loud and write your script in the notes box.",
    ],
    tips: [
      "Your answers save automatically in this browser. Reload the page to check that they are still there.",
      "Use the Research tab to prepare company-specific answers before an interview.",
    ],
  },
  sf: {
    purpose: "Learn Salesforce CRM for SDR and BDR roles with free Trailhead lessons and hands-on practice.",
    steps: [
      "Create a free Trailhead account and sign up for a free Developer Edition org.",
      "Work through the learning path in order, opening each module link.",
      "Click Mark done as you finish each setup step and module.",
      "Try the hands-on SDR exercises in your practice org.",
      "Use the glossary when a Salesforce term is unfamiliar.",
    ],
    tips: [
      "Modules you mark done are counted in your weekly Trailhead goal on the Planning & Schedule tab.",
      "Progress saves in this browser. Reload the page to check that it sticks.",
    ],
  },
  research: {
    purpose: "See company research for each job: what they do, who they sell to, recent news, and how to pitch yourself.",
    steps: [
      "Pick a job from the Job menu, or click Research on a tracker row.",
      "Read the company, product, customers, and recent news.",
      "Review how your project management background fits and the why-this-company pitch.",
      "Use the interview questions to prepare.",
      "Click Tailor with Resume Bot to build a request that includes this research.",
      "Write your own notes at the bottom.",
    ],
    tips: [
      "Added a new job? Ask build bot to research it, and the findings will be added here.",
      "Tailor with Resume Bot shows a request you can copy and paste into Resume Bot's chat.",
      "Your notes save in this browser. Reload the page to check that they stick.",
    ],
  },
  planning: {
    purpose: "Plan your week: set goals, follow a daily routine, see upcoming follow-ups and interviews, and reflect.",
    steps: [
      "Use Previous week, This week, and Next week to move between weeks.",
      "Edit your weekly goal targets and watch progress update, and enter follow-ups sent and networking outreach for the week yourself.",
      "Use Previous day, Today, and Next day, or click a date on the small month calendar, to view one day at a time, including weekends. It opens on today.",
      "Adjust that day's time blocks to fit, and use Tailor with Resume Bot on the apply-and-tailor blocks.",
      "Check that day's follow-ups, and add interviews and events.",
      "At the end of the week, fill in the weekly review.",
    ],
    tips: [
      "The calendar marks today, the selected day, and US holidays, and a dot marks days with follow-ups or interviews. Use the arrows to change month.",
      "Holidays include federal holidays, with observed dates when they fall on a weekend, plus slow hiring days like Christmas Eve, New Year's Eve, and the day after Thanksgiving. On a holiday the default apply blocks are left out.",
      "Your earlier weekly routine still shows on each matching day. Once you edit a day's blocks, that date keeps its own saved blocks. Changes save in this browser, so reload the page to check that they stick.",
    ],
  },
  skills: {
    purpose: "See which CRMs, sales tools, and skills the jobs in your tracker ask for, and where you already match or have a gap.",
    steps: [
      "Look at the summary table for how many job descriptions were analyzed and the top CRM, tool, and skill.",
      "Switch between CRMs & Tools, Core Skills, and Experience & Domain.",
      "Click a bar to see the companies that ask for it, plus a note on whether you already have it or it's a gap to build.",
      "Click the bar again to close it.",
    ],
    tips: [
      "Each job counts once per skill or tool, even if the posting mentions it several times. Percentages are out of the job descriptions analyzed.",
      "The have-it notes are based on your Dec 15 resume. Your Salesforce gap can be closed with the Salesforce Training tab.",
      "Counts are a snapshot from Dec 17, 2026. Ask build bot to recount after new jobs are added.",
    ],
  },
};

// ---------- Skills & CRMs tab (BB-16, Dec 17, 2026) ----------
// Tallies from the full job descriptions of the 35 active tracker rows (Canary and new-grad/internship rows excluded).
type SkillCat = "tools" | "skills" | "domain";
type SkillItem = { cat: SkillCat; name: string; companies: string[]; bret: string; tone: "have" | "partly" | "gap" | "unknown" };
const SKILLS_JDS_ANALYZED = 35;
const SKILLS_JOBS_TOTAL = 35;
const SKILLS_JOBS: string[] = ["Swoogo", "Siteline", "Ascend", "Remote People", "Uare.ai", "UpKeep", "Monograph", "AMAROK", "Orkes", "Vertafore", "Landing", "Atlassian", "The Toro Company", "ServiceTitan", "ClassPass", "roommaster (Valsoft)", "Box (San Francisco)", "Box (Chicago)", "DoorDash", "Tanium", "MongoDB", "LEAP Legal Software", "Evernest", "Socket", "Mapbox", "Versa Networks", "Netwrix", "NETGEAR (Exium)", "The RealReal", "RELX (LexisNexis)", "Sana Benefits", "Zip", "Sharp Performance", "Northwood Space", "SBT Global"];
const SKILL_ITEMS: SkillItem[] = [
  { cat: "tools", name: "CRM in general (named or unnamed)", companies: ["Swoogo", "Siteline", "Remote People", "Uare.ai", "UpKeep", "AMAROK", "Orkes", "Vertafore", "Landing", "Atlassian", "ServiceTitan", "ClassPass", "roommaster (Valsoft)", "Box (San Francisco)", "Box (Chicago)", "DoorDash", "Tanium", "LEAP Legal Software", "Evernest", "Socket", "Mapbox", "Versa Networks", "Netwrix", "NETGEAR (Exium)", "The RealReal", "RELX (LexisNexis)", "Sana Benefits", "Zip", "Sharp Performance"], bret: "Gap to build. 29 of 35 postings mention a CRM or Salesforce/HubSpot. Your resume doesn't name a CRM, so this is the biggest tool gap to close before interviews.", tone: "gap" },
  { cat: "tools", name: "Salesforce (incl. SFDC)", companies: ["Swoogo", "Siteline", "Ascend", "Remote People", "UpKeep", "AMAROK", "Vertafore", "Atlassian", "ServiceTitan", "ClassPass", "roommaster (Valsoft)", "Box (San Francisco)", "Box (Chicago)", "DoorDash", "Tanium", "LEAP Legal Software", "Mapbox", "Versa Networks", "NETGEAR (Exium)", "The RealReal", "RELX (LexisNexis)", "Zip", "Sharp Performance"], bret: "Gap to build. Your resume doesn't list Salesforce, and you told LEAP you have no Salesforce CRM experience. Free Salesforce Trailhead modules (plus the Salesforce Training tab on this hub) would let you say you know the basics.", tone: "gap" },
  { cat: "tools", name: "LinkedIn (prospecting channel)", companies: ["Swoogo", "Siteline", "Remote People", "Uare.ai", "Orkes", "Landing", "roommaster (Valsoft)", "LEAP Legal Software", "Mapbox", "Versa Networks", "NETGEAR (Exium)", "RELX (LexisNexis)", "Zip"], bret: "Have it, partly. You use LinkedIn in your job search, but your resume doesn't mention LinkedIn outreach. Add a line if you have done outreach on LinkedIn.", tone: "partly" },
  { cat: "tools", name: "HubSpot", companies: ["Swoogo", "Remote People", "Uare.ai", "Orkes", "Landing", "roommaster (Valsoft)", "Mapbox", "RELX (LexisNexis)", "Sharp Performance"], bret: "Gap to build. HubSpot isn't on your resume. HubSpot Academy offers free CRM certification, and HubSpot's free CRM is close enough to Salesforce that learning one helps with the other.", tone: "gap" },
  { cat: "tools", name: "AI / generative AI tools for selling", companies: ["Ascend", "UpKeep", "Landing", "Box (San Francisco)", "Box (Chicago)", "Mapbox", "RELX (LexisNexis)", "Zip", "Northwood Space"], bret: "Have it, a strong point. Your resume shows you build agentic AI systems and use Claude Code, Gemini, Grok and Cursor. Zip, Mapbox, Landing and Box ask for exactly this.", tone: "have" },
  { cat: "tools", name: "LinkedIn Sales Navigator", companies: ["Ascend", "Orkes", "Atlassian", "Tanium", "LEAP Legal Software", "Mapbox", "Zip"], bret: "Gap to build. Not on your resume. Sales Navigator has a free trial; the SDR training CRM tab on this hub already links out to it.", tone: "gap" },
  { cat: "tools", name: "Outreach (sales engagement)", companies: ["Ascend", "UpKeep", "Orkes", "Atlassian", "Tanium", "Mapbox", "Zip"], bret: "Gap to build. Not on your resume. Outreach has product tours and sales engagement basics you can learn; knowing sequences and cadences is what interviewers look for.", tone: "gap" },
  { cat: "tools", name: "ZoomInfo", companies: ["Siteline", "Orkes", "Landing", "Tanium", "RELX (LexisNexis)", "Zip"], bret: "Gap to build. Not on your resume. It's a contact database; knowing what it is and how SDRs build lists with it is usually enough.", tone: "gap" },
  { cat: "tools", name: "Excel / Microsoft Office / Google Workspace", companies: ["DoorDash", "LEAP Legal Software", "Netwrix", "The RealReal", "RELX (LexisNexis)", "SBT Global"], bret: "Have it, likely. LEAP's application asked about MS Office/Excel/Outlook and it was answered Yes. Your resume doesn't list Office or Excel, so add it if you use them.", tone: "have" },
  { cat: "tools", name: "Gong", companies: ["Orkes", "Atlassian", "ServiceTitan", "Mapbox", "Zip"], bret: "Gap to build. Not on your resume. Gong records and analyzes sales calls; knowing the name and purpose is enough for an SDR screen.", tone: "gap" },
  { cat: "tools", name: "Apollo", companies: ["Ascend", "Orkes", "Mapbox"], bret: "Gap to build. Not on your resume. Apollo is a prospecting and sequencing tool with a free plan you can try.", tone: "gap" },
  { cat: "tools", name: "Clay", companies: ["Siteline", "Ascend", "Zip"], bret: "Gap to build. Not on your resume. Clay enriches prospect lists and is often paired with AI workflows, which fits your AI background.", tone: "gap" },
  { cat: "tools", name: "Dialers (e.g., Nooks)", companies: ["Siteline", "Evernest", "Mapbox"], bret: "Have it, partly. Your cold-call practice and roleplays cover live calling; no dialer tool is named on your resume.", tone: "partly" },
  { cat: "tools", name: "Chili Piper", companies: ["UpKeep", "ServiceTitan"], bret: "Gap to build. Not on your resume. Chili Piper books meetings from inbound leads.", tone: "gap" },
  { cat: "tools", name: "Sales engagement / automation tools (generic)", companies: ["Remote People", "Sana Benefits"], bret: "Gap to build. Not on your resume.", tone: "gap" },
  { cat: "tools", name: "Salesloft", companies: ["ServiceTitan"], bret: "Gap to build. Not on your resume. Salesloft is a sales engagement platform like Outreach.", tone: "gap" },
  { cat: "skills", name: "Communication / writing", companies: ["Swoogo", "Siteline", "Ascend", "Uare.ai", "UpKeep", "Monograph", "AMAROK", "Orkes", "Vertafore", "Landing", "Atlassian", "The Toro Company", "ServiceTitan", "ClassPass", "roommaster (Valsoft)", "DoorDash", "Tanium", "MongoDB", "LEAP Legal Software", "Socket", "Mapbox", "Versa Networks", "Netwrix", "NETGEAR (Exium)", "The RealReal", "RELX (LexisNexis)", "Sana Benefits", "Zip", "Sharp Performance", "Northwood Space", "SBT Global"], bret: "Have it. Your resume covers negotiation, client management and training, all communication-heavy; most postings ask for written and verbal communication.", tone: "have" },
  { cat: "skills", name: "Account research / prospecting / list building", companies: ["Swoogo", "Siteline", "Ascend", "Remote People", "Uare.ai", "UpKeep", "Monograph", "AMAROK", "Orkes", "Vertafore", "Landing", "Atlassian", "ServiceTitan", "ClassPass", "roommaster (Valsoft)", "Box (San Francisco)", "Box (Chicago)", "DoorDash", "Tanium", "LEAP Legal Software", "Socket", "Mapbox", "Versa Networks", "Netwrix", "NETGEAR (Exium)", "The RealReal", "RELX (LexisNexis)", "Sana Benefits", "Zip", "Sharp Performance"], bret: "Have it. Your resume lists prospecting and outbound B2B account acquisition.", tone: "have" },
  { cat: "skills", name: "Pipeline / meeting generation", companies: ["Swoogo", "Siteline", "Ascend", "Remote People", "Uare.ai", "UpKeep", "Monograph", "AMAROK", "Orkes", "Vertafore", "Landing", "Atlassian", "ServiceTitan", "ClassPass", "roommaster (Valsoft)", "Box (San Francisco)", "Box (Chicago)", "DoorDash", "Tanium", "LEAP Legal Software", "Evernest", "Mapbox", "Versa Networks", "Netwrix", "NETGEAR (Exium)", "RELX (LexisNexis)", "Sana Benefits", "Zip", "Sharp Performance"], bret: "Have it, partly. Your resume shows outbound B2B account acquisition and national accounts, but not booked meetings as an SDR metric. Frame your account wins as pipeline you built.", tone: "partly" },
  { cat: "skills", name: "Working with AEs / sales & marketing teams", companies: ["Swoogo", "Siteline", "Ascend", "Remote People", "UpKeep", "Monograph", "AMAROK", "Orkes", "Vertafore", "Landing", "Atlassian", "ServiceTitan", "roommaster (Valsoft)", "Box (San Francisco)", "Box (Chicago)", "DoorDash", "Tanium", "LEAP Legal Software", "Evernest", "Socket", "Mapbox", "Versa Networks", "Netwrix", "NETGEAR (Exium)", "The RealReal", "RELX (LexisNexis)", "Sana Benefits", "Zip", "Sharp Performance"], bret: "Have it, partly. Your resume shows leading teams and managing client relationships, but not SDR-to-AE handoffs specifically.", tone: "partly" },
  { cat: "skills", name: "Phone prospecting / cold calling", companies: ["Swoogo", "Siteline", "Ascend", "Remote People", "Uare.ai", "UpKeep", "Monograph", "AMAROK", "Orkes", "Vertafore", "Landing", "ServiceTitan", "ClassPass", "roommaster (Valsoft)", "Box (San Francisco)", "Box (Chicago)", "DoorDash", "Tanium", "LEAP Legal Software", "Evernest", "Mapbox", "Versa Networks", "Netwrix", "NETGEAR (Exium)", "The RealReal", "RELX (LexisNexis)", "Sana Benefits", "Zip"], bret: "Have it, building it. Your resume shows outbound B2B sales; your cold-call roleplays are practice for the phone screens.", tone: "partly" },
  { cat: "skills", name: "Lead qualification / discovery", companies: ["Swoogo", "Siteline", "Remote People", "Uare.ai", "UpKeep", "Monograph", "AMAROK", "Orkes", "Vertafore", "Landing", "ServiceTitan", "roommaster (Valsoft)", "Box (San Francisco)", "Box (Chicago)", "DoorDash", "Tanium", "LEAP Legal Software", "Evernest", "Mapbox", "Versa Networks", "Netwrix", "NETGEAR (Exium)", "The RealReal", "RELX (LexisNexis)", "Sana Benefits", "Zip", "Sharp Performance"], bret: "Have it. Your resume lists prospecting and lead qualification.", tone: "have" },
  { cat: "skills", name: "Outbound / multi-channel outreach & email", companies: ["Swoogo", "Siteline", "Ascend", "Remote People", "Uare.ai", "UpKeep", "Monograph", "AMAROK", "Orkes", "Landing", "Atlassian", "ClassPass", "roommaster (Valsoft)", "Box (San Francisco)", "Box (Chicago)", "DoorDash", "LEAP Legal Software", "Evernest", "Socket", "Mapbox", "Versa Networks", "NETGEAR (Exium)", "The RealReal", "RELX (LexisNexis)", "Sana Benefits", "Zip", "Sharp Performance"], bret: "Have it. Your resume lists B2B outbound sales and account acquisition.", tone: "have" },
  { cat: "skills", name: "Goals, quota, KPIs & metrics", companies: ["Swoogo", "Siteline", "Remote People", "Uare.ai", "UpKeep", "Monograph", "Orkes", "Vertafore", "Atlassian", "ServiceTitan", "ClassPass", "roommaster (Valsoft)", "Box (San Francisco)", "Box (Chicago)", "DoorDash", "Tanium", "LEAP Legal Software", "Evernest", "Socket", "Mapbox", "Netwrix", "NETGEAR (Exium)", "RELX (LexisNexis)", "Sana Benefits", "Zip", "Sharp Performance"], bret: "Have it, partly. Your resume shows results (Fortune 500 accounts, 30-40% time savings) but no quota number. Add a measurable result if you have one.", tone: "partly" },
  { cat: "skills", name: "CRM hygiene / logging activity & data accuracy", companies: ["Siteline", "Remote People", "Uare.ai", "UpKeep", "AMAROK", "Orkes", "roommaster (Valsoft)", "Box (San Francisco)", "Box (Chicago)", "DoorDash", "Evernest", "Mapbox", "Versa Networks", "Netwrix", "NETGEAR (Exium)", "RELX (LexisNexis)", "Zip", "Sharp Performance"], bret: "Gap to build. Your resume doesn't mention CRM logging. Easy to learn alongside Salesforce or HubSpot basics.", tone: "gap" },
  { cat: "skills", name: "Coachability / feedback", companies: ["Ascend", "Remote People", "UpKeep", "Monograph", "Atlassian", "ServiceTitan", "DoorDash", "Tanium", "Versa Networks", "Netwrix", "NETGEAR (Exium)", "Zip"], bret: "Have it, partly. Your resume lists worker onboarding and training, which shows you give feedback; coachability itself isn't stated.", tone: "partly" },
  { cat: "skills", name: "Inbound leads / speed to lead", companies: ["Swoogo", "Siteline", "UpKeep", "Orkes", "Vertafore", "ServiceTitan", "Tanium", "Evernest", "Mapbox", "The RealReal", "RELX (LexisNexis)"], bret: "Unknown. Your resume describes outbound sales, not inbound lead response.", tone: "unknown" },
  { cat: "skills", name: "Resilience / handling rejection", companies: ["Siteline", "Remote People", "AMAROK", "Landing", "Atlassian", "LEAP Legal Software", "Evernest", "NETGEAR (Exium)", "RELX (LexisNexis)", "Sana Benefits", "Zip"], bret: "Have it, partly. Running a business for 20+ years implies resilience, but your resume doesn't say it.", tone: "partly" },
  { cat: "skills", name: "Events, conferences & trade shows", companies: ["Swoogo", "Ascend", "Remote People", "Monograph", "ClassPass", "Tanium", "LEAP Legal Software", "Sana Benefits", "Sharp Performance"], bret: "Unknown. Your resume doesn't mention events or trade shows.", tone: "unknown" },
  { cat: "skills", name: "Sales methodology (MEDDIC, consultative, etc.)", companies: ["Swoogo", "AMAROK", "Orkes", "Vertafore", "DoorDash", "Tanium", "Netwrix", "Versa Networks", "Zip"], bret: "Have it, building it. You practice MEDDIC in MEDDEC and the SDR training tab covers BANT and MEDDIC; MEDDIC isn't named on your resume.", tone: "partly" },
  { cat: "skills", name: "Objection handling", companies: ["Siteline", "Atlassian", "Evernest", "Versa Networks", "Zip"], bret: "Have it, building it. Your roleplay feedback covers objections; your resume lists negotiation.", tone: "partly" },
  { cat: "domain", name: "Prior sales / SDR / BDR / recruiting experience asked", companies: ["Swoogo", "Siteline", "Ascend", "Uare.ai", "UpKeep", "Monograph", "AMAROK", "Orkes", "Vertafore", "The Toro Company", "roommaster (Valsoft)", "Box (San Francisco)", "Box (Chicago)", "DoorDash", "Tanium", "Socket", "Mapbox", "Netwrix", "NETGEAR (Exium)", "RELX (LexisNexis)", "Sana Benefits", "SBT Global"], bret: "Have it, partly. Your resume shows 20+ years of outbound B2B sales as CEO of ABQ Maintenance and full-cycle recruiting, but no titled SDR/BDR role. Socket's application asked about 12 months as a quota-carrying SDR, and you answered No.", tone: "partly" },
  { cat: "domain", name: "B2B / SaaS / software sales background", companies: ["Swoogo", "Ascend", "Remote People", "Uare.ai", "UpKeep", "Monograph", "AMAROK", "Vertafore", "Atlassian", "roommaster (Valsoft)", "Tanium", "Mapbox", "Netwrix", "NETGEAR (Exium)", "RELX (LexisNexis)"], bret: "Have it, partly. Your resume shows B2B outbound sales, but not SaaS or software sales.", tone: "partly" },
  { cat: "domain", name: "Technical product, buyers or security domain", companies: ["AMAROK", "Orkes", "Tanium", "Socket", "Mapbox", "Versa Networks", "Netwrix", "NETGEAR (Exium)", "Zip"], bret: "Have it. Your resume shows deep technical fluency (AWS, Kubernetes, agentic AI), which helps you talk with technical and security buyers.", tone: "have" },
  { cat: "domain", name: "Bachelor's degree mentioned", companies: ["UpKeep", "Vertafore", "Landing", "The Toro Company", "Tanium", "Mapbox", "Versa Networks", "NETGEAR (Exium)", "SBT Global"], bret: "Have it. Your resume lists an M.S. in Project Management from Embry-Riddle, which is above a bachelor's.", tone: "have" },
  { cat: "domain", name: "Recruiting / ATS tools (recruiter roles)", companies: ["The Toro Company", "MongoDB", "Northwood Space", "SBT Global"], bret: "Have it, partly. Your resume lists full-cycle recruiting, onboarding and training, but no ATS such as Greenhouse or Gem.", tone: "partly" },
];


function SkillsChartTab({ data, update }: { data: HubData; update: (d: HubData) => void }) {
  const t = useGrokTheme();
  const [cat, setCat] = useState<string>("tools");
  const [open, setOpen] = useState<string>("");
  const items = SKILL_ITEMS.filter((s) => s.cat === cat).slice().sort((a, b) => b.companies.length - a.companies.length);
  const max = Math.max(1, ...items.map((s) => s.companies.length));
  const pct = (n: number) => Math.round((1000 * n) / SKILLS_JDS_ANALYZED) / 10 + "%";
  const top = (c: SkillCat, skip?: string) => SKILL_ITEMS.filter((s) => s.cat === c && s.name !== skip).slice().sort((a, b) => b.companies.length - a.companies.length)[0];
  const topCrm = SKILL_ITEMS.filter((s) => s.name.startsWith("Salesforce"))[0];
  const topTool = SKILL_ITEMS.filter((s) => s.cat === "tools" && /Outreach|ZoomInfo|Apollo|Clay|Gong|Sales Navigator|AI \//.test(s.name)).sort((a, b) => b.companies.length - a.companies.length)[0];
  const topSkill = top("skills");
  const toneWord = (s: SkillItem) => s.tone === "have" ? "You have it" : s.tone === "partly" ? "Partly there" : s.tone === "gap" ? "Gap to build" : "Not on resume";
  const toneColor = (s: SkillItem) => s.tone === "have" ? t.text.success : s.tone === "gap" ? t.text.warning : t.text.secondary;
  const catLabel = cat === "tools" ? "CRMs & tools" : cat === "skills" ? "Core sales & SDR skills" : "Experience & domain signals";
  return (
    <>
      <HelpPanel id="skills" data={data} update={update} />
      <Section heading="Skills & CRMs across your jobs" caption={"Counted from the full job descriptions of " + SKILLS_JDS_ANALYZED + " of " + SKILLS_JOBS_TOTAL + " active tracker rows (Canary and the new-grad/internship rows are left out). Each job counts once per skill or tool."}>
        <Table
          columns={["Job descriptions analyzed", "#1 named CRM", "#1 sales engagement / data / AI tool", "#1 skill"]}
          rows={[[
            SKILLS_JDS_ANALYZED + " of " + SKILLS_JOBS_TOTAL,
            topCrm.name + ": " + topCrm.companies.length + " jobs (" + pct(topCrm.companies.length) + ")",
            topTool.name + ": " + topTool.companies.length + " jobs (" + pct(topTool.companies.length) + ")",
            topSkill.name + ": " + topSkill.companies.length + " jobs (" + pct(topSkill.companies.length) + ")",
          ]]}
        />
      </Section>
      <Section heading={catLabel} caption="Click a bar to see which companies ask for it and whether you already have it.">
        <Segmented
          options={[{ value: "tools", label: "CRMs & Tools" }, { value: "skills", label: "Core Skills" }, { value: "domain", label: "Experience & Domain" }]}
          value={cat}
          onChange={(v) => { setCat(v); setOpen(""); }}
        />
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 12 }}>
          {items.map((s) => {
            const n = s.companies.length;
            const isOpen = open === s.name;
            return (
              <div key={s.name}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? "" : s.name)}
                  style={{ display: "grid", gridTemplateColumns: "minmax(140px, 34%) 1fr auto", alignItems: "center", gap: 10, width: "100%", background: "transparent", border: "none", padding: "4px 0", cursor: "pointer", textAlign: "left", color: t.text.primary, fontFamily: t.font.family, fontSize: t.font.body1.fontSize }}
                >
                  <span>{(isOpen ? "▾ " : "▸ ") + s.name}</span>
                  <span style={{ display: "block", height: 10, background: t.fill.secondary, borderRadius: 4, overflow: "hidden" }}>
                    <span style={{ display: "block", height: "100%", width: (100 * n) / max + "%", background: t.dataviz.categorical[0], borderRadius: 4 }} />
                  </span>
                  <span style={{ whiteSpace: "nowrap" }}>{n + " · " + pct(n)}</span>
                </button>
                {isOpen ? (
                  <div style={{ margin: "4px 0 10px 18px", paddingLeft: 10, borderLeft: "2px solid " + t.border.default }}>
                    <Text><strong style={{ color: toneColor(s) }}>{toneWord(s)}</strong>{" — " + s.bret}</Text>
                    <Text>{"Asked for by " + n + " of " + SKILLS_JDS_ANALYZED + " jobs: " + s.companies.join(", ") + "."}</Text>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </Section>
      <Section heading="Jobs included" caption="Snapshot of the 35 active rows as of Dec 17, 2026. Box San Francisco and Box Chicago are separate rows with the same description.">
        <Text>{SKILLS_JOBS.join(" · ")}</Text>
      </Section>
    </>
  );
}

function HelpPanel({ id, data, update }: { id: string; data: HubData; update: (d: HubData) => void }) {
  const t = useGrokTheme();
  const h = HELP[id];
  const openMap = data.helpOpen ?? {};
  const open = openMap[id] ?? true;
  if (!h) return null;
  return (
    <details
      open={open}
      onToggle={(e: { currentTarget: { open: boolean } }) => {
        const now = e.currentTarget.open;
        if (now !== open) update({ ...data, helpOpen: { ...openMap, [id]: now } });
      }}
      style={{ border: "1px solid " + t.border.default, borderRadius: t.radius.lg, padding: "12px 16px", color: t.text.primary, fontFamily: t.font.family }}
    >
      <summary style={{ cursor: "pointer", fontWeight: t.weight.semibold, fontSize: t.font.body1.fontSize }}>How to use this</summary>
      <div style={{ marginTop: 8 }}>
        <Text>{h.purpose}</Text>
        <NumberedList items={h.steps} />
        <Text>Tips</Text>
        <BulletList items={h.tips} />
      </div>
    </details>
  );
}

export default function App() {
  const [tab, setTab] = useState<string>("tracker");
  const [tabRow, setTabRow] = useState<string>("main");
  const [researchId, setResearchId] = useState<string>("");
  const [agentJobId, setAgentJobId] = useState<string>("");
  const [agentFocusLaunch, setAgentFocusLaunch] = useState(false);
  const [data, update] = useHub();

  const markApplied = (appId: string) => {
    const today = todayISO();
    update({
      ...data,
      apps: data.apps.map((a) =>
        a.id === appId
          ? {
              ...a,
              status: "Applied",
              dateApplied: a.dateApplied || today,
              nextStep: a.nextStep === "Apply" || !a.nextStep ? "Follow up" : a.nextStep,
            }
          : a
      ),
    });
  };

  return (
    <Page
      title="Bret's job-search hub"
      summary="Track SDR, BDR, and recruiter applications, practice the SDR prospecting workflow, and prepare interview answers, all saved in this browser between visits."
      width="wide"
    >
      <Segmented
        options={[{ value: "main", label: "Job search" }, { value: "planning", label: "Planning & Schedule" }]}
        value={tabRow}
        onChange={(v) => { setTabRow(v); if (v === "planning") setTab("planning"); else if (tab === "planning") setTab("tracker"); }}
      />
      <Text>Job search holds your tracker, Auto-fill Agent, SDR practice, interview prep, Salesforce training, and research. Planning & Schedule holds your weekly goals, routine, agenda, and review.</Text>
      {tabRow === "main" ? (
        <Segmented
          options={[
            { value: "tracker", label: "Application tracker", count: data.apps.length },
            { value: "agent", label: "Auto-fill Agent" },
            { value: "crm", label: "SDR training CRM" },
            { value: "prep", label: "Interview prep" },
            { value: "sf", label: "Salesforce Training" },
            { value: "research", label: "Research", count: data.apps.length },
            { value: "skills", label: "Skills & CRMs" },
          ]}
          value={tab}
          onChange={setTab}
        />
      ) : null}
      {tab === "tracker" ? (
        <Tracker
          data={data}
          update={update}
          openResearch={(id) => { setResearchId(id); setTab("research"); }}
          openAgent={(id) => { setAgentJobId(id); setAgentFocusLaunch(true); setTab("agent"); }}
        />
      ) : null}
      {tab === "agent" ? (
        <AgentTab
          jobs={data.apps.map((a) => {
            const r = RESEARCH[a.id];
            return {
              id: a.id,
              company: a.company,
              role: a.role,
              link: a.link,
              location: locationOf(a),
              status: a.status,
              notes: a.notes,
              research: r ? { about: r.about, product: r.product, icp: r.icp, pitch: r.pitch, pmFit: r.pmFit } : undefined,
            };
          })}
          selectedJobId={agentJobId}
          onSelectJobId={(id) => { setAgentJobId(id); setAgentFocusLaunch(false); }}
          onMarkApplied={markApplied}
          focusLaunch={agentFocusLaunch}
          onFocusLaunchClear={() => setAgentFocusLaunch(false)}
        />
      ) : null}
      {tab === "crm" ? <TrainingCRM data={data} update={update} /> : null}
      {tab === "prep" ? <InterviewPrep data={data} update={update} /> : null}
      {tab === "sf" ? <SalesforceTraining data={data} update={update} /> : null}
      {tab === "research" ? <ResearchTab data={data} update={update} selectedId={researchId} onSelect={setResearchId} /> : null}
      {tab === "skills" ? <SkillsChartTab data={data} update={update} /> : null}
      {tab === "planning" ? <PlanningTab data={data} update={update} /> : null}
    </Page>
  );
}
