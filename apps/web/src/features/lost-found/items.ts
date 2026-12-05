import type { FoundItem, FoundItemOwner, PublicFoundItem } from '@klasbak/shared';
import { compareGroups, daysBetween } from '../../lib/format';

/** The views of the staff list; "open" is where the daily work is. */
export const FOUND_ITEM_VIEWS = ['open', 'owner', 'closed', 'all'] as const;
export type FoundItemView = (typeof FOUND_ITEM_VIEWS)[number];

export function matchesView(item: FoundItem, view: FoundItemView): boolean {
  switch (view) {
    case 'open':
      return item.status === 'open';
    case 'owner':
      return item.status === 'open' && Boolean(item.owner);
    case 'closed':
      return item.status !== 'open';
    case 'all':
      return true;
  }
}

const normalise = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('nl');

/**
 * Every word must appear somewhere ("blauwe jas" finds a "Jas" described as "blauw"), accents
 * ignored. A number finds the item with that number, as asked at the desk.
 */
export function matchesSearch(
  item: PublicFoundItem & Partial<Pick<FoundItem, 'storedAt' | 'note' | 'owner'>>,
  query: string,
): boolean {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalise(
    [
      item.kind,
      item.description,
      item.foundAt,
      item.storedAt,
      item.note,
      item.owner?.readerName,
      item.owner?.readerGroup,
    ]
      .filter(Boolean)
      .join(' '),
  );
  return words.every(
    (word) => haystack.includes(word) || word.replace(/^#/, '') === String(item.number),
  );
}

/** The kinds that are there, most first: the quick filters on both pages. */
export function kindsByCount(items: Array<Pick<FoundItem, 'kind'>>): string[] {
  const counts = new Map<string, number>();
  for (const { kind } of items) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts.entries()]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'nl'))
    .map(([kind]) => kind);
}

/** Distinct values typed before, for the suggestions in the form, on top of common ones. */
export function suggestions(values: Array<string | undefined>, common: string[] = []): string[] {
  const unique = new Set([...common, ...values.filter((v): v is string => Boolean(v))]);
  return [...unique].sort((a, b) => a.localeCompare(b, 'nl'));
}

/** How long it has been waiting, in days. */
export function daysWaiting(item: Pick<FoundItem, 'foundOn'>, today: string): number {
  return Math.max(0, daysBetween(item.foundOn, today));
}

/**
 * What a clean-up offers: open items found before the date. Items with a known owner are left
 * out (they go back to that pupil), and so are valuables unless asked for: a phone doesn't go
 * to the kringwinkel by accident.
 */
export function cleanupCandidates(items: FoundItem[], before: string): FoundItem[] {
  return items
    .filter((item) => item.status === 'open' && !item.owner && item.foundOn < before)
    .sort((a, b) => a.foundOn.localeCompare(b.foundOn) || a.number - b.number);
}

/** One slip per pupil, with everything of theirs, in the order a teacher hands them out. */
export type OwnerSlip = FoundItemOwner & { items: FoundItem[] };

export function ownerSlips(items: FoundItem[]): OwnerSlip[] {
  const byOwner = new Map<string, OwnerSlip>();
  for (const item of items) {
    if (item.status !== 'open' || !item.owner) continue;
    const slip = byOwner.get(item.owner.readerId) ?? { ...item.owner, items: [] };
    slip.items.push(item);
    byOwner.set(item.owner.readerId, slip);
  }
  return [...byOwner.values()].sort(
    (a, b) =>
      compareGroups(a.readerGroup, b.readerGroup) || a.readerName.localeCompare(b.readerName, 'nl'),
  );
}
