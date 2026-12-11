import json
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]

class StoreReleaseContract(unittest.TestCase):
    def test_android_identity_is_not_the_local_prototype(self):
        app = json.loads((ROOT / "apps/mobile/app.json").read_text())["expo"]
        self.assertEqual(app["android"]["package"], "app.tesserix.coparenting")
        self.assertGreaterEqual(app["android"]["versionCode"], 1)

    def test_splashscreen_has_an_explicit_packaged_image(self):
        app = json.loads((ROOT / "apps/mobile/app.json").read_text())["expo"]
        splash = next(plugin[1] for plugin in app["plugins"] if isinstance(plugin, list) and plugin[0] == "expo-splash-screen")
        image = ROOT / "apps/mobile" / splash["image"]
        self.assertTrue(image.is_file())
        self.assertTrue(image.read_bytes().startswith(b"\x89PNG\r\n\x1a\n"))

    def test_play_build_is_a_signed_store_bundle_with_hosted_auth(self):
        config = json.loads((ROOT / "apps/mobile/eas.json").read_text())
        profile = config["build"]["play-testing"]
        self.assertEqual(profile["distribution"], "store")
        self.assertEqual(profile["android"]["buildType"], "app-bundle")
        self.assertEqual(profile["env"]["EXPO_PUBLIC_AUTH_MODE"], "on")
        self.assertTrue(profile["env"]["EXPO_PUBLIC_API_URL"].startswith("https://"))
        self.assertFalse(profile.get("developmentClient", False))
        self.assertEqual(config["submit"]["production"]["android"]["track"], "production")
        self.assertEqual(config["submit"]["production"]["android"]["releaseStatus"], "draft")

if __name__ == "__main__":
    unittest.main()
