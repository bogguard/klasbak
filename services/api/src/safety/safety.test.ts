import { TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { accessFromGroups, type ClassReport, type Evacuation } from '@klasbak/shared';
import { mockClient } from 'aws-sdk-client-mock';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  classStatus,
  cleanUpEvacuations,
  deleteEvacuation,
  endEvacuation,
  ensureClassCodes,
  forgetPupil,
  listClasses,
  openClass,
  pupilFound,
  reportClass,
  reportFromDesk,
  startEvacuation,
} from './service';

const ddb = mockClient(DynamoDBDocumentClient);
const actor = { userId: 'u1', access: accessFromGroups(['safety:manage']) };
const CODE = 'K7PM3QXD9TWA';
const alarm = '2026-10-01T09:00:00.000Z';
const now = new Date('2026-10-01T09:03:00.000Z');

const reader = (id: string, firstName: string, group?: string, over = {}) => ({
  id,
  firstName,
  lastName: 'Maes',
  group,
  category: 'pupil',
  active: true,
  ...over,
});
const readers = [
  reader('EMMA', 'Emma', '3A'),
  reader('NOAH', 'Noah', '3A'),
  reader('LIAM', 'Liam', '10B'),
  reader('GONE', 'Weg', '3A', { active: false }),
  reader('JUF', 'An', '3A', { category: 'teacher' }),
  reader('NOCLASS', 'Zoë'),
];
const emma = { id: 'EMMA', name: 'Emma Maes' };

const evacuation: Evacuation = {
  id: 'E1',
  kind: 'drill',
  startedAt: alarm,
  groups: [
    { group: '3A', pupilCount: 2 },
    { group: '10B', pupilCount: 1 },
  ],
  version: 1,
};

const report: ClassReport = {
  group: '3A',
  pupilCount: 2,
  missing: [emma],
  absent: [],
  found: [],
  missingCount: 1,
  absentCount: 0,
  foundCount: 0,
  checkedAt: '2026-10-01T09:02:00.000Z',
  firstCheckedAt: '2026-10-01T09:02:00.000Z',
  source: 'class',
  checkedBy: 'Juf An',
  note: 'Emma was naar het toilet',
  version: 1,
};

type State = {
  on?: boolean;
  active?: boolean;
  evacuation?: Evacuation;
  report?: ClassReport;
  validUntil?: string;
  codes?: object[];
};

function stored(state: State) {
  ddb.on(GetCommand).callsFake(({ Key }: { Key: { pk: string; sk: string } }) => {
    const { pk, sk } = Key;
    if (sk === 'LIBRARY') return { Item: { modules: { safety: state.on ?? true } } };
    if (sk === 'SAFETY')
      return { Item: { assemblyPoints: [{ name: 'Speelplaats', groups: [] }], version: 1 } };
    if (pk === `CHECKCODE#${CODE}`)
      return { Item: { group: '3A', validUntil: state.validUntil ?? '2027-08-31' } };
    if (pk === 'EVACUATION') return state.active ? { Item: { evacuationId: 'E1' } } : {};
    if (sk === 'EVACUATION') return { Item: state.evacuation ?? evacuation };
    if (sk === 'CLASS#3A') return { Item: state.report };
    if (pk.startsWith('READER#')) return { Item: readers.find((r) => pk.endsWith(`#${r.id}`)) };
    return {};
  });
  ddb.on(QueryCommand).callsFake((input: { ExpressionAttributeValues: Record<string, string> }) => {
    const pk = input.ExpressionAttributeValues[':pk'];
    if (pk === 'READERS') return { Items: readers };
    if (pk === 'CHECKCODES') return { Items: state.codes ?? [] };
    if (pk === 'EVACUATIONS') return { Items: [state.evacuation ?? evacuation] };
    if (pk === 'EVACUATION#E1') return { Items: state.report ? [state.report] : [] };
    return { Items: [] };
  });
}

const transactItems = (call = 0) =>
  ddb.commandCalls(TransactWriteCommand)[call]?.args[0].input.TransactItems ?? [];

const cancelled = (...codes: string[]) =>
  new TransactionCanceledException({
    message: 'cancelled',
    $metadata: {},
    CancellationReasons: codes.map((Code) => ({ Code })),
  });

const send = (over = {}) =>
  reportClass(
    {
      code: 'k7pm-3qxd-9twa',
      ageSeconds: 30,
      missing: [],
      absent: [],
      ...over,
    },
    now,
  );

