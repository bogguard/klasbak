import { describe, expect, it } from 'vitest';
import {
  canStore,
  checkAge,
  checkView,
  isWaiting,
  readClasses,
  withClass,
  writeClasses,
  type CheckStorage,
  type DeviceCheck,
} from './deviceChecks';

function memory(): CheckStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const classList = { group: '3A', pupils: [{ id: 'E', name: 'Emma' }], validUntil: '2027-08-31' };
const opened = new Date('2026-10-01T08:00:00Z');
const at = opened.getTime();
const check: DeviceCheck = { missing: ['E'], absent: [], checkedAt: at };
const evacuation = { id: 'E1', kind: 'drill' as const, startedAt: '2026-10-01T08:00:00Z' };

describe('the class lists on a phone', () => {
  it('are kept for a month and then really removed', () => {
    const storage = memory();
    writeClasses(storage, withClass([], 'CODE', classList, opened));
    expect(readClasses(storage, new Date('2026-10-30T08:00:00Z'))).toHaveLength(1);
    expect(readClasses(storage, new Date('2026-11-01T08:00:00Z'))).toHaveLength(0);
    expect(storage.data.size).toBe(0);
  });

  it('go at the end of the school year', () => {
    const storage = memory();
    const late = new Date('2027-08-25T08:00:00Z');
    writeClasses(storage, withClass([], 'CODE', classList, late));
    expect(readClasses(storage, new Date('2027-09-01T08:00:00Z'))).toHaveLength(0);
  });

  it('keep an unsent check when the list is fetched again, and drop a replaced sheet', () => {
    const first = withClass([], 'CODE', classList, opened).map((c) => ({ ...c, check }));
    const again = withClass(first, 'CODE', classList, opened);
    expect(again[0]?.check).toEqual(check);
    const replaced = withClass(again, 'NEW', classList, opened);
    expect(replaced.map((c) => c.code)).toEqual(['NEW']);
  });

  it('survive a phone that keeps nothing', () => {
    const broken: CheckStorage = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => undefined,
    };
    expect(readClasses(broken)).toEqual([]);
    expect(canStore(broken)).toBe(false);
    expect(() => writeClasses(broken, withClass([], 'CODE', classList))).not.toThrow();
  });
});

describe('a check on the way', () => {
  it('waits until it was sent, refused, or hours old', () => {
    expect(isWaiting(check, at + 60_000)).toBe(true);
    expect(isWaiting({ ...check, sentTo: 'E1' }, at)).toBe(false);
    expect(isWaiting({ ...check, tooOld: true }, at)).toBe(false);
    expect(isWaiting(check, at + 3 * 3_600_000)).toBe(false);
    expect(checkAge(check, at + 90_400)).toBe(90);
  });
});

describe('what the page shows', () => {
  const status = { now: '', evacuation };

  it('says a check is waiting whatever the server knows: it may be older', () => {
    const report = { checkedAt: '', missing: [], absent: [], source: 'class' as const };
    expect(checkView(check, { ...status, report }, at).state).toBe('waiting');
  });

  it('shows what staff changed after the class reported', () => {
    const report = { checkedAt: '', missing: [], absent: [], source: 'desk' as const };
    expect(checkView({ ...check, sentTo: 'E1' }, { ...status, report }, at)).toEqual({
      state: 'reported',
      check: { missing: [], absent: [] },
      byDesk: true,
    });
  });

  it('asks to check again when the check was from before the alarm', () => {
    expect(checkView({ ...check, tooOld: true }, status, at)).toMatchObject({
      state: 'list',
      tooOld: true,
    });
  });

  it('is over only when the server says so, not when the connection drops', () => {
    const sent = { ...check, sentTo: 'E1' };
    expect(checkView(sent, undefined, at).state).toBe('reported');
    expect(checkView(sent, { now: '' }, at).state).toBe('over');
  });
});
