const root = document.documentElement;
const body = document.body;
const themeToggle = document.querySelector('#themeToggle');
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
  root.dataset.theme = dark ? 'dark' : 'light';
  themeToggle?.setAttribute('aria-pressed', String(dark));
  themeToggle?.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
  themeColor?.setAttribute('content', dark ? '#0b0c0d' : '#f2f0ea');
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
