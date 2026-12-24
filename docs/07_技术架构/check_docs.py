"""Check local document targets, decision ownership and formal config coverage."""
import json
import re
from pathlib import Path
from urllib.parse import unquote

docs = Path(__file__).resolve().parents[1]
root = docs.parent
errors = []
count = 0
pages = list(docs.rglob("*.md")) + [root / name for name in (
    "AGENTS.md", "game/README.md", "game/RULEMAP.md", "game/art/README.md", "art/README.md"
)]


def read(path):
    return path.read_text(encoding="utf-8")


for page in pages:
    for target in re.findall(r"\]\(([^)#\s]+)", read(page)):
        if ":" in target:
            continue
        count += 1
        if not (page.parent / unquote(target.strip("<>"))).exists():
            errors.append(f"{page}: {target}")

decisions = read(docs / "00_项目总纲/设计决策记录.md")
ids = re.findall(r"^\| (D-\d+) \|", decisions, re.M)
if len(ids) != len(set(ids)):
    errors.append("Duplicate decision ID")
owners = {}
for page in (docs / "02_玩法机制").glob("*.md"):
    section = read(page).partition("## 规则归属")[2]
    if not section or page.name not in read(docs / "07_技术架构/模块依赖.md"):
        errors.append(f"Missing module mapping: {page}")
    for key in re.findall(r"D-\d+", section):
        if key in owners:
            errors.append(f"Duplicate owner: {key}")
        owners[key] = page.name
for key in set(ids) ^ set(owners):
    errors.append(f"Decision mapping mismatch: {key}")

fields = read(docs / "03_数值平衡/配置字段说明.md")
data = root / "game/data/formal"
files = {p.name for p in data.glob("*.json")}
if files != set(re.findall(r"formal/([\w-]+\.json)", fields)):
    errors.append("Formal config list differs from field guide")
for name in files:
    json.loads(read(data / name))

print(f"{count} local paths, {len(ids)} decisions, {len(files)} configs")
if errors:
    raise SystemExit("\n".join(errors))
