const root = document.documentElement;
const siteData = window.XALZEROPH_DATA || {};
const liveData = window.XALZEROPH_LIVE || {};
const liveIdentity = liveData.identity || {};
const liveRepositories = new Map(
  (Array.isArray(liveData.repositories?.source) ? liveData.repositories.source : [])
    .map(repo => [String(repo.name || '').toLowerCase(), repo])
);

const resolvedProfileLinks = () => {
  const links = new Map(
    (Array.isArray(siteData.profile?.links) ? siteData.profile.links : [])
      .map(link => [link.slug, { ...link }])
  );

  if (liveIdentity.profileUrl) {
    links.set('github', {
      ...(links.get('github') || {}),
      slug: 'github',
      label: { en: 'GitHub', zh: 'GitHub' },
      url: liveIdentity.profileUrl,
      rel: 'me',
      primary: true,
      about: true
    });
  }

  if (liveIdentity.orcid?.url) {
    links.set('orcid', {
      ...(links.get('orcid') || {}),
      slug: 'orcid',
      label: { en: 'ORCID', zh: 'ORCID' },
      url: liveIdentity.orcid.url,
      rel: 'me',
      primary: true,
      about: true
    });
  }

  const socialLabels = {
    twitter: { en: 'X', zh: 'X' },
    instagram: { en: 'Instagram', zh: 'Instagram' },
    youtube: { en: 'YouTube', zh: 'YouTube' },
    linkedin: { en: 'LinkedIn', zh: 'LinkedIn' },
    mastodon: { en: 'Mastodon', zh: 'Mastodon' },
    bluesky: { en: 'Bluesky', zh: 'Bluesky' },
    generic: { en: 'Link', zh: '链接' }
  };

  (Array.isArray(liveIdentity.social) ? liveIdentity.social : []).forEach((item, index) => {
    if (!item?.url) return;
    const provider = String(item.provider || 'generic').toLowerCase();
    const slug = provider === 'generic' ? 'link-' + index : provider;
    links.set(slug, {
      slug,
      label: socialLabels[provider] || { en: provider, zh: provider },
      url: item.url,
      rel: 'me',
      primary: false,
      about: true
    });
  });

  return [...links.values()];
};
const body = document.body;
const themeToggle = document.querySelector('#themeToggle');
const langToggle = document.querySelector('#langToggle');
const themeColor = document.querySelector('meta[name="theme-color"]');
const year = document.querySelector('#year');
const palette = document.querySelector('#palette');
const paletteOpen = document.querySelector('#paletteOpen');
const paletteClose = document.querySelector('#paletteClose');
const siteHeader = document.querySelector('#siteHeader');
const scrollProgress = document.querySelector('#scrollProgress');
const heroMark = document.querySelector('#heroMark');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(pointer: fine)');

function applyTheme(theme) {
  const dark = theme === 'dark';
  const zh = root.dataset.lang === 'zh';
  root.dataset.theme = dark ? 'dark' : 'light';
  themeToggle?.setAttribute('aria-pressed', String(dark));
  themeToggle?.setAttribute('aria-label', zh
    ? (dark ? '切换到浅色模式' : '切换到深色模式')
    : (dark ? 'Use light theme' : 'Use dark theme'));
  themeToggle?.setAttribute('title', zh ? '切换主题' : 'Toggle theme');
  themeColor?.setAttribute('content', dark ? '#000000' : '#ffffff');
}

applyTheme(root.dataset.theme || 'light');

themeToggle?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  if (document.startViewTransition && !reduceMotion.matches) {
    document.startViewTransition(() => applyTheme(next));
  } else {
    applyTheme(next);
  }
  try { localStorage.setItem('theme', next); } catch (_) {}
});

if (year) year.textContent = new Date().getFullYear();

document.querySelectorAll('[data-delay]').forEach(el => {
  el.style.setProperty('--reveal-delay', el.dataset.delay || 0);
});

const openPalette = () => {
  if (!palette?.open) palette?.showModal();
};
const closePalette = () => {
  if (palette?.open) palette.close();
};

paletteOpen?.addEventListener('click', openPalette);
paletteClose?.addEventListener('click', closePalette);
palette?.querySelectorAll('a').forEach(link => link.addEventListener('click', closePalette));
palette?.addEventListener('click', event => {
  if (event.target === palette) closePalette();
});

document.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();

  if ((event.metaKey || event.ctrlKey) && key === 'k') {
    event.preventDefault();
    palette?.open ? closePalette() : openPalette();
    return;
  }

  if (!palette?.open || event.metaKey || event.ctrlKey || event.altKey) return;
  const targets = { r: '#research', w: '#work', m: '#method', a: '#about' };
  if (targets[key]) {
    closePalette();
    document.querySelector(targets[key])?.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }
});

