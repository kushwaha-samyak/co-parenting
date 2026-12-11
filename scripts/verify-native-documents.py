"""Verify the isolated native document journey through real API readback."""
import json
import os
import sys
import urllib.request


def get(path):
    request = urllib.request.Request("http://127.0.0.1:" + os.environ.get("CG_E2E_API_PORT", "8080") + "/api/v1/" + path,
                                     headers={"X-Local-Parent": "jordan"})
    with urllib.request.urlopen(request, timeout=5) as response:
        return json.load(response)


stage = sys.argv[1]
library = get("documents")
assert len(library["documents"]) == 1, "Expected exactly one native-created document"
document = library["documents"][0]
assert document["title"] == os.environ["DOCUMENT_TITLE"]
assert document["signedDate"] == "2026-12-01"
assert document["kind"] == "plan" and document["version"] == 1
assert document["reviewedBy"] == "alex"
assert document["rules"] == {
    "anchorDate": "2026-12-07", "anchorParent": "alex", "timezone": "Australia/Melbourne",
    "handoverTime": "15:15", "handoverLocation": "School", "noticeHours": 72,
    "callDays": [], "callTime": "", "travelNoticeDays": 14, "informationNoticeDays": 7,
    "interstateItineraryRequired": False, "overseasConsentRequired": False,
    "noChildMessenger": False, "overrides": [],
}
assert document["sourceText"] == "Week about. Monday handover at school at 15:15. Changes need 72 hours notice. Travel needs 14 days notice. Information within 7 days."
calendar = get("care-calendar?month=2026-12")
assert len(calendar["days"]) == 31
if stage == "reference":
    assert library["revision"] == 1 and library["appliedDocumentId"] == ""
    assert document["status"] == "reference" and calendar["documentId"] == ""
    assert all(day["overnightParent"] == "" for day in calendar["days"])
    assert calendar["handovers"] == [] and calendar["calls"] == []
elif stage == "applied":
    assert library["revision"] == 2 and library["appliedDocumentId"] == document["id"]
    assert document["status"] == "applied" and calendar["documentId"] == document["id"]
    assert calendar["alexNights"] + calendar["jordanNights"] == 31
    assert len(calendar["handovers"]) == 4 and calendar["calls"] == []
    assert calendar["handovers"][0] == {
        "at": "2026-12-07T15:15:00+11:00", "from": "jordan", "to": "alex",
        "location": "School", "source": "Normal pattern",
    }
else:
    raise SystemExit("Unknown verification stage")
print("Verified native document", stage, "with exact persisted rules and care projection")
