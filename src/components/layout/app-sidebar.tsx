import { BriefcaseBusiness } from "lucide-react";
import Link from "next/link";
import { Brand } from "./brand";
import { navigation } from "./navigation";
import { cn } from "@/lib/utils";

export function AppSidebar({
  pathname,
  compact = false,
  onNavigate,
  live = false,
  agencyName,
}: {
  pathname: string;
  compact?: boolean;
  onNavigate?: () => void;
  live?: boolean;
  agencyName?: string;
}) {
  return (
    <div className="flex h-full flex-col gap-8 p-4">
      <Brand compact={compact} href={live ? "/dashboard" : "/"} />
      <div
        title={
          compact
            ? live
              ? (agencyName ?? "Your workspace")
              : "Prime Properties · Pune"
            : undefined
        }
        className={cn(
          "flex items-center gap-3 rounded-xl border border-border p-2",
          compact && "justify-center border-transparent",
        )}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <BriefcaseBusiness size={17} aria-hidden />
        </span>
        <div className={compact ? "sr-only" : ""}>
          <p className="break-words text-sm font-semibold">
            {live ? (agencyName ?? "Your workspace") : "Prime Properties"}
          </p>
          <p className="text-xs text-muted-foreground">
            {live ? "Propvia" : "Pune, Maharashtra"}
          </p>
        </div>
      </div>
      <nav aria-label="Workspace" className="space-y-1">
        {!compact && (
          <p className="px-3 pb-2 text-xs font-semibold text-muted-foreground">
            Workspace
          </p>
        )}
        {navigation.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              title={compact ? label : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium hover:bg-muted",
                active && "bg-muted text-foreground",
                compact && "justify-center px-0",
              )}
            >
              <Icon size={18} className="shrink-0" aria-hidden />
              <span className={compact ? "sr-only" : ""}>{label}</span>
            </Link>
          );
        })}
      </nav>
      <p
        className={cn(
          "mt-auto px-2 text-sm text-muted-foreground",
          compact && "sr-only",
        )}
      >
        {live ? "Your agency workspace" : "Fictional demo workspace"}
      </p>
    </div>
  );
}
