import { apiFetch, apiUpload } from './client';

function toQuery(params) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  const query = new URLSearchParams(entries).toString();
  return query ? `?${query}` : '';
}

export function fetchApplicants(params = {}) {
  return apiFetch(`/admissions/applicants${toQuery(params)}`);
}

export function createApplicant(payload) {
  return apiFetch('/admissions/applicants', { method: 'POST', body: payload });
}

export function updateApplicant(applicantId, payload) {
  return apiFetch(`/admissions/applicants/${applicantId}`, { method: 'PUT', body: payload });
}

export function fetchApplicantResults(applicantId) {
  return apiFetch(`/admissions/applicants/${applicantId}/results`);
}

export function decideApplicant(applicantId, payload) {
  return apiFetch(`/admissions/applicants/${applicantId}/decision`, { method: 'PUT', body: payload });
}

export function convertApplicant(applicantId) {
  return apiFetch(`/admissions/applicants/${applicantId}/convert`, { method: 'POST' });
}

export function fetchTests(params = {}) {
  return apiFetch(`/admissions/tests${toQuery(params)}`);
}

export function createTest(payload) {
  return apiFetch('/admissions/tests', { method: 'POST', body: payload });
}

export function upsertTestResults(testId, payload) {
  return apiFetch(`/admissions/tests/${testId}/results`, { method: 'PUT', body: payload });
}

export function fetchPublicClasses(slug) {
  return apiFetch(`/admissions/public/${slug}/classes`, { auth: false });
}

export function applyPublic(slug, formData) {
  return apiUpload(`/admissions/public/${slug}/apply`, formData, { method: 'POST' });
}
