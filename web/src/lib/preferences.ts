/**
 * Client-safe device preferences (localStorage / cookies). Kept free of
 * next/headers so client components and the root layout can share the keys.
 */
export type ThemePreference = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "talab-theme";
export const SIDEBAR_STORAGE_KEY = "talab-sidebar";
export const DIGITS_STORAGE_KEY = "talab-digits";
export const LOCALE_COOKIE_NAME = "talab-locale";

export const THEME_VALUES: readonly ThemePreference[] = ["light", "dark", "system"];

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

/**
 * Runs in <head> before first paint so an explicit theme or collapsed
 * sidebar never flashes the opposite state. Mirrors ThemeProvider and
 * SidebarNav persistence.
 */
export const PREPAINT_PREFERENCES_SCRIPT = `(function(){try{var d=document.documentElement;var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark"){d.dataset.theme=t;}var s=localStorage.getItem("${SIDEBAR_STORAGE_KEY}");if(s==="collapsed"){d.dataset.sidebar="collapsed";}}catch(e){}})();`;

/** Persist the AR/EN cookie (server components read it for lang/dir/strings). */
export function persistLocaleCookie(next: "ar" | "en"): void {
  if (typeof document === "undefined") return;
  document.cookie = `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=31536000; samesite=lax`;
}
