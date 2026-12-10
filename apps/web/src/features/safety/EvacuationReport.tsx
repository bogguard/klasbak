import {
  EVACUATION_KEEP_NAMES_DAYS,
  EVALUATION_QUESTIONS,
  evacuationResult,
  localDate,
  type EvacuationAction,
  type EvacuationDetail,
  type EvacuationEvaluation,
} from '@klasbak/shared';
import { FileDown, Plus, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { Button, useErrorMessage } from '../../components/ui/Feedback';
import { Alert, Field } from '../../components/ui/Form';
import { useCan } from '../../lib/auth';
import { useConfig } from '../../lib/config';
import { compareGroups, formatDate, formatElapsed, formatTime } from '../../lib/format';
import { loadLogo } from '../labels/pdf';
import { useDeleteEvacuation, useSaveEvaluation } from './api';
import { ReportBadges, Stat } from './EvacuationBoard';
import { evacuationReportPdf } from './pdf';

const EMPTY: EvacuationEvaluation = { answers: {}, actions: [] };

/** After it ended: what happened, and what the school learned from it, for its file. */
export function EvacuationReport({ detail }: { detail: EvacuationDetail }) {
  const { t, i18n } = useTranslation();
  const { evacuation, reports } = detail;
  const manage = useCan('safety', 'manage');
  const { libraryName, logoKey } = useConfig();
  const [pdfFailed, setPdfFailed] = useState(false);
  const { startedAt, clearedAt, endedAt, evaluation } = evacuation;
  const result = evacuationResult(evacuation, reports);
  const after = (moment: string | undefined) =>
    moment ? formatElapsed(Date.parse(moment) - Date.parse(startedAt)) : '–';
  const date = formatDate(localDate(new Date(startedAt)), i18n.language);
  const groups = [...evacuation.groups].sort((a, b) => compareGroups(a.group, b.group));
  const byGroup = new Map(reports.map((report) => [report.group, report]));

  async function download() {
    setPdfFailed(false);
    try {
      const yesNo = (value: 'yes' | 'no' | undefined) =>
        value ? t(`safety.evaluation.${value}`) : t('safety.evaluation.noAnswer');
      const doc = await evacuationReportPdf(
        {
          school: libraryName,
          title: t(`safety.report.title.${evacuation.kind}`),
          date,
          facts: [
            [t('safety.report.start'), formatTime(startedAt, i18n.language)],
            [t('safety.report.cleared'), after(clearedAt)],
            [t('safety.report.allReported'), after(result.allReportedAt)],
            [t('safety.report.end'), endedAt ? formatTime(endedAt, i18n.language) : '–'],
            [t('safety.report.classes'), `${result.reported}/${result.classes}`],
            [t('safety.report.pupils'), String(result.pupils)],
            [t('safety.report.absent'), String(result.absent)],
            [t('safety.report.found'), String(result.found)],
            [t('safety.report.missing'), String(result.missing)],
            [
              t('safety.evaluation.announced'),
              yesNo(
                evaluation?.announced === undefined
                  ? undefined
                  : evaluation.announced
                    ? 'yes'
                    : 'no',
              ),
            ],
          ],
          classes: {
            heading: t('safety.report.perClass'),
            columns: [
              t('safety.report.class'),
              t('safety.report.pupils'),
              t('safety.report.reportedAfter'),
              t('safety.report.absent'),
              t('safety.report.found'),
              t('safety.board.missing'),
            ],
            rows: groups.map(({ group, pupilCount }) => {
              const report = byGroup.get(group);
              return [
                group,
                String(pupilCount),
                after(report?.firstCheckedAt),
                ...(report
                  ? [report.absentCount, report.foundCount, report.missingCount].map(String)
                  : ['–', '–', '–']),
              ];
            }),
          },
          evaluation: {
            heading: t('safety.evaluation.heading'),
            answers: EVALUATION_QUESTIONS.map((question) => [
              t(`safety.evaluation.questions.${question}`),
              yesNo(evaluation?.answers[question]),
            ]),
            remarksHeading: t('safety.evaluation.remarks'),
            remarks: evaluation?.remarks,
          },
          actions: {
            heading: t('safety.evaluation.actions'),
            none: t('safety.evaluation.noActions'),
            items: (evaluation?.actions ?? []).map(
              (action) =>
                `[${action.done ? 'x' : '  '}] ${action.text}${action.owner ? ` (${action.owner})` : ''}`,
            ),
          },
          footer: t('safety.report.footer', { date: formatDate(localDate(), i18n.language) }),
          page: (page, pages) => t('safety.report.page', { page, pages }),
        },
        await loadLogo(logoKey),
      );
      doc.save(`${t('safety.report.fileName')}-${localDate(new Date(startedAt))}.pdf`);
    } catch {
      setPdfFailed(true);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to="/manage/safety"
            className="inline-flex min-h-11 items-center font-medium text-accent underline"
          >
            {t('safety.report.back')}
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight">
            {t(`safety.report.title.${evacuation.kind}`)}
          </h1>
          <p className="text-muted">
            {date}, {formatTime(startedAt, i18n.language)}
            {endedAt && ` – ${formatTime(endedAt, i18n.language)}`}
          </p>
        </div>
        <Button onClick={() => void download()}>
          <FileDown className="size-4" aria-hidden="true" />
          {t('safety.report.download')}
        </Button>
      </div>
      {pdfFailed && <Alert tone="danger">{t('safety.prepare.printFailed')}</Alert>}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={t('safety.report.cleared')} value={after(clearedAt)} tone="neutral" />
        <Stat
          label={t('safety.report.allReported')}
          value={after(result.allReportedAt)}
          tone="neutral"
        />
        <Stat
          label={t('safety.board.reported')}
          value={`${result.reported}/${result.classes}`}
          tone={result.reported < result.classes ? 'danger' : 'success'}
        />
        <Stat
          label={t('safety.report.missing')}
          value={String(result.missing)}
          tone={result.missing > 0 ? 'danger' : 'success'}
        />
      </dl>

      <EvaluationForm
        key={evacuation.version}
        evacuationId={evacuation.id}
        version={evacuation.version}
        evaluation={evaluation ?? EMPTY}
        saved={evaluation !== undefined}
        readOnly={!manage}
      />

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">{t('safety.report.perClass')}</h2>
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {groups.map(({ group, pupilCount }) => {
            const report = byGroup.get(group);
            const names = [
              ...(report?.missing ?? []).map((p) => [p, 'missing'] as const),
              ...(report?.found ?? []).map((p) => [p, 'found'] as const),
              ...(report?.absent ?? []).map((p) => [p, 'absent'] as const),
            ];
            return (
              <li key={group} className="space-y-1 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    {group}{' '}
                    <span className="text-sm font-normal text-muted">
                      {t('safety.pupils', { count: pupilCount })}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {report ? (
                      <>
                        <ReportBadges report={report} />
                        <span className="text-sm text-muted">
                          {t('safety.report.after', { time: after(report.firstCheckedAt) })}
                        </span>
                      </>
                    ) : (
                      <span className="text-sm text-danger">{t('safety.report.notReported')}</span>
                    )}
                  </div>
                </div>
                {(names.length > 0 || report?.note) && (
                  <p className="text-sm text-muted">
                    {[
                      ...names.map(([pupil, state]) =>
                        t(`safety.report.names.${state}`, { name: pupil.name }),
                      ),
                      report?.note,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        <p className="text-sm text-muted">
          {evacuation.namesRemovedAt
            ? t('safety.report.namesRemoved')
            : t('safety.report.namesKept', { count: EVACUATION_KEEP_NAMES_DAYS })}
        </p>
      </section>

      {manage && <DeleteButton evacuationId={evacuation.id} />}
    </div>
  );
}

function EvaluationForm({
  evacuationId,
  version,
  evaluation,
  saved,
  readOnly,
}: {
  evacuationId: string;
  version: number;
  evaluation: EvacuationEvaluation;
  saved: boolean;
  readOnly: boolean;
}) {
  const { t } = useTranslation();
  const save = useSaveEvaluation(evacuationId);
  const errorMessage = useErrorMessage();
  const [values, setValues] = useState(evaluation);
  const [changed, setChanged] = useState(false);

  function change(next: Partial<EvacuationEvaluation>) {
    setValues((current) => ({ ...current, ...next }));
    setChanged(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate({
      version,
      evaluation: {
        ...values,
        remarks: values.remarks?.trim() || undefined,
        // A line that was added but never filled in.
        actions: values.actions.filter((action) => action.text.trim()),
      },
    });
  }

  const setAction = (index: number, action: EvacuationAction | undefined) =>
    change({
      actions: values.actions.flatMap((other, i) =>
        i === index ? (action ? [action] : []) : [other],
      ),
    });

  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border border-line bg-surface p-5">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">{t('safety.evaluation.heading')}</h2>
        <p className="max-w-prose text-muted">{t('safety.evaluation.intro')}</p>
      </div>
      <fieldset disabled={readOnly} className="space-y-5">
        <div className="divide-y divide-line">
          <YesNo
            name="announced"
            question={t('safety.evaluation.announced')}
            value={values.announced === undefined ? undefined : values.announced ? 'yes' : 'no'}
            onChange={(answer) => change({ announced: answer === 'yes' })}
          />
          {EVALUATION_QUESTIONS.map((question) => (
            <YesNo
              key={question}
              name={question}
              question={t(`safety.evaluation.questions.${question}`)}
              value={values.answers[question]}
              onChange={(answer) => change({ answers: { ...values.answers, [question]: answer } })}
            />
          ))}
        </div>

        <Field label={t('safety.evaluation.remarks')} hint={t('safety.evaluation.remarksHint')}>
          {(props) => (
            <textarea
              {...props}
              rows={4}
              maxLength={2000}
              value={values.remarks ?? ''}
              onChange={(e) => change({ remarks: e.target.value })}
              className={`${props.className} py-2`}
            />
          )}
        </Field>

        <div className="space-y-3">
          <h3 className="font-medium">{t('safety.evaluation.actions')}</h3>
          {values.actions.length === 0 && readOnly && (
            <p className="text-muted">{t('safety.evaluation.noActions')}</p>
          )}
          <ul className="space-y-3">
            {values.actions.map((action, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2">
                <label className="inline-flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={action.done}
                    onChange={(e) => setAction(i, { ...action, done: e.target.checked })}
                    className="size-5 accent-[var(--accent)]"
                  />
                  {t('safety.evaluation.done')}
                </label>
                <input
                  value={action.text}
                  maxLength={300}
                  aria-label={t('safety.evaluation.action')}
                  placeholder={t('safety.evaluation.action')}
                  onChange={(e) => setAction(i, { ...action, text: e.target.value })}
                  className="min-h-11 min-w-48 flex-[3] rounded-lg border border-line bg-surface px-3"
                />
                <input
                  value={action.owner ?? ''}
                  maxLength={60}
                  aria-label={t('safety.evaluation.owner')}
                  placeholder={t('safety.evaluation.owner')}
                  onChange={(e) => setAction(i, { ...action, owner: e.target.value })}
                  className="min-h-11 min-w-32 flex-1 rounded-lg border border-line bg-surface px-3"
                />
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setAction(i, undefined)}
                    aria-label={t('safety.evaluation.removeAction', { number: i + 1 })}
                    className="inline-flex size-11 items-center justify-center rounded-lg text-muted hover:bg-surface-sunken"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {!readOnly && values.actions.length < 30 && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => change({ actions: [...values.actions, { text: '', done: false }] })}
            >
              <Plus className="size-4" aria-hidden="true" />
              {t('safety.evaluation.addAction')}
            </Button>
          )}
        </div>
      </fieldset>
      {save.isError && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={save.isPending || (saved && !changed)}>
            {t('safety.evaluation.save')}
          </Button>
          {saved && !changed && <p className="text-success">{t('safety.evaluation.saved')}</p>}
        </div>
      )}
    </form>
  );
}

function YesNo({
  name,
  question,
  value,
  onChange,
}: {
  name: string;
  question: string;
  value: 'yes' | 'no' | undefined;
  onChange: (value: 'yes' | 'no') => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      role="radiogroup"
      aria-label={question}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5"
    >
      <span className="min-w-56 flex-1">{question}</span>
      <span className="flex gap-4">
        {(['yes', 'no'] as const).map((answer) => (
          <label key={answer} className="inline-flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name={name}
              checked={value === answer}
              onChange={() => onChange(answer)}
              className="size-5 accent-[var(--accent)]"
            />
            {t(`safety.evaluation.${answer}`)}
          </label>
        ))}
      </span>
    </div>
  );
}

function DeleteButton({ evacuationId }: { evacuationId: string }) {
  const { t } = useTranslation();
  const remove = useDeleteEvacuation(evacuationId);
  const errorMessage = useErrorMessage();
  const navigate = useNavigate();
  return (
    <div className="space-y-3 border-t border-line pt-6">
      <Button
        variant="secondary"
        disabled={remove.isPending}
        onClick={() => {
          if (!window.confirm(t('safety.report.confirmDelete'))) return;
          remove.mutate(undefined, { onSuccess: () => void navigate('/manage/safety') });
        }}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        {t('safety.report.delete')}
      </Button>
      <p className="text-sm text-muted">{t('safety.report.deleteHint')}</p>
      {remove.isError && <Alert tone="danger">{errorMessage(remove.error)}</Alert>}
    </div>
  );
}
