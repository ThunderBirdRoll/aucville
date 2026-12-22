// Statuses where an order can no longer be paid for or (re)fulfilled.
// Shared by lib/fulfillOrder.js (atomic claim) and the create-payment-intent
// route (unpaid-only check) so the lists can never drift apart.
export const ORDER_DONE_STATUSES = [
  "paid",
  "labelled",
  "pickup_scheduled",
  "shipped",
  "delivered",
  "cancelled",
];
