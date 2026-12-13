#!/usr/bin/env python3
"""Bind scoped API ownership/security specifications to the generated hosted contract."""
import json
from pathlib import Path


REQUIRED = {
    "id", "version", "owner", "status", "canonicalContract", "specification",
    "operationIds", "authentication", "accessScopes", "dataClassifications",
    "capabilitiesGranted", "migration", "tests", "evidence",
}


def validate_scope(root, scope, operations, claimed):
    errors = []
    if not isinstance(scope, dict) or set(scope) != REQUIRED:
        return ["scope must contain exactly the documented manifest fields"]
    if not isinstance(scope["id"], str) or not scope["id"]:
        errors.append("scope ID required")
    if type(scope["version"]) is not int or scope["version"] < 1:
        errors.append("positive integer scope version required")
    if scope["status"] not in ("development", "verified"):
        errors.append("only implemented operations belong in a scope manifest")
    if scope["authentication"] != "verified-session":
        errors.append("protected scope requires verified-session authentication")
    for field in ["operationIds", "accessScopes", "dataClassifications", "tests", "capabilitiesGranted"]:
        values = scope[field]
        if not isinstance(values, list) or any(not isinstance(v, str) or not v for v in values):
            errors.append(f"{field} must contain nonempty strings")
            continue
        if field != "capabilitiesGranted" and not values:
            errors.append(f"{field} cannot be empty")
        if len(values) != len(set(values)):
            errors.append(f"{field} cannot contain duplicates")
    for field in ["owner", "canonicalContract", "specification", "migration", "evidence"]:
        if not isinstance(scope[field], str):
            errors.append(f"{field} path must be a string")
            continue
        path = (root / scope[field]).resolve()
        if not path.is_relative_to(root.resolve()) or not path.exists():
            errors.append(f"{field} must reference an existing path inside the repository")
    if isinstance(scope["tests"], list):
        for item in scope["tests"]:
            if not isinstance(item, str):
                continue
            path = (root / item).resolve()
            if not path.is_relative_to(root.resolve()) or not path.is_file():
                errors.append("test source must exist inside the repository")
    if isinstance(scope["operationIds"], list):
        for name in scope["operationIds"]:
            if not isinstance(name, str):
                continue
            operation = operations.get(name)
            if operation is None:
                errors.append(f"unknown canonical operation: {name}")
                continue
            if name in claimed:
                errors.append(f"operation has duplicate scope ownership: {name}")
            security = operation.get("security", [])
            if not operation.get("x-hosted-only") or not security or any(not entry for entry in security):
                errors.append(f"operation permits anonymous/non-hosted access: {name}")
    return errors


def main():
    root = Path(__file__).resolve().parent.parent
    contract = json.loads((root / "api/openapi.dev.json").read_text())
    operations = {}
    for item in contract["paths"].values():
        for operation in item.values():
            if isinstance(operation, dict) and "operationId" in operation:
                copy = dict(operation)
                copy.setdefault("security", contract.get("security", []))
                name = copy["operationId"]
                if name in operations:
                    raise SystemExit(f"duplicate canonical operation: {name}")
                operations[name] = copy
    claimed = set()
    files = sorted((root / "api/scopes").glob("*.json"))
    if not files:
        raise SystemExit("No implemented API scopes found")
    failures = []
    for file in files:
        scope = json.loads(file.read_text())
        errors = validate_scope(root, scope, operations, claimed)
        failures.extend(f"{file.name}: {error}" for error in errors)
        if not errors:
            claimed.update(scope["operationIds"])
    if failures:
        raise SystemExit("\n".join(failures))
    print(f"PASS: {len(files)} scope manifest(s), {len(claimed)} protected canonical operations")


if __name__ == "__main__":
    main()
