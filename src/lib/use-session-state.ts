"use client";

import { useEffect, useState } from "react";

/**
 * `useState` that survives navigating away and back within the same browser
 * tab (sessionStorage). The server render and first client render use
 * `initial`, so hydration always matches; the saved value is applied after
 * mount. Bump the version in `key` when the stored shape changes.
 */
export function useSessionState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- applied after mount to keep hydration identical
      if (saved !== null) setValue(JSON.parse(saved) as T);
    } catch {
      /* unreadable or unavailable storage: keep the default */
    }
    setReady(true);
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full or blocked: the view just won't be remembered */
    }
  }, [key, ready, value]);

  return [value, setValue] as const;
}
