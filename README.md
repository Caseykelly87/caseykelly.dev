# caseykelly.dev

My landing page at [caseykelly.dev](https://caseykelly.dev): who I am, what I am looking for, my resume and links to my live projects. Each project lives on its own subdomain; [Knot Shore](https://knotshore.caseykelly.dev) is the first.

The page is static: one HTML file, one stylesheet, a favicon and a PDF. It has no sign-in, no database, no API calls, no JavaScript, no trackers and no cookies, so it stays up when the projects behind it are down. It reads well on a phone, works from the keyboard, respects reduced motion and prints as a plain resume.

## How it is built

Three JSON files hold the content, and a small Node script turns them into the page. The script uses only Node's own modules, so there is nothing to install. [Decision 0001](docs/decisions/0001-a-small-build-script-with-no-dependencies.md) explains why.

```
content/site.json       name, role line, location, pitch, email and links
content/projects.json   one entry per project card
content/resume.json     the resume shown on the page
public/resume.pdf       the resume download
public/                 copied as is: favicon, robots.txt, the PDF
src/build.mjs           reads and checks the content, writes dist/
src/render.mjs          the page template
src/validate.mjs        the content checks
src/styles.css          screen and print styles
test/                   tests, with a fixture site in test/fixtures/
```

The build stops with a list of problems when the content is not right: a missing field, an address that is not https, unfinished text such as "TODO", something that looks like a phone number, an en or em dash, or a resume PDF that is missing or is not a PDF.

## Changing the content

Each change is one file. Run `npm test` afterwards.

- **Add a project:** add one entry to `content/projects.json`:

  ```json
  {
    "id": "next-project",
    "name": "Next Project",
    "lines": ["One to three plain sentences about it."],
    "tags": ["Python", "SQL"],
    "liveUrl": "https://next-project.caseykelly.dev",
    "repoUrl": "https://github.com/Caseykelly87/next-project"
  }
  ```

  `tags` and `repoUrl` are optional. Cards appear in the order of the file.

- **Replace the resume text:** replace `content/resume.json`. It holds an optional `summary` and a list of `sections`. Each section has a `heading` and one of:
  - `entries`: jobs, schooling or projects, each with a `title` and optional `organization`, `location`, `dates`, `details` (one line, such as the tools used) and `bullets`;
  - `rows`: label and value pairs, for skills;
  - `paragraphs`: plain text.

- **Replace the resume PDF:** put the new file at `public/resume.pdf`. Visitors download it as `Casey-Kelly-resume.pdf`. Check that it holds no phone number or street address before you commit it. Printing the page itself also gives a plain resume, from the print stylesheet.

- **Add LinkedIn:** set `links.linkedin` in `content/site.json` to the profile's https address. While it is `null`, the page shows no LinkedIn link.

## Running it

You need Node 22 or later; `.nvmrc` names it for `nvm use` or `fnm use`. Older versions do not find the test files.

On Windows, a checkout made before `.gitattributes` pinned LF line endings keeps its CRLF files, and the tests fail on them. Clone again, or with nothing uncommitted run `git rm --cached -r . && git reset --hard` once to check the files out again.

```bash
npm test          # content checks, page checks, contrast, workflow
npm run check     # check the content only
npm run build     # write the site to dist/
python3 -m http.server -d dist 8000   # then open http://localhost:8000
```

## Tests and checks

`npm test` runs Node's built-in test runner. It builds a fixture site and the real site and checks that:

- every link points at a file in the build, an id on the page, or an https or mailto address;
- the page has one `h1`, headings that go down one level at a time, unique ids, a skip link, a description, share-preview tags and a canonical address;
- the page has no scripts, no inline styles and nothing loaded from another site;
- the footer reads word for word as it should;
- text and link colors meet the WCAG AA contrast ratio of 4.5 in the light and dark schemes, and the focus ring is visible;
- the print stylesheet hides everything but the resume;
- the workflow ends in a gate job and pins its actions to commits;
- no file in the repository uses an en or em dash.

Every pull request into `main` runs the tests and the build in `.github/workflows/ci.yml`. Its last job, `gate`, passes only when every other job passed, and is the check to require on `main`.

## Hosting

The site is hosted on Vercel. `vercel.json` holds the build settings, so the project needs none in the dashboard:

- framework preset: Other (`"framework": null`);
- build command: `npm run build`;
- output directory: `dist`;
- install command: the default, which installs nothing because there are no packages.

`vercel.json` also sends a strict content security policy with the page and turns on clean URLs.
