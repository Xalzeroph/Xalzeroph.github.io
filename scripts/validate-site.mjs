import fs from 'node:fs';
import vm from 'node:vm';

const fail = (message) => {
  console.error(`[site-integrity] ${message}`);
  process.exitCode = 1;
};

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const readBinary = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url));

const context = { window: {} };
vm.createContext(context);
vm.runInContext(read('assets/data/profile-live.js'), context, { filename: 'assets/data/profile-live.js' });
vm.runInContext(read('assets/data/editorial.js'), context, { filename: 'assets/data/editorial.js' });
const live = context.window.XALZEROPH_LIVE;
const data = context.window.XALZEROPH_DATA;

if (!live || typeof live !== 'object') {
  fail('assets/data/profile-live.js did not expose window.XALZEROPH_LIVE');
} else {
  if (live.version !== 2) fail('assets/data/profile-live.js version must be 2');
  // The projected site contract is live.version. The upstream schema version is provenance.
  if (!Number.isInteger(live.sourceSchemaVersion) || live.sourceSchemaVersion < 2) fail('assets/data/profile-live.js sourceSchemaVersion must identify the canonical source');
  if (!/^[a-f0-9]{64}$/.test(String(live.snapshotHash || ''))) {
    fail('assets/data/profile-live.js snapshotHash must be SHA-256');
  }
  if (!live.identity?.login) fail('assets/data/profile-live.js identity.login is required');
  if (!Array.isArray(live.repositories?.source)) {
    fail('assets/data/profile-live.js repositories.source must be an array');
  }
  for (const [i, repo] of (live.repositories?.source || []).entries()) {
    if (!repo?.name) fail(`assets/data/profile-live.js repositories.source[${i}].name is required`);
    if (!String(repo?.url || '').startsWith('https://github.com/')) {
      fail(`assets/data/profile-live.js repositories.source[${i}].url must be a GitHub URL`);
    }
  }
  const contributionDays = live.contributions?.current?.days;
  if (!Array.isArray(contributionDays) || contributionDays.length < 300) {
    fail('assets/data/profile-live.js contributions.current.days must contain the rolling daily contribution cells');
  } else {
    for (const [i,item] of contributionDays.entries()) {
      if (!Array.isArray(item) || item.length !== 2) {
        fail('assets/data/profile-live.js contributions.current.days[' + i + '] must be [date,count]');
        continue;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(item[0] || ''))) {
        fail('assets/data/profile-live.js contributions.current.days[' + i + '] date is invalid');
      }
      if (!Number.isFinite(Number(item[1])) || Number(item[1]) < 0) {
        fail('assets/data/profile-live.js contributions.current.days[' + i + '] count is invalid');
      }
    }
  }
  if (!Array.isArray(live.publications)) fail('assets/data/profile-live.js publications must be an array');
  if (!live.now || typeof live.now !== 'object') {
    fail('assets/data/profile-live.js now object is required');
  } else {
    for (const lane of ['building','shipping','contributing']) {
      const item = live.now[lane];
      if (item == null) continue;
      if (!item || typeof item !== 'object') {
        fail('assets/data/profile-live.js now.' + lane + ' must be an object or null');
        continue;
      }
      if (!String(item.repository || '').trim()) {
        fail('assets/data/profile-live.js now.' + lane + '.repository is required');
      }
      if (!/^https:\/\/github\.com\//.test(String(item.url || ''))) {
        fail('assets/data/profile-live.js now.' + lane + '.url must be a GitHub URL');
      }
    }
  }
}

if (!data || typeof data !== 'object') {
  fail('assets/data/editorial.js did not expose window.XALZEROPH_DATA');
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

const profileLinks = data.profile?.links || [];
const profileLinkSlugs = unique(profileLinks, 'slug', 'profile link');
for (const [i, link] of profileLinks.entries()) {
  requireBi(link.label, `profile.links[${i}].label`);
  if (!String(link.url || '').startsWith('https://')) {
    fail(`profile.links[${i}].url must be an https URL`);
  }
}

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
  requireBi(domain.short, `researchDomains[${i}].short`);
  requireBi(domain.keywords, `researchDomains[${i}].keywords`);

  if (!Array.isArray(domain.axes) || domain.axes.length < 1) {
    fail(`researchDomains[${i}].axes must contain at least one research-axis slug`);
  } else {
    for (const axis of domain.axes) {
      if (!axisSlugs.has(axis)) fail(`research domain ${domain.slug} references unknown axis: ${axis}`);
    }
  }
}

