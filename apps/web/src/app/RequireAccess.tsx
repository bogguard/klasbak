import type { Level, Module } from '@klasbak/shared';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';
import { useCan } from '../lib/auth';
import { NoAccess } from './NoAccess';

/**
 * The pages of one module, for who has this level in it. The API enforces the same rule; this
 * shows a clear message instead of a page that can't load or save.
 */
export function RequireAccess<M extends Module>({ module, level }: { module: M; level: Level<M> }) {
  const { t } = useTranslation();
  return useCan(module, level) ? <Outlet /> : <NoAccess>{t('auth.forbidden.body')}</NoAccess>;
}
