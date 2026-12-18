"""Guard automatic main delivery and migration-safe workflow ordering."""
import json
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


class DevelopmentWorkflowTests(unittest.TestCase):
    def workflow(self, name='development.yml'):
        result = subprocess.run([
            'node', '-e',
            "const fs=require('fs'); const yaml=require(process.argv[1]); process.stdout.write(JSON.stringify(yaml.parse(fs.readFileSync(process.argv[2],'utf8'))));",
            str(ROOT / 'apps/mobile/node_modules/yaml'),
            str(ROOT / '.github/workflows' / name),
        ], capture_output=True, text=True, check=True)
        return json.loads(result.stdout)

    def test_only_integration_step_receives_test_password(self):
        for name, job_name in [('ci.yml', 'verify'), ('development.yml', 'deploy')]:
            with self.subTest(workflow=name):
                job = self.workflow(name)['jobs'][job_name]
                step = next(step for step in job['steps']
                            if step.get('run') == './scripts/test-integration.sh')
                self.assertTrue(step['env']['POSTGRES_PASSWORD'] ==
                                "${{ github.event_name != 'pull_request' && github.actor != 'dependabot[bot]' && secrets.TEST_POSTGRES_PASSWORD || '' }}")
                self.assertEqual(json.dumps(job).count('POSTGRES_PASSWORD'), 2)
                self.assertNotIn('TEST_DATABASE_URL', job.get('env', {}))

    def test_every_main_push_automatically_builds_then_deploys_to_dev(self):
        workflow = self.workflow()
        trigger = workflow['on']['push']
        self.assertEqual(trigger['branches'], ['main'])
        self.assertNotIn('paths', trigger, 'Path filtering silently omits successful main builds from development delivery')
        self.assertIn('workflow_dispatch', workflow['on'])
        job = workflow['jobs']['deploy']
        self.assertEqual(job['environment'], 'development')
        self.assertEqual(job['if'], "github.ref == 'refs/heads/main'")
        self.assertFalse(workflow['concurrency']['cancel-in-progress'])
        runs = [step.get('run') for step in job['steps']]
        self.assertLess(runs.index('./scripts/check.sh'), runs.index('./scripts/build-lambda.sh'))
        self.assertLess(runs.index('./scripts/test-integration.sh'), runs.index('./scripts/build-lambda.sh'))
        self.assertLess(runs.index('./scripts/build-lambda.sh'), runs.index('python3 scripts/deploy-development.py'))

    def test_automatic_delivery_uses_only_the_scoped_development_identity(self):
        job = self.workflow()['jobs']['deploy']
        self.assertEqual(job['permissions'], {'contents': 'read', 'id-token': 'write'})
        credentials = next(step for step in job['steps'] if step.get('uses', '').startswith('aws-actions/configure-aws-credentials@'))
        self.assertEqual(credentials['with']['role-to-assume'], 'arn:aws:iam::737498657979:role/co-parenting-development-deploy')
        self.assertEqual(credentials['with']['allowed-account-ids'], '737498657979')
        self.assertEqual(credentials['with']['aws-region'], 'ap-south-1')
        self.assertNotIn('aws-access-key-id', credentials['with'])
        self.assertNotIn('aws-secret-access-key', credentials['with'])


if __name__ == '__main__':
    unittest.main()
