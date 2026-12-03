(() => {
  const root = document.documentElement;
  const data = window.XALZEROPH_DATA || {};
  const liveData = window.XALZEROPH_LIVE || {};
  const liveRepositoryList = (liveData.repositories?.inventory || liveData.repositories?.source || [])
    .filter(repo => repo?.name && repo?.url)
    .sort((a, b) =>
      Date.parse(b.pushedAt || 0) - Date.parse(a.pushedAt || 0) ||
      Number(b.stars || 0) - Number(a.stars || 0) ||
      String(a.name).localeCompare(String(b.name))
    );

  const liveRepositories = new Map(
    liveRepositoryList.map(repo => [String(repo.name || '').toLowerCase(), repo])
  );

  const projects = (Array.isArray(data.projects) ? data.projects : []).map(project => {
    const liveRepo =
      liveRepositories.get(String(project.title || '').toLowerCase()) ||
      liveRepositories.get(String(project.slug || '').toLowerCase());
    return liveRepo
      ? {
          ...project,
          url: liveRepo.url || project.url,
          live: {
            language: liveRepo.language || '',
            stars: Number(liveRepo.stars || 0),
            forks: Number(liveRepo.forks || 0),
            pushedAt: liveRepo.pushedAt || ''
          }
        }
      : project;
  });

  const publicationSlug = work => {
    const seed = work?.doi || work?.url || work?.title || '';
    return String(seed)
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'orcid-work';
  };

  const livePublications = (Array.isArray(liveData.publications) ? liveData.publications : [])
    .filter(work => work?.title)
    .map(work => ({
      slug: publicationSlug(work),
      date: work.date || '',
      year: work.year || '',
      title: { en: work.title, zh: work.title },
      venue: work.journal
        ? { en: work.journal, zh: work.journal }
        : undefined,
      meta: work.type
        ? { en: work.type, zh: work.type }
        : undefined,
      tags: {
        en: [work.type, work.doi ? 'DOI' : 'ORCID'].filter(Boolean),
        zh: [work.type, work.doi ? 'DOI' : 'ORCID'].filter(Boolean)
      },
      url: work.url || (work.doi ? 'https://doi.org/' + work.doi : '')
    }));

  const collectionItems = name => {
    const curated = Array.isArray(data[name]) ? data[name] : [];
    if (name !== 'publications') return curated;

    const seen = new Set(
      curated.map(item => String(item.doi || item.url || item.slug || item.title?.en || item.title || '').toLowerCase())
    );
    const extra = livePublications.filter(item => {
      const key = String(item.url || item.slug || item.title?.en || '').toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return [...curated, ...extra];
  };

  const researchDomains = Array.isArray(data.researchDomains) ? data.researchDomains : [];
  const researchAxes = Array.isArray(data.researchAxes) ? data.researchAxes : [];
  const themeButton = document.querySelector('#archiveTheme');
  const langButton = document.querySelector('#archiveLang');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const search = document.querySelector('#archiveSearch');
  const projectRoot = document.querySelector('#archiveProjects');
  const repositoryRoot = document.querySelector('#archiveRepositories');
  const repositorySection = document.querySelector('[data-live-section="repositories"]');
  const repositoryCount = document.querySelector('#repositoryCount');
  const repositoryNav = document.querySelector('[data-archive-nav="repositories"]');
  const empty = document.querySelector('#archiveEmpty');
  const status = document.querySelector('#archiveStatus');
  const filtersRoot = document.querySelector('#archiveFilters');
  let filters = [...document.querySelectorAll('[data-filter]')];
  const categoryLabels = data.projectCategories || {};
  const progress = document.querySelector('#archiveProgress');
  const header = document.querySelector('#archiveHeader');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const strings = {
    en: {
      home: 'Home', domains: 'Domains', projects: 'Projects', repositories: 'Repositories', experience: 'Experience', publications: 'Publications',
      writing: 'Writing', talks: 'Talks', archive: 'Archive', longView: 'The long view.',
      archiveDeck: 'Projects, research, writing, talks, and experience — one growing index.',
      searchLabel: 'Search archive', searchPlaceholder: 'Search archive…', all: 'All',
      research: 'Research', systems: 'Systems', quant: 'Quant', researchMap: 'Research map.', builtSystems: 'Built systems.',
      repositoryIndex: 'Public repository index.', trajectory: 'Trajectory.', publishedWork: 'Published work.', notesEssays: 'Notes & essays.',
      speaking: 'Speaking.', noResults: 'No matching items.',
      growthModel: 'Curated home · Growing archive · Structured data', backHome: 'Back home',
      useLight: 'Use light theme', useDark: 'Use dark theme', toChinese: '切换到中文'
    },
    zh: {
      home: '首页', domains: '研究领域', projects: '项目', repositories: '源码仓库', experience: '经历', publications: '论文',
      writing: '写作', talks: '演讲', archive: '档案', longView: '长期视野。',
      archiveDeck: '项目、研究、写作、演讲与经历——一个持续生长的个人索引。',
      searchLabel: '搜索档案', searchPlaceholder: '搜索档案…', all: '全部',
      research: '研究', systems: '系统', quant: '量化', researchMap: '研究版图。', builtSystems: '构建的系统。',
      repositoryIndex: '公开仓库索引。', trajectory: '轨迹。', publishedWork: '公开成果。', notesEssays: '笔记与文章。',
      speaking: '演讲。', noResults: '没有匹配内容。',
      growthModel: '精选首页 · 生长档案 · 结构化数据', backHome: '返回首页',
      useLight: '切换到浅色模式', useDark: '切换到深色模式', toEnglish: 'Switch to English'
    }
  };

  const initialParams = new URLSearchParams(location.search);
  let activeFilter = initialParams.get('category') || 'all';
  let activeDomain = initialParams.get('domain') || '';
  if (activeDomain && !researchDomains.some(domain => domain.slug === activeDomain)) activeDomain = '';
  if (search && initialParams.get('q')) search.value = initialParams.get('q');

  function lang() { return root.dataset.lang === 'zh' ? 'zh' : 'en'; }
  function t(key) { return strings[lang()][key] || strings.en[key] || key; }

  function applyTheme(theme) {
    const dark = theme === 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    themeButton?.setAttribute('aria-pressed', String(dark));
    themeButton?.setAttribute('aria-label', dark ? t('useLight') : t('useDark'));
    themeColor?.setAttribute('content', dark ? '#000000' : '#ffffff');
  }

  const localeMeta = {
    en: {
      title: 'Archive — Zihan Xu / Xalzeroph',
      description: 'The growing archive of Zihan Xu / Xalzeroph — projects, research, writing, talks, and experience.',
      socialDescription: 'Projects, research, writing, talks, and experience — one growing index.',
      ogLocale: 'en_US'
    },
    zh: {
      title: '档案 — Zihan Xu / Xalzeroph',
      description: 'Zihan Xu / Xalzeroph 的持续生长档案——项目、研究、写作、演讲与经历。',
      socialDescription: '项目、研究、写作、演讲与经历——一个持续生长的个人索引。',
      ogLocale: 'zh_CN'
    }
  };

  function syncInternalLocaleLinks(locale) {
    document.querySelectorAll('a[href^="index.html"]').forEach(anchor => {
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
  }

  function applyLanguage(next) {
    root.dataset.lang = next === 'zh' ? 'zh' : 'en';
    root.lang = next === 'zh' ? 'zh-CN' : 'en';
    applyLocalizedMetadata(next === 'zh' ? 'zh' : 'en');
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      if (strings[lang()][key]) el.textContent = strings[lang()][key];
    });
    search?.setAttribute('placeholder', t('searchPlaceholder'));
    langButton?.setAttribute('aria-label', lang() === 'zh' ? strings.zh.toEnglish : strings.en.toChinese);
    applyTheme(root.dataset.theme || 'light');
    rebuildFilters();
    renderAll();
    syncInternalLocaleLinks(next === 'zh' ? 'zh' : 'en');
  }

  function createDomain(domain, index) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'domain archive-domain';
    item.dataset.domain = domain.slug || 'field';
    item.classList.toggle('is-active', activeDomain === domain.slug);
    item.setAttribute('aria-pressed', String(activeDomain === domain.slug));
    item.setAttribute('aria-controls', 'archiveProjects');
    item.setAttribute('aria-pressed', String(activeDomain === domain.slug));
    item.setAttribute('aria-controls', 'archiveProjects');

    const number = document.createElement('i');
    number.textContent = String(index + 1).padStart(2, '0');

    const symbol = document.createElement('span');
    symbol.className = 'domain-symbol';
    symbol.setAttribute('aria-hidden', 'true');
    symbol.appendChild(document.createElement('i'));

    const title = document.createElement('b');
    title.textContent = domain.title?.[lang()] || domain.title?.en || domain.slug || '';

    const keywords = document.createElement('em');
    keywords.textContent = domain.keywords?.[lang()] || domain.keywords?.en || '';

    const axisWrap = document.createElement('span');
    axisWrap.className = 'domain-axes';
    (domain.axes || []).forEach(slug => {
      const axis = researchAxes.find(item => item.slug === slug);
      if (!axis) return;
      const marker = document.createElement('span');
      marker.textContent = (axis.slug || '').slice(0,1).toUpperCase();
      marker.title = axis.label?.[lang()] || axis.label?.en || axis.slug || '';
      axisWrap.appendChild(marker);
    });

    const count = document.createElement('small');
    const linked = projects.filter(project => (project.domains || []).includes(domain.slug)).length;
    count.className = 'domain-project-count';
    count.textContent = String(linked).padStart(2, '0');

    item.append(number, symbol, title, keywords, axisWrap, count);
    return item;
  }

  function renderDomains() {
    const rootEl = document.querySelector('#archiveDomains');
    if (!rootEl) return 0;
    const visible = researchDomains.filter(matchesQuery);
    rootEl.replaceChildren(...visible.map((domain, index) => createDomain(domain, index)));
    const count = document.querySelector('#domainCount');
    if (count) count.textContent = String(researchDomains.length).padStart(2, '0');
    const section = document.querySelector('#domains');
    if (section) section.hidden = Boolean(query()) && visible.length === 0;
    return visible.length;
  }

  document.querySelector('#archiveDomains')?.addEventListener('click', event => {
    const button = event.target.closest('.archive-domain[data-domain]');
    if (!button) return;
    const slug = button.dataset.domain || '';
    activeDomain = activeDomain === slug ? '' : slug;

    activeFilter = 'all';
    syncUrlState();
    filters.forEach(btn => {
      const active = btn.dataset.filter === 'all';
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    renderAll();
    document.querySelector('#projects')?.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  });

  function createProject(project, index) {
    const a = document.createElement('a');
    a.className = 'archive-project';
    a.href = project.url;
    a.dataset.category = project.category || 'systems';
    const label = project.label?.[lang()] || project.label?.en || '';
    const description = project.description?.[lang()] || project.description?.en || '';
    const tags = project.tags?.[lang()] || project.tags?.en || [];

    const n = document.createElement('span');
    n.className = 'archive-project-index';
    n.textContent = String(index + 1).padStart(2, '0');

    const title = document.createElement('div');
    title.className = 'archive-project-title';
    const h3 = document.createElement('h3');
    h3.textContent = project.title;
    const type = document.createElement('span');
    type.textContent = label;
    title.append(h3, type);

    const domainList = document.createElement('div');
    domainList.className = 'archive-project-domain-list';
    (project.domains || []).forEach(slug => {
      const domain = researchDomains.find(item => item.slug === slug);
      if (!domain) return;
      const chip = document.createElement('span');
      chip.textContent = domain.title?.[lang()] || domain.title?.en || slug;
      domainList.appendChild(chip);
    });
    if (domainList.childElementCount) title.appendChild(domainList);

    const p = document.createElement('p');
    p.textContent = description;

    const tagWrap = document.createElement('div');
    tagWrap.className = 'archive-project-tags';
    tags.forEach(tag => {
      const span = document.createElement('span');
      span.textContent = tag;
      tagWrap.appendChild(span);
    });

    a.append(n, title, p, tagWrap);
    return a;
  }

  function query() {
    return (search?.value || '').trim().toLowerCase();
  }

  function syncUrlState() {
    const url = new URL(location.href);
    const q = (search?.value || '').trim();

    if (q) url.searchParams.set('q', q);
    else url.searchParams.delete('q');

    if (activeDomain) url.searchParams.set('domain', activeDomain);
    else url.searchParams.delete('domain');

    if (activeFilter !== 'all') url.searchParams.set('category', activeFilter);
    else url.searchParams.delete('category');

    history.replaceState(null, '', url);
  }

  function matchesQuery(value) {
    const q = query();
    if (!q) return true;
    return JSON.stringify(value).toLowerCase().includes(q);
  }

  function renderProjects() {
    if (!projectRoot) return 0;
    const q = query();
    const visible = projects.filter(project => {
      const matchesFilter = activeFilter === 'all' || project.category === activeFilter;
      const haystack = [
        project.title,
        project.label?.en, project.label?.zh,
        project.description?.en, project.description?.zh,
        ...(project.tags?.en || []), ...(project.tags?.zh || []),
        ...(project.domains || []),
        ...(project.domains || []).flatMap(slug => {
          const domain = researchDomains.find(item => item.slug === slug);
          return [domain?.title?.en, domain?.title?.zh];
        })
      ].filter(Boolean).join(' ').toLowerCase();
      const matchesDomain = !activeDomain || (project.domains || []).includes(activeDomain);
      return matchesFilter && matchesDomain && (!q || haystack.includes(q));
    });

    projectRoot.replaceChildren(...visible.map((project, index) => createProject(project, index)));
    document.querySelector('#projectCount').textContent = String(projects.length).padStart(2, '0');
    return visible.length;
  }

  function createLiveRepository(repo, index) {
    const row = document.createElement('a');
    row.className = 'archive-row archive-live-repository';
    row.dataset.repositoryClass=repo.repositoryClass||'original';
    row.href = repo.url;

    const pushed = String(repo.pushedAt || '').slice(0, 10);
    const meta = document.createElement('span');
    meta.className = 'archive-row-meta';
    meta.textContent = pushed || String(index + 1).padStart(2, '0');

    const main = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.textContent = repo.name || '';

    const context = document.createElement('span');
    context.className = 'archive-row-context';
    const cls=repo.repositoryClass||'original';
    const classLabel=lang()==='zh'?({original:'原创',forked:'派生',infrastructure:'基础设施'}[cls]):({original:'Original',forked:'Forked',infrastructure:'Infrastructure'}[cls]);
    context.textContent = [
      classLabel,
      repo.upstream?.name ? (lang()==='zh'?'派生自 ':'Forked from ')+repo.upstream.name:'',
      repo.language || '',
      Number(repo.stars || 0) > 0 ? Number(repo.stars || 0) + ' ★' : '',
      Number(repo.forks || 0) > 0 ? Number(repo.forks || 0) + ' F' : ''
    ].filter(Boolean).join(' · ');
    main.append(h3, context);

    if (repo.description) {
      const p = document.createElement('p');
      p.textContent = repo.description;
      main.appendChild(p);
    }

    const topics = Array.isArray(repo.topics) ? repo.topics.slice(0, 8) : [];
    if (topics.length) {
      const tags = document.createElement('div');
      tags.className = 'archive-row-tags';
      tags.replaceChildren(...topics.map(value => {
        const span = document.createElement('span');
        span.textContent = value;
        return span;
      }));
      main.appendChild(tags);
    }

    const arrow = document.createElement('span');
    arrow.className = 'archive-row-arrow';
    arrow.textContent = '↗';

    row.append(meta, main, arrow);
    return row;
  }

  function renderLiveRepositories() {
    if (!repositoryRoot || !repositorySection) return 0;

    const projectNarrowing = Boolean(activeDomain) || activeFilter !== 'all';
    if (projectNarrowing || !liveRepositoryList.length) {
      repositorySection.hidden = true;
      if (repositoryNav) repositoryNav.hidden = true;
      repositoryRoot.replaceChildren();
      if (repositoryCount) repositoryCount.textContent = String(liveRepositoryList.length).padStart(2, '0');
      return 0;
    }

    const q = query();
    const visible = liveRepositoryList.filter(repo => {
      if (!q) return true;
      const haystack = [
        repo.name,
        repo.fullName,
        repo.description,
        repo.language,
        repo.license,
        repo.repositoryClass,
        repo.upstream?.name,
        ...(repo.topics || [])
      ].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(q);
    });

    repositorySection.hidden = visible.length === 0;
    if (repositoryNav) repositoryNav.hidden = visible.length === 0;
    if (repositoryCount) repositoryCount.textContent = String(liveRepositoryList.length).padStart(2, '0');
    repositoryRoot.replaceChildren(...visible.map((repo, index) => createLiveRepository(repo, index)));
    return visible.length;
  }

  function localizedValue(value) {
    if (value == null) return '';
    if (typeof value === 'object' && !Array.isArray(value)) {
      return value[lang()] || value.en || value.zh || '';
    }
    return String(value);
  }

  function archiveSortValue(item) {
    if (Number.isFinite(Number(item?.sort))) return Number(item.sort);

    const date = Date.parse(item?.date || '');
    if (Number.isFinite(date)) return date;

    const year = Number.parseInt(item?.year, 10);
    if (Number.isFinite(year)) return Date.UTC(year, 0, 1);

    const periodYear = String(item?.period || '').match(/(?:19|20)\d{2}/);
    if (periodYear) return Date.UTC(Number(periodYear[0]), 0, 1);

    return 0;
  }

  function sortedArchiveItems(items) {
    return [...items].sort((a, b) => {
      const delta = archiveSortValue(b) - archiveSortValue(a);
      if (delta) return delta;
      return localizedValue(a?.title).localeCompare(localizedValue(b?.title));
    });
  }

  function renderCollections() {
    let visibleTotal = 0;
    ['experience','publications','writing','talks'].forEach(name => {
      const items = collectionItems(name);
      const section = document.querySelector(`[data-collection="${name}"]`);
      const nav = document.querySelector(`[data-archive-nav="${name}"]`);
      if (!section) return;
      if (nav) nav.hidden = items.length === 0;
      if (!items.length) {
        section.hidden = true;
        return;
      }

      const visibleItems = sortedArchiveItems(items.filter(matchesQuery));
      section.hidden = visibleItems.length === 0;
      visibleTotal += visibleItems.length;

      const count = section.querySelector('[data-count]');
      if (count) count.textContent = String(items.length).padStart(2, '0');
      const rootEl = section.querySelector('[data-render]');
      if (!rootEl) return;
      rootEl.replaceChildren(...visibleItems.map(item => {
        const row = document.createElement(item.url ? 'a' : 'article');
        row.className = 'archive-row';
        if (item.slug) row.id = `${name}-${item.slug}`;
        if (item.url) row.href = item.url;

        const meta = document.createElement('span');
        meta.className = 'archive-row-meta';
        meta.textContent = item.period || item.year || item.date || '';

        const main = document.createElement('div');
        const h3 = document.createElement('h3');
        h3.textContent = localizedValue(item.title);
        main.appendChild(h3);

        const context = localizedValue(item.venue || item.organization || item.role || item.meta);
        if (context) {
          const contextEl = document.createElement('span');
          contextEl.className = 'archive-row-context';
          contextEl.textContent = context;
          main.appendChild(contextEl);
        }

        const description = localizedValue(item.description);
        if (description) {
          const p = document.createElement('p');
          p.textContent = description;
          main.appendChild(p);
        }

        const tagsValue = item.tags?.[lang()] || item.tags?.en || item.tags;
        if (Array.isArray(tagsValue) && tagsValue.length) {
          const tags = document.createElement('div');
          tags.className = 'archive-row-tags';
          tags.replaceChildren(...tagsValue.map(value => {
            const span = document.createElement('span');
            span.textContent = value;
            return span;
          }));
          main.appendChild(tags);
        }

        const arrow = document.createElement('span');
        arrow.className = 'archive-row-arrow';
        arrow.textContent = item.url ? '↗' : '';
        row.append(meta, main, arrow);
        return row;
      }));
    });
    return visibleTotal;
  }

  function renderAll() {
    const domainMatches = renderDomains();
    const projectMatches = renderProjects();
    const repositoryMatches = renderLiveRepositories();
    const collectionMatches = renderCollections();

    if (status) {
      status.textContent = lang() === 'zh'
        ? `当前显示 ${projectMatches} 个策划项目、${repositoryMatches} 个公开仓库、${collectionMatches} 条其他内容。`
        : `Showing ${projectMatches} curated projects, ${repositoryMatches} public repositories, and ${collectionMatches} other items.`;
    }

    if (empty) {
      const projectNarrowing = Boolean(activeDomain) || activeFilter !== 'all';
      if (projectNarrowing) empty.hidden = projectMatches !== 0;
      else if (query()) {
        empty.hidden =
          domainMatches + projectMatches + repositoryMatches + collectionMatches !== 0;
      } else {
        empty.hidden = true;
      }
    }
  }

  function rebuildFilters() {
    if (!filtersRoot) return;
    const categories = [...new Set(projects.map(project => project.category).filter(Boolean))];
    filtersRoot.querySelectorAll('[data-generated-filter]').forEach(node => node.remove());
    categories.forEach(category => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.filter = category;
      button.dataset.generatedFilter = 'true';
      button.textContent = categoryLabels[category]?.[lang()] || categoryLabels[category]?.en || category;
      filtersRoot.appendChild(button);
    });
    filters = [...filtersRoot.querySelectorAll('[data-filter]')];
    if (!filters.some(button => button.dataset.filter === activeFilter)) activeFilter = 'all';
    filters.forEach(button => {
      const active = button.dataset.filter === activeFilter;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-controls', 'archiveProjects');
    });
  }

  filtersRoot?.addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (!button || !filtersRoot.contains(button)) return;
    activeFilter = button.dataset.filter || 'all';
    activeDomain = '';
    syncUrlState();
    filters.forEach(btn => {
      const active = btn === button;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    renderAll();
  });

  search?.addEventListener('input', () => {
    syncUrlState();
    renderAll();
  });
  document.addEventListener('keydown', event => {
    if (event.key === '/' && !event.metaKey && !event.ctrlKey && document.activeElement !== search) {
      event.preventDefault();
      search?.focus();
      return;
    }

    if (event.key === 'Escape' && (query() || activeDomain || activeFilter !== 'all')) {
      if (search) search.value = '';
      activeDomain = '';
      activeFilter = 'all';

      syncUrlState();

      filters.forEach(btn => {
        const active = btn.dataset.filter === 'all';
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      renderAll();
      search?.blur();
    }
  });

  addEventListener('popstate', () => {
    const params = new URLSearchParams(location.search);
    const requestedDomain = params.get('domain') || '';
    activeDomain = researchDomains.some(domain => domain.slug === requestedDomain) ? requestedDomain : '';
    activeFilter = params.get('category') || 'all';
    if (search) search.value = params.get('q') || '';
    rebuildFilters();
    renderAll();
  });

  themeButton?.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    const change = () => applyTheme(next);
    if (document.startViewTransition && !reduceMotion.matches) document.startViewTransition(change);
    else change();
    try { localStorage.setItem('theme', next); } catch (_) {}
  });

  window.addEventListener('xalzeroph:localechange', event => {
    applyLanguage(event.detail?.lang || root.dataset.lang || 'en');
  });

  langButton?.addEventListener('click', () => {
    const next = lang() === 'zh' ? 'en' : 'zh';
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
    if (document.startViewTransition && !reduceMotion.matches) document.startViewTransition(change);
    else change();
  });

  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      progress?.style.setProperty('transform', `scaleX(${Math.min(1, y / max)})`);
      header?.classList.toggle('is-scrolled', y > 28);
      ticking = false;
    });
  }, { passive: true });

  document.querySelector('#archiveYear').textContent = new Date().getFullYear();
  applyTheme(root.dataset.theme || 'light');
  applyLanguage(root.dataset.lang || 'en');
})();
