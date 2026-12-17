import json
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


class IOSPickerWorkflowTests(unittest.TestCase):
    def workflow(self):
        return json.loads(subprocess.check_output([
            'node', '-e',
            "const fs=require('fs'),yaml=require(process.argv[1]);process.stdout.write(JSON.stringify(yaml.parse(fs.readFileSync(process.argv[2],'utf8'))));",
            str(ROOT / 'apps/mobile/node_modules/yaml'),
            str(ROOT / '.github/workflows/ios-build.yml'),
        ], text=True))

    def test_picker_acceptance_is_opt_in_and_has_no_cloud_credentials(self):
        workflow = self.workflow()
        option = workflow['on']['workflow_dispatch']['inputs']['picker_acceptance']
        self.assertEqual(option['type'], 'boolean')
        self.assertFalse(option['default'])
        self.assertIn('inputs.picker_acceptance', workflow['concurrency']['group'])
        self.assertEqual(workflow['permissions'], {'contents': 'read'})
        self.assertNotIn('secrets.', json.dumps(workflow))
        self.assertNotIn('environment', workflow['jobs']['build'])
        self.assertIn("github.event_name == 'workflow_dispatch'", workflow['jobs']['build']['if'])
        self.assertEqual(workflow['jobs']['build']['runs-on'], 'macos-26-intel')
        steps = workflow['jobs']['build']['steps']
        xcode = next(s for s in steps if s.get('name') == 'Select Xcode for isolated picker acceptance')
        self.assertIn('Xcode_26.6.app', xcode['run'])
        native = next(s for s in steps if 'verify-event-picker-native.py' in s.get('run', ''))
        self.assertIn('inputs.picker_acceptance', native['if'])
        self.assertGreaterEqual(int(native['env']['MAESTRO_DRIVER_STARTUP_TIMEOUT']), 300000)
        self.assertEqual(native['timeout-minutes'], 35)
        boot = next(s for s in steps if s.get('name') == 'Boot hosted picker simulator')
        self.assertIn('content_size extra-extra-extra-large', boot['run'])
        self.assertEqual(boot['timeout-minutes'], 10)
        config = next(s for s in steps if s.get('name') == 'Load the shared development API configuration')
        self.assertIn('http://127.0.0.1:8097', config['run'])
        self.assertIn("EXPO_PUBLIC_AUTH_MODE = 'off'", config['run'])


if __name__ == '__main__':
    unittest.main()
