#!/usr/bin/env python3
"""Regression for swallowed gallery filter taps on an authenticated Android emulator.

Requires an existing synthetic personal record named CommonGround-UI-test-*.txt.
Does not upload, share, delete or edit records. No account identifiers are logged.
"""
import argparse
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import time
import xml.etree.ElementTree as ET


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--serial", default="emulator-5554")
    args.add_argument("--fixture-name", default="CommonGround-UI-test-20261215.txt")
    config = args.parse_args()
    if not config.serial.startswith("emulator-"):
        args.error("Use an owned Android emulator for this development test")
    if not re.fullmatch(r"CommonGround-UI-test-\d{8}\.txt", config.fixture_name):
        args.error("Use a clearly labelled synthetic test fixture")
    sdk = Path(os.environ.get("ANDROID_HOME", str(Path.home() / "Library/Android/sdk")))
    adb_path = shutil.which("adb") or str(sdk / "platform-tools/adb")
    package = "app.tesserix.coparenting"
    remote_xml = "/data/local/tmp/common-ground-gallery-keyboard.xml"

    def adb(*command):
        return subprocess.check_output([adb_path, "-s", config.serial, *command], timeout=20)

    with tempfile.TemporaryDirectory(prefix="cg-native-keyboard-") as temporary:
        local_xml = Path(temporary) / "ui.xml"

        def nodes():
            adb("shell", "uiautomator", "dump", remote_xml)
            adb("pull", remote_xml, str(local_xml))
            return list(ET.parse(local_xml).iter("node"))

        def wait(label=None, resource=None):
            deadline = time.monotonic() + 25
            while time.monotonic() < deadline:
                for node in nodes():
                    values = list(map(int, re.findall(r"\d+", node.get("bounds", ""))))
                    if len(values) != 4 or values[3] <= values[1] or values[2] <= values[0]:
                        continue
                    if (resource and node.get("resource-id") == resource) or (
                        label and (node.get("content-desc") == label or node.get("text") == label)
                    ):
                        return node
            raise AssertionError("Expected test control was not visible: " + (label or resource))

        def tap(label=None, resource=None):
            node = wait(label, resource)
            x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
            adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))

        def launch():
            adb("shell", "am", "force-stop", package)
            adb("shell", "am", "start", "-n", package + "/.MainActivity")
            wait("Quick actions")

        try:
            launch()
            tap("Open account menu")
            tap("My records")
            wait(config.fixture_name)
            tap(resource="input-Search files")
            adb("shell", "input", "text", "UI")
            assert b"mInputShown=true" in adb("shell", "dumpsys", "input_method"), "Software keyboard must be visible for this regression"
            tap("Photos")
            assert wait("Photos").get("checked") == "true", (
                "First filter tap was swallowed while the search keyboard was active"
            )
            if b"mInputShown=true" in adb("shell", "dumpsys", "input_method"):
                adb("shell", "input", "keyevent", "66")
            wait("Nothing matches. Try a different search or filter.")
            tap("Clear search and filters")
            wait(config.fixture_name)
            assert wait("All").get("checked") == "true"
            print("PASS: first gallery filter tap executes with search keyboard active")
            print("PASS: clearing search/filter restores the persisted fixture")
            launch()
            print("PASS: left the signed-in app on Today")
        finally:
            adb("shell", "rm", "-f", remote_xml)


if __name__ == "__main__":
    main()
