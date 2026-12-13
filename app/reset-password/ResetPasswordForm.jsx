"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "../component/Navbar";
import Footer from "../component/Footer";

export default function ResetPasswordForm({ token }) {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const missingToken = !token;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.message || "Something went wrong. Please try again.");
        return;
      }

      setDone(true);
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

            .hint {
              font-size: 11.5px;
              color: rgba(0,0,0,0.5);
              margin: -2px 0 10px;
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

          {missingToken ? (
            <div className="card">
              <div className="title">Invalid Link</div>
              <div className="subtitle">
                This password reset link is missing its token or is malformed.
              </div>

              <div className="error">
                Please request a new password reset email to continue.
              </div>

              <div className="footer">
                <span onClick={() => router.push("/forgot-password")}>
                  Request new link
                </span>
              </div>
            </div>
          ) : done ? (
            <div className="card">
              <div className="title">Password Updated</div>
              <div className="subtitle">
                Your password has been changed successfully.
              </div>

              <div className="success-box">
                You can now log in with your new password.
              </div>

              <button className="btn" onClick={() => router.push("/login")}>
                Go to Login
              </button>
            </div>
          ) : (
            <form className="card" onSubmit={handleSubmit}>
              <div className="title">Set New Password</div>
              <div className="subtitle">
                Choose a new password for your Aucville account.
              </div>

              {error && <div className="error">{error}</div>}

              <input
                className="input"
                name="password"
                placeholder="New Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <input
                className="input"
                name="confirm"
                placeholder="Confirm New Password"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />

              <div className="hint">At least 8 characters.</div>

              <button className="btn" disabled={loading}>
                {loading ? "Updating..." : "Update Password"}
              </button>

              <div className="footer">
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
