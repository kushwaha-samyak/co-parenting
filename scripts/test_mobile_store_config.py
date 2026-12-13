import json
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]

class StoreReleaseContract(unittest.TestCase):
    def test_team_build_is_a_standalone_apk_using_hosted_test_backend(self):
        config = json.loads((ROOT / "apps/mobile/eas.json").read_text())
        profile = config["build"]["team-testing"]
        inherited = config["build"][profile["extends"]]
        self.assertEqual(profile["distribution"], "internal")
        self.assertEqual(profile["android"]["buildType"], "apk")
        self.assertFalse(profile.get("developmentClient", False))
        self.assertEqual(inherited["env"]["EXPO_PUBLIC_AUTH_MODE"], "on")
        self.assertEqual(inherited["env"]["EXPO_PUBLIC_API_URL"], "https://co-parenting-dev.tesserix.app")

    def test_android_identity_is_not_the_local_prototype(self):
        app = json.loads((ROOT / "apps/mobile/app.json").read_text())["expo"]
        self.assertEqual(app["android"]["package"], "app.tesserix.coparenting")
        self.assertGreaterEqual(app["android"]["versionCode"], 1)

    def test_android_push_has_the_matching_public_firebase_client(self):
        app = json.loads((ROOT / "apps/mobile/app.json").read_text())["expo"]
        path = ROOT / "apps/mobile" / app["android"]["googleServicesFile"]
        raw = path.read_text()
        client = json.loads(raw)
        self.assertEqual(client["project_info"]["project_id"], "co-parenting-517401")
        self.assertEqual(client["project_info"]["project_number"], "185081039449")
        self.assertEqual(len(client["client"]), 1)
        identity = client["client"][0]["client_info"]
        self.assertEqual(identity["android_client_info"]["package_name"], app["android"]["package"])
        self.assertTrue(identity["mobilesdk_app_id"].startswith("1:185081039449:android:"))
        for forbidden in ("private_key", "client_secret", "refresh_token", "service_account"):
            self.assertNotIn(forbidden, raw)
        self.assertIn("expo-notifications", [entry if isinstance(entry, str) else entry[0] for entry in app["plugins"]])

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
        self.assertEqual(config["submit"]["internal"]["android"]["track"], "internal")
        self.assertEqual(config["submit"]["internal"]["android"]["releaseStatus"], "completed")
        self.assertNotIn("production", config["submit"])

if __name__ == "__main__":
    unittest.main()