if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -5% 0px' });

  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

  const navLinks = new Map(
    [...document.querySelectorAll('[data-section-link]')].map(link => [link.dataset.sectionLink, link])
  );
  const sectionObserver = new IntersectionObserver(entries => {
    const visible = entries
      .filter(entry => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;
    navLinks.forEach(link => link.removeAttribute('aria-current'));
    navLinks.get(visible.target.id)?.setAttribute('aria-current', 'true');
  }, { rootMargin: '-28% 0px -56% 0px', threshold: [0, .1, .25, .5] });

  document.querySelectorAll('#research, #work, #method, #about').forEach(section => sectionObserver.observe(section));
} else {
  document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
}

function updateScrollUI() {
  const y = window.scrollY || document.documentElement.scrollTop;
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  scrollProgress?.style.setProperty('transform', `scaleX(${Math.min(1, y / max)})`);
  siteHeader?.classList.toggle('is-scrolled', y > 28);
  body.classList.toggle('has-scrolled', y > 28);
}

let scrollTicking = false;
window.addEventListener('scroll', () => {
  if (scrollTicking) return;
  scrollTicking = true;
  requestAnimationFrame(() => {
    updateScrollUI();
    scrollTicking = false;
  });
}, { passive: true });
updateScrollUI();

if (heroMark && finePointer.matches && !reduceMotion.matches) {
  const heroVisual = heroMark.closest('.hero-visual');
  heroVisual?.addEventListener('pointermove', event => {
    const rect = heroMark.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5;
    const y = (event.clientY - rect.top) / rect.height - .5;
    heroMark.style.setProperty('--ry', `${x * 7}deg`);
    heroMark.style.setProperty('--rx', `${y * -7}deg`);
  });
  heroVisual?.addEventListener('pointerleave', () => {
    heroMark.style.setProperty('--ry', '0deg');
    heroMark.style.setProperty('--rx', '0deg');
  });
}

// Fine-pointer project spotlight. The effect is decorative and CSS-only when absent.
if (finePointer.matches && !reduceMotion.matches) {
  document.querySelectorAll('.project').forEach(project => {
    project.addEventListener('pointermove', event => {
      const rect = project.getBoundingClientRect();
      project.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      project.style.setProperty('--my', `${event.clientY - rect.top}px`);
    });
    project.addEventListener('pointerleave', () => {
      project.style.setProperty('--mx', '50%');
      project.style.setProperty('--my', '50%');
    });
  });
}

// V5: synchronize the quiet side rail with the section currently in view.
const railIndex = document.querySelector('#railIndex');
const railLabel = document.querySelector('#railLabel');
const railLine = document.querySelector('#railLine');
const railSections = [...document.querySelectorAll('[data-rail-label]')];

if ('IntersectionObserver' in window && railSections.length) {
  const railObserver = new IntersectionObserver(entries => {
    const active = entries
      .filter(entry => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!active) return;
    railIndex.textContent = active.target.dataset.railIndex || '00';
    railLabel.textContent = active.target.dataset.railLabel || 'Index';
    const idx = Math.max(0, railSections.indexOf(active.target));
    const progress = railSections.length > 1 ? idx / (railSections.length - 1) : 0;
    railLine.style.transform = `translateY(${(-1 + progress) * 100}%)`;
  }, { rootMargin: '-32% 0px -52% 0px', threshold: [0, .08, .2, .4] });
  railSections.forEach(section => railObserver.observe(section));
}

// Restrained magnetic feedback for small controls only; never changes document flow.
if (finePointer.matches && !reduceMotion.matches) {
  document.querySelectorAll('[data-magnetic]').forEach(el => {
    el.addEventListener('pointermove', event => {
      const rect = el.getBoundingClientRect();
      const x = (event.clientX - rect.left - rect.width / 2) / rect.width;
      const y = (event.clientY - rect.top - rect.height / 2) / rect.height;
      el.style.transform = `translate(${x * 3.5}px, ${y * 3.5}px)`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.transform = '';
    });
  });
}

// V6 — ambient pointer depth and mobile header choreography
let ambientFrame = 0;
if (finePointer.matches && !reduceMotion.matches) {
  window.addEventListener('pointermove', event => {
    if (ambientFrame) return;
    ambientFrame = requestAnimationFrame(() => {
      root.style.setProperty('--cursor-x', `${event.clientX}px`);
      root.style.setProperty('--cursor-y', `${event.clientY}px`);
      ambientFrame = 0;
    });
  }, { passive: true });

  document.querySelectorAll('.project').forEach(project => {
    const sigil = project.querySelector('.project-sigil');
    if (!sigil) return;

    project.addEventListener('pointermove', event => {
      const rect = project.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      project.style.setProperty('--sigil-tx', `${x * 7}px`);
      project.style.setProperty('--sigil-ty', `${y * 7}px`);
      project.style.setProperty('--sigil-rx', `${y * -6}deg`);
      project.style.setProperty('--sigil-ry', `${x * 8}deg`);
    });

    project.addEventListener('pointerleave', () => {
      project.style.setProperty('--sigil-tx', '0px');
      project.style.setProperty('--sigil-ty', '0px');
      project.style.setProperty('--sigil-rx', '0deg');
      project.style.setProperty('--sigil-ry', '0deg');
    });
  });
}

