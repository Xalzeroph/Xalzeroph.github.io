import fs from 'node:fs/promises';
const root = new URL('../', import.meta.url);
for (const file of ['index.html','arcade.html','404.html','archive.html']) {
  const html = await fs.readFile(new URL(file, root), 'utf8');
  for (const [, href] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (/^(?:[a-z]+:|#|\/\/)/i.test(href)) continue;
    const local = href.split(/[?#]/)[0].replace(/^\//, '');
    if (!local || local.endsWith('/')) continue;
    await fs.access(new URL(local, root));
  }
}
console.log('Local page resources exist.');
