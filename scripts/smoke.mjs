const origin = URL.parse(process.env.APP_URL ?? "");
if (
  !origin ||
  origin.protocol !== "https:" ||
  process.env.APP_URL !== origin.origin
) {
  throw new Error("Set APP_URL to the deployed HTTPS origin.");
}
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
for (const [path, status, marker] of [
  ["/", 200, "Manage. Match. Close."],
  ["/login", 200, "Continue with Google"],
  ["/register", 200, "Continue with Google"],
  ["/pricing", 200, "Propvia"],
  ["/api/export", 401, null],
]) {
  const response = await fetch(new URL(path, origin), {
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
    headers: bypass ? { "x-vercel-protection-bypass": bypass } : {},
  });
  if (
    response.status !== status ||
    (marker && !(await response.text()).includes(marker))
  ) {
    throw new Error(
      `Smoke check failed for ${path} (HTTP ${response.status}).`,
    );
  }
  console.log(`Passed ${path}`);
}
