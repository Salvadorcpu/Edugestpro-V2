const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');
const orangeMoney = require('../config/orangeMoney');

async function initiateOrangeMoneyPayment(req, res, next) {
  try {
    const { invoice_id } = req.body;

    const { data: invoice, error: invoiceError } = await supabase
      .from('student_invoices')
      .select('*, students(id), payments(amount)')
      .eq('id', invoice_id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (invoiceError) throw invoiceError;
    if (!invoice) return error(res, { statusCode: 404, message: 'Facture non trouvée' });

    const { data: link } = await supabase
      .from('parent_students')
      .select('id')
      .eq('parent_id', req.user.id)
      .eq('student_id', invoice.students.id)
      .maybeSingle();
    if (!link) return error(res, { statusCode: 403, message: 'Accès refusé' });

    const alreadyPaid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const balance = Math.round((Number(invoice.amount_due) - alreadyPaid) * 100) / 100;
    if (balance <= 0) return error(res, { statusCode: 422, message: 'Cette facture est déjà réglée' });

    if (!orangeMoney.isConfigured) {
      return success(res, {
        data: {
          status: 'not_configured',
          message:
            "Le paiement Orange Money n'est pas encore activé pour votre école. Contactez l'administration pour régler cette facture en attendant.",
        },
      });
    }

    const { data: transaction, error: dbError } = await supabase
      .from('payment_transactions')
      .insert({
        school_id: req.user.school_id,
        invoice_id: invoice.id,
        initiated_by: req.user.id,
        provider: 'orange_money',
        amount: balance,
        status: 'pending',
      })
      .select()
      .single();
    if (dbError) throw dbError;

    const apiBase = process.env.API_PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
    try {
      const { redirectUrl, providerReference } = await orangeMoney.initiatePayment({
        amount: balance,
        reference: transaction.id,
        returnUrl: `${apiBase}/api/payments/orange-money/return`,
        cancelUrl: `${apiBase}/api/payments/orange-money/return`,
        notifyUrl: `${apiBase}/api/payments/orange-money/webhook`,
      });

      await supabase
        .from('payment_transactions')
        .update({ provider_reference: providerReference, updated_at: new Date().toISOString() })
        .eq('id', transaction.id);

      return success(res, { data: { status: 'redirect', redirect_url: redirectUrl, transaction_id: transaction.id } });
    } catch (providerErr) {
      await supabase
        .from('payment_transactions')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('id', transaction.id);
      throw providerErr;
    }
  } catch (err) {
    next(err);
  }
}

async function getPaymentTransactionStatus(req, res, next) {
  try {
    const { data: transaction, error: dbError } = await supabase
      .from('payment_transactions')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .eq('initiated_by', req.user.id)
      .maybeSingle();
    if (dbError) throw dbError;
    if (!transaction) return error(res, { statusCode: 404, message: 'Transaction non trouvée' });

    return success(res, { data: transaction });
  } catch (err) {
    next(err);
  }
}

// Called by Orange Money's servers, not by the browser — no user session available.
async function handleOrangeMoneyWebhook(req, res, next) {
  try {
    const { pay_token: providerReference, status: providerStatus } = req.body;

    const { data: transaction } = await supabase
      .from('payment_transactions')
      .select('*, student_invoices(id, school_id, student_id)')
      .eq('provider', 'orange_money')
      .eq('provider_reference', providerReference)
      .maybeSingle();
    if (!transaction) return error(res, { statusCode: 404, message: 'Transaction inconnue' });

    const isSuccess = providerStatus === 'SUCCESS';
    const nextStatus = isSuccess ? 'success' : 'failed';

    if (transaction.status !== 'pending') {
      // Already processed — acknowledge without double-recording the payment.
      return success(res, { data: { received: true } });
    }

    let paymentId = null;
    if (isSuccess) {
      const { data: payment, error: paymentError } = await supabase
        .from('payments')
        .insert({
          school_id: transaction.school_id,
          invoice_id: transaction.invoice_id,
          amount: transaction.amount,
          method: 'mobile_money',
          note: `Orange Money — réf. ${providerReference}`,
          paid_by_parent_id: transaction.initiated_by,
        })
        .select()
        .single();
      if (paymentError) throw paymentError;
      paymentId = payment.id;
    }

    await supabase
      .from('payment_transactions')
      .update({
        status: nextStatus,
        provider_payload: req.body,
        payment_id: paymentId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', transaction.id);

    return success(res, { data: { received: true } });
  } catch (err) {
    next(err);
  }
}

module.exports = { initiateOrangeMoneyPayment, getPaymentTransactionStatus, handleOrangeMoneyWebhook };