let lastScrollY = window.scrollY;
let headerDirectionFrame = 0;
window.addEventListener('scroll', () => {
  if (headerDirectionFrame) return;
  headerDirectionFrame = requestAnimationFrame(() => {
    const y = window.scrollY;
    const delta = y - lastScrollY;
    const compactViewport = window.matchMedia('(max-width: 860px)').matches;

    if (compactViewport && y > 180 && Math.abs(delta) > 6) {
      siteHeader?.classList.toggle('is-hidden', delta > 0);
    } else if (!compactViewport || y < 120) {
      siteHeader?.classList.remove('is-hidden');
    }

    lastScrollY = y;
    headerDirectionFrame = 0;
  });
}, { passive: true });

window.addEventListener('resize', () => {
  if (!window.matchMedia('(max-width: 860px)').matches) {
    siteHeader?.classList.remove('is-hidden');
  }
}, { passive: true });


// V7 — bilingual content state
const originalContent = new Map();

const zhContent = [
  ['.skip-link', '跳至正文'],
  ['.nav a[data-section-link="research"]', '研究'],
  ['.nav a[data-section-link="work"]', '作品'],
  ['.nav a[data-section-link="method"]', '方法'],
  ['.nav a[data-section-link="about"]', '关于'],
  ['.nav-archive', '档案'],
  ['.menu-label', '菜单'],

  ['.eyebrow', '开源系统研究 · 数学建模 · 可靠工程'],
  ['.availability', '<span class="status-dot" aria-hidden="true"></span>研究 · 建模 · 工程'],
  ['.lede', '问题成为模型。模型成为代码。<strong>现实检验二者。</strong>'],
  ['.hero-focus', '系统 <span>·</span> 模型 <span>·</span> 智能 <span>·</span> 工程'],
  ['.idea-flow span:nth-of-type(1)', '<b>01</b>问题'],
  ['.idea-flow span:nth-of-type(2)', '<b>02</b>模型'],
  ['.idea-flow span:nth-of-type(3)', '<b>03</b>代码'],
  ['.idea-flow span:nth-of-type(4)', '<b>04</b>现实'],
  ['.hero-links a[href="#work"]', '代表作品 <span>↓</span>'],
  ['.axis-x', '未知 / x'],
  ['.axis-a', '阿列夫'],
  ['.visual-caption', '<span>未知</span><i></i><span>零</span><i></i><span>无限</span>'],
  ['.hero-scroll', '<span></span>向下探索'],

  ['.thesis-label', '当前关注'],
  ['.thesis-coordinate', '00 / 概览'],
  ['.thesis-copy', '<p>开源系统研究、<em>数学建模</em>与可靠工程。</p><div class="thesis-triad" aria-label="当前关注"><span><i></i>研究</span><span><i></i>建模</span><span><i></i>工程</span></div>'],

  ['#research .kicker', '研究'],
  ['#research-title', '系统、模型<br />与现实。'],
  ['#research .section-deck', '我的工作横跨开放系统、数学模型、智能系统与可靠工程。'],
  ['#research-domains-title', '研究领域'],
  ['.domains-coordinate', '02 / 子领域'],
  ['.node-model b', '系统'],
  ['.node-memory b', '模型'],
  ['.node-world b', '智能'],
  ['.node-evidence b', '工程'],

  ['#work .kicker', '代表作品'],
  ['#work-title', '精选系统。<br />不同问题。'],
  ['#work .section-side p', '精选作品横跨科研基础设施、量化系统与多智能体工程。'],
  ['#work .work-links a[href="archive.html"]', '完整档案 <span>↗</span>'],
  ['#work .work-links a[href*="github.com"]', 'GitHub <span>↗</span>'],

  ['#method .kicker', '方法'],
  ['#method-title', '把问题本身<br />写进系统。'],
  ['#method .section-deck', '让假设足够显式，使软件、实验和证据可以彼此冲突。'],

  ['.method-step[data-method="compose"] .method-step-meta b', '结构'],
  ['.method-step[data-method="compose"] h3', '组合'],
  ['.method-step[data-method="compose"] p', '把应该变化的部分，与应该保持可靠的基础设施分开。'],

  ['.method-step[data-method="measure"] .method-step-meta b', '信号'],
  ['.method-step[data-method="measure"] h3', '测量'],
  ['.method-step[data-method="measure"] p', '把行为转化为可观测状态与受控比较。'],

  ['.method-step[data-method="verify"] .method-step-meta b', '证据'],
  ['.method-step[data-method="verify"] h3', '验证'],
  ['.method-step[data-method="verify"] p', '保留来源与证据，让结果能够被质疑和验证。'],

  ['.method-loop', '<span>问题</span><i></i><span>结构</span><i></i><span>信号</span><i></i><span>证据</span><i></i><span>下一个问题</span>'],

  ['#about .kicker', '关于'],
  ['#about-title', '从未知出发，<br />穿过零，<br />走向无限。'],
  ['.about-lead', '我的工作横跨<em>开源系统研究、数学建模与可靠工程</em>，项目范围从 AI 科研基础设施到量化与工程系统。'],
  ['.about-copy > p:not(.about-lead)', '我更偏爱能够从问题走到模型、代码、实验，并最终经受真实约束检验的想法。'],
  ['.name-story summary span:first-child', '为什么叫 “Xalzeroph”？'],
  ['.summary-hint', '名字注记'],
  ['.name-story div p:nth-child(1)', '<strong>Xalzeroph</strong> 从代数中的未知数 <code>X</code> 开始。名字中完整保留了 <code>ZERO</code>，同时按顺序保留 <code>ALEPH</code>——<code>A–L–E–P–H</code>——两者共享同一个 <code>E</code>。这种重叠让人联想到 ℵ₀，也就是阿列夫零：第一个无限基数，自然数集合的基数。'],
  ['.name-story div p:nth-child(2)', '这个名字也有一层文学回声。在 Borges 的作品中，Aleph 是一个包含所有其他点的单一点——无限被压缩进一个奇点。'],
  ['.name-story div p:nth-child(3)', '<em>从未知出发，穿过零，走向无限。</em>'],

  ['#futureHighlights .kicker', '精选'],
  ['#future-highlights-title', '重要里程碑。'],
  ['#futureHighlights .section-deck', '从长期档案中晋升到首页的少量经历、论文、写作或演讲成果。'],

  ['.archive-gateway .kicker', '档案'],
  ['.archive-gateway-title', '长期视野。'],
  ['.archive-gateway-deck', '首页保持精选，长期内容在背后持续生长。'],
  ['.archive-gateway-link', '浏览档案 <b>↗</b>'],
  ['.archive-metrics span:nth-child(1) i', '项目'],
  ['.archive-metrics span:nth-child(2) i', '研究领域'],
  ['.archive-metrics span:nth-child(3) i', '持续生长'],
  ['.archive-stack span:nth-child(1) b', '项目'],
  ['.archive-stack span:nth-child(2) b', '研究'],
  ['.archive-stack span:nth-child(3) b', '写作'],
  ['.archive-stack span:nth-child(4) b', '经历'],
  ['.archive-stack span:nth-child(5) b', '演讲'],

  ['.footer-line', '静态构建 · 无框架 · 无追踪'],
  ['.back-top', '返回顶部 <span>↑</span>'],
  ['#paletteTitle', '导航'],
  ['#palette a[href="#research"] span', '研究'],
  ['#palette a[href="#work"] span', '代表作品'],
  ['#palette a[href="#method"] span', '方法'],
  ['#palette a[href="#about"] span', '关于'],
  ['#palette a[href="archive.html"] span', '档案']
];

