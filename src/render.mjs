// Turns the content files into the one HTML page. Every value from
// content goes through escapeHtml or escapeAttr, so a character such as
// "<" or "&" in a resume line cannot break the page.

export const FOOTER_TEXT =
  'I built this project with AI coding assistance. I set the direction, made the design decisions and am responsible for the result.';

export const RESUME_PDF_PATH = '/resume.pdf';

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export function escapeAttr(value) {
  return escapeHtml(value).replaceAll('"', '&quot;');
}

// "https://github.com/name" shows as "github.com/name", which reads the
// same on screen and on paper.
export function displayUrl(url) {
  return url.replace(/^https:\/\//, '').replace(/\/$/, '');
}

function slug(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function renderContact(site) {
  const items = [
    `<li><a href="mailto:${escapeAttr(site.email)}">${escapeHtml(site.email)}</a></li>`,
    `<li><a href="${escapeAttr(site.links.github)}">${escapeHtml(displayUrl(site.links.github))}</a></li>`,
  ];
  if (site.links.linkedin) {
    items.push(
      `<li><a href="${escapeAttr(site.links.linkedin)}">${escapeHtml(displayUrl(site.links.linkedin))}</a></li>`,
    );
  }
  return `<ul class="contact" aria-label="Contact">\n        ${items.join('\n        ')}\n      </ul>`;
}

function renderProject(project) {
  const headingId = `project-${project.id}`;
  const lines = project.lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('\n            ');
  const tags = project.tags?.length
    ? `\n            <ul class="tags" aria-label="Built with">${project.tags
      .map((tag) => `<li>${escapeHtml(tag)}</li>`)
      .join('')}</ul>`
    : '';
  const links = [
    `<a href="${escapeAttr(project.liveUrl)}">Open ${escapeHtml(project.name)}</a>`,
  ];
  if (project.repoUrl) {
    links.push(
      `<a href="${escapeAttr(project.repoUrl)}">Code<span class="visually-hidden"> for ${escapeHtml(project.name)}</span> on GitHub</a>`,
    );
  }
  return `<li>
          <article class="card" aria-labelledby="${headingId}">
            <h3 id="${headingId}">${escapeHtml(project.name)}</h3>
            ${lines}${tags}
            <p class="card-links">${links.join('\n              ')}</p>
          </article>
        </li>`;
}

function renderEntry(entry) {
  const meta = [entry.organization, entry.location].filter(Boolean).map(escapeHtml).join(', ');
  const metaLine = meta || entry.dates
    ? `\n            <p class="entry-meta">${meta ? `<span>${meta}</span>` : ''}${entry.dates ? `<span class="dates">${escapeHtml(entry.dates)}</span>` : ''}</p>`
    : '';
  const details = entry.details
    ? `\n            <p class="entry-details">${escapeHtml(entry.details)}</p>`
    : '';
  const bullets = entry.bullets?.length
    ? `\n            <ul>${entry.bullets.map((b) => `\n              <li>${escapeHtml(b)}</li>`).join('')}\n            </ul>`
    : '';
  return `<div class="entry">
            <h4>${escapeHtml(entry.title)}</h4>${metaLine}${details}${bullets}
          </div>`;
}

function renderResumeSection(section) {
  const id = `resume-${slug(section.heading)}`;
  let body;
  if (section.entries) {
    body = section.entries.map(renderEntry).join('\n          ');
  } else if (section.rows) {
    body = `<dl class="rows">${section.rows
      .map((row) => `\n            <div><dt>${escapeHtml(row.label)}</dt><dd>${escapeHtml(row.value)}</dd></div>`)
      .join('')}\n          </dl>`;
  } else {
    body = section.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n          ');
  }
  return `<section class="resume-section" aria-labelledby="${id}">
          <h3 id="${id}">${escapeHtml(section.heading)}</h3>
          ${body}
        </section>`;
}

export function renderPage({ site, projects, resume }) {
  const pageUrl = site.url.endsWith('/') ? site.url : `${site.url}/`;
  const summary = resume.summary
    ? `\n        <p class="resume-summary">${escapeHtml(resume.summary)}</p>`
    : '';
  const pdfName = `${site.name.replace(/\s+/g, '-')}-resume.pdf`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(site.title)}</title>
    <meta name="description" content="${escapeAttr(site.description)}">
    <link rel="canonical" href="${escapeAttr(pageUrl)}">
    <meta name="color-scheme" content="light dark">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${escapeAttr(site.name)}">
    <meta property="og:title" content="${escapeAttr(site.title)}">
    <meta property="og:description" content="${escapeAttr(site.description)}">
    <meta property="og:url" content="${escapeAttr(pageUrl)}">
    <meta name="twitter:card" content="summary">
    <meta name="twitter:title" content="${escapeAttr(site.title)}">
    <meta name="twitter:description" content="${escapeAttr(site.description)}">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="/styles.css">
  </head>
  <body>
    <a class="skip-link" href="#main">Skip to main content</a>
    <header class="masthead">
      <h1>${escapeHtml(site.name)}</h1>
      <p class="role">${escapeHtml(site.role)}</p>
      <p class="location">${escapeHtml(site.location)}</p>
      ${renderContact(site)}
    </header>
    <main id="main">
      <section class="about" aria-labelledby="about-heading">
        <h2 id="about-heading">About</h2>
        <p>${site.pitch.map(escapeHtml).join(' ')}</p>
      </section>
      <section class="projects" aria-labelledby="projects-heading">
        <h2 id="projects-heading">Projects</h2>
        <ul class="cards">
        ${projects.map(renderProject).join('\n        ')}
        </ul>
      </section>
      <section class="resume" aria-labelledby="resume-heading">
        <h2 id="resume-heading">Resume</h2>
        <p class="download"><a href="${RESUME_PDF_PATH}" download="${escapeAttr(pdfName)}">Download the resume (PDF)</a></p>${summary}
        ${resume.sections.map(renderResumeSection).join('\n        ')}
      </section>
    </main>
    <footer class="site-footer">
      <p>${escapeHtml(FOOTER_TEXT)}</p>
    </footer>
  </body>
</html>
`;
}
