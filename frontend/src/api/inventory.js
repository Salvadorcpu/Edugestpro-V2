import { apiFetch } from './client';

export function fetchInventoryItems(params = {}) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  const query = new URLSearchParams(entries).toString();
  return apiFetch(`/inventory/items${query ? `?${query}` : ''}`);
}

export function createInventoryItem(payload) {
  return apiFetch('/inventory/items', { method: 'POST', body: payload });
}

export function updateInventoryItem(id, payload) {
  return apiFetch(`/inventory/items/${id}`, { method: 'PUT', body: payload });
}

export function deleteInventoryItem(id) {
  return apiFetch(`/inventory/items/${id}`, { method: 'DELETE' });
}

export function createInventoryMovement(id, payload) {
  return apiFetch(`/inventory/items/${id}/movements`, { method: 'POST', body: payload });
}

export function fetchInventoryMovements(id) {
  return apiFetch(`/inventory/items/${id}/movements`);
}
