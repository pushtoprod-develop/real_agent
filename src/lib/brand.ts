import { z } from "zod";

// Brand settings come from build-time environment variables. Each NEXT_PUBLIC_*
// variable must be referenced literally so Next.js inlines it for client code.
// Defaults keep today's Realty Workspace values.
const hex = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour such as #0f766e");
const text = (max: number) => z.string().trim().min(1).max(max);

const schema = z
  .object({
    name: text(60),
    shortName: text(30),
    tagline: text(120),
    assetDir: z
      .string()
      .regex(/^\/brands\/[a-z0-9-]+$/, "Use a path like /brands/sharma")
      .optional(),
    primary: hex,
    primaryForeground: hex,
    supportEmail: z.string().email().optional(),
  })
  .refine((b) => contrastRatio(b.primary, b.primaryForeground) >= 4.5, {
    message: "Primary text colour needs a contrast ratio of at least 4.5:1",
    path: ["primaryForeground"],
  });

export type Brand = z.infer<typeof schema>;

const blank = (value: string | undefined) => value?.trim() || undefined;

export function parseBrand(env: Record<string, string | undefined>): Brand {
  return schema.parse({
    name: blank(env.name) ?? "Realty Workspace",
    shortName: blank(env.shortName) ?? blank(env.name) ?? "Realty Workspace",
    tagline: blank(env.tagline) ?? "Manage. Match. Close.",
    assetDir: blank(env.assetDir),
    primary: blank(env.primary) ?? "#fafafa",
    primaryForeground: blank(env.primaryForeground) ?? "#18181b",
    supportEmail: blank(env.supportEmail),
  });
}

export const brand: Brand = parseBrand({
  name: process.env.NEXT_PUBLIC_BRAND_NAME,
  shortName: process.env.NEXT_PUBLIC_BRAND_SHORT_NAME,
  tagline: process.env.NEXT_PUBLIC_BRAND_TAGLINE,
  assetDir: process.env.NEXT_PUBLIC_BRAND_ASSET_DIR,
  primary: process.env.NEXT_PUBLIC_BRAND_PRIMARY,
  primaryForeground: process.env.NEXT_PUBLIC_BRAND_PRIMARY_FOREGROUND,
  supportEmail: process.env.NEXT_PUBLIC_BRAND_SUPPORT_EMAIL,
});

function channel(value: number) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) =>
    channel(Number.parseInt(color.slice(i, i + 2), 16)),
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrastRatio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Server-only settings; read at call time and never sent to the browser. */
export function filePrefix() {
  const value = blank(process.env.BRAND_FILE_PREFIX) ?? "propvia";
  return z
    .string()
    .regex(/^[a-z0-9-]{1,30}$/)
    .parse(value);
}

export function agencySignupAllowed() {
  return blank(process.env.ALLOW_AGENCY_SIGNUP) !== "false";
}
