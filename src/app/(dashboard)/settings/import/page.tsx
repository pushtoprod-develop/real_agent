import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { SettingsNav } from "@/components/layout/settings-nav";
import { adminContext } from "@/features/import/access";
import { ImportForm } from "@/features/import/components/import-form";

export const metadata: Metadata = { title: "Import" };
export const dynamic = "force-dynamic";

export default async function ImportPage() {
  const access = await adminContext();
  if (!access.ok && access.status === 401) redirect("/login");
  return (
    <section className="max-w-2xl space-y-6">
      <PageHeader
        title="Import from Excel"
        description="Add properties and customers in bulk from an .xlsx file."
      />
      <SettingsNav active="import" />
      {!access.ok ? (
        <p role="alert" className="text-sm text-muted-foreground">
          {access.message}
        </p>
      ) : (
        <>
          <div className="space-y-2 rounded-xl border border-border bg-card p-5 text-sm">
            <h2 className="font-semibold">How it works</h2>
            <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
              <li>
                Download the{" "}
                <a
                  className="text-primary underline"
                  href="/api/import/template"
                >
                  sample workbook
                </a>
                . It has a Properties sheet, a Customers sheet and a Guide.
              </li>
              <li>Replace the example rows with your own data.</li>
              <li>
                Upload it here. Customers are matched by mobile number and
                properties by title, location, type and BHK. Rows that already
                exist are skipped, so uploading the same file again is safe.
              </li>
              <li>
                If any row has a problem, nothing is imported and every problem
                is listed with its row and column.
              </li>
            </ol>
          </div>
          <ImportForm />
        </>
      )}
    </section>
  );
}
