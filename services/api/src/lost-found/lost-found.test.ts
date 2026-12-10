import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { accessFromGroups, type FoundItem } from '@klasbak/shared';
import { mockClient } from 'aws-sdk-client-mock';
import type { LambdaEvent } from 'hono/aws-lambda';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from './handler';
import {
  closeFoundItems,
  createFoundItem,
  deleteFoundItem,
  forgetOwner,
  getPublicLostFound,
  removeExpiredFoundItems,
  replacePhoto,
  setFoundItemStatus,
  updateFoundItem,
} from './service';

const ddb = mockClient(DynamoDBDocumentClient);
const s3 = mockClient(S3Client);
const actor = { userId: 'u1', access: accessFromGroups(['lostFound:manage']) };
const now = new Date('2026-12-05T09:00:00Z');
const details = { kind: 'Jas', foundOn: '2026-12-04', public: true };
const reader = { id: 'R1', firstName: 'Lotte', lastName: 'Peeters', group: '3B', active: true };

const item: FoundItem = {
  id: 'F1',
  number: 12,
  ...details,
  description: 'Groene regenjas',
  storedAt: 'Rek aan het onthaal',
  note: 'Naam in de kraag',
  status: 'open',
  createdAt: '2026-12-04T10:00:00Z',
  updatedAt: '2026-12-04T10:00:00Z',
  version: 2,
};

// The smallest bytes that pass as a JPEG (its first three bytes), and something that doesn't.
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]).toString('base64');
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0]).toString('base64');

function stored(state: { item?: FoundItem; items?: FoundItem[]; modules?: object }) {
  ddb.on(GetCommand).callsFake(({ Key }: { Key: { pk: string; sk: string } }) => {
    if (Key.pk.startsWith('FOUND#')) return { Item: state.item };
    if (Key.pk.startsWith('READER#')) return { Item: reader };
    if (Key.sk === 'LIBRARY') return { Item: { modules: state.modules ?? { lostFound: true } } };
    if (Key.sk === 'LOSTFOUND') return { Item: { pickupInfo: 'Aan het onthaal' } };
    return {};
  });
  ddb.on(QueryCommand).resolves({ Items: state.items ?? [] });
}

const transactItems = (call = 0) =>
  ddb.commandCalls(TransactWriteCommand)[call]?.args[0].input.TransactItems ?? [];

beforeEach(() => {
  ddb.reset();
  s3.reset();
  ddb.on(TransactWriteCommand).resolves({});
  ddb.on(UpdateCommand).resolves({ Attributes: { value: 13 } });
  s3.on(PutObjectCommand).resolves({});
  s3.on(DeleteObjectCommand).resolves({});
  stored({});
});

describe('adding a found item', () => {
  it('numbers it, stores both photo sizes and writes the audit trail', async () => {
    const created = await createFoundItem(
      actor,
      { item: details, photo: { image: jpeg, small: jpeg } },
      now,
    );

    expect(created).toMatchObject({ number: 13, status: 'open', kind: 'Jas' });
    const keys = s3.commandCalls(PutObjectCommand).map((c) => c.args[0].input.Key);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toMatch(/^lost-found\/.+\.jpg$/);
    expect(keys[1]).toBe(keys[0]?.replace('.jpg', '.small.jpg'));
    expect(created.photoKey).toBe(keys[0]);
    const [put, audit] = transactItems();
    expect(put?.Put?.Item).toMatchObject({ gsi1pk: 'FOUNDITEMS', photoKey: keys[0] });
    expect(put?.Put?.ConditionExpression).toBe('attribute_not_exists(pk)');
    expect(audit?.Put?.Item?.action).toBe('foundItem.created');
  });

  it('refuses a photo that is not a JPEG, before storing anything', async () => {
    await expect(
      createFoundItem(actor, { item: details, photo: { image: png, small: jpeg } }, now),
    ).rejects.toMatchObject({ code: 'INVALID_IMAGE' });
    expect(s3.commandCalls(PutObjectCommand)).toHaveLength(0);
    expect(ddb.commandCalls(TransactWriteCommand)).toHaveLength(0);
  });

  it('keeps a snapshot of the owner when their name is on it', async () => {
    const created = await createFoundItem(actor, { item: { ...details, ownerId: 'R1' } }, now);
    expect(created.owner).toEqual({
      readerId: 'R1',
      readerName: 'Lotte Peeters',
      readerGroup: '3B',
    });
  });
});

describe('editing a found item', () => {
  it('clears a field left empty and records which fields changed', async () => {
    stored({ item });
    const updated = await updateFoundItem(actor, 'F1', { ...details, description: 'Jas' }, 2, now);

    expect(updated.storedAt).toBeUndefined();
    expect(updated.version).toBe(3);
    const [, audit] = transactItems();
    expect(audit?.Put?.Item?.changedFields).toEqual(['description', 'storedAt', 'note']);
  });

  it('reports a colleague who saved first', async () => {
    stored({ item });
    ddb.on(TransactWriteCommand).rejects(
      new TransactionCanceledException({
        message: 'cancelled',
        $metadata: {},
        CancellationReasons: [{ Code: 'ConditionalCheckFailed' }, { Code: 'None' }],
      }),
    );
    await expect(updateFoundItem(actor, 'F1', details, 2, now)).rejects.toMatchObject({
      code: 'VERSION_CONFLICT',
    });
  });

  it('replaces the photo and only then deletes the old files', async () => {
    stored({ item: { ...item, photoKey: 'lost-found/F1-old.jpg' } });
    const updated = await replacePhoto(actor, 'F1', { image: jpeg, small: jpeg }, now);

    expect(updated.photoKey).not.toBe('lost-found/F1-old.jpg');
    const deleted = s3.commandCalls(DeleteObjectCommand).map((c) => c.args[0].input.Key);
    expect(deleted.sort()).toEqual(['lost-found/F1-old.jpg', 'lost-found/F1-old.small.jpg']);
  });
});

