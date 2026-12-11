"""Verify the native tests' records through the running API readback."""
import json
import os
import sys

subject = os.environ["CG_E2E_SUBJECT"]
records = [record for record in json.load(sys.stdin) if record["subject"].startswith(subject)]
expected = 4 if os.environ.get("CG_E2E_PLAN_ID") else 3
assert len(records) == expected, f"expected exactly {expected} native test records, got {len(records)}"
by_subject = {record["subject"]: record for record in records}
assert by_subject[subject]["body"] == "Could you pack the school hat please?"
assert by_subject[subject + " reviewed original"]["body"] == "You are lazy."
assert by_subject[subject + " reviewed original"]["check"]["confirmationRequired"] is True
replacement = by_subject[subject + " replacement"]
assert replacement["body"] != "Fuck you"
assert replacement["check"]["blocked"] is False
assert replacement["check"]["issues"] == []
assert all(record["sender"] == "alex" for record in records)
if os.environ.get("CG_E2E_PLAN_ID"):
    plan_message = by_subject[subject + " plan-aware"]
    assert plan_message["body"] == "Could we swap tomorrow?"
    assert plan_message["check"]["documentId"] == os.environ["CG_E2E_PLAN_ID"]
    assert plan_message["check"]["confirmationRequired"] is True
    assert any(issue["code"] == "notice" and "72 hours" in issue["reason"] for issue in plan_message["check"]["issues"])
    assert all(record["check"].get("documentId") == os.environ["CG_E2E_PLAN_ID"] for record in records)
print(f"Native E2E API readback passed: exactly {expected} checked records, no abusive send")
