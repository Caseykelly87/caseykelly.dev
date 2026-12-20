# 0001. A small build script with no dependencies

Status: accepted.

## Context

The site is one page for recruiters and hiring managers: who I am, what I am looking for, my resume and links to my live projects. It has to stay up when my other projects are down, so it has no sign-in, no database and no calls to an API. Three things change over time and each must be a one-file edit: the list of projects, the resume text and the resume PDF.

## Options

- **Hand-written HTML.** Nothing to build, but a new project or a new resume means editing markup, and nothing checks the edit.
- **A static site generator or a front-end framework.** Templates and data files out of the box, but tens to hundreds of packages to install, audit and upgrade for one page, and a build that can break when one of them changes.
- **A small script on Node's own modules.** The content lives in three JSON files; about four hundred lines of code check them and write one HTML file. Nothing to install.

## Decision

A build script that uses only Node's own modules (`src/build.mjs`, `src/render.mjs`, `src/validate.mjs`), with tests on Node's built-in test runner. The output is static files in `dist/`: one HTML page, one stylesheet, a favicon and the resume PDF. No JavaScript runs in the browser.

## Consequences

- `npm test` and `npm run build` work on a fresh clone with no install step, locally and in CI.
- There are no dependency updates to review and no supply chain to watch for this repository.
- The content checks are code I maintain. They cover what matters here: required fields, https addresses, no unfinished text, no phone numbers, no en or em dashes, one to three lines per project card and a PDF that is really a PDF.
- With no scripts on the page, the content security policy in `vercel.json` can be strict (`default-src 'none'`), and there are no trackers or cookies to disclose.
- If the site ever needs several pages or client-side behavior, a static site generator becomes the better choice, and this record should be replaced.
