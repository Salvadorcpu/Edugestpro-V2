import { apiFetch } from './client';

export function fetchAnnouncements() {
  return apiFetch('/announcements');
}

export function createAnnouncement(payload) {
  return apiFetch('/announcements', { method: 'POST', body: payload });
}

export function deleteAnnouncement(id) {
  return apiFetch(`/announcements/${id}`, { method: 'DELETE' });
}
