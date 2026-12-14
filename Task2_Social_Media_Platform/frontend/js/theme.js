const THEME_STORAGE_KEY = 'socialconnect_theme';

export function getTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'dark' || saved === 'light') {
    return saved;
  }
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function applyTheme(theme) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', normalized);
  localStorage.setItem(THEME_STORAGE_KEY, normalized);

  document.querySelectorAll('[data-theme-label]').forEach((el) => {
    el.textContent = normalized === 'dark' ? 'Dark Mode' : 'Light Mode';
  });

  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    const iconName = normalized === 'dark' ? 'sun' : 'moon';
    const iconEl = btn.querySelector('i[data-lucide], svg');
    if (iconEl) {
      const replacement = document.createElement('i');
      replacement.setAttribute('data-lucide', iconName);
      iconEl.replaceWith(replacement);
    }
    btn.setAttribute(
      'aria-label',
      normalized === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
    );
    btn.setAttribute(
      'title',
      normalized === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
    );
  });

  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

export function toggleTheme() {
  const next = getTheme() === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}

export function initTheme() {
  applyTheme(getTheme());
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    if (!btn.dataset.themeBound) {
      btn.dataset.themeBound = 'true';
      btn.addEventListener('click', () => {
        toggleTheme();
      });
    }
  });
}

initTheme();
