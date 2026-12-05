import type { ReaderSummary } from '@klasbak/shared';
import { useMemo, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useErrorMessage } from '../../components/ui/Feedback';
import { Alert, Field, inputHeight } from '../../components/ui/Form';

const MAX_RESULTS = 8;

export const readerSummaryLabel = (r: Pick<ReaderSummary, 'firstName' | 'lastName' | 'group'>) =>
  [`${r.firstName} ${r.lastName}`, r.group].filter(Boolean).join(' · ');

/**
 * Finds a pupil or teacher by name, class or card number; scanning a card types the number and
 * presses Enter, which picks that reader at once. The list is fetched once the field is used.
 */
export function ReaderPicker({
  label,
  hint,
  readers,
  onOpen,
  onChoose,
}: {
  label: string;
  hint?: string;
  readers: { data?: ReaderSummary[]; isError: boolean; isSuccess: boolean; error: unknown };
  /** Called when the field gets focus: the moment to start fetching the readers. */
  onOpen: () => void;
  onChoose: (reader: ReaderSummary) => void;
}) {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('nl');
    if (!needle) return [];
    return (readers.data ?? [])
      .filter((r) =>
        [
          `${r.firstName} ${r.lastName}`,
          `${r.lastName} ${r.firstName}`,
          r.group,
          r.memberNumber,
        ].some((value) => value?.toLocaleLowerCase('nl').includes(needle)),
      )
      .slice(0, MAX_RESULTS);
  }, [readers.data, query]);

  function selectScanned(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const code = query.trim().toUpperCase();
    const card = readers.data?.find((r) => r.memberNumber.toUpperCase() === code);
    const only = matches.length === 1 ? matches[0] : undefined;
    const chosen = card ?? only;
    if (chosen) onChoose(chosen);
  }

  return (
    <div className="space-y-2">
      <Field label={label} hint={hint}>
        {(props) => (
          <input
            {...props}
            type="search"
            className={`${props.className} ${inputHeight}`}
            value={query}
            onFocus={onOpen}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={selectScanned}
            autoComplete="off"
          />
        )}
      </Field>
      {readers.isError && <Alert tone="danger">{errorMessage(readers.error)}</Alert>}
      {query.trim() && readers.isSuccess && matches.length === 0 && (
        <p className="text-sm text-muted">{t('readerPicker.noMatch')}</p>
      )}
      {matches.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {matches.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onChoose(r)}
                className="min-h-11 w-full px-3 py-2 text-left hover:bg-surface-sunken"
              >
                {readerSummaryLabel(r)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
