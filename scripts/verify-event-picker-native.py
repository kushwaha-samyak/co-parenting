#!/usr/bin/env python3
"""Exercise event pickers against an already-running isolated synthetic API."""
import argparse
import json
from pathlib import Path
import os
import subprocess
import urllib.parse
import urllib.request
import uuid


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--platform', choices=['ios', 'android'], required=True)
    parser.add_argument('--device', required=True)
    parser.add_argument('--api-url', default='http://127.0.0.1:8097')
    parser.add_argument('--evidence', type=Path, required=True)
    args = parser.parse_args()
    target = urllib.parse.urlsplit(args.api_url)
    if target.scheme != 'http' or target.hostname not in ('127.0.0.1', 'localhost') or target.path not in ('', '/'):
        raise SystemExit('Native fixtures require a loopback synthetic API.')
    root = Path(__file__).resolve().parents[1]
    args.evidence.mkdir(parents=True, exist_ok=True)
    title = 'Picker acceptance ' + uuid.uuid4().hex[:12]
    app = 'au.commonground.local' if args.platform == 'ios' else 'app.tesserix.coparenting'
    env = {**os.environ, 'MAESTRO_CLI_NO_ANALYTICS': '1', 'MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED': 'true'}
    try:
        subprocess.run([
            'maestro', 'test', '--udid', args.device,
            '--debug-output', str(args.evidence / 'maestro'),
            '--test-output-dir', str(args.evidence / 'run'),
            '--format', 'junit', '--output', str(args.evidence / 'junit.xml'),
            '-e', f'APP_ID={app}', '-e', f'EVENT_TITLE={title}',
            '-e', f'EVIDENCE_PATH={args.evidence}',
            str(root / 'apps/mobile/e2e/calendar/event-pickers.yaml'),
        ], check=True, env=env, timeout=1800)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
        if args.platform == 'ios':
            try:
                subprocess.run(['xcrun', 'simctl', 'io', args.device, 'screenshot',
                                str(args.evidence / 'picker-failure.png')],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
            except (OSError, subprocess.TimeoutExpired):
                pass
        raise
    request = urllib.request.Request(args.api_url.rstrip('/') + '/api/v1/events?month=2026-12', headers={'X-Local-Parent': 'alex'})
    with urllib.request.urlopen(request, timeout=15) as response:
        events = json.load(response)
    saved = [item for item in events if item['details']['title'] == title]
    if len(saved) != 1:
        raise AssertionError('Expected exactly one event from the picker journey.')
    expected = {'date': '2026-12-24', 'endDate': '2026-12-24', 'time': '15:30', 'durationMinutes': 45, 'timezone': 'Australia/Melbourne'}
    if any(saved[0]['details'].get(key) != value for key, value in expected.items()):
        raise AssertionError('Saved picker values did not match the reviewed values.')
    report = {'platform': args.platform, 'savedEventCount': len(saved), 'details': expected, 'uiReopened': True}
    (args.evidence / 'result.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report))


if __name__ == '__main__':
    main()
