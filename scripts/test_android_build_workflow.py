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

    def test_manual_main_workflow_builds_selected_feature_source(self):
        workflow = self.workflow()
        self.assertEqual(set(workflow['on']), {'workflow_dispatch'})
        source = workflow['on']['workflow_dispatch']['inputs']['source_ref']
        self.assertEqual(source['type'], 'string')
        self.assertEqual(source['default'], 'main')
        self.assertEqual(workflow['permissions'], {'contents': 'read'})
        self.assertFalse(workflow['concurrency']['cancel-in-progress'])
        job = workflow['jobs']['build']
        self.assertEqual(job['if'], "github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'")
        self.assertEqual(job['environment'], 'google-play')
        self.assertNotIn('EXPO_TOKEN', job.get('env', {}))
        for step in job['steps']:
            if 'uses' in step:
                self.assertRegex(step['uses'], r'@[0-9a-f]{40}$')
        checkout = job['steps'][0]
        self.assertFalse(checkout['with']['persist-credentials'])
        self.assertEqual(checkout['with']['ref'], '${{ inputs.source_ref }}')
        source_step = next(step for step in job['steps'] if step.get('id') == 'source')
        self.assertIn('git rev-parse HEAD', source_step['run'])
        self.assertIn('GITHUB_OUTPUT', source_step['run'])
        upload = next(step for step in job['steps'] if step.get('uses', '').startswith('actions/upload-artifact@'))
        self.assertIn('steps.source.outputs.commit', upload['with']['name'])
        receipt = next(step for step in job['steps'] if step.get('name') == 'Verify signature and Android package')
        self.assertEqual(receipt['env']['BUILD_SOURCE_COMMIT'], '${{ steps.source.outputs.commit }}')
        self.assertIn('$BUILD_SOURCE_COMMIT', receipt['run'])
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
