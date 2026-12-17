"""Exercise the pinned EAS Git archiver with synthetic configuration only."""

import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class EasArchiveTests(unittest.TestCase):
    def test_private_client_is_included_without_other_local_secrets(self):
        global_modules = Path(subprocess.check_output(["npm", "root", "-g"], text=True).strip())
        module = global_modules / "eas-cli/build/vcs/clients/git.js"
        self.assertTrue(module.exists(), "Install the workflow's pinned EAS CLI before this check")
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "source"
            mobile = source / "apps/mobile"
            mobile.mkdir(parents=True)
            for relative in (".gitignore", "apps/mobile/.gitignore", ".easignore", "apps/mobile/.easignore"):
                original = ROOT / relative
                if original.exists():
                    shutil.copyfile(original, source / relative)
            subprocess.run(["git", "init", "-q", str(source)], check=True)
            subprocess.run(["git", "-C", str(source), "remote", "add", "origin", "https://github.com/kushwaha-samyak/co-parenting.git"], check=True)
            (mobile / "app.json").write_text('{"expo":{"name":"Synthetic fixture"}}')
            subprocess.run(["git", "-C", str(source), "add", "."], check=True)
            remote = subprocess.check_output(["git", "-C", str(source), "remote", "get-url", "origin"], text=True)
            self.assertIn("samyak", remote)
            subprocess.run(["git", "-C", str(source), "-c", "user.name=sam123ben", "-c", "user.email=samyak.rout@gmail.com", "commit", "-q", "-m", "test: create synthetic EAS archive fixture"], check=True)
            fixtures = {
                "apps/mobile/firebase/android-client.json": '{"client":"synthetic-client-config"}',
                "apps/mobile/.env.local": "SYNTHETIC_PRIVATE_MARKER=local-only",
                ".local/private.json": "synthetic-local-only",
                "apps/mobile/credentials.json": "synthetic-signing-only",
                "apps/mobile/android/app/build/local.txt": "generated-native-only",
                "apps/mobile/ios/Pods/local.txt": "generated-native-only",
            }
            for relative, content in fixtures.items():
                path = source / relative
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content)
            destination = Path(directory) / "archive"
            result = subprocess.run([
                "node", "-e", "const Git=require(process.argv[1]).default;new Git({requireCommit:false,maybeCwdOverride:process.argv[2]}).makeShallowCopyAsync(process.argv[3]).catch(e=>{console.error(e);process.exit(1)});",
                str(module), str(mobile), str(destination),
            ], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            client = destination / "apps/mobile/firebase/android-client.json"
            self.assertTrue(client.is_file(), "EAS omitted the privately materialized Firebase client")
            self.assertEqual(json.loads(client.read_text()), {"client": "synthetic-client-config"})
            self.assertTrue((destination / "apps/mobile/app.json").is_file())
            self.assertFalse((destination / ".git").exists())
            for relative in fixtures.keys() - {"apps/mobile/firebase/android-client.json"}:
                self.assertFalse((destination / relative).exists(), f"Private/generated path entered archive: {relative}")


if __name__ == "__main__":
    unittest.main()
