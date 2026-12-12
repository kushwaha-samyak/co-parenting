const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = require('node:fs');
const { createRequire } = require('node:module');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const routerRequire = createRequire(require.resolve('expo-router/package.json'));

test('router query parser decodes deep links without blocking on malformed percent runs', () => {
  const query = routerRequire('query-string');
  assert.deepEqual({ ...query.parse('name=Fran%C3%A7ois&tag=a&tag=b&empty=') }, {
    name: 'François', tag: ['a', 'b'], empty: '',
  });
  const child = spawnSync(process.execPath, ['-e', `
    const assert = require('node:assert/strict');
    const query = require(${JSON.stringify(routerRequire.resolve('query-string'))});
    let payload = '';
    for (let i = 0; i < 32000; i++) {
      payload += '%' + Math.floor(i / 256).toString(16).padStart(2, '0')
        + '%' + (i % 256).toString(16).padStart(2, '0') + 'x';
    }
    const parsed = query.parse('value=' + payload + '%zz');
    assert.equal(typeof parsed.value, 'string');
    assert.ok(parsed.value.endsWith('%zz'));
  `], { timeout: 3000, encoding: 'utf8' });
  assert.equal(child.error, undefined, 'Malformed deep links must finish within the bounded child process');
  assert.equal(child.status, 0, child.stderr);
});

test('fingerprint matcher escapes literal names without creating negation or comments', () => {
  const fingerprintRequire = createRequire(require.resolve('@expo/fingerprint/package.json'));
  const { escape, minimatch } = fingerprintRequire('minimatch');
  for (const literal of ['!secret.txt', '#notes.md', 'file[1].js', 'x{a,b}']) {
    const pattern = escape(literal, { magicalBraces: true });
    assert.equal(minimatch(literal, pattern), true, literal);
    assert.equal(minimatch('unrelated.txt', pattern), false, literal);
  }
});

test('Jest glob excludes absolute ignored paths under a root containing braces', () => {
  const fixture = mkdtempSync(path.join(tmpdir(), 'mobile-glob-'));
  try {
    const root = path.join(fixture, 'project{7,8}');
    mkdirSync(root);
    writeFileSync(path.join(root, 'keep.ts'), 'export const keep = true;');
    writeFileSync(path.join(root, 'skip.ts'), 'private fixture');
    const jestRequire = createRequire(require.resolve('jest-runtime/package.json'));
    assert.deepEqual(jestRequire('glob').sync('*', {
      cwd: root, root, ignore: ['/skip.ts'], platform: 'posix',
    }), ['keep.ts']);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test('Istanbul instrumentation retains synchronous and asynchronous file exclusion', async () => {
  const fixture = mkdtempSync(path.join(tmpdir(), 'mobile-coverage-'));
  try {
    writeFileSync(path.join(fixture, 'keep.js'), 'module.exports = true;');
    writeFileSync(path.join(fixture, 'skip.test.js'), 'module.exports = false;');
    const instrumentRequire = createRequire(require.resolve('babel-plugin-istanbul/package.json'));
    const TestExclude = instrumentRequire('test-exclude');
    const exclude = new TestExclude({ cwd: fixture, extension: ['.js'], exclude: ['**/*.test.js'] });
    assert.deepEqual(exclude.globSync(), ['keep.js']);
    assert.deepEqual(await exclude.glob(), ['keep.js']);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test('Jest still reports sibling modules through its glob consumer', () => {
  const fixture = mkdtempSync(path.join(tmpdir(), 'mobile-jest-'));
  try {
    writeFileSync(path.join(fixture, 'example.ts'), 'export const value = true;');
    const helpers = require(path.join(path.dirname(require.resolve('jest-runtime/package.json')), 'build/helpers.js'));
    assert.match(helpers.findSiblingsWithFileExtension(['js', 'ts'], path.join(fixture, 'test.js'), './example'), /example\.ts/);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test('Android autolinking uses the privacy-patched image source instead of a precompiled artifact', () => {
  const command = path.join(path.dirname(require.resolve('expo-modules-autolinking/package.json')), 'bin/expo-modules-autolinking.js');
  const child = spawnSync(process.execPath, [command, 'resolve', '--platform', 'android', '--json'], {
    cwd: path.join(__dirname, '..'), timeout: 10000, encoding: 'utf8',
  });
  assert.equal(child.error, undefined);
  assert.equal(child.status, 0, child.stderr);
  const resolved = JSON.parse(child.stdout);
  assert.ok(resolved.modules.some((module) => module.packageName === 'expo-image'));
  assert.ok(resolved.configuration.buildFromSource.includes('expo-image'), 'Native privacy fixes must not be bypassed by the SDK precompiled image module');
});
