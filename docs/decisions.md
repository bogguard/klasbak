# Decision log

Short architecture decision records. Newest at the bottom. Format: context → decision → consequences. Revisit when the context changes.

## 001 — Serverless on AWS with SAM

- **Context**: Small team, a school-sized workload (hundreds of users, peaks during breaks), tight budget, little ops capacity.
- **Decision**: Lambda + HTTP API + DynamoDB + S3/CloudFront + Cognito, defined in AWS SAM. EU region (`eu-west-1`).
- **Consequences**: Near-zero cost when idle, no servers to patch. We must model DynamoDB access patterns up front.

## 002 — One deployment per school (single-tenant)

- **Context**: The first customer is one school. Multi-tenancy adds complexity in every query and in security.
- **Decision**: One stack per school. No `tenantId` in keys.
- **Consequences**: Strong isolation, simple code. For many schools, deployment automation matters more; revisit if it becomes a SaaS for 10+ schools.

## 003 — Catalogue search without a search cluster

- **Context**: OpenSearch has a high fixed monthly cost. A school catalogue usually has fewer than 50,000 titles.
- **Decision**: Build a compact search index (MiniSearch or Orama) from the titles whenever the catalogue changes, store it in S3 and serve it through CloudFront. The public catalogue searches in the browser. Availability comes from the API.
- **Consequences**: Instant, typo-tolerant search at almost no cost. The index is public, so it contains only public catalogue data. Revisit above ~100k titles or if the index exceeds ~5 MB gzipped.

## 004 — Single-table DynamoDB design

- **Context**: Clear, limited access patterns; on-demand pricing.
- **Decision**: One table (`pk`, `sk`) plus overloaded GSIs as needed. Initial access patterns:
  - Title by id; copies of a title
  - Copy by barcode
  - Reader by id / by member number; readers by group
  - Active loans by reader; active loan by copy
  - Overdue loans (sparse GSI on active loans, sorted by due date)
  - Reservation queue by title
  - Audit events by entity
- **Consequences**: Cheap and fast. New access patterns need a design step. Document them here.

## 005 — Same-origin frontend and API through CloudFront

- **Decision**: One CloudFront distribution: S3 for the SPA, `/api/*` to API Gateway HTTP API.
- **Consequences**: No CORS, one place for security headers and an optional WAF later.

## 006 — Own login screen instead of the Cognito hosted login page

- **Context**: The hosted login page needs callback URLs on the app client. Those point at CloudFront, which points at the API, whose authorizer points back at the app client: a circular dependency in the template. The hosted page is also not well suited to children and Dutch wording.
- **Decision**: The web app has its own login screen (Amplify Auth, SRP sign-in) against a Cognito app client without OAuth flows. Usernames are member numbers; the school creates all accounts (no self sign-up).
- **Consequences**: Full control over wording, language and child-friendly design; no circular dependency. We build the "new password" and MFA challenge screens ourselves.

## 007 — Scope choices for the first school (2026-10-15)

- **Decision**: Fines are not built for now (loan policies get no fine fields yet). No data migration from another system. Smartschool login is not a priority.
- **Consequences**: Less to build in phase 1. Revisit each when a school asks for it.

## 008 — Covers are copied to our own bucket

- **Context**: Hot-linking covers from Open Library or Google would make every visitor's browser (often a child's) contact those services.
- **Decision**: When a title is saved with a cover from the ISBN lookup, the API downloads it (allow-listed hosts only, size and type checked) to `covers/` in the web bucket.
- **Consequences**: Better privacy and reliability; covers count toward S3 storage (a few cents per thousand titles).

## 009 — Audit trail as DynamoDB items

- **Decision**: Every change by staff writes an audit item (`AUDIT#<entity>`) in the same transaction as the change. It holds who, what action, when, and which field names changed; never field values. Items expire after 2 years via TTL.
- **Consequences**: Audit can never be out of sync with the data. An admin view comes later.

## 010 — Local development without AWS

- **Context**: Developing against AWS for every change is slow, and contributors to an open-source project may have no AWS account.
- **Decision**: The Hono apps also run on Node through a small local server, with DynamoDB Local in Docker. The local server stands in for the AWS glue: a dev sign-in header instead of the JWT authorizer, an index rebuild after each change instead of the stream, and files on disk instead of S3/CloudFront. It only exists in `services/api/src/local/` and is never deployed.
- **Consequences**: A fast feedback loop and no cloud costs for development. The AWS glue itself (authorizer, stream, IAM) is only exercised on a deployed dev stack, so test there before production.

## 011 — One code namespace for book barcodes and reader cards

- **Context**: At the lending desk one scan field accepts both reader cards and books. A code that could mean either would be ambiguous.
- **Decision**: Every scannable code has one pointer item (`CODE#<code>`) with a `kind` (`copy` or `reader`), claimed with a conditional write. Generated card numbers start with `L` (L000123) so they look different from book barcodes (00000123).
- **Consequences**: One lookup tells the desk what was scanned, and a duplicate code is impossible. Imported card numbers that clash with a book barcode are refused with a clear message. Generated codes start with the school's number since 038.

## 012 — Lending rules enforced in the database

- **Decision**: Check-out is one transaction: the reader must be active and below their maximum (a counter on the reader), the copy must be available, and the loan is written. Check-in reverses it with conditions so a book can't be returned twice. A repeat scan of the same book for the same reader within a minute is treated as a double scan. Due dates are calendar dates in Europe/Brussels, moved past closed weekdays and holidays.
- **Consequences**: Correct even with two desks or a nervous scanner. The reader's loan counter must only be changed by these transactions; reader edits use an update that never touches it.

## 013 — Readers get no login yet

- **Decision**: Readers are records only in phase 1; Cognito accounts for pupils and teachers come with the reader portal (phase 2). Card numbers can't change once created (they're printed on cards).
- **Consequences**: No account administration for hundreds of pupils yet. The reader portal will link accounts to existing readers.

