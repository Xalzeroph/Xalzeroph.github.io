import fs from 'node:fs';
import vm from 'node:vm';

const fail = (message) => {
  console.error(`[site-integrity] ${message}`);
  process.exitCode = 1;
};

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const context = { window: {} };
vm.createContext(context);
vm.runInContext(read('site-data.js'), context, { filename: 'site-data.js' });
const data = context.window.XALZEROPH_DATA;

if (!data || typeof data !== 'object') {
  fail('site-data.js did not expose window.XALZEROPH_DATA');
  process.exit(1);
}

const arrays = ['researchAxes','researchDomains','projects','experience','publications','writing','talks'];
for (const key of arrays) {
  if (!Array.isArray(data[key])) fail(`${key} must be an array`);
}

const requireBi = (value, path) => {
  if (!value || typeof value !== 'object') return fail(`${path} must be bilingual`);
  if (!String(value.en || '').trim()) fail(`${path}.en is required`);
  if (!String(value.zh || '').trim()) fail(`${path}.zh is required`);
};

const unique = (items, field, label) => {
  const seen = new Set();
  for (const item of items) {
    const value = item?.[field];
    if (!value) {
      fail(`${label} item missing ${field}`);
      continue;
    }
    if (seen.has(value)) fail(`duplicate ${label} ${field}: ${value}`);
    seen.add(value);
  }
  return seen;
};

const axisSlugs = unique(data.researchAxes || [], 'slug', 'research axis');
const domainSlugs = unique(data.researchDomains || [], 'slug', 'research domain');
const projectSlugs = unique(data.projects || [], 'slug', 'project');

for (const [i, axis] of (data.researchAxes || []).entries()) {
  if (!axis.code) fail(`researchAxes[${i}].code is required`);
  requireBi(axis.label, `researchAxes[${i}].label`);
  requireBi(axis.title, `researchAxes[${i}].title`);
  requireBi(axis.summary, `researchAxes[${i}].summary`);
  requireBi(axis.question, `researchAxes[${i}].question`);
}

for (const [i, domain] of (data.researchDomains || []).entries()) {
  requireBi(domain.title, `researchDomains[${i}].title`);
  requireBi(domain.keywords, `researchDomains[${i}].keywords`);
}

for (const [i, project] of (data.projects || []).entries()) {
  if (!project.title) fail(`projects[${i}].title is required`);
  if (!project.url) fail(`projects[${i}].url is required`);
  if (!project.category) fail(`projects[${i}].category is required`);
  if (!project.code) fail(`projects[${i}].code is required`);
  requireBi(project.label, `projects[${i}].label`);
  requireBi(project.state, `projects[${i}].state`);
  requireBi(project.description, `projects[${i}].description`);
  requireBi(project.tags, `projects[${i}].tags`);

  for (const domain of project.domains || []) {
    if (!domainSlugs.has(domain)) fail(`project ${project.slug} references unknown domain: ${domain}`);
  }
}

const index = read('index.html');
const archive = read('archive.html');
const script = read('script.js');
const archiveScript = read('archive.js');

for (const project of (data.projects || []).filter(project => project.featured)) {
  if (!index.includes(`data-project="${project.slug}"`)) {
    fail(`featured project ${project.slug} has no bespoke homepage shell`);
  }
}

if (!index.includes('id="researchAxes"')) fail('index.html missing #researchAxes host');
if (!index.includes('id="researchDomains"')) fail('index.html missing #researchDomains host');
if (!archive.includes('id="archiveDomains"')) fail('archive.html missing #archiveDomains host');
if (!index.includes('X / ZERO / ALEPH')) fail('identity phrase X / ZERO / ALEPH is missing');
if (!index.includes('<span class="brand-word">Xalzeroph</span>')) fail('homepage Xalzeroph wordmark missing');
if (!archive.includes('<span class="brand-word">Xalzeroph</span>')) fail('archive Xalzeroph wordmark missing');

const forbiddenIdentityPhrases = [
  'I build and study intelligent systems',
  'AI systems · Research infrastructure · Open source',
  'Exploring systems for adaptive intelligence'
];
for (const phrase of forbiddenIdentityPhrases) {
  if (index.includes(phrase) || script.includes(phrase)) {
    fail(`stale narrow identity phrase remains: ${phrase}`);
  }
}

if (!script.includes('renderResearchAxes')) fail('homepage research-axis renderer missing');
if (!script.includes('renderResearchDomains')) fail('homepage research-domain renderer missing');
if (!archiveScript.includes('renderDomains')) fail('archive research-domain renderer missing');

if ((data.researchAxes || []).length < 1) fail('at least one research axis is required');
if ((data.researchDomains || []).length < 1) fail('at least one research domain is required');
if ((data.projects || []).filter(p => p.featured).length > 5) {
  fail('homepage should remain curated: no more than 5 featured projects');
}

if (!process.exitCode) {
  console.log(`[site-integrity] ok — ${data.researchAxes.length} axes, ${data.researchDomains.length} domains, ${data.projects.length} projects`);
}
