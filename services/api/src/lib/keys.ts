/*
 * Single-table key design (docs/decisions.md 004 and 011). Every item type is listed here,
 * so the whole data model can be read in one place.
 *
 *   Title         pk TITLE#<titleId>    sk TITLE
 *   Copy          pk TITLE#<titleId>    sk COPY#<copyId>  gsi1 while its label isn't printed:
 *                                                         LABELS#PENDING / <barcode>
 *                                                         or, in an exchange collection:
 *                                                         EXCHANGE#<exchangeId> / <barcode>
 *   Code pointer  pk CODE#<code>        sk CODE          { kind: 'copy', titleId, copyId }
 *                                                        { kind: 'reader', readerId }
 *                                                        { kind: 'asset', assetId }
 *                 One namespace for book barcodes, reader cards and equipment (its label and
 *                 its serial number): a scanned code always means exactly one thing, and
 *                 uniqueness is a conditional put.
 *   Reader        pk READER#<readerId>  sk READER        gsi1: READERS / <group>#<name>#<id>
 *   Loan          pk READER#<readerId>  sk LOAN#<loanId> gsi1 while active: LOANS#ACTIVE / <dueDate>#<loanId>
 *   Asset         pk ASSET#<assetId>    sk ASSET          gsi1: ASSETS / <assetId>
 *   Assignment    pk READER#<readerId>  sk ASSIGNMENT#<id> gsi1: ASSET#<assetId> / <id>
 *                 In the reader's partition, like loans: erasing a reader erases these too.
 *   Photo day     pk PHOTODAY#<dayId>   sk PHOTODAY       gsi1: PHOTODAYS / <dayId>
 *   Photo         pk PHOTODAY#<dayId>   sk PHOTO#<photoId> gsi1 once it has an owner:
 *                                                         PHOTOS#<dayId>#R#<readerId> (portrait) or
 *                                                         PHOTOS#<dayId>#G#<class> (class photo) / <photoId>
 *   Photo pupil   pk PHOTODAY#<dayId>   sk PUPIL#<readerId> { noPhoto, code }
 *   Photo code    pk PHOTOCODE#<code>   sk PHOTOCODE      { photoDayId, readerId }
 *                 Everything of a photo day is in its partition, so deleting the day (and its
 *                 files, under <dayId>/ in the photos bucket) leaves nothing behind (decision 040).
 *   Found item    pk FOUND#<itemId>     sk FOUND          gsi1: FOUNDITEMS / <itemId>
 *                 Lost and found (decision 042). The owner is a snapshot on the item; its photo
 *                 is a public file under lost-found/. Deleted some time after it was closed.
 *   Evacuation    pk EVACUATION#<id>    sk EVACUATION     gsi1: EVACUATIONS / <id>
 *   Class report  pk EVACUATION#<id>    sk CLASS#<class>  who was missing or absent; the names go
 *                                                        after a month, the counts stay
 *   Active        pk EVACUATION         sk ACTIVE        { evacuationId } while one is going on:
 *                                                        at most one, and reports are refused after it
 *   Class code    pk CHECKCODE#<code>   sk CHECKCODE     { group, validUntil }  (expires via TTL)
 *                 pk CHECKCODES         sk <class>       { code, validUntil }   (expires via TTL)
 *                 The code on a class's evacuation sheet, for one school year (decision 046).
 *   Settings      pk SETTINGS           sk LIBRARY
 *   Branding      pk SETTINGS           sk BRANDING      name and logo, also published as a file
 *   Lost & found  pk SETTINGS           sk LOSTFOUND     what the public page says about picking up
 *   Safety        pk SETTINGS           sk SAFETY        assembly points, roles and the checklist
 *   Counter       pk COUNTER            sk <name>        last generated number
 *   Audit         pk AUDIT#<entity>     sk <timestamp>#<ulid>   (expires via TTL)
 *   Exchange      pk EXCHANGE           sk <exchangeId>  a public library's collection on loan
 *                                                        to the school, with its loan counter
 *   Statistics    pk STATS#<yyyy-mm>    sk TOTAL | TITLE#<titleId> | GROUP#<class> | AVI#<level>
 *                                       { loans, title (TITLE# only: the name when lent) }
 *                 Anonymous counters, added to when a book is lent (decision 028).
 */

