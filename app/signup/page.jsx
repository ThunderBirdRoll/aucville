"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Navbar from "../component/Navbar";
import Footer from "../component/Footer";

function GoogleButton({ label = "Continue with Google" }) {
  return (
    <>
      {/* Divider */}
      <div style={{
        display: "flex", alignItems: "center", gap: 10,
        margin: "14px 0 12px",
      }}>
        <div style={{ flex: 1, height: 1, background: "var(--glass-bdr)" }} />
        <span style={{
          fontSize: 11, color: "black",
          fontFamily: "'DM Sans', sans-serif", whiteSpace: "nowrap",
        }}>
          or continue with
        </span>
        <div style={{ flex: 1, height: 1, background: "var(--glass-bdr)" }} />
      </div>

      {/* Button */}
      <button
        type="button"
        onClick={() => signIn("google", { callbackUrl: "/" })}
        className="google-btn"
      >
        {/* Official Google "G" logo */}
        <svg width="15" height="15" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        {label}
      </button>
    </>
  );
}

export default function SignupPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSignup(e) {
    e.preventDefault();

    if (!agreed) {
      alert("Please agree to the Terms of Service and Privacy Policy to continue.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: form.name,
          email: form.email,
          password: form.password,
          address: "Not provided",
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) throw new Error(data.message || "Could not create account");

      // Email verification required — no auto login.
      setSent(true);

    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
    <Navbar/>
    <div className="signup-page">
      <style>{`
        .signup-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, #ffffff 0%, #f6fbf8 100%);
  font-family: 'DM Sans', sans-serif;
  position: relative;
  overflow: hidden;
}

/* stronger premium glow */
.bg-glow {
  position: absolute;
  width: 700px;
  height: 700px;
  background: radial-gradient(circle, rgba(26,122,72,0.22), transparent 60%);
  top: -250px;
  right: -250px;
  filter: blur(30px);
}

/* CARD IMPROVEMENT */
.card {
  width: 100%;
  max-width: 440px;
  background: rgba(255,255,255,0.95);
  border: 1px solid rgba(181,212,195,0.7);
  border-radius: 18px;
  padding: 32px;
  box-shadow: 0 20px 50px rgba(0,0,0,0.08);
  backdrop-filter: blur(12px);
}

/* TYPOGRAPHY */
.title {
  font-size: 28px;
  font-weight: 800;
  color: #0a1f14;
  margin-bottom: 6px;
  letter-spacing: -0.5px;
}

.subtitle {
  font-size: 13px;
  color: rgba(0,0,0,0.65);
  margin-bottom: 24px;
}

/* INPUTS (BIG IMPROVEMENT) */
.input {
  width: 100%;
  padding: 13px 14px;
  margin-bottom: 12px;
  border-radius: 12px;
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

/* MAIN BUTTON (PREMIUM GRADIENT) */
.btn {
  width: 100%;
  padding: 13px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #145c35, #1a7a48);
  color: white;
  font-weight: 700;
  cursor: pointer;
  margin-top: 6px;
  transition: all 0.2s ease;
}

.btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 20px rgba(26,122,72,0.25);
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* POLICY CHECKBOX */
.policy-row {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin: 4px 0 14px;
}

.policy-checkbox {
  margin-top: 2px;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  accent-color: #1a7a48;
  cursor: pointer;
}

.policy-label {
  font-size: 12.5px;
  line-height: 1.5;
  color: rgba(0,0,0,0.7);
  cursor: pointer;
  user-select: none;
}

.policy-label a {
  color: #1a7a48;
  font-weight: 600;
  text-decoration: none;
}

.policy-label a:hover {
  text-decoration: underline;
}

/* DIVIDER UPGRADE */
.divider {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 18px 0;
  font-size: 12px;
  color: rgba(0,0,0,0.55);
}

.divider::before,
.divider::after {
  content: "";
  flex: 1;
  height: 1px;
  background: rgba(0,0,0,0.1);
}

/* GOOGLE BUTTON PREMIUM */
.google-btn {
  width: 100%;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid #d6e6dd;
  background: #fff;
  cursor: pointer;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  font-size: 14px;
  color: #000;
  transition: all 0.2s ease;
}

.google-btn:hover {
  border-color: #1a7a48;
  box-shadow: 0 6px 18px rgba(0,0,0,0.06);
  transform: translateY(-1px);
}

/* FOOTER */
.footer {
  text-align: center;
  margin-top: 16px;
  font-size: 12px;
  color: rgba(0,0,0,0.6);
}

.footer span {
  color: #0a0a0a;
  font-weight: 700;
  cursor: pointer;
}

.success-box {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #166534;
  font-size: 13px;
  line-height: 1.6;
  padding: 14px;
  border-radius: 10px;
  margin: 6px 0 4px;
  word-break: break-word;
}
      `}</style>



      <div className="bg-glow" />
      
<div className="h-5"></div>
      {sent ? (
        <div className="card">
          <div className="title">Check your email</div>
          <div className="subtitle">We sent a verification link to activate your account.</div>
          <div className="success-box">
            <strong>{form.email}</strong>
            <div style={{ marginTop: 8 }}>
              Open the link in that email to verify your account. The link expires in 1 hour.
            </div>
          </div>
          <button className="btn" type="button" onClick={() => router.push("/login")}>
            Go to Login
          </button>
          <div className="footer">
            Didn't get it?{" "}
            <span onClick={() => setSent(false)}>Try again</span>
          </div>
        </div>
      ) : (
      <form className="card" onSubmit={handleSignup}>
        <div className="title">Create Account</div>
        <div className="subtitle">Join live auctions and start bidding</div>

        <input
          className="input"
          name="name"
          placeholder="Full Name"
          onChange={handleChange}
          required
        />

        <input
          className="input"
          name="email"
          placeholder="Email Address"
          type="email"
          onChange={handleChange}
          required
        />

        <input
          className="input"
          name="password"
          placeholder="Password"
          type="password"
          onChange={handleChange}
          minLength={8}
          required
        />

        <div className="policy-row">
          <input
            type="checkbox"
            id="agree-policy"
            className="policy-checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
          />
          <label htmlFor="agree-policy" className="policy-label">
            I agree to the{" "}
            {/* <a href="/terms" target="_blank" rel="noopener noreferrer">
              Terms of Service
            </a>{" "}
            and{" "} */}
            <span  onClick={() => router.push("/policy")} style={{ color: "#1a7a48", fontWeight: "600", cursor: "pointer" }}>
              Privacy Policy
            </span>
          </label>
        </div>

        <button className="btn" disabled={loading || !agreed}>
          {loading ? "Creating account..." : "Continue with Email"}
        </button>

        <div className="divider">OR</div>

       <GoogleButton label="Sign up with Google" />

        <div className="footer">
          Already have an account?{" "}
          <span onClick={() => router.push("/login")}>Login</span>
        </div>
      </form>
      )}
    <br></br>
    </div>
      <Footer/>
      </>
  

  );
}