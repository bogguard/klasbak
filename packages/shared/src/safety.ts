import { z } from 'zod';
import { text } from './catalog';
import { addDays } from './circulation';
import { schoolYearEnd } from './photos';

/*
 * Veiligheid en preventie (decision 046), starting with evacuation: what a school prepares, who is
 * at the assembly point, and what a drill taught. Teachers have no account: they check their class
 * on their own phone with the code on the printed class sheet, also without a connection.
 */

const IdSchema = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, 'Invalid id');
const GroupSchema = text(30);
/** A field left empty in a form is left out. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .normalize('NFC')
    .max(max)
    .transform((value) => value || undefined)
    .optional();

// ---------------------------------------------------------------- Preparation

/**
 * What a school should have in place. `article` is the article of the Belgian Codex over het
 * welzijn op het werk, book III, title 3 that requires it; without one it is good practice.
 * The texts are in the locales (`safety.preparation.<key>`).
 */
export const PREPARATION_ITEMS = [
  { key: 'plan', article: 'III.3-13' },
  { key: 'procedures', article: 'III.3-23' },
  { key: 'team', article: 'III.3-7' },
  { key: 'routes', article: 'III.3-11' },
  { key: 'doors', article: 'III.3-12' },
  { key: 'responders', article: 'III.3-21' },
  { key: 'informed', article: 'III.3-25' },
  { key: 'file', article: 'III.3-24' },
  { key: 'assembly' },
  { key: 'reserves' },
  { key: 'sheets' },
  { key: 'phones' },
  { key: 'assistance' },
  { key: 'visitors' },
  { key: 'shelter' },
] as const satisfies ReadonlyArray<{ key: string; article?: string }>;

export type PreparationKey = (typeof PREPARATION_ITEMS)[number]['key'];
const PREPARATION_KEYS = PREPARATION_ITEMS.map((item) => item.key);

/** Who does what in an evacuation; each role has a printed action card. */
export const SAFETY_ROLES = [
  'leader',
  'attendance',
  'sweepers',
  'fireTeam',
  'responders',
  'assistance',
  'phone',
] as const;
export type SafetyRole = (typeof SAFETY_ROLES)[number];

/** Classes not listed at any point go to the first one. */
export const AssemblyPointSchema = z
  .object({ name: text(60), groups: z.array(GroupSchema).max(200) })
  .strict();
export type AssemblyPoint = z.infer<typeof AssemblyPointSchema>;

export const SafetySetupInputSchema = z
  .object({
    /** The preparation items that are in place. */
    done: z.array(z.enum(PREPARATION_KEYS)).max(PREPARATION_KEYS.length),
    assemblyPoints: z.array(AssemblyPointSchema).max(10),
    /** Names, as the school writes them: "Els, reserve: Tom". */
    roles: z.partialRecord(z.enum(SAFETY_ROLES), text(200)),
  })
  .strict();
export type SafetySetupInput = z.infer<typeof SafetySetupInputSchema>;
export type SafetySetup = SafetySetupInput & { version: number };

export const UpdateSafetySetupRequestSchema = z
  .object({ setup: SafetySetupInputSchema, version: z.number().int().min(0) })
  .strict();

export const DEFAULT_SAFETY_SETUP: SafetySetup = {
  done: [],
  assemblyPoints: [],
  roles: {},
  version: 0,
};

export function assemblyPointOf(
  setup: Pick<SafetySetupInput, 'assemblyPoints'>,
  group: string,
): string | undefined {
  const own = setup.assemblyPoints.find((point) => point.groups.includes(group));
  return (own ?? setup.assemblyPoints[0])?.name;
}

// ---------------------------------------------------------------- Classes and their codes

export type SafetyPupil = { id: string; name: string };
/** A class with its pupils, to print the sheet or to enter what was called out. */
export type SafetyClass = { group: string; pupils: SafetyPupil[] };
export type SafetyClasses = {
  classes: SafetyClass[];
  /** Active pupils without a class: they are on no sheet, so nobody would miss them. */
  withoutClass: SafetyPupil[];
};

/** Good until the end of the school year: next year's classes get new sheets. */
export type ClassCode = { group: string; code: string; validUntil: string };
/** Sheets printed in the summer are for the coming school year. */
export function classCodeValidUntil(today: string): string {
  return schoolYearEnd(addDays(today, 62)); // From 1 July on, that is September or later.
}

export const RenewClassCodeRequestSchema = z.object({ group: GroupSchema }).strict();

// ---------------------------------------------------------------- An evacuation

