import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const base = process.env.BASE_URL || 'http://127.0.0.1:8000';
const outDir = process.env.ARTIFACT_DIR || 'artifacts';
await fs.mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const results = [];
let failed = false;

const cases = [
  { name: 'home-desktop-light-en', path: '/', width: 1440, height: 1000, theme: 'light', lang: 'en' },
  { name: 'home-desktop-dark-en', path: '/', width: 1440, height: 1000, theme: 'dark', lang: 'en' },
  { name: 'home-mobile-light-en', path: '/', width: 390, height: 844, theme: 'light', lang: 'en', mobile: true },
  { name: 'home-mobile-light-zh', path: '/', width: 390, height: 844, theme: 'light', lang: 'zh', mobile: true },
  { name: 'home-auto-browser-zh', path: '/', width: 1180, height: 900, theme: 'light', browserLocale: 'zh-CN', expectedLang: 'zh', seedLang: false },
  { name: 'home-auto-browser-fr-fallback-en', path: '/', width: 1180, height: 900, theme: 'light', browserLocale: 'fr-FR', expectedLang: 'en', seedLang: false },
  { name: 'archive-desktop-light-en', path: '/archive.html', width: 1440, height: 1000, theme: 'light', lang: 'en', expectLiveRepositories: true },
  { name: 'archive-mobile-light-en', path: '/archive.html', width: 390, height: 844, theme: 'light', lang: 'en', mobile: true, expectLiveRepositories: true },
  { name: 'archive-domain-quant', path: '/archive.html?domain=quant', width: 1180, height: 900, theme: 'light', lang: 'en', expectDomain: 'quant', expectProjects: 1, expectRepositories: 0 },
  { name: 'archive-search-noetrium', path: '/archive.html?q=Noetrium', width: 1180, height: 900, theme: 'light', lang: 'en', expectQuery: 'Noetrium', expectProjects: 1, expectRepositories: 1 },
  { name: 'arcade-desktop-dark-en', path: '/arcade.html', width: 1440, height: 1000, theme: 'dark', lang: 'en', arcade: true },
  { name: 'arcade-mobile-light-zh', path: '/arcade.html', width: 390, height: 844, theme: 'light', lang: 'zh', mobile: true, arcade: true }
];

