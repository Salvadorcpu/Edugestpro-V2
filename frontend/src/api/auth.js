import { apiFetch } from './client';

export function login({ email, password }) {
  return apiFetch('/auth/login', { method: 'POST', body: { email, password }, auth: false });
}

export function fetchMe(auth = true) {
  return apiFetch('/auth/me', { auth });
}

export function updatePassword(payload, auth = true) {
  return apiFetch('/auth/me/password', { method: 'PUT', body: payload, auth });
}

export function forgotPassword(email) {
  return apiFetch('/auth/forgot-password', { method: 'POST', body: { email }, auth: false });
}

export function resetPassword({ token, new_password }) {
  return apiFetch('/auth/reset-password', { method: 'POST', body: { token, new_password }, auth: false });
}