function renderResearchAxes(lang) {
  const rootEl = document.querySelector('#researchAxes');
  const axes = Array.isArray(siteData.researchAxes) ? siteData.researchAxes : [];
  if (!rootEl) return;

  const key = lang === 'zh' ? 'zh' : 'en';
  rootEl.replaceChildren(...axes.map(axis => {
    const article = document.createElement('article');
    article.className = 'research-axis';
    article.dataset.axis = axis.slug || '';

    const index = document.createElement('span');
    index.className = 'axis-index';
    index.textContent = axis.code || '';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'axis-title';
    const label = document.createElement('span');
    label.textContent = axis.label?.[key] || axis.label?.en || '';
    const title = document.createElement('h3');
    title.textContent = axis.title?.[key] || axis.title?.en || '';
    titleWrap.append(label, title);

    const summary = document.createElement('p');
    summary.className = 'axis-summary';
    summary.textContent = axis.summary?.[key] || axis.summary?.en || '';

    const question = document.createElement('p');
    question.className = 'axis-question';
    const qLabel = document.createElement('span');
    qLabel.textContent = key === 'zh' ? '问题' : 'Question';
    question.append(qLabel, document.createTextNode(axis.question?.[key] || axis.question?.en || ''));

    article.append(index, titleWrap, summary, question);
    return article;
  }));
}

