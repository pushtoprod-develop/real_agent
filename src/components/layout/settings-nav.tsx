import Link from "next/link";

export function SettingsNav({
  active,
}: {
  active: "profile" | "account" | "billing";
}) {
  const items = [
    [
      "profile",
      "/settings/profile",
      "Agent profile",
      "Your professional identity",
    ],
    ["account", "/account", "Account", "Workspace and access"],
    ["billing", "/account/billing", "Billing", "Trial and subscription"],
  ] as const;
  return (
    <nav aria-label="Settings" className="grid gap-3 sm:grid-cols-3">
      {items.map(([key, href, title, description]) => (
        <Link
          key={key}
          href={href}
          className={`rounded-xl border p-4 text-sm font-semibold transition-colors ${active === key ? "border-primary/30 bg-primary/5 text-primary" : "border-border bg-card hover:border-primary/40"}`}
        >
          {title}
          <span className="mt-1 block text-xs font-normal text-muted-foreground">
            {description}
          </span>
        </Link>
      ))}
    </nav>
  );
}