export const EVACUATION_KINDS = ['drill', 'real'] as const;
export type EvacuationKind = (typeof EVACUATION_KINDS)[number];

/** How long ago the alarm may have gone off when someone gets to a screen to start. */
export const EVACUATION_START_MAX_MINUTES_AGO = 60;
/** A check this long before the alarm still counts (phones and people round off). */
export const CHECK_GRACE_SECONDS = 60;
/** A phone without a connection keeps trying to send a check this long. */
export const CHECK_MAX_AGE_SECONDS = 2 * 60 * 60;
/** The nightly job ends an evacuation that nobody ended. */
export const EVACUATION_FORGOTTEN_HOURS = 12;
/** Pupils' names (who was missing or absent) go after this; the numbers stay for the file. */
export const EVACUATION_KEEP_NAMES_DAYS = 30;

export const StartEvacuationRequestSchema = z
  .object({
    kind: z.enum(EVACUATION_KINDS),
    minutesAgo: z.number().int().min(0).max(EVACUATION_START_MAX_MINUTES_AGO),
  })
  .strict();
export type StartEvacuationRequest = z.infer<typeof StartEvacuationRequestSchema>;

/** Asked after every evacuation; the texts are in the locales. */
export const EVALUATION_QUESTIONS = [
  'alarm',
  'routes',
  'instructions',
  'assembly',
  'attendance',
  'assistance',
  'outside',
  'allClear',
] as const;
export type EvaluationQuestion = (typeof EVALUATION_QUESTIONS)[number];

export const EvacuationActionSchema = z
  .object({ text: text(300), owner: optionalText(60), done: z.boolean() })
  .strict();
export type EvacuationAction = z.infer<typeof EvacuationActionSchema>;

export const EvacuationEvaluationSchema = z
  .object({
    /** Whether the staff knew about the drill beforehand. */
    announced: z.boolean().optional(),
    answers: z.partialRecord(z.enum(EVALUATION_QUESTIONS), z.enum(['yes', 'no'])),
    /** Kept for the file, so the form asks to leave pupils' names out. */
    remarks: optionalText(2000),
    actions: z.array(EvacuationActionSchema).max(30),
  })
  .strict();
export type EvacuationEvaluation = z.infer<typeof EvacuationEvaluationSchema>;

export const SaveEvaluationRequestSchema = z
  .object({ evaluation: EvacuationEvaluationSchema, version: z.number().int().min(1) })
  .strict();

export type EvacuationGroup = { group: string; pupilCount: number; assemblyPoint?: string };

export type Evacuation = {
  id: string;
  kind: EvacuationKind;
  /** When the alarm went off. */
  startedAt: string;
  /** When everyone was out of the buildings, as the leader noted it. */
  clearedAt?: string;
  endedAt?: string;
  /** The classes as they were at the start: what "everyone" means for this evacuation. */
  groups: EvacuationGroup[];
  /** The totals, worked out when it ended. */
  result?: EvacuationResult;
  evaluation?: EvacuationEvaluation;
  namesRemovedAt?: string;
  version: number;
};

/**
 * What a class reported last. The counts stay when the names are removed (after a while, or
 * because a pupil was erased).
 */
export type ClassReport = {
  group: string;
  pupilCount: number;
  missing: SafetyPupil[];
  /** Not at school that day. */
  absent: SafetyPupil[];
  /** Were missing and turned up. */
  found: SafetyPupil[];
  missingCount: number;
  absentCount: number;
  foundCount: number;
  /** When the pupils were counted, also when the phone could only send it later. */
  checkedAt: string;
  firstCheckedAt: string;
  /** By the class itself, or entered by staff from a paper sheet or by word of mouth. */
  source: 'class' | 'desk';
  checkedBy?: string;
  note?: string;
  version: number;
};

const pupilIds = z.array(IdSchema).max(200);
const CheckSchema = z
  .object({
    missing: pupilIds,
    absent: pupilIds,
    checkedBy: optionalText(60),
    note: optionalText(200),
  })
  .strict();
const notBoth = (check: { missing: string[]; absent: string[] }) =>
  !check.missing.some((id) => check.absent.includes(id));
const NOT_BOTH = { message: 'A pupil is missing or absent, not both', path: ['absent'] };

export type ClassCheck = z.infer<typeof CheckSchema>;

/** Staff entering what a class reported on paper or by word of mouth. */
export const DeskReportRequestSchema = CheckSchema.extend({ group: GroupSchema })
  .strict()
  .refine(notBoth, NOT_BOTH);

export const PupilFoundRequestSchema = z.object({ group: GroupSchema, pupilId: IdSchema }).strict();