// every research axis must own at least one domain
for (const axis of axisSlugs) {
  const used = (data.researchDomains || []).some(domain => (domain.axes || []).includes(axis));
  if (!used) fail(`research axis has no domains: ${axis}`);
}

const archiveCollections = ['experience','publications','writing','talks'];
for (const name of archiveCollections) {
  const items = Array.isArray(data[name]) ? data[name] : [];
  const slugs = new Set();
  for (const [i, item] of items.entries()) {
    if (!item.slug) fail(`${name}[${i}].slug is required`);
    else if (slugs.has(item.slug)) fail(`duplicate ${name} slug: ${item.slug}`);
    else slugs.add(item.slug);

    requireBi(item.title, `${name}[${i}].title`);
    if (item.description && typeof item.description === 'object' && !Array.isArray(item.description)) {
      requireBi(item.description, `${name}[${i}].description`);
    }
    if (item.url && !String(item.url).startsWith('https://')) {
      fail(`${name}[${i}].url must be an https URL`);
    }
    if (item.tags && typeof item.tags === 'object' && !Array.isArray(item.tags)) {
      requireBi(item.tags, `${name}[${i}].tags`);
    }
  }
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
const arcade = read('arcade.html');
const arcadeCss = read('assets/styles/arcade.css');
const arcadeScript = read('assets/scripts/arcade.js');
const script = read('assets/scripts/home.js');
const archiveScript = read('assets/scripts/archive.js');
const localeScript = read('assets/scripts/locale.js');
const profileLiveScript = read('assets/data/profile-live.js');
const profileSyncWorkflow = read('.github/workflows/sync-profile-live.yml');
const profileSyncScript = read('scripts/sync-profile-live.mjs');

if (!index.includes('id="publicWorks"') || !script.includes('renderPublicWorks')) fail('homepage lacks the canonical public portfolio host');

if (!index.includes('id="heroNow"')) fail('index.html missing canonical #heroNow host');
if (!index.includes('id="researchAxes"')) fail('index.html missing #researchAxes host');
if (!index.includes('id="researchDomains"')) fail('index.html missing #researchDomains host');
if (!archive.includes('id="archiveDomains"')) fail('archive.html missing #archiveDomains host');
if (!archive.includes('id="archiveRepositories"')) fail('archive.html missing #archiveRepositories host');
if (!archive.includes('id="repositoryCount"')) fail('archive.html missing #repositoryCount');
if (!archive.includes('href="#repositories"')) fail('archive navigation missing Repositories link');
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

if (!script.includes('renderLiveNow')) fail('homepage canonical NOW renderer missing');
if (!script.includes('const liveNow = liveData.now || {}')) {
  fail('homepage must consume canonical liveData.now authority');
}
if (!script.includes('renderResearchAxes')) fail('homepage research-axis renderer missing');
if (!script.includes('renderResearchDomains')) fail('homepage research-domain renderer missing');
if (!archiveScript.includes('renderDomains')) fail('archive research-domain renderer missing');
if (!archiveScript.includes('renderLiveRepositories')) fail('archive live-repository renderer missing');
if (!archiveScript.includes('liveRepositoryList')) fail('archive canonical repository list missing');
if (!archiveScript.includes("data-live-section=\"repositories\"")) {
  fail('archive live-repository visibility contract missing');
}

if ((data.researchAxes || []).length < 1) fail('at least one research axis is required');
if ((data.researchDomains || []).length < 1) fail('at least one research domain is required');




const archiveCss = read('assets/styles/archive.css');
const styles = read('assets/styles/site.css');
const page404 = read('404.html');
const manifestText = read('site.webmanifest');
const sitemap = read('sitemap.xml');

const pngDimensions = (path) => {
  const buffer = readBinary(path);
  const signature = '89504e470d0a1a0a';
  if (buffer.subarray(0, 8).toString('hex') !== signature) {
    fail(`${path} is not a valid PNG`);
    return null;
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20)
  };
};