## 014 — Lambdas are bundled by our own script

- **Context**: SAM's esbuild builder runs `npm install` inside the workspace, which removes the monorepo's dev dependencies.
- **Decision**: `npm run build:api` (scripts/build-api.mjs) bundles each Lambda with esbuild into `services/api/dist/<name>/`; the template points there and `sam deploy` uploads it. No `sam build`.
- **Consequences**: One build path for CI and deploys, easy to read. New Lambdas must be added to the script and the template.

## 015 — Labels and reader cards as PDFs made in the browser

- **Context**: Labels must land exactly on standard label sheets, and schools print on whatever printer they have.
- **Decision**: The web app builds PDFs with jsPDF (loaded only on the labels page) in millimetres for known sheet layouts (Avery L7651, L7159, L7160, Zweckform 3474) and credit-card-size reader cards, 10 per A4, butted together with crop marks in the margin (for a paper cutter, then laminating) and without the class, which changes every school year. Barcodes are Code 128, encoded by JsBarcode's encoder (rather than our own copy of the encoding table) and drawn as vector bars. People can start on a partly used sheet and nudge the alignment by a few millimetres (remembered per computer). Book labels carry the school's name next to the number (and its logo on labels of 30 mm and higher), so a lost book can be returned; the barcode keeps its full height.
- **Consequences**: No server work or cost, and a PDF printed at 100% is far more exact than printing a web page. The built-in PDF font covers Western European characters; names in other scripts (e.g. Arabic) would need an embedded font.

## 016 — Two-step verification required for staff, enforced by the API

- **Context**: Staff can change the collection and see pupils' data. Cognito can make TOTP optional or required for the whole pool, not per group, and pupils won't have authenticator apps.
- **Decision**: The pool keeps MFA optional. The API refuses requests from admins and librarians whose account has no TOTP (`MFA_REQUIRED`), checked with Cognito `AdminGetUser` and cached for 15 minutes once enabled. The web app shows a setup screen (QR code) before the management pages. Locally (dev sign-in) the check is off.
- **Consequences**: A stolen staff password alone is not enough. One extra Cognito call per staff member per Lambda container every 15 minutes. A lost phone is reset by an admin (see README).

## 017 — Reading history is deleted after a retention period

- **Context**: Which child read which book is personal data; GDPR requires keeping it no longer than needed.
- **Decision**: A daily job (03:00 Brussels time) deletes returned loans older than `historyRetentionDays` (library setting, default 365). Each deleted loan first adds 1 to anonymous monthly counters (`STATS#<yyyy-mm>`: total and per title) in the same transaction. Staff can also export a reader's data (JSON) and delete a reader with their full history when no books are out. A public privacy page explains all this in plain Dutch.
- **Consequences**: Statistics remain possible without personal data. Overdue and current loans are never deleted. An alarm fires if the job fails.

## 018 — Three ISBN sources, including the Dutch libraries' open data

- **Context**: Open Library has few Dutch and Flemish books, and Google Books refuses requests without an API key and still misses many recent Dutch children's books (e.g. 9789043933728, 2024).
- **Decision**: Look up in order: Open Library, Google Books (optional API key in SSM `/klasbak/google-books-api-key`), and the Dutch public libraries' catalogue at data.bibliotheken.nl (SPARQL, CC0 open data, no key). The first hit wins. When a source fails and none finds the ISBN, the API says "unavailable" (502) instead of "not found".
- **Consequences**: Much better coverage for a Flemish school. The Dutch catalogue has no covers; covers can be added later by hand. Only the ISBN is sent to these services.

## 019 — Covers can be uploaded by staff

- **Context**: Many Dutch books are found without a cover (decision 018), and new books aren't in any free source yet.
- **Decision**: Staff upload a photo or image on the title page. The browser turns it upright, scales it to at most 900 px and re-saves it as JPEG, which also strips photo metadata such as GPS location. The API accepts only real JPEG/PNG/WebP files (checked by their first bytes, at most 2 MB), sent as base64 JSON, and stores each upload under a new name (`covers/<titleId>-<id>.jpg`) so caches never show an old cover. Changing the cover doesn't change the title's version, so editing details at the same time doesn't conflict.
- **Consequences**: No presigned uploads or S3 CORS to manage. Replaced and removed covers are deleted from the bucket.

## 020 — Browse the catalogue, with availability in the search index

- **Context**: Visitors want to scroll through the collection and see what's on the shelf, not only search.
- **Decision**: With no search words, the catalogue lists every title (newest first by default, which also serves as "new acquisitions"; or A–Z by title or author), loading more while scrolling. The search index stores each title's number of visible copies and available copies and the date it was added, and is now rebuilt when copies change too (stream filter on `TITLE` and `COPY#` keys), so loans and returns update availability.
- **Consequences**: During busy desk hours the index is rebuilt about once a minute (batched), a full table read that costs a fraction of a cent at school scale. Availability in lists can lag a minute or two; the title page shows the live status.

## 021 — Administrators manage staff accounts in the app

- **Decision**: A "Medewerkers" page (admins only, enforced by the API) lists the Cognito users in the `admin` and `librarian` groups and lets admins create accounts, change roles, issue a new temporary password, reset two-step verification and deactivate or reactivate accounts (deactivating also signs them out everywhere). New accounts get a generated temporary password (no look-alike characters) that is shown once to the admin; Cognito sends no email. Nobody can change their own account there, and the last active admin can't be demoted or deactivated. Changes are written to the audit trail. Locally an in-memory list stands in for Cognito.
- **Consequences**: No email setup needed and no passwords in mailboxes; the admin passes the password on in person. The staff function has its own narrowly scoped Cognito permissions. Beheerder vs bibliothecaris now differ in one place (staff management); splitting other admin-only tasks is still open.

