import axios from 'axios';

// Centralized API client — all requests go through this instance.
// In production, NEXT_PUBLIC_API_URL would point to your real domain.
// The NEXT_PUBLIC_ prefix makes this env var available in the browser
// (Next.js only exposes env vars with this prefix to client-side code).
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

// TypeScript interfaces matching our Django models.
// These give us autocompletion and type checking when working with API data.

export interface User {
  id: number;
  username: string;
  email: string;
}

export interface IncidentUpdate {
  id: number;
  incident: number;
  message: string;
  author: User | null;
  created_at: string;
}

export interface Postmortem {
  id: number;
  incident: number;
  summary: string;
  root_cause: string;
  impact: string;
  detection: string;
  mitigation: string;
  action_items: string;
  author: User | null;
  created_at: string;
  updated_at: string;
}

export interface Incident {
  id: number;
  title: string;
  description: string;
  severity: 1 | 2 | 3 | 4;
  status: 'triggered' | 'acknowledged' | 'investigating' | 'identified' | 'mitigated' | 'resolved';
  service: string;
  commander: User | null;
  created_by: User | null;
  created_at: string;
  updated_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
  mttr_seconds: number | null;
  updates?: IncidentUpdate[];
  postmortem?: Postmortem | null;
}

// Paginated response shape from DRF's PageNumberPagination
export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

// API functions — thin wrappers around axios calls

export const incidentApi = {
  list: (params?: Record<string, string>) =>
    api.get<PaginatedResponse<Incident>>('/incidents/', { params }),

  get: (id: number) =>
    api.get<Incident>(`/incidents/${id}/`),

  create: (data: Partial<Incident>) =>
    api.post<Incident>('/incidents/', data),

  update: (id: number, data: Partial<Incident>) =>
    api.patch<Incident>(`/incidents/${id}/`, data),

  delete: (id: number) =>
    api.delete(`/incidents/${id}/`),

  acknowledge: (id: number) =>
    api.post<Incident>(`/incidents/${id}/acknowledge/`),

  resolve: (id: number) =>
    api.post<Incident>(`/incidents/${id}/resolve/`),
};

export const postmortemApi = {
  get: (id: number) =>
    api.get<Postmortem>(`/postmortems/${id}/`),

  create: (data: Partial<Postmortem>) =>
    api.post<Postmortem>('/postmortems/', data),

  update: (id: number, data: Partial<Postmortem>) =>
    api.patch<Postmortem>(`/postmortems/${id}/`, data),
};

export default api;
