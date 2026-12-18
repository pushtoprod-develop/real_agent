import { expect, test } from "vitest";
import { supabaseConfig } from "@/lib/supabase/config";

const ref = "abcdefghijklmnopqrst";
const local = {
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  SUPABASE_SECRET_KEY: "sb_secret_test",
  APP_URL: "http://localhost:3000",
};
const prod = {
  ...local,
  APP_ENV: "prod",
  APP_URL: "https://app.example.test",
  NEXT_PUBLIC_SUPABASE_URL: `https://${ref}.supabase.co`,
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

test("prod requires a hosted Supabase project URL and an HTTPS origin", () => {
  expect(supabaseConfig(prod)?.url).toBe(prod.NEXT_PUBLIC_SUPABASE_URL);
  expect(() => supabaseConfig({ ...prod, APP_ENV: "staging" })).toThrow();
  expect(() =>
    supabaseConfig({ ...prod, NEXT_PUBLIC_SUPABASE_URL: undefined }),
  ).toThrow();
  expect(() =>
    supabaseConfig({
      ...prod,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    }),
  ).toThrow();
  expect(() =>
    supabaseConfig({ ...prod, APP_URL: "http://app.example.test" }),
  ).toThrow();
  expect(() => supabaseConfig({ ...prod, NODE_ENV: "development" })).toThrow();
});

test("prod rejects demo mode and privileged keys in public configuration", () => {
  expect(() =>
    supabaseConfig({ ...prod, NEXT_PUBLIC_WORKSPACE_MODE: "demo" }),
  ).toThrow();
  expect(() =>
    supabaseConfig({
      ...prod,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_test",
    }),
  ).toThrow();
});
