import { filePrefix } from "@/lib/brand";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { recordSecurityEvent } from "@/lib/supabase/security-events";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "no-store, private",
  "X-Content-Type-Options": "nosniff",
};

// Exports are JSON, not CSV: no values are interpreted as spreadsheet formulas.
export async function GET() {
  if (!supabaseConfig())
    return Response.json(
      { error: "Export is unavailable." },
      { status: 503, headers },
    );
  const client = await createSupabaseServerClient();
  const { data: identity, error: authError } = await client.auth.getClaims();
  if (authError || !identity?.claims?.sub)
    return Response.json(
      { error: "Sign in required." },
      { status: 401, headers },
    );
  const { data: membership, error: memberError } = await client
    .from("agency_members")
    .select("agency_id,role")
    .eq("user_id", identity.claims.sub)
    .maybeSingle();
  if (memberError || !membership || membership.role !== "ADMIN")
    return Response.json(
      { error: "Admin access required." },
      { status: 403, headers },
    );
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret)
    return Response.json(
      { error: "Export is unavailable." },
      { status: 503, headers },
    );
  const exportClient = createClient(supabaseConfig()!.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const recorded = await recordSecurityEvent(exportClient, {
    actor: identity.claims.sub,
    agency: membership.agency_id,
    action: "EXPORT",
  });
  if (recorded === "limit")
    return Response.json(
      { error: "Export limit reached. Please try again in an hour." },
      { status: 429, headers: { ...headers, "Retry-After": "3600" } },
    );
  if (recorded === "forbidden")
    return Response.json(
      { error: "Admin access required." },
      { status: 403, headers },
    );
  if (recorded !== "recorded")
    return Response.json(
      { error: "Export could not be completed." },
      { status: 500, headers },
    );
  async function read(
    table:
      | "properties"
      | "customers"
      | "customer_requirements"
      | "shortlists"
      | "property_images",
    columns = "data",
  ) {
    const rows: unknown[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await exportClient
        .from(table)
        .select(columns)
        .eq("agency_id", membership!.agency_id)
        .order(table === "shortlists" ? "created_at" : "id")
        .range(offset, offset + 999);
      if (error) throw new Error("Export query failed");
      rows.push(...data);
      if (data.length < 1000) return rows;
    }
  }
  try {
    const [properties, customers, requirements, shortlists, imageMetadata] =
      await Promise.all([
        read("properties"),
        read("customers"),
        read("customer_requirements"),
        read("shortlists", "customer_id,property_id,created_by,created_at"),
        read(
          "property_images",
          "id,property_id,storage_path,alt,display_order,created_at",
        ),
      ]);
    return Response.json(
      {
        format: "propvia-agency-export-v1",
        exportedAt: new Date().toISOString(),
        properties,
        customers,
        requirements,
        shortlists,
        imageMetadata,
      },
      {
        headers: {
          ...headers,
          "Content-Disposition": `attachment; filename="${filePrefix()}-export.json"`,
        },
      },
    );
  } catch {
    return Response.json(
      { error: "Export could not be completed." },
      { status: 500, headers },
    );
  }
}
