import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const selfContained = new Set([
  "content",
  "meta",
  "run",
  "board",
  "recruit",
  "formation",
  "battle",
  "synergy",
  "reward",
  "enemy",
]);
const errors = [];

function walk(dir, acc = []) {
  if (!statExists(dir)) return acc;
  for (const name of readdirSync(dir)) {
    if (name === "expected") continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, acc);
    else if (name.endsWith(".ts")) acc.push(full);
  }
  return acc;
}

function statExists(dir) {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

function specsIn(source) {
  const found = [];
  const pattern = /from\s+["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)/g;
  let match = pattern.exec(source);
  while (match) {
    found.push(match[1] || match[2]);
    match = pattern.exec(source);
  }
  return found;
}

function zoneOf(rel) {
  const parts = rel.split("/");
  if (parts[0] === "scripts" && parts[1] === "core" && parts[2] === "contracts") return { kind: "contracts" };
  if (parts[0] === "scripts" && parts[1] === "core" && selfContained.has(parts[2])) {
    return { kind: "module", name: parts[2] };
  }
  if (rel.startsWith("scripts/core/flow/")) return { kind: "flow" };
  if (rel === "scripts/core/bootstrap.ts") return { kind: "bootstrap" };
  if (rel.startsWith("scripts/replay/")) return { kind: "edge" };
  if (rel === "tests/contracts.test.ts" || rel.startsWith("tests/contracts/")) return { kind: "contract-test" };
  if (rel === "tests/imports.test.ts") return { kind: "import-test" };
  if (rel === "tests/flow.test.ts" || rel === "tests/bootstrap.test.ts" || rel === "tests/fixtures.ts") return { kind: "unify-test" };
  const testModule = rel.match(/^tests\/([a-z-]+)\.test\.ts$/)?.[1];
  if (testModule && selfContained.has(testModule)) return { kind: "module-test", name: testModule };
  return { kind: "unknown" };
}

function allows(zone, spec) {
  if (spec.includes("cocos") || spec === "cc" || spec.startsWith("cc/")) return false;
  if (zone.kind === "unknown") return false;
  if (zone.kind.endsWith("test") && spec === "./fixtures.ts") return true;
  if (spec.startsWith("node:") && !zone.kind.endsWith("test")) return false;
  if (zone.kind === "import-test") return spec.startsWith("node:");
  if (zone.kind === "contract-test") {
    return spec.startsWith("node:") || spec.includes("/contracts/");
  }
  if (zone.kind === "contracts") {
    return spec.startsWith("./");
  }
  if (zone.kind === "module") {
    if (spec.startsWith("./")) return true;
    if (spec.includes("/contracts/")) return true;
    if (zone.name === "recruit" && spec === "../formation/index.ts") return true;
    if (zone.name === "content" && spec.endsWith("catalog.json")) return true;
    if (zone.name === "enemy" && spec.endsWith("enemies.json")) return true;
    return false;
  }
  if (zone.kind === "flow" || zone.kind === "edge") {
    return spec.startsWith("./") || spec.includes("/contracts/");
  }
  if (zone.kind === "bootstrap") {
    return spec.startsWith("./") || spec.includes("/contracts/");
  }
  if (zone.kind === "unify-test") {
    return spec.startsWith("node:") || spec.includes("/scripts/core/") || spec.includes("/scripts/replay/");
  }
  if (zone.kind === "module-test") {
    return (
      spec.startsWith("node:") ||
      spec.includes("/contracts/") ||
      spec.includes(`/core/${zone.name}/`)
    );
  }
  return false;
}

for (const file of [...walk(path.join(root, "scripts")), ...walk(path.join(root, "tests"))]) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  const zone = zoneOf(rel);
  for (const spec of specsIn(readFileSync(file, "utf8"))) {
    if (!allows(zone, spec)) errors.push(`${rel} imports ${spec}`);
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("import check ok");