const expectPngSize = (path, width, height) => {
  const size = pngDimensions(path);
  if (!size) return;
  if (size.width !== width || size.height !== height) {
    fail(`${path} must be ${width}x${height}, got ${size.width}x${size.height}`);
  }
};

expectPngSize('og.png', 1200, 630);
expectPngSize('apple-touch-icon.png', 180, 180);

const favicon = read('favicon.svg');
if (/X\s*[\/-]\s*Z/i.test(favicon) || />\s*XZ\s*</i.test(favicon)) {
  fail('favicon.svg contains a legacy XZ/X-Z brand mark');
}


const parseOnly = (source, label) => {
  try {
    new Function(source);
  } catch (error) {
    fail(`${label} syntax error: ${error.message}`);
  }
};

parseOnly(script, 'assets/scripts/home.js');
parseOnly(archiveScript, 'assets/scripts/archive.js');
parseOnly(arcadeScript, 'assets/scripts/arcade.js');
parseOnly(read('assets/scripts/spatial-atelier.js'), 'assets/scripts/spatial-atelier.js');
parseOnly(localeScript, 'assets/scripts/locale.js');
parseOnly(profileLiveScript, 'assets/data/profile-live.js');

try {
  JSON.parse(manifestText);
} catch (error) {
  fail(`site.webmanifest is invalid JSON: ${error.message}`);
}

const checkBalancedBraces = (source, label) => {
  let depth = 0;
  for (const ch of source) {
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    if (depth < 0) {
      fail(`${label} has an early closing brace`);
      return;
    }
  }
  if (depth !== 0) fail(`${label} has unbalanced braces: ${depth}`);
};

checkBalancedBraces(styles, 'assets/styles/site.css');
checkBalancedBraces(archiveCss, 'assets/styles/archive.css');
checkBalancedBraces(arcadeCss, 'assets/styles/arcade.css');

const forbiddenLegacyCss = [
  '.research-card',
  '.research-grid',
  '.research-question',
  '.card-watermark',
  '.card-top',
  '.card-index',
  '.card-tag',
  '.principle',
  '.principles',
  '.principle-top',
  '.principle-number',
  '.principle-key',
  '.hero-alias',
  '.manifesto'
];
for (const selector of forbiddenLegacyCss) {
  if (styles.includes(selector)) fail(`legacy CSS selector returned: ${selector}`);
}

const checkHtmlStructure = (source, label) => {
  const ids = [...source.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) fail(`${label} contains duplicate id: ${id}`);
    seen.add(id);
  }

  const anchors = [...source.matchAll(/href="#([^"]+)"/g)].map(match => match[1]);
  for (const anchor of anchors) {
    if (!seen.has(anchor)) fail(`${label} has unresolved internal anchor: #${anchor}`);
  }
};

checkHtmlStructure(index, 'index.html');
checkHtmlStructure(archive, 'archive.html');
checkHtmlStructure(arcade, 'arcade.html');

for (const token of [
  'id="gameCanvas"',
  'data-game="snake"',
  'data-game="breakout"',
  'data-game="orbit"',
  'data-game="memory"',
  'src="assets/scripts/arcade.js"',
  'href="assets/styles/arcade.css"'
]) {
  if (!arcade.includes(token)) fail('arcade.html missing required token: ' + token);
}
if (!index.includes('href="arcade.html"')) fail('homepage navigation missing Profile Arcade link');
if (!sitemap.includes('https://xalzeroph.github.io/arcade.html')) fail('sitemap missing Profile Arcade');


