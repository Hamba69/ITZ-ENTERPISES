'use client';
import { useEffect, useState } from 'react';

const themes = ['forge', 'cobalt', 'patina'] as const;
type Theme = (typeof themes)[number];
const key = 'itz-material-theme';

export function ThemeSwitcher() {
  const [theme, setTheme] = useState<Theme>('forge');
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (themes.includes(saved as Theme)) {
        setTheme(saved as Theme);
        document.documentElement.dataset.materialTheme = saved!;
      }
    } catch { /* The default remains usable if storage is unavailable. */ }
  }, []);
  function change(value: Theme) {
    setTheme(value);
    document.documentElement.dataset.materialTheme = value;
    try { localStorage.setItem(key, value); } catch { /* Theme still applies for this visit. */ }
  }
  return (
    <label className="material-theme-control">
      <span>Colour theme</span>
      <select aria-label="Colour theme" value={theme} onChange={(event) => change(event.target.value as Theme)}>
        <option value="forge">Forge</option>
        <option value="cobalt">Cobalt</option>
        <option value="patina">Patina</option>
      </select>
    </label>
  );
}
