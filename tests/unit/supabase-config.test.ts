import { expect, test } from "vitest";
import { supabaseConfig } from "@/lib/supabase/config";

const staging = "abcdefghijklmnopqrst";
const production = "zyxwvutsrqponmlkjihg";
const local = {
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  SUPABASE_SECRET_KEY: "sb_secret_test",
  APP_URL: "http://localhost:3000",
};
const hosted = {
  ...local,
  APP_ENV: "staging",
  APP_URL: "https://staging.example.test",
  VERCEL_ENV: "preview",
  SUPABASE_STAGING_PROJECT_REF: staging,
  SUPABASE_PRODUCTION_PROJECT_REF: production,
  NEXT_PUBLIC_SUPABASE_URL: `https://${staging}.supabase.co`,
};

test("local defaults to loopback and requires explicit demo mode", () => {
  expect(supabaseConfig(local)?.url).toBe("http://127.0.0.1:54321");
  expect(() => supabaseConfig({})).toThrow();
  expect(supabaseConfig({ NEXT_PUBLIC_WORKSPACE_MODE: "demo" })).toBeNull();
  expect(() =>
    supabaseConfig({
      NODE_ENV: "production",
      NEXT_PUBLIC_WORKSPACE_MODE: "demo",
    }),
  ).toThrow();
});

test("deployment stage and exact project URL must match distinct pinned references", () => {
  expect(supabaseConfig(hosted)?.url).toBe(hosted.NEXT_PUBLIC_SUPABASE_URL);
  expect(() => supabaseConfig({ ...hosted, APP_ENV: "local" })).toThrow();
  expect(() =>
    supabaseConfig({ ...hosted, VERCEL_ENV: "production" }),
  ).toThrow();
  expect(() =>
    supabaseConfig({
      ...hosted,
      NEXT_PUBLIC_SUPABASE_URL: `https://${production}.supabase.co`,
    }),
  ).toThrow();
  expect(() =>
    supabaseConfig({ ...hosted, SUPABASE_PRODUCTION_PROJECT_REF: staging }),
  ).toThrow();
  expect(() =>
    supabaseConfig({ ...hosted, NODE_ENV: "development" }),
  ).toThrow();
});

test("production rejects demo mode and privileged keys in public configuration", () => {
  const live = {
    ...hosted,
    APP_ENV: "production",
    VERCEL_ENV: "production",
    NEXT_PUBLIC_SUPABASE_URL: `https://${production}.supabase.co`,
  };
  expect(supabaseConfig(live)?.url).toBe(live.NEXT_PUBLIC_SUPABASE_URL);
  expect(() =>
    supabaseConfig({ ...live, NEXT_PUBLIC_WORKSPACE_MODE: "demo" }),
  ).toThrow();
  expect(() =>
    supabaseConfig({
      ...live,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_test",
    }),
  ).toThrow();
});
