#!/usr/bin/env python3
"""Synthetic native recovery acceptance; owns its API, proxy and temporary store."""
import http.client
import http.server
import hashlib
import json
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import threading
import time
import uuid
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
PLATFORM = os.environ.get("CG_RECOVERY_PLATFORM", "ios")
APP_ID = "app.tesserix.coparenting" if PLATFORM == "android" else "au.commonground.local"
SIMULATOR = os.environ.get("CG_SIMULATOR_ID", "DBB452DC-726A-478E-9992-B9B80E774381")
DEVICE = os.environ.get("CG_ANDROID_ID", "emulator-5554") if PLATFORM == "android" else SIMULATOR
ADB = str(Path.home() / "Library/Android/sdk/platform-tools/adb")
API_PORT = int(os.environ.get("CG_RECOVERY_API_PORT", "8083"))
PROXY_PORT = int(os.environ.get("CG_RECOVERY_PROXY_PORT", "8082"))
METRO_PORT = int(os.environ.get("CG_RECOVERY_METRO_PORT", "8084"))
MOBILE_ROOT = Path(os.environ.get("CG_RECOVERY_MOBILE_ROOT", ROOT / "apps/mobile")).resolve()
ENV = {**os.environ, "DEVELOPER_DIR": "/Applications/Xcode.app/Contents/Developer",
       "JAVA_HOME": "/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home",
       "MAESTRO_CLI_NO_ANALYTICS": "1"}
ENV["GOTOOLCHAIN"] = "go" + next(line.split()[1] for line in (ROOT / "services/api/go.mod").read_text().splitlines() if line.startswith("go "))


def request(path, body=None, key=None):
    headers = {"X-Local-Parent": "jordan" if body is None else "alex"}
    if key:
        headers.update({"Idempotency-Key": key, "Content-Type": "application/json"})
    req = urllib.request.Request(f"http://127.0.0.1:{API_PORT}{path}", body, headers)
    with urllib.request.urlopen(req, timeout=10) as response:
        return json.load(response)


def source_fingerprint():
    fingerprint = hashlib.sha256()
    files = [path for path in (MOBILE_ROOT / "src").rglob("*")
             if path.is_file() and path.suffix in {".ts", ".tsx", ".css"}
             and not path.name.endswith((".test.ts", ".test.tsx"))]
    for path in sorted(files):
        fingerprint.update(str(path.relative_to(MOBILE_ROOT)).encode() + b"\0" + path.read_bytes() + b"\0")
    return fingerprint.hexdigest()


def configure_android_host():
    base = [ADB, "-s", DEVICE]
    subprocess.run([*base, "shell", "am", "force-stop", APP_ID], check=True, timeout=15)
    preferences = f"shared_prefs/{APP_ID}_preferences.xml"
    prior = subprocess.run([*base, "shell", "-T", "run-as", APP_ID, "cat", preferences], capture_output=True, timeout=15)
    if prior.returncode == 0:
        root = ET.fromstring(prior.stdout)
    elif b"No such file" in prior.stderr or b"No such file" in prior.stdout:
        root = ET.Element("map")
    else:
        raise RuntimeError("Install the native debug APK before running recovery acceptance")
    for element in list(root):
        if element.get("name") == "debug_http_host":
            root.remove(element)
    ET.SubElement(root, "string", name="debug_http_host").text = f"127.0.0.1:{METRO_PORT}"
    subprocess.run([*base, "shell", "run-as", APP_ID, "mkdir", "-p", "shared_prefs"], check=True, timeout=15)
    subprocess.run([*base, "shell", "-T", "run-as", APP_ID, "tee", preferences],
                   input=ET.tostring(root, encoding="utf-8", xml_declaration=True),
                   stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, check=True, timeout=15)


