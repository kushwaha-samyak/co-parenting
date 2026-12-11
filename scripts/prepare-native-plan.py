"""Create the reviewed plan fixture in an otherwise empty, isolated API store."""
import json
import os
from pathlib import Path
import urllib.request
import uuid

BASE = "http://127.0.0.1:" + os.environ.get("CG_E2E_API_PORT", "8080")
headers = {"Content-Type": "application/json", "X-Local-Parent": "alex"}
request = urllib.request.Request(BASE + "/api/v1/documents", headers=headers)
with urllib.request.urlopen(request, timeout=10) as response:
    library = json.load(response)
if library["documents"] or library["revision"] or library["appliedDocumentId"]:
    raise SystemExit("Plan fixture setup requires an empty isolated document store.")
fixture = json.loads((Path(__file__).resolve().parents[1] / "services/api/testdata/reviewed-plan.json").read_text())
fixture["apply"] = True
fixture["title"] = "Local native verification plan"
request = urllib.request.Request(BASE + "/api/v1/documents", data=json.dumps(fixture).encode(), headers={**headers, "Idempotency-Key": "native-plan-" + str(uuid.uuid4())}, method="POST")
with urllib.request.urlopen(request, timeout=10) as response:
    result = json.load(response)
if result["document"]["status"] != "applied" or result["revision"] != 1:
    raise SystemExit("Native plan fixture was not applied as expected.")
print(result["document"]["id"])
