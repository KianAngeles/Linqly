import { useSyncExternalStore } from "react";

const storageKey = "linqly.theme";
const subscribers = new Set();

function isDark() {
  return document.documentElement.dataset.bsTheme === "dark";
}

function applyTheme(theme) {
  const root = document.documentElement;
  root.dataset.bsTheme = theme;
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    // Theme changes still work when storage is disabled.
  }
  subscribers.forEach((notify) => notify());
}

export function initializeTheme() {
  let theme = document.documentElement.dataset.bsTheme;
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "light" || saved === "dark") theme = saved;
  } catch {
    // Keep the document default.
  }
  applyTheme(theme === "dark" ? "dark" : "light");
}

function subscribe(notify) {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
}

export function toggleTheme() {
  applyTheme(isDark() ? "light" : "dark");
}

export function useDarkMode() {
  return useSyncExternalStore(subscribe, isDark);
}
