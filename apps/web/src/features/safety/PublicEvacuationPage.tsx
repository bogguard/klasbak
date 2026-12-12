import { formatAccessCode, normalizeAccessCode } from '@klasbak/shared';
import { useQueryClient } from '@tanstack/react-query';
import {
  CircleCheck,
  Clock,
  CloudOff,
  ListChecks,
  MapPin,
  School,
  Siren,
  TriangleAlert,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, useErrorMessage } from '../../components/ui/Feedback';
import { Alert, Field, inputHeight } from '../../components/ui/Form';
import { ApiError } from '../../lib/api';
import { useConfig } from '../../lib/config';
import { formatDate, formatTime } from '../../lib/format';
import { useNow } from '../../lib/useNow';
import { checkStatusKey, useCheckStatus, useOpenClass, useReportClass } from './api';
import { CheckList } from './CheckList';
import {
  canStore,
  checkAge,
  checkView,
  isWaiting,
  readCheckedBy,
  readClasses,
  withClass,
  writeCheckedBy,
  writeClasses,
  type Check,
  type DeviceCheck,
  type DeviceClass,
} from './deviceChecks';
import { forgetOffline, keepForOffline } from './offline';

/** The code from the sheet's QR, taken out of the address bar so it isn't shared with a link. */
function takeCodeFromAddress(): string {
  const code = normalizeAccessCode(decodeURIComponent(window.location.hash.slice(1)));
  if (code) window.history.replaceState(null, '', window.location.pathname);
  return code;
}

/**
 * Where the QR code on a class's evacuation sheet leads (decision 046): the class list, to check
 * at the assembly point. No sign-in and no menus; everything works without a connection once the
 * class was opened on this phone.
 */
