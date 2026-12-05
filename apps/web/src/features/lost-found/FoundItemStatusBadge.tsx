import type { FoundItem, FoundItemStatus } from '@klasbak/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '../../components/ui/Feedback';

const TONES: Record<FoundItemStatus, 'success' | 'neutral' | 'warning'> = {
  open: 'warning',
  returned: 'success',
  donated: 'neutral',
  discarded: 'neutral',
};

export function FoundItemStatusBadge({ item }: { item: Pick<FoundItem, 'status'> }) {
  const { t } = useTranslation();
  return <Badge tone={TONES[item.status]}>{t(`lostFound.status.${item.status}`)}</Badge>;
}
