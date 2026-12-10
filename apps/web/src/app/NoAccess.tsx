import { ShieldX } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StatusMessage } from '../components/ui/Feedback';

export function NoAccess({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <StatusMessage icon={<ShieldX className="size-6" />} title={t('auth.forbidden.title')}>
      {children}
    </StatusMessage>
  );
}
