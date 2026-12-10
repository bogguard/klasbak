import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  PutCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  DEFAULT_SAFETY_SETUP,
  type ClassCode,
  type ClassReport,
  type Evacuation,
  type SafetySetup,
} from '@klasbak/shared';
import { db, env } from '../lib/aws';
import {
  failedConditionAt,
  getItem,
  isTransactionConflict,
  queryAll,
  stripKeys,
  type Item,
} from '../lib/dynamo';
import { ConflictError } from '../lib/errors';
import {
  activeEvacuationKey,
  checkCodeKey,
  CLASS_CODES_PK,
  classCodeKey,
  classReportKey,
  EVACUATIONS_INDEX_PK,
  evacuationKey,
  GSI1,
  safetySetupKey,
} from '../lib/keys';

const TableName = env.tableName;
const auditPut = (audit: Item) => ({ Put: { TableName, Item: audit } });

const evacuationRecord = (evacuation: Evacuation) => ({
  ...evacuationKey(evacuation.id),
  ...evacuation,
  gsi1pk: EVACUATIONS_INDEX_PK,
  gsi1sk: evacuation.id,
});

// ---------------------------------------------------------------- Preparation

export async function getSetup(): Promise<SafetySetup> {
  return { ...DEFAULT_SAFETY_SETUP, ...(await getItem<SafetySetup>(safetySetupKey)) };
}

export async function saveSetup(
  setup: SafetySetup,
  expectedVersion: number,
  audit: Item,
): Promise<void> {
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName,
              Item: { ...safetySetupKey, ...setup },
              ConditionExpression: expectedVersion
                ? '#version = :expected'
                : 'attribute_not_exists(pk)',
              ...(expectedVersion
                ? {
                    ExpressionAttributeNames: { '#version': 'version' },
                    ExpressionAttributeValues: { ':expected': expectedVersion },
                  }
                : {}),
            },
          },
          auditPut(audit),
        ],
      }),
    );
  } catch (error) {
    if (failedConditionAt(error, 0)) {
      throw new ConflictError('VERSION_CONFLICT', 'The preparation was changed by someone else');
    }
    throw error;
  }
}

// ---------------------------------------------------------------- Class codes

/** What the code on a sheet stands for; expired ones may linger until DynamoDB removes them. */
export function getCheckCode(
  code: string,
): Promise<{ group: string; validUntil: string } | undefined> {
  return getItem(checkCodeKey(code));
}

export function getClassCode(group: string): Promise<ClassCode | undefined> {
  return getItem<ClassCode>(classCodeKey(group));
}

export async function listClassCodes(): Promise<ClassCode[]> {
  const items = await queryAll({
    KeyConditionExpression: 'pk = :pk',
    ExpressionAttributeValues: { ':pk': CLASS_CODES_PK },
  });
  return items.map((item) => stripKeys<ClassCode>(item));
}

/** False when the code exists already or someone else gave this class one meanwhile. */
export async function putClassCode(
  { group, code, validUntil }: ClassCode,
  previous: string | undefined,
): Promise<boolean> {
  // A few days of margin: the date itself is checked when the code is used.
  const expiresAt = Math.floor(Date.parse(`${validUntil}T00:00:00Z`) / 1000) + 3 * 86_400;
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName,
              Item: { ...checkCodeKey(code), group, validUntil, expiresAt },
              ConditionExpression: 'attribute_not_exists(pk)',
            },
          },
          {
            Put: {
              TableName,
              Item: { ...classCodeKey(group), group, code, validUntil, expiresAt },
              ConditionExpression: previous ? 'code = :previous' : 'attribute_not_exists(pk)',
              ...(previous ? { ExpressionAttributeValues: { ':previous': previous } } : {}),
            },
          },
          ...(previous ? [{ Delete: { TableName, Key: checkCodeKey(previous) } }] : []),
        ],
      }),
    );
    return true;
  } catch (error) {
    if (failedConditionAt(error, 0) || failedConditionAt(error, 1)) return false;
    throw error;
  }
}

// ---------------------------------------------------------------- Evacuations

export function getEvacuation(evacuationId: string): Promise<Evacuation | undefined> {
  return getItem<Evacuation>(evacuationKey(evacuationId));
}

/** Newest first. A handful per school year. */
export async function listEvacuations(): Promise<Evacuation[]> {
  const items = await queryAll({
    IndexName: GSI1,
    KeyConditionExpression: 'gsi1pk = :pk',
    ExpressionAttributeValues: { ':pk': EVACUATIONS_INDEX_PK },
    ScanIndexForward: false,
  });
  return items.map((item) => stripKeys<Evacuation>(item));
}

export async function getActiveEvacuation(): Promise<Evacuation | undefined> {
  const active = await getItem<{ evacuationId: string }>(activeEvacuationKey);
  return active && getEvacuation(active.evacuationId);
}

/** False when one is already going on. */
export async function startEvacuation(evacuation: Evacuation, audit: Item): Promise<boolean> {
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName,
              Item: { ...activeEvacuationKey, evacuationId: evacuation.id },
              ConditionExpression: 'attribute_not_exists(pk)',
            },
          },
          { Put: { TableName, Item: evacuationRecord(evacuation) } },
          auditPut(audit),
        ],
      }),
    );
    return true;
  } catch (error) {
    if (failedConditionAt(error, 0)) return false;
    throw error;
  }
}

