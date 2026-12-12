import {
  PREPARATION_ITEMS,
  SAFETY_ROLES,
  type AssemblyPoint,
  type SafetySetup,
  type SafetySetupInput,
} from '@klasbak/shared';
import { Plus, TriangleAlert, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Badge,
  Button,
  Skeleton,
  StatusMessage,
  useErrorMessage,
} from '../../components/ui/Feedback';
import { Alert, Field, inputHeight } from '../../components/ui/Form';
import { useCan } from '../../lib/auth';
import { useChangeSetup, useSafetyClasses, useSafetySetup } from './api';
import { PrintSection } from './PrintSection';

/** What a school should have in place before anything happens, and the paper for it. */
export function PreparePage() {
  const { t } = useTranslation();
  const setup = useSafetySetup();
  const manage = useCan('safety', 'manage');
  const classes = useSafetyClasses(manage);
  const errorMessage = useErrorMessage();

  if (setup.isPending) return <Skeleton className="h-64 w-full" />;
  if (!setup.data) {
    return (
      <StatusMessage
        icon={<TriangleAlert className="size-6" />}
        title={errorMessage(setup.error)}
        action={<Button onClick={() => void setup.refetch()}>{t('errors.retry')}</Button>}
      />
    );
  }

  return (
    <div className="space-y-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t('safety.prepare.heading')}</h1>
        <p className="max-w-prose text-muted">{t('safety.prepare.intro')}</p>
      </div>
      <Checklist setup={setup.data} readOnly={!manage} />
      {manage && (
        <>
          <AssemblyPoints
            points={setup.data.assemblyPoints}
            groups={classes.data?.classes.map((c) => c.group) ?? []}
          />
          <Roles roles={setup.data.roles} />
          <PrintSection setup={setup.data} classes={classes} />
        </>
      )}
    </div>
  );
}

