"use server";

import { createClient } from "@supabase/supabase-js";
import readExcelFile from "read-excel-file/node";
import { recordSecurityEvent } from "@/lib/supabase/security-events";
import { adminContext } from "./access";
import { parseImport, type ImportIssue, type SheetData } from "./parse";

export type ImportState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      issues: ImportIssue[];
      totalIssues: number;
    }
  | {
      status: "done";
      properties: number;
      customers: number;
      skippedProperties: number;
      skippedCustomers: number;
    };

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_REPORTED = 50;

function failure(message: string, issues: ImportIssue[] = []): ImportState {
  return {
    status: "error",
    message,
    issues: issues.slice(0, MAX_REPORTED),
    totalIssues: issues.length,
  };
}

export async function importWorkbook(
  _previous: ImportState,
  form: FormData,
): Promise<ImportState> {
  const access = await adminContext();
  if (!access.ok) return failure(access.message);

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0)
    return failure("Choose an .xlsx file to import.");
  if (!file.name.toLowerCase().endsWith(".xlsx"))
    return failure("Only .xlsx files are supported.");
  if (file.size > MAX_BYTES) return failure("The file is larger than 5 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  // An .xlsx file is a zip archive.
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b)
    return failure("This does not look like an .xlsx file.");

  let sheets: SheetData[];
  try {
    sheets = (await readExcelFile(bytes)) as SheetData[];
  } catch {
    return failure("The file could not be read. Save it as .xlsx and retry.");
  }

  const parsed = parseImport(sheets);
  if (parsed.issues.length)
    return failure(
      "Nothing was imported. Fix the problems below and upload the file again.",
      parsed.issues,
    );
  if (!parsed.properties.length && !parsed.customers.length)
    return failure("The file has no rows to import.");

  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) return failure("Import is not configured.");
  const service = createClient(access.config.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const recorded = await recordSecurityEvent(service, {
    actor: access.actor,
    agency: access.agency,
    action: "IMPORT",
  });
  if (recorded === "limit")
    return failure(
      "Your agency has reached the hourly import limit, so nothing was imported. Please try again in an hour.",
    );
  if (recorded === "forbidden")
    return failure("Only agency admins can import data.");
  if (recorded !== "recorded")
    return failure(
      "The import could not be saved, so nothing was imported. Please try again.",
    );
  const { data, error } = await service.rpc("server_import_records", {
    actor: access.actor,
    agency: access.agency,
    property_rows: parsed.properties,
    customer_rows: parsed.customers,
  });
  if (error)
    return failure(
      error.code === "42501"
        ? "Only agency admins can import data."
        : "The import could not be saved, so nothing was imported. Please try again.",
    );
  const counts = data as {
    properties?: number;
    customers?: number;
    skippedProperties?: number;
    skippedCustomers?: number;
  } | null;
  return {
    status: "done",
    properties: counts?.properties ?? parsed.properties.length,
    customers: counts?.customers ?? parsed.customers.length,
    skippedProperties: counts?.skippedProperties ?? 0,
    skippedCustomers: counts?.skippedCustomers ?? 0,
  };
}
