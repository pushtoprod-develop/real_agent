import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 py-20">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <Button asChild className="mt-5">
        <Link href="/dashboard">Return to dashboard</Link>
      </Button>
    </main>
  );
}
