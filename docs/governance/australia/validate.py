"""Validate local governance links, citations and retrieval-evidence consistency."""

import json
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[2]


def anchors(path):
    result = set()
    counts = {}
    for title in re.findall(r"^#{1,6}\s+(.+)$", path.read_text(), re.MULTILINE):
        base = re.sub(r"[^\w\- ]", "", title.lower()).replace(" ", "-")
        number = counts.get(base, 0)
        counts[base] = number + 1
        result.add(base if number == 0 else f"{base}-{number}")
    return result


def main():
    files = sorted(ROOT.glob("*.md")) + [
        REPO / "docs/business-rules.md",
        REPO / "docs/product-context.md",
        REPO / "docs/architecture/README.md",
        REPO / "docs/architecture/privacy-security.md",
        REPO / "docs/architecture-atlas/README.md",
        REPO / "docs/verification.md",
        REPO / "docs/verification/2026-12-13-australian-governance.md",
        REPO / "services/api/AGENTS.md",
    ]
    failures = []
    links = 0
    for path in files:
        for raw in re.findall(r"(?<!!)\[[^\]]+\]\(([^)]+)\)", path.read_text()):
            target = raw.strip().strip("<>")
            parts = urlsplit(target)
            if parts.scheme or parts.netloc:
                continue
            links += 1
            dest = (path.parent / unquote(parts.path)).resolve() if parts.path else path
            if not dest.exists():
                failures.append(f"{path.relative_to(REPO)}: missing {target}")
            elif parts.fragment and dest.suffix == ".md" and unquote(parts.fragment) not in anchors(dest):
                failures.append(f"{path.relative_to(REPO)}: missing anchor {target}")

    manifest = json.loads((ROOT / "source-retrievals.json").read_text())
    records = manifest["retrievals"]
    ids = [record["id"] for record in records]
    if len(ids) != len(set(ids)):
        failures.append("duplicate source retrieval IDs")
    registered = set(re.findall(r"^### ([A-Z]+\d+)$", (ROOT / "sources.md").read_text(), re.MULTILINE))
    if not registered.issubset(ids):
        failures.append("source register contains IDs without retrieval evidence")
    text_statuses = {
        "official_guidance_reviewed",
        "statutory_text_retrieved_selected_sections_reviewed",
    }
    for record in records:
        if record["retrieved_on"] != manifest["baseline_date"]:
            failures.append(f"{record['id']}: date mismatch")
        if record["legal_approval"] or record["proves_current_app_compliance"]:
            failures.append(f"{record['id']}: research mislabelled as approval")
        if urlsplit(record["url"]).scheme != "https":
            failures.append(f"{record['id']}: non-HTTPS source")
        if record["evidence_status"] in text_statuses:
            if record["status"] != 200 or record.get("text_length", 0) < 100:
                failures.append(f"{record['id']}: unreadable evidence labelled reviewed")
        if record["status"] == 200 and not re.fullmatch(r"[a-f0-9]{64}", record.get("sha256", "")):
            failures.append(f"{record['id']}: missing retrieved-body hash")
        if "Maintenance" in record.get("title", "") and record["evidence_status"] != "maintenance_not_statute":
            failures.append(f"{record['id']}: maintenance page mislabelled")

    if failures:
        raise SystemExit("\n".join(failures))
    print(f"PASS: {len(files)} Markdown files, {links} local links/anchors, "
          f"{len(registered)} registered sources, {len(records)} retrieval records")


if __name__ == "__main__":
    main()
