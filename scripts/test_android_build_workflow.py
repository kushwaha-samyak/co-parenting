import json
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


class AndroidBuildWorkflowTests(unittest.TestCase):
    def workflow(self):
        return json.loads(subprocess.check_output([
            'node', '-e',
            "const fs=require('fs');const yaml=require(process.argv[1]);process.stdout.write(JSON.stringify(yaml.parse(fs.readFileSync(process.argv[2],'utf8'))));",
            str(ROOT / 'apps/mobile/node_modules/yaml'),
            str(ROOT / '.github/workflows/android-build.yml'),
        ], text=True))

    def test_only_main_builds_receive_signing_access(self):
        workflow = self.workflow()
        self.assertEqual(set(workflow['on']), {'push', 'workflow_dispatch'})
        self.assertEqual(workflow['on']['push']['branches'], ['main'])
        self.assertIn('apps/mobile/**', workflow['on']['push']['paths'])
        self.assertIn('!apps/mobile/e2e/**', workflow['on']['push']['paths'])
        self.assertEqual(workflow['permissions'], {'contents': 'read'})
        self.assertFalse(workflow['concurrency']['cancel-in-progress'])
        job = workflow['jobs']['build']
        self.assertEqual(job['if'], "github.ref == 'refs/heads/main'")
        self.assertEqual(job['environment'], 'google-play')
        self.assertNotIn('EXPO_TOKEN', job.get('env', {}))
        for step in job['steps']:
            if 'uses' in step:
                self.assertRegex(step['uses'], r'@[0-9a-f]{40}$')
        checkout = job['steps'][0]
        self.assertFalse(checkout['with']['persist-credentials'])
        self.assertEqual(checkout['with']['ref'], '${{ github.sha }}')
        android = next(s for s in job['steps'] if s.get('uses', '').startswith('android-actions/setup-android@'))
        packages = android['with']['packages'].split()
        self.assertNotIn('tools', packages)
        self.assertIn('build-tools;36.0.0', packages)
        self.assertIn('platforms;android-36', packages)

    def test_checked_runner_build_is_verified_before_artifact_upload(self):
        steps = self.workflow()['jobs']['build']['steps']
        checked = next(i for i, s in enumerate(steps) if 'npm test' in s.get('run', ''))
        built = next(i for i, s in enumerate(steps) if 'eas build' in s.get('run', ''))
        verified = next(i for i, s in enumerate(steps) if 'apksigner' in s.get('run', ''))
        uploaded = next(i for i, s in enumerate(steps) if s.get('uses', '').startswith('actions/upload-artifact@'))
        self.assertLess(checked, built)
        self.assertLess(built, verified)
        self.assertLess(verified, uploaded)
        command = steps[built]['run']
        self.assertIn('--local', command)
        self.assertIn('--profile team-testing', command)
        self.assertNotIn('--no-wait', command)
        self.assertNotIn('--auto-submit', command)
        self.assertIn('secrets.EXPO_TOKEN', steps[built]['env']['EXPO_TOKEN'])
        self.assertEqual(steps[uploaded]['with']['if-no-files-found'], 'error')
        self.assertNotIn('if', steps[uploaded])
        self.assertIn('sha256sum', steps[verified]['run'])
        self.assertNotIn('eas submit', json.dumps(steps))


if __name__ == '__main__':
    unittest.main()
