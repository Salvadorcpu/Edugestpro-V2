import { apiFetch } from './client';

export function fetchStaff(params = {}) {
  const entries = Object.entries(params).filter(([, v]) => v);
  const query = new URLSearchParams(entries).toString();
  return apiFetch(`/users${query ? `?${query}` : ''}`);
}

export function createStaff(payload) {
  return apiFetch('/users', { method: 'POST', body: payload });
}

export function updateStaff(id, payload) {
  return apiFetch(`/users/${id}`, { method: 'PUT', body: payload });
}

export function deactivateStaff(id) {
  return apiFetch(`/users/${id}`, { method: 'DELETE' });
}

export function fetchParentChildren(id) {
  return apiFetch(`/users/${id}/children`);
}