## 022 — Search index updates within seconds

- **Context**: New books showed up in search only after a minute or more, which confused staff: the stream waited up to 60 s, the index was cached for 60 s, and the app kept its copy for 5 minutes.
- **Decision**: No batching window on the stream (changes during a rebuild still coalesce into the next one), `Cache-Control: no-cache` on the index (revalidated each time, a cheap 304 when unchanged), and after a staff change the app puts the fresh title straight into its own copy of the index.
- **Consequences**: Staff see their change immediately; visitors within seconds. During busy desk hours the index is rebuilt more often, still a fraction of a cent per day at school scale.

## 023 — A print queue for barcode labels

- **Context**: Labels were printed per title or by barcode range, which wastes label sheets and means remembering numbers.
- **Decision**: Copies with a generated barcode are marked `labelPending` and listed in a sparse index (`gsi1`: `LABELS#PENDING` / barcode); typed barcodes are assumed to have a sticker already. The labels page prints the whole queue in one PDF, then asks whether it printed correctly; only on "yes" are the copies taken off the queue and the next free position on the sheet is remembered per sheet type (on that computer). All copy writes go through one item builder, so edits keep the index entry.
- **Consequences**: One sheet for a whole batch of new books, no counting. A failed print loses nothing.

## 024 — Administrator-only tasks, and scanning with a camera

- **Roles**: library settings (loan rules, holidays, retention), CSV import of readers, deleting or exporting a reader, and staff accounts are for administrators; the API refuses librarians (403) and the screens hide these actions. Daily work (catalogue, desk, readers, labels) stays open to librarians.
- **Camera scanning**: desks without a barcode scanner can use the device camera. The browser's own BarcodeDetector is used where available; otherwise the `barcode-detector` ponyfill with ZXing WebAssembly, bundled and served from our own site (no CDN), which needs `'wasm-unsafe-eval'` in the CSP. The desk reads only Code 128 (our labels and cards), so the ISBN on a book's back is ignored; adding books reads only EAN-13 (ISBN). The camera needs HTTPS, which CloudFront provides (and localhost for development).
- **At the desk the camera runs inside the page** (not full screen), so the result of each scan and the reader stay visible while scanning a card and a stack of books; the button next to the scan field switches it on and off, and it stops when the desk clears itself. A code counts again only after it has left the view, so a book left in front of the camera is never returned and lent again. Adding a title and "Mijn boeken" keep the full-screen camera that closes after one code.
- **Consequences**: About 460 kB extra download, only when the camera is opened in a browser without built-in detection. `zxing-wasm` is pinned to the version `barcode-detector` uses (with another one every scan fails); a test checks it and Dependabot leaves it alone.

## 025 — Visual identity and the school's own branding

- **Design**: A warm "paper" palette instead of neutral greys, Fraunces for headings and Nunito for text (both open-source and served from our own site, not Google Fonts), and a cover-first catalogue: a grid of covers with filter chips. Titles without a cover get a generated cloth-style cover in one of eight colours (same title, same colour) with the title in the display face, so the catalogue never looks empty.
- **Branding**: Administrators set the library's name and upload the school logo (PNG/JPEG/WebP, max 1 MB, scaled to 512 px PNG in the browser; SVG refused because it can carry scripts). Stored as `SETTINGS/BRANDING` and published as `branding/branding.json` (no-cache) plus an immutable logo file, so pages read it without an API call. Shown in the header, as the browser tab icon and on reader cards.
- **Consequences**: About 60 kB of fonts (cached long-term). The name in `config.json` from the deploy script is now only a fallback.

## 026 — The school's own web address

- **Context**: A `*.cloudfront.net` address looks untrustworthy to parents and staff. CloudFront needs a certificate from ACM in us-east-1 for any other address, and school domains are rarely managed in Route 53.
- **Decision**: The template takes the address and certificate ARN from Parameter Store (`/library/domain-name`, `/library/certificate-arn`; `none` = CloudFront address) and sets the distribution's alias and certificate only when both are set. `scripts/request-certificate.sh` requests a DNS-validated certificate in us-east-1, prints the one validation record for the school's DNS, waits for it and stores both settings. The `AppUrl` output switches to the own address; `CloudFrontDomain` is what the school's CNAME points to.
- **Consequences**: No school details in the repository, works with any DNS provider, certificates renew automatically while the validation record stays in place. Every installation needs the two parameters (`none` is fine).

## 027 — Full data export for the school

- **Context**: The data processing agreement promises the school a complete copy of its data at the end of the service, and schools ask "can we take our data elsewhere?".
- **Decision**: Administrators export everything from Instellingen: `GET /api/circulation/export` returns the school's records (titles, copies, readers, loans, settings; not counters, code pointers, audit or statistics) one DynamoDB scan page at a time with an opaque cursor, so every response stays under Lambda's 6 MB limit. The browser builds a ZIP (fflate, loaded on demand) with one CSV per kind (semicolons and a byte-order mark for Belgian Excel) plus everything as JSON. Each export is written to the audit trail.
- **Consequences**: Works at any library size without temporary files in S3. The export contains personal data, which the page says plainly.

## 028 — Reminder slips, a "Mijn boeken" screen and anonymous statistics

- **Context**: The first school asked for reminders after three weeks, for pupils to see their own loans, and for statistics on what is read. Most pupils have no email address, and the data processing agreement promises no profiling of children.
- **Decision**: Reminders are printed slips (PDF in the browser, three per A4, one per reader with all their late books), made from the overdue list and its class filter, for the class teacher to hand out. "Mijn boeken" (`/kiosk`) is a full-screen page on a library device signed in by staff: a pupil scans their card and sees their first name, books and due dates (`POST /api/circulation/my-books`, read-only) and the screen clears after 20 seconds. Statistics are anonymous counters (`STATS#<yyyy-mm>`: total, per title, per class for pupils) added in the check-out transaction itself; the retention job now only deletes old history. `GET /api/circulation/statistics` adds up at most 24 months; the page joins title ids with the search index for names, covers and "not lent" titles. No figures per pupil.
- **Consequences**: No email setup or pupil accounts needed. Counters never drift from loans (same transaction) and don't depend on history being kept. Loans made before this change are counted only if the old retention job counted them. The kiosk runs with a librarian's session, so the device must stay in sight of the library; a dedicated kiosk account would remove that need later. Email reminders (to teachers) can be added on top.

