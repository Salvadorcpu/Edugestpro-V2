import { apiFetch } from './client';

export function fetchAdmins() {
  return apiFetch('/platform-admins', { auth: 'platform' });
}

export function createAdmin(payload) {
  return apiFetch('/platform-admins', { method: 'POST', body: payload, auth: 'platform' });
}

export function updateAdminStatus(id, is_active) {
  return apiFetch(`/platform-admins/${id}/status`, { method: 'PUT', body: { is_active }, auth: 'platform' });
}
