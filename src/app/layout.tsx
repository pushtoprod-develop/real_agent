import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { NetworkStatus } from "@/components/ui/state";
import { brand } from "@/lib/brand";
import { supabaseConfig } from "@/lib/supabase/config";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: brand.name, template: `%s | ${brand.shortName}` },
  description: `${brand.tagline} A workspace for real estate agents.`,
  ...(brand.assetDir && {
    icons: {
      icon: `${brand.assetDir}/icon.png`,
      apple: `${brand.assetDir}/apple-icon.png`,
    },
    openGraph: {
      title: brand.name,
      description: brand.tagline,
      images: [`${brand.assetDir}/og.png`],
    },
  }),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      className={GeistSans.variable}
      style={
        {
          "--primary": brand.primary,
          "--primary-foreground": brand.primaryForeground,
          "--ring": brand.primary,
        } as React.CSSProperties
      }
    >
      <body>
        {children}
        <NetworkStatus live={Boolean(supabaseConfig())} />
      </body>
    </html>
  );
}
