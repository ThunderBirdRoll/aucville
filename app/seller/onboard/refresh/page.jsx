"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export default function OnboardRefresh() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const started = useRef(false);

  async function post(url, body) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }

  async function retry() {
    setLoading(true);
    try {
      // Where to land after Stripe (kept from the expired link). Same-site paths only.
      const n = new URLSearchParams(window.location.search).get("next");
      const returnTo = n && n.startsWith("/") && !n.startsWith("//") ? n : "/my-auction";

      // update-link picks the right form: onboarding if something is required,
      // or only the extra fields if just eventually_due is left.
      let { res, data } = await post("/api/payment/seller/account/update-link", { returnTo });

      // No Stripe account yet -> create one (first-time onboarding)
      if (res.status === 404) {
        ({ res, data } = await post("/api/payment/seller/account", { returnTo }));
      }

      if (res.status === 401) {
        router.push(`/login?callbackUrl=${encodeURIComponent("/seller/onboard")}`);
        return;
      }
      if (data.alreadyCompleted) {
        router.push(`/seller/onboard/complete?next=${encodeURIComponent(returnTo)}`);
        return;
      }
      if (!res.ok || !data.url) throw new Error(data.error || "no url");

      window.location.href = data.url;
    } catch (e) {
      console.error("refresh onboarding link failed:", e);
      alert("Could not generate a new onboarding link. Please try again.");
      setLoading(false);
    }
  }

  // Auto-get a fresh link once (ref guard stops React strict-mode double fire)
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    retry();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div style={{
      minHeight: "100vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      fontFamily: "'Inter', sans-serif", background: "#f9fafb", gap: 16
    }}>
      <div style={{
        width: 56, height: 56, borderRadius: "50%",
        background: "#fef3c7", display: "flex", alignItems: "center", justifyContent: "center"
      }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none"
          stroke="#92400e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <h1 style={{ fontSize: 20, fontWeight: 700, color: "#1B3A2D", margin: 0 }}>
        Onboarding link expired
      </h1>
      <p style={{ fontSize: 14, color: "#6b7280", margin: 0, textAlign: "center", maxWidth: 300 }}>
        Your setup link expired or was interrupted. Click below to get a fresh one.
      </p>
      <button
        onClick={retry}
        disabled={loading}
        style={{
          marginTop: 8, padding: "10px 24px", borderRadius: 9,
          background: "#1B3A2D", color: "#fff", border: "none",
          fontSize: 14, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer",
          opacity: loading ? 0.7 : 1
        }}
      >
        {loading ? "Generating link…" : "Retry setup"}
      </button>
    </div>
  );
}