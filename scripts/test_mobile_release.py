import json
import subprocess
import unittest

from scripts.mobile_release import build_and_upload

SHA = 'a' * 40
BUILD = {'id': 'd76761ba-f62f-4e5e-961e-badfd7a2f2c7', 'status': 'FINISHED', 'platform': 'ANDROID', 'distribution': 'STORE', 'appIdentifier': 'app.tesserix.coparenting', 'gitCommitHash': SHA, 'app': {'id': '0f493aa9-2728-42a7-b17f-00a34e224765'}, 'appVersion': '1.0.0', 'appBuildVersion': '3'}

class MobileReleaseTests(unittest.TestCase):
    def runner(self, build, build_code=0):
        self.calls = []
        def run(command):
            self.calls.append(command)
            return subprocess.CompletedProcess(command, build_code if len(self.calls) == 1 else 0, json.dumps([build]) if len(self.calls) == 1 else '{}', '')
        return run

    def test_uploads_exact_verified_build_to_internal_testing(self):
        receipt = build_and_upload(SHA, self.runner(BUILD))
        self.assertEqual(receipt['buildId'], BUILD['id'])
        self.assertEqual(receipt['releaseStatus'], 'completed')
        self.assertEqual(receipt['track'], 'internal')
        self.assertEqual(self.calls[1][self.calls[1].index('--profile')+1], 'internal')
        self.assertIn(BUILD['id'], self.calls[1])
        self.assertNotIn('--latest', self.calls[1])

    def test_rejects_other_app_project_commit_or_unfinished_bundle(self):
        for field, value in [('appIdentifier','other.app'), ('gitCommitHash','b'*40), ('status','ERRORED'), ('platform','IOS'), ('distribution','INTERNAL'), ('app',{'id':'different-project'}), ('id','not-a-build-id')]:
            with self.subTest(field=field):
                build = dict(BUILD); build[field] = value
                with self.assertRaises(RuntimeError):
                    build_and_upload(SHA, self.runner(build))
                self.assertEqual(len(self.calls), 1)

    def test_build_failure_never_attempts_upload(self):
        with self.assertRaises(RuntimeError):
            build_and_upload(SHA, self.runner(BUILD, 1))
        self.assertEqual(len(self.calls), 1)

    def test_submission_failure_is_not_reported_as_an_upload(self):
        self.calls = []
        def run(command):
            self.calls.append(command)
            return subprocess.CompletedProcess(command, 0 if len(self.calls) == 1 else 1, json.dumps([BUILD]) if len(self.calls) == 1 else '', '')
        with self.assertRaisesRegex(RuntimeError, 'Play upload failed'):
            build_and_upload(SHA, run)
        self.assertEqual(len(self.calls), 2)

    def test_invalid_commit_is_rejected_before_build(self):
        with self.assertRaises(RuntimeError):
            build_and_upload('main; echo unsafe', self.runner(BUILD))
        self.assertEqual(self.calls, [])

if __name__ == '__main__':
    unittest.main()
