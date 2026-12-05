import {
  localDate,
  type FoundItem,
  type FoundItemInput,
  type FoundItemOwner,
} from '@klasbak/shared';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, inputHeight } from '../../components/ui/Form';
import { ReaderPicker } from '../readers/ReaderPicker';
import { useFoundItems, useOwners } from './api';
import { suggestions } from './items';

export type FoundItemFieldValues = {
  kind: string;
  description: string;
  foundOn: string;
  foundAt: string;
  storedAt: string;
  note: string;
  public: boolean;
  owner?: FoundItemOwner;
};

/**
 * A new item starts from today, and is kept where the last one was put: one person usually
 * empties the same box.
 */
export function emptyFoundItemFields(previous?: Pick<FoundItem, 'storedAt'>): FoundItemFieldValues {
  return {
    kind: '',
    description: '',
    foundOn: localDate(),
    foundAt: '',
    storedAt: previous?.storedAt ?? '',
    note: '',
    public: true,
  };
}

export function fieldsOf(item: FoundItem): FoundItemFieldValues {
  return {
    kind: item.kind,
    description: item.description ?? '',
    foundOn: item.foundOn,
    foundAt: item.foundAt ?? '',
    storedAt: item.storedAt ?? '',
    note: item.note ?? '',
    public: item.public,
    owner: item.owner,
  };
}

/** Form values as the API wants them: an empty field is a field left out. */
export function foundItemInput(values: FoundItemFieldValues): FoundItemInput {
  return {
    kind: values.kind.trim(),
    description: values.description.trim() || undefined,
    foundOn: values.foundOn,
    foundAt: values.foundAt.trim() || undefined,
    storedAt: values.storedAt.trim() || undefined,
    note: values.note.trim() || undefined,
    public: values.public,
    ownerId: values.owner?.readerId,
  };
}

export function isComplete(values: FoundItemFieldValues): boolean {
  return Boolean(values.kind.trim() && values.foundOn);
}

const chip = (selected: boolean) =>
  `inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition ${
    selected
      ? 'border-accent bg-accent text-accent-ink'
      : 'border-line bg-surface text-ink hover:bg-surface-sunken'
  }`;

