import { useState, useEffect } from 'react';

function getStored(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function setStored(key, val) {
  try { localStorage.setItem(key, val); } catch { /* noop */ }
}

export function useTheme() {
  const [isDark, setIsDark] = useState(() => {
    const stored = getStored('wg-theme');
    if (stored) return stored === 'dark';
    try {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return true; // default dark
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    setStored('wg-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  const toggleTheme = () => setIsDark(prev => !prev);

  return { isDark, toggleTheme };
}
