"use client";
import { useCallback, useEffect, useState } from "react";

const TABS = [
  { id: "issues", label: "Issues" },
  { id: "awaiting", label: "Awaiting buyer" },
  { id: "unconfirmed", label: "Paid, not confirmed" },
  { id: "failed", label: "Failed" },
  { id: "paid", label: "Paid" },
];

const fmtDollars = (v) => (v == null ? "—" : `$${Number(v).toFixed(2)}`);
const fmtCents = (c) => (c == null ? "—" : `$${(c / 100).toFixed(2)}`);
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");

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

export default function AdminPayoutsPage() {
  const [tab, setTab] = useState("issues");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [paying, setPaying] = useState(null);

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
      setData(json);
    } catch (e) {
      setError(e.message || "Failed to load payouts.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch on tab/page change; the loading flag is intentional.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(tab, page); }, [tab, page, load]);

  async function pay(order) {
    const seller = order.senderId;
    const sellerName = seller?.username || "seller";
    const amount = fmtCents(order.payout?.sellerCents);
    const hasIssue = order.issueStatus === "open";

    let note = "";
    if (hasIssue) {
      const entered = window.prompt(
        `This order has an OPEN issue. Pay ${sellerName} ${amount} anyway?\nA note is required:`,
        ""
      );
      if (entered == null) return;
      note = entered.trim();
      if (!note) { alert("A note is required to pay despite an open issue."); return; }
    } else if (!window.confirm(`Pay ${sellerName} ${amount}? This sends a real Stripe transfer.`)) {
      return;
    }

    setPaying(order._id);
    try {
      const res = await fetch(`/api/admin/payouts/${order._id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ overrideIssue: hasIssue, note }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { alert(json.error || "Payout failed."); return; }
      alert(`Paid ${amount} to ${sellerName}. Transfer: ${json.transferId}`);
      load(tab, page);
    } catch {
      alert("Payout request failed.");
    } finally {
      setPaying(null);
    }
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
            onClick={() => { setTab(t.id); setPage(1); setExpanded(null); }}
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

      {loading && <p style={{ color: "#6B7280" }}>Loading…</p>}
      {error && <p style={{ color: "#B91C1C", fontSize: 14 }}>{error}</p>}

      {!loading && data && data.orders.length === 0 && (
        <p style={{ color: "#6B7280", fontSize: 14 }}>No orders in this tab.</p>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {data?.orders?.map((o) => {
          const isOpen = expanded === o._id;
          const seller = o.senderId, buyer = o.receiverId;
          const canPay = !o.stripeTransferId && o.payoutStatus !== "processing";
          return (
            <div key={o._id} style={{ background: "#fff", border: "1px solid rgba(10,31,20,0.1)", borderRadius: 14, padding: "16px 20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "baseline" }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>
                    {o.auctionId?.title || "Untitled item"}
                    <span style={{ color: "#9CA3AF", fontWeight: 400, fontSize: 12, marginLeft: 8 }}>#{String(o._id).slice(-8)}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: "#6B7280", marginTop: 3 }}>
                    {o.status} · {o.deliveryMethod || "shipping"} · created {fmtDate(o.createdAt)}
                    {o.trackingNumber ? ` · tracking ${o.trackingNumber}` : ""}
                    {o.issueStatus === "open" ? " · ⚠️ ISSUE OPEN" : ""}
                  </div>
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
                      onClick={() => pay(o)}
                      disabled={paying === o._id}
                      style={{ padding: "7px 14px", borderRadius: 8, border: "none", background: o.issueStatus === "open" ? "#B45309" : "#1a7a48", color: "#fff", fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", opacity: paying === o._id ? 0.6 : 1 }}
                    >
                      {paying === o._id ? "Paying…" : o.issueStatus === "open" ? "Pay anyway" : "Pay seller"}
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
    </div>
  );
}
