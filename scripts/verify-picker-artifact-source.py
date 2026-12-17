"""Allow the known iOS picker artifact only while its runtime inputs are unchanged."""

import hashlib
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
BINARY_COMMIT = "9661d8e08f9b9114e902707ba00ec833c76a75f5"
EXPECTED_FINGERPRINT = "166f7585df9019b0da29e1c8869f17427b4faaa160f41093c0bb48331b586788"


def runtime_path(path):
    name = Path(path).name
    return not (
        path.startswith("e2e/") or name.endswith(".md")
        or ".test." in name or ".spec." in name or "/__tests__/" in path
        or name in (".gitignore", ".easignore")
        or name.startswith("jest.")
        or path == "firebase/android-client.json"
    )


def fingerprint(files):
    manifest = []
    for path, raw in sorted(files.items()):
        if not runtime_path(path):
            continue
        if path == "package.json":
            package = json.loads(raw)
            package.get("scripts", {}).pop("test:android", None)
            raw = json.dumps(package, sort_keys=True, separators=(",", ":")).encode()
        manifest.append((path, hashlib.sha256(raw).hexdigest()))
    return hashlib.sha256(json.dumps(manifest, separators=(",", ":")).encode()).hexdigest()


def tracked_fingerprint(reference="HEAD"):
    commit = subprocess.check_output(["git", "rev-parse", "--verify", "--end-of-options", reference + "^{commit}"], cwd=ROOT).strip().decode()
    entries = subprocess.check_output(["git", "ls-tree", "-rz", commit, "--", "apps/mobile"], cwd=ROOT).split(b"\0")
    files = {}
    for entry in filter(None, entries):
        metadata, name = entry.split(b"\t", 1)
        path = name.decode().removeprefix("apps/mobile/")
        if runtime_path(path):
            files[path] = subprocess.check_output(["git", "cat-file", "blob", metadata.split()[2].decode()], cwd=ROOT)
    return fingerprint(files)


if __name__ == "__main__":
    if tracked_fingerprint() != EXPECTED_FINGERPRINT:
        raise SystemExit("Picker binary reuse refused: runtime inputs changed; build a new simulator app.")
    print("Known picker binary runtime inputs match the current commit.")
