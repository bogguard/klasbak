import { FOUND_ITEM_BATCH_MAX, localDate, type FoundItem } from '@klasbak/shared';
import { ArrowLeft, EyeOff, Gift, Trash2, TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  Badge,
  Button,
  Skeleton,
  StatusMessage,
  useErrorMessage,
} from '../../components/ui/Feedback';
import { Alert, Field, inputHeight } from '../../components/ui/Form';
import { formatDate } from '../../lib/format';
import { useCloseFoundItems, useFoundItems } from './api';
import { FoundItemPhoto } from './FoundItemPhoto';
import { cleanupCandidates } from './items';

const DEFAULT_WEEKS = 4;

/**
 * Once a term (or whenever the box is full): what nobody came for goes to a good cause or out,
 * in one go. Valuables and items with a known owner are never picked by default.
 */
export function CleanUpPage() {
  const { t, i18n } = useTranslation();
  const items = useFoundItems();
  const close = useCloseFoundItems();
  const errorMessage = useErrorMessage();
  const [before, setBefore] = useState(() =>
    localDate(new Date(Date.now() - DEFAULT_WEEKS * 7 * 86_400_000)),
  );
  // What was unticked (or ticked, for valuables) by hand; the rest follows the defaults.
  const [toggled, setToggled] = useState<Set<string>>(new Set());

  const candidates = useMemo(
    () => cleanupCandidates(items.data ?? [], before).slice(0, FOUND_ITEM_BATCH_MAX),
    [items.data, before],
  );
  const isChosen = (item: FoundItem) => item.public !== toggled.has(item.id);
  const chosen = candidates.filter(isChosen);

  function toggle(id: string) {
    const next = new Set(toggled);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setToggled(next);
  }

  function closeChosen(status: 'donated' | 'discarded') {
    if (!window.confirm(t(`lostFound.cleanup.confirm.${status}`, { count: chosen.length }))) return;
    close.mutate(
      { ids: chosen.map((item) => item.id), status },
      { onSuccess: () => setToggled(new Set()) },
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <Link
        to="/manage/lost-found"
        className="inline-flex min-h-11 items-center gap-2 text-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t('lostFound.back')}
      </Link>
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t('lostFound.cleanup.heading')}</h1>
        <p className="text-muted">{t('lostFound.cleanup.intro')}</p>
      </div>

      <Field label={t('lostFound.cleanup.before')} hint={t('lostFound.cleanup.beforeHint')}>
        {(props) => (
          <input
            {...props}
            type="date"
            max={localDate()}
            className={`${props.className} ${inputHeight} w-48`}
            value={before}
            onChange={(e) => {
              setBefore(e.target.value);
              setToggled(new Set());
            }}
          />
        )}
      </Field>

      {close.isSuccess && (
        <Alert tone="success">{t('lostFound.cleanup.done', { count: close.data.closed })}</Alert>
      )}
      {close.isError && <Alert tone="danger">{errorMessage(close.error)}</Alert>}

      {items.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : items.isError ? (
        <StatusMessage
          icon={<TriangleAlert className="size-6" />}
          title={errorMessage(items.error)}
          action={<Button onClick={() => void items.refetch()}>{t('errors.retry')}</Button>}
        />
      ) : candidates.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-4 text-muted">
          {t('lostFound.cleanup.none')}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {candidates.map((item) => (
              <li key={item.id}>
                <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-surface-sunken">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-accent"
                    checked={isChosen(item)}
                    onChange={() => toggle(item.id)}
                  />
                  <span className="w-14 shrink-0">
                    <FoundItemPhoto item={item} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {item.kind}{' '}
                      <span className="text-sm font-normal tabular-nums text-muted">
                        {t('lostFound.number', { number: item.number })}
                      </span>
                    </span>
                    {item.description && (
                      <span className="block truncate text-sm">{item.description}</span>
                    )}
                    <span className="block text-sm text-muted">
                      {formatDate(item.foundOn, i18n.language)}
                      {item.storedAt && ` · ${item.storedAt}`}
                    </span>
                  </span>
                  {!item.public && (
                    <Badge tone="warning">
                      <EyeOff className="mr-1 size-3.5" aria-hidden="true" />
                      {t('lostFound.cleanup.valuable')}
                    </Badge>
                  )}
                </label>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted" aria-live="polite">
            {t('lostFound.cleanup.chosen', { count: chosen.length, total: candidates.length })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={chosen.length === 0 || close.isPending}
              onClick={() => closeChosen('donated')}
            >
              <Gift className="size-4" aria-hidden="true" />
              {t('lostFound.cleanup.donate', { count: chosen.length })}
            </Button>
            <Button
              variant="secondary"
              disabled={chosen.length === 0 || close.isPending}
              onClick={() => closeChosen('discarded')}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              {t('lostFound.cleanup.discard', { count: chosen.length })}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
