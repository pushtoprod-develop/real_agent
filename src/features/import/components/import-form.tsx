"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { control } from "@/features/properties/components/property-ui";
import { importWorkbook, type ImportState } from "../actions";

export function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(
    importWorkbook,
    { status: "idle" },
  );
  return (
    <div className="space-y-4">
      <form
        action={action}
        className="space-y-3 rounded-xl border border-border bg-card p-5"
      >
        <label className="flex flex-col gap-2 text-sm font-medium">
          Excel file (.xlsx)
          <input
            className={control}
            type="file"
            name="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            required
          />
        </label>
        <Button type="submit" loading={pending}>
          {pending ? "Importing…" : "Import"}
        </Button>
        {pending && (
          <p role="status" className="text-sm text-muted-foreground">
            Uploading and checking your file. Large workbooks can take a minute.
            Keep this page open.
          </p>
        )}
      </form>
      {state.status === "done" && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          <p className="font-semibold">
            Imported {state.properties} properties and {state.customers}{" "}
            customers.
          </p>
          <p className="mt-2 flex gap-4">
            <Link className="underline" href="/properties">
              View properties
            </Link>
            <Link className="underline" href="/customers">
              View customers
            </Link>
          </p>
        </div>
      )}
      {state.status === "error" && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-card p-4 text-sm"
        >
          <p className="font-semibold text-destructive">{state.message}</p>
          {state.issues.length > 0 && (
            <>
              <ul className="mt-3 space-y-1">
                {state.issues.map((issue, index) => (
                  <li key={index}>
                    <span className="font-medium">
                      {issue.sheet}
                      {issue.row ? `, row ${issue.row}` : ""}
                      {issue.column ? `, ${issue.column}` : ""}:
                    </span>{" "}
                    {issue.message}
                  </li>
                ))}
              </ul>
              {state.totalIssues > state.issues.length && (
                <p className="mt-2 text-muted-foreground">
                  Showing {state.issues.length} of {state.totalIssues} problems.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
