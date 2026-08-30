import { apiFetch } from './client';

export function fetchPayrollStaff() {
  return apiFetch('/payroll/staff');
}

export function saveSalaryProfile(staffId, payload) {
  return apiFetch(`/payroll/staff/${staffId}/salary-profile`, { method: 'PUT', body: payload });
}

export function fetchSuggestedPayslip(staffId) {
  return apiFetch(`/payroll/staff/${staffId}/suggest`);
}

export function createPayslip(payload) {
  return apiFetch('/payroll/payslips', { method: 'POST', body: payload });
}

export function fetchPayslips(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`/payroll/payslips${query ? `?${query}` : ''}`);
}

export function fetchPayslip(id) {
  return apiFetch(`/payroll/payslips/${id}`);
}

export function updatePayslip(id, payload) {
  return apiFetch(`/payroll/payslips/${id}`, { method: 'PUT', body: payload });
}

export function deletePayslip(id) {
  return apiFetch(`/payroll/payslips/${id}`, { method: 'DELETE' });
}