describe('giving it back', () => {
  it('closes the item with the time, and is safe to repeat', async () => {
    stored({ item });
    const returned = await setFoundItemStatus(actor, 'F1', 'returned', now);

    expect(returned).toMatchObject({ status: 'returned', closedAt: now.toISOString() });
    const [update, audit] = transactItems();
    expect(update?.Update?.UpdateExpression).toContain('closedAt = :now');
    expect(audit?.Put?.Item?.action).toBe('foundItem.returned');

    stored({ item: returned });
    await setFoundItemStatus(actor, 'F1', 'returned', now);
    expect(ddb.commandCalls(TransactWriteCommand)).toHaveLength(1);
  });

  it('reopens an item closed by mistake', async () => {
    stored({ item: { ...item, status: 'donated', closedAt: '2026-12-01T10:00:00Z' } });
    const reopened = await setFoundItemStatus(actor, 'F1', 'open', now);
    expect(reopened.closedAt).toBeUndefined();
    expect(transactItems()[0]?.Update?.UpdateExpression).toContain('REMOVE closedAt');
  });

  it('cleans up only what is still open', async () => {
    let call = 0;
    ddb.on(GetCommand).callsFake(({ Key }: { Key: { pk: string } }) => {
      if (!Key.pk.startsWith('FOUND#')) return {};
      call++;
      return { Item: call === 1 || call === 2 ? item : { ...item, status: 'returned' } };
    });
    const result = await closeFoundItems(actor, ['F1', 'F2'], 'donated', now);
    expect(result).toEqual({ closed: 1 });
  });
});

describe('deleting', () => {
  it('removes an item added by mistake with its photo', async () => {
    stored({ item: { ...item, photoKey: 'lost-found/F1-a.jpg' } });
    await deleteFoundItem(actor, 'F1', now);
    expect(transactItems()[0]?.Delete?.Key).toEqual({ pk: 'FOUND#F1', sk: 'FOUND' });
    expect(s3.commandCalls(DeleteObjectCommand)).toHaveLength(2);
  });

  it('deletes closed items after a month and anything after a year, every night', async () => {
    const closedLongAgo = {
      ...item,
      id: 'A',
      status: 'returned' as const,
      closedAt: '2026-11-01T10:00:00Z',
    };
    const closedRecently = {
      ...item,
      id: 'B',
      status: 'returned' as const,
      closedAt: '2026-11-20T10:00:00Z',
    };
    const yearOld = { ...item, id: 'C', foundOn: '2025-11-30', createdAt: '2025-11-30T10:00:00Z' };
    stored({ items: [closedLongAgo, closedRecently, yearOld, item] });

    expect(await removeExpiredFoundItems(now)).toBe(2);
    const deleted = ddb
      .commandCalls(TransactWriteCommand)
      .map((c) => c.args[0].input.TransactItems?.[0]?.Delete?.Key?.pk);
    expect(deleted).toEqual(['FOUND#A', 'FOUND#C']);
  });

  it('takes an erased reader off the items they owned', async () => {
    const owner = { readerId: 'R1', readerName: 'Lotte Peeters' };
    stored({
      items: [
        { ...item, owner },
        { ...item, id: 'F2' },
      ],
    });
    await forgetOwner('R1');
    const updates = ddb.commandCalls(UpdateCommand).map((c) => c.args[0].input);
    expect(updates).toHaveLength(1);
    expect(updates[0]?.Key).toEqual({ pk: 'FOUND#F1', sk: 'FOUND' });
    expect(updates[0]?.UpdateExpression).toContain('REMOVE #owner');
  });
});

describe('the public page', () => {
  it('shows open items without valuables, owners or what is for staff only', async () => {
    const owner = { readerId: 'R1', readerName: 'Lotte Peeters' };
    stored({
      items: [
        item,
        { ...item, id: 'F2', public: false },
        { ...item, id: 'F3', owner },
        { ...item, id: 'F4', status: 'returned' },
      ],
    });
    const page = await getPublicLostFound();

    expect(page.pickupInfo).toBe('Aan het onthaal');
    expect(page.items.map((i) => i.id)).toEqual(['F1']);
    expect(page.items[0]).not.toHaveProperty('storedAt');
    expect(page.items[0]).not.toHaveProperty('note');
  });

  it('is not there while the module is off', async () => {
    stored({ modules: { lostFound: false } });
    await expect(getPublicLostFound()).rejects.toMatchObject({ code: 'MODULE_OFF' });
  });
});

describe('who may keep the lost and found', () => {
  const as = (role: string) => ({
    event: {
      requestContext: {
        requestId: 'r',
        authorizer: { jwt: { claims: { sub: 'u', username: 'u', 'cognito:groups': `[${role}]` } } },
      },
    } as unknown as LambdaEvent,
  });

  it('lets in who may look at it, and administrators', async () => {
    for (const role of ['lostFound:view', 'lostFound:manage', 'admin']) {
      const response = await app.request('/api/lost-found/items', {}, as(role));
      expect(response.status).toBe(200);
    }
  });

  it('keeps other staff out', async () => {
    for (const role of ['library:manage', 'equipment:manage', 'teacher', 'reader']) {
      const response = await app.request('/api/lost-found/items', {}, as(role));
      expect(response.status).toBe(403);
    }
  });

  it('opens the public page to anyone', async () => {
    const response = await app.request(
      '/api/lost-found/public',
      {},
      {
        event: { requestContext: { requestId: 'r' } } as unknown as LambdaEvent,
      },
    );
    expect(response.status).toBe(200);
  });
});
