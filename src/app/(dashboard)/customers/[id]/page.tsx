import type { Metadata } from "next";
import { CustomerDetail } from "@/features/customers/components/customer-detail";
export const metadata: Metadata = { title: "Customer Details" };
export default async function Page({ params }: PageProps<"/customers/[id]">) {
  return <CustomerDetail id={(await params).id} />;
}
