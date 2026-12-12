"use client";

import { useEffect, useState } from "react";

function read<T>(key: string): T | null {
  try {
    const value = window.localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

export function useDraftStorage<T>(key: string, value: T, enabled = true) {
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState<T | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDraft(read<T>(key));
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [key]);

  useEffect(() => {
    if (!ready || !enabled) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Draft persistence is best effort; the form remains usable.
    }
  }, [enabled, key, ready, value]);

  function clear() {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage failures; saving the form is still handled by the repository.
    }
    setDraft(null);
  }

  return { draft, clear };
}
