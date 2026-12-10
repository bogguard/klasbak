import type {
  CheckClass,
  CheckStatus,
  ClassCheck,
  ClassCode,
  ClassReport,
  Evacuation,
  EvacuationDetail,
  EvacuationEvaluation,
  ReportClassRequest,
  SafetyClasses,
  SafetySetup,
  SafetySetupInput,
  StartEvacuationRequest,
} from '@klasbak/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, shouldRetry } from '../../lib/api';
import { useAuthorizedApi } from '../../lib/auth';

// ---------------------------------------------------------------- A class's phone (no sign-in)

/*
 * networkMode 'always': by default requests wait while the browser thinks it is offline, and a
 * page that silently waits is the last thing a teacher needs outside. They fail, and the page
 * says so.
 */
const post = <T>(path: string, body: unknown) =>
  apiRequest<T>(`/api/safety/public/${path}`, { method: 'POST', body });

export function useOpenClass() {
  return useMutation({
    mutationFn: (code: string) => post<CheckClass>('class', { code }),
    networkMode: 'always',
  });
}

export const checkStatusKey = (code: string) => ['evacuation-status', code];

export function useCheckStatus(code: string, waiting: boolean) {
  return useQuery({
    queryKey: checkStatusKey(code),
    queryFn: () => post<CheckStatus>('status', { code }),
    networkMode: 'always',
    retry: false,
    staleTime: 0,
    // Back from a locked screen: ask at once.
    refetchOnWindowFocus: 'always',
    refetchInterval: waiting ? 5_000 : 10_000,
  });
}

export function useReportClass(code: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ReportClassRequest) => post<CheckStatus>('report', body),
    networkMode: 'always',
    onSuccess: (status) => queryClient.setQueryData(checkStatusKey(code), status),
  });
}

// ---------------------------------------------------------------- Preparation

const setupKey = ['safety-setup'];

export function useSafetySetup() {
  const api = useAuthorizedApi();
  return useQuery({
    queryKey: setupKey,
    queryFn: () => api<SafetySetup>('/api/safety/setup'),
    retry: shouldRetry,
  });
}

/**
 * Takes a change, not a whole setup, so ticking several items in a row works: each shows at
 * once, and they are saved one after the other (the scope), each on top of the previous version.
 */
export function useChangeSetup() {
  const api = useAuthorizedApi();
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'safety-setup' },
    onMutate: (change: Partial<SafetySetupInput>) => {
      queryClient.setQueryData<SafetySetup>(
        setupKey,
        (current) => current && { ...current, ...change },
      );
    },
    mutationFn: () => {
      const current = queryClient.getQueryData<SafetySetup>(setupKey);
      if (!current) throw new Error('The setup was not loaded');
      const { version, ...setup } = current;
      return api<SafetySetup>('/api/safety/setup', { method: 'PUT', body: { setup, version } });
    },
    onSuccess: ({ version }) => {
      queryClient.setQueryData<SafetySetup>(
        setupKey,
        (current) => current && { ...current, version },
      );
    },
    onError: () => queryClient.invalidateQueries({ queryKey: setupKey }),
  });
}

/** Every class with its pupils: only for who may change things. */
export function useSafetyClasses(enabled = true) {
  const api = useAuthorizedApi();
  return useQuery({
    queryKey: ['safety-classes'],
    queryFn: () => api<SafetyClasses>('/api/safety/classes'),
    enabled,
    retry: shouldRetry,
    staleTime: 5 * 60_000,
  });
}

export function useClassCodes() {
  const api = useAuthorizedApi();
  return useMutation({
    mutationFn: () => api<ClassCode[]>('/api/safety/codes', { method: 'POST' }),
  });
}

export function useRenewClassCode() {
  const api = useAuthorizedApi();
  return useMutation({
    mutationFn: (group: string) =>
      api<ClassCode>('/api/safety/codes/renew', { method: 'POST', body: { group } }),
  });
}

// ---------------------------------------------------------------- Evacuations

const evacuationsKey = ['evacuations'];
const evacuationKey = (id: string) => ['evacuation', id];
const path = (id: string) => `/api/safety/evacuations/${encodeURIComponent(id)}`;

export function useEvacuations() {
  const api = useAuthorizedApi();
  return useQuery({
    queryKey: evacuationsKey,
    queryFn: () => api<Evacuation[]>('/api/safety/evacuations'),
    retry: shouldRetry,
    // A colleague may just have started one.
    refetchInterval: 15_000,
    refetchOnWindowFocus: 'always',
  });
}

export function useEvacuation(id: string) {
  const api = useAuthorizedApi();
  return useQuery({
    queryKey: evacuationKey(id),
    queryFn: () => api<EvacuationDetail>(path(id)),
    networkMode: 'always',
    retry: shouldRetry,
    refetchOnWindowFocus: 'always',
    refetchInterval: (query) => (query.state.data?.evacuation.endedAt ? false : 3_000),
  });
}

export function useStartEvacuation() {
  const api = useAuthorizedApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: StartEvacuationRequest) =>
      api<Evacuation>('/api/safety/evacuations', { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: evacuationsKey }),
  });
}

function useRefreshEvacuation(id: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: evacuationKey(id) }),
      queryClient.invalidateQueries({ queryKey: evacuationsKey }),
    ]);
}

export function useDeskReport(id: string) {
  const api = useAuthorizedApi();
  return useMutation({
    mutationFn: (body: ClassCheck & { group: string }) =>
      api<ClassReport>(`${path(id)}/reports`, { method: 'POST', body }),
    onSuccess: useRefreshEvacuation(id),
  });
}

export function usePupilFound(id: string) {
  const api = useAuthorizedApi();
  return useMutation({
    mutationFn: (body: { group: string; pupilId: string }) =>
      api<ClassReport>(`${path(id)}/found`, { method: 'POST', body }),
    onSuccess: useRefreshEvacuation(id),
  });
}

export function useEvacuationStep(id: string, step: 'cleared' | 'end') {
  const api = useAuthorizedApi();
  return useMutation({
    mutationFn: () => api<Evacuation>(`${path(id)}/${step}`, { method: 'POST' }),
    onSuccess: useRefreshEvacuation(id),
  });
}

export function useSaveEvaluation(id: string) {
  const api = useAuthorizedApi();
  return useMutation({
    mutationFn: (body: { evaluation: EvacuationEvaluation; version: number }) =>
      api<Evacuation>(`${path(id)}/evaluation`, { method: 'PUT', body }),
    onSuccess: useRefreshEvacuation(id),
  });
}

export function useDeleteEvacuation(id: string) {
  const api = useAuthorizedApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<undefined>(path(id), { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: evacuationsKey }),
  });
}
