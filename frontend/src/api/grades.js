import { apiFetch } from './client';

function toQuery(params) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  const query = new URLSearchParams(entries).toString();
  return query ? `?${query}` : '';
}

export function fetchEvaluations(params = {}) {
  return apiFetch(`/grades/evaluations${toQuery(params)}`);
}

export function createEvaluation(payload) {
  return apiFetch('/grades/evaluations', { method: 'POST', body: payload });
}

export function updateEvaluation(id, payload) {
  return apiFetch(`/grades/evaluations/${id}`, { method: 'PUT', body: payload });
}

export function deleteEvaluation(id) {
  return apiFetch(`/grades/evaluations/${id}`, { method: 'DELETE' });
}

export function fetchEvaluationGrades(id) {
  return apiFetch(`/grades/evaluations/${id}/grades`);
}

export function upsertGrades(id, payload) {
  return apiFetch(`/grades/evaluations/${id}/grades`, { method: 'PUT', body: payload });
}

export function fetchStudentGrades(studentId, params = {}) {
  return apiFetch(`/grades/students/${studentId}${toQuery(params)}`);
}

export function fetchStudentAverages(studentId, params = {}) {
  return apiFetch(`/grades/students/${studentId}/average${toQuery(params)}`);
}

export function fetchStudentBulletin(studentId, term) {
  return apiFetch(`/grades/students/${studentId}/bulletin${toQuery({ term })}`);
}
