/** Dark is Keyholder's default look; the visitor's own choice is kept in this browser. */
export type Theme = 'dark' | 'light';

const KEY = 'keyholder-theme';
export const PAPER: Record<Theme, string> = { dark: '#0b0c0f', light: '#f5f4ef' };

/** Runs in <head> before the first paint, so a saved light theme never flashes dark. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem('${KEY}');if(t==='light'){document.documentElement.dataset.theme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.content='${PAPER.light}'}}catch(e){}`;

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', PAPER[theme]);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Storage can be blocked; the theme still applies to this visit.
  }
}

/** For useSyncExternalStore: any change of the attribute counts, whoever made it. */
export function onThemeChange(listener: () => void): () => void {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}
