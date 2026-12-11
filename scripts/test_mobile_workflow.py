import json
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]

class AndroidWorkflowTests(unittest.TestCase):
    def workflow(self):
        out = subprocess.check_output(['node','-e',"const fs=require('fs');const yaml=require(process.argv[1]);process.stdout.write(JSON.stringify(yaml.parse(fs.readFileSync(process.argv[2],'utf8'))));",str(ROOT/'apps/mobile/node_modules/yaml'),str(ROOT/'.github/workflows/android-play.yml')],text=True)
        return json.loads(out)

    def test_only_verified_main_and_explicit_main_dispatch_can_use_publish_credentials(self):
        w=self.workflow()
        self.assertEqual(w['on']['workflow_run']['workflows'],['Verify'])
        self.assertEqual(w['on']['workflow_run']['branches'],['main'])
        self.assertEqual(w['permissions'],{'contents':'read'})
        self.assertFalse(w['concurrency']['cancel-in-progress'])
        job=w['jobs']['upload']
        self.assertEqual(job['environment'],'google-play')
        self.assertIn("github.event.workflow_run.conclusion == 'success'",job['if'])
        self.assertIn('github.event.workflow_run.head_repository.full_name == github.repository',job['if'])
        self.assertIn("github.ref == 'refs/heads/main'",job['if'])
        checkout=next(s for s in job['steps'] if s.get('uses','').startswith('actions/checkout@'))
        self.assertFalse(checkout['with']['persist-credentials'])
        self.assertIn('github.event.workflow_run.head_sha',checkout['with']['ref'])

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
