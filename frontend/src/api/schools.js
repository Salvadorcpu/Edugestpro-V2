import { apiFetch, apiUpload } from './client';

export function fetchBranding(slug) {
  return apiFetch(`/schools/branding/${slug}`, { auth: false });
}

export function fetchMyBranding() {
  return apiFetch('/schools/mine');
}

export function fetchMySchool() {
  return apiFetch('/schools/me');
}

export function updateBranding(formData) {
  return apiUpload('/schools/me', formData);
}

export function fetchSchools() {
  return apiFetch('/schools', { auth: 'platform' });
}

export function createSchool(payload) {
  return apiFetch('/schools', { method: 'POST', body: payload, auth: 'platform' });
}

export function updateSchoolStatus(id, is_active) {
  return apiFetch(`/schools/${id}/status`, { method: 'PUT', body: { is_active }, auth: 'platform' });
}

export function resetSchoolAdminPassword(id, new_password) {
  return apiFetch(`/schools/${id}/admin-password`, { method: 'PUT', body: { new_password }, auth: 'platform' });
}
