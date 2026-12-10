import { MODULE_LEVELS, MODULES, type Access, type Module } from '@klasbak/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { inputHeight } from '../../components/ui/Form';
import { useSettings } from '../circulation/api';

/** What someone may do: everything, or a level per module. */
export function AccessFields({
  access,
  onChange,
  error,
}: {
  access: Access;
  onChange: (access: Access) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  const id = useId();
  const modules = useSettings().data?.modules;
  // Access can be given before the school switches a module on; say so, or it looks broken.
  const isOff = (module: Module) => module !== 'library' && modules?.[module] === false;

  function setLevel(module: Module, level: string) {
    const { [module]: _previous, ...others } = access.modules;
    onChange({ ...access, modules: level ? { ...others, [module]: level } : others });
  }

  return (
    <fieldset className="space-y-3" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="font-sans text-sm font-medium">{t('access.label')}</legend>
      <label className="flex min-h-11 items-start gap-3 py-2">
        <input
          type="checkbox"
          checked={access.admin}
          onChange={(e) => onChange({ ...access, admin: e.target.checked })}
          className="mt-1 size-4 accent-[var(--accent)]"
        />
        <span>
          <span className="block font-medium">{t('access.admin')}</span>
          <span className="block text-sm text-muted">{t('access.adminHint')}</span>
        </span>
      </label>
      {!access.admin && (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {MODULES.map((module) => {
            const level = access.modules[module];
            const name = t(`manageNav.sections.${module}`);
            return (
              <li
                key={module}
                className="grid items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[1fr_12rem]"
              >
                <div>
                  <label htmlFor={`${id}-${module}`} className="font-medium">
                    {name}
                  </label>
                  {isOff(module) && (
                    <span className="text-sm text-muted"> ({t('access.moduleOff')})</span>
                  )}
                  <p id={`${id}-${module}-hint`} className="text-sm text-muted">
                    {level ? t(`access.hints.${module}.${level}`) : t('access.hints.none')}
                  </p>
                </div>
                <select
                  id={`${id}-${module}`}
                  aria-describedby={`${id}-${module}-hint`}
                  value={level ?? ''}
                  onChange={(e) => setLevel(module, e.target.value)}
                  className={`${inputHeight} w-full rounded-lg border border-line bg-surface px-3`}
                >
                  <option value="">{t('access.levels.none')}</option>
                  {MODULE_LEVELS[module].map((value) => (
                    <option key={value} value={value}>
                      {t(`access.levels.${value}`)}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
