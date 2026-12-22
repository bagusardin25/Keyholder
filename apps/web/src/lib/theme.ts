/** Dark is Keyholder's default look; the visitor's own choice is kept in this browser. */
type Theme = 'dark' | 'light';

const KEY = 'keyholder-theme';

/** Runs in <head> before the first paint, so a saved light theme never flashes dark. */
export const THEME_SCRIPT = `try{if(localStorage.getItem('${KEY}')==='light')document.documentElement.dataset.theme='light'}catch(e){}`;

export function toggleTheme() {
  const root = document.documentElement;
  const theme: Theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Storage can be blocked; the theme still applies to this visit.
  }
}
