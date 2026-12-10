import { localDate, type FoundItem } from '@klasbak/shared';
import {
  Copy,
  EyeOff,
  ExternalLink,
  PackageSearch,
  Plus,
  Printer,
  Save,
  Search,
  Sparkles,
  TriangleAlert,
  UserRound,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import {
  Badge,
  Button,
  Skeleton,
  StatusMessage,
  useErrorMessage,
} from '../../components/ui/Feedback';
import { Alert, Field } from '../../components/ui/Form';
import { useCan } from '../../lib/auth';
import { useConfig } from '../../lib/config';
import { formatDate } from '../../lib/format';
import { loadLogo } from '../labels/pdf';
import { useFoundItems, useLostFoundSettings, useSaveLostFoundSettings } from './api';
import { FoundItemPhoto } from './FoundItemPhoto';
import { FoundItemStatusBadge } from './FoundItemStatusBadge';
import {
  daysWaiting,
  FOUND_ITEM_VIEWS,
  kindsByCount,
  matchesSearch,
  matchesView,
  ownerSlips,
  type FoundItemView,
} from './items';
import { ownerSlipsPdf, posterPdf } from './pdf';

const linkButton = 'inline-flex min-h-11 items-center gap-2 rounded-lg px-4 font-medium transition';
const chip = (selected: boolean) =>
  `inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition ${
    selected
      ? 'border-accent bg-accent text-accent-ink'
      : 'border-line bg-surface text-ink hover:bg-surface-sunken'
  }`;
const MAX_KIND_CHIPS = 8;

/** Where the people who keep the lost and found start: what is waiting, and for whom. */
export function LostFoundPage() {
  const { t } = useTranslation();
  const manage = useCan('lostFound', 'manage');
  const items = useFoundItems();
  const errorMessage = useErrorMessage();
  const [params, setParams] = useSearchParams();
  const view = (FOUND_ITEM_VIEWS as readonly string[]).includes(params.get('view') ?? '')
    ? (params.get('view') as FoundItemView)
    : 'open';
  const kind = params.get('kind') ?? '';
  const [query, setQuery] = useState('');
  const today = localDate();

  const all = useMemo(() => items.data ?? [], [items.data]);
  const inView = useMemo(() => all.filter((item) => matchesView(item, view)), [all, view]);
  const kinds = useMemo(() => kindsByCount(inView).slice(0, MAX_KIND_CHIPS), [inView]);
  const visible = useMemo(
    () => inView.filter((item) => (!kind || item.kind === kind) && matchesSearch(item, query)),
    [inView, kind, query],
  );

  function setFilter(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name === 'view') next.delete('kind');
    setParams(next, { replace: true });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{t('lostFound.heading')}</h1>
        {manage && (
          <div className="flex flex-wrap gap-2">
            <Link
              to="/manage/lost-found/cleanup"
              className={`${linkButton} border border-line bg-surface hover:bg-surface-sunken`}
            >
              <Sparkles className="size-4" aria-hidden="true" />
              {t('lostFound.cleanup.link')}
            </Link>
            <Link
              to="/manage/lost-found/new"
              className={`${linkButton} bg-accent text-accent-ink hover:opacity-90`}
            >
              <Plus className="size-4" aria-hidden="true" />
              {t('lostFound.add')}
            </Link>
          </div>
        )}
      </div>

      {items.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : items.isError ? (
        <StatusMessage
          icon={<TriangleAlert className="size-6" />}
          title={errorMessage(items.error)}
          action={<Button onClick={() => void items.refetch()}>{t('errors.retry')}</Button>}
        />
      ) : (
        <>
          <div
            role="group"
            aria-label={t('lostFound.views.label')}
            className="flex flex-wrap gap-2"
          >
            {FOUND_ITEM_VIEWS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setFilter('view', value === 'open' ? '' : value)}
                className={chip(view === value)}
              >
                {t(`lostFound.views.${value}`)}
                <span className="tabular-nums opacity-80">
                  {all.filter((item) => matchesView(item, value)).length}
                </span>
              </button>
            ))}
          </div>

          {view === 'owner' && <OwnerSlips items={inView} />}

          {inView.length === 0 ? (
            <EmptyView view={view} />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <label className="relative min-w-60 flex-1">
                  <span className="sr-only">{t('lostFound.search')}</span>
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t('lostFound.search')}
                    className="min-h-11 w-full rounded-lg border border-line bg-surface pl-9 pr-3"
                  />
                </label>
              </div>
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
                      onClick={() => setFilter('kind', kind === value ? '' : value)}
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
                <p className="text-muted">{t('lostFound.noMatch')}</p>
              ) : (
                <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {visible.map((item) => (
                    <li key={item.id}>
                      <ItemCard item={item} today={today} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      )}

      <PublicPage />
    </div>
  );
}

function ItemCard({ item, today }: { item: FoundItem; today: string }) {
  const { t, i18n } = useTranslation();
  const waiting = daysWaiting(item, today);
  return (
    <Link
      to={`/manage/lost-found/${item.id}`}
      className="group block space-y-2 rounded-xl border border-line bg-surface p-2 hover:border-accent"
    >
      <FoundItemPhoto item={item} />
      <div className="space-y-1 px-1 pb-1">
        <p className="flex items-baseline justify-between gap-2">
          <span className="font-medium group-hover:text-accent">{item.kind}</span>
          <span className="shrink-0 text-sm tabular-nums text-muted">
            {t('lostFound.number', { number: item.number })}
          </span>
        </p>
        {item.description && <p className="line-clamp-2 text-sm">{item.description}</p>}
        <p className="text-sm text-muted">
          {item.status === 'open'
            ? t('lostFound.waiting', { count: waiting })
            : formatDate(item.foundOn, i18n.language)}
        </p>
        <div className="flex flex-wrap gap-1">
          {item.status !== 'open' && <FoundItemStatusBadge item={item} />}
          {item.owner && (
            <Badge tone="success">
              <UserRound className="mr-1 size-3.5" aria-hidden="true" />
              {[item.owner.readerName, item.owner.readerGroup].filter(Boolean).join(' · ')}
            </Badge>
          )}
          {!item.public && !item.owner && (
            <Badge>
              <EyeOff className="mr-1 size-3.5" aria-hidden="true" />
              {t('lostFound.notPublic')}
            </Badge>
          )}
        </div>
      </div>
    </Link>
  );
}

function EmptyView({ view }: { view: FoundItemView }) {
  const { t } = useTranslation();
  const manage = useCan('lostFound', 'manage');
  return (
    <StatusMessage
      icon={<PackageSearch className="size-6" />}
      title={t(`lostFound.empty.${view}.title`)}
      action={
        manage && (view === 'open' || view === 'all') ? (
          <Link
            to="/manage/lost-found/new"
            className={`${linkButton} bg-accent text-accent-ink hover:opacity-90`}
          >
            <Plus className="size-4" aria-hidden="true" />
            {t('lostFound.add')}
          </Link>
        ) : undefined
      }
    >
      {/* The other hints say how to add or change something. */}
      {(manage || view === 'closed') && t(`lostFound.empty.${view}.hint`)}
    </StatusMessage>
  );
}

/** Pupils whose name was on something get a slip through their class teacher. */
function OwnerSlips({ items }: { items: FoundItem[] }) {
  const { t, i18n } = useTranslation();
  const { libraryName, logoKey } = useConfig();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const slips = useMemo(() => ownerSlips(items), [items]);
  if (slips.length === 0) return null;

  async function print() {
    setBusy(true);
    setFailed(false);
    try {
      const doc = await ownerSlipsPdf(
        slips,
        libraryName,
        {
          heading: t('lostFound.slips.heading'),
          intro: t('lostFound.slips.intro'),
          line: (item) =>
            [
              t('lostFound.number', { number: item.number }),
              item.storedAt && t('lostFound.slips.storedAt', { place: item.storedAt }),
            ]
              .filter(Boolean)
              .join(' · '),
          more: (count) => t('lostFound.slips.more', { count }),
          printedOn: t('loans.printedOn', { date: formatDate(localDate(), i18n.language) }),
        },
        await loadLogo(logoKey),
      );
      doc.save(`${t('lostFound.slips.fileName')}.pdf`);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-line bg-surface p-4">
      <p className="text-sm text-muted">{t('lostFound.slips.explanation')}</p>
      <Button variant="secondary" disabled={busy} onClick={() => void print()}>
        <Printer className="size-4" aria-hidden="true" />
        {t('lostFound.slips.print', { count: slips.length })}
      </Button>
      {failed && <Alert tone="danger">{t('errors.UNKNOWN')}</Alert>}
    </div>
  );
}

/** The page for parents and pupils: where it is, how to share it, and what it says. */
function PublicPage() {
  const { t } = useTranslation();
  const manage = useCan('lostFound', 'manage');
  const { libraryName, logoKey } = useConfig();
  const settings = useLostFoundSettings();
  const save = useSaveLostFoundSettings();
  const errorMessage = useErrorMessage();
  const url = `${window.location.origin}/verloren`;
  const [copied, setCopied] = useState(false);
  const [posterBusy, setPosterBusy] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function poster() {
    setPosterBusy(true);
    setPosterFailed(false);
    try {
      const doc = await posterPdf(
        url,
        libraryName,
        {
          heading: t('lostFound.poster.heading'),
          body: t('lostFound.poster.body'),
          scan: t('lostFound.poster.scan'),
          pickupInfo: settings.data?.pickupInfo,
        },
        await loadLogo(logoKey),
      );
      doc.save(`${t('lostFound.poster.fileName')}.pdf`);
    } catch {
      setPosterFailed(true);
    } finally {
      setPosterBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="lost-found-public"
      className="space-y-4 rounded-xl border border-line bg-surface p-4"
    >
      <h2 id="lost-found-public" className="text-xl font-semibold">
        {t('lostFound.public.heading')}
      </h2>
      <p className="text-sm text-muted">{t('lostFound.public.explanation')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <a
          href="/verloren"
          target="_blank"
          rel="noreferrer"
          className={`${linkButton} border border-line bg-surface hover:bg-surface-sunken`}
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          {t('lostFound.public.open')}
        </a>
        <Button variant="secondary" onClick={() => void copy()}>
          <Copy className="size-4" aria-hidden="true" />
          {copied ? t('lostFound.public.copied') : t('lostFound.public.copy')}
        </Button>
        <Button variant="secondary" disabled={posterBusy} onClick={() => void poster()}>
          <Printer className="size-4" aria-hidden="true" />
          {t('lostFound.public.poster')}
        </Button>
      </div>
      {posterFailed && <Alert tone="danger">{t('errors.UNKNOWN')}</Alert>}
      {/* Remounted with what was saved; the feedback lives out here so it survives that. */}
      {manage && settings.isSuccess && (
        <PickupInfoForm
          key={settings.data.pickupInfo ?? ''}
          initial={settings.data.pickupInfo}
          save={save}
        />
      )}
      {settings.isError && <Alert tone="danger">{errorMessage(settings.error)}</Alert>}
      {save.isError && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
      {save.isSuccess && <Alert tone="success">{t('lostFound.public.saved')}</Alert>}
    </section>
  );
}

function PickupInfoForm({
  initial,
  save,
}: {
  initial?: string;
  save: ReturnType<typeof useSaveLostFoundSettings>;
}) {
  const { t } = useTranslation();
  const [pickupInfo, setPickupInfo] = useState(initial ?? '');

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate({ pickupInfo: pickupInfo.trim() || undefined });
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label={t('lostFound.public.pickupInfo')} hint={t('lostFound.public.pickupInfoHint')}>
        {(props) => (
          <textarea
            {...props}
            rows={3}
            maxLength={500}
            className={`${props.className} py-2`}
            value={pickupInfo}
            onChange={(e) => setPickupInfo(e.target.value)}
          />
        )}
      </Field>
      <Button type="submit" variant="secondary" disabled={save.isPending}>
        <Save className="size-4" aria-hidden="true" />
        {t('lostFound.public.save')}
      </Button>
    </form>
  );
}
