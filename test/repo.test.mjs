// Checks on the repository as a whole: its text, its stylesheet and
// its hosting settings.

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { describe, it } from 'node:test';
import { ROOT } from '../src/build.mjs';
import { FIXTURE_ROOT } from './helpers.mjs';

const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist']);
const TEXT_TYPES = new Set(['.md', '.mjs', '.js', '.json', '.css', '.html', '.svg', '.txt', '.yml', '.yaml', '']);

function textFiles(dir = ROOT) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return SKIP_DIRS.has(name) ? [] : textFiles(path);
    return TEXT_TYPES.has(extname(name)) ? [path] : [];
  });
}

describe('the repository text', () => {
  it('uses no en or em dash anywhere', () => {
    const offenders = textFiles().filter((file) => /[\u2013\u2014]/.test(readFileSync(file, 'utf8')));
    assert.deepEqual(offenders.map((file) => relative(ROOT, file)), []);
  });

  // The stylesheet and workflow checks match text across line ends, so a
  // checkout with CRLF endings (git's default on Windows) fails them.
  it('is checked out with LF line endings on every system', () => {
    const attributes = readFileSync(join(ROOT, '.gitattributes'), 'utf8');
    assert.match(attributes, /^\* text=auto eol=lf$/m);
    const offenders = textFiles().filter((file) => readFileSync(file, 'utf8').includes('\r\n'));
    assert.deepEqual(offenders.map((file) => relative(ROOT, file)), []);
  });
});

// WCAG 2.1 relative luminance and contrast ratio.
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function tokens(block) {
  return Object.fromEntries(
    [...block.matchAll(/--([a-z]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]),
  );
}

describe('the stylesheet', () => {
  const css = readFileSync(join(ROOT, 'src', 'styles.css'), 'utf8');
  const light = tokens(css.slice(0, css.indexOf('@media (prefers-color-scheme: dark)')));
  const darkStart = css.indexOf('@media (prefers-color-scheme: dark)');
  const dark = { ...light, ...tokens(css.slice(darkStart, css.indexOf('}\n}', darkStart))) };

  for (const [scheme, colors] of [['light', light], ['dark', dark]]) {
    it(`meets AA contrast for text in the ${scheme} scheme`, () => {
      for (const name of ['ink', 'slate', 'river']) {
        const ratio = contrast(colors[name], colors.paper);
        assert.ok(ratio >= 4.5, `--${name} on --paper is ${ratio.toFixed(2)}, under 4.5`);
      }
    });

    it(`keeps the focus ring visible in the ${scheme} scheme`, () => {
      const ratio = contrast(colors.focus, colors.paper);
      assert.ok(ratio >= 3, `--focus on --paper is ${ratio.toFixed(2)}, under 3`);
    });
  }

  it('animates only when the reader has not asked for reduced motion', () => {
    assert.doesNotMatch(css, /animation|transition/);
    assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{\s*html \{\s*scroll-behavior: smooth;/);
  });

  it('shows keyboard focus', () => assert.match(css, /:focus-visible \{\s*outline: 3px solid var\(--focus\)/));

  it('prints the resume without the screen-only parts', () => {
    const print = css.slice(css.indexOf('@media print'));
    for (const selector of ['.skip-link', '.about', '.projects', '.download', '.site-footer']) {
      assert.ok(print.includes(selector), `print hides ${selector}`);
    }
    assert.match(print, /display: none;/);
  });
});

describe('the hosting settings in vercel.json', () => {
  const vercel = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'));
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

  it('build with the package build script into dist', () => {
    assert.equal(vercel.framework, null);
    assert.equal(vercel.buildCommand, 'npm run build');
    assert.equal(pkg.scripts.build, 'node src/build.mjs');
    assert.equal(vercel.outputDirectory, 'dist');
  });

  it('send a strict content security policy with the page', () => {
    const page = vercel.headers.find((h) => h.source === '/');
    const csp = page.headers.find((h) => h.key === 'Content-Security-Policy').value;
    assert.match(csp, /default-src 'none'/);
    assert.doesNotMatch(csp, /unsafe|https?:/);
  });

  it('need no installed packages', () => {
    assert.equal(pkg.dependencies, undefined);
    assert.equal(pkg.devDependencies, undefined);
  });
});

describe('the pull request workflow', () => {
  const workflow = readFileSync(join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');

  it('runs on pull requests into main and ends in a gate job', () => {
    assert.match(workflow, /on:\n  pull_request:\n    branches: \[main\]/);
    assert.match(workflow, /\n  gate:\n    if: always\(\)\n    needs: \[test\]/);
  });

  // Node 20 does not expand the glob in the test script, so the
  // version is named where a version manager and the install read it.
  it('runs on the Node version that .nvmrc and package.json name', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    const nvmrc = readFileSync(join(ROOT, '.nvmrc'), 'utf8').trim();
    assert.match(nvmrc, /^\d+$/);
    assert.equal(pkg.engines.node, `>=${nvmrc}`);
    assert.match(workflow, new RegExp(`node-version: "${nvmrc}"\n`));
  });

  it('pins every action to a commit', () => {
    const uses = [...workflow.matchAll(/uses: (\S+)/g)].map((m) => m[1]);
    assert.ok(uses.length > 0);
    for (const action of uses) assert.match(action, /@[0-9a-f]{40}$/, action);
  });
});

describe('the test helpers', () => {
  // A file URL's pathname is not a file path on Windows: it starts with
  // a slash before the drive letter and keeps percent escapes.
  it('name the fixture site by a path that exists on this system', () => {
    assert.ok(existsSync(join(FIXTURE_ROOT, 'content', 'site.json')), FIXTURE_ROOT);
  });
});
