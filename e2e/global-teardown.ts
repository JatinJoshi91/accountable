import fs from "node:fs";
import { DEV_DB, STAMP } from "./paths";

export default function globalTeardown() {
  const { stamp } = JSON.parse(fs.readFileSync(STAMP, "utf8"));
  const now = fs.existsSync(DEV_DB) ? fs.readFileSync(DEV_DB).toString("base64") : null;
  fs.rmSync(STAMP);
  if (stamp !== now) {
    throw new Error("The end-to-end tests changed data/accountable.db");
  }
}
