#!/usr/bin/env python3
"""Release tested Lambda artifacts, migrating before the API is updated."""
import base64
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import urllib.request
import urllib.error


def aws(*args):
    result = subprocess.run(['aws', *args, '--region', 'ap-south-1', '--output', 'json'], capture_output=True, check=False)
    if result.returncode:
        raise SystemExit('AWS operation failed: ' + ' '.join(args[:2]))
    return json.loads(result.stdout or '{}')


def update(name, artifact):
    expected = base64.b64encode(hashlib.sha256(artifact.read_bytes()).digest()).decode()
    aws('lambda', 'update-function-code', '--function-name', name, '--zip-file', 'fileb://' + str(artifact), '--publish')
    aws('lambda', 'wait', 'function-updated-v2', '--function-name', name)
    config = aws('lambda', 'get-function-configuration', '--function-name', name)
    if config.get('CodeSha256') != expected or config.get('LastUpdateStatus') != 'Successful':
        raise SystemExit('Deployed artifact verification failed')


def verify_boundary():
    try:
        with urllib.request.urlopen('https://co-parenting-dev.tesserix.app/api/v1/session',timeout=20) as response:
            status=response.status
    except urllib.error.HTTPError as error:
        status=error.code
        error.close()
    if status != 401:
        raise SystemExit('Hosted authentication smoke check failed')
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None
    try:
        with urllib.request.build_opener(NoRedirect).open('https://co-parenting-dev.tesserix.app/healthz', timeout=20) as response:
            if response.status != 200 or response.headers.get_content_type() != 'application/json' or json.loads(response.read(256)) != {'status': 'ok'}:
                raise SystemExit('Public liveness smoke check failed')
    except (urllib.error.URLError, ValueError) as error:
        if isinstance(error, urllib.error.HTTPError):
            error.close()
        raise SystemExit('Public liveness smoke check failed')


def main(component='all'):
    if component not in ('all', 'signup'):
        raise SystemExit('Unknown development release component')
    identity = aws('sts', 'get-caller-identity')
    if identity.get('Account') != '737498657979':
        raise SystemExit('Refusing deployment outside the AWS development account')
    root = Path(__file__).resolve().parent.parent
    update('co-parenting-development-google-signup', root / '.local/lambda/signup.zip')
    if component == 'signup':
        verify_boundary()
        print('Google signup deployed and verified; database and API unchanged.')
        return
    update('co-parenting-development-migrate', root / '.local/lambda/migrate.zip')
    with tempfile.TemporaryDirectory(prefix='co-parenting-migrate-') as directory:
        output = Path(directory) / 'result.json'
        metadata = aws('lambda', 'invoke', '--function-name', 'co-parenting-development-migrate', '--cli-read-timeout', '150', str(output))
        if metadata.get('FunctionError') or json.loads(output.read_text()) != 'migrations applied':
            raise SystemExit('Migration failed; API artifact was not released. Inspect private migration logs.')
    update('co-parenting-development-delivery', root / '.local/lambda/delivery.zip')
    update('co-parenting-development-workflow-start', root / '.local/lambda/workflow-start.zip')
    update('co-parenting-development-api', root / '.local/lambda/api.zip')
    verify_boundary()
    print('Migration succeeded; deployed artifact hashes and hosted authentication verified.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--component', choices=('all', 'signup'), default='all')
    main(parser.parse_args().component)
