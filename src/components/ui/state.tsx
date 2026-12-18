"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AlertCircle, WifiOff } from "lucide-react";
import { brand } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { panel } from "@/features/properties/components/property-ui";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <section className={`${panel} p-6 sm:p-8`}>
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
      {action && <div className="mt-4 flex flex-wrap gap-2">{action}</div>}
    </section>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message,
  action,
  onRetry,
}: {
  title?: string;
  message: string;
  action?: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <section className={`${panel} border-destructive/30 p-5`}>
      <div className="flex items-start gap-3">
        <AlertCircle
          size={19}
          className="mt-0.5 shrink-0 text-destructive"
          aria-hidden
        />
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p role="alert" className="mt-1 text-sm text-muted-foreground">
            {message}
          </p>
          {(action || onRetry) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {action}
              {onRetry && (
                <Button type="button" variant="outline" onClick={onRetry}>
                  Try again
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function NetworkStatus({ live }: { live: boolean }) {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener("offline", update);
    window.addEventListener("online", update);
    update();
    return () => {
      window.removeEventListener("offline", update);
      window.removeEventListener("online", update);
    };
  }, []);

  if (!offline) return null;
  return (
    <div
      role="status"
      aria-live="assertive"
      className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-xl items-start gap-3 rounded-xl border border-warning/30 bg-card p-4 text-sm shadow-xl"
    >
      <WifiOff className="mt-0.5 shrink-0 text-warning" size={18} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">You’re offline</p>
        <p className="mt-1 text-muted-foreground">
          {live
            ? `Reconnect to refresh your workspace or save changes to ${brand.name}.`
            : "You can keep browsing saved demo data. Reconnect before refreshing."}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        className="shrink-0"
        onClick={() => window.location.reload()}
      >
        Retry
      </Button>
    </div>
  );
}
