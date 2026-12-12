import {
  CHECK_MAX_AGE_SECONDS,
  localDate,
  type CheckClass,
  type CheckStatus,
} from '@klasbak/shared';

/*
 * What a teacher's phone keeps for an evacuation, so the check also works without a connection:
 * the class list from the sheet, and the last check until it was sent. The names are on paper in
 * the classroom too, but a phone is personal: they go after a month without opening the page
 * online, at the end of the school year, or when the teacher removes them.
 */

const STORAGE_KEY = 'evacuation-classes';
const NAME_KEY = 'evacuation-checked-by';
export const DEVICE_KEEP_DAYS = 30;

export type Check = { missing: string[]; absent: string[]; note?: string };

export type DeviceCheck = Check & {
  /** Milliseconds on this phone's clock: only used to tell how long ago it was. */
  checkedAt: number;
  /** The evacuation it was sent to; missing while it waits. */
  sentTo?: string;
  /** Refused because it was made before the alarm: the class must be checked again. */
  tooOld?: boolean;
};

export type DeviceClass = {
  code: string;
  classList: CheckClass;
  /** When the list was last fetched. */
  fetchedAt: string;
  check?: DeviceCheck;
};

export type CheckStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function readClasses(storage: CheckStorage, now = new Date()): DeviceClass[] {
  try {
    const stored = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]') as DeviceClass[];
    const kept = stored.filter(
      ({ classList, fetchedAt }) =>
        classList.validUntil >= localDate(now) &&
        now.getTime() - Date.parse(fetchedAt) < DEVICE_KEEP_DAYS * 86_400_000,
    );
    // Removed for good, not only hidden.
    if (kept.length < stored.length) writeClasses(storage, kept);
    return kept;
  } catch {
    // Private mode, or something unreadable: the page then needs a connection.
    return [];
  }
}

/** False when this phone keeps nothing (private mode): the page says so. */
export function canStore(storage: CheckStorage): boolean {
  try {
    storage.setItem(`${STORAGE_KEY}-test`, '1');
    storage.removeItem(`${STORAGE_KEY}-test`);
    return true;
  } catch {
    return false;
  }
}

export function writeClasses(storage: CheckStorage, classes: DeviceClass[]): void {
  try {
    if (classes.length === 0) storage.removeItem(STORAGE_KEY);
    else storage.setItem(STORAGE_KEY, JSON.stringify(classes));
  } catch {
    // Private mode: the list lasts as long as the page is open.
  }
}

/** A class list fetched again keeps the check that wasn't sent yet. */
export function withClass(
  classes: DeviceClass[],
  code: string,
  classList: CheckClass,
  now = new Date(),
): DeviceClass[] {
  const check = classes.find((c) => c.code === code)?.check;
  const updated: DeviceClass = { code, classList, fetchedAt: now.toISOString(), check };
  // The same class with another code: the sheet was replaced, so the old code stopped working.
  const others = classes.filter((c) => c.code !== code && c.classList.group !== classList.group);
  return [...others, updated].sort((a, b) =>
    a.classList.group.localeCompare(b.classList.group, 'nl', { numeric: true }),
  );
}

export function readCheckedBy(storage: CheckStorage): string {
  try {
    return storage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function writeCheckedBy(storage: CheckStorage, name: string): void {
  try {
    storage.setItem(NAME_KEY, name);
  } catch {
    // Not remembered, then.
  }
}

/** How long ago the pupils were counted, which is what the server asks. */
export function checkAge(check: Pick<DeviceCheck, 'checkedAt'>, now: number): number {
  return Math.max(0, Math.round((now - check.checkedAt) / 1000));
}

/** Still to be sent: not sent yet, not refused, and not from hours ago. */
export function isWaiting(check: DeviceCheck, now: number): boolean {
  return !check.sentTo && !check.tooOld && checkAge(check, now) <= CHECK_MAX_AGE_SECONDS;
}

/**
 * What the page shows:
 *  - `list`     the class list, to check;
 *  - `waiting`  checked, but not at the school's coordinator yet;
 *  - `reported` the coordinator has it;
 *  - `over`     reported, and the evacuation has ended.
 */
export type CheckView =
  | { state: 'list'; initial: Check; tooOld: boolean }
  | { state: 'waiting'; check: DeviceCheck }
  | { state: 'reported'; check: Check; byDesk: boolean }
  | { state: 'over' };

export function checkView(
  check: DeviceCheck | undefined,
  status: CheckStatus | undefined,
  now: number,
): CheckView {
  if (check && isWaiting(check, now)) return { state: 'waiting', check };
  const evacuation = status?.evacuation;
  if (evacuation) {
    // What the server knows wins: staff may have found someone meanwhile.
    if (status.report) {
      const { missing, absent, source } = status.report;
      return { state: 'reported', check: { missing, absent }, byDesk: source === 'desk' };
    }
    return { state: 'list', initial: { missing: [], absent: [] }, tooOld: Boolean(check?.tooOld) };
  }
  if (check?.sentTo) {
    // No status = no connection: what was sent is still the truth. With one, it has ended.
    return status ? { state: 'over' } : { state: 'reported', check, byDesk: false };
  }
  return { state: 'list', initial: { missing: [], absent: [] }, tooOld: false };
}
