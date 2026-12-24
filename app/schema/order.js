// app/schema/order.js
import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
  auctionId: { type: mongoose.Schema.Types.ObjectId, ref: "Auction", required: true },
  receiverId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  receiverAddress: {
    addressline1: String,
    addressline2: String,
    city: String,
    state: String,
    zip: String,
    country: String,
  },
  senderAddress: {
    addressline1: String,
    addressline2: String,
    city: String,
    state: String,
    zip: String,
    country: String,
  },
  amount: Number,
  shippingAmount: { type: Number, default: null },
  totalAmount: { type: Number, default: null },
  // how the buyer takes delivery: FedEx shipping (default) or local pickup
  deliveryMethod: { type: String, enum: ["shipping", "pickup"], default: "shipping" },
  //fedex
  trackingNumber: { type: String, default: null },
  // last FedEx ship error (shown to the buyer/seller in Orders)
  lastShipError: { type: String, default: null },
  pickupConfirmationCode: String,
  pickupLocation: String,
  pickupScheduledAt: Date,
  pickupReadyAt: Date,
  labelBase64: { type: String, default: null },
  scheduledShipDate: { type: Date, default: null },
  //seller stripe
  sellerPaidAt: { type: Date, default: null },
  sellerPayoutAmount: { type: Number, default: null },
  stripeTransferId: { type: String, default: null },
  // store Stripe PaymentIntent ID for later reference buyer pays
  paymentIntentId: String,
  // set by fulfillOrder when the payment is claimed for fulfilment
  paidAt: { type: Date, default: null },
  // last fulfilment failure(s), e.g. "ship: FedEx ship failed | pickup: ..."
  fulfillmentError: { type: String, default: null },

  // ── buyer confirmation / issue reporting ──
  buyerReceivedAt: { type: Date, default: null },
  buyerNotifiedAt: { type: Date, default: null },
  issueStatus: { type: String, enum: [null, "open", "resolved"], default: null },
  issueReason: { type: String, enum: [null, "not_received", "damaged", "wrong_item", "other"], default: null },
  issueNote: { type: String, default: null, maxlength: 1000 },
  issueReportedAt: { type: Date, default: null },
  adminNote: { type: String, default: null },

  // ── seller payout state ──
  payoutStatus: { type: String, enum: [null, "processing", "paid", "failed"], default: null },
  payoutLockedAt: { type: Date, default: null },
  payoutAttempt: { type: Number, default: 0 },
  payoutTrigger: { type: String, enum: [null, "buyer", "auto", "admin"], default: null },
  payoutError: { type: String, default: null },
  status: { type: String, enum: ["pending_payment", "paid", "labelled", "pickup_scheduled", "shipped", "delivered", "cancelled"], default: "pending_payment" },
}, { timestamps: true });

export default mongoose.models.Order || mongoose.model("Order", orderSchema);