## 029 — A loan ticket printed by the browser

- **Context**: Librarians want to hand pupils a slip with their books and due dates.
- **Decision**: The desk's reader panel has "Ticket afdrukken": the browser prints a 72 mm wide ticket (name, class, all current books by due date, late ones marked) while the rest of the app is hidden with a print-only class. No PDF, no printer driver or server: it fits an 80 mm receipt printer and prints at the top of A4 on a normal printer.
- **Consequences**: The print dialog appears each time; Chrome started with `--kiosk-printing` prints straight to the default printer. Printing is never automatic, so no paper is wasted on pupils who don't need a ticket.

## 030 — Importing from school administration software, a new school year, and the report

- **Context**: Schools run Informat, Wisa or Smartschool and get their pupil lists from there as Excel files; every September classes change and pupils leave. Municipalities and public libraries (e.g. in a "Bib op school" partnership) ask schools for figures.
- **Decision**: The reader import reads `.xlsx` directly (a small reader on top of fflate, first sheet only; old `.xls` asks to save as `.xlsx` or CSV) as well as CSV, finds the header below title rows, and recognises the usual Dutch column names (`stamboeknummer`/`stamnummer`, `naam`, `voornaam`, `klasgroep`…). Readers get an optional `schoolNumber` (the administration's number), used only to recognise them in later imports; the card number stays the library's own, so cards survive a change of administration software and the school number is never printed. `matchReader` (shared by preview and server) matches by school number, then card number, then a unique exact name among readers without a school number (readers entered by hand before the first import); it never guesses between two readers with the same name. On update, fields the file doesn't have keep their value. The preview shows new/updated rows and the active pupils missing from the file, with an opt-in to set them inactive (the new school year). The Statistieken page doubles as the report: print (or save as PDF) with a header naming the school, year and date, or download one CSV (section; item; count), with collection size, new titles, active readers and loans per AVI level added.
- **Consequences**: No integration with the administration software to maintain; the school exports a list once a year. The school number is extra personal data, listed in `CLAUDE.md` and to be added to the data processing agreement.

## 031 — Exchange collections from the public library

- **Context**: Public libraries lend schools collections of books for a few months ("wisselcollecties", e.g. within "Bib op school") and can no longer manage them in their own system. Schools need to lend them like their own books, keep them apart, and send them back complete; the library wants to know how they were used.
- **Decision**: An exchange collection (`EXCHANGE/<id>`: lender, name, return date, status, loan counter) owns copies that carry its id (`exchangeId`, indexed in `gsi1` as `EXCHANGE#<id>`, since they never wait for a label). Books keep the library's barcode: added by scanning the ISBN and then the library label, or by reading in the library's list (Excel or CSV: barcode plus title and/or ISBN, author, AVI); titles already in the catalogue are reused, new ones are marked with the collection. At the desk they are lent as usual, but the due date is capped at a week before the collection goes back (moved to an open day), and each loan adds to the collection's counter in the same transaction. Every copy counts its own loans (`loanCount`, added in the check-out transaction). Returning the collection is refused while books are out; it first saves the list of its books (title, authors, ISBN, AVI, library barcode, times lent; no personal data) on the collection, then removes the copies and their barcodes (the library may send the same books again) and titles made only for the collection, and keeps the collection with its final counts. Routes live in the catalogue function (`/api/catalog/exchanges`). Statistics and the report list the collections of the school year with their loans.
- **Consequences**: No new Lambda or infrastructure. Loans of exchange books stay in the readers' history until the retention period (titles as snapshots). The library's barcodes must not clash with the school's own codes; a clash is reported per book. Statistics stay right after a collection goes back: the loan counters also keep the title's name and count the AVI level at loan time (`AVI#<level>`), and the search index tells how many of a title's copies are exchange copies, so the collection size, new titles and "not lent" cover the school's own books only.

## 032 — Security review and hardening (October 2026)

- **Checked**: authentication (claims only from the API Gateway JWT authorizer; the local "Dev" login exists only in the local server and is in no Lambda bundle), authorization of every route for every role (automated matrix: 40 routes × 5 roles), mass assignment, malformed and oversized input, path traversal, prototype pollution, export cursor tampering, uploads disguised as images (HTML, SVG, scripts), SSRF through cover URLs (hosts allow-listed, every redirect re-checked), data on public pages and the public search index, error messages, IAM per function, bucket policy (CloudFront only, TLS only), security headers, dependencies (`npm audit`: 0) and secrets in code and history (gitleaks).
- **Fixed**: CSV exports neutralise text that Excel would run as a formula (CSV injection); covers fetched from outside are checked by their bytes like uploads (allowed hosts also serve user uploads) and big files are refused before download; barcodes in URLs are validated; minimum password length 12; users can no longer change their own Cognito attributes (e.g. email) with their token; `Permissions-Policy` (camera only for our own pages) and `Cross-Origin-Opener-Policy` headers.
- **Accepted**: `style-src 'unsafe-inline'` (UI libraries position with style attributes); tokens kept by Amplify in browser storage (protected by the strict CSP); the API's execute-api address is reachable without CloudFront (the authorizer applies there too; headers only matter for browsers); no WAF (throttling is enough at school scale; about $8/month if abuse ever appears); Cognito threat protection off (a paid tier; worth it if accounts grow).
- **Consequences**: The attack checks run against the local stack; a test against a deployed environment by an outside party remains the final proof.

## 033 — Following up installations: dashboard, saved queries, references, runbook (dashboard removed by 044)

- **Context**: Alarms existed, but it wasn't clear how to see how an installation is doing, what an alarm means or how to find what a user ran into.
- **Decision**: Each stack has a CloudWatch dashboard (alarms, API traffic and errors, response times, function errors and throttles, library activity, latest errors and warnings) and saved Logs Insights queries (errors and warnings, find by reference, slow requests, traffic per route, failing ISBN sources). Two alarms close blind spots: throttled functions, and the nightly history clean-up not running at all (failing runs were already covered). Unexpected errors return a short reference (the start of the Lambda request id, which is in every log line); the app shows it to the user. `scripts/status.sh` summarises an installation from the terminal (read-only, exits non-zero when an alarm is on). `docs/runbook.md` says what each alarm means, what to do, and which routine to follow.
- **Consequences**: About €0.20 per month for the two extra alarms; the dashboard (up to three per account) and saved queries are free; running a query costs fractions of a cent. Logs still contain no personal data.

## 034 — Kind of library and the library's own words (superseded by 037)

- **Context**: Other organisations (law firms, companies, associations) want to use the app, but the screens spoke of pupils, teachers, classes and school years.
- **Decision**: Branding gets a `kind` (`school` or `organisation`) and optional `terms` (singular and plural for `pupil`, `teacher` and `group`), set by an administrator under Instellingen and published in `branding/branding.json` with the name and logo. The internal codes stay `pupil` and `teacher`; only the words on screen change. Texts use i18next default variables (`{{pupils}}`, `{{Group}}`, `{{org}}`, `{{period}}`…) filled in once for every text by `LibraryWords` from the chosen words or the defaults for the kind (`terms.<kind>.*` in the locales). Texts that only make sense at a school (Informat/Wisa, AVI hints, the school's privacy wording) have a `_school` variant chosen with i18next `context`. Organisations count statistics per calendar year (`libraryYear`) and don't see exchange collections. The reader import also recognises staff-list columns (afdeling, personeelsnummer) and the library's own word for the second reader type.
- **Consequences**: No new infrastructure or data migration: libraries without a `kind` are schools, as before. Own words are the same in both languages (an administrator types them once); the defaults are translated. New texts that name readers or groups should use the variables, not literal words.

## 035 — A product site at bib.itrw.be

- **Context**: Schools need one place to learn what Schoolbibliotheek is, see it work, and know how to start; the library installations themselves are per school and private.
- **Decision**: A static site in `site/` (Dutch at `/`, English at `/en/`), built without dependencies by `site/build.mjs` from a config file and one content file per language, in the app's own colours and typefaces. Screenshots come from the demo library (`site/scripts/screenshots.mjs`), so they show the real app and can be renewed after a change. It runs in its own CloudFormation stack (`library-site`: private S3 bucket, CloudFront, certificate in us-east-1, strict security headers) in the test account, separate from any library stack; the certificate script takes a settings prefix (`/library-site`). No cookies or analytics; the webinar is a YouTube video in privacy-enhanced mode, loaded only after a click.
- **Consequences**: Cents a month (well within CloudFront's free tier). Texts must keep to what the app does today; the price, contact and YouTube ID live in `site/src/config.mjs`.

## 036 — Klasbak: one platform for school tools, with the library as its first module

- **Context**: Schools ask for more practical tools besides the library: lending equipment (laptops, tablets, sports gear), lost and found, maintenance requests, teacher duty planning. They need the same things the library already has: staff accounts with two-step verification, readers and classes imported every school year, the school calendar with closed days, branding and the school's own address, audit, retention, export, alarms. Separate repositories and stacks per tool would multiply installations (schools × tools), logins, imports and data processing agreements.
- **Decision**: The product is called Klasbak. One repository and one stack per school, as before (002). Each tool is a module: a domain area with the same name in `features/`, `services/api/src/` and `packages/shared/src/`, its own Lambda, and its item types in `keys.ts` (one table). What modules share moves to a core only when a second module needs it, not up front (readers and classes and the calendar first). Administrators switch modules on per installation in Instellingen; a module that is off has no menu items and its API refuses requests. The library is a module like the others. Technical names follow the product, since nothing ran in production yet: stacks `klasbak-dev` and `klasbak-prod`, Parameter Store prefix `/klasbak`, packages `@klasbak/*`, repository `bogguard/klasbak`. One product site for all modules at `klasbak.itrw.be` (stack `klasbak-site`), replacing `bib.itrw.be`. Equipment lending comes first because it reuses most of the lending desk (see `docs/features.md`).
- **Consequences**: One login, one pupil import and one agreement per school, whatever it uses. Existing test stacks named `library-*` and their `/library` parameters are replaced, not migrated: run `scripts/setup-installation.sh` again and deploy the new stack; the old stack's retained table and buckets are deleted by hand. Roles per module (e.g. who manages equipment) and teacher logins (013) become needed sooner. The privacy page, the agreement and the export grow with each module. Revisit if a module gets customers that need nothing from the core.

## 037 — Schools only

- **Context**: Decision 034 opened the library to other organisations (a kind of library and its own words). Klasbak (036) is a set of tools for schools; no organisation uses it, and the placeholders made every text harder to write and to read.
- **Decision**: Remove the kind of library and the own words: no `kind` or `terms` in branding, no `PUT /api/circulation/branding/vocabulary`, no word placeholders or `_school` variants in the texts, statistics per school year only, exchange collections always shown, and the reader import reads school lists only. Supersedes 034.
- **Consequences**: Texts say leerling, leerkracht and klas directly again. Branding items saved with a `kind` or `terms` keep those fields, but nothing reads them.

## 038 — Codes start with the school's instellingsnummer

- **Context**: Generated codes were unique within a school (011) but every school started at `00000001` and `L000001`. A book or card from another school (same scholengemeenschap, a pupil who changed schools) was taken for one of ours: lent or returned as the wrong book, or shown as the wrong pupil. The school's name and logo on the label help people, not the scanner.
- **Decision**: Every code the app makes starts with the school's instellingsnummer (six digits, Departement Onderwijs): books `123456000042` (12 digits), cards `L123456000123`. It is unique across Flanders without a register kept by ITRW, and self-hosted installations get it for free. `scripts/setup-installation.sh` stores it once in Parameter Store (`/klasbak/institution-number`) and refuses to change it; the Lambdas get it as `INSTITUTION_NUMBER`, the frontend through `config.json`. A scanned code that isn't ours but carries another school's number gets `OTHER_SCHOOL_CODE` ("take it back to that school") instead of "unknown". A label range can be typed as short numbers ("1" to "65"). Codes typed or imported by the school (old labels) keep their form.
- **Consequences**: Called `institutionNumber` in code, apart from a reader's `schoolNumber` (stamboeknummer, 030). Digits only, because Code 128 prints digit pairs compactly: on the smallest sheet (38 mm) the bars stay about 0.28 mm wide, which scanners and the camera read well; a letter prefix would make the code clearly wider. Room for 999,999 copies and cards per school. Changing the number after labels are printed would mean relabelling the library, hence the refusal. The local server uses `000000`.

## 039 — Equipment stock: items of their own, with optional assignments apart from loans

- **Context**: Schools want to know what equipment they have and where it is, and check that now and then; teachers fetch and return a cart themselves, and often there is no lending service (036). The plan was to lend equipment through the loan items and the desk. But a Chromebook often stays with a pupil all year, must not use up their maximum of books, has no due date, and isn't a title: reusing `Loan` would touch the desk, the overdue lists, the statistics and the reminder slips for something that behaves differently.
- **Decision**: A module `equipment` with its own Lambda and API (`/api/equipment`), off by default and switched on in the settings (`modules.equipment`); while off, its API answers `MODULE_OFF`. Every item is an `Asset` with its own label, `M<instellingsnummer><number>` from a counter of its own (the 12-digit form stays for books, so a label can be told apart at a glance). A serial number is a second code pointer to the same item: the sticker on the device can be scanned without our label, and uniqueness comes for free. Handing out is optional: a school that only keeps stock never needs it. It writes an `Assignment` in the reader's partition, like a loan, so erasure and export find it; the asset holds a snapshot of the holder, so the stock list needs no lookups. The transaction requires the item to be available and the reader to be active. A counter `activeAssetCount` on the reader, apart from `activeLoanCount`, blocks erasing a reader who still has equipment. Assignments follow the retention period of loans. The status "assigned" only changes by handing out and taking back. Kinds and places are free text with suggestions, not lists to maintain. A new role `equipment` manages only this module; it reads a reduced list of recipients (`/api/equipment/recipients`: no email or school number) rather than the readers API. It counts as staff, so two-step verification applies. Librarians and administrators keep access, because a member of staff has one role and small schools often have one person for both.
- **Consequences**: The library's queries, limits and statistics are unchanged. Late equipment is not on the overdue lists or reminder slips yet; a shared overview comes with the desk integration. Items are counted one by one, so consumables counted as a number need something else later. The privacy page says what is kept; the processing agreement must mention it before a school switches the module on. No fixed costs: one more Lambda with a log group, and one extra read per equipment request for the switch. Deploying adds the Cognito group and the function; existing data needs no migration, since settings without `modules` get the default.

## 040 — School photos: taken by the school, downloaded by parents with a code

- **Context**: Schools hire photographers who keep the digital files and sell them (or only prints) to parents, often at a high price. Schools want to take the photos themselves, or hire a photographer only to take them, and give parents the original files for free. Photos of children are sensitive personal data, so they must stay private and be gone after a short time.
- **Decision**: A module `photos` (UI "Schoolfoto’s") with its own Lambda and API (`/api/photos`), off by default (`modules.photos`). A **photo day** holds everything in one partition: the day, its photos (`PHOTO#`), and per pupil an entry with "may not be photographed" and the download code (`PUPIL#`); a code pointer `PHOTOCODE#<code>` finds the pupil. Files go to a **separate private bucket** (`<dayId>/<photoId>.jpg` and a `.small.jpg` screen version), never behind CloudFront: browsers upload with presigned POST forms (size and type enforced by S3) and see or download through presigned GET links that last an hour. Lambda never carries a photo (6 MB limit) and needs no image library: **the browser** reads each JPEG, sorts by the camera's time, removes EXIF/XMP/IPTC/MPF (camera serial, GPS) byte by byte while keeping the orientation and colour profile, makes the screen version, and reads barcodes. Photos are matched to pupils **the way photographers do it**: a photo of the pupil's card (or their line on a printed class list with Code 128 barcodes, alternately left and right so lines don't crowd each other) comes before their portraits, and a class code at the top of the list (`KLASFOTO 3B`) before the class photo; when a photo holds several codes, the one nearest its centre counts. Each photo is read at 1600, 1200 and 800 pixels, because moiré (a list photographed from a screen, coarse print) breaks the bars at one size and not at another. When the reader itself fails, the photo is uploaded as "not assigned" and the page says so. No face recognition (biometric data). What can't be placed waits as "not assigned". **Parents** get a printed slip per pupil with a 12-character code from an alphabet without look-alikes (about 60 bits) and a QR code to `/fotos#<code>` (the fragment never reaches a server log): no card number or PIN, no account, no email. The code shows the pupil's first name, portraits and class photo. Downloads are open until a date the school picks (30 days by default, at the latest 31 August, the end of the school year it was taken in); the nightly retention job then deletes files, items and codes, and a 400-day bucket lifecycle rule is the safety net. Deleting a photo day closes it at once and leaves the deletion to that night. A role `photographer` uploads and sorts only; opening to parents, consent and codes are for `admin`, so a hired photographer never sees a code. Librarians have no access: photos are not part of the library. Erasing a reader erases their photos first.
- **Consequences**: No fixed costs: one Lambda and S3 storage (500 pupils × 4 photos × 6 MB ≈ 12 GB ≈ €0.30 a month while kept) and transfer for downloads. The privacy page no longer says "no photos", and the processing agreement must cover photos (and a hired photographer) before a school switches the module on. The site's CSP allows the photos bucket for images and uploads. A built-in browser barcode detector that fails now falls back to the WebAssembly reader, which also helps the desk camera. Not done yet: one code per family, an export of portraits for the school administration, ordering prints. Revisit the end date if schools want photos available in the summer after a June photo day.

## 041 — The management menu in sections

- **Context**: With Materiaal and Schoolfoto's, the management menu had grown to eleven tabs in one row: on a laptop the last ones fell off the screen, on a phone only three showed and the current page was often out of view. Library, modules and the school's own settings were mixed, while readers (the pupils) are used by every module.
- **Decision**: Two levels. First the sections: Bibliotheek, each module that is switched on, and School (readers, settings, staff); then the tabs of the section you are in. A section is shown to whoever may use one of its tabs; someone with one section sees no sections, and a section with one page shows no tabs, so a photographer or ICT coordinator gets no menu bar at all. On a phone the sections wrap and the current tab is scrolled into view. The name setting is the school's name (with a school icon in the header), since the site is no longer only the library's.
- **Consequences**: A new module adds one section in `ManageNav.tsx`, with the paths it owns. Pages that aren't tabs (a title, an item, an upload) say which section they belong to through those paths, so the right section stays highlighted.

## 042 — Lost and found: found items with a photo, a public page, and a known owner

- **Context**: Every school has a box of coats, lunch boxes and drinking bottles that nobody comes for. Parents can't see what is there, the reception doesn't know what has been waiting for how long, and the box is emptied now and then without anyone knowing what went. When a name is written in a coat, it should simply go back to that pupil.
- **Decision**: A module `lost-found` (UI "Verloren voorwerpen", settings `modules.lostFound`) with its own Lambda and API (`/api/lost-found`), off by default. A **found item** (`FOUND#<id>`, listed through `gsi1` `FOUNDITEMS`) has a kind (free text with suggestions, quick choices in the form), a description, where and when it was found, where it is kept, a note for staff, a short number from a counter of its own (written on the bag, asked for at the desk) and a status: open, returned, given away or thrown away. Closing sets `closedAt`; reopening undoes it. The **owner** is optional and only for a name on the item: a snapshot of the reader (name, class) on the item, like a loan's, so the list needs no lookups. Erasing a reader takes them off their items. Pupils with an owner get a printed slip through their class teacher (three per A4, like the reminder slips). A **clean-up** closes what was found before a date in one go; items with an owner are not offered and valuables are not ticked by default. The **public page** `/verloren` reads `GET /api/lost-found/public` without sign-in (throttled like the photo codes) and gets only open, public items without an owner, with what anyone may see: photo, number, kind, description, where and when found. Never the owner, the note or where it is kept. Items marked not public (a phone, keys: the kind unticks it in the form) stay off it, so the owner has to describe them. The school writes one pickup text for the page and an A4 poster with a QR code. **Photos** are things, not people: the browser scales them to 1280 and 480 pixels and re-saves them as JPEG, which drops the location and camera details, and the Lambda checks the bytes and stores both as **public files** under `lost-found/` in the web bucket (a new random name each time, cached for a year). That keeps the public page one API call and cached images, instead of signed links per photo. A photo of an item that isn't public sits at an unguessable address that no page shows. **Retention**: the nightly job deletes items a month after they were closed and any item a year after it was found, photos included, whether the module is on or not. A role `lostfound` keeps only this module (the reception or secretariat); librarians and administrators keep it too, since small schools often have one person for both. It counts as staff, so two-step verification applies. Choosing an owner uses the reduced reader list that Materiaal already had (`listReaderSummaries`, `ReaderSummary`, and a shared `ReaderPicker` in the web app).
- **Consequences**: No fixed costs: one more Lambda with a log group, a few hundred items, and photos of tens of kB in the web bucket. The frontend deploy keeps `lost-found/` like `covers/`. The privacy page and both agreements describe the module; a school must have the updated processing agreement before switching it on. Not done yet: a claim form for parents (it would collect their contact details), anonymous counts of what was found and returned per school year, and labels for the bags (the number is written by hand).

## 043 — Public pages: the catalogue stays the home page, with tabs to the other public modules

- **Context**: With Schoolfoto's and Verloren voorwerpen a school has more than one public page, but `/` is the catalogue and nothing led to `/fotos` or `/verloren` except a printed slip or poster. A parent who heard "the lost and found is on the school's site" had no way to get there.
- **Decision**: `/` stays the catalogue: pupils are its main visitors, and a landing page with module tiles would cost them a tap every visit. Under the header, public pages show a row of tabs: Bibliotheek, then every module with a public page that is switched on (Verloren voorwerpen, Schoolfoto's). With only the library there is no row; the management pages and the sign-in page have their own menu and don't show it. On a phone the row scrolls sideways and brings the current tab into view. Which modules are on is published in `branding/branding.json` as `modules: { photos, lostFound }` (equipment has no public page and stays out), so the tabs need no API call. Saving the settings or the branding publishes the file again.
- **Consequences**: An installation that existed before this change gets the tabs only after an administrator saves Instellingen or the branding once (`docs/runbook.md`). A next public module adds one flag to `PublicModules` and one tab.

## 044 — No CloudWatch dashboard per installation

- **Context**: Every installation is its own AWS account, at €10 per month for the school. The CloudWatch dashboard from decision 033 was expected to be free (three per account), but the test account was charged for it (November 2026), and at the list price of $3 per month it would be the largest item of an installation's AWS bill. `scripts/status.sh` already gives the weekly overview, and the alarms email when something is wrong.
- **Decision**: The stacks have no dashboard any more. `scripts/status.sh` is the overview; for a graph, open the alarm or CloudWatch → Metrics. The alarms, saved Logs Insights queries and references from 033 stay.
- **Consequences**: Up to $3 per installation per month less, and one fewer resource to keep in step with new functions. Seeing a trend over weeks takes a few clicks in CloudWatch → Metrics. The next deploy deletes the dashboard and the `DashboardUrl` output.

## 045 — Access per module instead of roles

- **Context**: Every module added a role of its own (`equipment`, `photographer`, `lostfound`), and a member of staff had exactly one. Someone who keeps the lost and found and the equipment needed `librarian`, which opened the whole library too; nobody could be allowed only to look; and every new module would add another role.
- **Decision**: An account is an **administrator**, or has a **level per module** (`MODULE_LEVELS` in `packages/shared/src/auth.ts`). For the library, equipment and lost and found the levels are `view` and `manage`. School photos have `upload` and `manage`: `upload` is what the photographer had, so a hired one still never sees a code, and there is no level for only looking at photos of children. A level includes the ones before it. As a rule, reading needs the lowest level and changing something needs `manage`. The exceptions: "Mijn boeken" only looks things up, so `view` is enough; the lists of all pupils for handing out equipment or noting an owner need `manage`. **Readers belong to the library module**; who may only view it gets no email addresses, school numbers or reading history (the API leaves them out). A reader's equipment shows only to who also has access to that module, and who may only view the equipment sees who has an item now, not who had it before. Because answers differ per person, the app forgets everything it loaded when someone else signs in. Settings, staff accounts, the full export, importing and erasing readers stay with **administrators** and are in no level. Opening photos to parents, consent and codes now belong to `photos: manage`, so an administrator can hand them to a colleague. **In Cognito** each level is a group (`library:view`, `photos:manage`…), in the signed token as before, so the API needs no lookup and no table. Groups rather than a custom attribute, because Cognito's access tokens carry only groups and the staff function already had the permissions for them. On the staff page an administrator sets all levels of a person in one form; a module that is still off can be given already.
- **Existing accounts** keep working without a migration: the old groups are read as the access they gave (`LEGACY_GROUPS`; a librarian: the library, equipment and lost and found), and the first change to someone's access replaces them. The old groups and that table can go once no installation has anyone in them.
- **Consequences**: A new module is one line in `MODULE_LEVELS`, one in `AccessSchema`, its groups in the template (a test compares them), and its texts. `services/api/src/lib/access.test.ts` walks every route of every API, so a route without a check fails the build. Supersedes the roles in 021, 024, 039, 040 and 042. Deploy the stack before the frontend, as always: the new groups and API must exist first. A change applies when the token is renewed, within an hour; the menu follows after signing in again. Not done: limits within a module, such as a teacher who sees only their own class.

## 046 — Safety: evacuations checked per class, without an account and without internet

- **Context**: Schools must hold an evacuation drill every year and keep its findings (Codex on well-being at work, book III, title 3). At the assembly point the question is who is missing, and today that is answered with paper lists and shouting. Teachers have no login (013), many never signed in to Klasbak, and the network may be down or out of reach exactly then. Schools also asked what they should have ready and how to hold a drill.
- **Decision**: A module `safety` (UI "Veiligheid en preventie", settings `modules.safety`, levels `view` and `manage`) with its own Lambda and API (`/api/safety`), off by default. Evacuation is its first part; the others are in `docs/features.md`. **Paper is the base**: a printed sheet per class and one for the coordinator do the whole job with a pen. **A code per class** on that sheet (12 characters, as for photos, in a QR code to `/evacuatie#<code>`) opens that one class on the teacher's own phone, without an account: names of the pupils, assembly point, and the check. Codes are valid until 31 August (from July: the next one), expire by TTL and can be replaced per class. **One evacuation at a time**: a pointer item, written with a condition, so two coordinators can't start two. Reports are accepted only while it is going on. The coordinator says how long ago the alarm went, and a check from before that (with a minute's grace) is refused, so a try-out of last week never counts as "everyone is safe". The phone sends **the age of its check**, not the time, because its clock may be wrong; of two checks of a class the newest counts. **Offline**: a service worker limited to `/evacuatie` keeps that page and its assets, and the class list and an unsent check are in the browser's storage; the page keeps trying while it is open. The rest of the site has no service worker, so nothing else can get stuck on an old version. The coordinator's screen polls every few seconds: no WebSockets for something used a few times a year. When it loses its connection, it says from when the figures are. **Names, notes and who checked are deleted 30 days after the end** by the nightly job; counts and the evaluation stay, since the school must keep its findings. The PDF report names no pupils. An evacuation nobody ended is ended after 12 hours. **The guidance** (checklist, guide, action cards) is text in the locales, not data: the required points cite their article, the others are called recommended, and every text tells the school to have its prevention adviser check it.
- **Consequences**: Whoever has a photo of a class sheet can see that class's names and, during an evacuation, report for it. That is accepted: the same names are printed on the sheet, the sheet tells teachers not to display it, a code can be replaced, and the coordinator sees and can correct every report. The public endpoints have the API's default throttling on purpose: thirty teachers report within a minute, often from one school address. Limits we can't remove: a report reaches the coordinator only once the phone has a connection, so the page tells the teacher to show it; and Safari deletes stored data after seven days without a visit, unless the page is on the home screen. Only pupils are counted, with their class; staff, visitors and classes on a trip stay on the school's own list. No fixed costs: one more Lambda with a log group. The privacy page and both agreements describe the module; a school needs the updated data processing agreement before switching it on.
