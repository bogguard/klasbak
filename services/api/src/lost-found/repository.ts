import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { PutCommand, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { FoundItem, LostFoundSettings } from '@klasbak/shared';
import { db, env } from '../lib/aws';
import { failedConditionAt, getItem, queryAll, stripKeys, type Item } from '../lib/dynamo';
import { ConflictError, NotFoundError } from '../lib/errors';
import { FOUND_ITEMS_INDEX_PK, foundItemKey, GSI1, lostFoundSettingsKey } from '../lib/keys';

const itemRecord = (item: FoundItem) => ({
  ...foundItemKey(item.id),
  ...item,
  gsi1pk: FOUND_ITEMS_INDEX_PK,
  gsi1sk: item.id,
});

const auditPut = (audit: Item) => ({ Put: { TableName: env.tableName, Item: audit } });

export function getFoundItem(itemId: string): Promise<FoundItem | undefined> {
  return getItem<FoundItem>(foundItemKey(itemId));
}

/** Every item, newest first. A few hundred at most: closed items are deleted after a month. */
export async function listFoundItems(): Promise<FoundItem[]> {
  const items = await queryAll({
    IndexName: GSI1,
    KeyConditionExpression: 'gsi1pk = :pk',
    ExpressionAttributeValues: { ':pk': FOUND_ITEMS_INDEX_PK },
    ScanIndexForward: false,
  });
  return items.map((item) => stripKeys<FoundItem>(item));
}

export async function putNewFoundItem(item: FoundItem, audit: Item): Promise<void> {
  await db.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName: env.tableName,
            Item: itemRecord(item),
            ConditionExpression: 'attribute_not_exists(pk)',
          },
        },
        auditPut(audit),
      ],
    }),
  );
}

/** Saves the whole item, if nobody changed it since it was read. */
export async function saveFoundItem(
  item: FoundItem,
  expectedVersion: number,
  audit: Item,
): Promise<void> {
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: env.tableName,
              Item: itemRecord(item),
              ConditionExpression: '#version = :expected',
              ExpressionAttributeNames: { '#version': 'version' },
              ExpressionAttributeValues: { ':expected': expectedVersion },
            },
          },
          auditPut(audit),
        ],
      }),
    );
  } catch (error) {
    if (failedConditionAt(error, 0)) {
      throw new ConflictError('VERSION_CONFLICT', 'This item was changed by someone else');
    }
    throw error;
  }
}

/**
 * Changes only the status, whatever else was edited meanwhile: "returned" must work even while a
 * colleague fixes a typo in the description.
 */
export async function setFoundItemStatus(
  itemId: string,
  status: FoundItem['status'],
  now: string,
  audit: Item,
): Promise<void> {
  const closing = status !== 'open';
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: env.tableName,
              Key: foundItemKey(itemId),
              UpdateExpression: closing
                ? 'SET #status = :status, closedAt = :now, updatedAt = :now ADD #version :one'
                : 'SET #status = :status, updatedAt = :now ADD #version :one REMOVE closedAt',
              ConditionExpression: 'attribute_exists(pk)',
              ExpressionAttributeNames: { '#status': 'status', '#version': 'version' },
              ExpressionAttributeValues: { ':status': status, ':now': now, ':one': 1 },
            },
          },
          auditPut(audit),
        ],
      }),
    );
  } catch (error) {
    if (failedConditionAt(error, 0)) throw new NotFoundError('Found item');
    throw error;
  }
}

/** False when it was already gone (a double click, or the nightly clean-up). */
export async function deleteFoundItem(itemId: string, audit?: Item): Promise<boolean> {
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Delete: {
              TableName: env.tableName,
              Key: foundItemKey(itemId),
              ConditionExpression: 'attribute_exists(pk)',
            },
          },
          ...(audit ? [auditPut(audit)] : []),
        ],
      }),
    );
    return true;
  } catch (error) {
    if (failedConditionAt(error, 0)) return false;
    throw error;
  }
}

/** Takes a reader off an item they owned, when the reader is erased. */
export async function removeOwner(itemId: string, readerId: string): Promise<void> {
  try {
    await db.send(
      new UpdateCommand({
        TableName: env.tableName,
        Key: foundItemKey(itemId),
        UpdateExpression: 'REMOVE #owner ADD #version :one',
        ConditionExpression: '#owner.readerId = :readerId',
        ExpressionAttributeNames: { '#owner': 'owner', '#version': 'version' },
        ExpressionAttributeValues: { ':readerId': readerId, ':one': 1 },
      }),
    );
  } catch (error) {
    // Someone just changed the owner or deleted the item: the reader is off it either way.
    if (!(error instanceof ConditionalCheckFailedException)) throw error;
  }
}

export async function getLostFoundSettings(): Promise<LostFoundSettings> {
  return (await getItem<LostFoundSettings>(lostFoundSettingsKey)) ?? {};
}

export async function saveLostFoundSettings(settings: LostFoundSettings): Promise<void> {
  await db.send(
    new PutCommand({ TableName: env.tableName, Item: { ...lostFoundSettingsKey, ...settings } }),
  );
}
