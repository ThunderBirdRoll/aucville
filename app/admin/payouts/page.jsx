"use client";
import { useCallback, useEffect, useState } from "react";

const TABS = [
  { id: "issues", label: "Issues" },
  { id: "awaiting", label: "Awaiting buyer" },
  { id: "unconfirmed", label: "Paid, not confirmed" },
  { id: "failed", label: "Failed" },
  { id: "paid", label: "Paid" },
];

const STALE_LOCK_MS = 10 * 60 * 1000;

const fmtDollars = (v) => (v == null ? "—" : `$${Number(v).toFixed(2)}`);
const fmtCents = (c) => (c == null ? "—" : `$${(c / 100).toFixed(2)}`);
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");

// What the admin should do next, per error code from the pay API.
const HINTS = {
  payment_not_clean: "Verify the buyer's payment in Stripe first — do not pay this order until it succeeds.",
  seller_not_ready: "The seller must finish Stripe onboarding before they can receive payouts.",
  already_paid: "Nothing to do — the transfer already exists.",
  in_progress: "Another payout is running for this order. Wait a minute, then refresh.",
  issue_open: "Review the issue first, or use Pay anyway with a required note.",
  no_payment: "This order has no recorded buyer payment.",
  invalid_amount: "The payout amount is zero — check the order amount.",
  not_eligible: "This order's current status doesn't allow a payout.",
  note_required: "Write a note explaining why you're paying despite the open issue.",
};
const hintFor = (code) => (code && HINTS[code]) || "";

function addr(a) {
  if (!a) return "No address on file";
  return [a.addressline1, a.addressline2, [a.city, a.state, a.zip].filter(Boolean).join(" "), a.country]
    .filter(Boolean)
    .join(", ") || "No address on file";
}

function Breakdown({ order }) {
  const p = order.payout || {};
  const rowStyle = { display: "flex", justifyContent: "space-between", gap: 16, padding: "3px 0", fontSize: 12.5 };
  return (
    <div style={{ background: "#f4faf6", border: "1px solid rgba(26,122,72,0.15)", borderRadius: 10, padding: "10px 14px", marginTop: 10, maxWidth: 380 }}>
      <div style={rowStyle}><span>Total (buyer paid):</span><strong>{fmtDollars(order.totalAmount)}</strong></div>
      <div style={rowStyle}><span>Amount (product):</span><strong>{fmtDollars(order.amount)}</strong></div>
      <div style={rowStyle}><span>Shipping (stays with us):</span><strong>{fmtDollars(order.shippingAmount)}</strong></div>
      <div style={rowStyle}><span>Platform fee (7% of amount):</span><strong>{fmtCents(p.feeCents)}</strong></div>
      <div style={{ ...rowStyle, borderTop: "1px solid rgba(26,122,72,0.25)", marginTop: 4, paddingTop: 6 }}>
        <span>Send to seller:</span><strong style={{ color: "#145c35" }}>{fmtCents(p.sellerCents)}</strong>
      </div>
    </div>
  );
}

function PersonBlock({ label, u }) {
  if (!u) return <div><strong>{label}:</strong> <span style={{ color: "#9CA3AF" }}>unknown</span></div>;
  return (
    <div style={{ marginBottom: 6 }}>
      <strong>{label}:</strong> {u.username} · {u.email} · {u.contact || "no phone"}
      <div style={{ color: "#6B7280", fontSize: 12.5 }}>{addr(u.address)}</div>
    </div>
  );
}

function StatusChip({ order }) {
  const paid = !!order.stripeTransferId || order.payoutStatus === "paid";
  const failed = order.payoutStatus === "failed";
  const processing = order.payoutStatus === "processing";
  let style = { background: "#F3F4F6", color: "#6B7280" };
  let label = "Not paid";
  if (paid) { style = { background: "#e8f5ee", color: "#145c35" }; label = "Paid"; }
  else if (failed) { style = { background: "#FEE2E2", color: "#B91C1C" }; label = "Failed"; }
  else if (processing) { style = { background: "#FEF3E2", color: "#92600a" }; label = "Processing"; }
  return (
    <span style={{ display: "inline-block", marginLeft: 8, padding: "2px 9px", borderRadius: 20, fontSize: 10.5, fontWeight: 700, letterSpacing: 0.3, verticalAlign: "middle", ...style }}>
      {label}
    </span>
  );
}

