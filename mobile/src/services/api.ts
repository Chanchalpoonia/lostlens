import { Platform } from 'react-native';

const DEFAULT_HOST =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

let baseUrl = DEFAULT_HOST;
let authToken: string | null = null;

export function setApiBaseUrl(url: string) {
  baseUrl = url.replace(/\/$/, '');
}

export function setAuthToken(token: string | null) {
  authToken = token;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getMeta: () => request<any>('/api/meta'),
  register: (payload: any) =>
    request<any>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  verifyEmail: (email: string, code: string) =>
    request<any>('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),
  login: (email: string, password: string) =>
    request<any>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<any>('/api/auth/me'),

  getReports: (params = '') => request<any>(`/api/reports${params ? `?${params}` : ''}`),
  createReport: (payload: any) =>
    request<any>('/api/reports', { method: 'POST', body: JSON.stringify(payload) }),

  getMatches: () => request<any>('/api/matches'),
  getNotifications: () => request<any>('/api/notifications'),
  markNotificationRead: (id: string) =>
    request<any>(`/api/notifications/${id}/read`, { method: 'PATCH' }),

  getMapReports: (params = '') =>
    request<any>(`/api/map/reports${params ? `?${params}` : ''}`),

  getChatMessages: (matchId: string) =>
    request<any>(`/api/chats/${matchId}/messages`),
  sendChatMessage: (matchId: string, text: string) =>
    request<any>(`/api/chats/${matchId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  setVerifyQuestion: (matchId: string, question: string) =>
    request<any>(`/api/matches/${matchId}/verify-question`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
  submitVerifyAnswer: (matchId: string, answer: string) =>
    request<any>(`/api/matches/${matchId}/verify-answer`, {
      method: 'POST',
      body: JSON.stringify({ answer }),
    }),
  confirmHandover: (matchId: string, handoverCode: string) =>
    request<any>(`/api/matches/${matchId}/confirm-handover`, {
      method: 'POST',
      body: JSON.stringify({ handoverCode }),
    }),

  getLeaderboard: () => request<any>('/api/leaderboard'),

  getAdminOverview: () => request<any>('/api/admin/overview'),
  moderateReport: (reportId: string, action: 'flag' | 'restore' | 'close') =>
    request<any>(`/api/admin/reports/${reportId}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    }),
  resolveDispute: (disputeId: string, resolutionNote: string) =>
    request<any>(`/api/admin/disputes/${disputeId}/resolve`, {
      method: 'PATCH',
      body: JSON.stringify({ resolutionNote }),
    }),
};
