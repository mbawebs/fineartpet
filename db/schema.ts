import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const orders = sqliteTable('orders', {
 id: text('id').primaryKey(), background: text('background').notNull().default('black'), email: text('email').notNull(), instagram: text('instagram'), consent: integer('consent').notNull(), quantity: integer('quantity').notNull(), amount: integer('amount').notNull(), createdAt: text('created_at').notNull(), paymentStatus: text('payment_status').notNull(), fulfillmentStatus: text('fulfillment_status'), stripeSessionId: text('stripe_session_id').unique()
});
export const photos = sqliteTable('photos', { id: text('id').primaryKey(), orderId: text('order_id').notNull().references(() => orders.id), objectKey: text('object_key').notNull(), contentType: text('content_type').notNull(), originalName: text('original_name').notNull() });
export const paidOrderNotifications = sqliteTable('paid_order_notifications', { orderId: text('order_id').primaryKey(), sentAt: text('sent_at').notNull() });
