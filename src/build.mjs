// Builds the site into dist/: reads content/, checks it, renders
// index.html and copies the stylesheet and everything in public/.
// The tests pass another root, holding its own content/ and public/,
// to build a fixture site with the same code.
// Uses only Node's own modules, so there is nothing to install.
//
//   node src/build.mjs            build into dist/
//   node src/build.mjs --check    check the content and stop

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPage, RESUME_PDF_PATH } from './render.mjs';
import { validateProjects, validateResume, validateSite } from './validate.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`Could not read ${path}: ${error.message}`);
  }
}

export function loadContent(root = ROOT) {
  return {
    site: readJson(join(root, 'content', 'site.json')),
    projects: readJson(join(root, 'content', 'projects.json')),
    resume: readJson(join(root, 'content', 'resume.json')),
  };
}

export function checkContent(content, root = ROOT) {
  const problems = [
    ...validateSite(content.site),
    ...validateProjects(content.projects),
    ...validateResume(content.resume),
  ];
  const pdf = join(root, 'public', RESUME_PDF_PATH.slice(1));
  if (!existsSync(pdf)) {
    problems.push(`public${RESUME_PDF_PATH} is missing`);
  } else if (readFileSync(pdf).subarray(0, 5).toString('latin1') !== '%PDF-') {
    problems.push(`public${RESUME_PDF_PATH} is not a PDF file`);
  }
  return problems;
}

export function build({ root = ROOT, outDir = join(root, 'dist') } = {}) {
  const content = loadContent(root);
  const problems = checkContent(content, root);
  if (problems.length > 0) {
    throw new Error(`The content has ${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
  }
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  cpSync(join(root, 'public'), outDir, { recursive: true });
  cpSync(join(ROOT, 'src', 'styles.css'), join(outDir, 'styles.css'));
  writeFileSync(join(outDir, 'index.html'), renderPage(content));
  return outDir;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.includes('--check')) {
      const problems = checkContent(loadContent());
      if (problems.length > 0) throw new Error(`- ${problems.join('\n- ')}`);
      console.log('Content is fine.');
    } else {
      const out = build();
      console.log(`Built ${out}`);
      if (loadContent().site.links.linkedin === null) {
        console.log('Note: site.links.linkedin is null, so the page has no LinkedIn link.');
      }
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