function Checklist({ setup, readOnly }: { setup: SafetySetup; readOnly: boolean }) {
  const { t } = useTranslation();
  const change = useChangeSetup();
  const errorMessage = useErrorMessage();
  const groups = [
    { key: 'required', items: PREPARATION_ITEMS.filter((item) => 'article' in item) },
    { key: 'recommended', items: PREPARATION_ITEMS.filter((item) => !('article' in item)) },
  ];

  return (
    <section className="space-y-6" aria-label={t('safety.prepare.checklist')}>
      {change.isError && <Alert tone="danger">{errorMessage(change.error)}</Alert>}
      {groups.map(({ key, items }) => (
        <div key={key} className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-semibold">{t(`safety.prepare.${key}`)}</h2>
            <p className="text-sm text-muted tabular-nums">
              {t('safety.readiness.total', {
                done: items.filter((item) => setup.done.includes(item.key)).length,
                total: items.length,
              })}
            </p>
          </div>
          <p className="max-w-prose text-sm text-muted">{t(`safety.prepare.${key}Hint`)}</p>
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {items.map((item) => {
              const done = setup.done.includes(item.key);
              return (
                <li key={item.key}>
                  <label className="flex cursor-pointer items-start gap-3 p-4">
                    <input
                      type="checkbox"
                      checked={done}
                      disabled={readOnly}
                      onChange={() =>
                        change.mutate({
                          done: done
                            ? setup.done.filter((other) => other !== item.key)
                            : [...setup.done, item.key],
                        })
                      }
                      className="mt-1 size-5 shrink-0 accent-[var(--accent)]"
                    />
                    <span className="space-y-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">
                          {t(`safety.preparation.${item.key}.title`)}
                        </span>
                        {'article' in item && (
                          <Badge>{t('safety.prepare.article', { article: item.article })}</Badge>
                        )}
                      </span>
                      <span className="block max-w-prose text-sm text-muted">
                        {t(`safety.preparation.${item.key}.body`)}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <p className="max-w-prose text-sm text-muted">{t('safety.prepare.source')}</p>
    </section>
  );
}

/** Saves one part of the setup; the checklist above saves itself. */
function useSavePart() {
  const change = useChangeSetup();
  const errorMessage = useErrorMessage();
  const { t } = useTranslation();
  return {
    save: (part: Partial<SafetySetupInput>) => change.mutateAsync(part),
    isPending: change.isPending,
    message: change.isError ? (
      <Alert tone="danger">{errorMessage(change.error)}</Alert>
    ) : change.isSuccess ? (
      <p role="status" className="text-success">
        {t('safety.prepare.saved')}
      </p>
    ) : null,
    reset: change.reset,
  };
}

function AssemblyPoints({ points, groups }: { points: AssemblyPoint[]; groups: string[] }) {
  const { t } = useTranslation();
  const part = useSavePart();
  const [values, setValues] = useState<AssemblyPoint[]>(
    points.length > 0 ? points : [{ name: '', groups: [] }],
  );

  function update(next: AssemblyPoint[]) {
    setValues(next);
    part.reset();
  }

  /** A class stands at one point: choosing it here takes it away elsewhere. */
  function toggle(index: number, group: string) {
    update(
      values.map((point, i) => {
        const without = point.groups.filter((other) => other !== group);
        const add = i === index && !point.groups.includes(group);
        return { ...point, groups: add ? [...without, group] : without };
      }),
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const filled = values.filter((point) => point.name.trim());
    try {
      await part.save({ assemblyPoints: filled.map((p) => ({ ...p, name: p.name.trim() })) });
    } catch {
      // Shown next to the button.
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">{t('safety.points.heading')}</h2>
        <p className="max-w-prose text-sm text-muted">{t('safety.points.intro')}</p>
      </div>
      <ul className="space-y-3">
        {values.map((point, i) => (
          <li key={i} className="space-y-3 rounded-xl border border-line bg-surface p-4">
            <div className="flex items-end gap-2">
              <Field
                label={i === 0 ? t('safety.points.first') : t('safety.points.other')}
                className="flex-1"
              >
                {(props) => (
                  <input
                    {...props}
                    value={point.name}
                    maxLength={60}
                    placeholder={t('safety.points.placeholder')}
                    onChange={(e) =>
                      update(values.map((p, j) => (j === i ? { ...p, name: e.target.value } : p)))
                    }
                    className={`${props.className} ${inputHeight}`}
                  />
                )}
              </Field>
              {i > 0 && (
                <button
                  type="button"
                  onClick={() => update(values.filter((_, j) => j !== i))}
                  aria-label={t('safety.points.remove', { name: point.name || i + 1 })}
                  className="inline-flex size-11 items-center justify-center rounded-lg text-muted hover:bg-surface-sunken"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
            {i > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">{t('safety.points.classes')}</p>
                <div className="flex flex-wrap gap-2">
                  {groups.map((group) => {
                    const chosen = point.groups.includes(group);
                    return (
                      <button
                        key={group}
                        type="button"
                        aria-pressed={chosen}
                        onClick={() => toggle(i, group)}
                        className={`min-h-11 rounded-full border px-4 text-sm font-medium ${
                          chosen
                            ? 'border-accent bg-accent text-accent-ink'
                            : 'border-line bg-surface text-ink'
                        }`}
                      >
                        {group}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={part.isPending}>
          {t('safety.prepare.save')}
        </Button>
        {values.length < 10 && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => update([...values, { name: '', groups: [] }])}
          >
            <Plus className="size-4" aria-hidden="true" />
            {t('safety.points.add')}
          </Button>
        )}
        {part.message}
      </div>
    </form>
  );
}

function Roles({ roles }: { roles: SafetySetupInput['roles'] }) {
  const { t } = useTranslation();
  const part = useSavePart();
  const [values, setValues] = useState(roles);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const filled = Object.fromEntries(
      Object.entries(values).flatMap(([role, names]) =>
        names?.trim() ? [[role, names.trim()]] : [],
      ),
    );
    try {
      await part.save({ roles: filled });
    } catch {
      // Shown next to the button.
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">{t('safety.roles.heading')}</h2>
        <p className="max-w-prose text-sm text-muted">{t('safety.roles.intro')}</p>
      </div>
      <div className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2">
        {SAFETY_ROLES.map((role) => (
          <Field
            key={role}
            label={t(`safety.roles.${role}.title`)}
            hint={t(`safety.roles.${role}.body`)}
          >
            {(props) => (
              <input
                {...props}
                value={values[role] ?? ''}
                maxLength={200}
                placeholder={t('safety.roles.placeholder')}
                onChange={(e) => {
                  setValues({ ...values, [role]: e.target.value });
                  part.reset();
                }}
                className={`${props.className} ${inputHeight}`}
              />
            )}
          </Field>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={part.isPending}>
          {t('safety.prepare.save')}
        </Button>
        {part.message}
      </div>
    </form>
  );
}
