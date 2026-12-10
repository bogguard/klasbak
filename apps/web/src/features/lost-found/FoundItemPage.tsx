import { FOUND_ITEM_KEEP_CLOSED_DAYS, type FoundItem, type FoundItemStatus } from '@klasbak/shared';
import {
  ArrowLeft,
  EyeOff,
  Gift,
  Handshake,
  RotateCcw,
  Save,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { Button, Skeleton, StatusMessage, useErrorMessage } from '../../components/ui/Feedback';
import { Alert } from '../../components/ui/Form';
import { useCan } from '../../lib/auth';
import { formatDate, formatTimestampDate } from '../../lib/format';
import {
  useDeleteFoundItem,
  useFoundItem,
  useRemoveFoundItemPhoto,
  useReplaceFoundItemPhoto,
  useSetFoundItemStatus,
  useUpdateFoundItem,
} from './api';
import {
  FoundItemFields,
  fieldsOf,
  foundItemInput,
  isComplete,
  type FoundItemFieldValues,
} from './FoundItemFields';
import { FoundItemPhoto } from './FoundItemPhoto';
import { FoundItemStatusBadge } from './FoundItemStatusBadge';
import { PhotoPicker } from './PhotoPicker';

const smallAction =
  'inline-flex min-h-11 items-center gap-2 text-sm font-medium text-danger underline underline-offset-4';

export function FoundItemPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const manage = useCan('lostFound', 'manage');
  const query = useFoundItem(id);
  const errorMessage = useErrorMessage();

  const back = (
    <Link
      to="/manage/lost-found"
      className="inline-flex min-h-11 items-center gap-2 text-muted hover:text-ink"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {t('lostFound.back')}
    </Link>
  );

  if (query.isPending) return <Skeleton className="h-96 w-full" />;
  if (query.isError) {
    return (
      <div className="space-y-6">
        {back}
        <StatusMessage
          icon={<TriangleAlert className="size-6" />}
          title={errorMessage(query.error)}
        />
      </div>
    );
  }

  const item = query.data;
  return (
    <div className="max-w-3xl space-y-8">
      {back}
      <div className="grid gap-6 sm:grid-cols-[minmax(0,16rem)_1fr]">
        {manage ? <ItemPhoto item={item} /> : <FoundItemPhoto item={item} size="large" />}
        <Summary item={item} />
      </div>
      {manage ? (
        <>
          <StatusActions item={item} />
          <section aria-labelledby="found-item-details" className="space-y-4">
            <h2 id="found-item-details" className="text-xl font-semibold">
              {t('lostFound.item.details')}
            </h2>
            <Details item={item} />
          </section>
          <DeleteItem item={item} />
        </>
      ) : (
        item.note && <p className="whitespace-pre-line">{item.note}</p>
      )}
    </div>
  );
}

function Summary({ item }: { item: FoundItem }) {
  const { t, i18n } = useTranslation();
  return (
    <header className="space-y-2">
      <p className="text-muted">{item.kind}</p>
      <h1 className="text-3xl font-semibold tracking-tight">{item.description ?? item.kind}</h1>
      <p className="flex flex-wrap items-center gap-3">
        <span className="font-display text-2xl tabular-nums">
          {t('lostFound.number', { number: item.number })}
        </span>
        <FoundItemStatusBadge item={item} />
      </p>
      <dl className="space-y-1 text-sm">
        <div>
          <dt className="inline text-muted">{t('lostFound.item.found')} </dt>
          <dd className="inline">
            {[formatDate(item.foundOn, i18n.language), item.foundAt].filter(Boolean).join(' · ')}
          </dd>
        </div>
        {item.storedAt && (
          <div>
            <dt className="inline text-muted">{t('lostFound.item.storedAt')} </dt>
            <dd className="inline font-medium">{item.storedAt}</dd>
          </div>
        )}
        {item.owner && (
          <div>
            <dt className="inline text-muted">{t('lostFound.item.owner')} </dt>
            <dd className="inline font-medium">
              {[item.owner.readerName, item.owner.readerGroup].filter(Boolean).join(' · ')}
            </dd>
          </div>
        )}
      </dl>
      {!item.public && !item.owner && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <EyeOff className="size-4" aria-hidden="true" />
          {t('lostFound.item.notPublic')}
        </p>
      )}
    </header>
  );
}

/** A new photo is stored as soon as it is chosen: one step less than "choose, then save". */
function ItemPhoto({ item }: { item: FoundItem }) {
  const { t } = useTranslation();
  const replace = useReplaceFoundItemPhoto(item.id);
  const remove = useRemoveFoundItemPhoto(item.id);
  const errorMessage = useErrorMessage();
  const failed = replace.isError ? replace.error : remove.isError ? remove.error : undefined;
  return (
    <div className="space-y-2">
      <PhotoPicker
        current={<FoundItemPhoto key={item.photoKey} item={item} size="large" />}
        busy={replace.isPending || remove.isPending}
        onChange={(photo) => photo && replace.mutate(photo)}
      />
      {item.photoKey && (
        <button
          type="button"
          className={smallAction}
          disabled={remove.isPending}
          onClick={() => {
            if (window.confirm(t('lostFound.photo.confirmRemove'))) remove.mutate();
          }}
        >
          <Trash2 className="size-4" aria-hidden="true" />
          {t('lostFound.photo.remove')}
        </button>
      )}
      {failed !== undefined && <Alert tone="danger">{errorMessage(failed)}</Alert>}
    </div>
  );
}