function renderResearchDomains(lang) {
  const rootEl = document.querySelector('#researchDomains');
  const domains = Array.isArray(siteData.researchDomains) ? siteData.researchDomains : [];
  const projects = Array.isArray(siteData.projects) ? siteData.projects : [];
  if (!rootEl) return;

  const key = lang === 'zh' ? 'zh' : 'en';
  const axes = Array.isArray(siteData.researchAxes) ? siteData.researchAxes : [];
  rootEl.replaceChildren(...domains.map((domain, index) => {
    const linked = projects.filter(project => (project.domains || []).includes(domain.slug)).length;
    const item = document.createElement(linked ? 'a' : 'span');
    item.className = `domain domain-${domain.slug || 'field'}`;
    item.dataset.domain = domain.slug || 'field';
    if (linked) item.href = `archive.html?domain=${encodeURIComponent(domain.slug)}#projects`;

    const number = document.createElement('i');
    number.textContent = String(index + 1).padStart(2, '0');

    const symbol = document.createElement('span');
    symbol.className = 'domain-symbol';
    symbol.setAttribute('aria-hidden', 'true');
    symbol.appendChild(document.createElement('i'));

    const title = document.createElement('b');
    title.textContent = domain.title?.[key] || domain.title?.en || domain.slug || '';

    const keywords = document.createElement('em');
    keywords.textContent = domain.keywords?.[key] || domain.keywords?.en || '';

    const axisWrap = document.createElement('span');
    axisWrap.className = 'domain-axes';
    (domain.axes || []).forEach(slug => {
      const axis = axes.find(item => item.slug === slug);
      if (!axis) return;
      const marker = document.createElement('span');
      marker.textContent = (axis.slug || '').slice(0,1).toUpperCase();
      marker.title = axis.label?.[key] || axis.label?.en || axis.slug || '';
      axisWrap.appendChild(marker);
    });

    const count = document.createElement('small');
    count.className = 'domain-project-count';
    count.textContent = String(linked).padStart(2, '0');
    count.setAttribute('aria-label', key === 'zh' ? `${linked} 个关联项目` : `${linked} linked projects`);

    item.append(number, symbol, title, keywords, axisWrap, count);
    return item;
  }));
}

function captureOriginalContent() {
  zhContent.forEach(([selector]) => {
    const el = document.querySelector(selector);
    if (el && !originalContent.has(selector)) originalContent.set(selector, el.innerHTML);
  });
}
captureOriginalContent();

const localeMeta = {
  en: {
    title: 'Zihan Xu — Xalzeroph',
    description: 'Zihan Xu / Xalzeroph — open-source systems research, mathematical modeling, reliable engineering, and research across intelligent systems.',
    socialDescription: 'Questions become models. Models become code. Reality tests both.',
    twitterDescription: 'Open-source systems research, mathematical modeling, reliable engineering, and work across intelligent systems.',
    ogLocale: 'en_US'
  },
  zh: {
    title: 'Zihan Xu — Xalzeroph',
    description: 'Zihan Xu / Xalzeroph — 开源系统研究、数学建模、可靠工程与智能系统研究。',
    socialDescription: '问题成为模型。模型成为代码。现实检验二者。',
    twitterDescription: '开源系统研究、数学建模、可靠工程，以及跨智能系统的研究与实践。',
    ogLocale: 'zh_CN'
  }
};

function syncInternalLocaleLinks(locale) {
  document.querySelectorAll('a[href^="archive.html"]').forEach(anchor => {
    const raw = anchor.getAttribute('href');
    if (!raw) return;
    const url = new URL(raw, location.href);
    url.searchParams.set('lang', locale === 'zh' ? 'zh' : 'en');
    anchor.setAttribute('href', url.pathname.split('/').pop() + url.search + url.hash);
  });
}

function applyLocalizedMetadata(locale) {
  const key = locale === 'zh' ? 'zh' : 'en';
  const meta = localeMeta[key];
  document.title = meta.title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description);
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', meta.socialDescription);
  document.querySelector('meta[property="og:locale"]')?.setAttribute('content', meta.ogLocale);
  document.querySelector('meta[name="twitter:description"]')?.setAttribute('content', meta.twitterDescription);
}

