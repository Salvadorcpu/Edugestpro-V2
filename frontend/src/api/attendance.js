import { apiFetch } from './client';

function toQuery(params) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  const query = new URLSearchParams(entries).toString();
  return query ? `?${query}` : '';
}

export function fetchSessions(params = {}) {
  return apiFetch(`/attendance/sessions${toQuery(params)}`);
}

export function createSession(payload) {
  return apiFetch('/attendance/sessions', { method: 'POST', body: payload });
}

export function fetchSessionRecords(id) {
  return apiFetch(`/attendance/sessions/${id}/records`);
}

export function upsertAttendanceRecords(id, payload) {
  return apiFetch(`/attendance/sessions/${id}/records`, { method: 'PUT', body: payload });
}

export function fetchStudentAttendanceHistory(studentId, params = {}) {
  return apiFetch(`/attendance/students/${studentId}${toQuery(params)}`);
}

export function fetchAttendanceAlerts(params = {}) {
  return apiFetch(`/attendance/alerts${toQuery(params)}`);
}
