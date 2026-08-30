import { apiFetch } from './client';

function toQuery(params) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  const query = new URLSearchParams(entries).toString();
  return query ? `?${query}` : '';
}

export function fetchFeeSchedules(params = {}) {
  return apiFetch(`/finance/fee-schedules${toQuery(params)}`);
}

export function createFeeSchedule(payload) {
  return apiFetch('/finance/fee-schedules', { method: 'POST', body: payload });
}

export function fetchInvoices(params = {}) {
  return apiFetch(`/finance/invoices${toQuery(params)}`);
}

export function fetchInvoice(id) {
  return apiFetch(`/finance/invoices/${id}`);
}

export function createPayment(invoiceId, payload) {
  return apiFetch(`/finance/invoices/${invoiceId}/payments`, { method: 'POST', body: payload });
}

export function fetchFinanceSummary() {
  return apiFetch('/finance/summary');
}

export function fetchStudentInvoices(studentId) {
  return apiFetch(`/finance/students/${studentId}`);
}
