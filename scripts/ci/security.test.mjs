import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../../', import.meta.url));

// Never emit a matching line, credential, or captured output on failure.
// A tracked snapshot check is intentionally independent of the runner's fetch depth.
const patterns = [
  '-----BEGIN ([A-Z0-9]+ )*PRIVATE KEY-----',
  '(gh[pousr]_[[:alnum:]]{36,255}|github_pat_[[:alnum:]_]{80,255})',
  '(AKIA|ASIA)[A-Z0-9]{16}',
  '(xox[baprs]-[[:alnum:]-]{24,255}|sk-((proj-|svcacct-)[[:alnum:]_-]{40,255}|[[:alnum:]]{48}))',
  '(sk_live_[[:alnum:]]{24,255}|AIza[[:alnum:]_-]{35})',
  '(npm_[[:alnum:]]{36}|glpat-[[:alnum:]_-]{20,255})',
];

test('credential signatures match constructed tokens', () => {
  const example = 'gh' + 'p_' + 'a'.repeat(36);
  assert.match(example, new RegExp(patterns[1].replaceAll('[:alnum:]', 'a-zA-Z0-9')));
});

test('tracked files contain no recognized credentials or private key bodies', () => {
  const matches = new Set();
  for (const pattern of patterns) {
    let paths;
    try {
      paths = execFileSync('git', ['grep', '--cached', '-I', '-l', '-z', '-E', '-e', pattern, '--'], {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, LC_ALL: 'C' },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error) {
      if (error.status === 1) continue;
      assert.fail('Secret check could not inspect the Git index');
    }
    for (const path of paths.split('\0').filter(Boolean)) {
      if (pattern === patterns[0]) {
        // PEM labels alone occur in validation code. Require key material too.
        const body = execFileSync('git', ['show', ':' + path], { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
        if (!/-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----\s*(?:\\n)?[A-Za-z0-9+/]{48}/.test(body)) continue;
      }
      // TREK 5.2.2 and 5.3.0 ship the same public Firebase client identifiers.
      // Pin the reviewed Git object, never the directory or future revisions.
      if (path === 'client/android/app/src/main/res/values/firebase.xml' && pattern.includes('AIza')) {
        const blob = execFileSync('git', ['rev-parse', ':' + path], { cwd, encoding: 'utf8' }).trim();
        if (blob === '9615c5484ca8f1ff2e1c8790c87f18cbb8a74944') continue;
      }
      matches.add(path);
    }
  }
  assert.deepEqual([...matches], [], 'Potential credentials in ' + JSON.stringify([...matches]));
});

test('every third-party npm path is covered by the reviewed inventory', () => {
  const rows = ['lockfile\tpath\tversion\tlicense\tclassification'];
  for (const file of ['package-lock.json', 'plugin-sdk/package-lock.json']) {
    const { packages } = JSON.parse(readFileSync(cwd + file, 'utf8'));
    for (const path of Object.keys(packages).sort()) {
      const p = packages[path];
      if (!path.includes('node_modules/') || p.link) continue;
      const reviewedLicenses = {
        'busboy@1.6.0': 'MIT (tarball)',
        'exif-parser@0.1.12': 'MIT (tarball)',
        'iso-3166-2@1.0.0': 'MIT (tarball)',
        'streamsearch@1.1.0': 'MIT (tarball)',
        'thirty-two@1.0.2': 'MIT (tarball)',
        'react-leaflet-cluster@4.1.3': 'MIT (tarball)',
        'mapbox-gl@3.32.0': 'Proprietary (Mapbox terms)',
      };
      const license = reviewedLicenses[path.split('node_modules/').pop() + '@' + p.version] ?? p.license;
      assert.ok(license && !license.startsWith('SEE LICENSE'), 'Missing license review for ' + path);
      rows.push([file, path, p.version, license, p.dev ? 'dev' : 'runtime-or-optional'].join('\t'));
    }
  }
  const reviewed = readFileSync(cwd + 'docs/roamry/npm-licenses.tsv', 'utf8').trimEnd().split('\n');
  assert.equal(reviewed.length, rows.length, 'Review added or removed dependencies in docs/roamry/audit.md');
  for (const [i, row] of rows.entries()) assert.equal(reviewed[i], row, 'Review inventory line ' + (i + 1));
});
