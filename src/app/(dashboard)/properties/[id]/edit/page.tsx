import type { Metadata } from "next";
import { PropertyDetail } from "@/features/properties/components/property-detail";

export const metadata: Metadata = { title: "Edit Property" };
export default async function Page({
  params,
}: PageProps<"/properties/[id]/edit">) {
  const { id } = await params;
  return <PropertyDetail id={id} edit />;
}