for (const test of cases) {
  const context = await browser.newContext({
    viewport: { width: test.width, height: test.height },
    deviceScaleFactor: 1,
    isMobile: Boolean(test.mobile),
    hasTouch: Boolean(test.mobile),
    locale: test.browserLocale || 'en-US'
  });

  await context.addInitScript(({ theme, lang, seedLang }) => {
    localStorage.setItem('theme', theme);
    if (seedLang === false) localStorage.removeItem('lang');
    else if (lang) localStorage.setItem('lang', lang);
  }, { theme: test.theme, lang: test.lang, seedLang: test.seedLang });

  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];

  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto(base + test.path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  // Capture navigation before the audit scrolls, forces paint or takes a screenshot.
  const navigation = await page.evaluate(() => {
    const entry = performance.getEntriesByType('navigation')[0];
    const paint = Object.fromEntries(
      performance.getEntriesByType('paint').map(({ name, startTime }) => [name, startTime]),
    );
    const resources = performance.getEntriesByType('resource');
    return {
      domContentLoadedMs: entry?.domContentLoadedEventEnd ?? null,
      loadMs: entry?.loadEventEnd ?? null,
      firstPaintMs: paint['first-paint'] ?? null,
      firstContentfulPaintMs: paint['first-contentful-paint'] ?? null,
      resourceCount: resources.length,
      reportedTransferBytes: resources.reduce((sum, resource) => sum + resource.transferSize, entry?.transferSize ?? 0),
      reportedDecodedBodyBytes: resources.reduce((sum, resource) => sum + resource.decodedBodySize, entry?.decodedBodySize ?? 0),
    };
  });

  // Exercise the real scroll/reveal path before capturing a full-page image.
  await page.evaluate(async () => {
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const step = Math.max(420, Math.floor(innerHeight * 0.72));
    const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    for (let y = 0; y <= max; y += step) {
      scrollTo(0, y);
      await sleep(32);
    }
    scrollTo(0, max);
    await sleep(80);
    scrollTo(0, 0);
    dispatchEvent(new Event('scroll'));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await sleep(80);

    // Full-page Chromium screenshots can skip offscreen content when
    // content-visibility:auto is active. Force paint only for audit capture.
    document.querySelectorAll('*').forEach(el => {
      const style = getComputedStyle(el);
      if (style.contentVisibility === 'auto') {
        el.style.contentVisibility = 'visible';
        el.style.containIntrinsicSize = 'auto';
      }
    });
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await sleep(50);
  });

  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: document.documentElement.clientHeight,
    lang: document.documentElement.dataset.lang,
    theme: document.documentElement.dataset.theme,
    liveDataLoaded: Boolean(
      window.XALZEROPH_LIVE &&
      /^[a-f0-9]{64}$/.test(String(window.XALZEROPH_LIVE.snapshotHash || '')) &&
      Array.isArray(window.XALZEROPH_LIVE.repositories?.source)
    ),
    liveSnapshotHash: String(window.XALZEROPH_LIVE?.snapshotHash || ''),
    liveRepositoryCount: Array.isArray(window.XALZEROPH_LIVE?.repositories?.source)
      ? (window.XALZEROPH_LIVE.repositories.inventory||window.XALZEROPH_LIVE.repositories.source).length
      : -1,
    liveNowCount: ['building','shipping','contributing']
      .filter(lane => window.XALZEROPH_LIVE?.now?.[lane]?.url).length,
    liveNowUrls: ['building','shipping','contributing']
      .map(lane => window.XALZEROPH_LIVE?.now?.[lane]?.url || '')
      .filter(Boolean),
    liveContributionDays: Array.isArray(window.XALZEROPH_LIVE?.contributions?.current?.days)
      ? window.XALZEROPH_LIVE.contributions.current.days.length
      : 0
  }));

  const overflow = metrics.scrollWidth - metrics.clientWidth;
  const screenshot = path.join(outDir, test.name + '.png');
  await page.screenshot({ path: screenshot, fullPage: true });

  const assertions = {};
  assertions.skipLinkVisual = await page.locator('.skip-link').evaluate(el => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return {
      top: Math.round(rect.top),
      bottom: Math.round(rect.bottom),
      opacity: Number(style.opacity),
      display: style.display,
      visibility: style.visibility
    };
  });

  if (test.path === '/') {
    assertions.axes = await page.locator('#researchAxes .research-axis').count();
    assertions.domains = await page.locator('#researchDomains .domain').count();
    assertions.projectRows = await page.locator('#projectDomainMap .project-domain-map-row').count();
    assertions.nowChips = await page.locator('#heroNow .hero-now-chip').count();
    assertions.nowUrls = await page.locator('#heroNow .hero-now-chip').evaluateAll(nodes =>
      nodes.map(node => node.href)
    );
    assertions.nowText = await page.locator('#heroNow').textContent();
    assertions.skipLink = await page.locator('.skip-link').evaluate(el => {
      const rect = el.getBoundingClientRect();
      return {
        top: Math.round(rect.top),
        bottom: Math.round(rect.bottom),
        focused: document.activeElement === el
      };
    });
    assertions.cosmos = await page.locator('#heroMark.hero-cosmos[data-visual="cosmos"]').count();
    assertions.microType = await page.locator('.eyebrow').evaluate(el => Number.parseFloat(getComputedStyle(el).fontSize));
    assertions.nowType = await page.locator('#heroNow .hero-now-chip').first().evaluate(el => Number.parseFloat(getComputedStyle(el).fontSize));
    assertions.wordmark = await page.locator('.hero-wordmark').textContent();
    assertions.wordmarkVisual = await page.locator('.hero-wordmark').evaluate(el => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        opacity: Number(style.opacity),
        visibility: style.visibility,
        display: style.display
      };
    });

    assertions.publicWorks = await page.locator('#publicWorks .works-card').count();
    assertions.expectedWorks = await page.evaluate(()=>window.XALZEROPH_LIVE.works.items.length);
    assertions.workBeforeResearch = await page.evaluate(()=>document.getElementById('work').compareDocumentPosition(document.getElementById('research')) & Node.DOCUMENT_POSITION_FOLLOWING);
    assertions.projectMapDisplay = await page.locator('#projectDomainMap').evaluate(el => getComputedStyle(el).display);

    if (test.mobile) {
      const titleBox = await page.locator('#work-title').boundingBox();
      const sideBox = await page.locator('#work .section-side').boundingBox();
      assertions.workMobileLayout = {
        titleBottom: titleBox ? Math.round(titleBox.y + titleBox.height) : null,
        sideTop: sideBox ? Math.round(sideBox.y) : null,
        gap: titleBox && sideBox ? Math.round(sideBox.y - (titleBox.y + titleBox.height)) : null
      };
    }
  } else if (test.arcade) {
    assertions.gameTabs = await page.locator('.game-tab').count();
    assertions.canvas = await page.locator('#gameCanvas').evaluate(el => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        display: style.display,
        visibility: style.visibility
      };
    });
    assertions.liveSource = await page.locator('#liveSource').textContent();
    assertions.initialTitle = await page.locator('#gameTitle').textContent();
    await page.locator('[data-game="breakout"]').click();
    assertions.breakoutTitle = await page.locator('#gameTitle').textContent();
    await page.locator('[data-game="memory"]').click();
    assertions.memoryTitle = await page.locator('#gameTitle').textContent();
  } else {
    assertions.domains = await page.locator('#archiveDomains .domain').count();
    assertions.projects = await page.locator('#archiveProjects .archive-project').count();
    assertions.repositories = await page.locator('#archiveRepositories .archive-live-repository').count();
    const activeDomainLocator = page.locator('#archiveDomains .archive-domain[aria-pressed="true"]');
    assertions.activeDomain = await activeDomainLocator.count()
      ? await activeDomainLocator.first().getAttribute('data-domain')
      : null;
    assertions.searchValue = await page.locator('#archiveSearch').inputValue();
  }

  const expectedLang = test.expectedLang || test.lang || 'en';
  const structuralFailure =
    metrics.lang !== expectedLang ||
    !metrics.liveDataLoaded ||
    metrics.liveRepositoryCount < 0 ||
    overflow > 1 ||
    consoleErrors.length > 0 ||
    pageErrors.length > 0 ||
    (test.path === '/' && (
      assertions.publicWorks !== assertions.expectedWorks || !assertions.workBeforeResearch ||
      assertions.axes < 1 ||
      assertions.domains < 1 ||
      assertions.projectRows < 1 ||
      assertions.cosmos !== 1 ||
      assertions.microType < 12 ||
      (metrics.liveNowCount > 0 && assertions.nowType < 14) ||
      assertions.nowChips !== metrics.liveNowCount ||
      metrics.liveNowUrls.some(url => !assertions.nowUrls.includes(url)) ||
      (metrics.liveNowCount > 0 && expectedLang === 'en' && !assertions.nowText.includes('BUILDING')) ||
      (metrics.liveNowCount > 0 && expectedLang === 'zh' && !assertions.nowText.includes('构建')) ||
      !assertions.wordmarkVisual ||
      assertions.wordmarkVisual.width < 180 ||
      assertions.wordmarkVisual.height < 40 ||
      assertions.wordmarkVisual.opacity < .95 ||
      assertions.wordmarkVisual.visibility !== 'visible' ||
      assertions.wordmarkVisual.display === 'none' ||
      (assertions.skipLink && assertions.skipLink.bottom > 0 && !assertions.skipLink.focused)
    )) ||
    (test.arcade && (
      metrics.liveContributionDays < 300 ||
      assertions.gameTabs !== 4 ||
      !assertions.canvas ||
      assertions.canvas.width < 300 ||
      assertions.canvas.height < 180 ||
      assertions.canvas.display === 'none' ||
      assertions.canvas.visibility !== 'visible' ||
      !String(assertions.liveSource || '').trim() ||
      (expectedLang === 'en' && assertions.initialTitle !== 'Contribution Snake') ||
      (expectedLang === 'zh' && assertions.initialTitle !== '贡献贪吃蛇') ||
      (expectedLang === 'en' && assertions.breakoutTitle !== 'Signal Breakout') ||
      (expectedLang === 'zh' && assertions.breakoutTitle !== '信号打砖块') ||
      (expectedLang === 'en' && assertions.memoryTitle !== 'Signal Memory') ||
      (expectedLang === 'zh' && assertions.memoryTitle !== '信号记忆')
    )) ||
    (test.path !== '/' && !test.arcade && (
      (!test.expectQuery && assertions.domains < 1) ||
      assertions.projects < 1 ||
      (test.expectDomain && assertions.activeDomain !== test.expectDomain) ||
      (test.expectQuery && assertions.searchValue !== test.expectQuery) ||
      (Number.isFinite(test.expectProjects) && assertions.projects !== test.expectProjects) ||
      (Number.isFinite(test.expectRepositories) && assertions.repositories !== test.expectRepositories) ||
      (test.expectLiveRepositories && assertions.repositories !== metrics.liveRepositoryCount)
    ));

  if (structuralFailure) failed = true;

  results.push({
    ...test,
    metrics,
    navigation,
    horizontalOverflowPx: overflow,
    assertions,
    consoleErrors,
    pageErrors,
    screenshot
  });

  await context.close();
}

await browser.close();
await fs.writeFile(
  path.join(outDir, 'visual-audit.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), base, failed, results }, null, 2)
);

for (const result of results) {
  console.log(
    '[visual-audit]',
    result.name,
    'overflow=' + result.horizontalOverflowPx,
    'lang=' + result.metrics.lang,
    'theme=' + result.metrics.theme,
    JSON.stringify(result.assertions)
  );
}

if (failed) {
  console.error('[visual-audit] structural visual audit failed');
  process.exit(1);
}

console.log('[visual-audit] ok');
