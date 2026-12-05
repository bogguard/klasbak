import { describe, expect, it } from 'vitest';
import {
  FoundItemInputSchema,
  isFoundItemExpired,
  isPubliclyShown,
  smallPhotoKey,
} from './lostFound';

const now = new Date('2026-12-05T03:00:00Z');

describe('isFoundItemExpired', () => {
  const open = { foundOn: '2026-11-01', createdAt: '2026-11-01T10:00:00Z' };

  it('keeps closed items for a month, so a mistake can be undone', () => {
    expect(isFoundItemExpired({ ...open, closedAt: '2026-11-10T10:00:00Z' }, now)).toBe(false);
    expect(isFoundItemExpired({ ...open, closedAt: '2026-11-01T10:00:00Z' }, now)).toBe(true);
  });

  it('keeps nothing longer than a year, open or not', () => {
    expect(isFoundItemExpired(open, now)).toBe(false);
    expect(
      isFoundItemExpired({ foundOn: '2025-12-01', createdAt: '2025-12-01T10:00:00Z' }, now),
    ).toBe(true);
  });

  it('counts from the found date when it was typed long after', () => {
    expect(
      isFoundItemExpired({ foundOn: '2025-11-20', createdAt: '2026-01-10T10:00:00Z' }, now),
    ).toBe(true);
  });
});

describe('isPubliclyShown', () => {
  it('shows only open, public items without an owner', () => {
    expect(isPubliclyShown({ status: 'open', public: true })).toBe(true);
    expect(isPubliclyShown({ status: 'open', public: false })).toBe(false);
    expect(isPubliclyShown({ status: 'returned', public: true })).toBe(false);
    const owner = { readerId: 'R1', readerName: 'Lotte Peeters' };
    expect(isPubliclyShown({ status: 'open', public: true, owner })).toBe(false);
  });
});

describe('found items', () => {
  it('keep the small photo next to the large one', () => {
    expect(smallPhotoKey('lost-found/F1-abc.jpg')).toBe('lost-found/F1-abc.small.jpg');
  });

  it('normalise typed text', () => {
    const parsed = FoundItemInputSchema.parse({
      kind: '  Jas ',
      description: 'Café jas',
      foundOn: '2026-12-04',
      public: true,
    });
    expect(parsed.kind).toBe('Jas');
    expect(parsed.description).toBe('Café jas');
  });
});
