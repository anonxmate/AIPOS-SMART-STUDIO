import { useEffect, useState } from 'react';

const STORAGE_KEY = 'aipos-theme';

type Theme = 'light' | 'dark';

function initialTheme(): Theme {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Storage can be unavailable (private mode); fall back to the system setting.
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Applies the saved or system appearance before anything renders (sign-in included). */
export function applyInitialTheme() {
  document.documentElement.classList.toggle('dark', initialTheme() === 'dark');
}

/** Light or dark appearance: the user's last choice, otherwise the system setting. */
export function useDarkMode(): [boolean, () => void] {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const toggle = () =>
    setTheme((current) => {
      const next: Theme = current === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Not remembered; still applied for this visit.
      }
      return next;
    });

  return [theme === 'dark', toggle];
}
