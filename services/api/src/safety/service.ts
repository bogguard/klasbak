import { MetricUnit } from '@aws-lambda-powertools/metrics';
import {
  assemblyPointOf,
  classCodeValidUntil,
  evacuationResult,
  isAccessCode,
  isCheckInTime,
  isEvacuationForgotten,
  localDate,
  nextClassReport,
  normalizeAccessCode,
  readerName,
  shouldRemoveNames,
  type CheckClass,
  type CheckStatus,
  type ClassCheck,
  type ClassCode,
  type ClassReport,
  type Evacuation,
  type EvacuationDetail,
  type EvacuationEvaluation,
  type Reader,
  type ReportClassRequest,
  type SafetyClass,
  type SafetyClasses,
  type SafetyPupil,
  type SafetySetup,
  type SafetySetupInput,
  type StartEvacuationRequest,
} from '@klasbak/shared';
import { ulid } from 'ulid';
import { getSettings } from '../circulation/repository';
import { newAccessCode } from '../lib/access-code';
import { auditItem, writeAudit } from '../lib/audit';
import type { Actor } from '../lib/auth';
import type { Item } from '../lib/dynamo';
import { AppError, ConflictError, NotFoundError } from '../lib/errors';
import { metrics } from '../lib/observability';
import { getReader, listReaders } from '../readers/repository';
import * as repository from './repository';

/** A module that is off refuses requests, whoever asks (decision 036). */
export async function assertSafetyEnabled(): Promise<void> {
  const { modules } = await getSettings();
  if (!modules.safety) throw new AppError(403, 'MODULE_OFF', 'This module is switched off');
}

// ---------------------------------------------------------------- Preparation

export function getSetup(): Promise<SafetySetup> {
  return repository.getSetup();
}

export async function updateSetup(
  actor: Actor,
  input: SafetySetupInput,
  expectedVersion: number,
  now = new Date(),
): Promise<SafetySetup> {
  const setup = { ...input, version: expectedVersion + 1 };
  await repository.saveSetup(
    setup,
    expectedVersion,
    auditItem({ entity: 'SETTINGS#SAFETY', action: 'safety.setupChanged', actor }, now),
  );
  return setup;
}

const toPupil = (reader: Reader): SafetyPupil => ({ id: reader.id, name: readerName(reader) });

/**
 * Active pupils per class, classes and names in order (the reader index sorts by class and
 * name). Teachers aren't on these lists: many only work part of the week, so the school keeps
 * its own list of staff and visitors (it is on the preparation list).
 */
export async function listClasses(): Promise<SafetyClasses> {
  const classes = new Map<string, SafetyPupil[]>();
  const withoutClass: SafetyPupil[] = [];
  for (const reader of await listReaders()) {
    if (!reader.active || reader.category !== 'pupil') continue;
    if (!reader.group) {
      withoutClass.push(toPupil(reader));
      continue;
    }
    const pupils = classes.get(reader.group) ?? [];
    pupils.push(toPupil(reader));
    classes.set(reader.group, pupils);
  }
  return {
    classes: [...classes]
      .map(([group, pupils]) => ({ group, pupils }))
      .sort((a, b) => a.group.localeCompare(b.group, 'nl', { numeric: true })),
    withoutClass,
  };
}

async function getClass(group: string): Promise<SafetyClass> {
  const { classes } = await listClasses();
  const found = classes.find((candidate) => candidate.group === group);
  if (!found) throw new NotFoundError('Class');
  return found;
}

/**
 * The codes for the class sheets. A class keeps its code for the whole school year, so printing
 * again doesn't make the sheets that are already in the classrooms useless.
 */
export async function ensureClassCodes(actor: Actor, now = new Date()): Promise<ClassCode[]> {
  const validUntil = classCodeValidUntil(localDate(now));
  const [{ classes }, existing] = await Promise.all([listClasses(), repository.listClassCodes()]);
  const byGroup = new Map(existing.map((code) => [code.group, code]));
  const codes: ClassCode[] = [];
  let created = 0;
  for (const { group } of classes) {
    const current = byGroup.get(group);
    if (current?.validUntil === validUntil) {
      codes.push(current);
      continue;
    }
    codes.push(await giveCode(group, validUntil, current?.code));
    created++;
  }
  if (created > 0) {
    await writeAudit({ entity: 'SETTINGS#SAFETY', action: 'classCodes.created', actor }, now);
  }
  return codes.map(({ group, code, validUntil: until }) => ({ group, code, validUntil: until }));
}

