import json
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]

class AndroidWorkflowTests(unittest.TestCase):
    def workflow(self):
        out = subprocess.check_output(['node','-e',"const fs=require('fs');const yaml=require(process.argv[1]);process.stdout.write(JSON.stringify(yaml.parse(fs.readFileSync(process.argv[2],'utf8'))));",str(ROOT/'apps/mobile/node_modules/yaml'),str(ROOT/'.github/workflows/android-play.yml')],text=True)
        return json.loads(out)

    def test_only_explicit_main_dispatch_can_use_publish_credentials(self):
        w=self.workflow()
        self.assertEqual(set(w['on']), {'workflow_dispatch'})
        self.assertEqual(w['permissions'], {'contents':'read'})
        self.assertFalse(w['concurrency']['cancel-in-progress'])
        job=w['jobs']['upload']
        self.assertEqual(job['environment'], 'google-play')
        self.assertEqual(job['if'], "github.ref == 'refs/heads/main'")
        checkout=next(s for s in job['steps'] if s.get('uses','').startswith('actions/checkout@'))
        self.assertFalse(checkout['with']['persist-credentials'])
        self.assertEqual(checkout['with']['ref'], '${{ github.sha }}')
        self.assertNotIn('production', json.dumps(w).lower())

    def test_checks_precede_upload_and_tokens_are_not_job_wide(self):
        job=self.workflow()['jobs']['upload']
        self.assertNotIn('EXPO_TOKEN',job.get('env',{}))
        steps=job['steps']
        checked=next(i for i,s in enumerate(steps) if 'npm test' in s.get('run',''))
        published=next(i for i,s in enumerate(steps) if 'scripts/mobile_release.py' in s.get('run','') and '--expected-sha' in s['run'])
        self.assertLess(checked,published)
        self.assertIn('secrets.EXPO_TOKEN',steps[published]['env']['EXPO_TOKEN'])
        self.assertIn('git rev-parse HEAD',steps[published]['run'])

if __name__=='__main__':unittest.main()
