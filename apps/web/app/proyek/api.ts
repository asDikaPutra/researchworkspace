import type { components } from "@risetku/contracts";

export type SessionInfo = components["schemas"]["SessionInfo"];
export type Project = components["schemas"]["Project"];
export type ProjectPage = components["schemas"]["ProjectPage"];
export type NewProject = components["schemas"]["NewProject"];
export type ProjectUpdate = components["schemas"]["ProjectUpdate"];
export type Policy = components["schemas"]["Policy"];
export type PolicyUpdate = components["schemas"]["PolicyUpdate"];
export type Guideline = components["schemas"]["Guideline"];
export type Entitlements = components["schemas"]["Entitlements"];
export type Problem = components["schemas"]["Problem"];

export type ProjectStage = Project["stage"];
export type ProjectDegree = Project["degree"];
export type ProjectLanguage = Project["language"];
export type AiMode = Project["aiMode"];

export const STAGE_LABELS: Record<ProjectStage, string> = {
  explore: "Eksplorasi",
  proposal: "Proposal",
  revision: "Revisi",
  seminar: "Seminar",
};

export const DEGREE_LABELS: Record<ProjectDegree, string> = {
  S1: "S1 · Skripsi",
  S2: "S2 · Tesis",
};

export const LANGUAGE_LABELS: Record<ProjectLanguage, string> = {
  id: "Bahasa Indonesia",
  en: "English",
};

export const MODE_LABELS: Record<AiMode, string> = {
  manual: "Manual (tanpa AI)",
  review: "Tinjauan",
  draft: "Draf terbatas",
};

export const PLAN_STATE_LABELS: Record<Entitlements["state"], string> = {
  none: "Tanpa paket berbayar",
  trial: "Masa perkenalan",
  active: "Aktif",
  grace: "Masa tenggang",
  expired: "Kedaluwarsa",
  cancelled: "Dibatalkan",
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly currentVersion?: number,
  ) {
    super(message);
  }
}

export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (/^\/beranda(?:\?buat=(?:proyek|draf))?$/.test(raw)) return raw;
  if (
    /^\/beranda\?panel=(?:aktif|arsip|akses)(?:&q=[A-Za-z0-9_.%*+-]{1,1200})?$/.test(
      raw,
    )
  )
    return raw;
  if (!/^\/proyek(?:\/[A-Za-z0-9-]+)*$/.test(raw)) return null;
  return raw;
}

export function redirectToLogin(currentPath?: string) {
  const path =
    currentPath ??
    (typeof window !== "undefined" ? window.location.pathname : "/proyek");
  const safe =
    path === "/beranda" && typeof window !== "undefined"
      ? (safeNextPath(path + window.location.search) ?? path)
      : safeNextPath(path);
  const params = new URLSearchParams({ sesi: "habis" });
  if (safe) params.set("next", safe);
  window.location.replace("/masuk?" + params.toString());
}

async function apiFetch<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "PUT";
    csrf?: string;
    idempotencyKey?: string;
    body?: unknown;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = {};
  if (method !== "GET") {
    headers["Content-Type"] = "application/json";
    if (options.csrf) headers["X-CSRF-Token"] = options.csrf;
    headers["Idempotency-Key"] = options.idempotencyKey ?? crypto.randomUUID();
  }
  const res = await fetch("/api/v1/" + path, {
    method,
    cache: "no-store",
    signal: options.signal,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) {
    const problem = (await res
      .json()
      .catch(() => null)) as Partial<Problem> | null;
    throw new ApiError(
      res.status,
      problem?.code ?? "unavailable",
      problem?.title ?? "Layanan sementara tidak tersedia. Coba lagi nanti.",
      problem?.currentVersion,
    );
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export function fetchSession(signal?: AbortSignal) {
  return apiFetch<SessionInfo>("session", { signal });
}

export function fetchEntitlements(signal?: AbortSignal) {
  return apiFetch<Entitlements>("billing/entitlements", { signal });
}

export function listProjects(
  params: {
    archived?: boolean;
    q?: string;
    limit?: number;
    cursor?: string;
  } = {},
  signal?: AbortSignal,
) {
  const query = new URLSearchParams();
  if (params.archived !== undefined)
    query.set("archived", String(params.archived));
  if (params.q) query.set("q", params.q);
  if (params.limit !== undefined) query.set("limit", String(params.limit));
  if (params.cursor) query.set("cursor", params.cursor);
  const qs = query.toString();
  return apiFetch<ProjectPage>("projects" + (qs ? "?" + qs : ""), { signal });
}

export function createProject(
  csrf: string,
  input: NewProject,
  idempotencyKey?: string,
) {
  return apiFetch<Project>("projects", {
    method: "POST",
    csrf,
    idempotencyKey,
    body: input,
  });
}

export function getProject(projectId: string, signal?: AbortSignal) {
  return apiFetch<Project>("projects/" + encodeURIComponent(projectId), {
    signal,
  });
}

export function updateProject(
  projectId: string,
  csrf: string,
  input: ProjectUpdate,
  idempotencyKey?: string,
) {
  return apiFetch<Project>("projects/" + encodeURIComponent(projectId), {
    method: "PATCH",
    csrf,
    idempotencyKey,
    body: input,
  });
}

export function getPolicy(projectId: string, signal?: AbortSignal) {
  return apiFetch<Policy>(
    "projects/" + encodeURIComponent(projectId) + "/policy",
    { signal },
  );
}

export function setPolicy(
  projectId: string,
  csrf: string,
  input: PolicyUpdate,
  idempotencyKey?: string,
) {
  return apiFetch<Policy>(
    "projects/" + encodeURIComponent(projectId) + "/policy",
    {
      method: "PUT",
      csrf,
      idempotencyKey,
      body: input,
    },
  );
}

export function formatDateId(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  });
}
export type Workspace = components["schemas"]["Workspace"];
export type WorkspaceUpdate = components["schemas"]["WorkspaceUpdate"];
export function getWorkspace(id: string, signal?: AbortSignal) {
  return apiFetch<Workspace>(
    "projects/" + encodeURIComponent(id) + "/workspace",
    { signal },
  );
}
export function changeWorkspace(
  id: string,
  csrf: string,
  body: WorkspaceUpdate,
  idempotencyKey: string,
) {
  return apiFetch<Workspace>(
    "projects/" + encodeURIComponent(id) + "/workspace",
    { method: "POST", csrf, body, idempotencyKey },
  );
}

export type ContextExtraction = components["schemas"]["ContextExtraction"];
export function contextOptions(id: string, signal: AbortSignal) {
  return apiFetch<components["schemas"]["ContextOptions"]>(
    "projects/" + encodeURIComponent(id) + "/context-extraction",
    { signal },
  );
}
export function extractContext(
  id: string,
  csrf: string,
  body: ContextExtraction,
  idempotencyKey: string,
) {
  return apiFetch<components["schemas"]["ResearchContext"]>(
    "projects/" + encodeURIComponent(id) + "/context-extraction",
    { method: "POST", csrf, body, idempotencyKey },
  );
}
