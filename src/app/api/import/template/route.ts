import { filePrefix } from "@/lib/brand";
import { adminContext } from "@/features/import/access";
import { buildImportWorkbook } from "@/features/import/template";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await adminContext();
  if (!access.ok)
    return Response.json(
      { error: access.message },
      { status: access.status, headers: { "Cache-Control": "no-store" } },
    );
  const workbook = await buildImportWorkbook();
  return new Response(new Uint8Array(workbook), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filePrefix()}-import-sample.xlsx"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
