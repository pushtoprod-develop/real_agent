# Excel import

Agency admins can add properties and customers in bulk from **Settings → Import**. Agents cannot see the import or download the template.

## Using it

1. Download the sample workbook from the Import page, or use [`docs/samples/propvia-import-sample.xlsx`](samples/propvia-import-sample.xlsx).
2. Keep the header row in row 1. Replace the example rows with your own data. A `Guide` sheet lists every column and its allowed values.
3. Upload the `.xlsx` file. Each row becomes a **new** record, so importing the same file twice creates the records twice. There is no duplicate detection by design.
4. If any row has a problem, nothing is imported. The page lists each problem with its sheet, row and column.

Limits: `.xlsx` only, 5 MB, 500 rows per sheet. A workbook can contain a `Properties` sheet, a `Customers` sheet or both. Header names are matched ignoring case, spaces and punctuation, and extra columns are ignored.

## Sheets

- **Properties**: one row per listing. Required: Title, City, Locality, Transaction Type, Property Type, Price (INR). BHK is required for residential types. Use Carpet Area for everything except Plot, and Land Area for Plot.
- **Customers**: one row per customer with their active requirement. Required: Name, Phone, Looking To, Property Type, City, Preferred Localities, Maximum Budget (INR). Separate several localities or BHKs with commas.

Choices such as Sale, Semi-furnished or Walk-in accept the label shown in the app, case-insensitively. Amounts are whole rupees and may be written with commas or a rupee sign.

## How it works

`src/features/import/parse.ts` turns the sheet rows into the same input objects the add and edit forms use and validates them with the existing property and customer schemas. A server action checks that the signed-in user is an agency admin, then calls the `server_import_records` database function. That function re-checks the admin role and creates every record in one transaction through `server_save_property` and `server_save_customer`, so the result is all rows or none. The sample workbook is built by `src/features/import/template.ts`, and a unit test imports it to keep the template and the parser in step.
