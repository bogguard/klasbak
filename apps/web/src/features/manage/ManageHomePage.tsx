import { Plus, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';
import { NoAccess } from '../../app/NoAccess';
import { useManageSections } from '../../app/ManageNav';
import { Button, Skeleton, StatusMessage, useErrorMessage } from '../../components/ui/Feedback';
import { useCan } from '../../lib/auth';
import { SearchPage } from '../catalog/SearchPage';
import { useSettings } from '../circulation/api';

/** The staff starting point: find a title to manage, or add a new one. */
export function ManageHomePage() {
  const { t } = useTranslation();
  if (!useCan('library', 'manage')) return <FirstPage />;
  return (
    <SearchPage
      heading={t('manage.heading')}
      titleLink={(id) => `/manage/titles/${id}`}
      headerAction={
        <Link
          to="/manage/titles/new"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 font-medium text-accent-ink hover:opacity-90"
        >
          <Plus className="size-4" aria-hidden="true" />
          {t('manage.newTitle')}
        </Link>
      }
    />
  );
}

/** Everyone else starts at the first page of their menu: the stock, the photo days, the loans… */
function FirstPage() {
  const { t } = useTranslation();
  const settings = useSettings();
  const errorMessage = useErrorMessage();
  const start = useManageSections()[0]?.tabs[0]?.to;
  if (start) return <Navigate to={start} replace />;
  if (settings.isPending) return <Skeleton className="h-40 w-full" />;
  if (settings.isError) {
    return (
      <StatusMessage
        icon={<TriangleAlert className="size-6" />}
        title={errorMessage(settings.error)}
        action={<Button onClick={() => void settings.refetch()}>{t('errors.retry')}</Button>}
      />
    );
  }
  // Their only module is switched off.
  return <NoAccess>{t('errors.MODULE_OFF')}</NoAccess>;
}
