"use client";

import type { ReactNode } from "react";
import { PhoneLink } from "@/components/ui/phone-link";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  areaLabel,
  furnishingLabels,
  propertyTypes,
  transactions,
} from "../constants";
import { exactRupees, formatDate, formatPrice } from "../format";
import { useProperty } from "../use-inventory";
import { PropertyActions } from "./property-actions";
import { PropertyForm } from "./property-form";
import { getPropertyImages } from "../actions";
import { useEffect, useState } from "react";
import {
  InventoryError,
  InventoryLoading,
  panel,
  PropertyPlaceholder,
  PropertyStatus,
} from "./property-ui";

function Back() {
  return (
    <Button asChild variant="outline">
      <Link href="/properties">Back to Inventory</Link>
    </Button>
  );
}

function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid min-w-0 gap-4 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words font-medium">
            {value || "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function PropertyDetail({
  id,
  edit = false,
}: {
  id: string;
  edit?: boolean;
}) {
  const state = useProperty(id);
  const [images, setImages] = useState<
    { url: string; alt: string; storagePath: string }[]
  >([]);
  useEffect(() => {
    void getPropertyImages(id).then(setImages);
  }, [id]);
  useEffect(() => {
    if (state.status === "ready" && state.data)
      window.dispatchEvent(
        new CustomEvent("propvia:property-title", {
          detail: state.data.title,
        }),
      );
  }, [state]);
  if (state.status === "loading") return <InventoryLoading compact />;
  if (state.status === "error") return <InventoryError error={state.error} />;
  const property = state.data;
  if (!property)
    return (
      <PageHeader
        title="Property not found"
        description="This listing isn’t available in this browser’s demo inventory."
        action={<Back />}
      />
    );
  if (edit) {
    if (property.archivedAt)
      return (
        <PageHeader
          title="Property is archived"
          description="Restore the listing before editing it."
          action={
            <Button asChild>
              <Link href={`/properties/${property.id}`}>View property</Link>
            </Button>
          }
        />
      );
    return (
      <>
        <PageHeader title="Edit Property" description={property.title} />
        <PropertyForm key={id} property={property} />
      </>
    );
  }

  const area = property.landAreaSqft ?? property.carpetAreaSqft;
  return (
    <>
      <PageHeader
        title={property.title}
        description={`${property.locality}, ${property.city}`}
      />
      <div className="space-y-5 break-words">
        <section
          className={`${panel} grid gap-5 p-5 md:grid-cols-[220px_minmax(0,1fr)]`}
        >
          <div className="grid gap-2">
            {images.length ? (
              images.map((image) => (
                <img
                  key={image.url}
                  src={image.url}
                  alt={image.alt}
                  loading="lazy"
                  decoding="async"
                  className="h-36 w-full rounded-lg object-cover"
                />
              ))
            ) : (
              <PropertyPlaceholder className="h-40" />
            )}
          </div>
          <div className="space-y-3">
            <PropertyStatus property={property} />
            <p className="text-3xl font-bold tracking-tight">
              {formatPrice(property.priceInr, property.transactionType)}
            </p>
            <p className="text-sm text-muted-foreground">
              Exact{" "}
              {property.transactionType === "RENT"
                ? "monthly rent"
                : "sale price"}{" "}
              {exactRupees(property.priceInr)}
            </p>
            <PropertyActions property={property} />
          </div>
        </section>
        <section className={`${panel} p-5`}>
          <h2 className="mb-4 font-semibold">Property details</h2>
          <Details
            items={[
              ["Property type", propertyTypes[property.propertyType]],
              ["Transaction type", transactions[property.transactionType]],
              ["Location", `${property.locality}, ${property.city}`],
              ["Society or project", property.societyName],
              ["Address", property.address],
              [
                areaLabel(property.propertyType),
                area === undefined
                  ? undefined
                  : `${area.toLocaleString("en-IN")} sq ft`,
              ],
              ...(property.bhk
                ? [["Configuration", `${property.bhk} BHK`] as [string, string]]
                : []),
              ...(property.furnishing
                ? [
                    ["Furnishing", furnishingLabels[property.furnishing]] as [
                      string,
                      string,
                    ],
                  ]
                : []),
              ["Created", formatDate(property.createdAt)],
              ["Last updated", formatDate(property.updatedAt)],
              ...(property.archivedAt
                ? [
                    ["Archived", formatDate(property.archivedAt)] as [
                      string,
                      string,
                    ],
                  ]
                : []),
              ["Description", property.description],
            ]}
          />
        </section>
        <section className="rounded-xl border border-border bg-muted p-5">
          <h2 className="font-semibold">Private information</h2>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">
            Fictional owner details and internal notes.
          </p>
          <Details
            items={[
              ["Owner name", property.ownerName],
              [
                "Owner phone number",
                <PhoneLink key="phone" phone={property.ownerPhone} />,
              ],
              ["Internal notes", property.internalNotes],
            ]}
          />
        </section>
      </div>
    </>
  );
}
