import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { Button, Skeleton, StatusMessage, useErrorMessage } from '../../components/ui/Feedback';
import { useEvacuation } from './api';
import { EvacuationBoard } from './EvacuationBoard';
import { EvacuationReport } from './EvacuationReport';

/** The live overview while it goes on; the report and evaluation afterwards. */
export function EvacuationPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const query = useEvacuation(id);
  const errorMessage = useErrorMessage();

  if (query.isPending) return <Skeleton className="h-64 w-full" />;
  if (!query.data) {
    return (
      <StatusMessage
        icon={<TriangleAlert className="size-6" />}
        title={errorMessage(query.error)}
        action={<Button onClick={() => void query.refetch()}>{t('errors.retry')}</Button>}
      />
    );
  }
  return query.data.evacuation.endedAt ? (
    <EvacuationReport detail={query.data} />
  ) : (
    <EvacuationBoard
      detail={query.data}
      receivedAt={query.dataUpdatedAt}
      noConnection={query.isError || query.failureCount > 0}
    />
  );
}
