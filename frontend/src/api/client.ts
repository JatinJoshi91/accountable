/** The typed fetch client for the backend's JSON API under /api. */

export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  status: number;
  fieldErrors: FieldErrors;

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type Detail = string | { loc: (string | number)[]; msg: string }[];

/** Turns FastAPI's error body into a message and errors by field. */
export function parseError(status: number, body: { detail?: Detail } | null): ApiError {
  const detail = body?.detail;
  if (Array.isArray(detail)) {
    const fields: FieldErrors = {};
    for (const e of detail) {
      const field = String(e.loc[e.loc.length - 1]);
      fields[field] ??= e.msg.replace(/^Value error, /, "");
    }
    return new ApiError(status, Object.values(fields)[0] ?? "Something went wrong", fields);
  }
  if (typeof detail === "string") return new ApiError(status, detail);
  return new ApiError(status, status >= 500 ? "The server had a problem. Try again." : "Something went wrong");
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach Accountable. Check that it's running.");
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw parseError(res.status, data);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};

/** Builds a query string, leaving out empty values. */
export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") search.set(k, String(v));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}
