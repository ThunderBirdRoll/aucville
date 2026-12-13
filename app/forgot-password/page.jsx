"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "../component/Navbar";
import Footer from "../component/Footer";

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.message || "Something went wrong. Please try again.");
        return;
      }

      setSent(true);
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="w-screen h-screen">
        <Navbar />
        <div className="login-page">
          <style>{`
            * {
              box-sizing: border-box;
            }

            .login-page {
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
              width: 700px;
              height: 700px;
              background: radial-gradient(circle, rgba(26,122,72,0.22), transparent 60%);
              top: -250px;
              right: -250px;
              filter: blur(30px);
              pointer-events: none;
            }

            .card {
              width: 100%;
              max-width: 380px;
              background: rgba(255,255,255,0.95);
              border: 1px solid rgba(181,212,195,0.7);
              border-radius: 16px;
              padding: 24px;
              box-shadow: 0 20px 50px rgba(0,0,0,0.08);
              backdrop-filter: blur(12px);
              position: relative;
              z-index: 1;
            }

            .title {
              font-size: 22px;
              font-weight: 800;
              color: #0a1f14;
              margin-bottom: 4px;
            }

            .subtitle {
              font-size: 12.5px;
              color: rgba(0,0,0,0.65);
              margin-bottom: 18px;
              line-height: 1.5;
            }

            .input {
              width: 100%;
              padding: 11px 13px;
              margin-bottom: 10px;
              border-radius: 10px;
              border: 1.5px solid #cfe7da;
              outline: none;
              font-size: 14px;
              transition: all 0.2s ease;
              color: #000;
              background: #fff;
            }

            .input::placeholder {
              color: rgba(0,0,0,0.45);
            }

            .input:focus {
              border-color: #1a7a48;
              box-shadow: 0 0 0 4px rgba(26,122,72,0.12);
            }

            .btn {
              width: 100%;
              padding: 12px;
              border: none;
              border-radius: 10px;
              background: linear-gradient(135deg, #145c35, #1a7a48);
              color: white;
              font-weight: 700;
              font-size: 14px;
              cursor: pointer;
              margin-top: 4px;
              transition: all 0.2s ease;
            }

            .btn:hover {
              transform: translateY(-1px);
              box-shadow: 0 10px 20px rgba(26,122,72,0.25);
            }

            .btn:disabled {
              opacity: 0.6;
              cursor: not-allowed;
              transform: none;
            }

            .footer {
              text-align: center;
              margin-top: 14px;
              font-size: 12px;
              color: rgba(0,0,0,0.6);
            }

            .footer span {
              color: #1a7a48;
              font-weight: 700;
              cursor: pointer;
            }

            .error {
              background: #fef2f2;
              border: 1px solid #fecaca;
              color: #b91c1c;
              font-size: 12.5px;
              padding: 10px 12px;
              border-radius: 8px;
              margin-bottom: 12px;
            }

            .success-box {
              background: #f0fdf4;
              border: 1px solid #bbf7d0;
              color: #166534;
              font-size: 13px;
              line-height: 1.6;
              padding: 14px;
              border-radius: 10px;
              margin-bottom: 4px;
            }

            @media (max-width: 380px) {
              .card {
                padding: 18px;
                border-radius: 14px;
              }

              .title {
                font-size: 19px;
              }
            }

            @media (min-width: 768px) {
              .card {
                max-width: 400px;
                padding: 28px;
              }
            }
          `}</style>

          <div className="bg-glow" />

          {sent ? (
            <div className="card">
              <div className="title">Check Your Email</div>
              <div className="subtitle">
                If an account exists for this address, we've sent a password reset link.
              </div>

              <div className="success-box">
                The link will expire in 60 minutes. If you don't see the email, check
                your spam folder.
              </div>

              <div className="footer">
                <span onClick={() => router.push("/login")}>Back to login</span>
              </div>
            </div>
          ) : (
            <form className="card" onSubmit={handleSubmit}>
              <div className="title">Forgot Password?</div>
              <div className="subtitle">
                Enter the email linked to your account and we'll send you a reset link.
              </div>

              {error && <div className="error">{error}</div>}

              <input
                className="input"
                name="email"
                placeholder="Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <button className="btn" disabled={loading}>
                {loading ? "Sending..." : "Send Reset Link"}
              </button>

              <div className="footer">
                Remembered it?{" "}
                <span onClick={() => router.push("/login")}>Back to login</span>
              </div>
            </form>
          )}
        </div>
      </div>
      <Footer />
    </>
  );
}