function CopyBtn({ text }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      onClick={() => {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(text).then(() => {
          setOk(true);
          setTimeout(() => setOk(false), 1500);
        }).catch(() => {});
      }}
      style={{
        padding: "2px 8px", borderRadius: 6, border: "1px solid rgba(26,122,72,0.3)",
        background: "#fff", color: "#145c35", fontSize: 11, cursor: "pointer", fontFamily: "inherit",
      }}
      title="Copy transfer ID"
    >
      {ok ? "Copied ✓" : "Copy"}
    </button>
  );
}

const overlayStyle = {
  position: "fixed", inset: 0, zIndex: 9999,
  background: "rgba(0,0,0,0.42)",
  display: "flex", alignItems: "center", justifyContent: "center",
  padding: 16, fontFamily: "'Inter','Helvetica Neue',sans-serif",
};
const modalStyle = {
  background: "#fff", borderRadius: 16, width: "100%", maxWidth: 460,
  overflow: "hidden", maxHeight: "90vh", overflowY: "auto",
  boxShadow: "0 20px 50px rgba(10,31,20,0.25)",
};
const primaryBtnStyle = {
  flex: 1, background: "#1a7a48", color: "#fff", border: "none", borderRadius: 10,
  padding: "11px 0", fontSize: 13.5, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
};
const ghostBtnStyle = {
  flex: 1, background: "#fff", color: "#4d7060", border: "1px solid #c8ddd5", borderRadius: 10,
  padding: "11px 0", fontSize: 13.5, cursor: "pointer", fontFamily: "inherit",
};

