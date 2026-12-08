import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
const base = process.env.BASE_URL || 'http://127.0.0.1:8000';
const outDir = process.env.ARTIFACT_DIR || 'artifacts';
await fs.mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const cases = [
  ...['light','dark'].flatMap(colorScheme => [
    { name: 'desktop-' + colorScheme, width: 1440, height: 900, colorScheme },
    { name: 'mobile-' + colorScheme, width: 390, height: 844, colorScheme },
    { name: 'compact-' + colorScheme, width: 320, height: 568, colorScheme }
  ]),
  { name: 'reduced-motion', width: 1440, height: 900, colorScheme: 'dark', reducedMotion: 'reduce' }
];
const results = [];
try {
  for (const { name, width, height, ...preferences } of cases) {
    const page = await browser.newPage({ viewport: { width, height }, ...preferences });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => { if (response.status() >= 400) errors.push(response.url() + ': ' + response.status()); });
    await page.goto(base, { waitUntil: 'load' });
    const layout = await page.evaluate(() => {
      const art = document.querySelector('#heroMark').getBoundingClientRect();
      const heading = document.querySelector('h1').getBoundingClientRect();
      return { viewport: [innerWidth, innerHeight], document: [document.documentElement.scrollWidth, document.documentElement.scrollHeight], art: [art.x, art.y, art.width, art.height], heading: [heading.x, heading.y, heading.width, heading.height], orbits: document.querySelectorAll('.cosmos-orbit').length, dataLoaded: Boolean(window.XALZEROPH_LIVE) };
    });
    await page.screenshot({ path: path.join(outDir, name + '.png'), animations: 'disabled' });
    results.push({ name, layout, errors });
    if (errors.length || layout.dataLoaded || layout.orbits !== 4 || layout.document[0] > width || layout.document[1] > height) process.exitCode = 1;
    await page.close();
  }
  const arcade = await browser.newPage();
  await arcade.goto(base + '/arcade.html', { waitUntil: 'load' });
  await arcade.screenshot({ path: path.join(outDir, 'arcade.png') });
  await arcade.close();
} finally {
  await browser.close();
  await fs.writeFile(path.join(outDir,'results.json'), JSON.stringify(results,null,2));
}
console.log(JSON.stringify(results,null,2));
