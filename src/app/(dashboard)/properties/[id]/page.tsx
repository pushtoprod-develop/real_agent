import type { Metadata } from "next";
import { PropertyDetail } from "@/features/properties/components/property-detail";

export const metadata: Metadata = { title: "Property Details" };
export default async function Page({ params }: PageProps<"/properties/[id]">) {
  const { id } = await params;
  return <PropertyDetail id={id} />;
}
