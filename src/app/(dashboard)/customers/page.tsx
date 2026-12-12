import type { Metadata } from "next";
import { CustomerList } from "@/features/customers/components/customer-list";
export const metadata: Metadata = { title: "Customers" };
export default function Page() {
  return <CustomerList />;
}
