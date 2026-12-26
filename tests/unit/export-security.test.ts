import { beforeEach, expect, test, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  claims: vi.fn(),
  membership: vi.fn(),
  rows: vi.fn(),
  record: vi.fn(),
}));
vi.mock("@/lib/supabase/config", () => ({
  supabaseConfig: () => ({ url: "https://example.test", key: "public" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getClaims: mocks.claims },
    from: (table: string) => ({
      select: () => ({
        eq: (column: string, value: string) => ({
          maybeSingle: mocks.membership,
          order: () => ({ range: () => mocks.rows(table, column, value) }),
        }),
      }),
    }),
  }),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    rpc: mocks.record,
    from: (table: string) => ({
      select: () => ({
        eq: (column: string, value: string) => ({
          order: () => ({ range: () => mocks.rows(table, column, value) }),
        }),
      }),
    }),
  }),
}));
import { GET } from "@/app/api/export/route";
beforeEach(() => {
  vi.clearAllMocks();
  process.env.SUPABASE_SECRET_KEY = "test-secret";
  mocks.claims.mockResolvedValue({
    data: { claims: { sub: "user" } },
    error: null,
  });
  mocks.membership.mockResolvedValue({
    data: { agency_id: "agency-a", role: "ADMIN" },
    error: null,
  });
  mocks.rows.mockResolvedValue({ data: [], error: null });
  mocks.record.mockResolvedValue({ data: null, error: null });
});
test("anonymous requests cannot export", async () => {
  mocks.claims.mockResolvedValue({ data: null, error: null });
  expect((await GET()).status).toBe(401);
  expect(mocks.rows).not.toHaveBeenCalled();
});
test("agents cannot export", async () => {
  mocks.membership.mockResolvedValue({
    data: { agency_id: "agency-a", role: "AGENT" },
    error: null,
  });
  expect((await GET()).status).toBe(403);
  expect(mocks.rows).not.toHaveBeenCalled();
});
test("admins can export only their own agency without caching", async () => {
  mocks.rows.mockResolvedValue({
    data: [{ data: { name: "=example" } }],
    error: null,
  });
  const response = await GET();
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("content-type")).toContain("application/json");
  expect(mocks.rows).toHaveBeenCalledTimes(5);
  for (const call of mocks.rows.mock.calls)
    expect(call.slice(1)).toEqual(["agency_id", "agency-a"]);
  expect(mocks.record).toHaveBeenCalledExactlyOnceWith(
    "record_security_event",
    { actor: "user", agency: "agency-a", event_action: "EXPORT" },
  );
});
test.each([
  ["PT429", 429],
  ["42501", 403],
  ["XX000", 500],
])("no data is read when logging fails with %s", async (code, status) => {
  mocks.record.mockResolvedValue({ data: null, error: { code } });
  const response = await GET();
  expect(response.status).toBe(status);
  expect(mocks.rows).not.toHaveBeenCalled();
});
