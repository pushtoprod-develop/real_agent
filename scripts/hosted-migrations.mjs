import { spawnSync } from "node:child_process";

const [target, operation, ...extra] = process.argv.slice(2);
const staging = process.env.SUPABASE_STAGING_PROJECT_REF;
const production = process.env.SUPABASE_PRODUCTION_PROJECT_REF;
const validRef = (value) => /^[a-z0-9]{20}$/.test(value ?? "");
const ref = target === "staging" ? staging : production;
const rawUrl = process.env.HOSTED_DATABASE_URL ?? "";
const url = URL.parse(rawUrl);

if (
  extra.length ||
  !["staging", "production"].includes(target) ||
  !["history", "preview", "apply", "drift"].includes(operation) ||
  !validRef(staging) ||
  !validRef(production) ||
  staging === production ||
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
    "Expected a direct TLS-verified database URL for the pinned hosted project.",
  );
  process.exit(1);
}

if (
  operation === "apply" &&
  (process.env.GITHUB_ACTIONS !== "true" ||
    process.env.GITHUB_REF !==
      (target === "staging" ? "refs/heads/develop" : "refs/heads/main") ||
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