export const titleKey = (titleId: string) => ({ pk: `TITLE#${titleId}`, sk: 'TITLE' });

export const copyKey = (titleId: string, copyId: string) => ({
  pk: `TITLE#${titleId}`,
  sk: `COPY#${copyId}`,
});

export const codeKey = (code: string) => ({ pk: `CODE#${code}`, sk: 'CODE' });

export const readerKey = (readerId: string) => ({ pk: `READER#${readerId}`, sk: 'READER' });

export const loanKey = (readerId: string, loanId: string) => ({
  pk: `READER#${readerId}`,
  sk: `LOAN#${loanId}`,
});

export const assetKey = (assetId: string) => ({ pk: `ASSET#${assetId}`, sk: 'ASSET' });

export const assignmentKey = (readerId: string, assignmentId: string) => ({
  pk: `READER#${readerId}`,
  sk: `ASSIGNMENT#${assignmentId}`,
});
export const assetHistoryIndexPk = (assetId: string) => `ASSET#${assetId}`;

export const photoDayKey = (dayId: string) => ({ pk: `PHOTODAY#${dayId}`, sk: 'PHOTODAY' });
export const photoKey = (dayId: string, photoId: string) => ({
  pk: `PHOTODAY#${dayId}`,
  sk: `PHOTO#${photoId}`,
});
export const photoPupilKey = (dayId: string, readerId: string) => ({
  pk: `PHOTODAY#${dayId}`,
  sk: `PUPIL#${readerId}`,
});
export const photoCodeKey = (code: string) => ({ pk: `PHOTOCODE#${code}`, sk: 'PHOTOCODE' });
export const pupilPhotosIndexPk = (dayId: string, readerId: string) =>
  `PHOTOS#${dayId}#R#${readerId}`;
export const classPhotosIndexPk = (dayId: string, group: string) => `PHOTOS#${dayId}#G#${group}`;

export const foundItemKey = (itemId: string) => ({ pk: `FOUND#${itemId}`, sk: 'FOUND' });

export const evacuationKey = (evacuationId: string) => ({
  pk: `EVACUATION#${evacuationId}`,
  sk: 'EVACUATION',
});
export const classReportKey = (evacuationId: string, group: string) => ({
  pk: `EVACUATION#${evacuationId}`,
  sk: `CLASS#${group}`,
});
export const activeEvacuationKey = { pk: 'EVACUATION', sk: 'ACTIVE' };
export const checkCodeKey = (code: string) => ({ pk: `CHECKCODE#${code}`, sk: 'CHECKCODE' });
export const CLASS_CODES_PK = 'CHECKCODES';
export const classCodeKey = (group: string) => ({ pk: CLASS_CODES_PK, sk: group });

/** Counter for loans in a month (Brussels time), in total or per title or class. */
export const statsKey = (month: string, sk: string) => ({ pk: `STATS#${month}`, sk });

export const settingsKey = { pk: 'SETTINGS', sk: 'LIBRARY' };
export const brandingKey = { pk: 'SETTINGS', sk: 'BRANDING' };
export const lostFoundSettingsKey = { pk: 'SETTINGS', sk: 'LOSTFOUND' };
export const safetySetupKey = { pk: 'SETTINGS', sk: 'SAFETY' };

/** Exchange collections: few per school, so one partition lists them all. */
export const exchangeKey = (exchangeId: string) => ({ pk: 'EXCHANGE', sk: exchangeId });
export const exchangeCopiesIndexPk = (exchangeId: string) => `EXCHANGE#${exchangeId}`;

export const READERS_INDEX_PK = 'READERS';
export const ASSETS_INDEX_PK = 'ASSETS';
export const PHOTO_DAYS_INDEX_PK = 'PHOTODAYS';
export const FOUND_ITEMS_INDEX_PK = 'FOUNDITEMS';
export const EVACUATIONS_INDEX_PK = 'EVACUATIONS';
export const ACTIVE_LOANS_INDEX_PK = 'LOANS#ACTIVE';
export const PENDING_LABELS_INDEX_PK = 'LABELS#PENDING';
export const GSI1 = 'gsi1';

export type CodePointer =
  | { kind: 'copy'; titleId: string; copyId: string }
  | { kind: 'reader'; readerId: string }
  | { kind: 'asset'; assetId: string };