function StatusActions({ item }: { item: FoundItem }) {
  const { t, i18n } = useTranslation();
  const setStatus = useSetFoundItemStatus(item.id);
  const errorMessage = useErrorMessage();
  const change = (status: FoundItemStatus) => setStatus.mutate(status);

  if (item.status !== 'open') {
    const closedAt = item.closedAt ?? item.updatedAt;
    const deletedOn = new Date(
      Date.parse(closedAt) + (FOUND_ITEM_KEEP_CLOSED_DAYS + 1) * 86_400_000,
    );
    return (
      <section className="space-y-3 rounded-xl border border-line bg-surface p-4">
        <p className="font-medium">
          {t(`lostFound.item.closed.${item.status}`, {
            date: formatTimestampDate(closedAt, i18n.language),
          })}
        </p>
        <p className="text-sm text-muted">
          {t('lostFound.item.deletedOn', {
            date: formatTimestampDate(deletedOn.toISOString(), i18n.language),
          })}
        </p>
        <Button variant="secondary" disabled={setStatus.isPending} onClick={() => change('open')}>
          <RotateCcw className="size-4" aria-hidden="true" />
          {t('lostFound.item.reopen')}
        </Button>
        {setStatus.isError && <Alert tone="danger">{errorMessage(setStatus.error)}</Alert>}
      </section>
    );
  }

  return (
    <section
      aria-labelledby="found-item-actions"
      className="space-y-3 rounded-xl border border-line bg-surface p-4"
    >
      <h2 id="found-item-actions" className="text-xl font-semibold">
        {t('lostFound.item.actions')}
      </h2>
      <div className="flex flex-wrap gap-2">
        <Button disabled={setStatus.isPending} onClick={() => change('returned')}>
          <Handshake className="size-4" aria-hidden="true" />
          {t('lostFound.item.markReturned')}
        </Button>
        <Button
          variant="secondary"
          disabled={setStatus.isPending}
          onClick={() => change('donated')}
        >
          <Gift className="size-4" aria-hidden="true" />
          {t('lostFound.item.markDonated')}
        </Button>
        <Button
          variant="secondary"
          disabled={setStatus.isPending}
          onClick={() => change('discarded')}
        >
          <Trash2 className="size-4" aria-hidden="true" />
          {t('lostFound.item.markDiscarded')}
        </Button>
      </div>
      {setStatus.isError && <Alert tone="danger">{errorMessage(setStatus.error)}</Alert>}
    </section>
  );
}

/**
 * The save lives outside the form: the form remounts after every change, so it starts from what
 * was just stored, and its feedback has to survive that.
 */
function Details({ item }: { item: FoundItem }) {
  const { t } = useTranslation();
  const update = useUpdateFoundItem(item.id);
  const errorMessage = useErrorMessage();
  return (
    <div className="space-y-4">
      <DetailsForm key={item.version} item={item} update={update} />
      {update.isError && <Alert tone="danger">{errorMessage(update.error)}</Alert>}
      {update.data?.version === item.version && (
        <Alert tone="success">{t('lostFound.item.saved')}</Alert>
      )}
    </div>
  );
}

function DetailsForm({
  item,
  update,
}: {
  item: FoundItem;
  update: ReturnType<typeof useUpdateFoundItem>;
}) {
  const { t } = useTranslation();
  const [values, setValues] = useState<FoundItemFieldValues>(() => fieldsOf(item));
  const [showErrors, setShowErrors] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    setShowErrors(true);
    if (!isComplete(values)) return;
    update.mutate({ item: foundItemInput(values), version: item.version });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FoundItemFields values={values} onChange={setValues} showErrors={showErrors} />
      <Button type="submit" disabled={update.isPending}>
        <Save className="size-4" aria-hidden="true" />
        {t('lostFound.item.save')}
      </Button>
    </form>
  );
}

function DeleteItem({ item }: { item: FoundItem }) {
  const { t } = useTranslation();
  const remove = useDeleteFoundItem(item.id);
  const navigate = useNavigate();
  const errorMessage = useErrorMessage();
  return (
    <section className="space-y-2 border-t border-line pt-6">
      <p className="text-sm text-muted">{t('lostFound.item.deleteHint')}</p>
      <button
        type="button"
        className={smallAction}
        disabled={remove.isPending}
        onClick={() => {
          if (!window.confirm(t('lostFound.item.confirmDelete', { number: item.number }))) return;
          remove.mutate(undefined, {
            onSuccess: () => void navigate('/manage/lost-found', { replace: true }),
          });
        }}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        {t('lostFound.item.delete')}
      </button>
      {remove.isError && <Alert tone="danger">{errorMessage(remove.error)}</Alert>}
    </section>
  );
}
