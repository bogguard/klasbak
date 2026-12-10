# Features & roadmap

What Klasbak does and what's planned: first the school library, from cataloguing to lending to reading promotion, then other school tools as modules. We ship in phases; each phase is usable on its own.

## Status

| Area                                                                       | State                         |
| -------------------------------------------------------------------------- | ----------------------------- |
| Catalogue API: titles, copies, barcodes, ISBN lookup, covers, audit        | Built and tested; runs on AWS |
| Public catalogue: search (in browser) and title page                       | Built; runs on AWS            |
| Sign-in (Cognito, or a dev sign-in locally) and staff "Beheer" screens     | Built; tested on AWS (dev)    |
| Readers: list, add/edit, CSV import                                        | Built; runs on AWS            |
| Lending desk, overdue/loan lists (printable), loan rules and closed days   | Built and tested; runs on AWS |
| Barcode labels and reader cards (PDF)                                      | Built; runs on AWS            |
| Staff two-step verification, privacy page, history retention, erasure      | Built; runs on AWS            |
| Reminder slips, "Mijn boeken" screen, anonymous statistics                 | Built; runs on AWS            |
| Loan ticket at the desk (browser print, receipt or A4)                     | Built; runs on AWS            |
| Import from Informat/Wisa/Smartschool (xlsx, CSV), new school year, report | Built; runs on AWS            |
| Exchange collections from the public library (decision 031)                | Built; runs on AWS            |
| Demo library for local development (`npm run demo`)                        | Built                         |
| Equipment stock: items, handing out, labels (decision 039)                 | Built; not yet run on AWS     |
| School photos: photo days, uploads, slips with codes, downloads (040)      | Built; not yet run on AWS     |
| Lost and found: found items with photos, public page, owner slips (042)    | Built; not yet run on AWS     |
| Safety: evacuations, checked by class on phone or paper (046)              | Built; not yet run on AWS     |

## Phase 1 — MVP: run a school library

**Catalogue (staff)**

- Create/edit titles: type (book, comic, magazine, audio, video, game, score, other), title, authors, publisher, year, ISBN, language, subjects/tags, summary, cover image, reading level (AVI/ZIZO), age range.
- ISBN lookup: scan or type an ISBN → fetch metadata + cover from open sources (Open Library, Google Books); manual entry as fallback.
- Copies: barcode, collection/location, status (available, on loan, lost, damaged, withdrawn), acquisition date.
- Collections (sub-collections per campus or class library).
- Barcode label printing (PDF for standard label sheets).

**Readers**

- Readers with member number, name, group/class, role (pupil/teacher/staff), optional email.
- CSV import (e.g. export from Smartschool or the school administration), with preview and dry-run.
- Reader cards with barcode (printable PDF).
- School-year rollover: move classes up, deactivate leavers.

**Circulation desk**

- Check-out and check-in with a barcode scanner (keyboard-only flow).
- Loan policies per reader role and title type: loan period, max items, renewals.
- Due dates respecting closed days and holidays.
- Overview of current and overdue loans; filter by class.

**Public catalogue (OPAC)**

- Fast search with filters (type, reading level, age, availability, collection).
- Title detail page with availability per copy.
- Mobile-friendly; Dutch UI, English optional.

**Platform**

- Staff accounts with access per module: view or manage (decision 045); administrators do everything. Staff MFA. Later: sign-in for teachers and readers.
- Audit log of important actions.
- Settings: library name, logo, opening hours, closed days, loan policies.

## Phase 2 — Readers & engagement

- Reader portal: login, own loans and history, renew online.
- Reservations with queue and notification when available (email; on-screen for readers without email).
- Overdue reminders: printed slips per pupil (built, decision 028); email to teachers later.
- ~~Fines~~ — not planned for now (decision 007).
- New acquisitions, theme lists, popular subjects on the homepage.
- Statistics: loans per month and class, most popular and never-lent titles (built, decision 028); CSV export later. Aggregated only.

## Phase 3 — Nice to have

