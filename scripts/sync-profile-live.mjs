import fs from 'node:fs/promises';

const OUTPUT = new URL('../assets/data/profile-live.js', import.meta.url);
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

const baseApi='https://api.github.com/repos/'+encodeURIComponent(owner)+'/'+encodeURIComponent(repo);
async function request(url){
  let response=await fetch(url,{headers,signal:AbortSignal.timeout(30000)});
  if (!response.ok && token && (response.status === 403 || response.status === 404) &&
      !response.headers.get('retry-after') && response.headers.get('x-ratelimit-remaining') !== '0') {
    const publicHeaders={...headers};delete publicHeaders.Authorization;
    response=await fetch(url,{headers:publicHeaders,signal:AbortSignal.timeout(30000)});
  }
  if(!response.ok)throw new Error('Profile authority fetch failed: '+response.status+' '+url);
  return response.json();
}
const revision=(await request(baseApi+'/commits/'+encodeURIComponent(ref))).sha;
let previous = '';
try {
  previous = await fs.readFile(OUTPUT, 'utf8');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
if (!force && previous.match(/"revision":\s*"([a-f0-9]+)"/)?.[1] === revision) {
  console.log(JSON.stringify({ changed: false, revision }));
  process.exit(0);
}
const content=path=>request(baseApi+'/contents/'+path+'?ref='+encodeURIComponent(revision));
const [payload,scenePayload,atelierFiles]=await Promise.all([content('profile-data.json'),content('data/profile/contribution-scene.json'),content('assets/atelier')]);
const meshes=Object.fromEntries(atelierFiles.filter(x=>/^(works|theory)-(light|dark)\.mesh\.gz$/.test(x.name)).map(x=>[x.name,x.sha]).sort((a,b)=>a[0].localeCompare(b[0])));
const meshSignature=Object.values(meshes).join(':');

if (payload?.encoding !== 'base64' || !payload?.content) {
  throw new Error('Profile authority response does not contain base64 file content.');
}

const source = JSON.parse(
  Buffer.from(String(payload.content).replace(/\s+/g, ''), 'base64').toString('utf8')
);

if (!/^[a-f0-9]{64}$/.test(String(source.snapshotHash || ''))) {
  throw new Error('Profile authority snapshotHash is missing or invalid.');
}
if (!source.identity?.login) throw new Error('Profile authority identity.login is missing.');
if (Number(source.schemaVersion || 0) < 2) {
  throw new Error('Profile authority schemaVersion >= 2 is required for canonical NOW.');
}
if (!source.now || typeof source.now !== 'object') {
  throw new Error('Profile authority now object is required.');
}
if (!Array.isArray(source.repositories?.source)) {
  throw new Error('Profile authority repositories.source must be an array.');
}

let currentHash = '';
let currentVersion = 0;
let currentSourceSchemaVersion = 0;
let currentSceneBlob = '';
let currentMeshSignature = '';
try {
  const current = previous;
  currentMeshSignature=current.match(/"meshSignature":\s*"([^"]*)"/)?.[1]||'';
  currentSceneBlob=current.match(/"sceneBlobSha":\s*"([a-f0-9]+)"/)?.[1]||'';
  currentHash = current.match(/"snapshotHash":\s*"([a-f0-9]{64})"/)?.[1] || '';
  currentVersion = Number(current.match(/"version":\s*(\d+)/)?.[1] || 0);
  currentSourceSchemaVersion = Number(
    current.match(/"sourceSchemaVersion":\s*(\d+)/)?.[1] || 0
  );
} catch {}

if (
  !force &&
  currentHash === source.snapshotHash &&
  currentVersion === 2 &&
  currentSourceSchemaVersion === Number(source.schemaVersion || 0) &&
  currentSceneBlob === scenePayload.sha && currentMeshSignature === meshSignature
) {
  console.log(JSON.stringify({
    changed: false,
    snapshotHash: source.snapshotHash,
    repositories: source.repositories.source.length
  }, null, 2));
  process.exit(0);
}

const contributionScene=JSON.parse(Buffer.from(String(scenePayload.content).replace(/\s+/g,''),'base64').toString('utf8'));
if(contributionScene.snapshotHash!==source.snapshotHash)throw new Error('Profile and spatial scene snapshots differ; refusing mixed data');
const live = {
  contributionScene,
  sceneBlobSha:scenePayload.sha,
  meshSignature,
  meshes,
  version: 2,
  sourceSchemaVersion: Number(source.schemaVersion || 0),
  snapshotHash: source.snapshotHash,
  source: {
    repository: owner + '/' + repo,
    ref,
    revision,
    path: 'profile-data.json'
  },
  identity: source.identity,
  works:source.platform.works,
  projectGraph:source.platform.projectGraph,
  now: {
    building: source.now?.building || null,
    shipping: source.now?.shipping || null,
    contributing: source.now?.contributing || null
  },
  repositories: {
    checked: Number(source.repositories?.checked || 0),
    selected: Array.isArray(source.repositories?.selected) ? source.repositories.selected : [],
    recent: Array.isArray(source.repositories?.recent) ? source.repositories.recent : [],
    totals: source.repositories?.totals || {},
    inventory:[...source.repositories.source,...(source.repositories.archived||[]),...(source.repositories.forked||[]),...(source.repositories.infrastructure||[])].map(r=>({...r,repositoryClass:r.repositoryClass||'original'})),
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
      summary: source.contributions?.current?.summary || {},
      days: Array.isArray(source.contributions?.current?.days)
        ? source.contributions.current.days
        : []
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
  publications: live.publications.length,
  now: {
    building: live.now.building?.repository || null,
    shipping: live.now.shipping?.repository || null,
    contributing: live.now.contributing?.repository || null
  }
}, null, 2));
