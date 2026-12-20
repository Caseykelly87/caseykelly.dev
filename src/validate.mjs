// Checks the three content files before anything is rendered. Each
// function returns a list of problems; an empty list means the file is
// fine. The build stops on any problem, and the tests call the same
// functions, so a bad edit fails in both places with the same message.

const HTTPS_URL = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s"<>]*)?$/i;
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i;
// Words that mark text as unfinished. A page with any of them in it
// should not build.
const UNFINISHED = /\b(TODO|TBD|FIXME|lorem ipsum)\b/i;
// A run of ten or more digits, allowing spaces, dots, dashes and
// brackets between them, as a phone number is usually written.
const PHONE = /(?:\+?\d[\s().-]*){10,}/;
// The en dash and the em dash. The site uses neither.
const DASHES = /[\u2013\u2014]/;

export function isHttpsUrl(value) {
  return typeof value === 'string' && HTTPS_URL.test(value);
}

export function isEmail(value) {
  return typeof value === 'string' && EMAIL.test(value);
}

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

// Walks every string in a value and reports the ones that look
// unfinished, hold a phone number or use a dash the site avoids.
function checkStrings(value, path, problems) {
  if (typeof value === 'string') {
    if (UNFINISHED.test(value)) problems.push(`${path} looks unfinished: "${value}"`);
    if (PHONE.test(value)) problems.push(`${path} looks like it holds a phone number`);
    if (DASHES.test(value)) problems.push(`${path} uses an en or em dash`);
  } else if (Array.isArray(value)) {
    value.forEach((item, i) => checkStrings(item, `${path}[${i}]`, problems));
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) checkStrings(item, `${path}.${key}`, problems);
  }
}

export function validateSite(site) {
  const problems = [];
  if (!site || typeof site !== 'object') return ['site.json must hold an object'];
  for (const key of ['name', 'role', 'location', 'title', 'description']) {
    if (!isText(site[key])) problems.push(`site.${key} must be text`);
  }
  if (!isHttpsUrl(site.url)) problems.push('site.url must be an https address');
  if (!isEmail(site.email)) problems.push('site.email must be an email address');
  if (!Array.isArray(site.pitch) || site.pitch.length < 1 || !site.pitch.every(isText)) {
    problems.push('site.pitch must be a list of sentences');
  } else if (site.pitch.length > 4) {
    problems.push('site.pitch holds more than four sentences');
  }
  if (isText(site.description) && site.description.length > 160) {
    problems.push('site.description is longer than 160 characters, so search results cut it');
  }
  const links = site.links ?? {};
  if (!isHttpsUrl(links.github)) problems.push('site.links.github must be an https address');
  // LinkedIn stays null until there is an address; the page leaves it out.
  if (links.linkedin !== null && !isHttpsUrl(links.linkedin)) {
    problems.push('site.links.linkedin must be an https address or null');
  }
  checkStrings(site, 'site', problems);
  return problems;
}

export function validateProjects(projects) {
  const problems = [];
  if (!Array.isArray(projects) || projects.length === 0) {
    return ['projects.json must hold a list with at least one project'];
  }
  const ids = new Set();
  projects.forEach((project, i) => {
    const at = `projects[${i}]`;
    if (!project || typeof project !== 'object') {
      problems.push(`${at} must be an object`);
      return;
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(project.id ?? '')) {
      problems.push(`${at}.id must be lower case letters, digits and single hyphens`);
    } else if (ids.has(project.id)) {
      problems.push(`${at}.id "${project.id}" is used twice`);
    } else {
      ids.add(project.id);
    }
    if (!isText(project.name)) problems.push(`${at}.name must be text`);
    if (!Array.isArray(project.lines) || project.lines.length < 1 || project.lines.length > 3
      || !project.lines.every(isText)) {
      problems.push(`${at}.lines must be one to three sentences`);
    }
    if (project.tags !== undefined
      && (!Array.isArray(project.tags) || !project.tags.every(isText))) {
      problems.push(`${at}.tags must be a list of words`);
    }
    if (!isHttpsUrl(project.liveUrl)) problems.push(`${at}.liveUrl must be an https address`);
    if (project.repoUrl !== undefined && !isHttpsUrl(project.repoUrl)) {
      problems.push(`${at}.repoUrl must be an https address`);
    }
  });
  checkStrings(projects, 'projects', problems);
  return problems;
}

// The resume is a list of sections. A section holds entries (jobs,
// schooling, projects), a list of label and value rows (skills), or
// plain paragraphs, so any resume layout fits without a code change.
// An entry has a title and may have an organization, a location,
// dates, a line of details and bullets.
export function validateResume(resume) {
  const problems = [];
  if (!resume || typeof resume !== 'object') return ['resume.json must hold an object'];
  if (resume.summary !== undefined && !isText(resume.summary)) {
    problems.push('resume.summary must be text when present');
  }
  if (!Array.isArray(resume.sections) || resume.sections.length === 0) {
    problems.push('resume.sections must be a list with at least one section');
    return problems;
  }
  resume.sections.forEach((section, i) => {
    const at = `resume.sections[${i}]`;
    if (!isText(section?.heading)) problems.push(`${at}.heading must be text`);
    const kinds = ['entries', 'rows', 'paragraphs'].filter((k) => section?.[k] !== undefined);
    if (kinds.length !== 1) {
      problems.push(`${at} must hold exactly one of entries, rows or paragraphs`);
      return;
    }
    const [kind] = kinds;
    const list = section[kind];
    if (!Array.isArray(list) || list.length === 0) {
      problems.push(`${at}.${kind} must be a non-empty list`);
      return;
    }
    list.forEach((item, j) => {
      const itemAt = `${at}.${kind}[${j}]`;
      if (kind === 'paragraphs') {
        if (!isText(item)) problems.push(`${itemAt} must be text`);
      } else if (kind === 'rows') {
        if (!isText(item?.label) || !isText(item?.value)) {
          problems.push(`${itemAt} must have a label and a value`);
        }
      } else {
        if (!isText(item?.title)) problems.push(`${itemAt}.title must be text`);
        for (const key of ['organization', 'location', 'dates', 'details']) {
          if (item?.[key] !== undefined && !isText(item[key])) {
            problems.push(`${itemAt}.${key} must be text when present`);
          }
        }
        if (item?.bullets !== undefined
          && (!Array.isArray(item.bullets) || !item.bullets.every(isText))) {
          problems.push(`${itemAt}.bullets must be a list of sentences`);
        }
      }
    });
  });
  checkStrings(resume, 'resume', problems);
  return problems;
}
