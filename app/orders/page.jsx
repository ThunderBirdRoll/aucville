"use client";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "../component/Navbar";
import Footer from "../component/Footer";
import {
  Mail, MapPin, Package, Truck, CheckCircle, Clock,
  Loader2, AlertCircle, ChevronRight, X, ArrowUpRight, ArrowDownLeft,
  Hash, CreditCard
} from "lucide-react";

const STATUS_FLOW = ["pending_payment", "paid", "labelled", "pickup_scheduled", "shipped", "delivered"];

const STATUS_META = {
  pending_payment: { label: "Pending Payment", icon: Clock, color: "#B45309", bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.3)" },
  paid: { label: "Paid", icon: CreditCard, color: "#1D4ED8", bg: "rgba(59,130,246,0.08)", border: "rgba(59,130,246,0.25)" },
  labelled: { label: "Labelled", icon: Package, color: "#0369A1", bg: "rgba(3,105,161,0.08)", border: "rgba(3,105,161,0.25)" },
  pickup_scheduled: { label: "Pickup Scheduled", icon: Truck, color: "#6D28D9", bg: "rgba(109,40,217,0.08)", border: "rgba(109,40,217,0.25)" },
  shipped: { label: "Shipped", icon: Truck, color: "#1D4ED8", bg: "rgba(59,130,246,0.08)", border: "rgba(59,130,246,0.25)" },
  delivered: { label: "Delivered", icon: CheckCircle, color: "#1B3A2D", bg: "rgba(82,183,136,0.1)", border: "rgba(82,183,136,0.3)" },
  cancelled: { label: "Cancelled", icon: X, color: "#B91C1C", bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.25)" },
};

// Turn the raw FedEx error stored on the order into something a buyer can act on.
const SHIP_ERROR_HINTS = {
  "SHIPPER.POSTALSTATE.MISMATCH": "The seller's shipping address is invalid (state/ZIP mismatch)",
  "SHIPPER.ACCOUNT.INVALID": "The shipping account is not valid",
  "RECIPIENT.ADDRESS.INVALID": "The delivery address is invalid",
};

function shipErrorText(raw) {
  if (!raw) return "The shipping label could not be created";
  const code = String(raw).split(":")[0]?.trim();
  return SHIP_ERROR_HINTS[code] || raw;
}

function StatusBadge({ status }) {
  const meta = STATUS_META[status] ?? STATUS_META.pending_payment;
  const Icon = meta.icon;
  return (
    <span className="status-badge" style={{ color: meta.color, background: meta.bg, border: `0.5px solid ${meta.border}` }}>
      <Icon size={11} />
      {meta.label}
    </span>
  );
}

function AddressBlock({ address }) {
  if (!address || (!address.addressline1 && !address.city)) {
    return <div className="addr-empty">No address on file</div>;
  }
  return (
    <div className="addr-text">
      {address.addressline1 && <div>{address.addressline1}</div>}
      {address.addressline2 && <div>{address.addressline2}</div>}
      <div>{[address.city, address.state, address.zip].filter(Boolean).join(", ")}</div>
      {address.country && <div>{address.country}</div>}
    </div>
  );
}

function InfoRow({ icon: Icon, label, value, mono }) {
  if (!value) return null;
  return (
    <div className="info-row">
      <span className="info-row-label"><Icon size={11} />{label}</span>
      <span className={`info-row-value ${mono ? "mono" : ""}`}>{value}</span>
    </div>
  );
}

