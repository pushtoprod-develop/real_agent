import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check, CircleHelp, Layers3 } from "lucide-react";
import { z } from "zod";
import { Brand } from "@/components/layout/brand";
import { Button } from "@/components/ui/button";
import {
  coreFeatures,
  formatPaise,
  FOUNDING_CAP,
  FOUNDING_MONTHS,
  plans,
  professionalSavings,
  TRIAL_DAYS,
  type Interval,
} from "@/features/billing/plans";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Explore Propvia plans for real estate agents and agencies.",
};

const intervalText: Record<Interval, string> = {
  monthly: "month",
  annual: "year",
};

export default async function PricingPage({
  searchParams,
}: PageProps<"/pricing">) {
  const interval =
    (await searchParams).billing === "annual" ? "annual" : "monthly";
  const professional = plans.PROFESSIONAL;
  const founding = plans.FOUNDING;
  const agency = plans.AGENCY;
  const price = professional.prices[interval];
  const savings = professionalSavings();
  const contact = z.email().safeParse(process.env.BILLING_CONTACT_EMAIL);
  const contactLink = (subject: string) =>
    `mailto:${contact.data}?subject=${encodeURIComponent(subject)}`;

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-20 max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <Brand />
          <Button asChild variant="outline">
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <section className="mx-auto max-w-3xl py-12 text-center sm:py-16">
          <h1 className="text-pretty text-4xl font-bold tracking-tight sm:text-6xl">
            Simple pricing for your real estate business.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-base text-muted-foreground sm:text-lg">
            Manage properties, match customers and share listings from one
            organised workspace.
          </p>
          <nav
            aria-label="Billing interval"
            className="mt-7 inline-flex gap-1 rounded-xl border border-border bg-card p-1"
          >
            {(["monthly", "annual"] as const).map((option) => (
              <Button
                key={option}
                asChild
                variant={interval === option ? "default" : "ghost"}
              >
                <Link
                  href={
                    option === "monthly"
                      ? "/pricing"
                      : "/pricing?billing=annual"
                  }
                  aria-current={interval === option ? "true" : undefined}
                  scroll={false}
                >
                  {option === "monthly" ? "Monthly" : "Annual"}
                </Link>
              </Button>
            ))}
          </nav>
        </section>

        <div className="grid items-start gap-5 lg:grid-cols-[1.25fr_1fr]">
          <section
            aria-labelledby="professional-plan"
            className="overflow-hidden rounded-2xl border border-primary/30 bg-card shadow-sm"
          >
            <div className="bg-secondary p-6 text-secondary-foreground sm:p-8">
              <Layers3 size={25} className="text-indigo-300" aria-hidden />
              <h2 id="professional-plan" className="mt-4 text-2xl font-bold">
                {professional.name}
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                For an independent agent managing their own inventory and
                enquiries.
              </p>
              {price !== undefined && (
                <p className="mt-6 flex flex-wrap items-baseline gap-2">
                  <strong className="text-4xl tracking-tight sm:text-5xl">
                    {formatPaise(price)}
                  </strong>
                  <span className="text-sm text-slate-300">
                    per {intervalText[interval]}
                  </span>
                </p>
              )}
              {interval === "annual" && savings && savings.savings > 0 && (
                <p className="mt-3 text-sm text-slate-300">
                  Billed annually. Save {formatPaise(savings.savings)} compared
                  with {formatPaise(savings.monthlyBilledForYear)} for 12
                  monthly payments.
                </p>
              )}
            </div>
            <div className="p-6 sm:p-8">
              <ul className="grid gap-3 text-sm sm:grid-cols-2">
                {[
                  "One agent account",
                  ...Object.values(coreFeatures),
                  "Standard support",
                ].map((label) => (
                  <li key={label} className="flex items-start gap-2">
                    <Check
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-primary"
                    />
                    {label}
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex flex-wrap gap-2">
                <Button asChild>
                  <Link href="/register">Start your workspace</Link>
                </Button>
                <Button asChild variant="outline">
                  <a href="#free-trial">Free trial details</a>
                </Button>
              </div>
            </div>
          </section>

          <div className="grid gap-5">
            <section
              aria-labelledby="founding-plan"
              className="rounded-2xl border border-border bg-card p-6 sm:p-7"
            >
              <p className="text-sm font-semibold text-primary">
                Invitation only
              </p>
              <h2 id="founding-plan" className="mt-2 text-2xl font-bold">
                {founding.name}
              </h2>
              {founding.prices.monthly !== undefined && (
                <p className="mt-3 text-lg font-semibold">
                  {formatPaise(founding.prices.monthly)} per month
                </p>
              )}
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Introductory pricing for {FOUNDING_MONTHS} months for the first{" "}
                {FOUNDING_CAP} approved agencies. Includes the core workspace,
                one agent account and personal onboarding.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Renewal pricing will be disclosed and agreed before activation.
              </p>
            </section>
            <section
              aria-labelledby="agency-plan"
              className="rounded-2xl border border-border bg-card p-6 sm:p-7"
            >
              <p className="text-sm font-semibold text-primary">Coming soon</p>
              <h2 id="agency-plan" className="mt-2 text-2xl font-bold">
                {agency.name}
              </h2>
              {agency.prices.monthly !== undefined && (
                <p className="mt-3 text-lg font-semibold">
                  Planned at {formatPaise(agency.prices.monthly)} per month
                </p>
              )}
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Planned for up to {agency.agentLimit} agent accounts, with team
                management, customer assignment and business reports.
              </p>
              {contact.success && (
                <Button asChild variant="outline" className="mt-4">
                  <a href={contactLink("Propvia agency enquiry")}>
                    Contact us about Agency{" "}
                    <ArrowUpRight aria-hidden size={15} />
                  </a>
                </Button>
              )}
            </section>
          </div>
        </div>

        <section
          id="free-trial"
          aria-labelledby="trial-heading"
          className="mt-10 scroll-mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-6 sm:p-8"
        >
          <h2 id="trial-heading" className="text-xl font-bold">
            {TRIAL_DAYS}-day free trial
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            When registration opens, eligible agencies can try the core
            workspace for {TRIAL_DAYS} days without payment. Create an account
            to get started.
          </p>
          {contact.success && (
            <Button asChild variant="outline" className="mt-4">
              <a href={contactLink("Propvia demo request")}>
                Request a demo <ArrowUpRight aria-hidden size={15} />
              </a>
            </Button>
          )}
        </section>

        <section aria-labelledby="faq-heading" className="mt-12">
          <h2
            id="faq-heading"
            className="flex items-center gap-2 text-xl font-bold"
          >
            <CircleHelp aria-hidden className="size-5 text-primary" />
            Frequently asked questions
          </h2>
          <div className="mt-4 divide-y divide-border rounded-2xl border border-border bg-card">
            {[
              [
                "Can I subscribe today?",
                "Subscription activation is pending. Create an account to start your workspace.",
              ],
              [
                "How does annual billing work?",
                "The displayed annual price covers one year. The savings compare that price with twelve monthly payments.",
              ],
              [
                "What happens after my free trial?",
                "The planned trial ends automatically without a charge. Activation will require your choice of plan and verified payment.",
              ],
              [
                "Can I choose the Founding Customer plan?",
                "Founding pricing is available by invitation and approval.",
              ],
            ].map(([question, answer]) => (
              <details key={question} className="p-4 sm:px-6">
                <summary className="cursor-pointer font-medium">
                  {question}
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
