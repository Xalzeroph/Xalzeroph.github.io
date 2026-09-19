const root = document.documentElement;
const siteData = window.XALZEROPH_DATA || {};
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
  ['.domain-agent b', '智能体系统'],
  ['.domain-agent em', '自主性 · 工具 · 多智能体'],
  ['.domain-quant b', '量化系统'],
  ['.domain-quant em', '市场 · 随机系统 · 风险'],
  ['.domain-embodied b', '具身智能'],
  ['.domain-embodied em', '感知 · 行动 · 世界'],
  ['.domain-multimodal b', '多模态智能'],
  ['.domain-multimodal em', '视觉 · 语言 · 交互'],
  ['.domain-memory b', '记忆与自进化'],
  ['.domain-memory em', '经验 · 适应 · 学习'],
  ['.domain-science b', '科研基础设施'],
  ['.domain-science em', '实验 · 证据 · 可复现性'],
  ['.node-model b', '系统'],
  ['.node-memory b', '模型'],
  ['.node-world b', '智能'],
  ['.node-evidence b', '工程'],

  ['.research-axis:nth-child(1) .axis-title > span', '系统'],
  ['.research-axis:nth-child(1) .axis-title h3', '开源系统研究'],
  ['.research-axis:nth-child(1) .axis-summary', '研究复杂系统的架构与基础设施，让结构显式、可检查、可复用。'],
  ['.research-axis:nth-child(1) .axis-question', '<span>问题</span>系统应如何组织，才能让新想法持续保持易于验证？'],

  ['.research-axis:nth-child(2) .axis-title > span', '建模'],
  ['.research-axis:nth-child(2) .axis-title h3', '数学建模'],
  ['.research-axis:nth-child(2) .axis-summary', '把真实过程转化为显式假设、变量、约束与可测量的动态。'],
  ['.research-axis:nth-child(2) .axis-question', '<span>问题</span>什么是仍能保留关键结构的最小模型？'],

  ['.research-axis:nth-child(3) .axis-title > span', '智能'],
  ['.research-axis:nth-child(3) .axis-title h3', '智能系统'],
  ['.research-axis:nth-child(3) .axis-summary', '涵盖智能体、记忆、多模态、具身与变化环境中的自适应行为。'],
  ['.research-axis:nth-child(3) .axis-question', '<span>问题</span>智能行为如何保持自适应，同时不变得不可解释？'],

  ['.research-axis:nth-child(4) .axis-title > span', '工程'],
  ['.research-axis:nth-child(4) .axis-title h3', '可靠工程'],
  ['.research-axis:nth-child(4) .axis-summary', '关注可复现性、测试、可观测性、恢复与真实系统的运行纪律。'],
  ['.research-axis:nth-child(4) .axis-question', '<span>问题</span>高强度系统如何在真实约束下仍然保持可信？']',

  ['#research .research-card:nth-child(1) .card-tag', '系统'],
  ['#research .research-card:nth-child(1) h3', '开源系统研究'],
  ['#research .research-card:nth-child(1) > p:not(.research-question)', '研究复杂系统的架构与基础设施，让结构显式、可检查、可复用。'],
  ['#research .research-card:nth-child(1) .research-question', '<span>问题</span>系统应如何组织，才能让新想法持续保持易于验证？'],

  ['#research .research-card:nth-child(2) .card-tag', '建模'],
  ['#research .research-card:nth-child(2) h3', '数学建模'],
  ['#research .research-card:nth-child(2) > p:not(.research-question)', '把真实过程转化为显式假设、变量、约束与可测量的动态。'],
  ['#research .research-card:nth-child(2) .research-question', '<span>问题</span>什么是仍能保留关键结构的最小模型？'],

  ['#research .research-card:nth-child(3) .card-tag', '智能'],
  ['#research .research-card:nth-child(3) h3', '智能系统'],
  ['#research .research-card:nth-child(3) > p:not(.research-question)', '涵盖智能体、记忆、多模态、具身与变化环境中的自适应行为。'],
  ['#research .research-card:nth-child(3) .research-question', '<span>问题</span>智能行为如何保持自适应，同时不变得不可解释？'],

  ['#research .research-card:nth-child(4) .card-tag', '工程'],
  ['#research .research-card:nth-child(4) h3', '可靠工程'],
  ['#research .research-card:nth-child(4) > p:not(.research-question)', '关注可复现性、测试、可观测性、恢复与真实系统的运行纪律。'],
  ['#research .research-card:nth-child(4) .research-question', '<span>问题</span>高强度系统如何在真实约束下仍然保持可信？'],

  ['#work .kicker', '代表作品'],
  ['#work-title', '精选系统。<br />不同问题。'],
  ['#work .section-side p', '精选作品横跨科研基础设施、量化系统与多智能体工程。'],
  ['#work .work-links a[href="archive.html"]', '完整档案 <span>↗</span>'],
  ['#work .work-links a[href*="github.com"]', 'GitHub <span>↗</span>'],

  ['.project[data-project="noetrium"] .project-meta > span:last-child', '科研操作系统'],
  ['.project[data-project="noetrium"] .project-state', '开源'],
  ['.project[data-project="noetrium"] .project-main > p', '面向可编程智能体实验的科研操作系统，提供持久身份、回放、恢复与证据能力。'],
  ['.project[data-project="noetrium"] .project-tags', '<span>AI 智能体</span><span>科研系统</span><span>可复现性</span>'],

  ['.project[data-project="anchorbell"] .project-meta > span:last-child', '量化系统'],
  ['.project[data-project="anchorbell"] .project-state', '工程系统'],
  ['.project[data-project="anchorbell"] .project-main > p', 'Rust 优先的量化引擎，面向确定性回放、执行、市场微观结构与自适应风险。'],
  ['.project[data-project="anchorbell"] .project-tags', '<span>Rust</span><span>回放</span><span>执行与风险</span>'],

  ['.project[data-project="charterion"] .project-meta > span:last-child', '智能体控制平面'],
  ['.project[data-project="charterion"] .project-state', '开源'],
  ['.project[data-project="charterion"] .project-main > p', '本地优先的多智能体工程控制平面，提供持久角色、隔离工作与独立审查。'],
  ['.project[data-project="charterion"] .project-tags', '<span>多智能体</span><span>工程控制</span><span>本地优先</span>'],

  ['#method .kicker', '方法'],
  ['#method-title', '把问题本身<br />写进系统。'],
  ['#method .section-deck', '让假设足够显式，使软件、实验和证据可以彼此冲突。'],
  ['#method .principle:nth-child(1) .principle-key', '结构'],
  ['#method .principle:nth-child(1) h3', '组合'],
  ['#method .principle:nth-child(1) p', '把应该变化的部分，与应该保持可靠的基础设施分开。'],
  ['#method .principle:nth-child(2) .principle-key', '信号'],
  ['#method .principle:nth-child(2) h3', '测量'],
  ['#method .principle:nth-child(2) p', '把行为转化为可观测状态与受控比较。'],
  ['#method .principle:nth-child(3) .principle-key', '证据'],
  ['#method .principle:nth-child(3) h3', '验证'],
  ['#method .principle:nth-child(3) p', '保留来源与证据，让结果能够被质疑和验证。'],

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
  ['.archive-metrics span:nth-child(2) i', '研究方向'],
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