function applyLanguage(lang) {
  const zh = lang === 'zh';

  const liveName = liveIdentity.name || siteData.profile?.name || '';
  const heroName = document.querySelector('.hero-name');
  if (heroName && liveName) heroName.textContent = liveName;
  root.dataset.lang = zh ? 'zh' : 'en';
  root.lang = zh ? 'zh-CN' : 'en';
  applyLocalizedMetadata(zh ? 'zh' : 'en');
  renderResearchAxes(zh ? 'zh' : 'en');
  renderResearchDomains(zh ? 'zh' : 'en');
  syncFeaturedProjects(zh ? 'zh' : 'en');
  renderLiveNow(zh ? 'zh' : 'en');
  renderProjectDomainMap(zh ? 'zh' : 'en');

  zhContent.forEach(([selector, translated]) => {
    const el = document.querySelector(selector);
    if (!el) return;
    if (zh) el.innerHTML = translated;
    else if (originalContent.has(selector)) el.innerHTML = originalContent.get(selector);
  });

  syncProfileLinks(zh ? 'zh' : 'en');

  const railLabels = zh
    ? { top: '首页', research: '研究', work: '作品', method: '方法', about: '关于' }
    : { top: 'Index', research: 'Research', work: 'Work', method: 'Method', about: 'About' };

  railSections.forEach(section => {
    const key = section.id || 'top';
    section.dataset.railLabel = railLabels[key] || railLabels.top;
  });

  const activeRailKey = railIndex?.textContent || '00';
  const railByIndex = zh
    ? { '00': '首页', '01': '研究', '02': '作品', '03': '方法', '04': '关于' }
    : { '00': 'Index', '01': 'Research', '02': 'Work', '03': 'Method', '04': 'About' };
  if (railLabel) railLabel.textContent = railByIndex[activeRailKey] || railByIndex['00'];

  document.querySelector('.nav')?.setAttribute('aria-label', zh ? '主导航' : 'Primary navigation');
  document.querySelector('.hero-links')?.setAttribute('aria-label', zh ? '个人链接' : 'Profile links');
  document.querySelector('.idea-flow')?.setAttribute('aria-label', zh ? '问题成为模型，模型成为代码，现实检验二者' : 'Questions become models, models become code, reality tests both');
  document.querySelector('.thesis-band')?.setAttribute('aria-label', zh ? '当前关注' : 'Current focus');
  document.querySelector('.project-list')?.setAttribute('aria-label', zh ? '旗舰项目' : 'Flagship projects');
  document.querySelector('.identity-links')?.setAttribute('aria-label', zh ? '身份链接' : 'Identity links');

  document.querySelector('.project[data-project="noetrium"]')?.setAttribute('aria-label', zh ? '在 GitHub 查看 Noetrium' : 'Noetrium on GitHub');
  document.querySelector('.project[data-project="anchorbell"]')?.setAttribute('aria-label', zh ? '在 GitHub 查看 AnchorBell' : 'AnchorBell on GitHub');
  document.querySelector('.project[data-project="charterion"]')?.setAttribute('aria-label', zh ? '在 GitHub 查看 Charterion' : 'Charterion on GitHub');

  paletteOpen?.setAttribute('aria-label', zh ? '打开导航菜单' : 'Open navigation menu');
  paletteClose?.setAttribute('aria-label', zh ? '关闭导航' : 'Close navigation');
  langToggle?.setAttribute('aria-label', zh ? 'Switch to English' : '切换到中文');
  langToggle?.setAttribute('title', zh ? 'Switch to English' : '切换到中文');

  renderHomeHighlights();
  syncInternalLocaleLinks(zh ? 'zh' : 'en');
  applyTheme(root.dataset.theme || 'light');
}

window.addEventListener('xalzeroph:localechange', event => {
  applyLanguage(event.detail?.lang || root.dataset.lang || 'en');
});

langToggle?.addEventListener('click', () => {
  const next = root.dataset.lang === 'zh' ? 'en' : 'zh';
  const change = () => {
    if (window.XALZEROPH_LOCALE) {
      window.XALZEROPH_LOCALE.set(next);
      return;
    }

    root.dataset.lang = next;
    root.lang = next === 'zh' ? 'zh-CN' : 'en';
    try { localStorage.setItem('lang', next); } catch (_) {}
    applyLanguage(next);
  };

  if (document.startViewTransition && !reduceMotion.matches) {
    document.startViewTransition(change);
  } else {
    change();
  }
});

function renderProjectDomainMap(lang) {
  const rootEl = document.querySelector('#projectDomainMap');
  if (!rootEl) return;

  const key = lang === 'zh' ? 'zh' : 'en';
  const domains = Array.isArray(siteData.researchDomains) ? siteData.researchDomains : [];
  const projects = (Array.isArray(siteData.projects) ? siteData.projects : []).filter(project => project.featured);

  rootEl.style.setProperty('--domain-count', Math.max(1, domains.length));
  rootEl.replaceChildren();

  const viewport = document.createElement('div');
  viewport.className = 'project-domain-map-viewport';
  viewport.setAttribute('role', 'table');
  viewport.setAttribute('aria-label', key === 'zh' ? '旗舰项目与研究领域对应关系' : 'Flagship projects by research domain');

  const head = document.createElement('div');
  head.className = 'project-domain-map-head';
  head.setAttribute('role', 'row');

  const corner = document.createElement('div');
  corner.className = 'map-corner';
  corner.setAttribute('role', 'columnheader');
  corner.innerHTML = key === 'zh'
    ? '<span>项目</span><b>研究版图</b>'
    : '<span>Projects</span><b>Research map</b>';
  head.appendChild(corner);

  domains.forEach((domain, index) => {
    const a = document.createElement('a');
    a.className = 'map-domain-head';
    a.dataset.domain = domain.slug || '';
    a.href = `archive.html?domain=${encodeURIComponent(domain.slug || '')}#projects`;
    a.setAttribute('role', 'columnheader');
    a.setAttribute('aria-label', domain.title?.[key] || domain.title?.en || domain.slug || '');
    const n = document.createElement('span');
    n.textContent = String(index + 1).padStart(2, '0');
    const b = document.createElement('b');
    b.textContent = domain.short?.[key] || domain.short?.en || domain.title?.[key] || domain.title?.en || '';
    a.append(n, b);
    head.appendChild(a);
  });

  viewport.appendChild(head);

  const body = document.createElement('div');
  body.className = 'project-domain-map-body';
  body.setAttribute('role', 'rowgroup');

  projects.forEach((project, projectIndex) => {
    const row = document.createElement('div');
    row.className = 'project-domain-map-row';
    row.dataset.project = project.slug || '';
    row.setAttribute('role', 'row');

    const label = document.createElement('a');
    label.className = 'map-project-label';
    label.href = project.url || '#';
    label.setAttribute('role', 'rowheader');
    const meta = document.createElement('span');
    meta.textContent = `${String(projectIndex + 1).padStart(2,'0')} / ${project.code || ''}`;
    const name = document.createElement('b');
    name.textContent = project.title || '';
    label.append(meta, name);
    row.appendChild(label);

    domains.forEach(domain => {
      const linked = (project.domains || []).includes(domain.slug);
      const cell = document.createElement('span');
      cell.className = `map-cell${linked ? ' is-linked' : ''}`;
      cell.dataset.domain = domain.slug || '';
      cell.setAttribute('role', 'cell');
      cell.setAttribute('aria-label', `${project.title || ''} — ${domain.title?.[key] || domain.title?.en || domain.slug || ''}: ${linked ? (key === 'zh' ? '关联' : 'linked') : (key === 'zh' ? '未关联' : 'not linked')}`);
      const dot = document.createElement('i');
      cell.appendChild(dot);
      row.appendChild(cell);
    });

    body.appendChild(row);
  });

  viewport.appendChild(body);
  rootEl.appendChild(viewport);
}

