import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

export type SortDirection = "ascending" | "descending" | "none";

/**
 * A column header that sorts when clicked. `aria-sort` tells assistive tech
 * which column is sorted and in which direction.
 */
export function SortableTh({
  label,
  direction,
  onSort,
  className = "",
}: {
  label: string;
  direction: SortDirection;
  onSort: () => void;
  className?: string;
}) {
  const Icon =
    direction === "ascending"
      ? ArrowUp
      : direction === "descending"
        ? ArrowDown
        : ChevronsUpDown;
  return (
    <th scope="col" aria-sort={direction} className={`p-0 ${className}`}>
      <button
        type="button"
        onClick={onSort}
        className="flex min-h-11 w-full items-center gap-1.5 p-3 text-left font-semibold hover:text-primary"
      >
        {label}
        <Icon
          size={14}
          aria-hidden
          className={direction === "none" ? "opacity-50" : ""}
        />
      </button>
    </th>
  );
}
