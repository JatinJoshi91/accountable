import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { DEV_DB, E2E_DIR, FRONTEND_DIST, ROOT, STAMP } from "./paths";

export default function globalSetup() {
  fs.mkdirSync(E2E_DIR, { recursive: true });
  // Records the state of the developer's database so teardown can prove the tests left it alone.
  const stamp = fs.existsSync(DEV_DB) ? fs.readFileSync(DEV_DB).toString("base64") : null;
  fs.writeFileSync(STAMP, JSON.stringify({ stamp }));
  // Builds the frontend once; every worker serves this build.
  execFileSync("npx", ["vite", "build", "--outDir", FRONTEND_DIST, "--emptyOutDir", "--logLevel", "warn"], {
    cwd: path.join(ROOT, "frontend"),
    stdio: "inherit",
  });
}
