import { TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { accessFromGroups, ADMIN_ACCESS } from '@klasbak/shared';
import { mockClient } from 'aws-sdk-client-mock';
import { beforeEach, describe, expect, it } from 'vitest';
import { deactivateReaders, deleteReader, importReaders, viewReader } from './service';

const ddb = mockClient(DynamoDBDocumentClient);
const admin = { userId: 'a1', access: ADMIN_ACCESS };
const reader = {
  pk: 'READER#R1',
  sk: 'READER',
  id: 'R1',
  memberNumber: 'L000001',
  firstName: 'Lotte',
  lastName: 'Peeters',
  activeLoanCount: 0,
  version: 1,
};
const returnedLoan = {
  pk: 'READER#R1',
  sk: 'LOAN#L1',
  id: 'L1',
  returnedAt: '2026-10-01T10:00:00Z',
};

beforeEach(() => {
  ddb.reset();
  ddb.on(TransactWriteCommand).resolves({});
  ddb.on(BatchWriteCommand).resolves({});
});

/** The reader's partition; index queries (photo days, for their school photos) find nothing. */
function storedReader(items: object[]) {
  ddb.on(QueryCommand).callsFake((input: { IndexName?: string }) => ({
    Items: input.IndexName ? [] : items,
  }));
}

describe('a reader seen by who may only look', () => {
  it('leaves out the contact details and the reading history', async () => {
    const borrowed = { ...returnedLoan, sk: 'LOAN#L2', id: 'L2', returnedAt: undefined };
    storedReader([
      { ...reader, email: 'lotte@example.org', schoolNumber: '123' },
      returnedLoan,
      borrowed,
    ]);
    const viewer = { userId: 'v1', access: accessFromGroups(['library:view']) };

    const seen = await viewReader(viewer, 'R1');
    expect(seen.reader).toMatchObject({ firstName: 'Lotte' });
    expect(seen.reader).not.toHaveProperty('email');
    expect(seen.reader).not.toHaveProperty('schoolNumber');
    expect(seen.loans.map((loan) => loan.id)).toEqual(['L2']);

    const managed = await viewReader(admin, 'R1');
    expect(managed.reader).toMatchObject({ email: 'lotte@example.org', schoolNumber: '123' });
    expect(managed.loans).toHaveLength(2);
  });

  it('shows their equipment only to who has access to that module', async () => {
    const assignment = { pk: 'READER#R1', sk: 'ASSIGNMENT#S1', id: 'S1' };
    storedReader([{ ...reader, activeAssetCount: 1 }, assignment]);
    const library = { userId: 'l1', access: accessFromGroups(['library:manage']) };
    const both = {
      userId: 'b1',
      access: accessFromGroups(['library:manage', 'equipment:view']),
    };

    const hidden = await viewReader(library, 'R1');
    expect(hidden.assignments).toEqual([]);
    expect(hidden.reader).not.toHaveProperty('activeAssetCount');
    expect((await viewReader(both, 'R1')).assignments).toHaveLength(1);
  });
});

describe('deleting a reader', () => {
  it('removes the reader, the card number and the reading history', async () => {
    storedReader([reader, returnedLoan]);

    await deleteReader(admin, 'R1');

    const items = ddb.commandCalls(TransactWriteCommand)[0]?.args[0].input.TransactItems;
    expect(items?.map((i) => i.Delete?.Key ?? i.Put?.Item?.action)).toEqual([
      { pk: 'READER#R1', sk: 'READER' },
      { pk: 'CODE#L000001', sk: 'CODE' },
      'reader.deleted',
    ]);
    const deletes =
      ddb.commandCalls(BatchWriteCommand)[0]?.args[0].input.RequestItems?.['test-table'];
    expect(deletes).toEqual([{ DeleteRequest: { Key: { pk: 'READER#R1', sk: 'LOAN#L1' } } }]);
  });

  it('refuses while books are still on loan', async () => {
    storedReader([reader, { ...returnedLoan, returnedAt: undefined }]);
    await expect(deleteReader(admin, 'R1')).rejects.toMatchObject({ code: 'READER_HAS_LOANS' });
    expect(ddb.commandCalls(TransactWriteCommand)).toHaveLength(0);
  });

  it('refuses while they still have equipment, and erases who had what', async () => {
    const assignment = { pk: 'READER#R1', sk: 'ASSIGNMENT#S1', id: 'S1' };
    storedReader([reader, assignment]);
    await expect(deleteReader(admin, 'R1')).rejects.toMatchObject({
      code: 'READER_HAS_EQUIPMENT',
    });

    storedReader([reader, { ...assignment, returnedAt: '2026-10-01T10:00:00Z' }]);
    await deleteReader(admin, 'R1');
    const deletes =
      ddb.commandCalls(BatchWriteCommand)[0]?.args[0].input.RequestItems?.['test-table'];
    expect(deletes).toEqual([{ DeleteRequest: { Key: { pk: 'READER#R1', sk: 'ASSIGNMENT#S1' } } }]);
  });

  it('refuses when a book was lent at the very moment of deleting', async () => {
    storedReader([reader]);
    ddb.on(TransactWriteCommand).rejects(
      new TransactionCanceledException({
        message: 'cancelled',
        $metadata: {},
        CancellationReasons: [
          { Code: 'ConditionalCheckFailed' },
          { Code: 'None' },
          { Code: 'None' },
        ],
      }),
    );
    await expect(deleteReader(admin, 'R1')).rejects.toMatchObject({ code: 'READER_HAS_LOANS' });
  });
});

describe('importing a class list', () => {
  const teacher = {
    ...reader,
    pk: 'READER#R2',
    id: 'R2',
    memberNumber: 'L000002',
    firstName: 'An',
    lastName: 'Wouters',
    category: 'teacher',
    email: 'an@example.org',
    group: '3B',
    active: true,
  };

  beforeEach(() => {
    // listReaders (index query) and getReader inside updateReader.
    ddb.on(QueryCommand).resolves({ Items: [teacher] });
    ddb.on(GetCommand).resolves({ Item: teacher });
  });

  it('updates a reader entered by hand, recognised by name, and links the school number', async () => {
    const [result] = await importReaders(admin, [
      { firstName: 'an', lastName: 'Wouters', group: '4A', schoolNumber: '12345' },
    ]);

    expect(result).toMatchObject({ status: 'updated', memberNumber: 'L000002' });
    const update = ddb.commandCalls(TransactWriteCommand)[0]?.args[0].input.TransactItems?.[0];
    const values = update?.Update?.ExpressionAttributeValues;
    expect(values).toMatchObject({ ':group': '4A', ':schoolNumber': '12345' });
    // Not in the file, so kept: still a teacher, email untouched.
    expect(values).toMatchObject({ ':category': 'teacher', ':email': 'an@example.org' });
  });

  it('creates readers it does not know', async () => {
    ddb.on(UpdateCommand).resolves({ Attributes: { value: 7 } }); // next card number
    const [result] = await importReaders(admin, [
      { firstName: 'Noor', lastName: 'Claes', schoolNumber: '999' },
    ]);
    expect(result).toMatchObject({ status: 'created', memberNumber: 'L012345000007' });
  });

  it('sets pupils who left inactive, and skips readers already inactive', async () => {
    ddb
      .on(GetCommand)
      .resolvesOnce({ Item: teacher })
      .resolves({ Item: { ...teacher, active: false } });
    const result = await deactivateReaders(admin, ['R2']);
    expect(result).toEqual({ deactivated: 1 });
    const update = ddb.commandCalls(TransactWriteCommand)[0]?.args[0].input.TransactItems?.[0];
    expect(update?.Update?.ExpressionAttributeValues).toMatchObject({ ':active': false });
  });
});
