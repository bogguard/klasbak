import type { FoundItem } from '@klasbak/shared';
import { describe, expect, it } from 'vitest';
import {
  cleanupCandidates,
  daysWaiting,
  kindsByCount,
  matchesSearch,
  matchesView,
  ownerSlips,
} from './items';

const item = (overrides: Partial<FoundItem>): FoundItem => ({
  id: 'F1',
  number: 1,
  kind: 'Jas',
  foundOn: '2026-11-20',
  public: true,
  status: 'open',
  createdAt: '2026-11-20T10:00:00Z',
  updatedAt: '2026-11-20T10:00:00Z',
  version: 1,
  ...overrides,
});
const lotte = { readerId: 'R1', readerName: 'Lotte Peeters', readerGroup: '3B' };
const mohamed = { readerId: 'R2', readerName: 'Mohamed Amrani', readerGroup: '1A' };

describe('the staff list', () => {
  it('splits open items, items waiting for their owner and closed ones', () => {
    const open = item({});
    const owned = item({ owner: lotte });
    const returned = item({ status: 'returned' });
    expect([open, owned, returned].filter((i) => matchesView(i, 'open'))).toEqual([open, owned]);
    expect([open, owned, returned].filter((i) => matchesView(i, 'owner'))).toEqual([owned]);
    expect([open, owned, returned].filter((i) => matchesView(i, 'closed'))).toEqual([returned]);
  });
});

describe('matchesSearch', () => {
  const coat = item({ number: 42, description: 'Blauwe regenjas met kap', foundAt: 'Turnzaal' });

  it('finds every word anywhere, ignoring accents and case', () => {
    expect(matchesSearch(coat, 'blauwe jas')).toBe(true);
    expect(matchesSearch(coat, 'TURNZAAL')).toBe(true);
    expect(matchesSearch(item({ description: 'Café-thermos' }), 'cafe')).toBe(true);
    expect(matchesSearch(coat, 'rode jas')).toBe(false);
  });

  it('finds an item by its number, as asked at the desk', () => {
    expect(matchesSearch(coat, '42')).toBe(true);
    expect(matchesSearch(coat, '#42')).toBe(true);
  });

  it('finds the owner for staff', () => {
    expect(matchesSearch(item({ owner: lotte }), 'lotte')).toBe(true);
  });
});

describe('kindsByCount', () => {
  it('puts the most common kind first', () => {
    const kinds = kindsByCount([
      item({ kind: 'Muts' }),
      item({}),
      item({}),
      item({ kind: 'Bril' }),
    ]);
    expect(kinds).toEqual(['Jas', 'Bril', 'Muts']);
  });
});

describe('cleanupCandidates', () => {
  it('offers open items found before the date, oldest first, without known owners', () => {
    const old = item({ id: 'A', foundOn: '2026-10-01' });
    const older = item({ id: 'B', foundOn: '2026-09-15' });
    const recent = item({ id: 'C', foundOn: '2026-11-25' });
    const owned = item({ id: 'D', foundOn: '2026-09-01', owner: lotte });
    const returned = item({ id: 'E', foundOn: '2026-09-01', status: 'returned' });
    const result = cleanupCandidates([old, older, recent, owned, returned], '2026-11-01');
    expect(result.map((i) => i.id)).toEqual(['B', 'A']);
  });
});

describe('ownerSlips', () => {
  it('makes one slip per pupil, by class and name', () => {
    const slips = ownerSlips([
      item({ id: 'A', owner: lotte }),
      item({ id: 'B', owner: mohamed }),
      item({ id: 'C', owner: lotte, kind: 'Brooddoos' }),
      item({ id: 'D', owner: lotte, status: 'returned' }),
    ]);
    expect(slips.map((s) => [s.readerName, s.items.map((i) => i.id)])).toEqual([
      ['Mohamed Amrani', ['B']],
      ['Lotte Peeters', ['A', 'C']],
    ]);
  });
});

describe('daysWaiting', () => {
  it('counts whole days since it was found', () => {
    expect(daysWaiting(item({ foundOn: '2026-11-20' }), '2026-12-05')).toBe(15);
  });
});
