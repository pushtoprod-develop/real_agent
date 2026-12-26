import writeExcelFile from "write-excel-file/node";
import { customerColumns, propertyColumns, type Column } from "./columns";
import { CUSTOMERS_SHEET, PROPERTIES_SHEET } from "./parse";

// Every person, phone number and business below is fictional.
const properties: Record<string, string | number>[] = [
  {
    title: "2 BHK Flat in Baner",
    city: "Pune",
    locality: "Baner",
    transactionType: "Sale",
    propertyType: "Flat",
    availability: "Available",
    priceInr: 8500000,
    bhk: 2,
    carpetAreaSqft: 850,
    furnishing: "Semi-furnished",
    societyName: "Cedar Court",
    ownerName: "Meera Kulkarni",
    ownerPhone: "+12025550101",
    description: "Bright corner flat with a covered parking slot.",
    internalNotes: "Owner prefers weekday visits.",
  },
  {
    title: "3 BHK Flat in Wakad",
    city: "Pune",
    locality: "Wakad",
    transactionType: "Rent",
    propertyType: "Flat",
    availability: "Available",
    priceInr: 38000,
    bhk: 3,
    carpetAreaSqft: 1150,
    furnishing: "Furnished",
    societyName: "Orchid Terraces",
    ownerName: "Rohan Deshpande",
    ownerPhone: "+12025550102",
  },
  {
    title: "4 BHK Villa in Aundh",
    city: "Pune",
    locality: "Aundh",
    transactionType: "Sale",
    propertyType: "Villa",
    availability: "Reserved",
    priceInr: 32000000,
    bhk: 4,
    carpetAreaSqft: 2400,
    furnishing: "Semi-furnished",
    societyName: "Palm Meadows",
    ownerName: "Anita Joshi",
    ownerPhone: "+12025550103",
  },
  {
    title: "Office space in Kharadi",
    city: "Pune",
    locality: "Kharadi",
    transactionType: "Rent",
    propertyType: "Office",
    availability: "Available",
    priceInr: 90000,
    carpetAreaSqft: 1200,
    furnishing: "Furnished",
    societyName: "Lotus Heights",
    ownerName: "Sanjay Patil",
    ownerPhone: "+12025550104",
  },
  {
    title: "Corner shop in Hadapsar",
    city: "Pune",
    locality: "Hadapsar",
    transactionType: "Sale",
    propertyType: "Shop",
    availability: "Available",
    priceInr: 9500000,
    carpetAreaSqft: 400,
    furnishing: "Unfurnished",
    ownerName: "Kavita Rao",
    ownerPhone: "+12025550105",
  },
  {
    title: "Residential plot in Hinjawadi",
    city: "Pune",
    locality: "Hinjawadi",
    transactionType: "Sale",
    propertyType: "Plot",
    availability: "Available",
    priceInr: 12000000,
    landAreaSqft: 2000,
    ownerName: "Vikram Shah",
    ownerPhone: "+12025550106",
  },
  {
    title: "1 BHK Flat in Pimple Saudagar",
    city: "Pune",
    locality: "Pimple Saudagar",
    transactionType: "Rent",
    propertyType: "Flat",
    availability: "Available",
    priceInr: 16000,
    bhk: 1,
    carpetAreaSqft: 560,
    furnishing: "Unfurnished",
    societyName: "Maple Grove",
    ownerName: "Neha Bhosale",
    ownerPhone: "+12025550107",
  },
  {
    title: "Warehouse in Hadapsar",
    city: "Pune",
    locality: "Hadapsar",
    transactionType: "Rent",
    propertyType: "Warehouse",
    availability: "Closed",
    priceInr: 120000,
    carpetAreaSqft: 4000,
    ownerName: "Arjun Pawar",
    ownerPhone: "+12025550108",
  },
];

