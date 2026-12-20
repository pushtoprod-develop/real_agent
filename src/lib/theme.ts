export type ThemePreference = "system" | "light" | "dark";

export const themeStorageKey = "propvia:theme:v1";

/**
 * Runs before first paint (inlined in <head>) so the page never flashes the
 * wrong theme. With no saved choice it follows the device; without any
 * attribute the stylesheet falls back to dark.
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${themeStorageKey}");var light=t==="light"||(t!=="dark"&&window.matchMedia("(prefers-color-scheme: light)").matches);document.documentElement.dataset.theme=light?"light":"dark"}catch(e){}})()`;

export function resolveTheme(preference: ThemePreference): "light" | "dark" {
  if (preference !== "system") return preference;
  return window.matchMedia?.("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}

export function readThemePreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(themeStorageKey);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}

export function applyThemePreference(preference: ThemePreference) {
  try {
    if (preference === "system") localStorage.removeItem(themeStorageKey);
    else localStorage.setItem(themeStorageKey, preference);
  } catch {
    /* storage blocked: the choice applies until the page is closed */
  }
  document.documentElement.dataset.theme = resolveTheme(preference);
}
