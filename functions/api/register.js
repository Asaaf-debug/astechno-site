// Cloudflare Pages Function: POST /api/register
// Stores a pre-registration in the D1 database bound to this project as `DB`.

const LANGUAGES = ["en", "nl", "ar", "de", "no"];
const MAX_BODY_BYTES = 4096;
const MAX_EMAIL_LENGTH = 254;
// tools/build.mjs also puts this in the form's `pattern` attribute, where
// browsers use the stricter `v` flag, so punctuation in the class is escaped.
export const EMAIL_PATTERN =
  /^[A-Za-z0-9!#$%&'*+\/=?^_`\{\|\}~\-]+(?:\.[A-Za-z0-9!#$%&'*+\/=?^_`\{\|\}~\-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}[A-Za-z0-9])?\.)+(?:[A-Za-z]{2,63}|[Xx][Nn]--[A-Za-z0-9\-]{2,59})$/;

// Change this whenever the consent wording or privacy notice changes, so each
// stored address can be matched to the text its owner agreed to.
export const CONSENT_VERSION = "2026-12-22";

const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS preregistrations (
  email TEXT PRIMARY KEY,
  lang TEXT NOT NULL,
  consent_version TEXT NOT NULL,
  created_at TEXT NOT NULL
)`;

export function normalizeEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email))
    return null;
  return email;
}

// Browsers without JavaScript get redirected back to a panel on the page.
function reply(request, lang, status, result) {
  if ((request.headers.get("Accept") || "").includes("application/json"))
    return Response.json(
      { result },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  const hash = result === "registered" ? "registered" : `error-${result}`;
  const page = lang === "en" ? "/" : `/${lang}/`;
  return new Response(null, {
    status: 303,
    headers: { Location: `${page}#${hash}`, "Cache-Control": "no-store" },
  });
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin)
    return new Response("Forbidden", { status: 403 });

  let form;
  try {
    const body = await request.text();
    if (body.length > MAX_BODY_BYTES)
      return new Response("Too large", { status: 413 });
    form = new URLSearchParams(body);
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  const lang = LANGUAGES.includes(form.get("lang")) ? form.get("lang") : "en";

  // People never see this field, so only automated submissions fill it in.
  if (form.get("website")) return reply(request, lang, 200, "registered");

  const email = normalizeEmail(form.get("email"));
  if (!email) return reply(request, lang, 400, "invalid");

  try {
    await env.DB.batch([
      env.DB.prepare(CREATE_TABLE),
      env.DB.prepare(
        `INSERT INTO preregistrations (email, lang, consent_version, created_at)
         VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING`,
      ).bind(email, lang, CONSENT_VERSION, new Date().toISOString()),
    ]);
  } catch (error) {
    console.error("Pre-registration was not saved:", error.message);
    return reply(request, lang, 503, "unavailable");
  }
  // An address that is already registered gets the same answer, so the form
  // does not reveal who is on the list.
  return reply(request, lang, 200, "registered");
}
