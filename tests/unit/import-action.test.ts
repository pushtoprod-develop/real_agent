// @vitest-environment node
import writeExcelFile from "write-excel-file/node";
import { beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  record: vi.fn(),
}));
vi.mock("@/features/import/access", () => ({ adminContext: mocks.access }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    rpc: (name: string, args: unknown) =>
      name === "record_security_event"
        ? mocks.record(args)
        : mocks.rpc(name, args),
  }),
}));
import { importWorkbook, type ImportState } from "@/features/import/actions";
import { buildImportWorkbook } from "@/features/import/template";

const idle: ImportState = { status: "idle" };
const xlsx = (bytes: Uint8Array, name = "data.xlsx") =>
  new File([new Uint8Array(bytes)], name);
const form = (file?: File) => {
  const data = new FormData();
  if (file) data.set("file", file);
  return data;
};

beforeEach(() => {
  vi.clearAllMocks();
  process.env.SUPABASE_SECRET_KEY = "test-secret";
  mocks.access.mockResolvedValue({
    ok: true,
    config: { url: "https://example.test" },
    actor: "11111111-1111-4111-8111-111111111111",
    agency: "22222222-2222-4222-8222-222222222222",
  });
  mocks.record.mockResolvedValue({ data: null, error: null });
  mocks.rpc.mockImplementation(async (_name, args) => ({
    data: {
      properties: args.property_rows.length,
      customers: args.customer_rows.length,
    },
    error: null,
  }));
});

test("agents and signed-out users cannot import", async () => {
  mocks.access.mockResolvedValue({
    ok: false,
    status: 403,
    message: "Only agency admins can import data.",
  });
  const result = await importWorkbook(
    idle,
    form(xlsx(await buildImportWorkbook())),
  );
  expect(result).toMatchObject({
    status: "error",
    message: "Only agency admins can import data.",
  });
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("only a real .xlsx file is accepted", async () => {
  expect(await importWorkbook(idle, form())).toMatchObject({
    status: "error",
  });
  expect(
    await importWorkbook(idle, form(xlsx(new Uint8Array([1, 2, 3]), "x.csv"))),
  ).toMatchObject({ message: "Only .xlsx files are supported." });
  expect(
    await importWorkbook(idle, form(xlsx(new Uint8Array([1, 2, 3])))),
  ).toMatchObject({ message: "This does not look like an .xlsx file." });
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("the sample imports, and importing it again reports every row as skipped", async () => {
  const file = await buildImportWorkbook();
  const first = await importWorkbook(idle, form(xlsx(file)));
  // The database reports rows it already holds as skipped, not created.
  mocks.rpc.mockImplementationOnce(async (_name, args) => ({
    data: {
      properties: 0,
      customers: 0,
      skippedProperties: args.property_rows.length,
      skippedCustomers: args.customer_rows.length,
    },
    error: null,
  }));
  const second = await importWorkbook(idle, form(xlsx(file)));
  expect(first).toEqual({
    status: "done",
    properties: 8,
    customers: 5,
    skippedProperties: 0,
    skippedCustomers: 0,
  });
  expect(second).toEqual({
    status: "done",
    properties: 0,
    customers: 0,
    skippedProperties: 8,
    skippedCustomers: 5,
  });
  expect(mocks.rpc).toHaveBeenCalledTimes(2);
  expect(mocks.rpc).toHaveBeenCalledWith(
    "server_import_records",
    expect.objectContaining({
      actor: "11111111-1111-4111-8111-111111111111",
      agency: "22222222-2222-4222-8222-222222222222",
    }),
  );
  const sent = mocks.rpc.mock.calls[0][1];
  expect(sent.property_rows).toHaveLength(8);
  expect(JSON.stringify(sent)).not.toContain("agencyId");
});

test("a file with any invalid row imports nothing and lists the problems", async () => {
  const header = [
    "Title",
    "City",
    "Locality",
    "Transaction Type",
    "Property Type",
    "Price (INR)",
    "Carpet Area (sq ft)",
  ];
  const bad = await writeExcelFile([
    {
      sheet: "Properties",
      data: [
        header,
        ["Good shop", "Pune", "Baner", "Sale", "Shop", 1000000, 300],
        ["Bad shop", "Pune", "Baner", "Lease", "Shop", 1000000, 300],
      ],
    },
  ]).toBuffer();
  const result = await importWorkbook(idle, form(xlsx(bad)));
  expect(result).toMatchObject({
    status: "error",
    totalIssues: 1,
    issues: [{ sheet: "Properties", row: 3, column: "Transaction Type" }],
  });
  expect(mocks.rpc).not.toHaveBeenCalled();
});

test("a database failure reports that nothing was imported", async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: { code: "XX000" } });
  const result = await importWorkbook(
    idle,
    form(xlsx(await buildImportWorkbook())),
  );
  expect(result).toMatchObject({
    status: "error",
    message: expect.stringContaining("nothing was imported"),
  });
});

test.each([
  ["PT429", "hourly import limit"],
  ["XX000", "nothing was imported"],
])("nothing is imported when logging fails with %s", async (code, message) => {
  mocks.record.mockResolvedValue({ data: null, error: { code } });
  const result = await importWorkbook(
    idle,
    form(xlsx(await buildImportWorkbook())),
  );
  expect(result).toMatchObject({
    status: "error",
    message: expect.stringContaining(message),
  });
  expect(mocks.record).toHaveBeenCalledWith({
    actor: "11111111-1111-4111-8111-111111111111",
    agency: "22222222-2222-4222-8222-222222222222",
    event_action: "IMPORT",
  });
  expect(mocks.rpc).not.toHaveBeenCalled();
});
