"""Verify the native tests' records through the running API readback."""
import json
import os
import sys

subject = os.environ["CG_E2E_SUBJECT"]
records = [record for record in json.load(sys.stdin) if record["subject"].startswith(subject)]
assert len(records) == 3, f"expected exactly three native test records, got {len(records)}"
by_subject = {record["subject"]: record for record in records}
assert by_subject[subject]["body"] == "Could you pack the school hat please?"
assert by_subject[subject + " reviewed original"]["body"] == "You are lazy."
assert by_subject[subject + " reviewed original"]["check"]["confirmationRequired"] is True
replacement = by_subject[subject + " replacement"]
assert replacement["body"] != "Fuck you"
assert replacement["check"]["blocked"] is False
assert replacement["check"]["issues"] == []
assert all(record["sender"] == "alex" for record in records)
print("Native E2E API readback passed: exactly three checked records, no abusive send")
