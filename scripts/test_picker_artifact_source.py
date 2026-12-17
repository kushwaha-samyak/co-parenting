import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class PickerArtifactSourceTests(unittest.TestCase):
    def module(self):
        spec = importlib.util.spec_from_file_location("picker_source", ROOT / "scripts/verify-picker-artifact-source.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    def test_runtime_native_and_dependency_changes_reject_the_old_binary(self):
        module = self.module()
        for path in ("src/calendar.tsx", "assets/icon.png", "app.json", "app.config.js", "package-lock.json", "plugins/native.js", "metro.config.js"):
            with self.subTest(path=path):
                self.assertNotEqual(module.fingerprint({path: b"before"}), module.fingerprint({path: b"after"}))

    def test_only_non_runtime_evidence_changes_can_reuse_the_binary(self):
        module = self.module()
        base = {"src/calendar.tsx": b"runtime", "package.json": b'{"main":"expo-router/entry","scripts":{"postinstall":"patch-package"}}'}
        after = {**base, "e2e/calendar.yaml": b"flow", "src/calendar.test.tsx": b"test", "README.md": b"docs", "jest.android.config.js": b"preset", ".gitignore": b"ignore", "firebase/android-client.json": b"not-an-ios-input"}
        after["package.json"] = b'{"main":"expo-router/entry","scripts":{"postinstall":"patch-package","test:android":"jest"}}'
        self.assertEqual(module.fingerprint(base), module.fingerprint(after))
        after["package.json"] = b'{"main":"expo-router/entry","scripts":{"postinstall":"different-native-patch"}}'
        self.assertNotEqual(module.fingerprint(base), module.fingerprint(after))


if __name__ == "__main__":
    unittest.main()
