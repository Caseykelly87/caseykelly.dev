import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { build, loadContent } from '../src/build.mjs';
import { FOOTER_TEXT } from '../src/render.mjs';
import { assertLinksResolve, assertPageRules, FIXTURE_ROOT, tempDir } from './helpers.mjs';

const EXACT_FOOTER =
  'I built this project with AI coding assistance. I set the direction, made the design decisions and am responsible for the result.';

describe('the fixture site', () => {
  const outDir = build({ root: FIXTURE_ROOT, outDir: tempDir() });
  const html = readFileSync(join(outDir, 'index.html'), 'utf8');
  after(() => rmSync(outDir, { recursive: true, force: true }));

  it('follows the page rules', () => assertPageRules(html));

  it('links only to things that exist', () => assertLinksResolve(html, outDir));

  it('copies the stylesheet, the favicon and the PDF', () => {
    for (const file of ['styles.css', 'favicon.svg', 'resume.pdf', 'robots.txt']) {
      assert.ok(readFileSync(join(outDir, file)).length > 0, file);
    }
  });

  it('renders one card per entry in projects.json', () => {
    const { projects } = loadContent(FIXTURE_ROOT);
    assert.equal((html.match(/<article class="card"/g) ?? []).length, projects.length);
    for (const project of projects) {
      assert.ok(html.includes(`href="${project.liveUrl}"`), `${project.id} links to its live app`);
    }
    // A project without a repository gets no code link.
    assert.equal((html.match(/on GitHub<\/a>/g) ?? []).length, 1);
  });

  it('renders every kind of resume section', () => {
    assert.match(html, /<h4>Sample Title<\/h4>/);
    assert.match(html, /<span>Sample Company, Sample City<\/span><span class="dates">2020 to 2024<\/span>/);
    assert.match(html, /<h4>Entry with a title only<\/h4>\n\s*<\/div>/);
    assert.match(html, /<p class="entry-details">Python, SQL<\/p>/);
    assert.match(html, /<dt>Languages<\/dt><dd>Python, SQL<\/dd>/);
    assert.match(html, /<p>A sample paragraph.<\/p>/);
    assert.match(html, /<p class="resume-summary">A sample summary.<\/p>/);
  });

  it('escapes content', () => {
    assert.ok(html.includes('with &lt;angle&gt; &amp; ampersand.'));
    assert.ok(!html.includes('<angle>'));
  });

  it('offers the PDF as a download named after the person', () => {
    assert.match(html, /<a href="\/resume.pdf" download="Sample-Person-resume.pdf">/);
  });

  it('shows LinkedIn when it has an address', () => {
    assert.match(html, /href="https:\/\/www.linkedin.com\/in\/sample"/);
  });

  it('ends with the footer, word for word', () => {
    assert.equal(FOOTER_TEXT, EXACT_FOOTER);
    assert.match(html, new RegExp(`<footer class="site-footer">\\s*<p>${EXACT_FOOTER.replaceAll('.', '\\.')}</p>\\s*</footer>`));
  });
});

describe('the real site', () => {
  it('builds and follows the same rules', () => {
    const outDir = build({ outDir: tempDir() });
    try {
      const html = readFileSync(join(outDir, 'index.html'), 'utf8');
      assertPageRules(html);
      assertLinksResolve(html, outDir);
      assert.ok(html.includes(EXACT_FOOTER));
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
