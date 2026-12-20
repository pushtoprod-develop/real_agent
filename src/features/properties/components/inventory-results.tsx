import Link from "next/link";
import { areaLabel, propertyTypes, transactions } from "../constants";
import { formatDate, formatPrice } from "../format";
import type { Property } from "../schema";
import { SortableTh } from "@/components/ui/sortable-th";
import type { SortOrder } from "../query";
import { PropertyActions } from "./property-actions";
import { panel, PropertyPlaceholder, PropertyStatus } from "./property-ui";

function area(property: Property) {
  const value = property.landAreaSqft ?? property.carpetAreaSqft;
  return value === undefined ? "—" : `${value.toLocaleString("en-IN")} sq ft`;
}

function Title({ property }: { property: Property }) {
  return (
    <Link
      className="break-words font-semibold text-primary hover:underline"
      href={`/properties/${property.id}`}
    >
      {property.title}
    </Link>
  );
}

export function InventoryResults({
  properties,
  sort,
  onSort,
}: {
  properties: Property[];
  sort: SortOrder;
  onSort: (sort: SortOrder) => void;
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:hidden">
        {properties.map((property) => (
          <article key={property.id} className={`${panel} min-w-0 p-4`}>
            <div className="flex items-start gap-3">
              <PropertyPlaceholder className="size-12" />
              <div className="min-w-0 flex-1">
                <h2>
                  <Title property={property} />
                </h2>
                <p className="mt-1 break-words text-sm text-muted-foreground">
                  {property.locality}, {property.city}
                </p>
              </div>
            </div>
            <div className="my-3 flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">
                {formatPrice(property.priceInr, property.transactionType)}
              </p>
              <PropertyStatus property={property} />
            </div>
            <p className="mb-2 text-sm text-muted-foreground">
              {[
                propertyTypes[property.propertyType],
                transactions[property.transactionType],
                property.bhk && `${property.bhk} BHK`,
                area(property) === "—"
                  ? undefined
                  : `${areaLabel(property.propertyType)} ${area(property)}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <PropertyActions property={property} showDetails />
          </article>
        ))}
      </div>
      <div className={`${panel} hidden overflow-x-clip 2xl:block`}>
        <table className="w-full table-fixed text-left text-sm">
          <caption className="sr-only">
            Property inventory, {properties.length} shown on this page.
          </caption>
          <thead className="sticky top-0 z-10 bg-muted shadow-[0_1px_0_var(--border)]">
            <tr>
              <SortableTh
                label="Property"
                className="w-[20%]"
                direction={sort === "title" ? "ascending" : "none"}
                onSort={() => onSort(sort === "title" ? "newest" : "title")}
              />
              <th scope="col" className="w-[13%] p-3">
                Location
              </th>
              <th scope="col" className="w-[12%] p-3">
                Specifications
              </th>
              <SortableTh
                label="Price"
                className="w-[12%]"
                direction={
                  sort === "price-asc"
                    ? "ascending"
                    : sort === "price-desc"
                      ? "descending"
                      : "none"
                }
                onSort={() =>
                  onSort(
                    sort === "price-asc"
                      ? "price-desc"
                      : sort === "price-desc"
                        ? "newest"
                        : "price-asc",
                  )
                }
              />
              <th scope="col" className="w-[10%] p-3">
                Availability
              </th>
              <th scope="col" className="w-[11%] p-3">
                Updated
              </th>
              <th scope="col" className="w-[22%] p-3">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {properties.map((property) => (
              <tr key={property.id} className="align-middle">
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <PropertyPlaceholder className="size-9" />
                    <div className="min-w-0">
                      <Title property={property} />
                      <p className="text-muted-foreground">
                        {propertyTypes[property.propertyType]}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="break-words p-3">
                  {property.locality}
                  <br />
                  <span className="text-muted-foreground">{property.city}</span>
                </td>
                <td className="p-3">
                  {property.bhk
                    ? `${property.bhk} BHK`
                    : areaLabel(property.propertyType)}
                  <br />
                  <span className="text-muted-foreground">
                    {area(property)}
                  </span>
                </td>
                <td className="break-words p-3 font-medium">
                  {formatPrice(property.priceInr, property.transactionType)}
                  <br />
                  <span className="font-normal text-muted-foreground">
                    {transactions[property.transactionType]}
                  </span>
                </td>
                <td className="p-3">
                  <PropertyStatus property={property} />
                </td>
                <td className="p-3">
                  <time dateTime={property.updatedAt}>
                    {formatDate(property.updatedAt)}
                  </time>
                </td>
                <td className="p-2">
                  <PropertyActions property={property} showDetails />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
