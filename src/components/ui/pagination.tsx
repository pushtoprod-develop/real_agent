"use client";

import { Button } from "./button";

const pageSizes = [10, 25, 50];
const field =
  "min-h-11 rounded-lg border border-border bg-card px-3 py-2 text-sm";

/**
 * Previous/next paging with a page-size picker. Changing page scrolls back to
 * the top of the results and the "Page x of y" text is announced politely.
 */
export function Pagination({
  label,
  page,
  pageCount,
  pageSize,
  onPage,
  onPageSize,
}: {
  label: string;
  page: number;
  pageCount: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}) {
  function go(next: number) {
    onPage(next);
    document
      .getElementById("main")
      ?.scrollIntoView({ block: "start", behavior: "auto" });
  }
  return (
    <nav
      aria-label={label}
      className="flex flex-wrap items-center justify-between gap-3"
    >
      <label className="flex items-center gap-2 text-sm">
        <span className="shrink-0">Per page</span>
        <select
          className={field}
          value={pageSize}
          onChange={(event) => {
            onPageSize(Number(event.target.value));
            onPage(1);
          }}
        >
          {pageSizes.map((size) => (
            <option key={size}>{size}</option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={page <= 1}
          onClick={() => go(page - 1)}
        >
          Previous
        </Button>
        <span role="status" className="text-sm">
          Page {page} of {pageCount}
        </span>
        <Button
          type="button"
          variant="outline"
          disabled={page >= pageCount}
          onClick={() => go(page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