function syncProfileLinks(lang) {
  const key = lang === 'zh' ? 'zh' : 'en';
  const links = resolvedProfileLinks();

  document.querySelectorAll('[data-profile-link]').forEach(anchor => {
    const link = links.find(item => item.slug === anchor.dataset.profileLink);
    if (!link) return;
    anchor.href = link.url;
    if (link.rel) anchor.rel = link.rel;
    else anchor.removeAttribute('rel');
    anchor.innerHTML = `${link.label?.[key] || link.label?.en || link.slug} <span>↗</span>`;
  });

  const extra = document.querySelector('#identityLinksExtra');
  if (extra) {
    const represented = new Set(
      [...document.querySelectorAll('.identity-links [data-profile-link]')]
        .map(anchor => anchor.dataset.profileLink)
        .filter(Boolean)
    );

    const additional = links.filter(link => link.about && !represented.has(link.slug));
    extra.replaceChildren(...additional.map(link => {
      const anchor = document.createElement('a');
      anchor.href = link.url;
      anchor.dataset.profileLink = link.slug;
      if (link.rel) anchor.rel = link.rel;
      anchor.innerHTML = `${link.label?.[key] || link.label?.en || link.slug} <span>↗</span>`;
      return anchor;
    }));
  }
}

function renderLiveNow(lang) {
  const rootEl = document.querySelector('#liveNow');
  if (!rootEl) return 0;

  const zh = lang === 'zh';
  const canonicalNow = liveData.now || {};
  const definitions = [
    {
      key: 'building',
      label: zh ? '构建' : 'Building',
      item: canonicalNow.building,
      title: item => item.repository || '',
      date: item => item.pushedAt || '',
      meta: item => [item.language || '', Number(item.stars || 0) > 0 ? Number(item.stars) + ' ★' : '']
        .filter(Boolean)
        .join(' · ')
    },
    {
      key: 'shipping',
      label: zh ? '发布' : 'Shipping',
      item: canonicalNow.shipping,
      title: item => [item.repository, item.tag || item.name].filter(Boolean).join(' · '),
      date: item => item.publishedAt || '',
      meta: item => item.prerelease ? (zh ? '预发布' : 'prerelease') : ''
    },
    {
      key: 'contributing',
      label: zh ? '协作' : 'Contributing',
      item: canonicalNow.contributing,
      title: item => item.repository + (item.number ? ' #' + item.number : ''),
      date: item => item.occurredAt || '',
      meta: item => item.state || ''
    }
  ];

  const lanes = definitions
    .filter(entry => entry.item?.url)
    .map(entry => {
      const a = document.createElement('a');
      a.className = 'live-now-item';
      a.dataset.nowLane = entry.key;
      a.href = entry.item.url;

      const label = document.createElement('span');
      label.className = 'live-now-label';
      label.textContent = entry.label;

      const title = document.createElement('b');
      title.textContent = entry.title(entry.item);

      const detail = document.createElement('small');
      const date = String(entry.date(entry.item) || '').slice(0, 10);
      const meta = entry.meta(entry.item);
      detail.textContent = [meta, date].filter(Boolean).join(' · ');

      a.append(label, title, detail);
      return a;
    });

  rootEl.hidden = lanes.length === 0;
  rootEl.replaceChildren(...lanes);
  rootEl.setAttribute('aria-label', zh ? '当前工作状态' : 'Live work state');
  return lanes.length;
}

