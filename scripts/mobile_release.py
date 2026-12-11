#!/usr/bin/env python3
"""Build and upload the exact verified Android commit; release only to internal testers."""
import argparse
import json
import os
import pathlib
import re
import subprocess
import sys
import uuid

APP_ID = 'app.tesserix.coparenting'
PROJECT_ID = '0f493aa9-2728-42a7-b17f-00a34e224765'


def build_and_upload(expected_sha, run):
    if not re.fullmatch(r'[0-9a-f]{40}', expected_sha):
        raise RuntimeError('A full verified Git commit is required.')
    print('Building the verified Co-Parenting Android commit in EAS...', flush=True)
    built = run(['eas', 'build', '--platform', 'android', '--profile', 'play-testing', '--non-interactive', '--wait', '--json'])
    if built.returncode:
        raise RuntimeError('Android build failed; no Play upload attempted. Inspect the EAS build logs.')
    try:
        payload = json.loads(built.stdout)
        if isinstance(payload, list):
            if len(payload) != 1:
                raise ValueError('Expected one Android build')
            payload = payload[0]
        valid = (payload['status'] == 'FINISHED' and payload['platform'] == 'ANDROID'
                 and payload['distribution'] == 'STORE' and payload['appIdentifier'] == APP_ID
                 and payload['app']['id'] == PROJECT_ID and payload['gitCommitHash'] == expected_sha)
        build_id = str(uuid.UUID(payload['id']))
    except (ValueError, KeyError, TypeError, AttributeError):
        raise RuntimeError('EAS returned an invalid or ambiguous build receipt.') from None
    if not valid:
        raise RuntimeError('Build identity, project, commit or completion did not match; upload refused.')
    print('Signed build verified; uploading its exact ID to Play internal testing...', flush=True)
    submitted = run(['eas', 'submit', '--platform', 'android', '--id', build_id, '--profile', 'internal', '--non-interactive', '--wait'])
    if submitted.returncode:
        raise RuntimeError('Play upload failed. The successful EAS build remains available; inspect submission logs.')
    return {'buildId': build_id, 'commit': expected_sha, 'appId': APP_ID,
            'version': payload.get('appVersion'), 'versionCode': payload.get('appBuildVersion'),
            'track': 'internal', 'releaseStatus': 'completed'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--expected-sha', required=True)
    parser.add_argument('--receipt', type=pathlib.Path, required=True)
    args = parser.parse_args()
    if not os.environ.get('EXPO_TOKEN'):
        raise RuntimeError('Configure EXPO_TOKEN in the google-play GitHub environment before running this workflow.')
    mobile = pathlib.Path(__file__).resolve().parents[1] / 'apps/mobile'
    def run(command):
        return subprocess.run(command, cwd=mobile, text=True, capture_output=True, check=False)
    receipt = build_and_upload(args.expected_sha, run)
    args.receipt.write_text(json.dumps(receipt, indent=2) + '\n')
    print(f'Uploaded Co-Parenting {receipt["version"]} ({receipt["versionCode"]}) to Play internal testing. This does not publish a public release.')


if __name__ == '__main__':
    try:
        main()
    except RuntimeError as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(1)
