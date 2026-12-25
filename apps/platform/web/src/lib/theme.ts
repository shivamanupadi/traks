import { useSyncExternalStore } from 'react';

/** 'system' follows the OS. index.html applies the same rule before first
 *  paint, so the page never flashes the wrong theme. */
export type ThemeChoice = 'system' | 'light' | 'dark';

const KEY = 'traks-theme';
const media = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

function stored(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY);
    if (value === 'light' || value === 'dark') return value;
  } catch {
    /* storage blocked: follow the system */
  }
  return 'system';
}

let choice = stored();

function apply(): void {
  const dark = choice === 'dark' || (choice === 'system' && media.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

media.addEventListener('change', () => apply());

export function setTheme(next: ThemeChoice): void {
  choice = next;
  try {
    if (next === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    /* storage blocked: the choice lasts for this visit only */
  }
  apply();
  listeners.forEach(l => l());
}

export function useTheme(): ThemeChoice {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => choice
  );
}
