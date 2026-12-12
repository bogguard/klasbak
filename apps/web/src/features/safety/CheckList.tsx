import type { SafetyPupil } from '@klasbak/shared';
import { useTranslation } from 'react-i18next';
import type { Check } from './deviceChecks';

/**
 * A class with, per pupil, "missing" and "absent today". Everyone is present until someone says
 * otherwise, so a complete class takes one tap on the button below the list. Used on the
 * teacher's phone and by staff who enter a paper sheet.
 */
export function CheckList({
  pupils,
  check,
  onChange,
}: {
  pupils: SafetyPupil[];
  check: Check;
  onChange: (check: Check) => void;
}) {
  const { t } = useTranslation();

  function toggle(id: string, state: 'missing' | 'absent') {
    const was = check[state].includes(id);
    const without = (ids: string[]) => ids.filter((other) => other !== id);
    const next = { ...check, missing: without(check.missing), absent: without(check.absent) };
    onChange(was ? next : { ...next, [state]: [...next[state], id] });
  }

  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
      {pupils.map(({ id, name }) => {
        const missing = check.missing.includes(id);
        const absent = check.absent.includes(id);
        return (
          <li
            key={id}
            className={`flex items-center gap-2 py-1.5 pr-2 pl-4 first:rounded-t-xl last:rounded-b-xl ${
              missing ? 'bg-danger-soft' : ''
            }`}
          >
            <span
              className={`min-w-0 flex-1 text-lg break-words ${
                missing ? 'font-semibold text-danger' : absent ? 'text-muted line-through' : ''
              }`}
            >
              {name}
            </span>
            <Toggle
              pressed={missing}
              label={t('safety.check.missing')}
              name={name}
              pressedClass="border-danger bg-danger text-surface"
              onClick={() => toggle(id, 'missing')}
            />
            <Toggle
              pressed={absent}
              label={t('safety.check.absent')}
              name={name}
              pressedClass="border-ink bg-ink text-surface"
              onClick={() => toggle(id, 'absent')}
            />
          </li>
        );
      })}
    </ul>
  );
}

function Toggle({
  pressed,
  label,
  name,
  pressedClass,
  onClick,
}: {
  pressed: boolean;
  label: string;
  name: string;
  pressedClass: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`${label}: ${name}`}
      onClick={onClick}
      className={`min-h-11 shrink-0 rounded-lg border px-3 text-sm font-medium ${
        pressed ? pressedClass : 'border-line bg-surface text-muted'
      }`}
    >
      {label}
    </button>
  );
}
