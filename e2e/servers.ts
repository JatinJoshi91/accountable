import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import { E2E_DIR, FRONTEND_DIST, ROOT } from "./paths";

// Each Playwright worker runs its own backend, database and frontend, so tests in
// different workers never see each other's data. Ports and files follow the worker's
// index, which Playwright puts in TEST_PARALLEL_INDEX.
const index = Number(process.env.TEST_PARALLEL_INDEX ?? 0);

export const API_PORT = 8200 + index;
export const WEB_PORT = 5200 + index;
/** A port this worker may use for a backend of its own (the persistence spec). */
export const SPARE_API_PORT = 8300 + index;
export const E2E_DB = path.join(E2E_DIR, `worker-${index}.db`);

export const serverEnv = {
  ...process.env,
  ACCOUNTABLE_DB: E2E_DB,
  API_PORT: String(API_PORT),
  WEB_PORT: String(WEB_PORT),
};

async function waitFor(url: string, proc: ChildProcess, name: string) {
  for (let i = 0; i < 300; i++) {
    if (proc.exitCode !== null) throw new Error(`${name} exited with code ${proc.exitCode}`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`${name} didn't start on ${url}`);
}

function start(name: string, cmd: string, args: string[], cwd: string): ChildProcess {
  const proc = spawn(cmd, args, { cwd, env: serverEnv, stdio: ["ignore", "ignore", "pipe"] });
  proc.stderr?.on("data", (d) => {
    const text = String(d);
    if (/error|traceback/i.test(text)) process.stderr.write(`[${name} ${index}] ${text}`);
  });
  return proc;
}

export async function stop(proc: ChildProcess) {
  if (proc.exitCode !== null) return;
  const exited = new Promise((r) => proc.once("exit", r));
  proc.kill("SIGTERM");
  await exited;
}

/** Starts this worker's backend (on a freshly reset database) and frontend. */
export async function startServers(): Promise<ChildProcess[]> {
  const api = start("api", "uv", ["run", "uvicorn", "accountable.main:app", "--port", String(API_PORT)], ROOT);
  // The frontend is built once in global-setup; `vite preview` serves it and proxies /api.
  const web = start(
    "web",
    "npx",
    ["vite", "preview", "--outDir", FRONTEND_DIST, "--port", String(WEB_PORT), "--strictPort", "--bypass-lock"],
    path.join(ROOT, "frontend"),
  );
  try {
    await Promise.all([
      waitFor(`http://127.0.0.1:${API_PORT}/api/health`, api, "backend"),
      waitFor(`http://localhost:${WEB_PORT}`, web, "frontend"),
    ]);
  } catch (err) {
    await Promise.all([stop(api), stop(web)]);
    throw err;
  }
  return [api, web];
}
