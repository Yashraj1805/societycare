import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, errMsg, POLL_MS } from './api';
import type { ActivityItem, Analytics, Complaint, Notification, Settings, Society, User } from './types';

export function useComplaints(params: Record<string, string | undefined> = {}) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString();
  return useQuery({ queryKey: ['complaints', qs], queryFn: () => api<Complaint[]>(`/complaints${qs ? `?${qs}` : ''}`), refetchInterval: POLL_MS });
}

export function useComplaint(id: string | undefined) {
  return useQuery({ queryKey: ['complaint', id], queryFn: () => api<Complaint>(`/complaints/${id}`), enabled: !!id, retry: false, refetchInterval: POLL_MS });
}

export function useAnalytics(societyId?: string) {
  return useQuery({
    queryKey: ['analytics', societyId ?? 'all'],
    queryFn: () => api<Analytics>(`/analytics${societyId ? `?societyId=${societyId}` : ''}`),
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<{ unread: number; items: Notification[] }>('/notifications'),
    refetchInterval: POLL_MS || 30000,
  });
}

export function useSocieties() {
  return useQuery({ queryKey: ['societies'], queryFn: () => api<Society[]>('/societies') });
}

export function useSociety(id: string | undefined | null) {
  return useQuery({ queryKey: ['society', id], queryFn: () => api<Society>(`/societies/${id}`), enabled: !!id, retry: false });
}

export function useUsers(params: Record<string, string | undefined> = {}) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString();
  return useQuery({ queryKey: ['users', qs], queryFn: () => api<User[]>(`/users${qs ? `?${qs}` : ''}`) });
}

export function useActivity(limit = 12) {
  return useQuery({ queryKey: ['activity', limit], queryFn: () => api<ActivityItem[]>(`/activity?limit=${limit}`) });
}

export function useSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/settings') });
}

/** Complaint workflow action; success toast only fires after the API confirms. */
export function useComplaintAction(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ action, body, method }: { action: string; body?: unknown; method?: string; success?: string }) =>
      api<Complaint>(`/complaints/${id}/${action}`, { method: method || 'POST', body: body ?? {} }),
    onSuccess: (data, vars) => {
      qc.setQueryData(['complaint', id], data);
      qc.invalidateQueries({ queryKey: ['complaints'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      qc.invalidateQueries({ queryKey: ['notifications'] });
      if (vars.success) toast.success(vars.success);
    },
    onError: (e) => toast.error(errMsg(e)),
  });
}
