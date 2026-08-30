import { apiFetch } from './client';

export function fetchAuditLogs(params = {}) {
  const entries = Object.entries(params).filter(([, v]) => v);
  const query = new URLSearchParams(entries).toString();
  return apiFetch(`/audit${query ? `?${query}` : ''}`);
}
