// Stripe signatures must be checked before invoking this function.
export function classifyPayment(eventType, session, order, expectedLiveMode) {
 if (!['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed'].includes(eventType)) return 'ignore';
 if (!order || !order.stripe_session_id) return 'retry';
 if (session.id !== order.stripe_session_id || session.amount_total !== order.amount || session.currency !== 'usd' || session.livemode !== expectedLiveMode) return 'reject';
 if (session.payment_status === 'paid') return 'paid';
 if (eventType === 'checkout.session.async_payment_failed') return 'failed';
 return 'pending';
}
