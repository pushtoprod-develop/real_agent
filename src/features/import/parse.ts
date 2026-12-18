import type { z } from "zod";
import { customerInput } from "@/features/customers/schema";
import { propertyInputSchema } from "@/features/properties/schema";
import { customerColumns, propertyColumns, type Column } from "./columns";

export const MAX_ROWS = 500;
export const PROPERTIES_SHEET = "Properties";
export const CUSTOMERS_SHEET = "Customers";

export type SheetData = { sheet: string; data: unknown[][] };
export type ImportIssue = {
  sheet: string;
  row?: number;
  column?: string;
  message: string;
};
export type ParsedProperty = z.output<typeof propertyInputSchema>;
export type ParsedCustomer = z.output<typeof customerInput>;
export type ParsedImport = {
  properties: ParsedProperty[];
  customers: ParsedCustomer[];
  issues: ImportIssue[];
};

const token = (value: unknown) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const isBlank = (cell: unknown) =>
  cell === null || cell === undefined || String(cell).trim() === "";

class CellError extends Error {}

function toNumber(cell: unknown): number {
  if (typeof cell === "number") return cell;
  const text = String(cell).trim().replace(/^₹\s*/, "").replace(/[,\s]/g, "");
  const value = Number(text);
  if (text === "" || !Number.isFinite(value))
    throw new CellError("Enter a number.");
  return value;
}

function convert(column: Column, cell: unknown): unknown {
  switch (column.kind) {
    case "number":
      return toNumber(cell);
    case "phone":
      return typeof cell === "number"
        ? String(Math.round(cell))
        : String(cell).trim();
    case "list":
      return String(cell)
        .split(/[,;\n]/)
        .map((item) => item.trim())
        .filter(Boolean);
    case "numbers":
      return typeof cell === "number"
        ? [cell]
        : String(cell)
            .split(/[,;\s]+/)
            .filter(Boolean)
            .map(toNumber);
    case "choice": {
      const wanted = token(cell);
      const choices = column.choices ?? {};
      const found = Object.entries(choices).find(
        ([key, label]) => token(key) === wanted || token(label) === wanted,
      );
      if (!found)
        throw new CellError(
          `Use one of: ${Object.values(choices).join(", ")}.`,
        );
      return found[0];
    }
    default:
      return String(cell).trim();
  }
}

function findSheet(sheets: SheetData[], name: string) {
  return sheets.find((sheet) => token(sheet.sheet) === token(name));
}

type Prepared = { index: number; cells: unknown[] };

function prepare(
  sheet: SheetData,
  columns: Column[],
  issues: ImportIssue[],
): { positions: Map<Column, number>; rows: Prepared[] } | undefined {
  const [header = [], ...body] = sheet.data;
  const positions = new Map<Column, number>();
  const labels = header.map(token);
  for (const column of columns) {
    const position = labels.findIndex(
      (label) => label === token(column.label) || label === token(column.key),
    );
    if (position >= 0) positions.set(column, position);
  }
  const missing = columns.filter((c) => c.required && !positions.has(c));
  if (missing.length) {
    issues.push({
      sheet: sheet.sheet,
      row: 1,
      message: `Missing required column${missing.length > 1 ? "s" : ""}: ${missing.map((c) => c.label).join(", ")}.`,
    });
    return undefined;
  }
  const rows = body
    .map((cells, offset) => ({ index: offset + 2, cells }))
    .filter(({ cells }) => !cells.every(isBlank));
  if (rows.length > MAX_ROWS) {
    issues.push({
      sheet: sheet.sheet,
      message: `A sheet can have at most ${MAX_ROWS} rows. This one has ${rows.length}.`,
    });
    return undefined;
  }
  return { positions, rows };
}

function readRow(
  sheet: string,
  row: Prepared,
  columns: Column[],
  positions: Map<Column, number>,
  issues: ImportIssue[],
) {
  const values = new Map<Column, unknown>();
  let valid = true;
  for (const column of columns) {
    const position = positions.get(column);
    const cell = position === undefined ? undefined : row.cells[position];
    if (isBlank(cell)) continue;
    try {
      values.set(column, convert(column, cell));
    } catch (error) {
      valid = false;
      issues.push({
        sheet,
        row: row.index,
        column: column.label,
        message: error instanceof CellError ? error.message : "Invalid value.",
      });
    }
  }
  return valid ? values : undefined;
}

function reportSchemaIssues(
  sheet: string,
  row: number,
  columns: Column[],
  error: z.ZodError,
  issues: ImportIssue[],
) {
  for (const issue of error.issues) {
    const key = String(issue.path[issue.path.length - 1] ?? "");
    const column = columns.find((c) => c.key === key);
    issues.push({
      sheet,
      row,
      column: column?.label,
      message:
        column?.required && /received undefined/.test(issue.message)
          ? "This field is required."
          : issue.message,
    });
  }
}

export function parseImport(sheets: SheetData[]): ParsedImport {
  const issues: ImportIssue[] = [];
  const result: ParsedImport = { properties: [], customers: [], issues };
  const properties = findSheet(sheets, PROPERTIES_SHEET);
  const customers = findSheet(sheets, CUSTOMERS_SHEET);
  if (!properties && !customers) {
    issues.push({
      sheet: "Workbook",
      message: `Add a sheet named ${PROPERTIES_SHEET}, ${CUSTOMERS_SHEET} or both.`,
    });
    return result;
  }

  const propertySheet =
    properties && prepare(properties, propertyColumns, issues);
  if (properties && propertySheet) {
    for (const row of propertySheet.rows) {
      const values = readRow(
        properties.sheet,
        row,
        propertyColumns,
        propertySheet.positions,
        issues,
      );
      if (!values) continue;
      const input: Record<string, unknown> = { availability: "AVAILABLE" };
      for (const [column, value] of values) input[column.key] = value;
      const parsed = propertyInputSchema.safeParse(input);
      if (parsed.success) result.properties.push(parsed.data);
      else
        reportSchemaIssues(
          properties.sheet,
          row.index,
          propertyColumns,
          parsed.error,
          issues,
        );
    }
  }

  const customerSheet =
    customers && prepare(customers, customerColumns, issues);
  if (customers && customerSheet) {
    for (const row of customerSheet.rows) {
      const values = readRow(
        customers.sheet,
        row,
        customerColumns,
        customerSheet.positions,
        issues,
      );
      if (!values) continue;
      const input = {
        customer: { status: "NEW" } as Record<string, unknown>,
        requirement: { preferredBhks: [] } as Record<string, unknown>,
      };
      for (const [column, value] of values)
        input[column.target ?? "customer"][column.key] = value;
      const parsed = customerInput.safeParse(input);
      if (parsed.success) result.customers.push(parsed.data);
      else
        reportSchemaIssues(
          customers.sheet,
          row.index,
          customerColumns,
          parsed.error,
          issues,
        );
    }
  }
  return result;
}