- Selfscan kiosk mode: pupils scan their card and books themselves.
- Reviews/ratings by readers (moderated).
- News/announcements on the homepage.
- Reading promotion: reading challenges, recommendations by theme and reading level.
- Teacher features: class loans (box of books to a classroom), class overview.
- REST API with API keys for integrations; Smartschool SSO.
- Import from existing systems (CSV/MARC) — not needed for the first school (decision 007).
- Inventory mode (scan the shelves, report missing copies).

## Beyond the library — modules (decision 036)

Other school tools on the same installation, each switched on per school. Order: equipment, school photos, lost and found, safety and prevention, maintenance requests, duty planning.

### Module 1 — Equipment (`equipment`, UI "Materiaal")

Chromebooks, tablets, chargers, cameras, sports gear: what the school has, where it is and who has it. Switched on in Instellingen → Modules; decision 039.

The first need is stock: what the school has and where it is, checked now and then. Teachers fetch and return a cart themselves; there is often no lending service, so handing out is optional.

**Version 1: stock (built)**

- Items (`Asset`), each counted on its own: kind (free text with suggestions), make and model, label code `M<instellingsnummer><number>`, optional serial number, place, status (available, handed out, in repair, missing, withdrawn), purchase date, warranty date, note. Not in the public catalogue or search index.
- Overview per kind (how many, how many free, out, in repair, missing), a list with search and filters. Scanning the label or the serial number opens the item.
- Checking a place: filter on it and compare the list with what's there.
- A delivery is one form: scan or paste up to 200 serial numbers. Known ones are skipped, so a list can be pasted twice. Without serial numbers: a quantity.
- Labels from the existing sheets, with their own print queue.
- Handing out to a reader, when a school wants it (scan the card or search), with an optional due date and a filter for what's late. Taking back asks in what state it returns.
- Who had an item is personal data: on the reader's page, in the export and the erasure, and removed after the retention period.
- Access: _view_ (what there is, where, and who has it) or _manage_, apart from the library, e.g. for the ICT coordinator.

**Next, when a school misses it**

- Stock count: pick a place, scan what's there, see what's missing. The likeliest next step, since schools check their stock now and then.
- Consumables counted as a number (cables, toner) instead of per item.

**Only for schools with a lending service**

- Equipment on the desk: the same scan for books and equipment.
- Overdue reminder slips, late books and late equipment together.
- Lend to a group: one assignment per item to the teacher, for a class set.

**Version 2: booking**

- Teachers book a set or item for a date and lesson period ("laptop cart, Tuesday 2nd period"); conflicts are refused in the database. Needs teacher logins (013) and the school's lesson periods as a setting.

**Open questions**

- Statistics for equipment (use per kind and month) or none.
- Liability for damage: stays outside the app (no fines, decision 007).

### Module 2 — School photos (`photos`, UI "Schoolfoto’s")

The school takes its own school photos, or hires a photographer only to take them; parents download the original files with a code. The platform comes with Klasbak, so it is affordable for school and parents; what parents pay, if anything, is up to the school. Switched on in Instellingen → Modules; decision 040.

**Version 1 (built)**

- Photo days (name, date) created by an administrator.
- Uploading a whole memory card in the browser: sorted by the camera's time, cleaned of EXIF/GPS without re-compressing, matched to pupils by a photo of their card or of their line on a printed class list (barcodes, the one in the middle of the photo counts), and to a class by the class photo code on that list; straight to a private bucket. Class photos per class; extra photos for one pupil.
- Sorting per class: every pupil with their photos, who has none yet, photos without a pupil; move or delete a photo.
- "May not be photographed" per pupil and photo day: no photos, no code.
- Opening to parents until a date (30 days by default, at the latest 31 August); slips per class with a code and a QR code; a new code for a lost slip.
- `/fotos` for parents: type or scan the code, see the portraits and the class photo, download one by one or all as a zip.
- Everything deleted the night after the last day (or after the school deletes the photo day); erased with the reader.
- Access: _upload_ for the photographer (uploads and sorts, never sees a code) or _manage_ (photo days, consent, codes, opening to parents).

