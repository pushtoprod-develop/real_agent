// Proves agency isolation over HTTP with real access tokens on the local stack.
// Creates temporary users and agencies, then removes them.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));

// Keys come from the running local stack, never from an environment file.
const status = JSON.parse(
  execFileSync("supabase", ["status", "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: "1" },
  }),
);
const url = status.API_URL;
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname))
  throw new Error("The isolation check runs only against the local stack.");
const publicKey = status.PUBLISHABLE_KEY ?? status.ANON_KEY;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(
  url,
  status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
  options,
);

const run = randomUUID().slice(0, 8);
const users = [];
const agencies = [];

function ok({ data, error }, step) {
  if (error) throw new Error(`${step}: ${error.code} ${error.message}`);
  return data;
}

async function signIn(name) {
  const email = `isolation-${run}-${name}@example.test`;
  const { user } = ok(
    await service.auth.admin.createUser({
      email,
      email_confirm: true,
    }),
    "create user",
  );
  users.push(user.id);
  const client = createClient(url, publicKey, options);
  // Password sign-in is off, so exchange a one-time token as invitations do.
  const { properties } = ok(
    await service.auth.admin.generateLink({ type: "magiclink", email }),
    "create sign-in token",
  );
  ok(
    await client.auth.verifyOtp({
      token_hash: properties.hashed_token,
      type: "magiclink",
    }),
    "sign in",
  );
  return { client, id: user.id };
}

async function createAgency(user, name) {
  const id = ok(
    await user.client.rpc("create_agency", {
      agency_name: `Isolation ${run} ${name}`,
    }),
    "create agency",
  );
  agencies.push(id);
  return id;
}

async function refused(request, step) {
  const { error } = await request;
  assert.equal(error?.code, "42501", `${step} was not refused`);
}

