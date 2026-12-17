import importlib.util
import json
import subprocess
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class FirebaseClientTests(unittest.TestCase):
    def load(self):
        spec = importlib.util.spec_from_file_location("firebase_client", ROOT / "scripts/materialize-firebase-client.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    def fixture(self):
        return {"project_info": {"project_id": "co-parenting-517401", "project_number": "185081039449"},
                "client": [{"client_info": {"mobilesdk_app_id": "1:185081039449:android:synthetic",
                            "android_client_info": {"package_name": "app.tesserix.coparenting"}},
                            "api_key": [{"current_key": "synthetic-client-key"}]}]}

    def test_valid_configuration_is_written_privately(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "firebase/android-client.json"
            self.load().write_client(json.dumps(self.fixture()), target)
            self.assertEqual(json.loads(target.read_text()), self.fixture())
            self.assertEqual(target.stat().st_mode & 0o777, 0o600)

    def test_invalid_configuration_never_writes_or_echoes_payload(self):
        invalid = ["", "not-json", "[]"]
        for field, value in [("project_info", {}), ("client", [])]:
            item = self.fixture(); item[field] = value; invalid.append(json.dumps(item))
        item = self.fixture(); item["client"][0]["client_info"]["android_client_info"]["package_name"] = "another.app"
        invalid.append(json.dumps(item))
        item = self.fixture(); item["private_key"] = "sensitive-marker"; invalid.append(json.dumps(item))
        item = self.fixture(); item["client"][0]["api_key"] = []; invalid.append(json.dumps(item))
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "android-client.json"
            for raw in invalid:
                with self.subTest(raw_length=len(raw)):
                    with self.assertRaisesRegex(ValueError, "Invalid Android Firebase configuration") as error:
                        self.load().write_client(raw, target)
                    self.assertNotIn("sensitive-marker", str(error.exception))
                    self.assertFalse(target.exists())

    def test_android_workflows_materialize_secret_before_build_and_keep_it_scoped(self):
        for name, job_name in [("android-build.yml", "build"), ("android-play.yml", "upload")]:
            workflow = json.loads(subprocess.check_output([
                "node", "-e", "const fs=require('fs');const y=require(process.argv[1]);process.stdout.write(JSON.stringify(y.parse(fs.readFileSync(process.argv[2],'utf8'))));",
                str(ROOT / "apps/mobile/node_modules/yaml"), str(ROOT / ".github/workflows" / name),
            ], text=True))
            job = workflow["jobs"][job_name]
            expected_guard = {
                "android-build.yml": "github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'",
                "android-play.yml": "github.ref == 'refs/heads/main'",
            }[name]
            self.assertEqual(job["if"], expected_guard)
            self.assertNotIn("ANDROID_GOOGLE_SERVICES_JSON", job.get("env", {}))
            steps = job["steps"]
            index = next(i for i, step in enumerate(steps) if "materialize-firebase-client.py" in step.get("run", ""))
            self.assertEqual(steps[index]["env"]["ANDROID_GOOGLE_SERVICES_JSON"], "${{ secrets.ANDROID_GOOGLE_SERVICES_JSON }}")
            build = next(i for i, step in enumerate(steps) if "eas build" in step.get("run", "") or "--expected-sha" in step.get("run", ""))
            self.assertLess(index, build)
        for name in ("ci.yml", "ios-build.yml"):
            self.assertNotIn("ANDROID_GOOGLE_SERVICES_JSON", (ROOT / ".github/workflows" / name).read_text())


if __name__ == "__main__":
    unittest.main()
