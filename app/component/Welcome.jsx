"use client";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { UserPlus, Gavel, Trophy, X } from "lucide-react";

const COOKIE_KEY  = "aucville_visited";
const COOKIE_DAYS = 365; // show only once (persists across visits)

const STEPS = [
  {
    icon: UserPlus,
    title: "Sign up & browse",
    desc: "Create your free account to unlock bidding. Browse thousands of live auctions instantly.",
    tone: "green",
  },
  {
    icon: Gavel,
    title: "Place your bids",
    desc: "Find items you love and bid in real-time. Highest bidder wins when the timer runs out.",
    tone: "amber",
  },
  {
    icon: Trophy,
    title: "Win & check out",
    desc: "Pay securely for won items and track your package right to your doorstep.",
    tone: "green",
  },
];

function setCookie(name, days) {
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=1; expires=${expires}; path=/; SameSite=Lax`;
}

function hasCookie(name) {
  return document.cookie.split(";").some(c => c.trim().startsWith(name + "="));
}

export default function WelcomePopup() {
  const { data: session, status } = useSession();
  const [show, setShow] = useState(false);
  const router = useRouter();

  useEffect(() => {
    // Wait until session is resolved so we don't flash for logged-in users
    if (status === "loading") return;

    // Logged-in users never see the popup
    if (session) return;

    // Returning visitors (cookie present) don't see it again
    if (hasCookie(COOKIE_KEY)) return;

    // New, unauthenticated visitor — set cookie then show
    setCookie(COOKIE_KEY, COOKIE_DAYS);
    setShow(true);
  }, [status, session]);

  function close() { setShow(false); }

  function handleSignIn() {
    close();
    router.push("/login");
  }

  if (!show) return null;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

        @keyframes wp-fade-in  { from { opacity: 0; } to { opacity: 1; } }
        @keyframes wp-slide-up { from { opacity: 0; transform: translateY(18px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }

        .wp-overlay {
          position: fixed; inset: 0; z-index: 9999;
          background: rgba(10, 31, 20, 0.42);
          backdrop-filter: blur(4px);
          display: flex; align-items: center; justify-content: center;
          padding: 16px;
          animation: wp-fade-in .22s ease forwards;
          font-family: 'DM Sans', 'Helvetica Neue', sans-serif;
        }
        .wp-modal {
          background: #ffffff;
          border-radius: 20px;
          width: 100%; max-width: 420px;
          overflow: hidden;
          box-shadow: 0 24px 60px rgba(10,31,20,0.22);
          animation: wp-slide-up .32s cubic-bezier(.22,.68,0,1.08) forwards;
          position: relative;
        }

        /* ── header ── */
        .wp-head {
          background: linear-gradient(160deg, #eef8f2 0%, #dcf0e5 100%);
          padding: 28px 24px 22px;
          text-align: center;
          position: relative;
          border-bottom: 1px solid rgba(26,122,72,0.10);
        }
        .wp-icon {
          width: 64px; height: 64px; border-radius: 16px;
          background: #ffffff;
          display: flex; align-items: center; justify-content: center;
          margin: 0 auto 14px;
          box-shadow: 0 8px 22px rgba(20,61,43,0.12);
          overflow: hidden;
        }
        .wp-icon img { width: 64px; height: 64px; object-fit: contain; display: block; }
        .wp-title {
          font-size: 21px; font-weight: 800; color: #143d2b;
          margin-bottom: 5px; letter-spacing: -0.5px;
        }
        .wp-title em { font-style: normal; color: #1a7a48; }
        .wp-sub { font-size: 12.5px; color: #4f6a5d; font-weight: 400; }

        .wp-close {
          position: absolute; top: 14px; right: 14px;
          width: 30px; height: 30px; border-radius: 50%;
          background: rgba(255,255,255,0.75); border: 1px solid rgba(20,61,43,0.10);
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; color: #4f6a5d;
          transition: background .15s, color .15s;
        }
        .wp-close:hover { background: #ffffff; color: #143d2b; }

        /* ── body ── */
        .wp-body { padding: 22px 24px 22px; }
        .wp-steps { display: flex; flex-direction: column; gap: 16px; margin-bottom: 22px; }

        .wp-step { display: flex; gap: 13px; align-items: flex-start; }
        .wp-step-icon {
          flex-shrink: 0; width: 36px; height: 36px; border-radius: 11px;
          display: flex; align-items: center; justify-content: center;
        }
        .wp-step-icon.green { background: #e8f5ee; color: #1a7a48; }
        .wp-step-icon.amber { background: #fef3e2; color: #b45309; }

        .wp-step-title { font-size: 14px; font-weight: 700; color: #143d2b; margin-bottom: 3px; }
        .wp-step-desc  { font-size: 12.5px; color: #5f766c; line-height: 1.6; }

        /* ── buttons ── */
        .wp-btns { display: flex; gap: 10px; }
        .wp-btn-primary {
          flex: 1; background: linear-gradient(135deg, #145c35, #1a7a48); color: #ffffff;
          border: none; border-radius: 11px;
          padding: 12px 0; font-size: 13.5px; font-weight: 700;
          cursor: pointer; font-family: inherit; letter-spacing: 0.1px;
          box-shadow: 0 6px 16px rgba(26,122,72,0.22);
          transition: background .15s, transform .1s;
        }
        .wp-btn-primary:hover  { background: linear-gradient(135deg, #0f4527, #145c35); }
        .wp-btn-primary:active { transform: none; }

        .wp-btn-ghost {
          flex: 1; background: #ffffff; color: #2f5a45;
          border: 1px solid #cfe2d8; border-radius: 11px;
          padding: 12px 0; font-size: 13.5px; font-weight: 600;
          cursor: pointer; font-family: inherit;
          transition: background .15s, border-color .15s;
        }
        .wp-btn-ghost:hover { background: #f0faf5; border-color: #1a7a48; }

        .wp-note {
          text-align: center; font-size: 11px; color: #8fada0;
          margin-top: 14px; line-height: 1.5;
        }

        @media (max-width: 400px) {
          .wp-btns { flex-direction: column; }
        }
        @media (prefers-reduced-motion: reduce) {
          .wp-overlay, .wp-modal { animation: none; }
        }
      `}</style>

      <div className="wp-overlay" onClick={close}>
        <div className="wp-modal" onClick={e => e.stopPropagation()}>

          <div className="wp-head">
            <div className="wp-icon">
              <img src="/logo.png" alt="Aucville logo" />
            </div>
            <div className="wp-title">Welcome to <em>Aucville</em></div>
            <div className="wp-sub">Real-time auctions, verified sellers, secure shipping</div>
            <button className="wp-close" onClick={close} aria-label="Close">
              <X size={15} />
            </button>
          </div>

          <div className="wp-body">
            <div className="wp-steps">
              {STEPS.map(({ icon: Icon, title, desc, tone }) => (
                <div className="wp-step" key={title}>
                  <div className={`wp-step-icon ${tone}`}>
                    <Icon size={18} strokeWidth={2} />
                  </div>
                  <div>
                    <div className="wp-step-title">{title}</div>
                    <div className="wp-step-desc">{desc}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="wp-btns">
              <button className="wp-btn-primary" onClick={handleSignIn}>Sign in to start</button>
              <button className="wp-btn-ghost" onClick={close}>Just browsing</button>
            </div>

            <div className="wp-note">Free to join · Secure payments by Stripe · Shipping by FedEx</div>
          </div>

        </div>
      </div>
    </>
  );
}
