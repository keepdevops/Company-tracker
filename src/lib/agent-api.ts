import type { ApplicantProfile, FillRun, HealthResponse, JobContext } from "../../agent/types";

export type { ApplicantProfile, FillRun, HealthResponse, JobContext };

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/api/health");
}

export function fetchProfile(): Promise<ApplicantProfile> {
  return requestJson<ApplicantProfile>("/api/profile");
}

export function updateProfile(patch: Partial<ApplicantProfile>): Promise<ApplicantProfile> {
  return requestJson<ApplicantProfile>("/api/profile", {
    method: "PUT",
    body: JSON.stringify(patch),
  });
}

export function fetchRuns(): Promise<{ runs: FillRun[] }> {
  return requestJson<{ runs: FillRun[] }>("/api/runs");
}

export function fetchRun(id: string): Promise<FillRun> {
  return requestJson<FillRun>(`/api/runs/${encodeURIComponent(id)}`);
}

export function startFillRun(job: JobContext): Promise<FillRun> {
  return requestJson<FillRun>("/api/runs", {
    method: "POST",
    body: JSON.stringify({ job, headless: false }),
  });
}

export function refreshRunScreenshot(id: string): Promise<FillRun> {
  return requestJson<FillRun>(`/api/runs/${encodeURIComponent(id)}/screenshot`, {
    method: "POST",
  });
}

export function closeRun(id: string): Promise<FillRun> {
  return requestJson<FillRun>(`/api/runs/${encodeURIComponent(id)}/close`, {
    method: "POST",
  });
}

export function screenshotUrl(id: string, version: number): string {
  return `/api/runs/${encodeURIComponent(id)}/screenshot?v=${version}`;
}