function OrderCard({ order, role }) {
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);
  const auction = order.auctionId;
  const isSender = role === "sender";
  const isBuyer = !isSender;

  // ── buyer confirmation / issue state ──
  const DAY_MS = 24 * 60 * 60 * 1000;
  const [busy, setBusy] = useState(null); // "received" | "issue" | null
  const [issueOpen, setIssueOpen] = useState(order.issueStatus === "open");
  const [receivedDone, setReceivedDone] = useState(!!order.buyerReceivedAt);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [issueReason, setIssueReason] = useState("not_received");
  const [issueNote, setIssueNote] = useState("");

  const pickup = order.deliveryMethod === "pickup";
  const autoPayoutAt = order.pickupScheduledAt
    ? new Date(new Date(order.pickupScheduledAt).getTime() + 8 * DAY_MS)
    : null;
  const refundDeadline = order.paidAt
    ? new Date(new Date(order.paidAt).getTime() + 6 * DAY_MS)
    : null;
  const fmtDay = (d) => (d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");

  const canReceive =
    isBuyer &&
    !receivedDone &&
    !issueOpen &&
    !order.stripeTransferId &&
    order.payoutStatus !== "processing" &&
    (pickup ? order.status === "paid" : ["pickup_scheduled", "shipped"].includes(order.status));

  const canReport =
    isBuyer &&
    !receivedDone &&
    !issueOpen &&
    !order.stripeTransferId &&
    order.payoutStatus !== "processing" &&
    ["paid", "labelled", "pickup_scheduled", "shipped"].includes(order.status);

  async function confirmReceived() {
    if (!window.confirm("This releases payment to the seller and cannot be undone.")) return;
    setBusy("received");
    try {
      const res = await fetch(`/api/orders/${order._id}/received`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || "Could not confirm receipt.");
        return;
      }
      setReceivedDone(true);
    } catch {
      alert("Could not confirm receipt. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function submitIssue(e) {
    e.preventDefault();
    setBusy("issue");
    try {
      const res = await fetch(`/api/orders/${order._id}/report-issue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: issueReason, note: issueNote }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || "Could not report the issue.");
        return;
      }
      setIssueOpen(true);
      setShowIssueForm(false);
    } catch {
      alert("Could not report the issue. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function downloadLabel() {
    try {
      const res = await fetch(`/api/orders/${order._id}/label`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Failed to download label");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `shipping-label-${order._id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("Error downloading label");
    }
  }

  async function retryLabel() {
    setRetrying(true);
    try {
      const res = await fetch(`/api/orders/${order._id}/label`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        const fedexMsg = data.details?.errors?.[0]?.message;
        alert(fedexMsg || data.error || "Could not generate label — please try again later");
        return;
      }
      window.location.reload();
    } catch {
      alert("Error generating label");
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div className="order-card">
      {/* ── Head ── */}
      <div className="order-head">
        <div className="order-head-left">
          <img
            src={auction?.imageUrl}
            alt={auction?.title}
            className="order-img"
            onError={e => { e.target.src = "https://placehold.co/64x64/f3f4f6/9ca3af?text=—"; }}
          />
          <div>
            <div className="order-title">{auction?.title ?? "Untitled item"}</div>
            <div className="order-sub">
              {isSender ? <ArrowUpRight size={11} /> : <ArrowDownLeft size={11} />}
              {isSender
                ? (order.deliveryMethod === "pickup" ? "Buyer will pick this up" : "You are shipping this")
                : (order.deliveryMethod === "pickup" ? "Pick up from seller" : "Shipping to you")}
            </div>
          </div>
        </div>
        <div className="order-head-right">
          <div className="order-amount">${order.amount?.toLocaleString()}</div>
          <StatusBadge status={order.status} />
          {!isSender && order.status === "pending_payment" && (
            <button className="pay-now-btn" onClick={() => router.push(`/checkout?orderId=${order._id}`)}>
              <CreditCard size={11} /> Process payment
            </button>
          )}
          {order.status === "paid" && order.deliveryMethod === "shipping" && (
            <span style={{ color: "#111827" }}>
              Shipping issue: {shipErrorText(order.lastShipError)} ·{" "}
              <Link href="/#contact" className="support-link">Contact support</Link>
            </span>
          )}
          {order.status === "paid" && order.deliveryMethod === "pickup" && (
            <span style={{ color: "#111827" }}>
              {isSender ? "Buyer will collect from your address" : "Seller contact shared below"}
            </span>
          )}
        </div>
      </div>

      {/* ── Transaction info ── */}
      <div className="info-block">

        <InfoRow icon={Hash} label="Tracking No." value={order.trackingNumber} mono />
        <InfoRow icon={Package} label="Order amount" value={order.amount != null ? `$${order.amount.toLocaleString()}` : null} />
        {order.shippingAmount != null && (
          <InfoRow icon={Truck} label="Shipping" value={`$${order.shippingAmount.toLocaleString()}`} />
        )}
        {order.totalAmount != null && (
          <InfoRow icon={CreditCard} label="Total" value={`$${order.totalAmount.toLocaleString()}`} />
        )}
      </div>

      {/* ── Addresses (read-only for both sides) ── */}
      <div className="order-body">
        <div className="addr-col">
          <div className="addr-col-hdr"><MapPin size={12} />
            {isSender
              ? (order.deliveryMethod === "pickup" ? "Pickup location (your address)" : "Ship from (your address)")
              : (order.deliveryMethod === "pickup" ? "Pickup from (seller)" : "Ship from (seller)")}
          </div>
          <AddressBlock address={order.senderAddress} />
        </div>
        {order.deliveryMethod !== "pickup" && (
        <div className="addr-col">
          <div className="addr-col-hdr"><MapPin size={12} />
            {isSender ? "Ship to (buyer)" : "Ship to (your address)"}
          </div>
          <AddressBlock address={order.receiverAddress} />
        </div>
        )}
      </div>

      {/* ── Contact details shared only after payment is confirmed ── */}
      {order.counterpart && (
        <div className="contact-box">
          <div className="addr-col-hdr">
            <Mail size={12} />
            {isSender ? "Buyer contact (shared after payment)" : "Seller contact (shared after payment)"}
          </div>
          <div className="contact-name">{order.counterpart.name || (isSender ? "Buyer" : "Seller")}</div>
          {order.counterpart.contact && (
            <div className="contact-line">📞 {order.counterpart.contact}</div>
          )}
          {order.counterpart.email && (
            <div className="contact-line">✉️ {order.counterpart.email}</div>
          )}
          {order.counterpart.address &&
            (order.counterpart.address.addressline1 || order.counterpart.address.city) && (
              <div className="contact-address">
                <AddressBlock address={order.counterpart.address} />
              </div>
            )}
        </div>
      )}

      {/* ── Buyer actions: Received / Report issue ── */}
      {isBuyer && (
        <div className="buyer-box">
          {!pickup && ["pickup_scheduled", "shipped"].includes(order.status) && (
            <p className="buyer-hint">
              Click <strong>Received</strong> once your item arrives. If it has a problem, report it.
              If we don&apos;t hear from you within 8 days of pickup being scheduled, the seller is paid automatically.
              {autoPayoutAt ? ` Auto payout: ${fmtDay(autoPayoutAt)}.` : ""}
            </p>
          )}

          {pickup && order.status === "paid" && (
            <>
              <p className="buyer-hint">
                Click <strong>Received</strong> only after you have collected your item.
              </p>
              {refundDeadline && (
                <p className="buyer-hint buyer-hint-warn">
                  If we do not receive your confirmation or an issue report by {fmtDay(refundDeadline)},
                  we are not responsible for any refund.
                </p>
              )}
            </>
          )}

          <div className="buyer-actions">
            {canReceive && (
              <button className="buyer-btn primary" onClick={confirmReceived} disabled={busy !== null}>
                <CheckCircle size={12} /> {busy === "received" ? "Confirming…" : "Received"}
              </button>
            )}
            {canReport && (
              <button className="buyer-btn" onClick={() => setShowIssueForm((v) => !v)} disabled={busy !== null}>
                <AlertCircle size={12} /> Report issue
              </button>
            )}
            {issueOpen && <span className="under-review"><Clock size={11} /> Under review</span>}
            {receivedDone && <span className="under-review"><CheckCircle size={11} /> Receipt confirmed</span>}
          </div>

          {showIssueForm && (
            <form className="issue-form" onSubmit={submitIssue}>
              <select value={issueReason} onChange={(e) => setIssueReason(e.target.value)}>
                <option value="not_received">Not received</option>
                <option value="damaged">Damaged</option>
                <option value="wrong_item">Wrong item</option>
                <option value="other">Other</option>
              </select>
              <textarea
                maxLength={1000}
                placeholder="What happened? (optional)"
                value={issueNote}
                onChange={(e) => setIssueNote(e.target.value)}
              />
              <button type="submit" className="buyer-btn primary" disabled={busy !== null}>
                {busy === "issue" ? "Sending…" : "Submit issue"}
              </button>
            </form>
          )}
        </div>
      )}

      {/* ── Buyer notice ── */}
      {isSender && order.deliveryMethod !== "pickup" && order.status === "paid" && !order.hasLabel && (
        <div style={{ padding: "0 20px 20px" }}>
          <button className="download-label-btn" onClick={retryLabel} disabled={retrying}>
            <Package size={12} /> {retrying ? "Retrying…" : "Retry label generation"}
          </button>
        </div>
      )}
      {isSender && order.deliveryMethod !== "pickup" && order.hasLabel && (
        <button className="download-label-btn" onClick={downloadLabel}>
          <Package size={12} /> Download shipping label (PDF)
        </button>
      )}
      {!isSender && (
        <div className="order-locked">
          <Package size={12} /> This order is managed by the seller
        </div>
      )}



    </div>
  );
}

export default function OrdersPage() {
  const { data: session, status } = useSession();
  const router = useRouter();


  const [sentOrders, setSentOrders] = useState([]);
  const [receivedOrders, setReceivedOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("sender");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (status === "loading") return;
    if (!session) { router.push("/login"); return; }
    fetch("/api/orders/mine")
      .then(r => r.json())
      .then(d => {
        if (d.error) { setErr(d.error); }
        else {
          setSentOrders(d.sentOrders ?? []);
          setReceivedOrders(d.receivedOrders ?? []);
        }
        setLoading(false);
        setTimeout(() => setVisible(true), 60);
      })
      .catch(() => { setErr("Failed to load orders."); setLoading(false); });
  }, [session, status]);

  if (status === "loading" || loading) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#fff" }}>
      <Loader2 size={28} stroke="#52B788" style={{ animation: "spin 1s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@200;300;400;500&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
        body{background:#fff}

        .ord-page{min-height:100vh;background:#fff;font-family:'DM Sans','Helvetica Neue',sans-serif;font-weight:300;position:relative;overflow-x:hidden}
        .ord-bg{position:fixed;inset:0;pointer-events:none;z-index:0}
        .ord-bg-blob{position:absolute;top:-10%;right:-8%;width:55%;height:120%;
          background:radial-gradient(ellipse at 80% 50%,rgba(82,183,136,0.14) 0%,rgba(216,240,230,0.09) 40%,rgba(242,250,246,0.05) 65%,transparent 82%)}

        @keyframes slideUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
        .anim{opacity:0}
        .anim.go{animation:slideUp .48s cubic-bezier(.22,.68,0,1.15) forwards}
        .anim.go.d1{animation-delay:.05s}
.download-label-btn {
  display: flex; align-items: center; gap: 6px;
  width: 100%; margin-top: 14px;
  background: #1B3A2D; color: #fff; border: none;
  border-radius: 10px; padding: 10px 16px;
  font-size: 12.5px; font-weight: 400; font-family: inherit;
  cursor: pointer; justify-content: center;
  transition: background .15s;
}
.download-label-btn:hover { background: #2D6A4F; }
.pay-now-btn {
  display: inline-flex; align-items: center; gap: 5px;
  background: #1a7a48; color: #fff; border: none;
  border-radius: 8px; padding: 7px 12px;
  font-size: 11.5px; font-weight: 600; font-family: inherit;
  cursor: pointer; transition: background .15s;
}
.pay-now-btn:hover { background: #0f4527; }
        .ord-wrap{position:relative;z-index:1;max-width:860px;margin:0 auto;padding:clamp(28px,5vw,52px) clamp(16px,4vw,40px) 80px}
        .ord-eyebrow{font-size:11px;font-weight:400;color:#52B788;letter-spacing:1.2px;text-transform:uppercase;margin-bottom:6px}
        .ord-title{font-size:clamp(22px,3.5vw,34px);font-weight:400;color:#111827;letter-spacing:-0.4px;line-height:1.1;margin-bottom:28px}

        .tabs-wrap{display:flex;gap:6px;border-bottom:0.5px solid #E5E7EB;margin-bottom:20px}
        .tab-btn{padding:9px 18px;border:none;background:transparent;font-family:inherit;font-size:13px;font-weight:300;color:#6B6B6B;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-0.5px;transition:color .15s,border-color .15s;display:flex;align-items:center;gap:6px}
        .tab-btn.active{color:#1B3A2D;border-bottom-color:#1B3A2D;font-weight:400}
        .tab-count{font-size:10px;background:#F3F4F6;border-radius:20px;padding:1px 7px;color:#6B6B6B}
        .tab-btn.active .tab-count{background:rgba(82,183,136,0.12);color:#2D6A4F}

        .order-list{display:flex;flex-direction:column;gap:14px}
        .order-card{background:rgba(255,255,255,0.9);border:0.5px solid #E5E7EB;border-radius:18px;padding:20px 22px;backdrop-filter:blur(6px)}

        .order-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:16px;flex-wrap:wrap}
        .order-head-left{display:flex;align-items:center;gap:12px;min-width:0}
        .order-img{width:48px;height:48px;border-radius:10px;object-fit:cover;flex-shrink:0;background:#F9FAFB}
        .order-title{font-size:14.5px;color:#111827;font-weight:400;margin-bottom:3px}
        .order-sub{font-size:11px;color:#8A8A8A;font-weight:300;display:flex;align-items:center;gap:4px}
        .order-head-right{display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0}
        .order-amount{font-size:16px;color:#1B3A2D;font-weight:400}
        .status-badge{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:400;border-radius:20px;padding:3px 10px}

        /* ── Transaction info block ── */
        .info-block{display:flex;flex-direction:column;gap:7px;padding:13px 0;border-top:0.5px solid #F3F4F6}
        .info-row{display:flex;align-items:center;justify-content:space-between;gap:12px}
        .info-row-label{display:flex;align-items:center;gap:5px;font-size:11.5px;color:#9CA3AF;font-weight:400;white-space:nowrap}
        .info-row-value{font-size:12px;color:#374151;font-weight:300;text-align:right;word-break:break-all}
        .info-row-value.mono{font-family:'Courier New',monospace;font-size:11.5px;color:#1B3A2D}

        .order-body{display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:14px 0;border-top:0.5px solid #F3F4F6}
        .addr-col-hdr{font-size:10.5px;font-weight:500;color:#374151;letter-spacing:0.6px;text-transform:uppercase;margin-bottom:8px;display:flex;align-items:center;gap:6px}
        .addr-text{font-size:13px;color:#374151;font-weight:300;line-height:1.7}
        .contact-box{background:#f4faf7;border:1px solid rgba(82,183,136,0.35);border-radius:12px;padding:14px 16px;margin:2px 0 16px}
        .contact-name{font-size:13.5px;color:#1B3A2D;font-weight:600;margin-bottom:4px}
        .contact-line{font-size:12.5px;color:#374151;font-weight:400;line-height:1.7}
        .contact-address{margin-top:6px}
        .support-link{color:#1a7a48;font-weight:600;text-decoration:underline;text-underline-offset:2px}
        .buyer-box{padding:14px 20px 18px;border-top:1px solid #F3F4F6;display:flex;flex-direction:column;gap:10px}
        .buyer-hint{font-size:12.5px;color:#4B5563;line-height:1.6;margin:0}
        .buyer-hint-warn{color:#92400e;background:#fff7e6;border-left:3px solid #f59e0b;border-radius:6px;padding:9px 12px}
        .buyer-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
        .buyer-btn{display:inline-flex;align-items:center;gap:5px;border-radius:8px;padding:8px 14px;font-size:12.5px;font-weight:600;font-family:inherit;cursor:pointer;border:1px solid rgba(27,58,45,0.25);background:#fff;color:#1B3A2D;transition:background .15s,color .15s}
        .buyer-btn:hover:not(:disabled){background:#F3F4F6}
        .buyer-btn.primary{background:#1a7a48;border-color:#1a7a48;color:#fff}
        .buyer-btn.primary:hover:not(:disabled){background:#0f4527}
        .buyer-btn:disabled{opacity:.55;cursor:not-allowed}
        .under-review{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:#B45309;font-weight:600}
        .issue-form{display:flex;flex-direction:column;gap:8px;max-width:420px}
        .issue-form select,.issue-form textarea{font-family:inherit;font-size:13px;border:1px solid #D1D5DB;border-radius:8px;padding:9px 11px;color:#111827;background:#fff}
        .issue-form textarea{min-height:70px;resize:vertical}
        .addr-empty{font-size:12.5px;color:#9CA3AF;font-weight:300;font-style:italic}

        .order-locked{display:flex;align-items:center;gap:6px;font-size:11.5px;color:#9CA3AF;font-weight:300;padding-top:14px}

        .empty-state{text-align:center;padding:50px 20px;color:#6B6B6B}
        .empty-icon{margin:0 auto 12px;opacity:0.3}
        .empty-text{font-size:13.5px;font-weight:300}

        .err-banner{display:flex;align-items:center;gap:8px;background:#FEF2F2;border:0.5px solid #FECACA;border-radius:12px;padding:14px 16px;font-size:13px;color:#B91C1C;font-weight:300;margin-bottom:20px}

        @keyframes spin{to{transform:rotate(360deg)}}
        @media(max-width:560px){
          .order-body{grid-template-columns:1fr}
          .order-head-right{align-items:flex-start;flex-direction:row;width:100%;justify-content:space-between}
          .info-row-value{max-width:60%}
        }
        @media(prefers-reduced-motion:reduce){
          .anim{opacity:1;animation:none!important}
        }
      `}</style>

      <div className="ord-page">
        <Navbar />
        <div className="ord-bg"><div className="ord-bg-blob" /></div>

        <div className="ord-wrap">
          <div className="ord-eyebrow">Account</div>
          <h1 className="ord-title">Orders</h1>

          {err && <div className="err-banner"><AlertCircle size={15} />{err}</div>}

          <div className={`anim ${visible ? "go d1" : ""}`}>
            <div className="tabs-wrap">
              <button className={`tab-btn ${tab === "sender" ? "active" : ""}`} onClick={() => setTab("sender")}>
                <ArrowUpRight size={12} /> Selling
                <span className="tab-count">{sentOrders.length}</span>
              </button>
              <button className={`tab-btn ${tab === "buyer" ? "active" : ""}`} onClick={() => setTab("buyer")}>
                <ArrowDownLeft size={12} /> Buying
                <span className="tab-count">{receivedOrders.length}</span>
              </button>
            </div>

            {tab === "sender" && (
              <div className="order-list">
                {sentOrders.length === 0
                  ? <div className="empty-state"><Package size={32} className="empty-icon" /><div className="empty-text">No orders to ship yet.</div></div>
                  : sentOrders.map(o => <OrderCard key={o._id} order={o} role="sender" />)
                }
              </div>
            )}

            {tab === "buyer" && (
              <div className="order-list">
                {receivedOrders.length === 0
                  ? <div className="empty-state"><Package size={32} className="empty-icon" /><div className="empty-text">No orders placed yet.</div></div>
                  : receivedOrders.map(o => <OrderCard key={o._id} order={o} role="buyer" />)
                }
              </div>
            )}
          </div>
        </div>
        <Footer />
      </div>
    </>
  );
}