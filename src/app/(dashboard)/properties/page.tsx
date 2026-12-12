import type { Metadata } from "next";
import { InventoryPage } from "@/features/properties/components/inventory-page";

export const metadata: Metadata = { title: "Property Inventory" };
export default function Page() {
  return <InventoryPage />;
}
