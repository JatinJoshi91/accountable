import fs from "node:fs";
import path from "node:path";
import { DEV_DB, STAMP } from "./paths";

// Records the state of the developer's database so teardown can prove the tests left it alone.
export default function globalSetup() {
  fs.mkdirSync(path.dirname(STAMP), { recursive: true });
  const stamp = fs.existsSync(DEV_DB) ? fs.readFileSync(DEV_DB).toString("base64") : null;
  fs.writeFileSync(STAMP, JSON.stringify({ stamp }));
}