export type EvacuationDetail = {
  evacuation: Evacuation;
  reports: ClassReport[];
  /** The server's clock, so a screen with a wrong clock still shows the right time elapsed. */
  now: string;
};

// ---------------------------------------------------------------- The class's phone (no account)

const CodeSchema = z.string().max(40);
export const CheckCodeRequestSchema = z.object({ code: CodeSchema }).strict();

/**
 * The age, not the time: a phone's clock can be wrong, but it knows how long ago the class was
 * counted.
 */
export const ReportClassRequestSchema = CheckSchema.extend({
  code: CodeSchema,
  ageSeconds: z.number().int().min(0).max(CHECK_MAX_AGE_SECONDS),
})
  .strict()
  .refine(notBoth, NOT_BOTH);
export type ReportClassRequest = z.infer<typeof ReportClassRequestSchema>;

/** What the code on a sheet opens: the same names as on that sheet, nothing else. */
export type CheckClass = SafetyClass & { assemblyPoint?: string; validUntil: string };

export type CheckStatus = {
  now: string;
  /** Only while one is going on. */
  evacuation?: Pick<Evacuation, 'id' | 'kind' | 'startedAt'>;
  /** What is known about this class now, also when staff entered or changed it. */
  report?: {
    checkedAt: string;
    missing: string[];
    absent: string[];
    source: ClassReport['source'];
  };
};

// ---------------------------------------------------------------- Rules

/** Only a check made after the alarm says anything about this evacuation. */
export function isCheckInTime(checkedAt: Date, startedAt: string): boolean {
  return checkedAt.getTime() >= Date.parse(startedAt) - CHECK_GRACE_SECONDS * 1000;
}

/**
 * The next report of a class. Someone who was missing and is not any more was found; someone who
 * is missing again is not.
 */
export function nextClassReport(
  previous: ClassReport | undefined,
  check: Omit<
    ClassReport,
    'found' | 'missingCount' | 'absentCount' | 'foundCount' | 'firstCheckedAt' | 'version'
  >,
): ClassReport {
  const missingNow = new Set(check.missing.map((pupil) => pupil.id));
  const found = new Map<string, SafetyPupil>();
  for (const pupil of [...(previous?.found ?? []), ...(previous?.missing ?? [])]) {
    if (!missingNow.has(pupil.id)) found.set(pupil.id, pupil);
  }
  return {
    ...check,
    found: [...found.values()],
    missingCount: check.missing.length,
    absentCount: check.absent.length,
    foundCount: found.size,
    firstCheckedAt: previous?.firstCheckedAt ?? check.checkedAt,
    version: (previous?.version ?? 0) + 1,
  };
}

export type EvacuationResult = {
  classes: number;
  reported: number;
  pupils: number;
  missing: number;
  absent: number;
  found: number;
  /** When the last class reported for the first time; only when all of them did. */
  allReportedAt?: string;
};

export function evacuationResult(
  evacuation: Pick<Evacuation, 'groups'>,
  reports: ClassReport[],
): EvacuationResult {
  const sum = (count: (report: ClassReport) => number) =>
    reports.reduce((total, report) => total + count(report), 0);
  const reportedGroups = new Set(reports.map((report) => report.group));
  const complete =
    evacuation.groups.length > 0 &&
    evacuation.groups.every(({ group }) => reportedGroups.has(group));
  return {
    classes: evacuation.groups.length,
    reported: reports.length,
    pupils: evacuation.groups.reduce((total, { pupilCount }) => total + pupilCount, 0),
    missing: sum((r) => r.missingCount),
    absent: sum((r) => r.absentCount),
    found: sum((r) => r.foundCount),
    ...(complete
      ? { allReportedAt: reports.map((r) => r.firstCheckedAt).reduce((a, b) => (a > b ? a : b)) }
      : {}),
  };
}

export function isEvacuationForgotten(
  evacuation: Pick<Evacuation, 'startedAt' | 'endedAt'>,
  now: Date,
): boolean {
  const hours = (now.getTime() - Date.parse(evacuation.startedAt)) / 3_600_000;
  return !evacuation.endedAt && hours > EVACUATION_FORGOTTEN_HOURS;
}

export function shouldRemoveNames(
  evacuation: Pick<Evacuation, 'endedAt' | 'namesRemovedAt'>,
  now: Date,
): boolean {
  if (!evacuation.endedAt || evacuation.namesRemovedAt) return false;
  const days = (now.getTime() - Date.parse(evacuation.endedAt)) / 86_400_000;
  return days > EVACUATION_KEEP_NAMES_DAYS;
}
