"""Read the actual API as the other synthetic parent after native commands."""
import json
import os
from pathlib import Path
import sys
import urllib.request

base = "http://127.0.0.1:" + os.environ.get("CG_E2E_API_PORT", "8080")
date = os.environ["CARE_DATE"]
month = date[:7]
evidence = Path(os.environ["CG_CALENDAR_EVIDENCE"])

def read(path):
    request = urllib.request.Request(base + "/api/v1/" + path, headers={"X-Local-Parent": "jordan"})
    with urllib.request.urlopen(request, timeout=10) as response:
        return json.load(response)

state = {"events": read("events?month=" + month), "swaps": read("swaps?month=" + month),
         "care": read("care-calendar?month=" + month), "messages": read("messages")}
stage = sys.argv[1]
if stage == "baseline":
    assert not state["events"] and not state["swaps"] and not state["messages"], "requires isolated empty calendar and messages"
    assert state["care"]["documentId"], "requires applied reviewed plan"
else:
    before = json.loads((evidence / "baseline.json").read_text())
    assert len(state["events"]) == 1
    event = state["events"][0]
    assert event["details"]["title"] == os.environ["EVENT_TITLE"]
    assert event["details"]["date"] == date and event["details"]["kind"] == "School"
    assert event["createdBy"] == "alex"
    if stage == "event":
        assert state["care"] == before["care"] and not state["messages"] and not state["swaps"]
    else:
        assert len(state["swaps"]) == 1
        swap = state["swaps"][0]
        assert swap["reason"] == os.environ["REQUEST_REASON"] and swap["date"] == date
        assert swap["requester"] == "alex" and swap["recipient"] == "jordan"
        if stage == "request":
            assert swap["status"] == "requested" and swap["version"] == 1
            assert state["care"] == before["care"]
            assert len(state["messages"]) == 1 and state["messages"][0]["id"] == swap["requestMessageId"]
        elif stage in ("agree", "read-event"):
            assert swap["status"] == "agreed" and swap["version"] == 2 and swap["decision"]["by"] == "jordan"
            assert len(state["messages"]) == 2 and state["messages"][1]["id"] == swap["decision"]["messageId"]
            pending = json.loads((evidence / "request.json").read_text())
            assert state["messages"][0] == pending["messages"][0], "original written request changed"
            old_days = {day["date"]: day for day in before["care"]["days"]}
            changed = [day for day in state["care"]["days"] if day != old_days[day["date"]]]
            assert changed == [{"date": date, "overnightParent": swap["to"]}]
            delta = 1 if swap["to"] == "alex" else -1
            assert state["care"]["alexNights"] == before["care"]["alexNights"] + delta
            transitions = [item for item in state["care"]["handovers"] if item["source"] == "Agreed swap · " + date]
            assert len(transitions) == 2 and all("T17:00:00" in item["at"] for item in transitions)
(evidence / (stage + ".json")).write_text(json.dumps(state, indent=2) + "\n")
print("Verified actual persisted calendar:", stage)
