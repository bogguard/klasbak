import { MetricUnit } from '@aws-lambda-powertools/metrics';
import {
  FOUND_ITEM_PHOTO_MAX_BYTES,
  FOUND_ITEM_SMALL_PHOTO_MAX_BYTES,
  isFoundItemExpired,
  isPubliclyShown,
  readerName,
  smallPhotoKey,
  toPublicFoundItem,
  type CreateFoundItemRequest,
  type FoundItem,
  type FoundItemInput,
  type FoundItemOwner,
  type FoundItemPhoto,
  type FoundItemStatus,
  type LostFoundSettings,
  type PublicLostFound,
  type ReaderSummary,
} from '@klasbak/shared';
import { ulid } from 'ulid';
import { getSettings } from '../circulation/repository';
import { auditItem, writeAudit } from '../lib/audit';
import type { Actor } from '../lib/auth';
import { nextCounterValue } from '../lib/dynamo';
import { AppError, NotFoundError } from '../lib/errors';
import { detectImageType } from '../lib/images';
import { logger, metrics } from '../lib/observability';
import { deletePublicFile, putPublicFile } from '../lib/public-files';
import { getReader, listReaderSummaries } from '../readers/repository';
import * as repository from './repository';

const EDITABLE_FIELDS = [
  'kind',
  'description',
  'foundOn',
  'foundAt',
  'storedAt',
  'note',
  'public',
] as const;

/** A module that is off refuses requests, whoever asks (decision 036). */
export async function assertLostFoundEnabled(): Promise<void> {
  const { modules } = await getSettings();
  if (!modules.lostFound) throw new AppError(403, 'MODULE_OFF', 'This module is switched off');
}

export function listFoundItems(): Promise<FoundItem[]> {
  return repository.listFoundItems();
}

export async function getFoundItem(itemId: string): Promise<FoundItem> {
  const item = await repository.getFoundItem(itemId);
  if (!item) throw new NotFoundError('Found item');
  return item;
}

export function listOwners(): Promise<ReaderSummary[]> {
  return listReaderSummaries();
}

export async function createFoundItem(
  actor: Actor,
  { item: input, photo }: CreateFoundItemRequest,
  now = new Date(),
): Promise<FoundItem> {
  const { ownerId, ...details } = input;
  const owner = ownerId ? await ownerSnapshot(ownerId) : undefined;
  const id = ulid(now.getTime());
  const item: FoundItem = {
    ...details,
    id,
    number: await nextCounterValue('FOUND'),
    status: 'open',
    owner,
    // Before the item, so it never points to a file that isn't there.
    photoKey: photo ? await storePhoto(id, photo) : undefined,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    version: 1,
  };
  await repository.putNewFoundItem(
    item,
    auditItem({ entity: `FOUND#${id}`, action: 'foundItem.created', actor }, now),
  );
  metrics.addMetric('FoundItemAdded', MetricUnit.Count, 1);
  return item;
}

export async function updateFoundItem(
  actor: Actor,
  itemId: string,
  input: FoundItemInput,
  expectedVersion: number,
  now = new Date(),
): Promise<FoundItem> {
  const existing = await getFoundItem(itemId);
  const { ownerId, ...details } = input;
  // The same owner keeps their snapshot: no lookup, and their class from that day.
  const owner =
    ownerId === existing.owner?.readerId
      ? existing.owner
      : ownerId
        ? await ownerSnapshot(ownerId)
        : undefined;
  // From the input, not over `existing`: a field left empty in the form must be cleared.
  const { id, number, status, photoKey, closedAt, createdAt } = existing;
  const updated: FoundItem = {
    id,
    number,
    status,
    photoKey,
    closedAt,
    createdAt,
    ...details,
    owner,
    updatedAt: now.toISOString(),
    version: expectedVersion + 1,
  };
  const changedFields: string[] = EDITABLE_FIELDS.filter(
    (field) => existing[field] !== updated[field],
  );
  if (owner?.readerId !== existing.owner?.readerId) changedFields.push('owner');
  await repository.saveFoundItem(
    updated,
    expectedVersion,
    auditItem(
      { entity: `FOUND#${itemId}`, action: 'foundItem.updated', actor, changedFields },
      now,
    ),
  );
  return updated;
}

async function ownerSnapshot(readerId: string): Promise<FoundItemOwner> {
  const reader = await getReader(readerId);
  if (!reader) throw new NotFoundError('Reader');
  return { readerId, readerName: readerName(reader), readerGroup: reader.group };
}

/** Safe to repeat: an item that already has this status stays as it is. */
export async function setFoundItemStatus(
  actor: Actor,
  itemId: string,
  status: FoundItemStatus,
  now = new Date(),
): Promise<FoundItem> {
  const item = await getFoundItem(itemId);
  if (item.status === status) return item;
  const nowIso = now.toISOString();
  await repository.setFoundItemStatus(
    itemId,
    status,
    nowIso,
    auditItem({ entity: `FOUND#${itemId}`, action: `foundItem.${status}`, actor }, now),
  );
  if (status === 'returned') metrics.addMetric('FoundItemReturned', MetricUnit.Count, 1);
  const { closedAt: _closedAt, ...rest } = item;
  return {
    ...rest,
    status,
    ...(status === 'open' ? {} : { closedAt: nowIso }),
    updatedAt: nowIso,
    version: item.version + 1,
  };
}

/**
 * The clean-up: what nobody came for goes to a good cause or out. Only open items change, so a
 * list that is sent twice, or an item returned meanwhile, is left alone.
 */
