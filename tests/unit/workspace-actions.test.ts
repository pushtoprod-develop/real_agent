import { beforeEach, expect, test, vi } from "vitest";

const { claims, membership, service, rpc } = vi.hoisted(() => ({
  claims: vi.fn(),
  membership: vi.fn(),
  service: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("@/lib/supabase/config", () => ({
  supabaseConfig: () => ({ url: "https://example.test", key: "public" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getClaims: claims },
    rpc,
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: membership }) }),
    }),
  }),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: service }));
import { workspaceAction } from "@/features/workspace/actions";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SUPABASE_SECRET_KEY", "server-secret");
  rpc.mockResolvedValue({ data: null, error: null });
});

test("rejects invalid record IDs before authentication or database writes", async () => {
  const result = await workspaceAction({
    type: "property-archive",
    id: "bad-id",
  });
  expect(result.ok).toBe(false);
  expect(claims).not.toHaveBeenCalled();
  expect(service).not.toHaveBeenCalled();
});

test("rejects anonymous updates before creating a privileged client", async () => {
  claims.mockResolvedValue({ data: null, error: null });
  const result = await workspaceAction({
    type: "property-archive",
    id: "11111111-1111-4111-8111-111111111111",
  });
  expect(result.ok).toBe(false);
  expect(service).not.toHaveBeenCalled();
});

test("rejects updates when agency membership cannot be verified", async () => {
  claims.mockResolvedValue({ data: { claims: { sub: "user" } }, error: null });
  membership.mockResolvedValue({ data: null, error: null });
  const result = await workspaceAction({
    type: "property-archive",
    id: "11111111-1111-4111-8111-111111111111",
  });
  expect(result.ok).toBe(false);
  expect(service).not.toHaveBeenCalled();
});

test("routes shortlist writes through the authenticated database RPC", async () => {
  claims.mockResolvedValue({ data: { claims: { sub: "user" } }, error: null });
  membership.mockResolvedValue({ data: { agency_id: "agency" }, error: null });
  const result = await workspaceAction({
    type: "shortlist-add",
    customerId: "11111111-1111-4111-8111-111111111111",
    propertyId: "22222222-2222-4222-8222-222222222222",
  });
  expect(result).toEqual({ ok: true, data: true });
  expect(rpc).toHaveBeenCalledWith("mutate_shortlist", {
    target_customer: "11111111-1111-4111-8111-111111111111",
    target_property: "22222222-2222-4222-8222-222222222222",
    operation: "add",
  });
  expect(service).not.toHaveBeenCalled();
});
