import type { Metadata } from "next";
import { CustomerDetail } from "@/features/customers/components/customer-detail";
export const metadata: Metadata = { title: "Edit Customer" };
export default async function Page({
  params,
}: PageProps<"/customers/[id]/edit">) {
  return <CustomerDetail id={(await params).id} edit />;
}
