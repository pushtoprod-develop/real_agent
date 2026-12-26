# Excel import

Agency admins can add properties and customers in bulk from **Settings → Import**. Agents cannot see the import or download the template.

## Using it

1. Download the sample workbook from the Import page, or use [`docs/samples/propvia-import-sample.xlsx`](samples/propvia-import-sample.xlsx).
2. Keep the header row in row 1. Replace the example rows with your own data. A `Guide` sheet lists every column and its allowed values.
3. Upload the `.xlsx` file. Rows that already exist are **skipped**, never duplicated or overwritten, so uploading the same file twice is safe. The result tells you how many rows were added and how many were skipped.
4. If any row has a problem, nothing is imported. The page lists each problem with its sheet, row and column.

Limits: `.xlsx` only, 5 MB, 500 rows per sheet. A workbook can contain a `Properties` sheet, a `Customers` sheet or both. Header names are matched ignoring case, spaces and punctuation, and extra columns are ignored.

## Sheets

- **Properties**: one row per listing. Required: Title, City, Locality, Transaction Type, Property Type, Price (INR). BHK is required for residential types. Use Carpet Area for everything except Plot, and Land Area for Plot.
- **Customers**: one row per customer with their active requirement. Required: Name, Phone, Looking To, Property Type, City, Preferred Localities, Maximum Budget (INR). Separate several localities or BHKs with commas.

Choices such as Sale, Semi-furnished or Walk-in accept the label shown in the app, case-insensitively. Amounts are whole rupees and may be written with commas or a rupee sign.

## Duplicates

- **Customers** are the same person when the mobile number matches, whatever the notation (`98765 43210` and `+91 98765-43210` are one number). The number is unique per agency, and archived customers keep it, so restore a returning customer instead of adding them again.
- **Properties** have no natural id, so a listing is the same when title, city, locality, society, transaction type, property type and BHK match after trimming, ignoring case and collapsing spaces. Price is not part of the match, so a re-upload with a revised price is skipped. Edit the listing in the app to change its price.
- Existing records are never changed by an import. Repeats inside one file are skipped after the first row.
- The same rules apply when adding or editing a record by hand: saving a customer with another customer's number, or a listing identical to an existing one, is refused with a message.
- The rule is enforced by unique indexes in the database (`customers_agency_phone_key`, `properties_agency_listing_key`), so it also holds if two people save at once. The migration refuses to run while duplicates exist, and never deletes any.

## How it works

`src/features/import/parse.ts` turns the sheet rows into the same input objects the add and edit forms use and validates them with the existing property and customer schemas. A server action checks that the signed-in user is an agency admin, then calls the `server_import_records` database function. That function re-checks the admin role and creates every record in one transaction through `server_save_property` and `server_save_customer`, so invalid rows reject the whole file. Rows that already exist are skipped inside that transaction. The sample workbook is built by `src/features/import/template.ts`, and a unit test imports it to keep the template and the parser in step.
