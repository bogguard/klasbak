import { describe, expect, it } from 'vitest';
import {
  assemblyPointOf,
  classCodeValidUntil,
  DeskReportRequestSchema,
  evacuationResult,
  isCheckInTime,
  isEvacuationForgotten,
  nextClassReport,
  shouldRemoveNames,
  type ClassReport,
} from './safety';

const emma = { id: '01JABCDEFGHJKMNPQRSTVWXYZ0', name: 'Emma Maes' };
const noah = { id: '01JABCDEFGHJKMNPQRSTVWXYZ1', name: 'Noah Claes' };

const check = (over: Partial<ClassReport> = {}) => ({
  group: '3A',
  pupilCount: 20,
  missing: [],
  absent: [],
  checkedAt: '2026-10-01T09:02:00.000Z',
  source: 'class' as const,
  ...over,
});

describe('nextClassReport', () => {
  it('moves a pupil who turned up from missing to found, and keeps the first time', () => {
    const first = nextClassReport(undefined, check({ missing: [emma] }));
    const second = nextClassReport(first, check({ checkedAt: '2026-10-01T09:05:00.000Z' }));
    expect(first).toMatchObject({ missingCount: 1, foundCount: 0, version: 1 });
    expect(second).toMatchObject({ missingCount: 0, found: [emma], foundCount: 1, version: 2 });
    expect(second.firstCheckedAt).toBe('2026-10-01T09:02:00.000Z');
  });

  it('does not call someone found who is missing again', () => {
    const first = nextClassReport(undefined, check({ missing: [emma] }));
    const second = nextClassReport(first, check({ missing: [noah] }));
    const third = nextClassReport(second, check({ missing: [emma] }));
    expect(second.found).toEqual([emma]);
    expect(third.found).toEqual([noah]);
  });
});

describe('evacuationResult', () => {
  const groups = [
    { group: '3A', pupilCount: 20 },
    { group: '3B', pupilCount: 18 },
  ];

  it('is complete only when every class reported, at the time the last one did', () => {
    const a = nextClassReport(undefined, check({ missing: [emma], absent: [noah] }));
    const b = nextClassReport(
      undefined,
      check({ group: '3B', checkedAt: '2026-10-01T09:04:00.000Z' }),
    );
    expect(evacuationResult({ groups }, [a]).allReportedAt).toBeUndefined();
    expect(evacuationResult({ groups }, [a, b])).toEqual({
      classes: 2,
      reported: 2,
      pupils: 38,
      missing: 1,
      absent: 1,
      found: 0,
      allReportedAt: '2026-10-01T09:04:00.000Z',
    });
  });

  it('is not complete without classes', () => {
    expect(evacuationResult({ groups: [] }, []).allReportedAt).toBeUndefined();
  });
});

describe('isCheckInTime', () => {
  const startedAt = '2026-10-01T09:00:00.000Z';
  it('refuses a check from before the alarm: someone trying out the page', () => {
    expect(isCheckInTime(new Date('2026-10-01T08:50:00Z'), startedAt)).toBe(false);
    expect(isCheckInTime(new Date('2026-10-01T08:59:30Z'), startedAt)).toBe(true);
    expect(isCheckInTime(new Date('2026-10-01T09:03:00Z'), startedAt)).toBe(true);
  });
});

it('sends a class without an assembly point of its own to the first one', () => {
  const setup = {
    assemblyPoints: [
      { name: 'Speelplaats', groups: [] },
      { name: 'Voetbalveld', groups: ['6A'] },
    ],
  };
  expect(assemblyPointOf(setup, '6A')).toBe('Voetbalveld');
  expect(assemblyPointOf(setup, '3B')).toBe('Speelplaats');
  expect(assemblyPointOf({ assemblyPoints: [] }, '3B')).toBeUndefined();
});

it('gives sheets printed in the summer a code for the coming school year', () => {
  expect(classCodeValidUntil('2026-09-15')).toBe('2027-08-31');
  expect(classCodeValidUntil('2027-06-30')).toBe('2027-08-31');
  expect(classCodeValidUntil('2027-07-01')).toBe('2028-08-31');
});

it('refuses a pupil who is both missing and absent', () => {
  const ids = { missing: [emma.id], absent: [emma.id] };
  expect(DeskReportRequestSchema.safeParse({ group: '3A', ...ids }).success).toBe(false);
});

it('removes names a month after the end, once, and never while it goes on', () => {
  const now = new Date('2026-11-15T03:00:00Z');
  expect(shouldRemoveNames({ endedAt: '2026-10-01T10:00:00Z' }, now)).toBe(true);
  expect(shouldRemoveNames({ endedAt: '2026-11-01T10:00:00Z' }, now)).toBe(false);
  expect(shouldRemoveNames({}, now)).toBe(false);
  expect(shouldRemoveNames({ endedAt: '2026-10-01T10:00:00Z', namesRemovedAt: 'x' }, now)).toBe(
    false,
  );
  expect(isEvacuationForgotten({ startedAt: '2026-11-14T10:00:00Z' }, now)).toBe(true);
  expect(isEvacuationForgotten({ startedAt: '2026-11-15T01:00:00Z' }, now)).toBe(false);
});
