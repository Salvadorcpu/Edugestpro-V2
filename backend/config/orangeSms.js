// Orange SMS API (RCA) integration config.
//
// Like Orange Money, this requires a real Orange Developer account with an
// approved SMS API subscription (client_id/client_secret + a sender
// address/short code issued by Orange) — a business process (KYC, contract),
// not something this code can complete on its own.
//
// Until the env vars below are set, `isConfigured` is false and sendSms()
// logs the message to the server console instead of sending it — this keeps
// the absence-notification flow fully testable before real credentials
// exist, without ever pretending an SMS was delivered.

const isConfigured = Boolean(
  process.env.ORANGE_SMS_CLIENT_ID && process.env.ORANGE_SMS_CLIENT_SECRET && process.env.ORANGE_SMS_SENDER_ADDRESS
);

const baseUrl = process.env.ORANGE_SMS_BASE_URL || 'https://api.orange.com';
const countryCallingCode = process.env.ORANGE_SMS_COUNTRY_CODE || '+236';

let cachedToken = null;
let cachedTokenExpiresAt = 0;

async function getAccessToken() {
  if (cachedToken && Date.now() < cachedTokenExpiresAt) return cachedToken;

  const credentials = Buffer.from(
    `${process.env.ORANGE_SMS_CLIENT_ID}:${process.env.ORANGE_SMS_CLIENT_SECRET}`
  ).toString('base64');

  const res = await fetch(`${baseUrl}/oauth/v3/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) {
    const err = new Error("Échec de l'authentification Orange SMS");
    err.code = 'PROVIDER_ERROR';
    throw err;
  }
  const data = await res.json();
  cachedToken = data.access_token;
  cachedTokenExpiresAt = Date.now() + (Number(data.expires_in) || 3600) * 1000 - 30000;
  return cachedToken;
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  if (!digits) return null;
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('00')) return `+${digits.slice(2)}`;
  return `${countryCallingCode}${digits.replace(/^0+/, '')}`;
}

async function sendSms({ to, message }) {
  const phone = normalizePhone(to);
  if (!phone) return { delivered: false, reason: 'INVALID_PHONE' };

  if (!isConfigured) {
    console.log(`[orangeSms] Orange SMS non configuré — SMS non envoyé.\nÀ: ${phone}\n\n${message}`);
    return { delivered: false, reason: 'PROVIDER_NOT_CONFIGURED' };
  }

  const senderAddress = process.env.ORANGE_SMS_SENDER_ADDRESS;
  const token = await getAccessToken();

  const res = await fetch(`${baseUrl}/smsmessaging/v1/outbound/${encodeURIComponent(senderAddress)}/requests`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      outboundSMSMessageRequest: {
        address: `tel:${phone}`,
        senderAddress: `tel:${senderAddress}`,
        outboundSMSTextMessage: { message },
      },
    }),
  });
  if (!res.ok) {
    const err = new Error("Échec de l'envoi du SMS Orange");
    err.code = 'PROVIDER_ERROR';
    throw err;
  }

  return { delivered: true };
}

module.exports = { isConfigured, sendSms, normalizePhone };