/** A sheet got lost or a photo of it went round: the old code stops working at once. */
export async function renewClassCode(
  actor: Actor,
  group: string,
  now = new Date(),
): Promise<ClassCode> {
  await getClass(group);
  const current = await repository.getClassCode(group);
  const renewed = await giveCode(group, classCodeValidUntil(localDate(now)), current?.code);
  await writeAudit({ entity: 'SETTINGS#SAFETY', action: 'classCode.renewed', actor }, now);
  return renewed;
}

async function giveCode(group: string, validUntil: string, previous?: string): Promise<ClassCode> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const classCode = { group, code: newAccessCode(), validUntil };
    if (await repository.putClassCode(classCode, previous)) return classCode;
    // Given by someone else meanwhile (a double click): use theirs.
    const current = await repository.getClassCode(group);
    if (current && current.code !== previous) return current;
  }
  throw new Error('Could not make a unique code');
}

// ---------------------------------------------------------------- A class's phone (no sign-in)

/** One answer for wrong, replaced and expired codes, so nothing can be learned from it. */
const unknownCode = () => new AppError(404, 'CLASS_CODE_UNKNOWN', 'Unknown code');

async function resolveCode(
  rawCode: string,
  now: Date,
): Promise<{ group: string; validUntil: string }> {
  await assertSafetyEnabled();
  const code = normalizeAccessCode(rawCode);
  if (!isAccessCode(code)) throw unknownCode();
  const pointer = await repository.getCheckCode(code);
  if (!pointer || pointer.validUntil < localDate(now)) throw unknownCode();
  return pointer;
}

export async function openClass(rawCode: string, now = new Date()): Promise<CheckClass> {
  const { group, validUntil } = await resolveCode(rawCode, now);
  const [{ pupils }, setup] = await Promise.all([getClass(group), repository.getSetup()]);
  return { group, pupils, validUntil, assemblyPoint: assemblyPointOf(setup, group) };
}

export async function classStatus(rawCode: string, now = new Date()): Promise<CheckStatus> {
  const { group } = await resolveCode(rawCode, now);
  const evacuation = await repository.getActiveEvacuation();
  if (!evacuation) return { now: now.toISOString() };
  return toStatus(evacuation, await repository.getReport(evacuation.id, group), now);
}

function toStatus(
  { id, kind, startedAt }: Evacuation,
  report: ClassReport | undefined,
  now: Date,
): CheckStatus {
  return {
    now: now.toISOString(),
    evacuation: { id, kind, startedAt },
    ...(report
      ? {
          report: {
            checkedAt: report.checkedAt,
            missing: report.missing.map((pupil) => pupil.id),
            absent: report.absent.map((pupil) => pupil.id),
            source: report.source,
          },
        }
      : {}),
  };
}

export async function reportClass(
  { code, ageSeconds, ...check }: ReportClassRequest,
  now = new Date(),
): Promise<CheckStatus> {
  const { group } = await resolveCode(code, now);
  const evacuation = await repository.getActiveEvacuation();
  if (!evacuation) throw noEvacuation();
  const checkedAt = new Date(now.getTime() - ageSeconds * 1000);
  if (!isCheckInTime(checkedAt, evacuation.startedAt)) {
    throw new ConflictError('CHECK_TOO_OLD', 'This check was made before the alarm');
  }
  const report = await saveReport(evacuation, group, check, { checkedAt, source: 'class' });
  return toStatus(evacuation, report, now);
}

const noEvacuation = () => new ConflictError('NO_EVACUATION', 'No evacuation is going on');

// ---------------------------------------------------------------- Reports

/**
 * The names behind the ids. A pupil who isn't in the class (moved since the phone loaded its
 * list) is looked up: someone reported missing is never left out.
 */
async function toPupils(ids: string[], pupils: SafetyPupil[]): Promise<SafetyPupil[]> {
  const byId = new Map(pupils.map((pupil) => [pupil.id, pupil]));
  const found = await Promise.all(
    [...new Set(ids)].map(async (id) => {
      const known = byId.get(id);
      if (known) return known;
      const reader = await getReader(id);
      return reader && toPupil(reader);
    }),
  );
  return found.filter((pupil) => pupil !== undefined);
}

/**
 * The latest check counts, by when the pupils were counted: one that a phone could only send
 * later never replaces a newer one. Safe to repeat.
 */
