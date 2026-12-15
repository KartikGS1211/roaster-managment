// Calls the running app's API: generates a roster for a month and prints its issues.
// Start the app first (npm run dev), then:
//   npm run try:api                 (next month, http://localhost:3000)
//   npm run try:api -- 2027-02      (a specific month)
//   API_URL=http://localhost:3123 npm run try:api
// Note: each run saves a new DRAFT version of that month's roster.

const BASE = process.env.API_URL ?? "http://localhost:3000";

function nextMonth(today = new Date()): string {
  return new Date(Date.UTC(today.getFullYear(), today.getMonth() + 1, 1)).toISOString().slice(0, 7);
}

type Issue = { severity: string; type: string; message: string };

async function main() {
  const month = process.argv[2] ?? nextMonth();
  const res = await fetch(`${BASE}/api/roster/generate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ month }),
  });
  const body = await res.json();
  if (!res.ok) {
    console.error(`HTTP ${res.status}:`, JSON.stringify(body.error, null, 2));
    process.exitCode = 1;
    return;
  }

  const { rosterId, version, summary, issues } = body as { rosterId: string; version: number; summary: { issues: unknown }; issues: Issue[] };
  console.log(`\nPOST /api/roster/generate → HTTP ${res.status}`);
  console.log(`Roster ${month} v${version} (DRAFT), id ${rosterId}`);
  console.log("Issues:", JSON.stringify(summary.issues, null, 2));
  console.log("\nFirst HARD issues:");
  for (const i of issues.filter((i) => i.severity === "HARD").slice(0, 8)) console.log(`  - ${i.message}`);
  console.log(`\nView it again: curl ${BASE}/api/roster/${rosterId}`);
}

main().catch((error) => {
  console.error(error instanceof Error && "cause" in error ? `${error.message}: ${String(error.cause)}` : error);
  console.error(`Is the app running at ${BASE}? Start it with "npm run dev".`);
  process.exitCode = 1;
});
