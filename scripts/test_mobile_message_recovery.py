import importlib.util
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET


spec = importlib.util.spec_from_file_location(
    "message_recovery", Path(__file__).with_name("test-mobile-message-recovery.py")
)
recovery = importlib.util.module_from_spec(spec)
spec.loader.exec_module(recovery)


class AndroidRecoveryHostTests(unittest.TestCase):
    def configure(self, prior):
        with patch.object(recovery, "DEVICE", "owned-emulator"), patch.object(
            recovery, "METRO_PORT", 9084
        ), patch.object(recovery.subprocess, "run") as run:
            run.side_effect = [subprocess.CompletedProcess([], 0), prior,
                               subprocess.CompletedProcess([], 0),
                               subprocess.CompletedProcess([], 0)]
            recovery.configure_android_host()
            return run.call_args_list

    def test_updates_host_without_discarding_other_developer_preferences(self):
        calls = self.configure(subprocess.CompletedProcess([], 0, stdout=(
            b'<map><string name="debug_http_host">old:8081</string>'
            b'<boolean name="keep_debugger" value="true"/></map>'
        ), stderr=b""))
        root = ET.fromstring(calls[-1].kwargs["input"])
        hosts = root.findall("string[@name='debug_http_host']")
        self.assertEqual([host.text for host in hosts], ["127.0.0.1:9084"])
        self.assertEqual(root.find("boolean[@name='keep_debugger']").get("value"), "true")
        for call in calls:
            self.assertEqual(call.args[0][:3], [recovery.ADB, "-s", "owned-emulator"])
            self.assertEqual(call.kwargs["timeout"], 15)
        self.assertEqual(calls[-1].kwargs["stdout"], subprocess.DEVNULL)

    def test_creates_preferences_when_debug_app_has_no_preferences_file(self):
        calls = self.configure(subprocess.CompletedProcess(
            [], 1, stdout=b"", stderr=b"cat: preferences: No such file or directory"
        ))
        root = ET.fromstring(calls[-1].kwargs["input"])
        self.assertEqual(len(root), 1)
        self.assertEqual(root[0].text, "127.0.0.1:9084")

    def test_preserves_preference_values_that_resemble_missing_file_errors(self):
        calls = self.configure(subprocess.CompletedProcess(
            [], 0, stdout=b'<map><string name="last_error">No such file</string></map>',
            stderr=b""
        ))
        root = ET.fromstring(calls[-1].kwargs["input"])
        self.assertEqual(root.find("string[@name='last_error']").text, "No such file")

    def test_refuses_non_debuggable_apps_without_writing_preferences(self):
        prior = subprocess.CompletedProcess(
            [], 1, stdout=b"", stderr=b"run-as: package not debuggable"
        )
        with patch.object(recovery.subprocess, "run") as run:
            run.side_effect = [subprocess.CompletedProcess([], 0), prior]
            with self.assertRaisesRegex(RuntimeError, "debug APK"):
                recovery.configure_android_host()
            self.assertEqual(run.call_count, 2)

    def test_refuses_damaged_preferences_without_overwriting_them(self):
        with patch.object(recovery.subprocess, "run") as run:
            run.side_effect = [subprocess.CompletedProcess([], 0),
                               subprocess.CompletedProcess([], 0, stdout=b"broken", stderr=b"")]
            with self.assertRaises(ET.ParseError):
                recovery.configure_android_host()
            self.assertEqual(run.call_count, 2)


if __name__ == "__main__":
    unittest.main()
