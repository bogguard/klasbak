import {
  EVACUATION_KINDS,
  localDate,
  PREPARATION_ITEMS,
  schoolYear,
  type Evacuation,
  type EvacuationKind,
} from '@klasbak/shared';
import { CalendarClock, ClipboardCheck, Siren, TriangleAlert } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import {
  Badge,
  Button,
  Skeleton,
  StatusMessage,
  useErrorMessage,
} from '../../components/ui/Feedback';
import { Alert, Field, inputHeight } from '../../components/ui/Form';
import { useCan } from '../../lib/auth';
import { formatDate, formatElapsed, formatTime } from '../../lib/format';
import { useEvacuations, useSafetySetup, useStartEvacuation } from './api';

const MINUTES_AGO = [0, 1, 2, 3, 5, 10, 15, 20, 30, 45, 60];

/** Start an evacuation, see how prepared the school is, and look back at earlier drills. */
export function EvacuationsPage() {
  const { t, i18n } = useTranslation();
  const evacuations = useEvacuations();
  const manage = useCan('safety', 'manage');
  const errorMessage = useErrorMessage();

  if (evacuations.isPending) return <Skeleton className="h-64 w-full" />;
  if (evacuations.isError && !evacuations.data) {
    return (
      <StatusMessage
        icon={<TriangleAlert className="size-6" />}
        title={errorMessage(evacuations.error)}
        action={<Button onClick={() => void evacuations.refetch()}>{t('errors.retry')}</Button>}
      />
    );
  }

  const active = evacuations.data.find((evacuation) => !evacuation.endedAt);
  const ended = evacuations.data.filter((evacuation) => evacuation.endedAt);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t('safety.heading')}</h1>
        <p className="max-w-prose text-muted">{t('safety.intro')}</p>
      </div>

      {active ? (
        <Link
          to={`/manage/safety/evacuations/${active.id}`}
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-danger/40 bg-danger-soft p-5 text-danger"
        >
          <span className="flex items-center gap-3 text-xl font-semibold">
            <Siren className="size-7 shrink-0" aria-hidden="true" />
            {t(`safety.active.${active.kind}`, {
              time: formatTime(active.startedAt, i18n.language),
            })}
          </span>
          <span className="inline-flex min-h-11 items-center rounded-lg bg-danger px-4 font-medium text-surface">
            {t('safety.active.open')}
          </span>
        </Link>
      ) : (
        manage && <StartPanel />
      )}

      <Readiness drills={ended.filter((evacuation) => evacuation.kind === 'drill')} />

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t('safety.history.heading')}</h2>
        {ended.length === 0 ? (
          <p className="text-muted">{t('safety.history.empty')}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {ended.map((evacuation) => (
              <li key={evacuation.id}>
                <EvacuationCard evacuation={evacuation} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/**
 * One tap per kind, no extra step. Whoever reaches a screen a few minutes after the alarm says
 * when it went off: checks from before that moment are refused.
 */
function StartPanel() {
  const { t } = useTranslation();
  const start = useStartEvacuation();
  const errorMessage = useErrorMessage();
  const navigate = useNavigate();
  const [minutesAgo, setMinutesAgo] = useState(0);

  async function begin(kind: EvacuationKind) {
    try {
      const { id } = await start.mutateAsync({ kind, minutesAgo });
      void navigate(`/manage/safety/evacuations/${id}`);
    } catch {
      // Shown below.
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-line bg-surface p-5">
      <h2 className="text-xl font-semibold">{t('safety.start.heading')}</h2>
      <p className="max-w-prose text-muted">{t('safety.start.body')}</p>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t('safety.start.when')} className="w-48">
          {(props) => (
            <select
              {...props}
              value={minutesAgo}
              onChange={(e) => setMinutesAgo(Number(e.target.value))}
              className={`${props.className} ${inputHeight}`}
            >
              {MINUTES_AGO.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes === 0
                    ? t('safety.start.now')
                    : t('safety.start.minutesAgo', { count: minutes })}
                </option>
              ))}
            </select>
          )}
        </Field>
        {EVACUATION_KINDS.map((kind) => (
          <Button
            key={kind}
            disabled={start.isPending}
            onClick={() => void begin(kind)}
            className={kind === 'real' ? 'bg-danger text-surface' : ''}
          >
            {kind === 'real' ? (
              <Siren className="size-4" aria-hidden="true" />
            ) : (
              <CalendarClock className="size-4" aria-hidden="true" />
            )}
            {t(`safety.start.${kind}`)}
          </Button>
        ))}
      </div>
      {start.isError && <Alert tone="danger">{errorMessage(start.error)}</Alert>}
      <p className="text-sm text-muted">{t('safety.start.alarm')}</p>
    </section>
  );
}

/** The two questions an inspector asks: was there a drill, and is the preparation in order? */
function Readiness({ drills }: { drills: Evacuation[] }) {
  const { t, i18n } = useTranslation();
  const setup = useSafetySetup();
  const [last] = drills;
  const thisYear = schoolYear(localDate());
  const drilled = last && localDate(new Date(last.startedAt)) >= `${thisYear.from}-01`;
  const required = PREPARATION_ITEMS.filter((item) => 'article' in item);
  const open = setup.data
    ? required.filter((item) => !setup.data.done.includes(item.key)).length
    : undefined;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <StatusCard
        icon={<CalendarClock className="size-5" />}
        ok={Boolean(drilled)}
        title={t(drilled ? 'safety.readiness.drilled' : 'safety.readiness.notDrilled')}
        link={{ to: '/manage/safety/guide', text: t('safety.readiness.guide') }}
      >
        {last
          ? t('safety.readiness.lastDrill', {
              date: formatDate(localDate(new Date(last.startedAt)), i18n.language),
            })
          : t('safety.readiness.law')}
      </StatusCard>
      <StatusCard
        icon={<ClipboardCheck className="size-5" />}
        ok={open === 0}
        title={
          open === undefined
            ? '…'
            : open === 0
              ? t('safety.readiness.prepared')
              : t('safety.readiness.toDo', { count: open })
        }
        link={{ to: '/manage/safety/prepare', text: t('safety.readiness.prepare') }}
      >
        {setup.data &&
          t('safety.readiness.total', {
            done: setup.data.done.length,
            total: PREPARATION_ITEMS.length,
          })}
      </StatusCard>
    </div>
  );
}

function StatusCard({
  icon,
  ok,
  title,
  link,
  children,
}: {
  icon: ReactNode;
  ok: boolean;
  title: string;
  link: { to: string; text: string };
  children: ReactNode;
}) {
  return (
    <div className="flex gap-3 rounded-xl border border-line bg-surface p-4">
      <span
        className={`h-fit rounded-full p-2 ${ok ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'}`}
        aria-hidden="true"
      >
        {icon}
      </span>
      <div>
        <p className="text-lg font-semibold">{title}</p>
        <p className="text-sm text-muted">{children}</p>
        <Link
          to={link.to}
          className="inline-flex min-h-11 items-center font-medium text-accent underline"
        >
          {link.text}
        </Link>
      </div>
    </div>
  );
}

function EvacuationCard({ evacuation }: { evacuation: Evacuation }) {
  const { t, i18n } = useTranslation();
  const { id, kind, startedAt, result, evaluation } = evacuation;
  const openActions = evaluation?.actions.filter((action) => !action.done).length ?? 0;
  return (
    <Link
      to={`/manage/safety/evacuations/${id}`}
      className="block h-full rounded-xl border border-line bg-surface p-4 hover:bg-surface-sunken"
    >
      <span className="block text-lg font-medium">{t(`safety.kinds.${kind}`)}</span>
      <span className="mt-1 block text-muted">
        {formatDate(localDate(new Date(startedAt)), i18n.language)},{' '}
        {formatTime(startedAt, i18n.language)}
      </span>
      {result && (
        <span className="mt-2 block text-sm">
          {result.allReportedAt
            ? t('safety.history.allReported', {
                time: formatElapsed(Date.parse(result.allReportedAt) - Date.parse(startedAt)),
              })
            : t('safety.history.reported', { reported: result.reported, total: result.classes })}
        </span>
      )}
      <span className="mt-3 flex flex-wrap gap-2">
        {evaluation ? (
          <Badge tone="success">{t('safety.history.evaluated')}</Badge>
        ) : (
          <Badge tone="warning">{t('safety.history.notEvaluated')}</Badge>
        )}
        {openActions > 0 && (
          <Badge tone="warning">{t('safety.history.openActions', { count: openActions })}</Badge>
        )}
      </span>
    </Link>
  );
}
