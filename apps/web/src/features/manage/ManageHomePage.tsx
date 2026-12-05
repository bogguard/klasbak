import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';
import { useAuth, useIsLibraryStaff } from '../../lib/auth';
import { SearchPage } from '../catalog/SearchPage';

/** The staff starting point: find a title to manage, or add a new one. */
export function ManageHomePage() {
  const { t } = useTranslation();
  const isLibraryStaff = useIsLibraryStaff();
  const roles = useAuth().session?.roles ?? [];
  // The ICT coordinator starts at the stock, the photographer at the photo days, the reception
  // at the lost and found.
  if (!isLibraryStaff) {
    const start = roles.includes('photographer')
      ? '/manage/photos'
      : roles.includes('lostfound')
        ? '/manage/lost-found'
        : '/manage/equipment';
    return <Navigate to={start} replace />;
  }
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
