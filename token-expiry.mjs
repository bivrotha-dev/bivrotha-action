// Warns in the job log and summary when the token the action runs with expires within 14 days (OP-31).
// Run by the "Token expiry" step of action.yml with BIVROTHA_API_URL and BIVROTHA_TOKEN in the
// environment. It never fails the job: a token that cannot be read is a notice, not an error.
//   node token-expiry.mjs
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const WARN_DAYS = 14;

/** Whole days from `now` to `expiresAt` (negative once it has expired); null when it is not a date. */
export function daysLeft(expiresAt, now = Date.now()) {
  const t = Date.parse(expiresAt ?? "");
  return Number.isNaN(t) ? null : Math.floor((t - now) / 86_400_000);
}

/** The workflow-command line for a token with `days` left, or null when there is nothing to say. */
export function annotation(days, expiresAt) {
  if (days === null || days > WARN_DAYS) return null;
  const day = String(expiresAt).slice(0, 10);
  const how =
    "Rotate it: `bivrotha tokens rotate --overlap-hours 24` (it prints the new token; or POST /api/v1/tokens/{id}/rotate), then store the new token in the BIVROTHA_TOKEN secret.";
  return days < 0
    ? `::error title=Bivrotha token expired::The token in BIVROTHA_TOKEN expired on ${day}. ${how}`
    : `::warning title=Bivrotha token expires soon::The token in BIVROTHA_TOKEN expires on ${day} (in ${days} day${days === 1 ? "" : "s"}). ${how}`;
}

/** Reads GET /agents/me (the id and expiry of the token that asks) and prints the annotation. */
export async function main(env = process.env, f = fetch, out = console.log) {
  const base = (env.BIVROTHA_API_URL ?? "https://app.bivrotha.com").replace(/\/+$/, "");
  if (!env.BIVROTHA_TOKEN) return 0; // oidc: no stored token, nothing to expire
  let me;
  try {
    const r = await f(`${base}/api/v1/agents/me`, {
      headers: { authorization: `Bearer ${env.BIVROTHA_TOKEN}`, accept: "application/json" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) {
      out(`::notice::could not read the token's expiry (HTTP ${r.status})`);
      return 0;
    }
    me = await r.json();
  } catch {
    out("::notice::could not read the token's expiry (network error)");
    return 0;
  }
  const line = annotation(daysLeft(me?.expiresAt), me?.expiresAt);
  if (!line) return 0;
  out(line);
  if (env.GITHUB_STEP_SUMMARY)
    appendFileSync(
      env.GITHUB_STEP_SUMMARY,
      `\n${line.replace(/^::\w+ title=[^:]*::/, "**Token expiry:** ")}\n`,
    );
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(await main());
