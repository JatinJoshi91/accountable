import path from "node:path";

export const ROOT = path.resolve(__dirname, "..");
export const DEV_DB = path.join(ROOT, "data", "accountable.db");
export const E2E_DIR = path.join(ROOT, "data", "e2e");
export const STAMP = path.join(E2E_DIR, "dev-db-stamp.json");
export const FRONTEND_DIST = path.join(E2E_DIR, "dist");
