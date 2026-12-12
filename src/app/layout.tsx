import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { NetworkStatus } from "@/components/ui/state";
import { supabaseConfig } from "@/lib/supabase/config";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Propvia", template: "%s | Propvia" },
  description: "Manage. Match. Close. A workspace for real estate agents.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={GeistSans.variable}>
      <body>
        {children}
        <NetworkStatus live={Boolean(supabaseConfig())} />
      </body>
    </html>
  );
}
