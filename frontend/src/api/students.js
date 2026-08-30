import { apiFetch, apiUpload } from './client';

export function fetchStudents(params = {}) {
  const entries = Object.entries(params).filter(([, v]) => v);
  const query = new URLSearchParams(entries).toString();
  return apiFetch(`/students${query ? `?${query}` : ''}`);
}

export function createStudent(payload) {
  return apiFetch('/students', { method: 'POST', body: payload });
}

export function updateStudent(id, payload) {
  return apiFetch(`/students/${id}`, { method: 'PUT', body: payload });
}

export function deactivateStudent(id) {
  return apiFetch(`/students/${id}`, { method: 'DELETE' });
}

export function fetchStudentParents(id) {
  return apiFetch(`/students/${id}/parents`);
}

export function linkParentToStudent(id, payload) {
  return apiFetch(`/students/${id}/parents`, { method: 'POST', body: payload });
}

export function unlinkParentFromStudent(id, parentId) {
  return apiFetch(`/students/${id}/parents/${parentId}`, { method: 'DELETE' });
}

export function fetchStudentDocuments(id) {
  return apiFetch(`/students/${id}/documents`);
}

export function uploadStudentDocument(id, formData) {
  return apiUpload(`/students/${id}/documents`, formData, { method: 'POST' });
}

export function deleteStudentDocument(id, docId) {
  return apiFetch(`/students/${id}/documents/${docId}`, { method: 'DELETE' });
}