async function saveReport(
  evacuation: Evacuation,
  group: string,
  check: ClassCheck,
  { checkedAt, source, actor }: { checkedAt: Date; source: ClassReport['source']; actor?: Actor },
): Promise<ClassReport> {
  const { pupils } = await getClass(group);
  const [missing, absent] = await Promise.all([
    toPupils(check.missing, pupils),
    toPupils(check.absent, pupils),
  ]);
  return changeReport(evacuation.id, group, (previous) =>
    previous && previous.checkedAt >= checkedAt.toISOString()
      ? undefined
      : {
          report: nextClassReport(previous, {
            group,
            pupilCount: pupils.length,
            missing,
            absent,
            checkedAt: checkedAt.toISOString(),
            source,
            checkedBy: check.checkedBy,
            note: check.note,
          }),
          audit:
            actor &&
            auditItem(
              { entity: `EVACUATION#${evacuation.id}`, action: 'evacuation.reported', actor },
              checkedAt,
            ),
        },
  );
}

/** Reads, changes and writes one class's report; tries again when someone else was first. */
async function changeReport(
  evacuationId: string,
  group: string,
  change: (previous: ClassReport | undefined) => { report: ClassReport; audit?: Item } | undefined,
): Promise<ClassReport> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const previous = await repository.getReport(evacuationId, group);
    const next = change(previous);
    if (!next) {
      if (previous) return previous;
      throw new NotFoundError('Report');
    }
    const outcome = await repository.putReport(evacuationId, next.report, next.audit);
    if (outcome === 'ended') throw noEvacuation();
    if (outcome === 'saved') {
      if (!previous) metrics.addMetric('ClassReported', MetricUnit.Count, 1);
      return next.report;
    }
  }
  throw new ConflictError('VERSION_CONFLICT', 'This class was changed by someone else');
}

export async function reportFromDesk(
  actor: Actor,
  evacuationId: string,
  group: string,
  check: ClassCheck,
  now = new Date(),
): Promise<ClassReport> {
  const evacuation = await existingEvacuation(evacuationId);
  return saveReport(evacuation, group, check, { checkedAt: now, source: 'desk', actor });
}

/** Someone who was missing turned up. Safe to repeat. */
export async function pupilFound(
  actor: Actor,
  evacuationId: string,
  group: string,
  pupilId: string,
  now = new Date(),
): Promise<ClassReport> {
  await existingEvacuation(evacuationId);
  return changeReport(evacuationId, group, (previous) =>
    previous?.missing.some((pupil) => pupil.id === pupilId)
      ? {
          report: nextClassReport(previous, {
            ...previous,
            missing: previous.missing.filter((pupil) => pupil.id !== pupilId),
            checkedAt: now.toISOString(),
          }),
          audit: auditItem(
            { entity: `EVACUATION#${evacuationId}`, action: 'evacuation.pupilFound', actor },
            now,
          ),
        }
      : undefined,
  );
}

// ---------------------------------------------------------------- Evacuations

async function existingEvacuation(evacuationId: string): Promise<Evacuation> {
  const evacuation = await repository.getEvacuation(evacuationId);
  if (!evacuation) throw new NotFoundError('Evacuation');
  return evacuation;
}

export function listEvacuations(): Promise<Evacuation[]> {
  return repository.listEvacuations();
}

export async function getEvacuationDetail(
  evacuationId: string,
  now = new Date(),
): Promise<EvacuationDetail> {
  const [evacuation, reports] = await Promise.all([
    existingEvacuation(evacuationId),
    repository.listReports(evacuationId),
  ]);
  return { evacuation, reports, now: now.toISOString() };
}

/**
 * One at a time. When one is going on already (two people pressed start), the second gets that
 * one: in an evacuation an error message helps nobody.
 */
export async function startEvacuation(
  actor: Actor,
  { kind, minutesAgo }: StartEvacuationRequest,
  now = new Date(),
): Promise<Evacuation> {
  const [{ classes }, setup] = await Promise.all([listClasses(), repository.getSetup()]);
  const evacuation: Evacuation = {
    id: ulid(now.getTime()),
    kind,
    startedAt: new Date(now.getTime() - minutesAgo * 60_000).toISOString(),
    groups: classes.map(({ group, pupils }) => ({
      group,
      pupilCount: pupils.length,
      assemblyPoint: assemblyPointOf(setup, group),
    })),
    version: 1,
  };
  const started = await repository.startEvacuation(
    evacuation,
    auditItem(
      { entity: `EVACUATION#${evacuation.id}`, action: `evacuation.started.${kind}`, actor },
      now,
    ),
  );
  if (!started) {
    const active = await repository.getActiveEvacuation();
    if (!active) throw new ConflictError('VERSION_CONFLICT', 'Try again');
    return active;
  }
  metrics.addMetric('EvacuationStarted', MetricUnit.Count, 1);
  return evacuation;
}

