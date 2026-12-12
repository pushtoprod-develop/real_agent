import type { Metadata } from "next";
import { z } from "zod";
import { MatchingPage } from "@/features/matching/components/matching-page";
export const metadata: Metadata = { title: "Property Matching" };
export default async function Page({ searchParams }: PageProps<"/matching">) {
  const { customerId } = await searchParams;
  const result = z.uuid().safeParse(customerId);
  return (
    <MatchingPage
      customerId={result.data}
      invalidId={customerId !== undefined && !result.success}
    />
  );
}
