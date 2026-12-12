import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { PropertyForm } from "@/features/properties/components/property-form";

export const metadata: Metadata = { title: "Add Property" };
export default function Page() {
  return (
    <>
      <PageHeader
        title="Add Property"
        description="Add a property to your inventory."
      />
      <PropertyForm />
    </>
  );
}
