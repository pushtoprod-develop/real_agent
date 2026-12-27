"use client";

import { createBrowserClient } from "@supabase/ssr";
import { ChevronRight, Menu as MenuIcon, PanelLeft, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useEffect } from "react";
import { useFormStatus } from "react-dom";
import { Spinner } from "@/components/ui/loading-indicator";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Button } from "@/components/ui/button";
import { WorkspaceContext } from "@/features/workspace/context";
import { DEMO_USER_ID } from "@/features/properties/constants";
import { AppSidebar } from "./app-sidebar";
import { navigation } from "./navigation";

function SignOutMenuItem() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      role="menuitem"
      disabled={pending}
      aria-busy={pending || undefined}
      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted disabled:cursor-progress"
    >
      {pending && <Spinner />}
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}

export function AppShell({
  children,
  live = false,
  email,
  agentName,
  agencyName,
  isAdmin = !live,
  userId = DEMO_USER_ID,
  signOutAction,
}: {
  children: ReactNode;
  live?: boolean;
  email?: string;
  agentName?: string;
  agencyName?: string;
  /** Hides admin-only controls. The server and database enforce the role. */
  isAdmin?: boolean;
  userId?: string;
  signOutAction?: () => Promise<void>;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const accountLabel = email || "Account";
  const initials = email ? email.slice(0, 1).toLocaleUpperCase() : "A";
  const [compact, setCompact] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [inactivityWarning, setInactivityWarning] = useState(false);
  const [propertyTitle, setPropertyTitle] = useState("");
  const current = navigation.find(
    ({ href }) => pathname === href || pathname.startsWith(href + "/"),
  );
  const pageLabel = pathname.match(/^\/properties\/[^/]+\/edit$/)
    ? "Edit Property"
    : pathname.match(/^\/properties\/[^/]+$/)
      ? propertyTitle || "Property Details"
      : pathname.match(/^\/customers\/[^/]+\/edit$/)
        ? "Edit Customer"
        : pathname.match(/^\/customers\/[^/]+$/)
          ? propertyTitle || "Customer Details"
          : (current?.label ?? "Workspace");
  const isPropertyEdit = pathname.match(/^\/properties\/[^/]+\/edit$/);
  const isCustomerRoute = pathname.startsWith("/customers/");

  useEffect(() => {
    const listener = (event: Event) =>
      setPropertyTitle((event as CustomEvent<string>).detail);
    window.addEventListener("propvia:property-title", listener);
    return () => window.removeEventListener("propvia:property-title", listener);
  }, [pathname]);

  useEffect(() => {
    if (!live) return;
    const timeoutMs = 30 * 60 * 1000;
    let timer: ReturnType<typeof setTimeout>;
    let warningTimer: ReturnType<typeof setTimeout>;
    const reset = (activity = false) => {
      clearTimeout(timer);
      clearTimeout(warningTimer);
      if (activity) setInactivityWarning(false);
      warningTimer = setTimeout(
        () => {
          setInactivityWarning(true);
          window.dispatchEvent(new Event("propvia:session-expiring"));
        },
        timeoutMs - 60 * 1000,
      );
      timer = setTimeout(async () => {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
        if (url && key) await createBrowserClient(url, key).auth.signOut();
        router.replace("/login?expired=inactivity");
      }, timeoutMs);
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"];
    const handleActivity = () => reset(true);
    events.forEach((event) =>
      window.addEventListener(event, handleActivity, { passive: true }),
    );
    reset();
    return () => {
      clearTimeout(timer);
      clearTimeout(warningTimer);
      events.forEach((event) =>
        window.removeEventListener(event, handleActivity),
      );
    };
  }, [live, router]);

  return (
    <WorkspaceContext.Provider
      value={{
        agencyName: agencyName ?? "Prime Properties",
        agentName: agentName ?? email ?? "Aarav Mehta",
        live,
        isAdmin,
        userId,
      }}
    >
      <div className="flex min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3"
        >
          Skip to content
        </a>
        <aside
          id="desktop-sidebar"
          className={`sticky top-0 hidden h-dvh shrink-0 overflow-y-auto border-r border-border bg-card lg:block ${compact ? "w-[76px]" : "w-64"}`}
        >
          <AppSidebar
            pathname={pathname}
            compact={compact}
            live={live}
            agencyName={agencyName}
          />
        </aside>
        <div className="min-w-0 flex-1">
          <header className="flex min-h-17 items-center justify-between gap-2 border-b border-border bg-card px-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="hidden lg:inline-flex"
                aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!compact}
                aria-controls="desktop-sidebar"
                onClick={() => setCompact(!compact)}
              >
                <PanelLeft size={19} aria-hidden />
              </Button>
              <details
                className="group lg:hidden"
                data-mobile-nav
                suppressHydrationWarning
                onToggle={(event) => setMobileOpen(event.currentTarget.open)}
              >
                <summary
                  className="inline-flex min-h-11 min-w-11 list-none items-center justify-center rounded-lg px-0 text-sm font-semibold hover:bg-muted [&::-webkit-details-marker]:hidden"
                  aria-label="Open navigation"
                  role="button"
                >
                  <MenuIcon size={20} aria-hidden />
                </summary>
                <div
                  className="fixed inset-0 z-40 bg-secondary/45"
                  aria-hidden={!mobileOpen}
                >
                  <aside
                    id="mobile-navigation"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Workspace navigation"
                    className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[90vw] flex-col overflow-y-auto bg-card shadow-xl"
                  >
                    <button
                      type="button"
                      aria-label="Close navigation"
                      className="absolute right-2 top-3 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-muted"
                      onClick={() => {
                        setMobileOpen(false);
                        const details =
                          document.querySelector<HTMLDetailsElement>(
                            "details[data-mobile-nav]",
                          );
                        if (details) details.open = false;
                      }}
                    >
                      <X size={18} aria-hidden />
                    </button>
                    <AppSidebar
                      pathname={pathname}
                      live={live}
                      agencyName={agencyName}
                      onNavigate={() => {
                        setMobileOpen(false);
                        const details =
                          document.querySelector<HTMLDetailsElement>(
                            "details[data-mobile-nav]",
                          );
                        if (details) details.open = false;
                      }}
                    />
                  </aside>
                </div>
              </details>
              <nav
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-2 text-sm"
              >
                <Link
                  href="/"
                  className="hidden text-muted-foreground hover:text-primary sm:inline"
                >
                  Home
                </Link>
                <ChevronRight
                  size={14}
                  aria-hidden
                  className="hidden sm:block"
                />
                {(pathname.startsWith("/properties/") ||
                  pathname.startsWith("/customers/")) && (
                  <>
                    <Link
                      href={
                        pathname.startsWith("/customers/")
                          ? "/customers"
                          : "/properties"
                      }
                      className="hidden text-muted-foreground hover:text-primary sm:inline"
                    >
                      {pathname.startsWith("/customers/")
                        ? "Customers"
                        : "Properties"}
                    </Link>
                    <ChevronRight
                      size={14}
                      aria-hidden
                      className="hidden sm:block"
                    />
                  </>
                )}
                {isPropertyEdit && propertyTitle && (
                  <>
                    <Link
                      href={pathname.replace(/\/edit$/, "")}
                      className="hidden max-w-56 truncate text-muted-foreground hover:text-primary sm:inline"
                    >
                      {propertyTitle}
                    </Link>
                    <ChevronRight
                      size={14}
                      aria-hidden
                      className="hidden sm:block"
                    />
                  </>
                )}
                {isCustomerRoute &&
                  pathname.endsWith("/edit") &&
                  propertyTitle && (
                    <>
                      <Link
                        href={pathname.replace(/\/edit$/, "")}
                        className="hidden max-w-56 truncate text-muted-foreground hover:text-primary sm:inline"
                      >
                        {propertyTitle}
                      </Link>
                      {pathname.endsWith("/edit") && (
                        <ChevronRight
                          size={14}
                          aria-hidden
                          className="hidden sm:block"
                        />
                      )}
                    </>
                  )}
                <span aria-current="page" className="truncate font-medium">
                  {pageLabel}
                </span>
              </nav>
            </div>
            <details className="relative" suppressHydrationWarning>
              <summary
                className="inline-flex min-h-11 list-none items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold hover:bg-muted [&::-webkit-details-marker]:hidden"
                aria-label={live ? "Account menu" : "Demo profile"}
                role="button"
              >
                <span className="grid size-8 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  {live ? initials : "AM"}
                </span>
              </summary>
              <div
                id="account-menu"
                role="menu"
                className="absolute right-0 top-full z-30 mt-2 min-w-52 rounded-xl border border-border bg-card p-2 shadow-lg"
              >
                <div className="px-3 py-2 text-sm text-muted-foreground">
                  {live ? (
                    <>
                      <span className="block font-medium text-foreground">
                        Signed in as
                      </span>
                      <span className="block max-w-64 break-all">
                        {accountLabel}
                      </span>
                    </>
                  ) : (
                    "Aarav Mehta · Demo agent"
                  )}
                </div>
                <Link
                  href="/settings"
                  role="menuitem"
                  className="block rounded-lg px-3 py-2 text-sm hover:bg-muted"
                >
                  Workspace settings
                </Link>
                <ThemeToggle />
                {live && signOutAction && (
                  <form action={signOutAction}>
                    <SignOutMenuItem />
                  </form>
                )}
              </div>
            </details>
          </header>
          <main
            id="main"
            tabIndex={-1}
            className="mx-auto max-w-[1440px] px-4 py-7 sm:px-8 sm:py-9"
          >
            {children}
          </main>
          {live && inactivityWarning && (
            <div
              role="status"
              aria-live="assertive"
              className="fixed inset-x-4 top-20 z-40 mx-auto max-w-xl rounded-xl border border-warning/30 bg-card p-4 text-sm shadow-xl"
            >
              <p className="font-semibold">Your session will expire soon</p>
              <p className="mt-1 text-muted-foreground">
                We’ve saved your form draft locally. Continue working to stay
                signed in, or save your changes now.
              </p>
            </div>
          )}
        </div>
      </div>
    </WorkspaceContext.Provider>
  );
}
