import { apiFetch } from './client';

export function fetchCandidates(classId) {
  return apiFetch(`/promotions/candidates?class_id=${classId}`);
}

export function applyPromotions(payload) {
  return apiFetch('/promotions/apply', { method: 'POST', body: payload });
}

export function fetchStudentPromotionHistory(studentId) {
  return apiFetch(`/promotions/students/${studentId}`);
}
