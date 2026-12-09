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
async function request(url, accept = headers.Accept){
  const requestHeaders={...headers,Accept:accept};
  let response=await fetch(url,{headers:requestHeaders,signal:AbortSignal.timeout(30000)});
  if (!response.ok && token && (response.status === 403 || response.status === 404) &&
      !response.headers.get('retry-after') && response.headers.get('x-ratelimit-remaining') !== '0' &&
      !/rate limit|abuse detection/i.test(await response.clone().text())) {
    const publicHeaders={...requestHeaders};delete publicHeaders.Authorization;
    response=await fetch(url,{headers:publicHeaders,signal:AbortSignal.timeout(30000)});
  }
  if(!response.ok)throw new Error('Profile authority fetch failed: '+response.status+' '+url);
  return response.json();
}
const revision=(await request(baseApi+'/commits/'+encodeURIComponent(ref))).sha;
let previous = null;
try {
  const generated = await fs.readFile(OUTPUT, 'utf8');
  const prefix = 'window.XALZEROPH_LIVE = Object.freeze(';
  const offset = generated.indexOf(prefix);
  previous = JSON.parse(generated.slice(offset + prefix.length, generated.lastIndexOf(');')));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const version = 4;
if (!force && previous?.version === version && previous.source?.revision === revision) {
  console.log(JSON.stringify({ changed: false, revision }));
  process.exit(0);
}
const content=path=>request(baseApi+'/contents/'+path+'?ref='+encodeURIComponent(revision));
const profilePath='profile-data.json', scenePath='data/profile/contribution-scene.json';
const [payload,scenePayload,assetDirectories]=await Promise.all([content(profilePath),content(scenePath),content('assets')]);
const atelier=assetDirectories.find(entry=>entry.name==='atelier' && entry.type==='dir');
const atelierFiles=(await request(baseApi+'/git/trees/'+atelier.sha)).tree;
const meshes=Object.fromEntries(atelierFiles.filter(x=>/^(works|theory)-(light|dark)\.mesh\.gz$/.test(x.path)).map(x=>[x.path,x.sha]).sort((a,b)=>a[0].localeCompare(b[0])));
const meshSignature=Object.values(meshes).join(':');

// The Contents API omits inline bytes for files larger than 1 MB. Resolve
// their JSON at the same immutable revision through its raw media type.
const decode = (entry, path) => entry.encoding === 'base64' && entry.content
  ? JSON.parse(Buffer.from(entry.content,'base64').toString('utf8'))
  : request(baseApi+'/contents/'+path+'?ref='+encodeURIComponent(revision),'application/vnd.github.raw+json');
if (!force && previous?.version === version && previous.profileBlobSha === payload.sha &&
    previous.sceneBlobSha === scenePayload.sha && previous.meshSignature === meshSignature) {
  console.log(JSON.stringify({ changed: false, revision }));
  process.exit(0);
}
const source = await decode(payload,profilePath);

if (!/^[a-f0-9]{64}$/.test(String(source.snapshotHash || ''))) {
  throw new Error('Profile authority snapshotHash is missing or invalid.');
}
if (!Array.isArray(source.repositories?.source)) {
  throw new Error('Profile authority repositories.source must be an array.');
}

const currentHash = previous?.snapshotHash;
const currentVersion = previous?.version;
const currentSourceSchemaVersion = previous?.sourceSchemaVersion;
const currentSceneBlob = previous?.sceneBlobSha;
const currentMeshSignature = previous?.meshSignature;

if (
  !force &&
  currentHash === source.snapshotHash &&
  currentVersion === version &&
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

const contributionScene=await decode(scenePayload,scenePath);
if(contributionScene.snapshotHash!==source.snapshotHash)throw new Error('Profile and spatial scene snapshots differ; refusing mixed data');
const live = {
  contributionScene,
  profileBlobSha: payload.sha,
  sceneBlobSha: scenePayload.sha,
  meshSignature,
  meshes,
  version,
  sourceSchemaVersion: Number(source.schemaVersion || 0),
  snapshotHash: source.snapshotHash,
  source: { repository: owner + '/' + repo, ref, revision, path: 'profile-data.json' },
  repositories: {
    totals: { repos: source.repositories?.totals?.repos },
    source: source.repositories.source.map(({ name }) => ({ name }))
  },
  contributions: {
    current: {
      summary: {
        total: source.contributions?.current?.summary?.total,
        longestStreak: source.contributions?.current?.summary?.longestStreak
      },
      days: source.contributions?.current?.days || []
    }
  },
  languages: (source.languages || []).map(({ name, percent }) => ({ name, percent })),
  researchSignals: (source.researchSignals || []).map(({ slug }) => ({ slug }))
};

const output =
  '// Generated from ' + owner + '/' + repo + ' profile-data.json. Do not edit by hand.\n' +
  'window.XALZEROPH_LIVE = Object.freeze(' +
  JSON.stringify(live) +
  ');\n';

await fs.writeFile(OUTPUT, output);

console.log(JSON.stringify({ changed: true, snapshotHash: source.snapshotHash }, null, 2));
