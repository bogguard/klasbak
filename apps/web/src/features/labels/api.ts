import type { CopyLabel } from '@klasbak/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { shouldRetry } from '../../lib/api';
import { useAuthorizedApi } from '../../lib/auth';
import { PRINTED_BATCH_SIZE, sendInBatches } from '../../lib/batches';

const pendingKey = ['labels', 'pending'];

/** Copies whose barcode label still has to be printed. */
export function usePendingLabels() {
  const api = useAuthorizedApi();
  return useQuery({
    queryKey: pendingKey,
    queryFn: () => api<CopyLabel[]>('/api/catalog/labels/pending'),
    retry: shouldRetry,
  });
}

export function useMarkLabelsPrinted() {
  const api = useAuthorizedApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (codes: string[]) =>
      sendInBatches(codes, PRINTED_BATCH_SIZE, (batch) =>
        api<{ marked: number }>('/api/catalog/labels/printed', {
          method: 'POST',
          body: { codes: batch },
        }),
      ),
    // Also after an error: earlier batches may have left the queue already.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: pendingKey }),
        queryClient.invalidateQueries({ queryKey: ['staff-title'] }),
      ]),
  });
}