export async function closeFoundItems(
  actor: Actor,
  ids: string[],
  status: 'donated' | 'discarded',
  now = new Date(),
): Promise<{ closed: number }> {
  let closed = 0;
  for (const id of ids) {
    const item = await repository.getFoundItem(id);
    if (item?.status !== 'open') continue;
    await setFoundItemStatus(actor, id, status, now);
    closed++;
  }
  metrics.addMetric('FoundItemsCleanedUp', MetricUnit.Count, closed);
  return { closed };
}

export async function replacePhoto(
  actor: Actor,
  itemId: string,
  photo: FoundItemPhoto,
  now = new Date(),
): Promise<FoundItem> {
  const item = await getFoundItem(itemId);
  const updated = await savePhotoKey(actor, item, await storePhoto(itemId, photo), now);
  if (item.photoKey) await deletePhoto(item.photoKey);
  return updated;
}

export async function removePhoto(
  actor: Actor,
  itemId: string,
  now = new Date(),
): Promise<FoundItem> {
  const item = await getFoundItem(itemId);
  if (!item.photoKey) return item;
  const updated = await savePhotoKey(actor, item, undefined, now);
  await deletePhoto(item.photoKey);
  return updated;
}

async function savePhotoKey(
  actor: Actor,
  item: FoundItem,
  photoKey: string | undefined,
  now: Date,
): Promise<FoundItem> {
  const updated: FoundItem = {
    ...item,
    photoKey,
    updatedAt: now.toISOString(),
    version: item.version + 1,
  };
  await repository.saveFoundItem(
    updated,
    item.version,
    auditItem(
      {
        entity: `FOUND#${item.id}`,
        action: 'foundItem.updated',
        actor,
        changedFields: ['photo'],
      },
      now,
    ),
  );
  return updated;
}

/** For an item added by mistake; safe to repeat. */
export async function deleteFoundItem(actor: Actor, itemId: string, now = new Date()) {
  const item = await repository.getFoundItem(itemId);
  if (!item) return;
  const deleted = await repository.deleteFoundItem(
    itemId,
    auditItem({ entity: `FOUND#${itemId}`, action: 'foundItem.deleted', actor }, now),
  );
  if (deleted && item.photoKey) await deletePhoto(item.photoKey);
}

/**
 * Photos are public files (decision 042): the public page shows them without an API call per
 * photo, and they are things, not people. A new name each time, so caches never show an old one.
 * The browser already made both sizes as JPEG without metadata; the bytes are checked anyway.
 */
async function storePhoto(itemId: string, photo: FoundItemPhoto): Promise<string> {
  const image = Buffer.from(photo.image, 'base64');
  const small = Buffer.from(photo.small, 'base64');
  const isJpeg = (bytes: Uint8Array, max: number) =>
    detectImageType(bytes) === 'image/jpeg' && bytes.byteLength <= max;
  if (
    !isJpeg(image, FOUND_ITEM_PHOTO_MAX_BYTES) ||
    !isJpeg(small, FOUND_ITEM_SMALL_PHOTO_MAX_BYTES)
  ) {
    throw new AppError(400, 'INVALID_IMAGE', 'Upload a JPEG photo');
  }
  const key = `lost-found/${itemId}-${ulid().toLowerCase()}.jpg`;
  const cache = 'public, max-age=31536000, immutable';
  await putPublicFile(key, image, 'image/jpeg', cache);
  await putPublicFile(smallPhotoKey(key), small, 'image/jpeg', cache);
  return key;
}

/** Best effort: a leftover file only costs a little storage and is linked from nowhere. */
async function deletePhoto(key: string): Promise<void> {
  try {
    await Promise.all([deletePublicFile(key), deletePublicFile(smallPhotoKey(key))]);
  } catch (error) {
    logger.warn('found item photo delete failed', { error });
  }
}

/** For parents and pupils, without signing in: open items that aren't valuables or claimed. */
export async function getPublicLostFound(): Promise<PublicLostFound> {
  await assertLostFoundEnabled();
  const [items, settings] = await Promise.all([
    repository.listFoundItems(),
    repository.getLostFoundSettings(),
  ]);
  return {
    items: items
      .filter(isPubliclyShown)
      .sort((a, b) => b.foundOn.localeCompare(a.foundOn) || b.number - a.number)
      .map(toPublicFoundItem),
    pickupInfo: settings.pickupInfo,
  };
}

export function getLostFoundSettings(): Promise<LostFoundSettings> {
  return repository.getLostFoundSettings();
}

export async function saveLostFoundSettings(
  actor: Actor,
  settings: LostFoundSettings,
): Promise<LostFoundSettings> {
  await repository.saveLostFoundSettings(settings);
  await writeAudit({ entity: 'SETTINGS#LOSTFOUND', action: 'lostFound.settingsChanged', actor });
  return settings;
}

/** Erasing a reader takes them off every item they owned; the items themselves stay. */
export async function forgetOwner(readerId: string): Promise<void> {
  const items = await repository.listFoundItems();
  for (const item of items.filter((i) => i.owner?.readerId === readerId)) {
    await repository.removeOwner(item.id, readerId);
  }
}

/**
 * Nightly (retention job): items closed a month ago, and anything older than a year, are deleted
 * with their photo and owner. Runs whether the module is on or not, so switching it off never
 * keeps data longer.
 */
export async function removeExpiredFoundItems(now = new Date()): Promise<number> {
  const items = await repository.listFoundItems();
  let removed = 0;
  for (const item of items.filter((i) => isFoundItemExpired(i, now))) {
    if (await repository.deleteFoundItem(item.id)) removed++;
    if (item.photoKey) await deletePhoto(item.photoKey);
  }
  return removed;
}