export function PublicEvacuationPage() {
  const { t } = useTranslation();
  const { logoKey, loaded } = useConfig();
  const errorMessage = useErrorMessage();
  const open = useOpenClass();
  const { mutateAsync } = open;
  const [classes, setClasses] = useState(() => readClasses(localStorage));
  const [current, setCurrent] = useState<string | undefined>(() =>
    classes.length === 1 ? classes[0]?.code : undefined,
  );
  const [offline, setOffline] = useState(false);
  const [stored] = useState(() => canStore(localStorage));
  const [failed, setFailed] = useState<{ message: string } | 'offline'>();

  useEffect(() => {
    writeClasses(localStorage, classes);
  }, [classes]);

  const remove = useCallback((code: string) => {
    setClasses((all) => all.filter((c) => c.code !== code));
    setCurrent(undefined);
  }, []);

  /** From the server when possible, so a new pupil is on the list; else what the phone has. */
  const fetchClass = useCallback(
    async (code: string, known: boolean) => {
      try {
        const classList = await mutateAsync(code);
        setClasses((all) => withClass(all, code, classList));
        setCurrent(code);
      } catch (error) {
        const unknown = error instanceof ApiError && error.code === 'CLASS_CODE_UNKNOWN';
        if (unknown) remove(code);
        if (known && !unknown) return;
        setFailed(error instanceof ApiError ? { message: errorMessage(error) } : 'offline');
      }
    },
    [errorMessage, mutateAsync, remove],
  );

  const openCode = useCallback(
    (code: string) => {
      const known = classes.some((c) => c.code === code);
      setFailed(undefined);
      if (known) setCurrent(code);
      void fetchClass(code, known);
    },
    [classes, fetchClass],
  );

  const started = useRef(false);
  useEffect(() => {
    const fromAddress = () => {
      const code = takeCodeFromAddress();
      if (code) openCode(code);
      return code;
    };
    if (!started.current) {
      started.current = true;
      // Opened without scanning (a bookmark): refresh the only class on this phone. Without a
      // connection the phone's own list stays; a code that stopped working shows in its status.
      if (!fromAddress() && current) {
        mutateAsync(current).then(
          (classList) => setClasses((all) => withClass(all, current, classList)),
          () => undefined,
        );
      }
    }
    window.addEventListener('hashchange', fromAddress);
    return () => window.removeEventListener('hashchange', fromAddress);
  }, [current, mutateAsync, openCode]);

  const hasClasses = classes.length > 0;
  useEffect(() => {
    if (hasClasses && loaded) void keepForOffline(logoKey).then(setOffline);
  }, [hasClasses, loaded, logoKey]);

  const deviceClass = classes.find((c) => c.code === current);

  if (deviceClass) {
    return (
      <Shell>
        <ClassPanel
          key={deviceClass.code}
          deviceClass={deviceClass}
          worksOffline={offline && stored}
          onCheck={(change) =>
            setClasses((all) =>
              all.map((c) => (c.code === deviceClass.code ? { ...c, check: change(c.check) } : c)),
            )
          }
          onOther={() => setCurrent(undefined)}
          onRemove={() => {
            if (classes.length === 1) void forgetOffline();
            remove(deviceClass.code);
          }}
          onUnknown={(message) => {
            remove(deviceClass.code);
            setFailed({ message });
          }}
        />
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">{t('safety.check.heading')}</h1>
          <p className="text-muted">{t('safety.check.intro')}</p>
        </div>
        {failed && (
          <Alert tone="danger">
            {failed === 'offline' ? t('safety.check.offlineUnknown') : failed.message}
          </Alert>
        )}
        {hasClasses && (
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">{t('safety.check.onThisPhone')}</h2>
            <ul className="grid grid-cols-2 gap-2">
              {classes.map(({ code, classList }) => (
                <li key={code}>
                  <Button
                    variant="secondary"
                    className="min-h-14 w-full text-lg"
                    onClick={() => openCode(code)}
                  >
                    {classList.group}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <CodeForm busy={open.isPending} onSubmit={openCode} />
      </div>
    </Shell>
  );
}

/** Only the school's name: at the assembly point nobody needs the rest of the site. */
function Shell({ children }: { children: ReactNode }) {
  const { libraryName, logoKey } = useConfig();
  const { t } = useTranslation();
  useEffect(() => {
    document.title = `${t('safety.check.heading')} – ${libraryName}`;
  }, [libraryName, t]);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-2 px-4">
          {logoKey ? (
            <img src={`/${logoKey}`} alt="" className="h-8 w-auto max-w-24 object-contain" />
          ) : (
            <School className="size-5 shrink-0 text-accent" aria-hidden="true" />
          )}
          <span className="truncate font-display text-lg font-semibold">{libraryName}</span>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 py-5">{children}</main>
    </div>
  );
}

function CodeForm({ busy, onSubmit }: { busy: boolean; onSubmit: (code: string) => void }) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  function submit(event: FormEvent) {
    event.preventDefault();
    const normalized = normalizeAccessCode(code);
    if (normalized) onSubmit(normalized);
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label={t('safety.check.code')} hint={t('safety.check.codeHint')}>
        {(props) => (
          <input
            {...props}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="XXXX-XXXX-XXXX"
            className={`${props.className} ${inputHeight} font-mono text-lg tracking-wider uppercase`}
          />
        )}
      </Field>
      <Button type="submit" disabled={busy || !code.trim()} className="w-full">
        <ListChecks className="size-4" aria-hidden="true" />
        {busy ? t('safety.check.opening') : t('safety.check.open')}
      </Button>
    </form>
  );
}

function ClassPanel({
  deviceClass,
  worksOffline,
  onCheck,
  onOther,
  onRemove,
  onUnknown,
}: {
  deviceClass: DeviceClass;
  worksOffline: boolean;
  onCheck: (change: (check: DeviceCheck | undefined) => DeviceCheck | undefined) => void;
  onOther: () => void;
  onRemove: () => void;
  onUnknown: (message: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const { code, classList, check } = deviceClass;
  const now = useNow();
  const queryClient = useQueryClient();
  const errorMessage = useErrorMessage();
  const waiting = check !== undefined && isWaiting(check, now);
  const status = useCheckStatus(code, waiting);
  const report = useReportClass(code);
  const [editing, setEditing] = useState<Check>();
  const evacuation = status.data?.evacuation;
  const view = checkView(check, status.data, now);

  // The sheet was replaced, or the school year is over: this list is no longer ours to keep.
  const unknown = status.error instanceof ApiError && status.error.code === 'CLASS_CODE_UNKNOWN';
  useEffect(() => {
    if (unknown) onUnknown(errorMessage(status.error));
  }, [errorMessage, onUnknown, status.error, unknown]);

  // Sends what waits each time the server was reached: after a check, and on every later try.
  const { mutate, isPending } = report;
  const evacuationId = evacuation?.id;
  useEffect(() => {
    if (!evacuationId || !check || isPending || !isWaiting(check, Date.now())) return;
    const { missing, absent, note, checkedAt } = check;
    /** Only if the class wasn't checked again while this was on its way. */
    const mark = (result: Partial<DeviceCheck>) =>
      onCheck((latest) => (latest?.checkedAt === checkedAt ? { ...latest, ...result } : latest));
    mutate(
      {
        code,
        ageSeconds: checkAge(check, Date.now()),
        missing,
        absent,
        note,
        checkedBy: readCheckedBy(localStorage) || undefined,
      },
      {
        onSuccess: () => mark({ sentTo: evacuationId }),
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'CHECK_TOO_OLD') mark({ tooOld: true });
        },
      },
    );
    // dataUpdatedAt: every answer from the server is a moment to try again.
  }, [check, code, evacuationId, isPending, mutate, onCheck, status.dataUpdatedAt]);

  function submit(next: Check) {
    setEditing(undefined);
    onCheck(() => ({ ...next, checkedAt: Date.now() }));
    void queryClient.invalidateQueries({ queryKey: checkStatusKey(code) });
    window.scrollTo({ top: 0 });
  }

  /** Everyone, also a pupil who joined after this phone loaded the list: never one too few. */
  const names = (ids: string[]) =>
    ids.map(
      (id) =>
        classList.pupils.find((pupil) => pupil.id === id)?.name ?? t('safety.check.notOnList'),
    );
  // Also when the server answers with an error: for the teacher it comes to the same thing.
  const noConnection = status.isError && !unknown;
  // "Not started yet" only when the server said so.
  const waitingFor = noConnection ? 'offline' : evacuation || !status.data ? 'sending' : 'noStart';

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {t('safety.check.class', { group: classList.group })}
          </h1>
          {classList.assemblyPoint && (
            <p className="mt-1 flex items-center gap-1.5 text-muted">
              <MapPin className="size-4 shrink-0" aria-hidden="true" />
              {classList.assemblyPoint}
            </p>
          )}
        </div>
        <Button variant="secondary" className="shrink-0" onClick={onOther}>
          {t('safety.check.otherClass')}
        </Button>
      </div>

      <div role="status" className="space-y-2">
        {evacuation && (
          <Strip tone="danger" icon={<Siren className="size-5" />}>
            {t(`safety.check.active.${evacuation.kind}`, {
              time: formatTime(evacuation.startedAt, i18n.language),
            })}
          </Strip>
        )}
        {noConnection && (
          <Strip tone="warning" icon={<CloudOff className="size-5" />}>
            {t('safety.check.noConnection')}
          </Strip>
        )}
        {!evacuation && !noConnection && status.data && view.state === 'list' && (
          <Strip tone="neutral" icon={<Clock className="size-5" />}>
            {t('safety.check.inactive')}
          </Strip>
        )}
      </div>

      {editing ? (
        <CheckForm
          pupils={classList.pupils}
          initial={editing}
          onSubmit={submit}
          onCancel={() => setEditing(undefined)}
        />
      ) : view.state === 'list' ? (
        <>
          {view.tooOld && <Alert tone="danger">{t('safety.check.tooOld')}</Alert>}
          <CheckForm pupils={classList.pupils} initial={view.initial} onSubmit={submit} />
        </>
      ) : view.state === 'waiting' ? (
        <Outcome
          tone="warning"
          icon={<Clock className="size-8" />}
          title={t(`safety.check.waiting.${waitingFor}`)}
          body={t(`safety.check.waiting.${waitingFor}Body`)}
          group={classList.group}
          missing={names(view.check.missing)}
          absent={names(view.check.absent)}
        >
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setEditing(view.check)}>
              {t('safety.check.change')}
            </Button>
            {!evacuation && (
              <Button variant="secondary" onClick={() => onCheck(() => undefined)}>
                {t('safety.check.discard')}
              </Button>
            )}
          </div>
        </Outcome>
      ) : view.state === 'reported' ? (
        <Outcome
          tone={view.check.missing.length > 0 ? 'danger' : 'success'}
          icon={
            view.check.missing.length > 0 ? (
              <TriangleAlert className="size-8" />
            ) : (
              <CircleCheck className="size-8" />
            )
          }
          title={t('safety.check.reported')}
          body={t(view.byDesk ? 'safety.check.reportedByDesk' : 'safety.check.stay')}
          group={classList.group}
          missing={names(view.check.missing)}
          absent={names(view.check.absent)}
        >
          {view.check.missing.length > 0 && (
            <ul className="space-y-2">
              {classList.pupils
                .filter((pupil) => view.check.missing.includes(pupil.id))
                .map((pupil) => (
                  <li key={pupil.id}>
                    <Button
                      className="w-full"
                      onClick={() =>
                        submit({
                          missing: view.check.missing.filter((id) => id !== pupil.id),
                          absent: view.check.absent,
                          note: check?.note,
                        })
                      }
                    >
                      {t('safety.check.found', { name: pupil.name })}
                    </Button>
                  </li>
                ))}
            </ul>
          )}
          <Button
            variant="secondary"
            onClick={() => setEditing({ ...view.check, note: check?.note })}
          >
            {t('safety.check.change')}
          </Button>
        </Outcome>
      ) : (
        <div className="space-y-4 rounded-xl border border-line bg-surface p-5 text-center">
          <CircleCheck className="mx-auto size-8 text-success" aria-hidden="true" />
          <h2 className="text-2xl font-semibold">{t('safety.check.over')}</h2>
          <p className="text-muted">{t('safety.check.overBody')}</p>
          <Button variant="secondary" onClick={() => onCheck(() => undefined)}>
            {t('safety.check.close')}
          </Button>
        </div>
      )}

      {!evacuation && (
        <footer className="mt-auto space-y-2 pt-6 text-sm text-muted">
          <p>
            {t(worksOffline ? 'safety.check.kept' : 'safety.check.notKept')}{' '}
            {t('safety.check.keptUntil', {
              date: formatDate(classList.validUntil, i18n.language),
            })}
          </p>
          <p className="flex flex-wrap items-center gap-x-4">
            <span>{t('safety.check.codeIs', { code: formatAccessCode(code) })}</span>
            <button
              type="button"
              className="min-h-11 font-medium text-accent underline"
              onClick={onRemove}
            >
              {t('safety.check.remove')}
            </button>
          </p>
        </footer>
      )}
    </div>
  );
}

function Strip({
  tone,
  icon,
  children,
}: {
  tone: 'danger' | 'warning' | 'neutral';
  icon: ReactNode;
  children: ReactNode;
}) {
  const tones = {
    danger: 'bg-danger-soft text-danger',
    warning: 'bg-warning-soft text-warning',
    neutral: 'border border-line bg-surface text-muted',
  };
  return (
    <p className={`flex items-start gap-2.5 rounded-lg px-3 py-2.5 font-medium ${tones[tone]}`}>
      <span className="mt-0.5 shrink-0" aria-hidden="true">
        {icon}
      </span>
      <span>{children}</span>
    </p>
  );
}

/** What was checked, large enough to show to the coordinator when the phone can't send it. */
function Outcome({
  tone,
  icon,
  title,
  body,
  group,
  missing,
  absent,
  children,
}: {
  tone: 'success' | 'warning' | 'danger';
  icon: ReactNode;
  title: string;
  body: string;
  group: string;
  missing: string[];
  absent: string[];
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const tones = {
    success: 'border-success/30 bg-success-soft text-success',
    warning: 'border-warning/30 bg-warning-soft text-warning',
    danger: 'border-danger/30 bg-danger-soft text-danger',
  };
  return (
    <section aria-live="polite" className="space-y-4">
      <div className={`space-y-3 rounded-xl border p-5 ${tones[tone]}`}>
        <div className="flex items-center gap-3">
          <span aria-hidden="true">{icon}</span>
          <h2 className="text-2xl font-semibold">{title}</h2>
        </div>
        <p className="text-xl font-semibold">
          {group}:{' '}
          {missing.length > 0
            ? t('safety.check.summary.missing', {
                count: missing.length,
                names: missing.join(', '),
              })
            : t('safety.check.summary.complete')}
        </p>
        {absent.length > 0 && (
          <p>
            {t('safety.check.summary.absent', { count: absent.length, names: absent.join(', ') })}
          </p>
        )}
        <p className="text-ink">{body}</p>
      </div>
      {children}
    </section>
  );
}

function CheckForm({
  pupils,
  initial,
  onSubmit,
  onCancel,
}: {
  pupils: DeviceClass['classList']['pupils'];
  initial: Check;
  onSubmit: (check: Check) => void;
  onCancel?: () => void;
}) {
  const { t } = useTranslation();
  const [check, setCheck] = useState(initial);
  const [checkedBy, setCheckedBy] = useState(() => readCheckedBy(localStorage));
  const { missing, absent } = check;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        writeCheckedBy(localStorage, checkedBy.trim());
        onSubmit({ ...check, note: check.note?.trim() || undefined });
      }}
    >
      <p className="text-muted">{t('safety.check.howTo')}</p>
      <CheckList pupils={pupils} check={check} onChange={setCheck} />
      <details className="rounded-xl border border-line bg-surface px-4">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium">
          {t('safety.check.more')}
        </summary>
        <div className="space-y-4 pb-4">
          <Field label={t('safety.check.note')} hint={t('safety.check.noteHint')}>
            {(props) => (
              <input
                {...props}
                value={check.note ?? ''}
                maxLength={200}
                onChange={(e) => setCheck({ ...check, note: e.target.value })}
                className={`${props.className} ${inputHeight}`}
              />
            )}
          </Field>
          <Field label={t('safety.check.checkedBy')} hint={t('safety.check.checkedByHint')}>
            {(props) => (
              <input
                {...props}
                value={checkedBy}
                maxLength={60}
                autoComplete="name"
                onChange={(e) => setCheckedBy(e.target.value)}
                className={`${props.className} ${inputHeight}`}
              />
            )}
          </Field>
        </div>
      </details>
      <div className="sticky bottom-0 -mx-4 space-y-2 border-t border-line bg-surface-sunken px-4 py-3">
        <Button
          type="submit"
          className={`min-h-14 w-full text-lg ${missing.length > 0 ? 'bg-danger text-surface' : ''}`}
        >
          {missing.length > 0
            ? t('safety.check.submitMissing', { count: missing.length })
            : absent.length > 0
              ? t('safety.check.submitAbsent', { count: absent.length })
              : t('safety.check.submitComplete', { count: pupils.length })}
        </Button>
        {onCancel && (
          <Button type="button" variant="secondary" className="w-full" onClick={onCancel}>
            {t('safety.check.cancel')}
          </Button>
        )}
      </div>
    </form>
  );
}
