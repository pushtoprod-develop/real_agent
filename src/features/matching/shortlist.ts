import type { PropertyMatch } from "./engine";

export function reconcileShortlist(
  ids: ReadonlySet<string>,
  results: readonly PropertyMatch[],
) {
  const eligible = new Set(results.map(({ property }) => property.id));
  const retained = new Set([...ids].filter((id) => eligible.has(id)));
  return { retained, removed: ids.size - retained.size };
}
