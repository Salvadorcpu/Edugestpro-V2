// Orange Money (RCA) integration config.
//
// Orange Money is not available in Centrafrique through Orange's pan-African
// developer.orange.com API — a direct merchant relationship with Orange RCA
// (or an approved CEMAC orchestrator) is required, and that is a business
// process (KYC, contract), not something this code can complete on its own.
//
// Until the env vars below are set, `isConfigured` is false and the
// controller returns an honest "not available yet" response instead of
// simulating a payment.

const isConfigured = Boolean(
  process.env.ORANGE_MONEY_MERCHANT_KEY &&
    process.env.ORANGE_MONEY_API_KEY &&
    process.env.ORANGE_MONEY_BASE_URL
);

async function initiatePayment({ amount, reference, returnUrl, cancelUrl, notifyUrl }) {
  if (!isConfigured) {
    const err = new Error('Orange Money non configuré');
    err.code = 'PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  // Real integration point: once Orange RCA (or an orchestrator) issues
  // credentials, implement the actual Web Payment call here — typically an
  // OAuth2 client_credentials token request followed by a webpayment/v1
  // call that returns a payment_url to redirect the payer to, plus the
  // provider's own transaction reference.
  const res = await fetch(`${process.env.ORANGE_MONEY_BASE_URL}/webpayment`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.ORANGE_MONEY_API_KEY}`,
    },
    body: JSON.stringify({
      merchant_key: process.env.ORANGE_MONEY_MERCHANT_KEY,
      currency: 'XAF',
      order_id: reference,
      amount,
      return_url: returnUrl,
      cancel_url: cancelUrl,
      notif_url: notifyUrl,
    }),
  });
  if (!res.ok) {
    const err = new Error('Échec de l’initialisation du paiement Orange Money');
    err.code = 'PROVIDER_ERROR';
    throw err;
  }
  const data = await res.json();
  return { redirectUrl: data.payment_url, providerReference: data.pay_token };
}

module.exports = { isConfigured, initiatePayment };