const customers: Record<string, string | number>[] = [
  {
    name: "Aditya Menon",
    phone: "+12025550201",
    email: "aditya.menon@example.test",
    status: "New enquiry",
    leadSource: "WhatsApp",
    internalNotes: "Wants to close within a month.",
    transactionType: "Buy",
    propertyType: "Flat",
    city: "Pune",
    preferredLocalities: "Wakad, Baner",
    preferredBhks: "2, 3",
    maximumBudgetInr: 9000000,
    minimumCarpetAreaSqft: 800,
    purchaseTimeline: "Immediate",
  },
  {
    name: "Sneha Kapoor",
    phone: "+12025550202",
    status: "Contacted",
    leadSource: "Referral",
    transactionType: "Buy",
    propertyType: "Flat",
    city: "Pune",
    preferredLocalities: "Kharadi",
    preferredBhks: "2",
    minimumBudgetInr: 5500000,
    maximumBudgetInr: 8500000,
    furnishingPreference: "Semi-furnished",
    purchaseTimeline: "Within one month",
  },
  {
    name: "Rahul Verma",
    phone: "+12025550203",
    status: "Interested",
    leadSource: "Website",
    transactionType: "Rent",
    propertyType: "Flat",
    city: "Pune",
    preferredLocalities: "Hinjawadi, Balewadi",
    preferredBhks: "1, 2",
    maximumBudgetInr: 35000,
    purchaseTimeline: "Immediate",
  },
  {
    name: "Divya Iyer",
    phone: "+12025550204",
    status: "Interested",
    leadSource: "Social media",
    transactionType: "Rent",
    propertyType: "Office",
    city: "Pune",
    preferredLocalities: "Baner, Aundh",
    maximumBudgetInr: 100000,
    minimumCarpetAreaSqft: 1000,
  },
  {
    name: "Ishita Bansal",
    phone: "+12025550205",
    leadSource: "Walk-in",
    transactionType: "Buy",
    propertyType: "Plot",
    city: "Pune",
    preferredLocalities: "Hinjawadi",
    maximumBudgetInr: 12500000,
    minimumLandAreaSqft: 1500,
    purchaseTimeline: "Exploring",
  },
];

function sheetRows(columns: Column[], rows: Record<string, string | number>[]) {
  const header = columns.map((column) => ({
    value: column.required ? `${column.label}` : column.label,
    fontWeight: "bold" as const,
    backgroundColor: column.required ? "#fde68a" : "#e5e7eb",
  }));
  const body = rows.map((row) =>
    columns.map((column) => row[column.key] ?? null),
  );
  return [header, ...body];
}

function guideRows() {
  const bold = (value: string) => ({ value, fontWeight: "bold" as const });
  const rows: (string | { value: string; fontWeight: "bold" })[][] = [
    [bold("Sheet"), bold("Column"), bold("Required"), bold("What to enter")],
  ];
  for (const [sheet, columns] of [
    [PROPERTIES_SHEET, propertyColumns],
    [CUSTOMERS_SHEET, customerColumns],
  ] as const)
    for (const column of columns)
      rows.push([
        sheet,
        column.label,
        column.required ? "Yes" : "No",
        column.help,
      ]);
  rows.push(
    [""],
    [bold("Notes")],
    [
      "Keep the header row in row 1 of each sheet. Delete the example rows before importing your own data.",
    ],
    [
      "Customers are matched by mobile number, and properties by title, city, locality, society, transaction type, property type and BHK. Rows that already exist are skipped and not changed, so importing the same file again is safe.",
    ],
    [
      "The whole file is rejected if any row has a problem, so nothing is half-imported.",
    ],
    ["At most 500 rows per sheet and 5 MB per file."],
  );
  return rows;
}

export async function buildImportWorkbook(): Promise<Buffer> {
  return writeExcelFile([
    {
      sheet: PROPERTIES_SHEET,
      data: sheetRows(propertyColumns, properties),
      columns: propertyColumns.map((c) => ({
        width: Math.max(14, c.label.length + 4),
      })),
    },
    {
      sheet: CUSTOMERS_SHEET,
      data: sheetRows(customerColumns, customers),
      columns: customerColumns.map((c) => ({
        width: Math.max(14, c.label.length + 4),
      })),
    },
    {
      sheet: "Guide",
      data: guideRows(),
      columns: [{ width: 14 }, { width: 30 }, { width: 10 }, { width: 90 }],
    },
  ]).toBuffer();
}
