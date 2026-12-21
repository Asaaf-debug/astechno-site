import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { translations } from "../src/translations.mjs";
import {
  CONSENT_VERSION,
  normalizeEmail,
  onRequestPost,
} from "../functions/api/register.js";

// Runs the function's real SQL against SQLite, the engine behind D1.
function createDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  const statement = (sql, values = []) => ({
    bind: (...bound) => statement(sql, bound),
    run: () => sqlite.prepare(sql).run(...values),
  });
  return {
    prepare: (sql) => statement(sql),
    batch: async (statements) => statements.map((entry) => entry.run()),
    rows: () => sqlite.prepare("SELECT * FROM preregistrations").all(),
  };
}

function post(fields, { env, headers } = {}) {
  return onRequestPost({
    env,
    request: new Request("https://www.astechno.dev/api/register", {
      method: "POST",
      headers: { Accept: "application/json", ...headers },
      body: new URLSearchParams(fields),
    }),
  });
}

test("saves the address, language and consent version", async () => {
  const DB = createDatabase();
  const response = await post(
    { email: " Someone@Example.com ", lang: "nl" },
    { env: { DB } },
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { result: "registered" });
  const [row, ...others] = DB.rows();
  assert.equal(others.length, 0);
  assert.equal(row.email, "someone@example.com");
  assert.equal(row.lang, "nl");
  assert.equal(row.consent_version, CONSENT_VERSION);
  assert.ok(Date.parse(row.created_at));
});

test("accepts every language the site is published in", async () => {
  for (const lang of Object.keys(translations)) {
    const DB = createDatabase();
    await post({ email: "a@example.com", lang }, { env: { DB } });
    assert.equal(DB.rows()[0].lang, lang);
  }
});

test("a repeated address is stored once and gets the same answer", async () => {
  const DB = createDatabase();
  await post({ email: "a@example.com", lang: "en" }, { env: { DB } });
  const again = await post(
    { email: "A@example.com", lang: "de" },
    { env: { DB } },
  );
  assert.deepEqual(await again.json(), { result: "registered" });
  assert.equal(DB.rows().length, 1);
  assert.equal(DB.rows()[0].lang, "en");
});

test("rejects addresses that cannot be emailed", async () => {
  for (const email of [
    "",
    "plain",
    "a@b",
    "a b@example.com",
    "a@@b.com",
    "asdf@asdf",
    "@example.com",
    "a@example.c",
    "a@example.123",
    "a@.com",
    "a@example..com",
    "a@-example.com",
    ".a@example.com",
    "a.@example.com",
    "a..b@example.com",
    "a@example.com,b@example.com",
  ])
    assert.equal(normalizeEmail(email), null, email);
  assert.equal(normalizeEmail(`${"a".repeat(250)}@example.com`), null);
  for (const email of [
    "a.b+tag@mail.example.nl",
    "o'brien@example.co.uk",
    "user_1@my-shop.online",
    "x@xn--mnchen-3ya.de",
  ])
    assert.equal(normalizeEmail(email), email);
  const response = await post({ email: "plain" }, { env: {} });
  assert.equal(response.status, 400);
});

test("never reports success when the address was not saved", async (t) => {
  t.mock.method(console, "error", () => {});
  const response = await post({ email: "a@example.com" }, { env: {} });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { result: "unavailable" });
});

test("ignores automated and cross-site submissions", async () => {
  const DB = createDatabase();
  await post({ email: "a@example.com" }, { env: { DB } });
  await post({ email: "bot@example.com", website: "x" }, { env: { DB } });
  const crossSite = await post(
    { email: "b@example.com" },
    { env: { DB }, headers: { Origin: "https://elsewhere.example" } },
  );
  assert.equal(crossSite.status, 403);
  const large = await post({ email: "a".repeat(5000) }, { env: { DB } });
  assert.equal(large.status, 413);
  assert.equal(DB.rows().length, 1);
});

test("without JavaScript, returns to the outcome on the visitor's page", async () => {
  const headers = { Accept: "text/html" };
  const env = { DB: createDatabase() };
  const saved = await post(
    { email: "a@example.com", lang: "ar" },
    { env, headers },
  );
  assert.equal(saved.status, 303);
  assert.equal(saved.headers.get("Location"), "/ar/#registered");
  const invalid = await post({ email: "x", lang: "en" }, { env, headers });
  assert.equal(invalid.headers.get("Location"), "/#error-invalid");
});
