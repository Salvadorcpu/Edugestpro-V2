const API_URL = import.meta.env.VITE_API_URL;
const TOKEN_KEY = 'edugestpro_token';
const PLATFORM_TOKEN_KEY = 'edugestpro_platform_token';
const SCHOOL_SLUG_KEY = 'edugestpro_school_slug';

export const FILES_BASE_URL = API_URL.replace(/\/api\/?$/, '');

export function fileUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${FILES_BASE_URL}${path}`;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function getPlatformToken() {
  return localStorage.getItem(PLATFORM_TOKEN_KEY);
}

export function setPlatformToken(token) {
  localStorage.setItem(PLATFORM_TOKEN_KEY, token);
}

export function clearPlatformToken() {
  localStorage.removeItem(PLATFORM_TOKEN_KEY);
}

export function getSchoolSlug() {
  return localStorage.getItem(SCHOOL_SLUG_KEY);
}

export function setSchoolSlug(slug) {
  if (slug) localStorage.setItem(SCHOOL_SLUG_KEY, slug);
}

export class ApiError extends Error {
  constructor(message, { status, errors } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors || null;
  }
}

export async function apiFetch(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };

  if (auth) {
    const token = auth === 'platform' ? getPlatformToken() : getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Impossible de contacter le serveur. Verifiez votre connexion.', { status: 0 });
  }

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok || !payload?.success) {
    throw new ApiError(payload?.message || 'Une erreur est survenue', {
      status: res.status,
      errors: payload?.errors,
    });
  }

  return payload.data;
}

export async function apiUpload(path, formData, { method = 'PUT' } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers, body: formData });
  } catch {
    throw new ApiError('Impossible de contacter le serveur. Verifiez votre connexion.', { status: 0 });
  }

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok || !payload?.success) {
    throw new ApiError(payload?.message || 'Une erreur est survenue', {
      status: res.status,
      errors: payload?.errors,
    });
  }

  return payload.data;
}
