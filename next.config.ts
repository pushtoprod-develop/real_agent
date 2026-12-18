import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

import { supabaseConfig } from "./src/lib/supabase/config";

supabaseConfig();

const config: NextConfig = {
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
  // The development server is intentionally reachable from a phone on the
  // same network. Allow the HMR origin as well so mobile browsers receive the
  // client bundle and hydrate interactive controls normally.
  allowedDevOrigins: (
    process.env.NEXT_ALLOWED_DEV_ORIGINS ?? "localhost,127.0.0.1"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
};

export default config;
