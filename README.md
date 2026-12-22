# ASTechno website

The website for **astechno.dev**: a launch page for Decisphere with email pre-registration, in English, Dutch, Arabic, German and Norwegian. Static pages plus one Cloudflare Pages Function. No runtime dependencies, third-party requests or analytics.

## Local development

Use Node.js 22.13 or later. No dependency installation is needed:

```text
node tools/build.mjs
node tools/preview.mjs
```

Open http://127.0.0.1:8088. This preview serves the static pages only, so the sign-up form reports that the email was not saved. To run the form with a local database:

```text
npx wrangler pages dev dist --d1 DB
```

## Editing and building

- Edit `src/page.html` for structure and `src/translations.mjs` for all copy in all languages.
- Edit `styles.css` for presentation and `script.js` for the interactive symbol and the form.
- Run `node tools/build.mjs` after edits. It regenerates the localized pages, `robots.txt` and `sitemap.xml`, and packages the public files into ignored `dist/`. A new public file must be added to the list in `tools/build.mjs` and `tools/preview.mjs`.
- To add a language, add its copy, locale code and name to `src/translations.mjs`, its code to `functions/api/register.js`, and its page to `tools/preview.mjs`.
- Do not edit generated pages directly. `node tools/build.mjs --check` detects stale output.

## Pre-registration

`functions/api/register.js` handles `POST /api/register`. It stores the email address, page language, consent version and time in the `preregistrations` table of a D1 database, and creates the table on first use. A repeated address is stored once and gets the same answer as a new one. If nothing could be saved, the visitor is told so. The form also works without JavaScript.

### One-time Cloudflare setup

The form cannot save anything until this is done:

1. In the Cloudflare dashboard, open the D1 SQL database page and create a database, for example `astechno-preregistrations`.
2. Open Workers & Pages, the `astechno-site` project, then Settings, Bindings. Add a D1 database binding with the variable name `DB` and select that database. Choose the Production environment. For form tests on preview deployments, bind a separate test database to Preview.
3. Redeploy, because a binding only applies to new deployments.

### Reading the list

In the database's Console tab:

```sql
SELECT email, lang, created_at FROM preregistrations ORDER BY created_at;
DELETE FROM preregistrations WHERE email = 'someone@example.com';
```

Use the second statement when someone asks to be removed. The address must be in lowercase.

### Before the launch email

- Addresses are not confirmed by email, so the list can contain typos or addresses entered by someone else.
- Every launch email needs a way to opt out.
- The page promises everyone who pre-registers a gift of extra in-app perks for early users, which they can claim for 90 days after the launch email. Repeat that deadline in the email, and delete the list when it passes, as the privacy notice promises.
- When the consent or privacy wording changes, change `CONSENT_VERSION` in the function too.

## Design

White, orange and black come from the Decisphere logo. The opening symbol is an SVG drawn to the logo's own measurements. Dragging its bar covers the "wondering" half, shifts the weight of the headline from the first line to the second, and at the end fills the opening screen with orange and tosses out ingredients around the gift message. A range input gives the same control to keyboards and screen readers. Reduced-motion preferences turn off the opening nudge and all transitions.

Readex Pro (SIL Open Font License, `assets/fonts/OFL.txt`) is self-hosted. It covers Latin and Arabic and has a variable weight.

`logo-nav.png` and `assets/decisphere-logo.png` are the original files, unchanged, and tests check their hashes. CSS crops them to the ASTechno symbol and the Decisphere wordmark. `new_logo.png` is unused and excluded from `dist/`.

The page makes no claims about what the app can do.

## Validation

```text
node --test tests/*.test.mjs
node tools/build.mjs --check
npx prettier@3.9.10 --check styles.css script.js src functions tests tools/*.mjs eslint.config.mjs package.json README.md
npx eslint@10.13.0 .
npx html-validate@11.17.0 index.html nl/index.html ar/index.html de/index.html no/index.html
```

## Company disclosures — owner decision still outstanding

Preserved from the existing site:

- Registered name: AS Technology V.O.F.
- Trading name: ASTechno
- KvK: 99714922
- VAT identification number: NL869102801B01
- Email: contact@astechno.dev

Founders' personal names are removed from generated public text, metadata, and structured data. No confirmed requirement to display those names was identified for this Dutch company teaser.

The original site supplied no business address or additional rapid-contact method. On 25 October 2026 the owner said these are not yet available and instructed that they be skipped. No address or phone number has been inferred or published. This leaves a disclosure gap to resolve before a production release is treated as legally complete.

The Netherlands Enterprise Agency's [business correspondence guidance](https://business.gov.nl/regulations/rules-business-correspondence/) calls for business identity, physical-address details (with an exception for a visiting address shielded in the Business Register), and contact details such as email plus phone or chat. No shielding status has been confirmed here. [EU e-commerce Directive Article 5](https://eur-lex.europa.eu/eli/dir/2000/31/oj) also addresses provider identity, geographic address, effective direct contact, register information and applicable VAT identification. [CJEU case C-298/07](https://eur-lex.europa.eu/legal-content/SL-EN/TXT/?from=SL&uri=CELEX%3A62007CJ0298) explains that additional rapid-contact information need not necessarily be a telephone number. These sources were reviewed on 25 October 2026; the implementation does not assert legal compliance.

## Hosting

Cloudflare Pages project `astechno-site` deploys `main` automatically to `https://www.astechno.dev`, with build command `node tools/build.mjs` and output directory `dist/`. Cloudflare picks up `functions/` from the repository root. Squarespace manages the domain and forwards the root domain to `www`.
