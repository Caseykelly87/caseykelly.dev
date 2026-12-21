// Shared checks for a built page. The build tests run them on the
// fixture site and on the real site, so both are held to the same rules.

import assert from 'node:assert/strict';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FIXTURE_ROOT = fileURLToPath(new URL('./fixtures/sample/', import.meta.url));

export function tempDir() {
  return mkdtempSync(join(tmpdir(), 'caseykelly-dev-'));
}

export function attributeValues(html, name) {
  const pattern = new RegExp(`\\s${name}="([^"]*)"`, 'g');
  return [...html.matchAll(pattern)].map((m) => m[1].replaceAll('&amp;', '&'));
}

// Every link and asset on the page either exists in the build output,
// points at an id on the page, or is an https or mailto address.
export function assertLinksResolve(html, outDir) {
  const ids = new Set(attributeValues(html, 'id'));
  const targets = [...attributeValues(html, 'href'), ...attributeValues(html, 'src')];
  assert.ok(targets.length > 0, 'the page has links');
  for (const target of targets) {
    if (target.startsWith('#')) {
      assert.ok(ids.has(target.slice(1)), `${target} points at an id on the page`);
    } else if (target.startsWith('/')) {
      assert.ok(existsSync(join(outDir, target.slice(1))), `${target} exists in the build`);
    } else if (target.startsWith('mailto:')) {
      assert.match(target, /^mailto:[^\s@]+@[^\s@]+\.[a-z]{2,}$/i);
    } else {
      assert.match(target, /^https:\/\//, `${target} is an https address`);
    }
  }
}

// The rules every built page follows, whatever its content.
export function assertPageRules(html) {
  assert.match(html, /^<!doctype html>\n<html lang="en">/);
  assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, 'one h1');
  assert.match(html, /<a class="skip-link" href="#main">/);
  assert.match(html, /<main id="main">/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(html, /<meta name="description" content="[^"]+">/);
  for (const property of ['og:title', 'og:description', 'og:url', 'og:type']) {
    assert.match(html, new RegExp(`<meta property="${property}" content="[^"]+">`));
  }
  assert.match(html, /<link rel="canonical" href="https:\/\/[^"]+\/">/);
  assert.match(html, /<link rel="icon" href="\/favicon.svg" type="image\/svg\+xml">/);
  // No scripts, no inline styles and nothing loaded from another site:
  // no trackers, no cookies, and the content security policy in
  // vercel.json can stay strict.
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /\sstyle="/i);
  assert.doesNotMatch(html, /<(iframe|form|img)\b/i);
  assert.doesNotMatch(html, /<link rel="(?!canonical")[^"]*"[^>]*href="https?:/i);
  // Headings go down one level at a time.
  const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
  levels.forEach((level, i) => {
    if (i > 0) assert.ok(level <= levels[i - 1] + 1, `h${level} follows h${levels[i - 1]}`);
  });
  // Ids are unique.
  const ids = attributeValues(html, 'id');
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
}
