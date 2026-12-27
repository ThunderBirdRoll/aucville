"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "../component/Navbar";
import Footer from "../component/Footer";

export default function VerifyEmailClient({ token, email }) {
  const router = useRouter();
  const [status, setStatus] = useState("loading"); // loading | success | error
  const [message, setMessage] = useState("Verifying your email...");

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (!token) {
        setStatus("error");
        setMessage("This verification link is missing its token.");
        return;
      }
      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, email }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setStatus("error");
          setMessage(data.message || "This verification link is invalid or has expired.");
          return;
        }
        setStatus("success");
        setMessage(data.message || "Email verified successfully. You can now log in.");
      } catch {
        if (cancelled) return;
        setStatus("error");
        setMessage("Network error. Please try again.");
      }
    }

    run();
    return () => { cancelled = true; };
  }, [token, email]);

  return (
    <>
      <div className="w-screen h-screen">
        <Navbar />
        <div className="verify-page">
          <style>{`
            * { box-sizing: border-box; }
            .verify-page {
              min-height: calc(100vh - 64px);
              width: 100%;
              display: flex;
              align-items: center;
              justify-content: center;
              background: linear-gradient(180deg, #ffffff 0%, #f6fbf8 100%);
              font-family: 'DM Sans', sans-serif;
              position: relative;
              overflow: hidden;
              padding: 24px 16px;
            }
            .bg-glow {
              position: absolute;
              width: 700px; height: 700px;
              background: radial-gradient(circle, rgba(26,122,72,0.22), transparent 60%);
              top: -250px; right: -250px;
              filter: blur(30px); pointer-events: none;
            }
            .card {
              width: 100%; max-width: 400px;
              background: rgba(255,255,255,0.95);
              border: 1px solid rgba(181,212,195,0.7);
              border-radius: 16px; padding: 28px;
              box-shadow: 0 20px 50px rgba(0,0,0,0.08);
              backdrop-filter: blur(12px);
              position: relative; z-index: 1;
            }
            .title { font-size: 22px; font-weight: 800; color: #0a1f14; margin-bottom: 6px; }
            .subtitle { font-size: 13px; color: rgba(0,0,0,0.65); margin-bottom: 18px; line-height: 1.6; }
            .box {
              font-size: 13px; line-height: 1.6; padding: 14px; border-radius: 10px; margin-bottom: 4px;
            }
            .box.loading { background: #f0faf5; border: 1px solid #cfe7da; color: #145c35; }
            .box.success { background: #f0fdf4; border: 1px solid #bbf7d0; color: #166534; }
            .box.error { background: #fef2f2; border: 1px solid #fecaca; color: #b91c1c; }
            .btn {
              width: 100%; padding: 12px; border: none; border-radius: 10px;
              background: linear-gradient(135deg, #145c35, #1a7a48);
              color: white; font-weight: 700; font-size: 14px; cursor: pointer;
              margin-top: 14px; transition: all 0.2s ease;
            }
            .btn:hover { transform: translateY(-1px); box-shadow: 0 10px 20px rgba(26,122,72,0.25); }
            .footer { text-align: center; margin-top: 14px; font-size: 12px; color: rgba(0,0,0,0.6); }
            .footer span { color: #1a7a48; font-weight: 700; cursor: pointer; }
          `}</style>

          <div className="bg-glow" />

          <div className="card">
            <div className="title">
              {status === "loading" ? "Verifying Email" : status === "success" ? "Email Verified" : "Verification Problem"}
            </div>
            <div className="subtitle">
              {status === "loading"
                ? "Please wait while we confirm your email address."
                : status === "success"
                ? "Your Aucville account is now active."
                : "We couldn't verify this link."}
            </div>

            <div className={`box ${status}`}>{message}</div>

            {status === "success" && (
              <button className="btn" onClick={() => router.push("/login")}>Go to Login</button>
            )}

            {status === "error" && (
              <div className="footer">
                <span onClick={() => router.push("/signup")}>Back to sign up</span>
                {" · "}
                <span onClick={() => router.push("/login")}>Login</span>
              </div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
}
