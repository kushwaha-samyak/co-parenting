import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch, MagicMock

spec = importlib.util.spec_from_file_location('deploy', Path(__file__).with_name('deploy-development.py'))
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)


class DeploymentTests(unittest.TestCase):
    def test_direct_json_liveness_passes_after_anonymous_api_is_denied(self):
        response = MagicMock()
        response.status = 200
        response.headers.get_content_type.return_value = 'application/json'
        response.read.return_value = b'{"status":"ok"}'
        opener = MagicMock()
        opener.open.return_value.__enter__.return_value = response
        denied = deploy.urllib.error.HTTPError('https://api.example.test/api/v1/session', 401, 'Unauthorized', None, io.BytesIO())
        with patch.object(deploy.urllib.request, 'urlopen', side_effect=denied), patch.object(deploy.urllib.request, 'build_opener', return_value=opener):
            deploy.verify_boundary()
            response.read.assert_called_once_with(256)

    def test_login_html_cannot_satisfy_public_liveness(self):
        response = MagicMock()
        response.status = 200
        response.headers.get_content_type.return_value = 'text/html'
        response.read.return_value = b'<html>Sign in</html>'
        opener = MagicMock()
        opener.open.return_value.__enter__.return_value = response
        denied = deploy.urllib.error.HTTPError('https://api.example.test/api/v1/session', 401, 'Unauthorized', None, io.BytesIO())
        with patch.object(deploy.urllib.request, 'urlopen', side_effect=denied), patch.object(deploy.urllib.request, 'build_opener', return_value=opener):
            with self.assertRaisesRegex(SystemExit, 'liveness'):
                deploy.verify_boundary()

    def test_signup_only_release_never_runs_migrations_or_updates_the_api(self):
        with patch.object(deploy, 'aws', return_value={'Account': '737498657979'}) as aws, patch.object(deploy, 'update') as update, patch.object(deploy, 'verify_boundary') as boundary:
            deploy.main('signup')
            self.assertEqual([call.args[0] for call in update.call_args_list], ['co-parenting-development-google-signup'])
            aws.assert_called_once_with('sts', 'get-caller-identity')
            boundary.assert_called_once_with()

    def test_migration_failure_never_releases_api(self):
        def aws(*args):
            if args[0] == 'sts':
                return {'Account': '737498657979'}
            Path(args[-1]).write_text(json.dumps({'errorMessage': 'private error'}))
            return {'FunctionError': 'Unhandled'}
        with patch.object(deploy, 'aws', side_effect=aws), patch.object(deploy, 'update') as update:
            with self.assertRaisesRegex(SystemExit, 'API artifact was not released'):
                deploy.main()
            self.assertEqual([call.args[0] for call in update.call_args_list], ['co-parenting-development-google-signup', 'co-parenting-development-migrate'])

    def test_workers_release_only_after_migration_then_api(self):
        def aws(*args):
            if args[0] == 'sts': return {'Account': '737498657979'}
            Path(args[-1]).write_text(json.dumps('migrations applied'))
            return {}
        with patch.object(deploy,'aws',side_effect=aws), patch.object(deploy,'update') as update, patch.object(deploy,'verify_boundary'):
            deploy.main()
            self.assertEqual([call.args[0] for call in update.call_args_list], ['co-parenting-development-google-signup','co-parenting-development-migrate','co-parenting-development-delivery','co-parenting-development-workflow-start','co-parenting-development-api'])

    def test_wrong_account_never_updates_a_function(self):
        with patch.object(deploy, 'aws', return_value={'Account': '999999999999'}), patch.object(deploy, 'update') as update:
            with self.assertRaisesRegex(SystemExit, 'outside the AWS development account'):
                deploy.main()
            update.assert_not_called()

    def test_mismatched_deployed_artifact_hash_stops_release(self):
        with tempfile.TemporaryDirectory() as directory:
            artifact = Path(directory) / 'api.zip'
            artifact.write_bytes(b'synthetic artifact')
            with patch.object(deploy, 'aws', return_value={'CodeSha256': 'wrong', 'LastUpdateStatus': 'Successful'}):
                with self.assertRaisesRegex(SystemExit, 'artifact verification failed'):
                    deploy.update('co-parenting-development-api', artifact)


if __name__ == '__main__':
    unittest.main()
