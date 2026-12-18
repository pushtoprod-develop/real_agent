import { spawnSync } from "node:child_process";

const [operation, ...extra] = process.argv.slice(2);
const ref = process.env.SUPABASE_PROJECT_REF;
const rawUrl = process.env.HOSTED_DATABASE_URL ?? "";
const url = URL.parse(rawUrl);

if (
  extra.length ||
  !["history", "preview", "apply", "drift"].includes(operation) ||
  !/^[a-z0-9]{20}$/.test(ref ?? "") ||
  !url ||
  !["postgres:", "postgresql:"].includes(url.protocol) ||
  url.hostname !== `db.${ref}.supabase.co` ||
  url.port !== "5432" ||
  url.username !== "postgres" ||
  !url.password ||
  url.pathname !== "/postgres" ||
  url.search !== "?sslmode=verify-full" ||
  url.hash
) {
  console.error(
    "Expected a direct TLS-verified database URL for the production project.",
  );
  process.exit(1);
}

if (
  operation === "apply" &&
  (process.env.GITHUB_ACTIONS !== "true" ||
    process.env.GITHUB_REF !== "refs/heads/main" ||
    process.env.APPROVED_RELEASE_SHA !== process.env.GITHUB_SHA ||
    !/^[a-f0-9]{40}$/.test(process.env.GITHUB_SHA ?? ""))
) {
  console.error(
    "Hosted migration apply requires the approved release workflow and commit.",
  );
  process.exit(1);
}

const commands = {
  history: ["migration", "list"],
  preview: ["db", "push", "--dry-run", "--skip-vault"],
  apply: ["db", "push", "--skip-vault"],
  drift: ["db", "diff", "--schema", "public,private,storage"],
};
const result = spawnSync(
  "supabase",
  [...commands[operation], "--db-url", rawUrl],
  {
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: "1" },
  },
);
const redact = (value) =>
  (value ?? "")
    .replaceAll(rawUrl, "[database URL]")
    .replaceAll(url.password, "[redacted]")
    .replaceAll(decodeURIComponent(url.password), "[redacted]");
process.stdout.write(redact(result.stdout));
process.stderr.write(redact(result.stderr));
if (result.error) console.error("Could not execute the Supabase CLI.");
process.exitCode = result.status ?? 1;
