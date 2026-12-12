import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { CustomerForm } from "@/features/customers/components/customer-form";
export const metadata: Metadata = { title: "Add Customer" };
export default function Page() {
  return (
    <>
      <PageHeader
        title="Add Customer"
        description="Capture a customer enquiry and its property requirements."
      />
      <CustomerForm />
    </>
  );
}