if (!index.includes('id="projectDomainMap"')) fail('index.html missing #projectDomainMap host');
if (!script.includes('renderProjectDomainMap')) fail('homepage project-domain-map renderer missing');
if (!index.includes('<noscript>')) fail('homepage must include a no-JavaScript fallback');
if (!archive.includes('<noscript>')) fail('archive must include a no-JavaScript fallback');
if (!archive.includes('aria-controls="archiveProjects archiveRepositories archiveDomains"')) {
  fail('archive search must include canonical repository index in aria-controls');
}

for (const [i, domain] of (data.researchDomains || []).entries()) {
  requireBi(domain.short, `researchDomains[${i}].short`);
}

for (const [i, project] of (data.projects || []).entries()) {
  if (!Array.isArray(project.domains) || project.domains.length < 1) {
    fail(`projects[${i}].domains must contain at least one research-domain slug`);
  }
}

const assertLiveLoadOrder = (source, label) => {
  const liveIndex = source.indexOf('<script defer src="assets/data/profile-live.js"></script>');
  const editorialIndex = source.indexOf('<script defer src="assets/data/editorial.js"></script>');
  if (liveIndex < 0) fail(label + ' missing assets/data/profile-live.js');
  if (editorialIndex < 0) fail(label + ' missing assets/data/editorial.js');
  if (liveIndex >= 0 && editorialIndex >= 0 && liveIndex > editorialIndex) {
    fail(label + ' must load assets/data/profile-live.js before assets/data/editorial.js');
  }
};

assertLiveLoadOrder(index, 'homepage');
assertLiveLoadOrder(archive, 'archive');

const arcadeLocaleIndex = arcade.indexOf('<script src="assets/scripts/locale.js"></script>');
const arcadeLiveIndex = arcade.indexOf('<script defer src="assets/data/profile-live.js"></script>');
const arcadeScriptIndex = arcade.indexOf('<script defer src="assets/scripts/arcade.js"></script>');
if (arcadeLocaleIndex < 0) fail('arcade missing shared assets/scripts/locale.js');
if (arcadeLiveIndex < 0) fail('arcade missing canonical assets/data/profile-live.js');
if (arcadeScriptIndex < 0) fail('arcade missing assets/scripts/arcade.js');
if (
  arcadeLocaleIndex >= 0 &&
  arcadeLiveIndex >= 0 &&
  arcadeScriptIndex >= 0 &&
  !(arcadeLocaleIndex < arcadeLiveIndex && arcadeLiveIndex < arcadeScriptIndex)
) {
  fail('arcade script load order must be assets/scripts/locale.js → assets/data/profile-live.js → assets/scripts/arcade.js');
}
if (arcade.includes('\\n')) fail('arcade.html contains literal backslash-n escape text');

if (!index.includes('class="hero-mark hero-cosmos"') || !index.includes('data-visual="cosmos"')) {
  fail('homepage hero must retain the editorial cosmos visual');
}
if (!styles.includes('--display-serif: Didot') || !styles.includes('.hero-wordmark') || !styles.includes('font-family: var(--display-serif)')) {
  fail('homepage artistic Xalzeroph wordmark contract missing');
}
if (!styles.includes('--text-xs: .75rem')) {
  fail('homepage caption type scale must retain the 12px floor');
}
if (!styles.includes('.hero-now-index::after') || !styles.includes('LIVE WORK POINTERS')) {
  fail('homepage NOW editorial hierarchy missing');
}
if (index.includes('\\n')) {
  fail('homepage contains literal backslash-n escape text');
}


if (!script.includes('window.XALZEROPH_LIVE')) {
  fail('homepage script must consume canonical live profile data');
}
if (!archiveScript.includes('window.XALZEROPH_LIVE')) {
  fail('archive script must consume canonical live profile data');
}
if (!arcadeScript.includes('window.XALZEROPH_LIVE')) {
  fail('arcade script must consume canonical live profile data');
}
if (!arcadeScript.includes('XALZEROPH_LOCALE.set')) {
  fail('arcade language toggle must delegate to shared locale authority');
}
if (!arcadeScript.includes('liveContributionDays')) {
  fail('arcade contribution snake must consume canonical daily contribution cells');
}
if (!arcadeScript.includes('53 WEEKS × 7 DAYS')) {
  fail('arcade contribution snake must retain GitHub contribution-board geometry');
}
if (!profileLiveScript.includes('Generated from ') || !profileLiveScript.includes(' profile-data.json')) {
  fail('assets/data/profile-live.js must identify its canonical source');
}

