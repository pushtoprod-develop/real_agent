// @vitest-environment node
import readExcelFile from "read-excel-file/node";
import { expect, test } from "vitest";
import { MAX_ROWS, parseImport, type SheetData } from "@/features/import/parse";
import { buildImportWorkbook } from "@/features/import/template";

async function sample() {
  return (await readExcelFile(await buildImportWorkbook())) as SheetData[];
}

test("the sample workbook imports cleanly", async () => {
  const sheets = await sample();
  expect(sheets.map((s) => s.sheet)).toEqual([
    "Properties",
    "Customers",
    "Guide",
  ]);
  const result = parseImport(sheets);
  expect(result.issues).toEqual([]);
  expect(result.properties).toHaveLength(8);
  expect(result.customers).toHaveLength(5);
  expect(result.properties[0]).toMatchObject({
    title: "2 BHK Flat in Baner",
    transactionType: "SALE",
    propertyType: "FLAT",
    priceInr: 8500000,
    bhk: 2,
    furnishing: "SEMI_FURNISHED",
  });
  expect(result.customers[0].requirement).toMatchObject({
    transactionType: "BUY",
    preferredLocalities: ["Wakad", "Baner"],
    preferredBhks: [2, 3],
    maximumBudgetInr: 9000000,
  });
  expect(result.customers[3].customer.status).toBe("INTERESTED");
  expect(result.customers[4].customer.status).toBe("NEW");
});

test("rows are reported with sheet, row and column", () => {
  const result = parseImport([
    {
      sheet: "properties",
      data: [
        [
          "Title",
          "City",
          "Locality",
          "Transaction Type",
          "Property Type",
          "Price (INR)",
          "BHK",
        ],
        ["Flat", "Pune", "Baner", "Lease", "Flat", "abc", null],
        [null, null, null, null, null, null, null],
        ["", "Pune", "Baner", "Sale", "Flat", 5000000, null],
        ["Flat without BHK", "Pune", "Baner", "Sale", "Flat", 5000000, null],
      ],
    },
  ]);
  expect(result.properties).toHaveLength(0);
  expect(result.issues).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ row: 2, column: "Transaction Type" }),
      expect.objectContaining({ row: 2, column: "Price (INR)" }),
      expect.objectContaining({ row: 4, column: "Title" }),
      expect.objectContaining({ row: 5, column: "BHK" }),
    ]),
  );
});

test("missing sheets, missing columns and oversized sheets are rejected", () => {
  expect(parseImport([{ sheet: "Other", data: [] }]).issues[0].message).toMatch(
    /Add a sheet/,
  );
  expect(
    parseImport([{ sheet: "Customers", data: [["Name"], ["A"]] }]).issues[0]
      .message,
  ).toMatch(/Missing required columns/);
  const header = [
    "Title",
    "City",
    "Locality",
    "Transaction Type",
    "Property Type",
    "Price (INR)",
    "Carpet Area (sq ft)",
  ];
  const row = ["Shop", "Pune", "Baner", "Sale", "Shop", 1000000, 300];
  const big = parseImport([
    {
      sheet: "Properties",
      data: [header, ...Array.from({ length: MAX_ROWS + 1 }, () => row)],
    },
  ]);
  expect(big.properties).toHaveLength(0);
  expect(big.issues[0].message).toMatch(/at most 500/);
});

test("indian number formats, numeric phones and unknown columns are accepted", () => {
  const result = parseImport([
    {
      sheet: "Customers",
      data: [
        [
          "name",
          "phone",
          "Looking To",
          "property type",
          "city",
          "Preferred Localities",
          "Maximum Budget (INR)",
          "Ignored",
        ],
        [
          "Test Buyer",
          9876543210,
          "buy",
          "FLAT",
          "Pune",
          "Baner; Wakad",
          "₹ 78,00,000",
          "x",
        ],
      ],
    },
  ]);
  expect(result.issues).toEqual([]);
  expect(result.customers[0].customer.phone).toBe("+919876543210");
  expect(result.customers[0].requirement.maximumBudgetInr).toBe(7800000);
});

test("a blank required cell says the field is required", () => {
  const headers = [
    "Title",
    "City",
    "Locality",
    "Transaction Type",
    "Property Type",
    "Price (INR)",
    "BHK",
  ];
  const result = parseImport([
    {
      sheet: "Properties",
      data: [headers, ["", "Pune", "Wakad", "Sale", "Flat", 7800000, 2]],
    },
  ]);
  expect(result.issues).toEqual([
    expect.objectContaining({
      row: 2,
      column: "Title",
      message: "This field is required.",
    }),
  ]);
});
