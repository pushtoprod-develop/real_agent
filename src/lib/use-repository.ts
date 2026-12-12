"use client";
import { useEffect, useState } from "react";
export type LoadState<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; error: unknown };

export function useRepository<T>(
  load: (id: string) => Promise<T>,
  subscribe: (reload: () => void) => () => void,
  id = "",
) {
  const [state, setState] = useState<{ id: string; result: LoadState<T> }>();
  useEffect(() => {
    let request = 0;
    const refresh = () => {
      const current = ++request;
      load(id).then(
        (data) => {
          if (request === current)
            setState({ id, result: { status: "ready", data } });
        },
        (error) => {
          if (request === current)
            setState({ id, result: { status: "error", error } });
        },
      );
    };
    const unsubscribe = subscribe(refresh);
    refresh();
    return () => {
      request++;
      unsubscribe();
    };
  }, [id, load, subscribe]);
  return state && state.id === id
    ? state.result
    : ({ status: "loading" } as const);
}
