import type { PublicFoundItem } from '@klasbak/shared';
import { Info, PackageSearch, Search, TriangleAlert, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Skeleton, StatusMessage, useErrorMessage } from '../../components/ui/Feedback';
import { ApiError } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { usePublicLostFound } from './api';
import { FoundItemPhoto } from './FoundItemPhoto';
import { kindsByCount, matchesSearch } from './items';

const MAX_KIND_CHIPS = 10;
const chip = (selected: boolean) =>
  `inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition ${
    selected
      ? 'border-accent bg-accent text-accent-ink'
      : 'border-line bg-surface text-ink hover:bg-surface-sunken'
  }`;

/**
 * For parents and pupils, mostly on a phone: is it here? Photos first, a filter per kind, and a
 * larger photo on a tap. No sign-in; only what the school chose to show.
 */
export function PublicLostFoundPage() {
  const { t } = useTranslation();
  const page = usePublicLostFound();
  const errorMessage = useErrorMessage();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [open, setOpen] = useState<PublicFoundItem>();

  const items = useMemo(() => page.data?.items ?? [], [page.data]);
  const kinds = useMemo(() => kindsByCount(items).slice(0, MAX_KIND_CHIPS), [items]);
  const visible = useMemo(
    () => items.filter((item) => (!kind || item.kind === kind) && matchesSearch(item, query)),
    [items, kind, query],
  );

  if (page.isError && page.error instanceof ApiError && page.error.code === 'MODULE_OFF') {
    return (
      <StatusMessage
        icon={<PackageSearch className="size-6" />}
        title={t('lostFound.publicPage.off.title')}
      >
        {t('lostFound.publicPage.off.hint')}
      </StatusMessage>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">
          {t('lostFound.publicPage.heading')}
        </h1>
        <p className="text-muted">{t('lostFound.publicPage.intro')}</p>
      </div>

      {page.data?.pickupInfo && (
        <div className="flex gap-3 rounded-xl bg-accent-soft p-4">
          <Info className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
          <p className="whitespace-pre-line">{page.data.pickupInfo}</p>
        </div>
      )}

      {page.isPending ? (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i}>
              <Skeleton className="aspect-square w-full" />
            </li>
          ))}
        </ul>
      ) : page.isError ? (
        <StatusMessage
          icon={<TriangleAlert className="size-6" />}
          title={errorMessage(page.error)}
          action={<Button onClick={() => void page.refetch()}>{t('errors.retry')}</Button>}
        />
      ) : items.length === 0 ? (
        <StatusMessage
          icon={<PackageSearch className="size-6" />}
          title={t('lostFound.publicPage.empty.title')}
        >
          {t('lostFound.publicPage.empty.hint')}
        </StatusMessage>
      ) : (
        <>
          <label className="relative block">
            <span className="sr-only">{t('lostFound.publicPage.search')}</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('lostFound.publicPage.search')}
              className="min-h-11 w-full rounded-lg border border-line bg-surface pl-9 pr-3"
            />
          </label>
          {kinds.length > 1 && (
            <div
              role="group"
              aria-label={t('lostFound.kindFilter')}
              className="flex flex-wrap gap-2"
            >
              {kinds.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={kind === value}
                  onClick={() => setKind(kind === value ? '' : value)}
                  className={chip(kind === value)}
                >
                  {value}
                </button>
              ))}
            </div>
          )}
          <p className="text-sm text-muted" aria-live="polite">
            {t('lostFound.count', { count: visible.length })}
          </p>
          {visible.length === 0 ? (
            <p className="text-muted">{t('lostFound.publicPage.noMatch')}</p>
          ) : (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {visible.map((item) => (
                <li key={item.id}>
                  <PublicItemCard item={item} onOpen={() => setOpen(item)} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <p className="text-sm text-muted">{t('lostFound.publicPage.valuables')}</p>
      <ItemDialog item={open} onClose={() => setOpen(undefined)} />
    </div>
  );
}

function PublicItemCard({ item, onOpen }: { item: PublicFoundItem; onOpen: () => void }) {
  const { t, i18n } = useTranslation();
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group block w-full space-y-2 rounded-xl border border-line bg-surface p-2 text-left hover:border-accent"
    >
      <FoundItemPhoto item={item} />
      <span className="block space-y-1 px-1 pb-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-medium group-hover:text-accent">{item.kind}</span>
          <span className="shrink-0 text-sm tabular-nums text-muted">
            {t('lostFound.number', { number: item.number })}
          </span>
        </span>
        {item.description && <span className="line-clamp-2 block text-sm">{item.description}</span>}
        <span className="block text-sm text-muted">
          {[formatDate(item.foundOn, i18n.language), item.foundAt].filter(Boolean).join(' · ')}
        </span>
      </span>
    </button>
  );
}

/** The large photo, in a native dialog: focus, Escape and the backdrop work as expected. */
function ItemDialog({ item, onClose }: { item?: PublicFoundItem; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (item && !dialog.current?.open) dialog.current?.showModal();
    if (!item && dialog.current?.open) dialog.current.close();
  }, [item]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close();
      }}
      aria-labelledby="found-item-dialog-title"
      className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-2xl bg-surface p-0 text-ink backdrop:bg-black/60"
    >
      {item && (
        <div className="space-y-4 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="found-item-dialog-title" className="text-xl font-semibold">
                {item.kind}
              </h2>
              <p className="font-display text-lg tabular-nums text-muted">
                {t('lostFound.number', { number: item.number })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="inline-flex size-11 items-center justify-center rounded-full hover:bg-surface-sunken"
              aria-label={t('lostFound.publicPage.close')}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <FoundItemPhoto item={item} size="large" />
          {item.description && <p>{item.description}</p>}
          <p className="text-sm text-muted">
            {t('lostFound.publicPage.foundOn', { date: formatDate(item.foundOn, i18n.language) })}
            {item.foundAt && ` · ${item.foundAt}`}
          </p>
          <p className="rounded-lg bg-accent-soft p-3 font-medium">
            {t('lostFound.publicPage.askFor', { number: item.number })}
          </p>
        </div>
      )}
    </dialog>
  );
}