/** The fields of a found item, for adding one and for changing it. */
export function FoundItemFields({
  values,
  onChange,
  showErrors,
}: {
  values: FoundItemFieldValues;
  onChange: (values: FoundItemFieldValues) => void;
  showErrors: boolean;
}) {
  const { t } = useTranslation();
  const items = useFoundItems();
  const [ownersWanted, setOwnersWanted] = useState(false);
  const owners = useOwners(ownersWanted);
  // Once someone chose by hand, the kind no longer decides whether it is shown.
  const [publicTouched, setPublicTouched] = useState(false);
  const commonKinds = t('lostFound.kinds', { returnObjects: true }) as string[];
  const valuables = (t('lostFound.valuables', { returnObjects: true }) as string[]).map((v) =>
    v.toLocaleLowerCase('nl'),
  );
  const all = items.data ?? [];

  const set = <K extends keyof FoundItemFieldValues>(field: K, value: FoundItemFieldValues[K]) =>
    onChange({ ...values, [field]: value });

  function setKind(kind: string) {
    const valuable = valuables.includes(kind.trim().toLocaleLowerCase('nl'));
    onChange({ ...values, kind, public: publicTouched ? values.public : !valuable });
  }

  return (
    <div className="space-y-5">
      <fieldset className="space-y-3">
        <legend className="mb-1 block text-sm font-medium">
          {t('lostFound.form.kind')}
          <span className="text-danger" aria-hidden="true">
            {' '}
            *
          </span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {commonKinds.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={values.kind === kind}
              onClick={() => setKind(kind)}
              className={chip(values.kind === kind)}
            >
              {kind}
            </button>
          ))}
        </div>
        <Field
          label={t('lostFound.form.otherKind')}
          error={showErrors && !values.kind.trim() ? t('lostFound.form.kindRequired') : undefined}
        >
          {(props) => (
            <>
              <input
                {...props}
                className={`${props.className} ${inputHeight}`}
                list="found-item-kinds"
                value={values.kind}
                onChange={(e) => setKind(e.target.value)}
              />
              <datalist id="found-item-kinds">
                {suggestions(
                  all.map((i) => i.kind),
                  commonKinds,
                ).map((kind) => (
                  <option key={kind} value={kind} />
                ))}
              </datalist>
            </>
          )}
        </Field>
      </fieldset>

      <Field label={t('lostFound.form.description')} hint={t('lostFound.form.descriptionHint')}>
        {(props) => (
          <input
            {...props}
            className={`${props.className} ${inputHeight}`}
            value={values.description}
            maxLength={300}
            onChange={(e) => set('description', e.target.value)}
          />
        )}
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t('lostFound.form.foundOn')}
          required
          error={showErrors && !values.foundOn ? t('lostFound.form.dateRequired') : undefined}
        >
          {(props) => (
            <input
              {...props}
              type="date"
              max={localDate()}
              className={`${props.className} ${inputHeight}`}
              value={values.foundOn}
              onChange={(e) => set('foundOn', e.target.value)}
            />
          )}
        </Field>
        <Field label={t('lostFound.form.foundAt')} hint={t('lostFound.form.foundAtHint')}>
          {(props) => (
            <>
              <input
                {...props}
                className={`${props.className} ${inputHeight}`}
                list="found-item-places"
                value={values.foundAt}
                maxLength={100}
                onChange={(e) => set('foundAt', e.target.value)}
              />
              <datalist id="found-item-places">
                {suggestions(all.map((i) => i.foundAt)).map((place) => (
                  <option key={place} value={place} />
                ))}
              </datalist>
            </>
          )}
        </Field>
      </div>

      <Field label={t('lostFound.form.storedAt')} hint={t('lostFound.form.storedAtHint')}>
        {(props) => (
          <>
            <input
              {...props}
              className={`${props.className} ${inputHeight}`}
              list="found-item-storage"
              value={values.storedAt}
              maxLength={100}
              onChange={(e) => set('storedAt', e.target.value)}
            />
            <datalist id="found-item-storage">
              {suggestions(all.map((i) => i.storedAt)).map((place) => (
                <option key={place} value={place} />
              ))}
            </datalist>
          </>
        )}
      </Field>

      <section aria-labelledby="found-item-owner" className="space-y-2">
        <h3 id="found-item-owner" className="text-sm font-medium">
          {t('lostFound.form.owner')}
        </h3>
        {values.owner ? (
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-medium">
              {[values.owner.readerName, values.owner.readerGroup].filter(Boolean).join(' · ')}
            </span>
            <button
              type="button"
              onClick={() => set('owner', undefined)}
              className="inline-flex min-h-11 items-center gap-1 px-2 text-sm text-accent underline underline-offset-4"
            >
              <X className="size-4" aria-hidden="true" />
              {t('lostFound.form.noOwner')}
            </button>
          </p>
        ) : (
          <ReaderPicker
            label={t('lostFound.form.ownerSearch')}
            hint={t('lostFound.form.ownerHint')}
            readers={owners}
            onOpen={() => setOwnersWanted(true)}
            onChoose={(reader) =>
              set('owner', {
                readerId: reader.id,
                readerName: `${reader.firstName} ${reader.lastName}`,
                readerGroup: reader.group,
              })
            }
          />
        )}
      </section>

      <label className="flex items-start gap-3 rounded-lg border border-line bg-surface p-3">
        <input
          type="checkbox"
          className="mt-1 size-5 accent-accent"
          checked={values.public && !values.owner}
          disabled={Boolean(values.owner)}
          onChange={(e) => {
            setPublicTouched(true);
            set('public', e.target.checked);
          }}
        />
        <span>
          <span className="block font-medium">{t('lostFound.form.public')}</span>
          <span className="block text-sm text-muted">
            {values.owner ? t('lostFound.form.publicOwner') : t('lostFound.form.publicHint')}
          </span>
        </span>
      </label>

      <Field label={t('lostFound.form.note')} hint={t('lostFound.form.noteHint')}>
        {(props) => (
          <textarea
            {...props}
            rows={2}
            maxLength={500}
            className={`${props.className} py-2`}
            value={values.note}
            onChange={(e) => set('note', e.target.value)}
          />
        )}
      </Field>
    </div>
  );
}
