import { apiFetch } from './client';

export function initiateOrangeMoneyPayment(invoiceId) {
  return apiFetch('/payments/orange-money/initiate', { method: 'POST', body: { invoice_id: invoiceId } });
}

export function fetchOrangeMoneyTransactionStatus(id) {
  return apiFetch(`/payments/orange-money/${id}/status`);
}
