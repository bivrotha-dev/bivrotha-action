// node --test sdk/action
import assert from "node:assert/strict";
import { test } from "node:test";
import { annotation, daysLeft, main } from "./token-expiry.mjs";

const NOW = Date.parse("2026-12-19T00:00:00Z");
const iso = (days) => new Date(NOW + days * 86_400_000).toISOString();

test("daysLeft counts whole days and is negative once expired", () => {
  assert.equal(daysLeft(iso(10), NOW), 10);
  assert.equal(daysLeft(iso(0.5), NOW), 0);
  assert.equal(daysLeft(iso(-2), NOW), -2);
  assert.equal(daysLeft(undefined, NOW), null);
});

test("a token is warned about from 14 days, an expired one is an error, a far one is silent", () => {
  assert.equal(annotation(30, iso(30)), null);
  assert.equal(annotation(15, iso(15)), null);
  assert.match(
    annotation(14, iso(14)),
    /^::warning title=Bivrotha token expires soon::.*in 14 days/,
  );
  assert.match(annotation(1, iso(1)), /in 1 day\)/);
  assert.match(annotation(-1, iso(-1)), /^::error title=Bivrotha token expired::/);
  assert.equal(annotation(null, undefined), null);
});

test("main reads /agents/me and prints the warning; a failure is a notice and exit 0", async () => {
  const lines = [];
  const ok = async (url, init) => {
    assert.equal(url, "https://app.example/api/v1/agents/me");
    assert.equal(init.headers.authorization, "Bearer bvpat_x");
    return new Response(
      JSON.stringify({
        tokenId: "t",
        expiresAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
      }),
    );
  };
  const env = { BIVROTHA_API_URL: "https://app.example/", BIVROTHA_TOKEN: "bvpat_x" };
  assert.equal(await main(env, ok, (l) => lines.push(l)), 0);
  assert.match(lines[0], /^::warning/);
  lines.length = 0;
  assert.equal(
    await main(
      env,
      async () => new Response("no", { status: 500 }),
      (l) => lines.push(l),
    ),
    0,
  );
  assert.match(lines[0], /^::notice::.*HTTP 500/);
  lines.length = 0;
  assert.equal(
    await main(
      env,
      async () => {
        throw new Error("down");
      },
      (l) => lines.push(l),
    ),
    0,
  );
  assert.match(lines[0], /network error/);
  lines.length = 0;
  assert.equal(
    await main({ BIVROTHA_API_URL: "https://app.example" }, ok, (l) => lines.push(l)),
    0,
  );
  assert.deepEqual(lines, []); // no stored token (oidc): nothing to say
});
