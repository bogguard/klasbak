import type { FoundItem } from '@klasbak/shared';
import { ArrowLeft, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button, useErrorMessage } from '../../components/ui/Feedback';
import { Alert } from '../../components/ui/Form';
import { useCreateFoundItem } from './api';
import {
  emptyFoundItemFields,
  FoundItemFields,
  foundItemInput,
  isComplete,
  type FoundItemFieldValues,
} from './FoundItemFields';
import { PhotoPicker, type PreparedPhoto } from './PhotoPicker';

/**
 * Adding what was found, usually on a phone next to the box: photo, kind, save, next. After
 * saving the form starts again (same day and place to keep it), with the number to write on
 * the tag.
 */
export function NewFoundItemPage() {
  const { t } = useTranslation();
  const create = useCreateFoundItem();
  const errorMessage = useErrorMessage();
  const [values, setValues] = useState<FoundItemFieldValues>(() => emptyFoundItemFields());
  const [photo, setPhoto] = useState<PreparedPhoto>();
  const [showErrors, setShowErrors] = useState(false);
  const [saved, setSaved] = useState<FoundItem>();
  // A new form after each save, so nothing of the previous item lingers in it.
  const [round, setRound] = useState(0);

  function submit(event: FormEvent) {
    event.preventDefault();
    setShowErrors(true);
    if (!isComplete(values) || create.isPending) return;
    create.mutate(
      { item: foundItemInput(values), photo },
      {
        onSuccess: (item) => {
          setSaved(item);
          setValues({ ...emptyFoundItemFields(item), foundOn: values.foundOn });
          setPhoto(undefined);
          setShowErrors(false);
          setRound((r) => r + 1);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      },
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <Link
        to="/manage/lost-found"
        className="inline-flex min-h-11 items-center gap-2 text-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t('lostFound.back')}
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight">{t('lostFound.new.heading')}</h1>

      {saved && (
        <Alert
          tone="success"
          action={
            <Link
              to={`/manage/lost-found/${saved.id}`}
              className="inline-flex min-h-11 items-center px-2 font-medium underline underline-offset-4"
            >
              {t('lostFound.new.view')}
            </Link>
          }
        >
          <span className="block font-medium">
            {t('lostFound.new.saved', { number: saved.number, kind: saved.kind })}
          </span>
          <span className="block text-sm">{t('lostFound.new.savedHint')}</span>
        </Alert>
      )}

      <form key={round} onSubmit={submit} noValidate className="space-y-6">
        <PhotoPicker photo={photo} onChange={setPhoto} busy={create.isPending} />
        <FoundItemFields values={values} onChange={setValues} showErrors={showErrors} />
        {create.isError && <Alert tone="danger">{errorMessage(create.error)}</Alert>}
        <Button type="submit" disabled={create.isPending} className="w-full sm:w-auto">
          <Save className="size-4" aria-hidden="true" />
          {create.isPending ? t('lostFound.new.saving') : t('lostFound.new.save')}
        </Button>
      </form>
    </div>
  );
}