beforeEach(() => {
  ddb.reset();
  ddb.on(TransactWriteCommand).resolves({});
  ddb.on(UpdateCommand).resolves({});
  ddb.on(PutCommand).resolves({});
  stored({});
});

describe('the classes', () => {
  it('lists active pupils per class, and says who is on no list at all', async () => {
    const { classes, withoutClass } = await listClasses();
    expect(classes.map((c) => [c.group, c.pupils.length])).toEqual([
      ['3A', 2],
      ['10B', 1],
    ]);
    expect(withoutClass).toEqual([{ id: 'NOCLASS', name: 'Zoë Maes' }]);
  });

  it('keeps the code of a class for the school year and renews last year’s', async () => {
    stored({
      codes: [
        { group: '3A', code: CODE, validUntil: '2027-08-31' },
        { group: '10B', code: 'OLD', validUntil: '2026-08-31' },
      ],
    });
    const codes = await ensureClassCodes(actor, now);
    expect(codes[0]).toEqual({ group: '3A', code: CODE, validUntil: '2027-08-31' });
    expect(codes[1]?.code).toHaveLength(12);
    const [, , removed] = transactItems();
    expect(removed?.Delete?.Key?.pk).toBe('CHECKCODE#OLD');
  });
});

describe('the code on a class sheet', () => {
  it('opens that class only, with what is on the sheet', async () => {
    expect(await openClass(CODE, now)).toEqual({
      group: '3A',
      pupils: [emma, { id: 'NOAH', name: 'Noah Maes' }],
      assemblyPoint: 'Speelplaats',
      validUntil: '2027-08-31',
    });
  });

  it('stops after the school year, and when the module is off', async () => {
    stored({ validUntil: '2026-08-31' });
    await expect(openClass(CODE, now)).rejects.toMatchObject({ code: 'CLASS_CODE_UNKNOWN' });
    stored({ on: false });
    await expect(openClass(CODE, now)).rejects.toMatchObject({ code: 'MODULE_OFF' });
  });
});

describe('a class reporting', () => {
  it('counts from when the pupils were counted, not from when the phone got through', async () => {
    stored({ active: true });
    const status = await send({ missing: ['EMMA'], ageSeconds: 60 });

    const [active, put] = transactItems();
    expect(active?.ConditionCheck?.Key).toEqual({ pk: 'EVACUATION', sk: 'ACTIVE' });
    expect(put?.Put?.Item).toMatchObject({
      sk: 'CLASS#3A',
      missing: [emma],
      checkedAt: '2026-10-01T09:02:00.000Z',
      pupilCount: 2,
      source: 'class',
    });
    expect(status.report?.missing).toEqual(['EMMA']);
  });

  it('refuses a check from before the alarm, so a try-out never says everyone is safe', async () => {
    stored({ active: true });
    await expect(send({ ageSeconds: 600 })).rejects.toMatchObject({ code: 'CHECK_TOO_OLD' });
    expect(ddb.commandCalls(TransactWriteCommand)).toHaveLength(0);
  });

  it('is refused while no evacuation is going on, and when it just ended', async () => {
    await expect(send()).rejects.toMatchObject({ code: 'NO_EVACUATION' });
    stored({ active: true });
    ddb.on(TransactWriteCommand).rejects(cancelled('ConditionalCheckFailed', 'None'));
    await expect(send()).rejects.toMatchObject({ code: 'NO_EVACUATION' });
  });

  it('never replaces a newer report with one that was sent late', async () => {
    stored({ active: true, report: { ...report, checkedAt: '2026-10-01T09:02:50.000Z' } });
    const status = await send({ ageSeconds: 60 });
    expect(status.report?.missing).toEqual(['EMMA']);
    expect(ddb.commandCalls(TransactWriteCommand)).toHaveLength(0);
  });

  it('tries again when a colleague reported at the same moment', async () => {
    stored({ active: true });
    ddb
      .on(TransactWriteCommand)
      .rejectsOnce(cancelled('None', 'ConditionalCheckFailed'))
      .rejectsOnce(cancelled('None', 'TransactionConflict'))
      .resolves({});
    await send();
    expect(ddb.commandCalls(TransactWriteCommand)).toHaveLength(3);
  });

  it('keeps someone missing who is not on the class list any more', async () => {
    stored({ active: true });
    await send({ missing: ['LIAM'] });
    expect(transactItems()[1]?.Put?.Item?.missing).toEqual([{ id: 'LIAM', name: 'Liam Maes' }]);
  });

  it('shows the phone what staff changed', async () => {
    stored({ active: true, report: { ...report, missing: [], source: 'desk' } });
    expect((await classStatus(CODE, now)).report).toEqual({
      checkedAt: report.checkedAt,
      missing: [],
      absent: [],
      source: 'desk',
    });
  });
});

