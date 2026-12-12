"use client";

import { Button } from "@/components/ui/button";

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <section
      role="alert"
      className="rounded-xl border border-border bg-card p-6"
    >
      <h1 className="text-xl font-bold">Couldn’t load this page</h1>
      <Button type="button" className="mt-4" onClick={reset}>
        Try again
      </Button>
    </section>
  );
}
