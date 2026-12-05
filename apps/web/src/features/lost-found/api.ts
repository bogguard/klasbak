import type {
  CreateFoundItemRequest,
  FoundItem,
  FoundItemInput,
  FoundItemPhoto,
  FoundItemStatus,
  LostFoundSettings,
  PublicLostFound,
  ReaderSummary,
} from '@klasbak/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, shouldRetry } from '../../lib/api';
import { useAuthorizedApi } from '../../lib/auth';

const itemsKey = ['found-items'];
const itemKey = (id: string) => ['found-item', id];
const settingsKey = ['lost-found-settings'];
const base = '/api/lost-found';

export function useFoundItems() {
  const api = useAuthorizedApi();
  return useQuery({
    queryKey: itemsKey,
    queryFn: () => api<FoundItem[]>(`${base}/items`),
    retry: shouldRetry,
  });
}

export function useFoundItem(id: string) {
  const api = useAuthorizedApi();
  return useQuery({
    queryKey: itemKey(id),
    queryFn: () => api<FoundItem>(`${base}/items/${encodeURIComponent(id)}`),
    retry: shouldRetry,
  });
}

/** Only fetched once someone looks for the pupil whose name is on an item. */
export function useOwners(enabled: boolean) {
  const api = useAuthorizedApi();
  return useQuery({
    queryKey: ['found-item-owners'],
    queryFn: () => api<ReaderSummary[]>(`${base}/owners`),
    retry: shouldRetry,
    enabled,
  });
}

export function useCreateFoundItem() {
  const api = useAuthorizedApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateFoundItemRequest) =>
      api<FoundItem>(`${base}/items`, { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: itemsKey }),
  });
}

/** Everything that changes an item also shows in the list. */
function useItemMutation<T>(id: string, request: (value: T) => Promise<FoundItem>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (item) => {
      queryClient.setQueryData(itemKey(id), item);
      return queryClient.invalidateQueries({ queryKey: itemsKey });
    },
  });
}

export function useUpdateFoundItem(id: string) {
  const api = useAuthorizedApi();
  return useItemMutation(id, (body: { item: FoundItemInput; version: number }) =>
    api<FoundItem>(`${base}/items/${id}`, { method: 'PUT', body }),
  );
}

export function useSetFoundItemStatus(id: string) {
  const api = useAuthorizedApi();
  return useItemMutation(id, (status: FoundItemStatus) =>
    api<FoundItem>(`${base}/items/${id}/status`, { method: 'POST', body: { status } }),
  );
}

export function useReplaceFoundItemPhoto(id: string) {
  const api = useAuthorizedApi();
  return useItemMutation(id, (photo: FoundItemPhoto) =>
    api<FoundItem>(`${base}/items/${id}/photo`, { method: 'PUT', body: photo }),
  );
}

export function useRemoveFoundItemPhoto(id: string) {
  const api = useAuthorizedApi();
  return useItemMutation(id, () =>
    api<FoundItem>(`${base}/items/${id}/photo`, { method: 'DELETE' }),
  );
}

export function useDeleteFoundItem(id: string) {
  const api = useAuthorizedApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<undefined>(`${base}/items/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: itemKey(id) });
      return queryClient.invalidateQueries({ queryKey: itemsKey });
    },
  });
}

export function useCloseFoundItems() {
  const api = useAuthorizedApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { ids: string[]; status: 'donated' | 'discarded' }) =>
      api<{ closed: number }>(`${base}/items/close`, { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: itemsKey }),
  });
}

export function useLostFoundSettings() {
  const api = useAuthorizedApi();
  return useQuery({
    queryKey: settingsKey,
    queryFn: () => api<LostFoundSettings>(`${base}/settings`),
    retry: shouldRetry,
  });
}

export function useSaveLostFoundSettings() {
  const api = useAuthorizedApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LostFoundSettings) =>
      api<LostFoundSettings>(`${base}/settings`, { method: 'PUT', body }),
    onSuccess: (settings) => queryClient.setQueryData(settingsKey, settings),
  });
}

/** For parents and pupils: no sign-in. */
export function usePublicLostFound() {
  return useQuery({
    queryKey: ['public-lost-found'],
    queryFn: () => apiGet<PublicLostFound>(`${base}/public`),
    retry: shouldRetry,
  });
}
