import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readyOnly = process.argv.includes("--ready");

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === "expected") continue;
      walk(full, acc);
    } else if (name.endsWith(".test.ts")) {
      acc.push(full);
    }
  }
  return acc;
}

let files = walk(path.join(root, "tests"));
if (readyOnly) {
  files = files.filter((file) => file.endsWith(`${path.sep}contracts.test.ts`) || file.endsWith(`${path.sep}imports.test.ts`));
}

const result = spawnSync(
  process.execPath,
  ["--experimental-strip-types", "--test", "--test-reporter=spec", ...files],
  { cwd: root, stdio: "inherit" },
);
process.exit(result.status ?? 1);
