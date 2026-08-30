import { fileUrl } from '../api/client';

const FONTS = {
  inter: { google: 'Inter:wght@400;500;600;700', stack: "'Inter', ui-sans-serif, system-ui, sans-serif" },
  poppins: { google: 'Poppins:wght@400;500;600;700', stack: "'Poppins', ui-sans-serif, system-ui, sans-serif" },
  nunito: { google: 'Nunito:wght@400;600;700', stack: "'Nunito', ui-sans-serif, system-ui, sans-serif" },
  merriweather: { google: 'Merriweather:wght@400;700', stack: "'Merriweather', ui-serif, Georgia, serif" },
  'roboto-slab': { google: 'Roboto+Slab:wght@400;600;700', stack: "'Roboto Slab', ui-serif, Georgia, serif" },
};

export const FONT_OPTIONS = [
  { value: 'default', label: 'Par défaut' },
  { value: 'inter', label: 'Inter' },
  { value: 'poppins', label: 'Poppins' },
  { value: 'nunito', label: 'Nunito' },
  { value: 'merriweather', label: 'Merriweather (serif)' },
  { value: 'roboto-slab', label: 'Roboto Slab (serif)' },
];

const injectedFonts = new Set();

function ensureGoogleFont(key) {
  const font = FONTS[key];
  if (!font || injectedFonts.has(key)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${font.google}&display=swap`;
  document.head.appendChild(link);
  injectedFonts.add(key);
}

export function fontStackFor(key) {
  if (!key || key === 'default') return null;
  const font = FONTS[key];
  if (!font) return null;
  ensureGoogleFont(key);
  return font.stack;
}

export function applyBranding(school) {
  document.title = school?.browser_title || school?.name || 'EduGestPro';

  let iconLink = document.querySelector('link[rel="icon"]');
  if (!iconLink) {
    iconLink = document.createElement('link');
    iconLink.rel = 'icon';
    document.head.appendChild(iconLink);
  }
  iconLink.href = school?.favicon_url ? fileUrl(school.favicon_url) : '/favicon.svg';

  const font = school?.font_family && school.font_family !== 'default' ? FONTS[school.font_family] : null;
  if (font) {
    ensureGoogleFont(school.font_family);
    document.body.style.fontFamily = font.stack;
  } else {
    document.body.style.fontFamily = '';
  }
}

export function resetBranding() {
  document.title = 'EduGestPro';
  const iconLink = document.querySelector('link[rel="icon"]');
  if (iconLink) iconLink.href = '/favicon.svg';
  document.body.style.fontFamily = '';
}
