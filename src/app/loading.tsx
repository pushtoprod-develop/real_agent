import { brand } from "@/lib/brand";
import { LoadingIndicator } from "@/components/ui/loading-indicator";

export default function Loading() {
  return (
    <div
      role="status"
      className="grid min-h-dvh place-items-center bg-background px-5"
    >
      <LoadingIndicator label={`Loading ${brand.name}…`} />
    </div>
  );
}
