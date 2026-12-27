import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const [operation, ...args] = process.argv.slice(2);
const commands = {
  start: ["start", "--ignore-health-check"],
  postgres: ["db", "start"],
  stop: ["stop"],
  status: ["status"],
  reset: ["db", "reset", "--local", "--no-seed"],
  types: ["gen", "types", "typescript", "--local", "--schema", "public"],
  diff: ["db", "diff", "--local", "--schema", "public,private,storage"],
};

function capture(command, args) {
  return execFileSync(command, args, { encoding: "utf8" }).trim();
}

let workdir;
function localCli(args, options) {
  // CLI service image selection can read linked-project metadata even for
  // local commands. Copy only the versioned inputs into a clean workdir.
  // Service containers bind-mount files from this folder (such as the email
  // template). Keep it inside the project for `start` so Docker runtimes that
  // share only the home directory, such as Colima, can see it.
  workdir =
    operation === "start"
      ? join(process.cwd(), ".supabase-local")
      : mkdtempSync(join(tmpdir(), "propvia-supabase-"));
  const inputs = join(workdir, "supabase");
  if (operation === "start") rmSync(workdir, { recursive: true, force: true });
  mkdirSync(inputs, { recursive: true });
  for (const file of ["config.toml", "roles.sql", "migrations", "templates"]) {
    cpSync(join("supabase", file), join(inputs, file), { recursive: true });
  }
  if (operation === "start") {
    const { GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET } = options.env;
    if (Boolean(GOOGLE_OAUTH_CLIENT_ID) !== Boolean(GOOGLE_OAUTH_CLIENT_SECRET))
      throw new Error(
        "Set both local Google OAuth credentials before starting Supabase.",
      );
    if (GOOGLE_OAUTH_CLIENT_ID && GOOGLE_OAUTH_CLIENT_SECRET) {
      const configPath = join(inputs, "config.toml");
      const provider = [
        "",
        "[auth.external.google]",
        "enabled = true",
        'client_id = "env(GOOGLE_OAUTH_CLIENT_ID)"',
        'secret = "env(GOOGLE_OAUTH_CLIENT_SECRET)"',
        'redirect_uri = "http://127.0.0.1:54321/auth/v1/callback"',
        "",
      ].join("\n");
      writeFileSync(configPath, readFileSync(configPath, "utf8") + provider);
    }
  }
  return execFileSync("supabase", [...args, "--workdir", workdir], options);
}

async function waitForApi() {
  // Kong can exceed the CLI timeout under ARM emulation. Leave the
  // containers running and verify the actual local HTTP endpoints.
  const endpoints = [
    "http://127.0.0.1:54321/auth/v1/health",
    "http://127.0.0.1:54321/rest-admin/v1/ready",
    "http://127.0.0.1:54321/storage/v1/status",
    "http://127.0.0.1:54324/readyz",
  ];
  const deadline = Date.now() + 180_000;
  let pending = endpoints;
  while (pending.length && Date.now() < deadline) {
    const checks = await Promise.all(
      pending.map(async (url) => {
        try {
          const response = await fetch(url, {
            method: "GET",
            signal: AbortSignal.timeout(3000),
          });
          await response.body?.cancel();
          return response.ok ? null : url;
        } catch {
          return url;
        }
      }),
    );
    pending = checks.filter(Boolean);
    if (pending.length) await setTimeout(2000);
  }
  if (pending.length)
    throw new Error(`Local services still unavailable: ${pending.join(", ")}`);
  console.log("Local Auth, REST, Storage and email endpoints are ready.");
}

try {
  if (
    args.length ||
    (!Object.hasOwn(commands, operation) &&
      !["test", "seed", "dummy"].includes(operation))
  ) {
    throw new Error(
      "Use a documented local DB command without additional arguments.",
    );
  }
  if (
    ["reset", "test", "seed", "dummy"].includes(operation) &&
    ((process.env.APP_ENV && process.env.APP_ENV !== "local") ||
      (process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321"))
  ) {
    throw new Error(
      "Reset, seed and SQL tests require an isolated local environment.",
    );
  }
  const context = capture("docker", ["context", "show"]);
  const host =
    process.env.DOCKER_HOST && !process.env.DOCKER_CONTEXT
      ? process.env.DOCKER_HOST
      : capture("docker", [
          "context",
          "inspect",
          context,
          "--format",
          "{{.Endpoints.docker.Host}}",
        ]);
  if (!/^unix:\/\/\//.test(host))
    throw new Error("A local Docker Unix socket is required.");
  if (
    !/^project_id = "propvia-local"$/m.test(
      readFileSync("supabase/config.toml", "utf8"),
    )
  ) {
    throw new Error("Expected the propvia-local Supabase project.");
  }

  // Local-only Google OAuth credentials (git-ignored) for `db:start`.
  if (operation === "start") {
    try {
      process.loadEnvFile(".env.google.local");
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }

  const env = { ...process.env, SUPABASE_TELEMETRY_DISABLED: "1" };
  for (const name of Object.keys(env)) {
    if (name.startsWith("SUPABASE_") && name !== "SUPABASE_TELEMETRY_DISABLED")
      delete env[name];
  }

  if (["test", "seed", "dummy"].includes(operation)) {
    const files =
      operation === "seed"
        ? ["supabase/seed.sql"]
        : operation === "dummy"
          ? ["supabase/dummy-data.sql"]
          : [
              "supabase/tests/foundation.sql",
              "supabase/tests/business_mutations.sql",
              "supabase/tests/customer_deletion.sql",
              "supabase/tests/follow_ups.sql",
              "supabase/tests/site_visits.sql",
            ];
    for (const file of files) {
      execFileSync(
        "docker",
        [
          "exec",
          "-i",
          "supabase_db_propvia-local",
          "psql",
          "-X",
          "-U",
          "postgres",
          "-d",
          "postgres",
          "-v",
          "ON_ERROR_STOP=1",
        ],
        {
          input: readFileSync(file),
          stdio: ["pipe", "inherit", "inherit"],
        },
      );
    }
  } else if (operation === "types") {
    const generated = localCli(commands.types, {
      env,
      encoding: "utf8",
    });
    if (!generated.includes("export type Database"))
      throw new Error("No database types returned.");
    const target = "src/lib/supabase/database.types.ts";
    const formatted = execFileSync(
      "node",
      ["node_modules/prettier/bin/prettier.cjs", "--stdin-filepath", target],
      {
        input: generated,
        encoding: "utf8",
      },
    );
    writeFileSync(`${target}.tmp`, formatted);
    renameSync(`${target}.tmp`, target);
  } else {
    localCli(commands[operation], { env, stdio: "inherit" });
    if (operation === "start") await waitForApi();
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (workdir && operation !== "start")
    rmSync(workdir, { recursive: true, force: true });
}
