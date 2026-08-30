import { apiFetch } from './client';

export function fetchClasses() {
  return apiFetch('/classes');
}

export function fetchClass(id) {
  return apiFetch(`/classes/${id}`);
}

export function createClass(payload) {
  return apiFetch('/classes', { method: 'POST', body: payload });
}

export function updateClass(id, payload) {
  return apiFetch(`/classes/${id}`, { method: 'PUT', body: payload });
}

export function deleteClass(id) {
  return apiFetch(`/classes/${id}`, { method: 'DELETE' });
}

export function fetchClassTeachers(id) {
  return apiFetch(`/classes/${id}/teachers`);
}

export function assignTeacherToClass(id, payload) {
  return apiFetch(`/classes/${id}/teachers`, { method: 'POST', body: payload });
}

export function unassignTeacherFromClass(id, teacherId) {
  return apiFetch(`/classes/${id}/teachers/${teacherId}`, { method: 'DELETE' });
}

export function updateTeacherAssignment(id, teacherId, payload) {
  return apiFetch(`/classes/${id}/teachers/${teacherId}`, { method: 'PUT', body: payload });
}