for (const token of [
  'cron: "37 * * * *"',
  'PROFILE_SOURCE_OWNER: ${{ github.repository_owner }}',
  'PROFILE_SOURCE_REPO: ${{ github.repository_owner }}',
  'node scripts/sync-profile-live.mjs',
  'assets/data/profile-live.js'
]) {
  if (!profileSyncWorkflow.includes(token)) {
    fail('profile live sync workflow contract missing token: ' + token);
  }
}
if (/PROFILE_SOURCE_(?:OWNER|REPO):\s*Xalzeroph/.test(profileSyncWorkflow)) {
  fail('profile live sync workflow must not hard-code the account owner');
}
if (!profileSyncScript.includes('currentHash === source.snapshotHash')) {
  fail('profile live sync must retain snapshot-hash no-op behavior');
}
if (!profileSyncScript.includes('currentVersion === 2')) {
  fail('profile live sync must gate no-op on live model version 2');
}
if (!profileSyncScript.includes('currentSourceSchemaVersion === Number(source.schemaVersion || 0)')) {
  fail('profile live sync must gate no-op on canonical source schema version');
}
if (!profileSyncScript.includes('now: {')) {
  fail('profile live sync must project canonical NOW state');
}
if (!profileSyncScript.includes('source.contributions?.current?.days')) {
  fail('profile live sync must preserve canonical rolling daily contribution cells');
}
if (!profileSyncScript.includes('response.status === 403 || response.status === 404')) {
  fail('profile live sync must retain public fallback for cross-repo token scope');
}

if (!index.includes('<script src="assets/scripts/locale.js"></script>')) {
  fail('homepage must load shared assets/scripts/locale.js before rendering');
}
if (!archive.includes('<script src="assets/scripts/locale.js"></script>')) {
  fail('archive must load shared assets/scripts/locale.js before rendering');
}
if (index.includes('navigator.languages') || archive.includes('navigator.languages')) {
  fail('page-local browser-language resolver returned; assets/scripts/locale.js must remain the single locale authority');
}

for (const token of [
  "tag === 'zh' || tag.startsWith('zh-')",
  "tag === 'en' || tag.startsWith('en-')",
  "return 'en';",
  "new URLSearchParams(location.search)",
  "localStorage.getItem(STORAGE_KEY)",
  "navigator.languages",
  "XALZEROPH_LOCALE"
]) {
  if (!localeScript.includes(token)) {
    fail('shared locale resolver contract missing token: ' + token);
  }
}

if (!script.includes('XALZEROPH_LOCALE.set(next)')) {
  fail('homepage language toggle must delegate to shared locale authority');
}
if (!archiveScript.includes('XALZEROPH_LOCALE.set(next)')) {
  fail('archive language toggle must delegate to shared locale authority');
}

const languageRule404 = "systemLang.startsWith('zh') ? 'zh' : 'en'";
if (!page404.includes(languageRule404)) {
  fail('404 browser-language fallback rule changed unexpectedly');
}

if (index.includes('class="brand-x"') || archive.includes('class="brand-x"')) {
  fail('legacy visible X/Z monogram returned');
}
if (!page404.includes('Xalzeroph')) fail('404 page must use the full Xalzeroph wordmark');

if (!sitemap.includes('https://xalzeroph.github.io/')) fail('sitemap missing homepage');
if (!sitemap.includes('https://xalzeroph.github.io/archive.html')) fail('sitemap missing archive');


if (!process.exitCode) {
  console.log(`[site-integrity] ok — ${data.researchAxes.length} axes, ${data.researchDomains.length} domains, ${data.projects.length} projects`);
}
