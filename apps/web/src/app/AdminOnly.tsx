import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useIsAdmin } from '../lib/auth';
import { NoAccess } from './NoAccess';

/** Pages for administrators only. The API enforces the same rule; this keeps the screen honest. */
export function AdminOnly({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return useIsAdmin() ? children : <NoAccess>{t('auth.adminOnly')}</NoAccess>;
}
