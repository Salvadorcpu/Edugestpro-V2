import { apiFetch } from './client';

export function fetchTimetable(params = {}) {
  const entries = Object.entries(params).filter(([, v]) => v);
  const query = new URLSearchParams(entries).toString();
  return apiFetch(`/timetable${query ? `?${query}` : ''}`);
}

export function createTimetableSlot(payload) {
  return apiFetch('/timetable', { method: 'POST', body: payload });
}

export function deleteTimetableSlot(id) {
  return apiFetch(`/timetable/${id}`, { method: 'DELETE' });
}
