import {
  assemblyPointOf,
  EVACUATION_KEEP_NAMES_DAYS,
  localDate,
  SAFETY_ROLES,
  type SafetySetup,
} from '@klasbak/shared';
import type { jsPDF } from 'jspdf';
import { FileText, IdCard, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, Skeleton, useErrorMessage } from '../../components/ui/Feedback';
import { Alert, Field, inputHeight } from '../../components/ui/Form';
import { ApiError } from '../../lib/api';
import { useConfig } from '../../lib/config';
import { formatDate } from '../../lib/format';
import { loadLogo } from '../labels/pdf';
import { useClassCodes, useRenewClassCode, type useSafetyClasses } from './api';
import { actionCardsPdf, classSheetsPdf } from './pdf';

/** The paper: a sheet per class with the QR code, the coordinator's own sheet, and action cards. */
export function PrintSection({
  setup,
  classes,
}: {
  setup: SafetySetup;
  classes: ReturnType<typeof useSafetyClasses>;
}) {
  const { t, i18n } = useTranslation();
  const { libraryName, logoKey } = useConfig();
  const codes = useClassCodes();
  const renew = useRenewClassCode();
  const errorMessage = useErrorMessage();
  const [chosen, setChosen] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string>();
  const [renewed, setRenewed] = useState<string>();

  if (classes.isPending) return <Skeleton className="h-40 w-full" />;
  if (!classes.data) return <Alert tone="danger">{errorMessage(classes.error)}</Alert>;
  const { classes: all, withoutClass } = classes.data;

  async function print(make: () => Promise<jsPDF>, fileName: string) {
    setBusy(true);
    setFailed(undefined);
    try {
      (await make()).save(`${fileName}.pdf`);
    } catch (error) {
      setFailed(error instanceof ApiError ? errorMessage(error) : t('safety.prepare.printFailed'));
    } finally {
      setBusy(false);
    }
  }

  const sheets = () =>
    print(
      async () => {
        const codeOf = new Map((await codes.mutateAsync()).map((c) => [c.group, c]));
        const selected = chosen ? all.filter((c) => c.group === chosen) : all;
        return classSheetsPdf(
          selected.flatMap((c) => {
            const classCode = codeOf.get(c.group);
            return classCode
              ? [{ ...c, code: classCode.code, assemblyPoint: assemblyPointOf(setup, c.group) }]
              : [];
          }),
          {
            school: libraryName,
            origin: window.location.origin,
            logo: await loadLogo(logoKey),
            // The coordinator's sheet lists every class, so only with all of them.
            overview: !chosen,
            texts: {
              heading: t('safety.sheet.heading'),
              className: (group) => t('safety.check.class', { group }),
              assemblyPoint: t('safety.sheet.assemblyPoint'),
              steps: t('safety.sheet.steps', { returnObjects: true }) as string[],
              scan: t('safety.sheet.scan'),
              pupil: t('safety.sheet.pupil'),
              present: t('safety.sheet.present'),
              missing: t('safety.check.missing'),
              absent: t('safety.check.absent'),
              total: t('safety.sheet.total'),
              printed: t('safety.sheet.printed', {
                date: formatDate(localDate(), i18n.language),
              }),
              overviewPrinted: t('safety.sheet.overviewPrinted', {
                date: formatDate(localDate(), i18n.language),
              }),
              overviewHeading: t('safety.sheet.overviewHeading'),
              overviewIntro: t('safety.sheet.overviewIntro'),
              alarmAt: t('safety.sheet.alarmAt'),
              clearedAt: t('safety.sheet.clearedAt'),
              endedAt: t('safety.sheet.endedAt'),
              class: t('safety.report.class'),
              pupils: t('safety.report.pupils'),
              complete: t('safety.sheet.complete'),
              time: t('safety.sheet.time'),
              missingNames: t('safety.sheet.missingNames'),
            },
          },
        );
      },
      chosen ? `${t('safety.sheet.fileName')}-${chosen}` : t('safety.sheet.fileName'),
    );

  const cards = () =>
    print(
      async () =>
        actionCardsPdf(
          SAFETY_ROLES.map((role) => ({
            title: t(`safety.roles.${role}.title`),
            names: setup.roles[role],
            tasks: t(`safety.roles.${role}.tasks`, { returnObjects: true }) as string[],
          })),
          {
            school: libraryName,
            heading: t('safety.cards.heading'),
            assemblyPoints: setup.assemblyPoints.map((point) => point.name),
            assemblyPointsLabel: t('safety.cards.assemblyPoints'),
            emergency: t('safety.cards.emergency'),
            check: t('safety.cards.check'),
          },
          await loadLogo(logoKey),
        ),
      t('safety.cards.fileName'),
    );

  async function replaceCode() {
    if (!window.confirm(t('safety.print.confirmRenew', { group: chosen }))) return;
    setRenewed(undefined);
    try {
      await renew.mutateAsync(chosen);
      setRenewed(chosen);
    } catch {
      // Shown below.
    }
  }

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">{t('safety.print.heading')}</h2>
        <p className="max-w-prose text-sm text-muted">{t('safety.print.intro')}</p>
      </div>

      {all.length === 0 ? (
        <Alert tone="info">
          {t('safety.print.noClasses')}{' '}
          <Link to="/manage/readers" className="font-medium text-accent underline">
            {t('safety.print.toReaders')}
          </Link>
        </Alert>
      ) : (
        <div className="space-y-4 rounded-xl border border-line bg-surface p-4">
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t('safety.print.which')} className="w-full sm:w-80">
              {(props) => (
                <select
                  {...props}
                  value={chosen}
                  onChange={(e) => setChosen(e.target.value)}
                  className={`${props.className} ${inputHeight}`}
                >
                  <option value="">{t('safety.print.all', { count: all.length })}</option>
                  {all.map(({ group, pupils }) => (
                    <option key={group} value={group}>
                      {group} ({t('safety.pupils', { count: pupils.length })})
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Button disabled={busy} onClick={() => void sheets()}>
              <FileText className="size-4" aria-hidden="true" />
              {busy ? t('safety.print.busy') : t('safety.print.sheets')}
            </Button>
            {chosen && (
              <Button
                variant="secondary"
                disabled={renew.isPending}
                onClick={() => void replaceCode()}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                {t('safety.print.renew')}
              </Button>
            )}
          </div>
          <p className="max-w-prose text-sm text-muted">
            {t('safety.print.sheetsHint', { count: EVACUATION_KEEP_NAMES_DAYS })}
          </p>
          {renewed && <Alert tone="success">{t('safety.print.renewed', { group: renewed })}</Alert>}
          {renew.isError && <Alert tone="danger">{errorMessage(renew.error)}</Alert>}
        </div>
      )}
      {withoutClass.length > 0 && (
        <Alert tone="danger">
          {t('safety.print.withoutClass', {
            count: withoutClass.length,
            names: withoutClass
              .slice(0, 5)
              .map((pupil) => pupil.name)
              .join(', '),
          })}
        </Alert>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" disabled={busy} onClick={() => void cards()}>
          <IdCard className="size-4" aria-hidden="true" />
          {t('safety.print.cards')}
        </Button>
        <p className="text-sm text-muted">{t('safety.print.cardsHint')}</p>
      </div>
      {failed && <Alert tone="danger">{failed}</Alert>}
    </section>
  );
}
