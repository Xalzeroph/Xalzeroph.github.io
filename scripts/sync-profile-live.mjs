import fs from 'node:fs/promises';

const OUTPUT = new URL('../profile-live.js', import.meta.url);
const LIVE_SCHEMA_VERSION = 2;
const SOURCE_SCHEMA_VERSION = 2;
const owner =
  process.env.PROFILE_SOURCE_OWNER ||
  process.env.GITHUB_REPOSITORY_OWNER ||
  '';
const repo = process.env.PROFILE_SOURCE_REPO || owner;
const ref = process.env.PROFILE_SOURCE_REF || 'main';
const token = process.env.GITHUB_TOKEN || '';

if (!owner || !repo) {
  throw new Error('PROFILE_SOURCE_OWNER/GITHUB_REPOSITORY_OWNER is required.');
}
const force = /^(?:1|true|yes)$/i.test(process.env.FORCE_PROFILE_LIVE_SYNC || '');

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': owner + '-github-pages-profile-sync',
  'X-GitHub-Api-Version': '2022-11-28'
};
if (token) headers.Authorization = 'Bearer ' + token;

const api =
  'https://api.github.com/repos/' +
  encodeURIComponent(owner) + '/' +
  encodeURIComponent(repo) +
  '/contents/profile-data.json?ref=' +
  encodeURIComponent(ref);

let response = await fetch(api, { headers });

if (!response.ok && token && (response.status === 403 || response.status === 404)) {
  const publicHeaders = { ...headers };
  delete publicHeaders.Authorization;
  response = await fetch(api, { headers: publicHeaders });
}

if (!response.ok) {
  throw new Error('Profile authority fetch failed: ' + response.status + ' ' + await response.text());
}

const payload = await response.json();
if (payload?.encoding !== 'base64' || !payload?.content) {
  throw new Error('Profile authority response does not contain base64 file content.');
}

const source = JSON.parse(
  Buffer.from(String(payload.content).replace(/\s+/g, ''), 'base64').toString('utf8')
);

if (Number(source.schemaVersion || 0) !== SOURCE_SCHEMA_VERSION) {
  throw new Error(
    'Profile authority schemaVersion must be ' +
    SOURCE_SCHEMA_VERSION +
    ', got ' +
    String(source.schemaVersion || 0)
  );
}
if (!/^[a-f0-9]{64}$/.test(String(source.snapshotHash || ''))) {
  throw new Error('Profile authority snapshotHash is missing or invalid.');
}
if (!source.now || typeof source.now !== 'object') {
  throw new Error('Profile authority now state is missing.');
}
if (!source.identity?.login) throw new Error('Profile authority identity.login is missing.');
if (!Array.isArray(source.repositories?.source)) {
  throw new Error('Profile authority repositories.source must be an array.');
}

let currentHash = '';
let currentVersion = 0;
let currentCanonicalSchema = 0;
try {
  const current = await fs.readFile(OUTPUT, 'utf8');
  currentHash = current.match(/"snapshotHash":\s*"([a-f0-9]{64})"/)?.[1] || '';
  currentVersion = Number(current.match(/"version":\s*(\d+)/)?.[1] || 0);
  currentCanonicalSchema = Number(
    current.match(/"canonicalSchemaVersion":\s*(\d+)/)?.[1] || 0
  );
} catch {}

if (
  !force &&
  currentHash === source.snapshotHash &&
  currentVersion === LIVE_SCHEMA_VERSION &&
  currentCanonicalSchema === SOURCE_SCHEMA_VERSION
) {
  console.log(JSON.stringify({
    changed: false,
    snapshotHash: source.snapshotHash,
    repositories: source.repositories.source.length
  }, null, 2));
  process.exit(0);
}

const live = {
  version: LIVE_SCHEMA_VERSION,
  canonicalSchemaVersion: source.schemaVersion,
  snapshotHash: source.snapshotHash,
  source: {
    repository: owner + '/' + repo,
    ref,
    path: 'profile-data.json'
  },
  identity: source.identity,
  now: source.now,
  repositories: {
    checked: Number(source.repositories?.checked || 0),
    selected: Array.isArray(source.repositories?.selected) ? source.repositories.selected : [],
    recent: Array.isArray(source.repositories?.recent) ? source.repositories.recent : [],
    totals: source.repositories?.totals || {},
    source: source.repositories.source.map(item => ({
      name: item.name || '',
      fullName: item.fullName || '',
      url: item.url || '',
      description: item.description || '',
      topics: Array.isArray(item.topics) ? item.topics : [],
      language: item.language || '',
      stars: Number(item.stars || 0),
      forks: Number(item.forks || 0),
      pushedAt: item.pushedAt || '',
      updatedAt: item.updatedAt || '',
      homepage: item.homepage || '',
      license: item.license || ''
    }))
  },
  contributions: {
    current: {
      from: source.contributions?.current?.from || '',
      to: source.contributions?.current?.to || '',
      summary: source.contributions?.current?.summary || {}
    },
    previous: {
      from: source.contributions?.previous?.from || '',
      to: source.contributions?.previous?.to || '',
      summary: source.contributions?.previous?.summary || {}
    },
    collaboration: source.contributions?.collaboration || {
      repositories: [],
      recentPullRequests: []
    }
  },
  languages: Array.isArray(source.languages) ? source.languages : [],
  researchSignals: Array.isArray(source.researchSignals) ? source.researchSignals : [],
  publications: Array.isArray(source.publications) ? source.publications : [],
  releases: Array.isArray(source.releases) ? source.releases : [],
  stars: source.stars || {}
};

const output =
  '// Generated from ' + owner + '/' + repo + ' profile-data.json. Do not edit by hand.\n' +
  'window.XALZEROPH_LIVE = Object.freeze(' +
  JSON.stringify(live, null, 2) +
  ');\n';

await fs.writeFile(OUTPUT, output);

console.log(JSON.stringify({
  changed: true,
  snapshotHash: source.snapshotHash,
  repositories: live.repositories.source.length,
  publications: live.publications.length
}, null, 2));
