import {
  evacuationResult,
  type ClassReport,
  type EvacuationDetail,
  type EvacuationGroup,
  type SafetyPupil,
} from '@klasbak/shared';
import {
  Building2,
  CircleCheck,
  CloudOff,
  MapPin,
  MessageSquare,
  Siren,
  Square,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, useErrorMessage } from '../../components/ui/Feedback';
import { Alert, Field, inputHeight } from '../../components/ui/Form';
import { useCan } from '../../lib/auth';
import { compareGroups, formatElapsed, formatTime } from '../../lib/format';
import { useNow } from '../../lib/useNow';
import { useDeskReport, useEvacuationStep, usePupilFound, useSafetyClasses } from './api';
import { CheckList } from './CheckList';
import type { Check } from './deviceChecks';

/**
 * What the coordinator looks at during an evacuation, in the order it matters: who is missing,
 * which classes are silent, then everyone else.
 */
export function EvacuationBoard({
  detail,
  receivedAt,
  noConnection,
}: {
  detail: EvacuationDetail;
  receivedAt: number;
  noConnection: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { evacuation, reports } = detail;
  const manage = useCan('safety', 'manage');
  const errorMessage = useErrorMessage();
  const classes = useSafetyClasses(manage);
  const found = usePupilFound(evacuation.id);
  const cleared = useEvacuationStep(evacuation.id, 'cleared');
  const end = useEvacuationStep(evacuation.id, 'end');
  const [entering, setEntering] = useState<string>();
  const result = evacuationResult(evacuation, reports);

  // The server's clock, carried on by this screen's: right even when the screen's is wrong.
  const now = useNow() + (Date.parse(detail.now) - receivedAt);
  const elapsed = formatElapsed(now - Date.parse(evacuation.startedAt));

  const byGroup = new Map(reports.map((report) => [report.group, report]));
  const groups = [...evacuation.groups].sort((a, b) => compareGroups(a.group, b.group));
  const silent = groups.filter(({ group }) => !byGroup.has(group));
  const missing = reports.flatMap((report) => report.missing.map((pupil) => ({ pupil, report })));
  const notes = reports.filter((report) => report.note);
  const everyoneSafe = silent.length === 0 && result.missing === 0 && groups.length > 0;

  function finish() {
    const question =
      result.missing > 0
        ? t('safety.board.confirmEndMissing', { count: result.missing })
        : silent.length > 0
          ? t('safety.board.confirmEndSilent', { count: silent.length })
          : t('safety.board.confirmEnd');
    if (window.confirm(question)) end.mutate();
  }

  const error = found.error ?? cleared.error ?? end.error;
  const enterButton = (group: string, label: string) =>
    manage && (
      <Button
        variant="secondary"
        aria-label={`${label}: ${group}`}
        onClick={() => setEntering(group)}
      >
        {label}
      </Button>
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-danger/40 bg-danger-soft p-5">
        <div className="text-danger">
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            <Siren className="size-6 shrink-0" aria-hidden="true" />
            {t(`safety.kinds.${evacuation.kind}`)}
          </h1>
          <p>
            {t('safety.board.since', { time: formatTime(evacuation.startedAt, i18n.language) })}
          </p>
        </div>
        <p
          className="font-display text-5xl font-semibold tabular-nums text-danger"
          aria-label={t('safety.board.elapsed')}
        >
          {elapsed}
        </p>
      </div>

      {noConnection && (
        <p
          role="alert"
          className="flex items-start gap-2.5 rounded-lg bg-warning-soft px-4 py-3 font-medium text-warning"
        >
          <CloudOff className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {t('safety.board.noConnection', {
            time: formatTime(detail.now, i18n.language),
          })}
        </p>
      )}

      <dl className="grid grid-cols-3 gap-3" aria-live="polite">
        <Stat
          label={t('safety.board.reported')}
          value={`${result.reported}/${result.classes}`}
          tone={silent.length === 0 ? 'success' : 'neutral'}
        />
        <Stat
          label={t('safety.board.missing')}
          value={String(result.missing)}
          tone={result.missing > 0 ? 'danger' : 'neutral'}
        />
        <Stat label={t('safety.board.absent')} value={String(result.absent)} tone="neutral" />
      </dl>

      {groups.length === 0 && <Alert tone="danger">{t('safety.board.noClasses')}</Alert>}
      {everyoneSafe && (
        <p className="flex items-center gap-3 rounded-xl border border-success/30 bg-success-soft p-5 text-xl font-semibold text-success">
          <CircleCheck className="size-7 shrink-0" aria-hidden="true" />
          {t('safety.board.everyoneSafe')}
        </p>
      )}

      {missing.length > 0 && (
        <section className="space-y-3 rounded-xl border-2 border-danger bg-surface p-4">
          <h2 className="text-xl font-semibold text-danger">
            {t('safety.board.missingHeading', { count: missing.length })}
          </h2>
          <ul className="divide-y divide-line">
            {missing.map(({ pupil, report }) => (
              <li
                key={pupil.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="text-lg font-semibold">
                    {pupil.name} <span className="font-normal text-muted">· {report.group}</span>
                  </p>
                  <p className="text-sm text-muted">
                    {[
                      report.checkedBy && t('safety.board.by', { name: report.checkedBy }),
                      report.note,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                {manage && (
                  <Button
                    disabled={found.isPending}
                    aria-label={`${t('safety.board.found')}: ${pupil.name}`}
                    onClick={() => found.mutate({ group: report.group, pupilId: pupil.id })}
                  >
                    <CircleCheck className="size-4" aria-hidden="true" />
                    {t('safety.board.found')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {notes.length > 0 && (
        <section className="space-y-2 rounded-xl border border-line bg-surface p-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <MessageSquare className="size-5 text-accent" aria-hidden="true" />
            {t('safety.board.notes')}
          </h2>
          <ul className="space-y-1">
            {notes.map((report) => (
              <li key={report.group}>
                <span className="font-semibold">{report.group}:</span> {report.note}
                {report.checkedBy && (
                  <span className="text-sm text-muted">
                    {' '}
                    · {t('safety.board.by', { name: report.checkedBy })}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {silent.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">
            {t('safety.board.silentHeading', { count: silent.length })}
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {silent.map((group) => (
              <li
                key={group.group}
                className="flex items-center justify-between gap-3 rounded-xl border border-warning/40 bg-surface p-3"
              >
                <ClassName group={group} />
                {enterButton(group.group, t('safety.board.enter'))}
              </li>
            ))}
          </ul>
        </section>
      )}

      {reports.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">
            {t('safety.board.reportedHeading', { count: reports.length })}
          </h2>
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {groups.map((group) => {
              const report = byGroup.get(group.group);
              return (
                report && (
                  <li key={group.group} className="flex items-center gap-3 p-3">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2">
                      <ClassName group={group} />
                      <div className="flex flex-wrap items-center gap-2">
                        <ReportBadges report={report} />
                        <span className="text-sm text-muted">
                          {t(`safety.board.source.${report.source}`, {
                            time: formatTime(report.checkedAt, i18n.language),
                          })}
                        </span>
                      </div>
                    </div>
                    {enterButton(group.group, t('safety.board.change'))}
                  </li>
                )
              );
            })}
          </ul>
        </section>
      )}

      {error && <Alert tone="danger">{errorMessage(error)}</Alert>}
      {manage && (
        <div className="flex flex-wrap gap-3 border-t border-line pt-6">
          {evacuation.clearedAt ? (
            <p className="inline-flex min-h-11 items-center gap-2 text-muted">
              <Building2 className="size-4" aria-hidden="true" />
              {t('safety.board.clearedAt', {
                time: formatTime(evacuation.clearedAt, i18n.language),
              })}
            </p>
          ) : (
            <Button
              variant="secondary"
              disabled={cleared.isPending}
              onClick={() => cleared.mutate()}
            >
              <Building2 className="size-4" aria-hidden="true" />
              {t('safety.board.cleared')}
            </Button>
          )}
          <Button variant="secondary" disabled={end.isPending} onClick={finish}>
            <Square className="size-4" aria-hidden="true" />
            {t(`safety.board.end.${evacuation.kind}`)}
          </Button>
        </div>
      )}

      {entering && (
        <DeskReportDialog
          evacuationId={evacuation.id}
          group={entering}
          pupils={classes.data?.classes.find((c) => c.group === entering)?.pupils}
          report={byGroup.get(entering)}
          onClose={() => setEntering(undefined)}
        />
      )}
    </div>
  );
}

function ClassName({ group }: { group: EvacuationGroup }) {
  const { t } = useTranslation();
  return (
    <div>
      <p className="text-lg font-semibold">
        {group.group}{' '}
        <span className="text-sm font-normal text-muted">
          {t('safety.pupils', { count: group.pupilCount })}
        </span>
      </p>
      {group.assemblyPoint && (
        <p className="flex items-center gap-1 text-sm text-muted">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          {group.assemblyPoint}
        </p>
      )}
    </div>
  );
}

export function ReportBadges({ report }: { report: ClassReport }) {
  const { t } = useTranslation();
  return (
    <>
      {report.missingCount > 0 ? (
        <Badge tone="danger">{t('safety.badges.missing', { count: report.missingCount })}</Badge>
      ) : (
        <Badge tone="success">{t('safety.badges.complete')}</Badge>
      )}
      {report.absentCount > 0 && (
        <Badge>{t('safety.badges.absent', { count: report.absentCount })}</Badge>
      )}
      {report.foundCount > 0 && (
        <Badge>{t('safety.badges.found', { count: report.foundCount })}</Badge>
      )}
    </>
  );
}

export function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: ReactNode;
  tone: 'neutral' | 'success' | 'danger';
}) {
  const tones = { neutral: 'text-ink', success: 'text-success', danger: 'text-danger' };
  return (
    <div className="flex flex-col-reverse justify-end rounded-xl border border-line bg-surface p-3 sm:p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`font-display text-3xl font-semibold tabular-nums sm:text-4xl ${tones[tone]}`}>
        {value}
      </dd>
    </div>
  );
}

/** A class that reported on paper or by word of mouth, or a correction. */
function DeskReportDialog({
  evacuationId,
  group,
  pupils,
  report,
  onClose,
}: {
  evacuationId: string;
  group: string;
  pupils: SafetyPupil[] | undefined;
  report: ClassReport | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const save = useDeskReport(evacuationId);
  const errorMessage = useErrorMessage();
  const [check, setCheck] = useState<Check>(() => ({
    missing: report?.missing.map((pupil) => pupil.id) ?? [],
    absent: report?.absent.map((pupil) => pupil.id) ?? [],
    note: report?.note,
  }));

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  async function submit() {
    try {
      await save.mutateAsync({
        group,
        ...check,
        note: check.note?.trim() || undefined,
        checkedBy: report?.checkedBy,
      });
      onClose();
    } catch {
      // Shown below.
    }
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="desk-report-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl bg-surface-sunken p-0 text-ink backdrop:bg-black/60"
    >
      <form
        className="space-y-4 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div>
          <h2 id="desk-report-title" className="text-2xl font-semibold">
            {t('safety.check.class', { group })}
          </h2>
          <p className="text-muted">{t('safety.board.enterHint')}</p>
        </div>
        {pupils ? (
          <CheckList pupils={pupils} check={check} onChange={setCheck} />
        ) : (
          <p className="text-muted">{t('safety.board.loadingClass')}</p>
        )}
        <Field label={t('safety.check.note')}>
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
        {save.isError && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
        <div className="sticky bottom-0 -mx-4 -mb-4 flex flex-wrap gap-2 border-t border-line bg-surface-sunken p-4">
          <Button type="submit" disabled={save.isPending || !pupils}>
            {check.missing.length > 0
              ? t('safety.check.submitMissing', { count: check.missing.length })
              : t('safety.board.saveComplete')}
          </Button>
          <Button type="button" variant="secondary" onClick={() => dialog.current?.close()}>
            {t('safety.check.cancel')}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