def main():
    ROOT.joinpath(".local").mkdir(exist_ok=True)
    resume = os.environ.get("CG_RECOVERY_RESUME_RUN")
    run = Path(resume).resolve() if resume else Path(tempfile.mkdtemp(prefix="message-recovery.", dir=ROOT / ".local"))
    if run.parent != ROOT / ".local" or not run.name.startswith("message-recovery."):
        raise RuntimeError("Recovery fixtures must be owned .local/message-recovery directories")
    api = None
    proxy = None
    log = (run / "api.log").open("w")
    state = {"drop": True, "commands": [], "committed": []}
    fingerprint = source_fingerprint()

    class Proxy(http.server.BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def forward(self):
            body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
            headers = {key: value for key, value in self.headers.items() if key.lower() not in {"host", "connection"}}
            backend = http.client.HTTPConnection("127.0.0.1", API_PORT, timeout=10)
            try:
                backend.request(self.command, self.path, body=body, headers=headers)
                response = backend.getresponse()
                data = response.read()
                if self.command == "POST" and self.path == "/api/v1/messages":
                    state["commands"].append((self.headers.get("Idempotency-Key"), body))
                    if 200 <= response.status < 300:
                        state["committed"].append(json.loads(data))
                        if state["drop"]:
                            self.close_connection = True
                            self.connection.shutdown(socket.SHUT_RDWR)
                            return
                self.send_response(response.status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            finally:
                backend.close()

        do_GET = forward
        do_POST = forward

    def start_api():
        process = subprocess.Popen([str(run / "api"), "-listen", f"127.0.0.1:{API_PORT}", "-data", str(run / "family.json")], stdout=log, stderr=log, env=ENV)
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            if process.poll() is not None:
                raise RuntimeError(f"Owned API stopped; inspect {run / 'api.log'}")
            try:
                if request("/healthz")["status"] == "ok":
                    return process
            except (OSError, urllib.error.URLError):
                time.sleep(0.1)
        process.terminate()
        process.wait(timeout=10)
        raise RuntimeError("Owned API readiness timed out")

    def flow(name):
        subprocess.run(["maestro", "test", "--udid", DEVICE,
                        "--debug-output", str(run / name), "--format", "junit",
                        "--output", str(run / f"{name}.xml"), "-e", f"E2E_SUBJECT={subject}", "-e", f"APP_ID={APP_ID}",
                        "-e", f"METRO_ADDRESS=127.0.0.1:{METRO_PORT}",
                        str(ROOT / f"apps/mobile/e2e/message-recovery/{name}.yaml")], check=True, env=ENV, timeout=240)

    subject = "Recovery " + uuid.uuid4().hex[:12]
    try:
        # Refuse occupied ports; never stop another development process.
        for port in (API_PORT, PROXY_PORT):
            with socket.socket() as probe:
                probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                probe.bind(("127.0.0.1", port))
        if PLATFORM == "android":
            configure_android_host()
            for device_port, host_port in sorted({(8081, METRO_PORT), (METRO_PORT, METRO_PORT), (PROXY_PORT, PROXY_PORT)}):
                subprocess.run([ADB, "-s", DEVICE, "reverse", f"tcp:{device_port}", f"tcp:{host_port}"], check=True)
        subprocess.run(["go", "build", "-o", str(run / "api"), "./cmd/api"], cwd=ROOT / "services/api", env=ENV, check=True)
        api = start_api()
        proxy = http.server.ThreadingHTTPServer(("127.0.0.1", PROXY_PORT), Proxy)
        threading.Thread(target=proxy.serve_forever, daemon=True).start()
        if resume:
            prior = ET.parse(run / "interrupt.xml").getroot()
            assert list(prior.iter("testcase")) and not list(prior.iter("failure")) and not list(prior.iter("error"))
            entry, = json.loads((run / "family.json").read_text())["entries"]
            assert entry["family"] == "local-synthetic-family" and entry["key"].startswith("alex:")
            subject = entry["message"]["subject"]
            approved = {"subject": subject, "body": entry["message"]["body"], "confirmed": False}
            state["commands"].append((entry["key"].removeprefix("alex:"), json.dumps(approved, separators=(",", ":")).encode()))
            state["committed"].append(entry["message"])
        else:
            flow("interrupt")
        records = request("/api/v1/messages")
        assert len(records) == 1 and records[0]["subject"] == subject
        assert records[0]["body"] == "Could you pack the school hat please?"
        original = records[0]
        assert state["committed"] and all(record == original for record in state["committed"])
        api.terminate()
        api.wait(timeout=10)
        api = start_api()
        assert request("/api/v1/messages") == [original]
        command_id, body = state["commands"][0]
        assert command_id, "Proxy did not capture the original idempotency key"
        changed = {**json.loads(body), "body": "Different wording"}
        try:
            request("/api/v1/messages", json.dumps(changed).encode(), command_id)
            raise AssertionError("Changed payload was accepted")
        except urllib.error.HTTPError as error:
            assert error.code == 409 and json.load(error)["code"] == "command_conflict"
        state["drop"] = False
        flow("resolve")
        assert len(state["commands"]) >= 2
        assert all(command == state["commands"][0] for command in state["commands"])
        assert request("/api/v1/messages") == [original]
        flow("reopen")
        assert request("/api/v1/messages") == [original]
        assert source_fingerprint() == fingerprint, "Mobile source changed during native acceptance"
        report = {"story": 34, "platform": PLATFORM, "result": "passed",
                  "native_flows": ["interrupt", "resolve", "reopen"],
                  "same_command_attempts": len(state["commands"]),
                  "persisted_records": 1, "restarted_api_integrity": True,
                  "changed_payload_conflict": True, "unchanged_record": True,
                  "mobile_source_sha256": fingerprint}
        (run / "report.json").write_text(json.dumps(report, indent=2) + "\n")
        print(f"Recovery acceptance passed: {run}", flush=True)
    finally:
        if proxy:
            proxy.shutdown()
            proxy.server_close()
        if api and api.poll() is None:
            api.terminate()
            api.wait(timeout=10)
        log.close()


if __name__ == "__main__":
    main()
