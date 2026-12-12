# Klasbak

Practical tools for schools (decision 036). The first module is the school library: a public online catalogue, a circulation desk for librarians, a self-service kiosk and a portal for readers (pupils, teachers). Feature scope and roadmap: `docs/features.md`.

**Always follow the `pragmatic-serverless` skill** (`.claude/skills/pragmatic-serverless/`) for code, infrastructure, UI and reviews. The skill is generic and maintained in [bogguard/pragmatic-serverless-skill](https://github.com/bogguard/pragmatic-serverless-skill); the copy here is updated from there, so improve it there first. This file holds what is specific to this project and wins where it is more specific. Architecture decisions are logged in `docs/decisions.md` — read it before changing architecture and add an entry when you make a new decision.

## Language rules

- **Code, comments, commits, docs, API fields and translation keys are in English.**
- **The user interface is in Dutch (Flemish, `nl-BE`) by default**, with English (`en`) as second language. Every user-facing string goes through i18n (`apps/web/src/locales/`), including emails and printed labels.
- Use Flemish library vocabulary in the UI (see glossary), e.g. "reservatie", not "reservering".
- Klasbak is for schools only (decision 037): UI texts say "leerling", "leerkracht" and "klas" directly.

## Stack

TypeScript everywhere · React + Vite (frontend) · Node.js Lambdas on AWS (backend) · AWS SAM / CloudFormation · DynamoDB · Cognito · S3 + CloudFront · SES · EventBridge Scheduler. Region: EU (`eu-west-1`). Details and rationale: the skill and `docs/decisions.md`.

## Repository layout

The layout from the skill (section 3), with these domain areas:

```
apps/web/src/features/   catalog, manage (titles and copies), exchange, circulation (desk, loans, kiosk,
                         settings), equipment, photos, lost-found, safety, readers, labels, statistics,
                         staff, export, auth
services/api/src/        catalog, circulation, equipment, photos, lost-found, safety, readers, staff (API functions);
                         search-indexer, retention (jobs);
                         branding, export (used by the circulation function), exchange (used by the
                         catalog function); local/ (local dev server)
packages/shared/src/     one file per domain: auth, branding, catalog, circulation, codes, equipment, exchange, export, photos,
                         isbn, lostFound, readers, safety, search, staff
infra/                   template.yaml, samconfig.toml ([dev] and [prod])
scripts/                 build-api.mjs, deploy-web.sh, request-certificate.sh
docs/                    features.md, decisions.md, runbook.md; legal/ (the agreements with schools, in Dutch)
site/                    the product site at klasbak.itrw.be (static, own stack; site/README.md)
```

npm workspaces monorepo. Shared code goes in `packages/shared` only when used by both web and api.

## Commands

```bash
npm install                      # install all workspaces
npm run dev:local                # everything locally: DynamoDB Local + API (:3000) + frontend (:5173)
npm run seed                     # sample catalogue for local development
npm run demo                     # EMPTIES the local database and loads a demo school (keeps name and logo)
npm run dev                      # frontend only, against a deployed stack (VITE_PROXY_TARGET in apps/web/.env.local)
npm run typecheck && npm run lint && npm test
npm run build                    # build the frontend
npm run validate:infra           # sam validate --lint
npm run build:api                # bundle the Lambdas into services/api/dist (used by deploy)
npm run deploy:dev               # build:api + sam deploy of the dev stack (no `sam build`, see decision 014)
scripts/deploy-web.sh dev       # publish the frontend to the dev stack (name and logo: in the app)
scripts/setup-installation.sh <alarm email> <instellingsnummer>  # once per AWS account, before the first deploy
scripts/create-admin.sh dev|prod <user> <email>  # first administrator (random temporary password)
scripts/request-certificate.sh klasbak.example.org   # own web address (see README)
scripts/status.sh dev|prod                       # how the installation is doing (docs/runbook.md)
```

The table's key design is documented in `services/api/src/lib/keys.ts`; keep it the single place for item keys.

Local development: the API runs as plain Hono apps on Node (`services/api/src/local/`). Keep Lambda handlers free of AWS-only assumptions so they keep working there; anything that writes public files goes through `lib/public-files.ts`.

## Users, roles and privacy

- **Personas**: the librarian at the desk with a queue of children; a pupil (often young) at the "Mijn boeken" screen; the school's administrator a few times a year; the class teacher handing out reminder slips; parents and pupils browsing the public catalogue on a phone.
- **Access** (decision 045): an account is `admin` (everything, including settings, staff accounts and the full export) or has a level per module (`MODULE_LEVELS` in `packages/shared/src/auth.ts`): `library` (with the readers), `equipment`, `lostFound` and `safety` have `view` and `manage`; `photos` has `upload` (the photographer, never sees a download code) and `manage`. Stored as Cognito groups (`library:view`); accounts from before may still have an old role group, read through `LEGACY_GROUPS`. Reading needs the lowest level and changing something `manage`; who may only view the library gets no email, school number or reading history. A new module adds its levels, groups and texts, never a role. Two-step verification is required for every account with access, enforced by the API. `teacher` and `reader` groups exist for later; readers have no login yet (decision 013).
- **Personal data collected**: readers' first and last name, class, category (pupil/teacher), card number, optional school number (stamboeknummer, only to recognise pupils in imports; never printed), optional email; their loans and the equipment they were given; school photos (portraits and class photos, without EXIF/GPS) when the school uses that module, deleted after the date it picked (at the latest the end of the school year, decision 040); the owner of a found item when their name is on it (decision 042), deleted with the item a month after it was closed and a year after it was found at the latest; who was missing or absent in an evacuation (decision 046), deleted 30 days after it ended while the counts stay. No birth dates or addresses. Staff: name, username, optional email, access per module.
- **Parents** reach school photos only with the personal code on a printed slip (`/fotos`, no account); signed S3 links, never public files.
- **The lost and found page** (`/verloren`, no account) shows open, public items without an owner: photo, kind, description, where and when found. Never the owner, the note or where it is kept. Photos of found items are public files (things, not people).
- **Teachers** check their class in an evacuation with the code on the printed class sheet (`/evacuatie`, no account): it opens only that class. The page must keep working offline (`public/evacuatie-sw.js`, scope `/evacuatie` only) and on paper.
- **Third parties** receive only ISBNs (book lookups); covers are stored on our own server, so visitors never contact them.
- **Statistics** are anonymous counters (month, title, class), never per pupil.
- **Privacy notice**: `/privacy`, in plain Dutch for parents and children. The data processing agreement between the school and ITRW is `docs/legal/verwerkersovereenkomst.md`; keep the app consistent with what it promises (e.g. retention, MFA, dependency checks).
- **Region**: `eu-west-1`; one AWS account per installation (school) and one for testing.

## Legal documents

`docs/legal/` holds the agreements a school signs, in Dutch (they are for schools, so the English-only rule doesn't apply): `verwerkersovereenkomst.md` (data processing, GDPR art. 28) and `samenwerkingsovereenkomst.md` (service, price, support). The repository is the source; the copies in Claude Docs are not kept in sync.

- **Update them in the same change** as the code when it alters what they promise: which personal data is kept (art. 3) or for how long, who can see it (access levels, MFA, a new module), subprocessors or where data is stored (art. 5, 9), security measures (art. 6), export or erasure (art. 8, 11), or what the service includes. A new module is all of these: describe it in art. 2 and add its data to art. 3.
- Set the "Versie van …" line to the date of the change. Fields between square brackets (`[naam]`) are filled in per school; leave them.
- They are drafts reviewed by the school's DPO or a lawyer: change what the code changed, plainly and precisely, and nothing else. Mention the change in the PR description, since signed agreements may need an addendum.
- Keep `/privacy` (`privacy.*` in the locales) saying the same in plain words.

## Domain glossary (code → UI nl-BE)

| Code (EN)              | UI (nl-BE)                          | Meaning                                                 |
| ---------------------- | ----------------------------------- | ------------------------------------------------------- |
| Title                  | Titel / Werk                        | Bibliographic record (book, magazine, DVD, game…)       |
| Copy                   | Exemplaar                           | Physical item with its own barcode                      |
| Collection             | Collectie / Deelcollectie           | Grouping of copies (e.g. per campus, classroom library) |
| Reader                 | Ontlener / Lezer                    | Person who borrows (pupil, teacher, staff)              |
| Group                  | Klas / Groep                        | Class or group of readers                               |
| Loan                   | Uitlening                           | A copy lent to a reader                                 |
| Check-out / Check-in   | Uitlenen / Terugbrengen (inleveren) | Desk actions                                            |
| Renewal                | Verlenging                          | Extending a loan                                        |
| Reservation            | Reservatie                          | Reader waiting for a title                              |
| Loan policy            | Uitleenreglement                    | Rules: loan period, max items, renewals, fines          |
| Fine                   | Boete                               | Fee for late return                                     |
| Reminder               | Herinnering / Aanmaning             | Overdue notice                                          |
| Reading level          | Leesniveau (AVI, ZIZO)              | Reading level classification                            |
| Theme list             | Themalijst                          | Curated list of titles                                  |
| New acquisitions       | Aanwinsten                          | Recently added titles                                   |
| Closed day             | Sluitingsdag                        | Day the library is closed (affects due dates)           |
| Asset                  | Materiaal / Toestel                 | One item of equipment, with its own label               |
| Assignment             | Uitgifte (uitgeven / terugnemen)    | An asset handed to a reader, often for a whole year     |
| Photo day              | Fotodag                             | One round of school photos, with its own end date       |
| Photo (portrait/class) | Portret / Klasfoto                  | A photo of one pupil, or of a whole class               |
| Access code            | Code (op het strookje)              | What a parent types or scans to download the photos     |
| Found item             | Gevonden / verloren voorwerp        | Something found at school, waiting for its owner        |
| Clean-up               | Opruimen                            | Closing what nobody came for (weggeven / weggooien)     |
| Evacuation / drill     | Evacuatie / Oefening                | A real evacuation or a practised one                    |
| Assembly point         | Verzamelplaats                      | Where a class gathers outside                           |
| Class sheet            | Klasblad                            | Printed list of a class with boxes and its code         |
| Missing / absent       | Vermist / Afwezig                   | Should be outside but isn't / wasn't at school today    |

## Domain rules to keep in mind

- One active loan per copy; enforce with a DynamoDB condition.
- Due dates are calculated in `Europe/Brussels` and skip closed days and school holidays.
- A barcode scan must be safe to repeat (idempotent).
- Reading history is personal data: private by default, anonymised after the retention period.
- Many readers are children: no email required, simple login (member number + PIN or card scan at the kiosk).
