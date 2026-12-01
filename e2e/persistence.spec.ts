import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { api, expect, resetDatabase, test, unique } from "./fixtures";
import { ROOT } from "./paths";
import { SPARE_API_PORT } from "./servers";

// This spec starts and stops a backend of its own, on its own port and database.
const PORT = SPARE_API_PORT;
const BASE = `http://127.0.0.1:${PORT}/api`;
const DB = path.join(ROOT, "data", "e2e", `persistence-${SPARE_API_PORT}.db`);

async function startBackend(): Promise<ChildProcess> {
  const proc = spawn("uv", ["run", "uvicorn", "accountable.main:app", "--port", String(PORT)], {
    cwd: ROOT,
    env: { ...process.env, ACCOUNTABLE_DB: DB },
    stdio: "ignore",
  });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${BASE}/health`)).ok) return proc;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  proc.kill();
  throw new Error("backend didn't start");
}

async function stopBackend(proc: ChildProcess) {
  const exited = new Promise((r) => proc.once("exit", r));
  proc.kill("SIGTERM");
  await exited;
}

async function call<T>(method: string, p: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${p}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${p}: ${res.status}`);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

test("changes survive a restart of the backend", async () => {
  for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(DB + suffix, { force: true });
  let backend = await startBackend();
  try {
    // A new database starts with the sample data.
    expect((await call<{ total: number }>("GET", "/organizations")).total).toBe(25);
    const added = await call<{ id: number }>("POST", "/organizations", { name: unique("Survivor") });
    const edited = (await call<{ items: { id: number }[] }>("GET", "/contacts?page_size=1")).items[0];
    await call("PATCH", `/contacts/${edited.id}`, { job_title: "Edited before restart" });
    const deleted = (await call<{ items: { id: number }[] }>("GET", "/deals?page_size=1")).items[0];
    await call("DELETE", `/deals/${deleted.id}`);

    await stopBackend(backend);
    backend = await startBackend();

    expect((await call<{ total: number }>("GET", "/organizations")).total).toBe(26);
    await call("GET", `/organizations/${added.id}`);
    expect((await call<{ job_title: string }>("GET", `/contacts/${edited.id}`)).job_title).toBe("Edited before restart");
    expect((await fetch(`${BASE}/deals/${deleted.id}`)).status).toBe(404);
    expect((await call<{ total: number }>("GET", "/deals")).total).toBe(39);
  } finally {
    await stopBackend(backend);
  }
});

test("reset with the app running brings back the sample data", async ({ page }) => {
  resetDatabase();
  const name = unique("Gone after reset");
  await api("POST", "/organizations", { name });
  await page.goto("/organizations");
  await expect(page.getByText(/of\s+26/)).toBeVisible();

  resetDatabase(); // the same command as `npm run seed`, while the app runs
  await page.reload();
  await expect(page.getByText(/of\s+25/)).toBeVisible();
  await page.goto(`/organizations?q=${encodeURIComponent(name)}`);
  await expect(page.getByText("No organizations match your search")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("4 overdue")).toBeVisible();
});
