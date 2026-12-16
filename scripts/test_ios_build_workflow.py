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


if __name__ == '__main__':
    unittest.main()