/** Sets one time on the evacuation, the first time only; false when it was set already. */
export async function setClearedAt(
  evacuationId: string,
  now: string,
  audit: Item,
): Promise<boolean> {
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName,
              Key: evacuationKey(evacuationId),
              UpdateExpression: 'SET clearedAt = :now ADD #version :one',
              ConditionExpression:
                'attribute_exists(pk) AND attribute_not_exists(clearedAt) AND attribute_not_exists(endedAt)',
              ExpressionAttributeNames: { '#version': 'version' },
              ExpressionAttributeValues: { ':now': now, ':one': 1 },
            },
          },
          auditPut(audit),
        ],
      }),
    );
    return true;
  } catch (error) {
    if (failedConditionAt(error, 0)) return false;
    throw error;
  }
}

/** From here on reports are refused. False when it had ended already. */
export async function endEvacuation(
  evacuationId: string,
  now: string,
  audit?: Item,
): Promise<boolean> {
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Delete: {
              TableName,
              Key: activeEvacuationKey,
              ConditionExpression: 'evacuationId = :id',
              ExpressionAttributeValues: { ':id': evacuationId },
            },
          },
          {
            Update: {
              TableName,
              Key: evacuationKey(evacuationId),
              UpdateExpression: 'SET endedAt = :now ADD #version :one',
              ConditionExpression: 'attribute_exists(pk)',
              ExpressionAttributeNames: { '#version': 'version' },
              ExpressionAttributeValues: { ':now': now, ':one': 1 },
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

export async function setResult(
  evacuationId: string,
  result: NonNullable<Evacuation['result']>,
): Promise<void> {
  await db.send(
    new UpdateCommand({
      TableName,
      Key: evacuationKey(evacuationId),
      UpdateExpression: 'SET #result = :result',
      ConditionExpression: 'attribute_exists(pk)',
      ExpressionAttributeNames: { '#result': 'result' },
      ExpressionAttributeValues: { ':result': result },
    }),
  );
}

export async function saveEvaluation(
  evacuationId: string,
  evaluation: NonNullable<Evacuation['evaluation']>,
  expectedVersion: number,
  audit: Item,
): Promise<void> {
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName,
              Key: evacuationKey(evacuationId),
              UpdateExpression: 'SET evaluation = :evaluation ADD #version :one',
              ConditionExpression: '#version = :expected',
              ExpressionAttributeNames: { '#version': 'version' },
              ExpressionAttributeValues: {
                ':evaluation': evaluation,
                ':one': 1,
                ':expected': expectedVersion,
              },
            },
          },
          auditPut(audit),
        ],
      }),
    );
  } catch (error) {
    if (failedConditionAt(error, 0)) {
      throw new ConflictError('VERSION_CONFLICT', 'This evacuation was changed by someone else');
    }
    throw error;
  }
}

/** The reports first: if this stops halfway, deleting again finishes it. */
export async function deleteEvacuation(evacuationId: string, audit: Item): Promise<void> {
  for (const report of await listReports(evacuationId)) {
    await db.send(
      new DeleteCommand({ TableName, Key: classReportKey(evacuationId, report.group) }),
    );
  }
  await db.send(
    new TransactWriteCommand({
      TransactItems: [{ Delete: { TableName, Key: evacuationKey(evacuationId) } }, auditPut(audit)],
    }),
  );
}

export async function setNamesRemoved(evacuationId: string, now: string): Promise<void> {
  await db.send(
    new UpdateCommand({
      TableName,
      Key: evacuationKey(evacuationId),
      UpdateExpression: 'SET namesRemovedAt = :now ADD #version :one',
      ConditionExpression: 'attribute_exists(pk)',
      ExpressionAttributeNames: { '#version': 'version' },
      ExpressionAttributeValues: { ':now': now, ':one': 1 },
    }),
  );
}

// ---------------------------------------------------------------- Class reports

export function getReport(evacuationId: string, group: string): Promise<ClassReport | undefined> {
  return getItem<ClassReport>(classReportKey(evacuationId, group));
}

export async function listReports(evacuationId: string): Promise<ClassReport[]> {
  const items = await queryAll({
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :class)',
    ExpressionAttributeValues: { ':pk': evacuationKey(evacuationId).pk, ':class': 'CLASS#' },
  });
  return items.map((item) => stripKeys<ClassReport>(item));
}

const reportPut = (evacuationId: string, report: ClassReport) => ({
  TableName,
  Item: { ...classReportKey(evacuationId, report.group), ...report },
  // The next version of what was read: two people reporting at once never lose each other's.
  ...(report.version > 1
    ? {
        ConditionExpression: '#version = :previous',
        ExpressionAttributeNames: { '#version': 'version' },
        ExpressionAttributeValues: { ':previous': report.version - 1 },
      }
    : { ConditionExpression: 'attribute_not_exists(pk)' }),
});

/** Only while the evacuation is going on, so a late phone never changes a finished one. */
export async function putReport(
  evacuationId: string,
  report: ClassReport,
  audit?: Item,
): Promise<'saved' | 'changed' | 'ended'> {
  try {
    await db.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            ConditionCheck: {
              TableName,
              Key: activeEvacuationKey,
              ConditionExpression: 'evacuationId = :id',
              ExpressionAttributeValues: { ':id': evacuationId },
            },
          },
          { Put: reportPut(evacuationId, report) },
          ...(audit ? [auditPut(audit)] : []),
        ],
      }),
    );
    return 'saved';
  } catch (error) {
    if (failedConditionAt(error, 0)) return 'ended';
    if (failedConditionAt(error, 1)) return 'changed';
    // Two reports at the same moment: DynamoDB refuses one, which then simply tries again.
    if (isTransactionConflict(error)) return 'changed';
    throw error;
  }
}

/** Takes names out of a report, whatever the state of the evacuation. False = changed meanwhile. */
export async function rewriteReport(evacuationId: string, report: ClassReport): Promise<boolean> {
  try {
    await db.send(new PutCommand(reportPut(evacuationId, report)));
    return true;
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) return false;
    throw error;
  }
}
