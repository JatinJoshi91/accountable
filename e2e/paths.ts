import path from "node:path";

export const ROOT = path.resolve(__dirname, "..");
export const DEV_DB = path.join(ROOT, "data", "accountable.db");
export const STAMP = path.join(ROOT, "data", "e2e", "dev-db-stamp.json");