function renderResearchDomains(lang) {
  const rootEl = document.querySelector('#researchDomains');
  const domains = Array.isArray(siteData.researchDomains) ? siteData.researchDomains : [];
  if (!rootEl) return;

  const key = lang === 'zh' ? 'zh' : 'en';
  rootEl.replaceChildren(...domains.map((domain, index) => {
    const item = document.createElement('span');
    item.className = `domain domain-${domain.slug || 'field'}`;
    item.dataset.domain = domain.slug || 'field';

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

    item.append(number, symbol, title, keywords);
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

function applyLanguage(lang) {
  const zh = lang === 'zh';
  root.dataset.lang = zh ? 'zh' : 'en';
  root.lang = zh ? 'zh-CN' : 'en';
  renderResearchDomains(zh ? 'zh' : 'en');

  zhContent.forEach(([selector, translated]) => {
    const el = document.querySelector(selector);
    if (!el) return;
    if (zh) el.innerHTML = translated;
    else if (originalContent.has(selector)) el.innerHTML = originalContent.get(selector);
  });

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
  applyTheme(root.dataset.theme || 'light');
}

langToggle?.addEventListener('click', () => {
  const next = root.dataset.lang === 'zh' ? 'en' : 'zh';
  const change = () => applyLanguage(next);

  if (document.startViewTransition && !reduceMotion.matches) {
    document.startViewTransition(change);
  } else {
    change();
  }

  try { localStorage.setItem('lang', next); } catch (_) {}
});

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
if (archiveProjectCount && Array.isArray(siteData.projects)) {
  archiveProjectCount.textContent = String(siteData.projects.length).padStart(2, '0');
}

renderHomeHighlights();

applyLanguage(root.dataset.lang || 'en');