function PayModal({ order, onClose, onSuccess, onChanged }) {
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);

  const hasIssue = order.issueStatus === "open";
  const seller = order.senderId;
  const sellerName = seller?.username || "seller";
  const amount = fmtCents(order.payout?.sellerCents);

  async function confirm() {
    if (hasIssue && !note.trim()) {
      setError("A note is required to pay despite an open issue.");
      setHint("");
      return;
    }
    setBusy(true);
    setError("");
    setHint("");
    try {
      const res = await fetch(`/api/admin/payouts/${order._id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ overrideIssue: hasIssue, note: note.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Payout failed.");
        setHint(hintFor(json.code));
        onChanged(); // refresh the list so chips / payout state stay accurate
        return;
      }
      onSuccess(json, { sellerName, amount });
    } catch {
      setError("Payout request failed — network error.");
      setHint("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={overlayStyle} onClick={busy ? undefined : onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={{ background: "#0f4527", padding: "15px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ color: "#d0f0e0", fontWeight: 600, fontSize: 15 }}>Confirm payout</div>
          <button
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            style={{
              width: 28, height: 28, borderRadius: "50%", border: "none",
              background: "rgba(255,255,255,0.10)", color: "#d0f0e0",
              cursor: busy ? "default" : "pointer", fontSize: 14, lineHeight: 1, fontFamily: "inherit",
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ padding: "18px 20px 20px" }}>
          <div style={{ fontWeight: 600, fontSize: 14 }}>
            {order.auctionId?.title || "Untitled item"}
            <span style={{ color: "#9CA3AF", fontWeight: 400, fontSize: 12, marginLeft: 8 }}>#{String(order._id).slice(-8)}</span>
          </div>
          <div style={{ fontSize: 13, color: "#4B5563", marginTop: 5 }}>
            Pay <strong style={{ color: "#145c35" }}>{amount}</strong> to <strong>{sellerName}</strong>
            {seller?.email ? ` (${seller.email})` : ""}
          </div>

          <Breakdown order={order} />

          {hasIssue && (
            <div style={{ marginTop: 12, background: "#FEF3E2", border: "1px solid #F5C842", borderRadius: 10, padding: "10px 12px" }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "#92600a", marginBottom: 6 }}>
                ⚠️ This order has an OPEN issue ({order.issueReason || "reason unknown"}) — a note is required.
              </div>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Why are you paying despite the open issue?"
                rows={3}
                disabled={busy}
                style={{
                  width: "100%", boxSizing: "border-box", border: "1px solid #e3d3a8",
                  borderRadius: 8, padding: "8px 10px", font: "inherit", fontSize: 13,
                  resize: "vertical", background: "#fff",
                }}
              />
            </div>
          )}

          {error && (
            <div style={{ marginTop: 12, background: "#FEE2E2", border: "1px solid #F5B7B7", borderRadius: 10, padding: "10px 12px", fontSize: 13, color: "#B91C1C" }}>
              <strong>{error}</strong>
              {hint && <div style={{ marginTop: 5, fontSize: 12.5, color: "#7F1D1D", lineHeight: 1.5 }}>{hint}</div>}
            </div>
          )}

          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button onClick={onClose} disabled={busy} style={ghostBtnStyle}>Cancel</button>
            <button onClick={confirm} disabled={busy} style={{ ...primaryBtnStyle, opacity: busy ? 0.6 : 1 }}>
              {busy ? "Paying…" : `Pay ${amount}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminPayoutsPage() {
  const [tab, setTab] = useState("issues");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [modal, setModal] = useState(null); // order currently being paid
  const [banner, setBanner] = useState(null); // { type: "success", message, transferId }

  const load = useCallback(async (t, p) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/payouts?tab=${t}&page=${p}`);
      const json = await res.json().catch(() => ({}));
      if (res.status === 403 || res.status === 401) {
        setError("Admin access required. Log in with the admin account.");
        setData(null);
        return;
      }
      if (!res.ok) throw new Error(json.error || "Failed to load payouts.");
      setData({ ...json, fetchedAt: Date.now() });
    } catch (e) {
      setError(e.message || "Failed to load payouts.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch on tab/page change; the loading flag is intentional.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(tab, page); }, [tab, page, load]);

  function handlePaid(json, { sellerName, amount }) {
    setModal(null);
    setBanner({ type: "success", message: `Paid ${amount} to ${sellerName}.`, transferId: json.transferId });
    load(tab, page);
  }

  return (
    <div style={{ minHeight: "100vh", background: "#fafcfb", fontFamily: "'Inter','Helvetica Neue',sans-serif", color: "#0a1f14", padding: "32px clamp(16px, 4vw, 48px)" }}>
      <h1 style={{ fontSize: 26, margin: "0 0 4px" }}>Payouts admin</h1>
      <p style={{ color: "#6B7280", fontSize: 13, margin: "0 0 24px" }}>
        Seller payouts, issue reviews and failed transfers.
      </p>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 18 }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => { setTab(t.id); setPage(1); setExpanded(null); setBanner(null); }}
            style={{
              padding: "8px 16px", borderRadius: 20, border: "1px solid",
              borderColor: tab === t.id ? "#1a7a48" : "rgba(26,122,72,0.25)",
              background: tab === t.id ? "#1a7a48" : "#fff",
              color: tab === t.id ? "#fff" : "#145c35",
              fontSize: 13, cursor: "pointer", fontFamily: "inherit",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {banner && (
        <div
          style={{
            display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap",
            background: "#e8f5ee", border: "1px solid #b5d4c3", borderRadius: 12,
            padding: "12px 16px", marginBottom: 16, fontSize: 13.5, color: "#145c35",
          }}
        >
          <strong>✅ {banner.message}</strong>
          {banner.transferId && (
            <span style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: 12.5 }}>
              <code style={{ background: "#fff", border: "1px solid rgba(26,122,72,0.2)", borderRadius: 6, padding: "2px 8px" }}>
                {banner.transferId}
              </code>
              <CopyBtn text={banner.transferId} />
            </span>
          )}
          <button
            onClick={() => setBanner(null)}
            style={{ marginLeft: "auto", border: "none", background: "transparent", color: "#145c35", cursor: "pointer", fontSize: 16, fontFamily: "inherit" }}
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      )}

      {loading && <p style={{ color: "#6B7280" }}>Loading…</p>}
      {error && <p style={{ color: "#B91C1C", fontSize: 14 }}>{error}</p>}

      {!loading && data && data.orders.length === 0 && (
        <p style={{ color: "#6B7280", fontSize: 14 }}>No orders in this tab.</p>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {data?.orders?.map((o) => {
          const isOpen = expanded === o._id;
          const seller = o.senderId, buyer = o.receiverId;
          const lockedAt = o.payoutLockedAt ? new Date(o.payoutLockedAt).getTime() : 0;
          const freshLock = o.payoutStatus === "processing" && lockedAt && data.fetchedAt - lockedAt < STALE_LOCK_MS;
          const canPay = !o.stripeTransferId && !freshLock && o.payoutStatus !== "paid";
          const isFailed = o.payoutStatus === "failed";
          return (
            <div key={o._id} style={{ background: "#fff", border: "1px solid rgba(10,31,20,0.1)", borderRadius: 14, padding: "16px 20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>
                    {o.auctionId?.title || "Untitled item"}
                    <span style={{ color: "#9CA3AF", fontWeight: 400, fontSize: 12, marginLeft: 8 }}>#{String(o._id).slice(-8)}</span>
                    <StatusChip order={o} />
                  </div>
                  <div style={{ fontSize: 12.5, color: "#6B7280", marginTop: 3 }}>
                    {o.status} · {o.deliveryMethod || "shipping"} · created {fmtDate(o.createdAt)}
                    {o.trackingNumber ? ` · tracking ${o.trackingNumber}` : ""}
                    {o.issueStatus === "open" ? " · ⚠️ ISSUE OPEN" : ""}
                  </div>
                  {isFailed && o.payoutError && (
                    <div style={{ fontSize: 12.5, color: "#B91C1C", marginTop: 3 }}>Payout error: {o.payoutError}</div>
                  )}
                  {o.stripeTransferId && (
                    <div style={{ fontSize: 12.5, color: "#145c35", marginTop: 3, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      Transfer {o.stripeTransferId}
                      <CopyBtn text={o.stripeTransferId} />
                      {o.sellerPaidAt ? <span style={{ color: "#6B7280" }}>· paid {fmtDate(o.sellerPaidAt)}</span> : null}
                    </div>
                  )}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={() => setExpanded(isOpen ? null : o._id)}
                    style={{ padding: "7px 14px", borderRadius: 8, border: "1px solid rgba(26,122,72,0.3)", background: "#fff", color: "#145c35", fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" }}
                  >
                    {isOpen ? "Hide" : "Details"}
                  </button>
                  {canPay && (
                    <button
                      onClick={() => { setBanner(null); setModal(o); }}
                      style={{
                        padding: "7px 14px", borderRadius: 8, border: "none",
                        background: o.issueStatus === "open" ? "#B45309" : "#1a7a48",
                        color: "#fff", fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
                      }}
                    >
                      {isFailed ? "Retry payout" : o.issueStatus === "open" ? "Pay anyway" : "Pay seller"}
                    </button>
                  )}
                </div>
              </div>

              <Breakdown order={o} />

              {isOpen && (
                <div style={{ marginTop: 14, borderTop: "1px solid rgba(10,31,20,0.08)", paddingTop: 14, fontSize: 13, display: "grid", gap: 4 }}>
                  <PersonBlock label="Buyer" u={buyer} />
                  <PersonBlock label="Seller" u={seller} />
                  <div><strong>Issue:</strong> {o.issueReason || "—"} · {o.issueNote ? `"${o.issueNote}"` : "no note"} · reported {fmtDate(o.issueReportedAt)}</div>
                  <div><strong>Payout error:</strong> {o.payoutError || "—"}</div>
                  <div><strong>Transfer:</strong> {o.stripeTransferId || "—"} {o.sellerPaidAt ? `· paid ${fmtDate(o.sellerPaidAt)}` : ""}</div>
                  <div><strong>Admin note:</strong> {o.adminNote || "—"}</div>
                  <div><strong>Auto payout:</strong> {o.deliveryMethod === "pickup" ? `after ${fmtDate(o.paidAt)} + 8 days` : o.pickupScheduledAt ? `after ${fmtDate(o.pickupScheduledAt)} + 8 days` : "not eligible (missing date)"}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {data && data.totalPages > 1 && (
        <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 18 }}>
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid rgba(26,122,72,0.3)", background: "#fff", cursor: "pointer", fontFamily: "inherit" }}>Prev</button>
          <span style={{ fontSize: 13, color: "#6B7280" }}>Page {data.page} of {data.totalPages} · {data.total} orders</span>
          <button disabled={page >= data.totalPages} onClick={() => setPage(page + 1)} style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid rgba(26,122,72,0.3)", background: "#fff", cursor: "pointer", fontFamily: "inherit" }}>Next</button>
        </div>
      )}

      {modal && (
        <PayModal
          order={modal}
          onClose={() => setModal(null)}
          onSuccess={handlePaid}
          onChanged={() => load(tab, page)}
        />
      )}
    </div>
  );
}
