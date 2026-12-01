import { test as base, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { API_PORT, serverEnv, startServers, stop, WEB_PORT } from "./servers";

export const API = `http://127.0.0.1:${API_PORT}/api`;

const LOCAL_HOSTS = new Set([`localhost:${WEB_PORT}`, `127.0.0.1:${API_PORT}`, `localhost:${API_PORT}`]);

/** Resets this worker's database to the sample data, with the app running. */
export function resetDatabase() {
  execFileSync("uv", ["run", "python", "-m", "accountable.seed", "--reset"], {
    env: serverEnv,
    stdio: "pipe",
  });
}

type WorkerFixtures = {
  /** This worker's backend and frontend, started before its first test. */
  servers: void;
};

type Fixtures = {
  /** Console messages that a test expects, as regular expressions. */
  allowedConsole: RegExp[];
  page: Page;
};

export const test = base.extend<Fixtures, WorkerFixtures>({
  servers: [
    async ({}, use) => {
      resetDatabase();
      const procs = await startServers();
      try {
        await use();
      } finally {
        await Promise.all(procs.map(stop));
      }
    },
    { scope: "worker", auto: true, timeout: 60_000 },
  ],
  baseURL: `http://localhost:${WEB_PORT}`,
  allowedConsole: [[], { option: true }],
  page: async ({ page, allowedConsole }, use) => {
    const problems: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const text = msg.text();
      if (allowedConsole.some((re) => re.test(text))) return;
      problems.push(`console error: ${text}`);
    });
    page.on("pageerror", (err) => problems.push(`page error: ${err.message}`));
    page.on("response", (res) => {
      if (res.status() >= 400 && !allowedConsole.some((re) => re.test(res.url()))) {
        problems.push(`HTTP ${res.status()} from ${res.request().method()} ${res.url()}`);
      }
    });
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.protocol.startsWith("http") && !LOCAL_HOSTS.has(url.host)) {
        problems.push(`request to an outside host: ${req.url()}`);
      }
    });
    await use(page);
    expect(problems, problems.join("\n")).toEqual([]);
  },
});

export { expect };

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** A name no other test uses. */
export function unique(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

/** Picks an option in one of the app's searchable selects. */
export async function pick(page: Page, fieldLabel: string, search: string, option?: string | RegExp) {
  await page.getByRole("combobox", { name: fieldLabel }).click();
  await page.getByRole("textbox", { name: "Search" }).last().fill(search);
  await page.getByRole("listbox").getByRole("option", { name: option ?? search }).first().click();
}

/** Opens a table row's menu and picks an item. */
export async function rowAction(page: Page, rowName: string, action: "Edit" | "Delete") {
  await page.getByRole("button", { name: `Actions for ${rowName}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

export function table(page: Page, name: string) {
  return page.getByRole("table", { name });
}
