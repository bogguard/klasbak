import { z } from 'zod';
import { text } from './catalog';

/*
 * Verloren voorwerpen (decision 042): what was found at school, where it is kept, and whether it
 * went back to its owner. Parents and pupils look through the open items on a public page.
 */

/** "open" = still waiting to be picked up; the others close the item. */
export const FOUND_ITEM_STATUSES = ['open', 'returned', 'donated', 'discarded'] as const;
export type FoundItemStatus = (typeof FOUND_ITEM_STATUSES)[number];

/** What a clean-up does with what nobody came for. */
export const FOUND_ITEM_CLEANUP_STATUSES = ['donated', 'discarded'] as const;

/** Closed items stay this long, so a mistake can be undone; then they are deleted. */
export const FOUND_ITEM_KEEP_CLOSED_DAYS = 30;
/** Nothing is kept longer than this, open or not: the owner had a whole year. */
export const FOUND_ITEM_MAX_AGE_DAYS = 365;

/** How many items one clean-up may close at once. */
export const FOUND_ITEM_BATCH_MAX = 200;

/** The browser makes both sizes; these limits are well above what it sends. */
export const FOUND_ITEM_PHOTO_MAX_BYTES = 1024 * 1024;
export const FOUND_ITEM_SMALL_PHOTO_MAX_BYTES = 256 * 1024;

const IsoDateSchema = z.iso.date();
const base64Of = (bytes: number) => z.base64().max(Math.ceil((bytes * 4) / 3) + 4);

/** A photo of the item: one to look at closely, and a small one for the overview. */
export const FoundItemPhotoSchema = z
  .object({
    image: base64Of(FOUND_ITEM_PHOTO_MAX_BYTES),
    small: base64Of(FOUND_ITEM_SMALL_PHOTO_MAX_BYTES),
  })
  .strict();
export type FoundItemPhoto = z.infer<typeof FoundItemPhotoSchema>;

const optionalText = (max: number) => z.string().trim().normalize('NFC').max(max).optional();

export const FoundItemInputSchema = z
  .object({
    kind: text(40),
    /** Shown on the public page: what it looks like, never a name. */
    description: optionalText(300),
    foundOn: IsoDateSchema,
    /** Where it was found, e.g. "speelplaats". Shown on the public page. */
    foundAt: optionalText(100),
    /** Where the school keeps it, e.g. "bak aan het onthaal". For staff only. */
    storedAt: optionalText(100),
    /** For staff only, e.g. the name written in a coat. */
    note: optionalText(500),
    /** False for valuables (a phone, keys): the owner describes those, no photo for anyone. */
    public: z.boolean(),
    /** The pupil it belongs to, when their name is on it. Left out = no owner. */
    ownerId: z.string().optional(),
  })
  .strict();
export type FoundItemInput = z.infer<typeof FoundItemInputSchema>;

export const CreateFoundItemRequestSchema = z
  .object({ item: FoundItemInputSchema, photo: FoundItemPhotoSchema.optional() })
  .strict();
export type CreateFoundItemRequest = z.infer<typeof CreateFoundItemRequestSchema>;

export const UpdateFoundItemRequestSchema = z
  .object({ item: FoundItemInputSchema, version: z.number().int().min(1) })
  .strict();

export const SetFoundItemStatusRequestSchema = z
  .object({ status: z.enum(FOUND_ITEM_STATUSES) })
  .strict();

export const CloseFoundItemsRequestSchema = z
  .object({
    ids: z.array(z.string()).min(1).max(FOUND_ITEM_BATCH_MAX),
    status: z.enum(FOUND_ITEM_CLEANUP_STATUSES),
  })
  .strict();

/** What the public page says about picking things up (where, when, until when). */
export const LostFoundSettingsSchema = z.object({ pickupInfo: optionalText(500) }).strict();
export type LostFoundSettings = z.infer<typeof LostFoundSettingsSchema>;

/** A snapshot, like a loan's, so the list needs no reader lookups. */
export type FoundItemOwner = { readerId: string; readerName: string; readerGroup?: string };

export type FoundItem = Omit<FoundItemInput, 'ownerId'> & {
  id: string;
  /** Short and counted up, to write on the bag or tag and to ask for at the desk. */
  number: number;
  status: FoundItemStatus;
  owner?: FoundItemOwner;
  /** The large photo in the public files; the small one sits next to it (`smallPhotoKey`). */
  photoKey?: string;
  /** When it stopped being open; the item is deleted some time after. */
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
  version: number;
};

/** What anyone may see: no place where it is kept, no note, no owner. */
export type PublicFoundItem = Pick<
  FoundItem,
  'id' | 'number' | 'kind' | 'description' | 'foundOn' | 'foundAt' | 'photoKey'
>;

export type PublicLostFound = { items: PublicFoundItem[]; pickupInfo?: string };

/** On the public page: still there, not a valuable, and not already waiting for its owner. */
export function isPubliclyShown(item: Pick<FoundItem, 'status' | 'public' | 'owner'>): boolean {
  return item.status === 'open' && item.public && !item.owner;
}

export function toPublicFoundItem(item: FoundItem): PublicFoundItem {
  const { id, number, kind, description, foundOn, foundAt, photoKey } = item;
  return { id, number, kind, description, foundOn, foundAt, photoKey };
}

/** The small photo is stored next to the large one. */
export function smallPhotoKey(photoKey: string): string {
  return photoKey.replace(/\.jpg$/, '.small.jpg');
}

/** Whether the nightly clean-up deletes this item (with its photo and owner) now. */
export function isFoundItemExpired(
  item: Pick<FoundItem, 'closedAt' | 'foundOn' | 'createdAt'>,
  now: Date,
): boolean {
  const daysSince = (iso: string) => (now.getTime() - Date.parse(iso)) / 86_400_000;
  if (item.closedAt && daysSince(item.closedAt) > FOUND_ITEM_KEEP_CLOSED_DAYS) return true;
  // Whichever is older: a found date typed far in the past still counts from that day.
  const start = item.foundOn < item.createdAt.slice(0, 10) ? item.foundOn : item.createdAt;
  return daysSince(start) > FOUND_ITEM_MAX_AGE_DAYS;
}