**Next, when schools ask**

- One code per family for brothers and sisters.
- An export of one portrait per pupil (by school number) for Smartschool, Informat or the pupil cards.
- A catch-up day as a second round under the same photo day.
- A link to order prints from a photographer of the school's choice (payments stay outside Klasbak).

### Module 3 — Lost and found (`lost-found`, UI "Verloren voorwerpen")

The box of coats, lunch boxes and drinking bottles: what was found, where it is kept, and whether it went back. Parents and pupils look through it on a public page. Switched on in Instellingen → Modules; decision 042.

**Version 1 (built)**

- Adding an item on a phone next to the box: photo, kind (quick choices or typed), description, where and when found, where it is kept, a note for staff. Each item gets a short number to write on the bag. The form starts again for the next one.
- A name on the item: choose the pupil as owner. The item stays off the public page, and slips per pupil are printed for the class teacher.
- Returned, given away or thrown away; a mistake is undone. A clean-up closes everything found before a date in one go (no items with an owner, valuables unticked).
- `/verloren` for parents and pupils, without sign-in: photos, search, a filter per kind, a large photo on a tap, and the school's text about picking up. Valuables (phone, keys) are not shown by default. An A4 poster with a QR code to the page, and a tab to it on the school's public pages (decision 043).
- Photos without location or camera details. Closed items are deleted with their photo after a month, every item after a year at the latest; erasing a reader takes them off their items.
- Access: _view_ or _manage_, apart from the library, e.g. for the reception or secretariat.

**Next, when schools ask**

- Anonymous counts per school year (found, returned, given away), for the report.
- Labels with the number for the bags, on the existing sheets.
- A way for parents to say "this is ours" on the public page (it would collect their contact details, so only if schools need it).

### Module 4 — Safety and prevention (`safety`, UI "Veiligheid en preventie")

What a school must have in order for safety, starting with what matters most when it goes wrong: getting everyone out and knowing who is missing. Switched on in Instellingen → Modules; decision 046.

**Version 1: evacuations (built)**

- Preparing: a checklist of 15 points, 8 of them required by the Codex on well-being at work (book III, title 3) with the article; assembly points, per class when they differ; who has which role; a guide for holding a drill, and for when staying inside is safer.
- On paper: a sheet per class with the pupils, boxes to tick and a QR code; a sheet for the coordinator; an action card per role. Everything works without a phone or internet.
- Checking a class: the teacher scans the code on the class sheet, without an account, and marks who is missing or absent. Once opened, the list works offline; a check without a connection is sent as soon as there is one.
- The coordinator's overview: classes that have not reported, who is missing, notes from the classes, filling in what comes in on paper, when the buildings were empty.
- Afterwards: an evaluation with action points, and a report (PDF) for the fire prevention file.
- Names are gone 30 days after the end; the numbers and the evaluation stay.
- Access: _view_ (the overview and the reports) or _manage_.

**Next, one at a time**

- Drills: planning them ahead, with a reminder, and open action points from all drills in one list.
- Inspections: certificates and reports (lift, boiler, fire extinguishers, electricity) with expiry dates and reminders. Likely next: small, no personal data, and useful all year.
- Prevention rounds: periodic safety checks with a checklist on a phone.
- Building logbook: rooms and installations, and what was done to them. Inspections and maintenance planning build on it.
- Maintenance planning. Overlaps with the planned maintenance requests: design them together.
- Incident reports: unsafe situations and near misses, with follow-up.
- Risk assessment: risks and action points.
- Emergency plan: procedures and contact details, also available offline.
- First aid: accidents and first-aid interventions. Health data of children (GDPR art. 9), so it needs its own access level, a short retention period and a data protection impact assessment first.

**Open questions**

- Staff and visitors are not counted; the school keeps its own list. Counting staff needs them as readers with a fixed assembly point.
- Classes split over lesson groups in secondary schools: the sheet is per class, not per lesson.
