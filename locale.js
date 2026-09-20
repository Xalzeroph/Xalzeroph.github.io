(() => {
  const root = document.documentElement;
  const STORAGE_KEY = 'lang';

  const normalize = value => {
    const tag = String(value || '').trim().toLowerCase().replaceAll('_', '-');
    if (tag === 'zh' || tag.startsWith('zh-')) return 'zh';
    if (tag === 'en' || tag.startsWith('en-')) return 'en';
    return 'en';
  };

  const readStored = () => {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value === 'zh' || value === 'en' ? value : '';
    } catch (_) {
      return '';
    }
  };

  const browserLanguage = () => {
    const primary = Array.isArray(navigator.languages) && navigator.languages.length
      ? navigator.languages[0]
      : navigator.language;
    return normalize(primary || 'en');
  };

  const rawUrlLanguage = new URLSearchParams(location.search).get('lang') || '';
  const urlLanguageSupported = /^(?:zh|en)(?:[-_]|$)/i.test(rawUrlLanguage);

  let source = 'browser';
  let current = browserLanguage();

  if (urlLanguageSupported) {
    current = normalize(rawUrlLanguage);
    source = 'url';
    try { localStorage.setItem(STORAGE_KEY, current); } catch (_) {}
  } else {
    const stored = readStored();
    if (stored) {
      current = stored;
      source = 'stored';
    }
  }

  const applyRoot = lang => {
    const next = lang === 'zh' ? 'zh' : 'en';
    current = next;
    root.dataset.lang = next;
    root.dataset.langSource = source;
    root.lang = next === 'zh' ? 'zh-CN' : 'en';
    return next;
  };

  const emit = lang => {
    dispatchEvent(new CustomEvent('xalzeroph:localechange', {
      detail: { lang, source }
    }));
  };

  const set = (lang, options = {}) => {
    const {
      persist = true,
      updateUrl = true,
      nextSource = 'manual'
    } = options;
    source = nextSource;
    const next = applyRoot(normalize(lang));

    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, next); } catch (_) {}
    }

    if (updateUrl) {
      const url = new URL(location.href);
      url.searchParams.set('lang', next);
      history.replaceState(history.state, '', url);
    }

    emit(next);
    return next;
  };

  const refreshAutomatic = () => {
    if (source !== 'browser') return current;
    const next = browserLanguage();
    if (next === current) return current;
    applyRoot(next);
    emit(next);
    return next;
  };

  applyRoot(current);
  addEventListener('languagechange', refreshAutomatic);

  window.XALZEROPH_LOCALE = Object.freeze({
    normalize,
    get: () => current,
    source: () => source,
    set,
    browserLanguage,
    refreshAutomatic
  });
})();