describe('staff', () => {
  it('get the evacuation that is already going on instead of a second one', async () => {
    stored({ active: true });
    ddb.on(TransactWriteCommand).rejects(cancelled('ConditionalCheckFailed', 'None', 'None'));
    expect((await startEvacuation(actor, { kind: 'real', minutesAgo: 0 }, now)).id).toBe('E1');
  });

  it('start from the moment of the alarm, with every class as it is now', async () => {
    const started = await startEvacuation(actor, { kind: 'drill', minutesAgo: 5 }, now);
    expect(started.startedAt).toBe('2026-10-01T08:58:00.000Z');
    expect(started.groups).toEqual([
      { group: '3A', pupilCount: 2, assemblyPoint: 'Speelplaats' },
      { group: '10B', pupilCount: 1, assemblyPoint: 'Speelplaats' },
    ]);
  });

  it('enter a paper report, with an audit entry', async () => {
    stored({ active: true });
    const entered = await reportFromDesk(actor, 'E1', '3A', { missing: [], absent: ['NOAH'] }, now);
    expect(entered).toMatchObject({ source: 'desk', absentCount: 1 });
    expect(transactItems()[2]?.Put?.Item?.action).toBe('evacuation.reported');
  });

  it('mark a missing pupil as found, once', async () => {
    stored({ active: true, report });
    const changed = await pupilFound(actor, 'E1', '3A', 'EMMA', now);
    expect(changed).toMatchObject({ missing: [], missingCount: 0, found: [emma], version: 2 });

    ddb.resetHistory();
    stored({ active: true, report: changed });
    await pupilFound(actor, 'E1', '3A', 'EMMA', now);
    expect(ddb.commandCalls(TransactWriteCommand)).toHaveLength(0);
  });

  it('end an evacuation: no more reports, and the totals are kept', async () => {
    stored({ active: true, report });
    await endEvacuation(actor, 'E1', now);
    const [pointer, ended] = transactItems();
    expect(pointer?.Delete?.Key).toEqual({ pk: 'EVACUATION', sk: 'ACTIVE' });
    expect(ended?.Update?.UpdateExpression).toContain('endedAt');
    const result = ddb.commandCalls(UpdateCommand)[0]?.args[0].input.ExpressionAttributeValues;
    expect(result?.[':result']).toMatchObject({ classes: 2, reported: 1, missing: 1 });
  });

  it('can only delete one that has ended', async () => {
    await expect(deleteEvacuation(actor, 'E1', now)).rejects.toMatchObject({
      code: 'EVACUATION_ACTIVE',
    });
  });
});

describe('privacy', () => {
  const ended = { ...evacuation, endedAt: '2026-10-01T09:20:00.000Z' };

  it('removes names, who checked and notes a month later, and keeps the numbers', async () => {
    stored({ evacuation: ended, report });
    expect(await cleanUpEvacuations(new Date('2026-10-20T03:00:00Z'))).toBe(0);
    expect(await cleanUpEvacuations(new Date('2026-11-05T03:00:00Z'))).toBe(1);

    const item = ddb.commandCalls(PutCommand)[0]?.args[0].input.Item;
    expect(item).toMatchObject({ missing: [], absent: [], found: [], missingCount: 1 });
    expect(JSON.stringify(item)).not.toMatch(/Emma|Juf/);
    expect(ddb.commandCalls(UpdateCommand).at(-1)?.args[0].input.UpdateExpression).toContain(
      'namesRemovedAt',
    );
  });

  it('ends an evacuation that nobody ended', async () => {
    expect(await cleanUpEvacuations(new Date('2026-10-02T03:00:00Z'))).toBe(1);
    expect(transactItems()[0]?.Delete?.Key?.sk).toBe('ACTIVE');
  });

  it('takes an erased reader out of the reports, but not out of the numbers', async () => {
    stored({ evacuation: ended, report });
    await forgetPupil('EMMA');
    expect(ddb.commandCalls(PutCommand)[0]?.args[0].input.Item).toMatchObject({
      missing: [],
      missingCount: 1,
      version: 2,
    });
  });
});
