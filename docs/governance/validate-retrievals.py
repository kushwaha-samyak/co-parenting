"""Validate India and New Zealand governance links, anchors and retrieval evidence."""
import json
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[1]
COUNTRIES = ["india", "new-zealand"]
READ = {"statutory_text_retrieved_selected_sections_reviewed", "official_guidance_reviewed"}
ALLOWED = READ | {"locator_only", "search_summary_only", "access_failed_not_verified", "empty_body_not_verified", "claim_not_found_on_page", "not_retrieved"}


def anchors(path):
    result, counts = set(), {}
    for title in re.findall(r"^#{1,6}\s+(.+)$", path.read_text(), re.MULTILINE):
        base = re.sub(r"[^\w\- ]", "", title.lower()).replace(" ", "-")
        n = counts.get(base, 0)
        counts[base] = n + 1
        result.add(base if n == 0 else f"{base}-{n}")
    return result


def check_links(files, failures):
    links = 0
    for path in files:
        for raw in re.findall(r"(?<!!)\[[^\]]+\]\(([^)]+)\)", path.read_text()):
            parts = urlsplit(raw.strip().strip("<>"))
            if parts.scheme or parts.netloc:
                continue
            links += 1
            dest = (path.parent / unquote(parts.path)).resolve() if parts.path else path
            if not dest.exists():
                failures.append(f"{path.relative_to(REPO)}: missing {raw}")
            elif parts.fragment and dest.suffix == ".md" and unquote(parts.fragment) not in anchors(dest):
                failures.append(f"{path.relative_to(REPO)}: missing anchor {raw}")
    return links


def check_country(name, failures):
    base = ROOT / name
    manifest = json.loads((base / "source-retrievals.json").read_text())
    records = manifest["retrievals"]
    ids = [r["id"] for r in records]
    if len(ids) != len(set(ids)):
        failures.append(f"{name}: duplicate IDs")
    registered = set(re.findall(r"^### (\S+)$", (base / "sources.md").read_text(), re.MULTILINE))
    if registered != set(ids):
        failures.append(f"{name}: sources.md and manifest IDs differ: {sorted(registered ^ set(ids))}")
    for r in records:
        rid, ev = r["id"], r["evidence_status"]
        if ev not in ALLOWED:
            failures.append(f"{name}/{rid}: unknown evidence status {ev}")
        if r.get("legal_approval") or r.get("proves_current_app_compliance"):
            failures.append(f"{name}/{rid}: overclaims approval or compliance")
        if ev in READ:
            if r["status"] != 200 or r["text_length"] < 100 or not r.get("sections_reviewed"):
                failures.append(f"{name}/{rid}: read status needs HTTP 200, body text and sections_reviewed")
            if not re.fullmatch(r"[a-f0-9]{64}", r.get("sha256", "")):
                failures.append(f"{name}/{rid}: bad hash")
        if r["url"] and not r["url"].startswith("https://"):
            failures.append(f"{name}/{rid}: non-HTTPS URL")
        if ev == "not_retrieved" and r["url"]:
            failures.append(f"{name}/{rid}: not_retrieved must have no URL")
        if ev in {"access_failed_not_verified"} and r["status"] == 200:
            failures.append(f"{name}/{rid}: HTTP 200 cannot be access_failed")
    return len(records), sum(1 for r in records if r["evidence_status"] in READ)


def main():
    failures = []
    files = [ROOT / "README.md", ROOT / "api-and-data.md", REPO / "docs/README.md"]
    for name in COUNTRIES:
        files += sorted((ROOT / name).glob("*.md"))
    links = check_links(files, failures)
    totals = [check_country(n, failures) for n in COUNTRIES]
    if failures:
        raise SystemExit("\n".join(failures))
    print(f"PASS: {len(files)} Markdown files, {links} local links/anchors, " + ", ".join(f"{n}: {t[0]} sources ({t[1]} read)" for n, t in zip(COUNTRIES, totals)))


if __name__ == "__main__":
    main()
