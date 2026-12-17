import json
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


class IOSBuildWorkflowTests(unittest.TestCase):
    def workflow(self):
        return json.loads(subprocess.check_output([
            'node', '-e',
            "const fs=require('fs');const yaml=require(process.argv[1]);process.stdout.write(JSON.stringify(yaml.parse(fs.readFileSync(process.argv[2],'utf8'))));",
            str(ROOT / 'apps/mobile/node_modules/yaml'),
            str(ROOT / '.github/workflows/ios-build.yml'),
        ], text=True))

    def test_main_push_and_explicit_dispatch_have_no_signing_or_publication_authority(self):
        workflow = self.workflow()
        self.assertEqual(workflow['permissions'], {'contents': 'read'})
        self.assertEqual(workflow['on']['push']['branches'], ['main'])
        self.assertIn('apps/mobile/**', workflow['on']['push']['paths'])
        self.assertIn('!apps/mobile/e2e/**', workflow['on']['push']['paths'])
        job = workflow['jobs']['build']
        self.assertEqual(job['if'], "github.ref == 'refs/heads/main' || github.event_name == 'workflow_dispatch'")
        self.assertEqual(job['runs-on'], 'macos-26-intel')
        architecture = next(s for s in job['steps'] if s.get('name') == 'Select simulator architecture')
        self.assertIn('architecture=arm64', architecture['run'])
        self.assertIn('if [ "$PICKER_ACCEPTANCE"', architecture['run'])
        self.assertNotIn('secrets.', json.dumps(workflow))
        for step in job['steps']:
            if 'uses' in step:
                self.assertRegex(step['uses'], r'@[0-9a-f]{40}$')
        self.assertFalse(job['steps'][0]['with']['persist-credentials'])

    def test_release_simulator_binary_is_checked_before_download(self):
        steps = self.workflow()['jobs']['build']['steps']
        checked = next(i for i, s in enumerate(steps) if 'npm test' in s.get('run', ''))
        built = next(i for i, s in enumerate(steps) if 'xcodebuild -workspace' in s.get('run', ''))
        verified = next(i for i, s in enumerate(steps) if 'CFBundleSupportedPlatforms' in s.get('run', ''))
        uploaded = next(i for i, s in enumerate(steps) if s.get('uses', '').startswith('actions/upload-artifact@'))
        self.assertLess(checked, built)
        self.assertLess(built, verified)
        self.assertLess(verified, uploaded)
        self.assertIn('Release', steps[built]['run'])
        self.assertIn('CODE_SIGN_IDENTITY=-', steps[built]['run'])
        self.assertNotIn('CODE_SIGNING_ALLOWED=NO', steps[built]['run'])
        self.assertIn('generic/platform=iOS Simulator', steps[built]['run'])
        self.assertIn('ARCHS="$SIMULATOR_ARCH"', steps[built]['run'])
        self.assertIn('-verify_arch "$SIMULATOR_ARCH"', steps[verified]['run'])
        self.assertIn('iPhoneSimulator', steps[verified]['run'])
        self.assertIn('shasum -a 256', steps[verified]['run'])
        self.assertIn('play-testing', json.dumps(steps))
        self.assertEqual(steps[uploaded]['with']['if-no-files-found'], 'error')

    def test_reuse_is_explicit_read_only_and_preserves_binary_provenance(self):
        workflow = self.workflow()
        reuse = workflow["on"]["workflow_dispatch"]["inputs"]["reuse_verified_picker_build"]
        self.assertEqual(reuse, {"description": "Reuse the verified picker binary only if runtime inputs match", "type": "boolean", "default": False})
        job = workflow["jobs"]["build"]
        self.assertEqual(job["permissions"], {"contents": "read", "actions": "read"})
        steps = job["steps"]
        loaded = next(step for step in steps if step.get("name") == "Load the verified picker simulator artifact")
        self.assertEqual(loaded["if"], "inputs.reuse_verified_picker_build")
        self.assertIn('test "$PICKER_ACCEPTANCE" = true', loaded["run"])
        self.assertLess(loaded["run"].index("verify-picker-artifact-source.py"), loaded["run"].index("gh run download"))
        self.assertIn("49931211156", loaded["run"])
        self.assertIn("shasum -a 256 --check", loaded["run"])
        self.assertIn("APP_SOURCE_COMMIT=9661d8e", loaded["run"])
        for name in ("Generate the iOS project", "Install native dependencies", "Build a standalone release for the runner simulator"):
            step = next(step for step in steps if step.get("name") == name)
            self.assertEqual(step["if"], "${{ !inputs.reuse_verified_picker_build }}")
        accepted = next(step for step in steps if step.get("name") == "Verify event pickers on iOS with persisted readback")
        self.assertNotIn("continue-on-error", accepted)
        upload = next(step for step in steps if step.get("id") == "picker_evidence")
        retry = next(step for step in steps if step.get("name") == "Retry picker evidence upload after transport failure")
        self.assertTrue(upload["continue-on-error"])
        self.assertIn("steps.picker_evidence.outcome == 'failure'", retry["if"])
        self.assertNotIn("continue-on-error", retry)


if __name__ == '__main__':
    unittest.main()
