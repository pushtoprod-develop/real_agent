import { Buffer } from "node:buffer";

function hasJwtRole(key: string, role: string, ref?: string) {
  try {
    const parts = key.split(".");
    if (parts.length !== 3) return false;
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    return claims.role === role && (!ref || claims.ref === ref);
  } catch {
    return false;
  }
}

export function supabaseConfig(
  env: Record<string, string | undefined> = {
    ...process.env,
    NEXT_PUBLIC_WORKSPACE_MODE: process.env.NEXT_PUBLIC_WORKSPACE_MODE,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  },
) {
  const environment = env.APP_ENV ?? "local";
  const mode = env.NEXT_PUBLIC_WORKSPACE_MODE || "supabase";
  if (
    !["local", "prod"].includes(environment) ||
    (env.NODE_ENV === "production" && !env.APP_ENV) ||
    (env.NODE_ENV === "development" && environment !== "local")
  ) {
    throw new Error("APP_ENV must be local or prod and match the build.");
  }

  const publicUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secret = env.SUPABASE_SECRET_KEY;
  if (
    mode === "demo" &&
    environment === "local" &&
    !publicUrl &&
    !key &&
    !secret
  )
    return null;
  if (mode !== "supabase")
    throw new Error(
      "Workspace mode must be supabase outside an isolated local demo.",
    );

  const local = environment === "local";
  const url = publicUrl || (local ? "http://127.0.0.1:54321" : "");
  const ref = /^https:\/\/([a-z0-9]{20})\.supabase\.co$/.exec(url)?.[1];
  if (local ? url !== "http://127.0.0.1:54321" : !ref) {
    throw new Error("Supabase URL does not match the expected environment.");
  }
  if (
    !key ||
    !secret ||
    (!/^sb_publishable_[\w-]+$/.test(key) && !hasJwtRole(key, "anon", ref)) ||
    (!/^sb_secret_[\w-]+$/.test(secret) &&
      !hasJwtRole(secret, "service_role", ref))
  ) {
    throw new Error(
      "Supabase publishable and server credentials are required.",
    );
  }

  const origin = URL.parse(env.APP_URL ?? "");
  if (
    !origin ||
    env.APP_URL !== origin.origin ||
    (local
      ? origin.protocol !== "http:" ||
        !["localhost", "127.0.0.1"].includes(origin.hostname)
      : origin.protocol !== "https:")
  ) {
    throw new Error(
      "APP_URL must be the canonical origin for this environment.",
    );
  }
  return { url, key, origin: origin.origin };
}