/** The leader notes that everyone is out. The first time counts. */
export async function buildingsCleared(
  actor: Actor,
  evacuationId: string,
  now = new Date(),
): Promise<Evacuation> {
  await existingEvacuation(evacuationId);
  await repository.setClearedAt(
    evacuationId,
    now.toISOString(),
    auditItem({ entity: `EVACUATION#${evacuationId}`, action: 'evacuation.cleared', actor }, now),
  );
  return existingEvacuation(evacuationId);
}

/** Safe to repeat. */
export async function endEvacuation(
  actor: Actor,
  evacuationId: string,
  now = new Date(),
): Promise<Evacuation> {
  const evacuation = await existingEvacuation(evacuationId);
  if (!evacuation.endedAt) {
    await repository.endEvacuation(
      evacuationId,
      now.toISOString(),
      auditItem({ entity: `EVACUATION#${evacuationId}`, action: 'evacuation.ended', actor }, now),
    );
  }
  if (!evacuation.result) await storeResult(evacuation);
  return existingEvacuation(evacuationId);
}

/** After ending, so no report can still come in. */
async function storeResult(evacuation: Evacuation): Promise<void> {
  const reports = await repository.listReports(evacuation.id);
  await repository.setResult(evacuation.id, evacuationResult(evacuation, reports));
}

export async function saveEvaluation(
  actor: Actor,
  evacuationId: string,
  evaluation: EvacuationEvaluation,
  expectedVersion: number,
  now = new Date(),
): Promise<Evacuation> {
  await existingEvacuation(evacuationId);
  await repository.saveEvaluation(
    evacuationId,
    evaluation,
    expectedVersion,
    auditItem({ entity: `EVACUATION#${evacuationId}`, action: 'evacuation.evaluated', actor }, now),
  );
  return existingEvacuation(evacuationId);
}

/** For one started by mistake. Not while it is going on: classes are still reporting. */
export async function deleteEvacuation(
  actor: Actor,
  evacuationId: string,
  now = new Date(),
): Promise<void> {
  const evacuation = await repository.getEvacuation(evacuationId);
  if (!evacuation) return;
  if (!evacuation.endedAt) {
    throw new ConflictError('EVACUATION_ACTIVE', 'End the evacuation first');
  }
  await repository.deleteEvacuation(
    evacuationId,
    auditItem({ entity: `EVACUATION#${evacuationId}`, action: 'evacuation.deleted', actor }, now),
  );
}

// ---------------------------------------------------------------- Privacy

/** Changes every report of an evacuation that `change` wants to change; safe to repeat. */
async function rewriteReports(
  evacuationId: string,
  change: (report: ClassReport) => ClassReport | undefined,
): Promise<void> {
  for (const { group } of await repository.listReports(evacuationId)) {
    for (let attempt = 0; ; attempt++) {
      const report = await repository.getReport(evacuationId, group);
      const next = report && change(report);
      if (!next) break;
      if (await repository.rewriteReport(evacuationId, { ...next, version: report.version + 1 }))
        break;
      if (attempt === 4) throw new Error('Could not remove names from a class report');
    }
  }
}

/** Erasing a reader takes their name out of every report; the numbers stay. */
export async function forgetPupil(readerId: string): Promise<void> {
  const without = (pupils: SafetyPupil[]) => pupils.filter((pupil) => pupil.id !== readerId);
  for (const evacuation of await repository.listEvacuations()) {
    if (evacuation.namesRemovedAt) continue;
    await rewriteReports(evacuation.id, (report) =>
      [...report.missing, ...report.absent, ...report.found].some((pupil) => pupil.id === readerId)
        ? {
            ...report,
            missing: without(report.missing),
            absent: without(report.absent),
            found: without(report.found),
          }
        : undefined,
    );
  }
}

/**
 * Nightly (retention job): ends what nobody ended, and a month later takes out the pupils'
 * names, who checked, and the notes. The numbers and the evaluation stay: the school must keep
 * the findings of its drills. Runs whether the module is on or not.
 */
export async function cleanUpEvacuations(now = new Date()): Promise<number> {
  let cleaned = 0;
  for (const evacuation of await repository.listEvacuations()) {
    if (isEvacuationForgotten(evacuation, now)) {
      await repository.endEvacuation(evacuation.id, now.toISOString());
      await storeResult(evacuation);
      cleaned++;
    } else if (shouldRemoveNames(evacuation, now)) {
      await rewriteReports(evacuation.id, ({ checkedBy: _checkedBy, note: _note, ...report }) => ({
        ...report,
        missing: [],
        absent: [],
        found: [],
      }));
      await repository.setNamesRemoved(evacuation.id, now.toISOString());
      cleaned++;
    }
  }
  return cleaned;
}
