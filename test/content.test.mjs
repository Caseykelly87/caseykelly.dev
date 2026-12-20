import assert from 'node:assert/strict';
import { cpSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { checkContent, loadContent } from '../src/build.mjs';
import { validateProjects, validateResume, validateSite } from '../src/validate.mjs';
import { FIXTURE_ROOT, tempDir } from './helpers.mjs';

const fixture = () => structuredClone(loadContent(FIXTURE_ROOT));

describe('the content in this repository', () => {
  it('passes every check, the resume PDF included', () => {
    assert.deepEqual(checkContent(loadContent()), []);
  });

  it('keeps the Knot Shore card on its subdomain with a link to its code', () => {
    const knotShore = loadContent().projects.find((p) => p.id === 'knot-shore');
    assert.ok(knotShore, 'projects.json has a knot-shore entry');
    assert.equal(knotShore.liveUrl, 'https://knotshore.caseykelly.dev');
    assert.equal(knotShore.repoUrl, 'https://github.com/Caseykelly87/knot-shore-platform');
  });

  it('points at caseykelly.dev', () => {
    assert.equal(loadContent().site.url, 'https://caseykelly.dev');
  });
});

describe('the site check', () => {
  it('accepts the fixture', () => assert.deepEqual(validateSite(fixture().site), []));

  it('accepts a LinkedIn address of null and rejects anything but an https address', () => {
    const { site } = fixture();
    site.links.linkedin = null;
    assert.deepEqual(validateSite(site), []);
    site.links.linkedin = 'linkedin.com/in/sample';
    assert.match(validateSite(site).join(), /linkedin must be an https address or null/);
  });

  it('rejects unfinished text, phone numbers and en or em dashes', () => {
    const { site } = fixture();
    site.pitch = ['TODO: write this.', 'Call 314 555 0100.', 'Data \u2013 and more \u2014 data.'];
    const problems = validateSite(site).join('\n');
    assert.match(problems, /looks unfinished/);
    assert.match(problems, /phone number/);
    assert.match(problems, /en or em dash/);
  });

  it('rejects a pitch of more than four sentences', () => {
    const { site } = fixture();
    site.pitch = ['One.', 'Two.', 'Three.', 'Four.', 'Five.'];
    assert.match(validateSite(site).join(), /more than four/);
  });

  it('rejects a bad email address and a plain http address', () => {
    const { site } = fixture();
    site.email = 'not an address';
    site.links.github = 'http://github.com/sample';
    const problems = validateSite(site).join('\n');
    assert.match(problems, /email must be an email address/);
    assert.match(problems, /github must be an https address/);
  });
});

describe('the projects check', () => {
  it('accepts the fixture', () => assert.deepEqual(validateProjects(fixture().projects), []));

  it('takes a new project as one more entry', () => {
    const { projects } = fixture();
    projects.push({
      id: 'third',
      name: 'Third Project',
      lines: ['One line.'],
      liveUrl: 'https://third.example.org',
    });
    assert.deepEqual(validateProjects(projects), []);
  });

  it('rejects a repeated id, a missing live address and more than three lines', () => {
    const { projects } = fixture();
    projects[1].id = 'first';
    projects[1].liveUrl = undefined;
    projects[0].lines = ['One.', 'Two.', 'Three.', 'Four.'];
    const problems = validateProjects(projects).join('\n');
    assert.match(problems, /used twice/);
    assert.match(problems, /liveUrl must be an https address/);
    assert.match(problems, /one to three sentences/);
  });
});

describe('the resume check', () => {
  it('accepts the fixture', () => assert.deepEqual(validateResume(fixture().resume), []));

  it('rejects a section with two kinds of content or none', () => {
    const { resume } = fixture();
    resume.sections[0].rows = [{ label: 'A', value: 'B' }];
    delete resume.sections[2].paragraphs;
    const problems = validateResume(resume).join('\n');
    assert.match(problems, /sections\[0\] must hold exactly one/);
    assert.match(problems, /sections\[2\] must hold exactly one/);
  });

  it('rejects an entry without a title and a phone number in a bullet', () => {
    const { resume } = fixture();
    delete resume.sections[0].entries[0].title;
    resume.sections[0].entries[1].bullets = ['Reach me at (314) 555-0100.'];
    const problems = validateResume(resume).join('\n');
    assert.match(problems, /title must be text/);
    assert.match(problems, /phone number/);
  });
});

describe('the resume PDF check', () => {
  it('reports a missing PDF and a file that is not a PDF', () => {
    const root = tempDir();
    try {
      cpSync(join(FIXTURE_ROOT, 'content'), join(root, 'content'), { recursive: true });
      assert.match(checkContent(loadContent(root), root).join(), /resume.pdf is missing/);
      cpSync(join(FIXTURE_ROOT, 'public'), join(root, 'public'), { recursive: true });
      writeFileSync(join(root, 'public', 'resume.pdf'), 'not a pdf');
      assert.match(checkContent(loadContent(root), root).join(), /resume.pdf is not a PDF/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