function syncFeaturedProjects(lang) {
  const key = lang === 'zh' ? 'zh' : 'en';
  const projects = Array.isArray(siteData.projects) ? siteData.projects : [];

  projects.filter(project => project.featured).forEach(project => {
    const el = document.querySelector(`.project[data-project="${project.slug}"]`);
    if (!el) return;

    const liveRepo =
      liveRepositories.get(String(project.title || '').toLowerCase()) ||
      liveRepositories.get(String(project.slug || '').toLowerCase());
    const resolvedUrl = liveRepo?.url || project.url;
    if (resolvedUrl) el.href = resolvedUrl;
    if (liveRepo) {
      el.dataset.liveLanguage = liveRepo.language || '';
      el.dataset.liveStars = String(liveRepo.stars || 0);
      el.dataset.liveForks = String(liveRepo.forks || 0);
      el.dataset.livePushedAt = liveRepo.pushedAt || '';
    }

    const code = el.querySelector('.project-code');
    if (code) {
      const index = String(projects.filter(p => p.featured).findIndex(p => p.slug === project.slug) + 1).padStart(2,'0');
      code.innerHTML = `<b>${index}</b><i> / ${project.code || project.slug.slice(0,3).toUpperCase()}</i>`;
    }

    const type = el.querySelector('.project-meta > span:last-child');
    if (type) type.textContent = project.label?.[key] || project.label?.en || '';

    const state = el.querySelector('.project-state');
    if (state) state.textContent = project.state?.[key] || project.state?.en || '';

    const title = el.querySelector('.project-main h3');
    if (title) title.textContent = project.title || '';

    const description = el.querySelector('.project-main > p');
    if (description) description.textContent = project.description?.[key] || project.description?.en || '';

    let liveMeta = el.querySelector('.project-live-meta');
    if (liveRepo) {
      if (!liveMeta) {
        liveMeta = document.createElement('div');
        liveMeta.className = 'project-live-meta';
        const tagsHost = el.querySelector('.project-tags');
        if (tagsHost) tagsHost.before(liveMeta);
        else el.querySelector('.project-main')?.appendChild(liveMeta);
      }
      const pushed = String(liveRepo.pushedAt || '').slice(0, 10);
      liveMeta.textContent = [
        liveRepo.language || '',
        Number(liveRepo.stars || 0) > 0 ? Number(liveRepo.stars) + ' ★' : '',
        Number(liveRepo.forks || 0) > 0 ? Number(liveRepo.forks) + ' F' : '',
        pushed ? (key === 'zh' ? '更新 ' : 'updated ') + pushed : ''
      ].filter(Boolean).join(' · ');
      liveMeta.hidden = false;
    } else if (liveMeta) {
      liveMeta.hidden = true;
    }

    const tags = el.querySelector('.project-tags');
    if (tags) {
      const values = project.tags?.[key] || project.tags?.en || [];
      tags.replaceChildren(...values.map(value => {
        const span = document.createElement('span');
        span.textContent = value;
        return span;
      }));
    }
  });
}

function renderHomeHighlights() {
  const section = document.querySelector('#futureHighlights');
  const rootEl = document.querySelector('#homeHighlights');
  if (!section || !rootEl) return;

  const collections = ['experience', 'publications', 'writing', 'talks'];
  const items = collections.flatMap(type =>
    (Array.isArray(siteData[type]) ? siteData[type] : [])
      .filter(item => item && item.featured)
      .map(item => ({ ...item, _type: type }))
  );

  section.hidden = items.length === 0;
  if (!items.length) {
    rootEl.replaceChildren();
    return;
  }

  const zh = root.dataset.lang === 'zh';
  const rows = items.map(item => {
    const row = document.createElement(item.url ? 'a' : 'article');
    row.className = 'highlight-row';
    if (item.url) row.href = item.url;

    const meta = document.createElement('span');
    meta.className = 'highlight-row-meta';
    meta.textContent = item.period || item.year || item.date || item._type;

    const main = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.textContent = typeof item.title === 'object'
      ? (item.title[zh ? 'zh' : 'en'] || item.title.en || '')
      : (item.title || '');
    main.appendChild(h3);

    const desc = typeof item.description === 'object'
      ? (item.description[zh ? 'zh' : 'en'] || item.description.en || '')
      : item.description;
    if (desc) {
      const p = document.createElement('p');
      p.textContent = desc;
      main.appendChild(p);
    }

    const arrow = document.createElement('span');
    arrow.className = 'highlight-row-arrow';
    arrow.textContent = item.url ? '↗' : '';

    row.append(meta, main, arrow);
    return row;
  });

  rootEl.replaceChildren(...rows);
}

const archiveProjectCount = document.querySelector('#archiveProjectCount');
const archiveDomainCount = document.querySelector('#archiveDomainCount');
if (archiveProjectCount && Array.isArray(siteData.projects)) {
  archiveProjectCount.textContent = String(siteData.projects.length).padStart(2, '0');
}
if (archiveDomainCount && Array.isArray(siteData.researchDomains)) {
  archiveDomainCount.textContent = String(siteData.researchDomains.length).padStart(2, '0');
}

renderHomeHighlights();

applyLanguage(root.dataset.lang || 'en');