async function check() {
  const a = await signIn("a");
  const b = await signIn("b");
  const outsider = await signIn("outsider");
  const agencyA = await createAgency(a, "A");
  await createAgency(b, "B");
  const customer = randomUUID();
  const property = randomUUID();
  ok(
    await service.rpc("server_save_property", {
      actor: a.id,
      agency: agencyA,
      record_id: property,
      payload: { title: "Fictional listing" },
      operation: "create",
    }),
    "save property",
  );
  ok(
    await service.rpc("server_save_customer", {
      actor: a.id,
      agency: agencyA,
      record_id: customer,
      customer_payload: { name: "Fictional buyer", phone: "+12025550199" },
      requirement_payload: { city: "Pune" },
      operation: "create",
    }),
    "save customer",
  );
  ok(
    await a.client.rpc("mutate_shortlist", {
      target_customer: customer,
      target_property: property,
      operation: "add",
    }),
    "add to shortlist",
  );

  ok(
    await a.client.rpc("save_follow_up", {
      target_customer: customer,
      due_on: "2030-01-01",
    }),
    "add follow-up",
  );
  for (const [name, client] of [
    ["agency B", b.client],
    ["a user without an agency", outsider.client],
  ])
    assert.ok(
      (
        await client.rpc("save_follow_up", {
          target_customer: customer,
          due_on: "2030-02-01",
        })
      ).error,
      `${name} added a follow-up to agency A's customer`,
    );
  ok(
    await a.client.rpc("book_site_visit", {
      target_customer: customer,
      target_property: property,
      visit_on: "2030-01-01",
      visit_at: "10:00",
    }),
    "book visit",
  );
  for (const [name, client] of [
    ["agency B", b.client],
    ["a user without an agency", outsider.client],
  ])
    assert.ok(
      (
        await client.rpc("book_site_visit", {
          target_customer: customer,
          target_property: property,
          visit_on: "2030-01-01",
          visit_at: "11:00",
        })
      ).error,
      `${name} booked a visit for agency A's customer`,
    );
  // A real deletion, so agency A has a deletion record to protect.
  const gone = randomUUID();
  ok(
    await service.rpc("server_save_customer", {
      actor: a.id,
      agency: agencyA,
      record_id: gone,
      customer_payload: { name: "Fictional leaver", phone: "+12025550198" },
      requirement_payload: { city: "Pune" },
      operation: "create",
    }),
    "save second customer",
  );
  ok(
    await service.rpc("server_save_customer", {
      actor: a.id,
      agency: agencyA,
      record_id: gone,
      customer_payload: {},
      requirement_payload: {},
      operation: "archive",
    }),
    "archive second customer",
  );
  for (const [name, client] of [
    ["agency B", b.client],
    ["a user without an agency", outsider.client],
  ])
    assert.ok(
      (
        await client.rpc("delete_customer_permanently", {
          target_customer: gone,
        })
      ).error,
      `${name} deleted agency A's customer`,
    );
  ok(
    await a.client.rpc("delete_customer_permanently", {
      target_customer: gone,
    }),
    "delete customer",
  );
  const tables = [
    "agencies",
    "agency_members",
    "properties",
    "customers",
    "customer_requirements",
    "shortlists",
    "customer_deletions",
    "follow_ups",
    "site_visits",
  ];
  const viewers = [
    ["agency B", b.client],
    ["a user without an agency", outsider.client],
  ];
  for (const table of tables) {
    const column = table === "agencies" ? "id" : "agency_id";
    const read = (client) => client.from(table).select("*").eq(column, agencyA);
    // Without this, an empty table would look like working isolation.
    const own = ok(await read(a.client), `own ${table}`);
    assert.ok(own.length > 0, `agency A cannot read its own ${table}`);
    for (const [name, client] of viewers)
      assert.equal(
        ok(await read(client), `${table} as ${name}`).length,
        0,
        `${name} can read ${table}`,
      );
    const { data } = await read(createClient(url, publicKey, options));
    assert.ok(!data?.length, `anonymous can read ${table}`);
  }
  for (const [name, client] of viewers) {
    await refused(
      client.from("customers").update({ data: {} }).eq("id", customer),
      `${name}: customer update`,
    );
    await refused(
      client.from("customers").delete().eq("id", customer),
      `${name}: customer delete`,
    );
    await refused(
      client.rpc("record_security_event", {
        actor: a.id,
        agency: agencyA,
        event_action: "EXPORT",
      }),
      `${name}: security event`,
    );
    await refused(
      client.from("security_events").select("id"),
      `${name}: security log`,
    );
    const shortlist = await client.rpc("mutate_shortlist", {
      target_customer: customer,
      target_property: property,
      operation: "remove",
    });
    assert.ok(shortlist.error, `${name} changed agency A's shortlist`);
  }
  const kept = ok(
    await a.client.from("shortlists").select("customer_id"),
    "shortlist",
  );
  assert.equal(kept.length, 1, "agency A's shortlist changed");
}

// Agency tables cannot be deleted through the API, so clean up in the database.
function cleanUp() {
  const list = (ids) => ids.map((id) => `'${id}'::uuid`).join(",");
  const sql = ["begin;"];
  if (agencies.length)
    for (const table of [
      "shortlists",
      "customer_requirements",
      "customers",
      "properties",
      "profiles",
      "agency_members",
    ])
      sql.push(
        `delete from public.${table} where agency_id in (${list(agencies)});`,
      );
  if (agencies.length)
    sql.push(`delete from public.agencies where id in (${list(agencies)});`);
  if (users.length)
    sql.push(`delete from auth.users where id in (${list(users)});`);
  sql.push("commit;");
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "supabase_db_propvia-local",
      "psql",
      "-X",
      "-q",
      "-U",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: sql.join("\n"), stdio: ["pipe", "ignore", "inherit"] },
  );
}

try {
  await check();
  console.log("Agency isolation holds over HTTP with real access tokens.");
} finally {
  cleanUp();
}
