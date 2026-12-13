"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useEffect } from "react";

const BROWSE_ITEMS = [
  { label: "All auctions",   href: "/auction" },
  { label: "Create auction", href: "/create-auction" },
];

const ACCOUNT_ITEMS = [
  { label: "My auctions",      href: "/my-auction" },
  { label: "Orders",           href: "/orders" },
  { label: "Shipping address", href: "/address" },
];

const SUPPORT_ITEMS = [
  { label: "Contact us",        href: "/contact" },
  { label: "Privacy & policy",  href: "/policy" },
  { label: "Track my order",    href: "/orders" },
];

export default function Footer() {
  const router  = useRouter();
  const ref     = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) setVisible(true); },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const goTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  const renderLinks = (items) =>
    items.map(({ label, href }) => (
      <button key={label} className="ft-link" onClick={() => router.push(href)}>
        <span>{label}</span>
      </button>
    ));

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        *, *::before, *::after { box-sizing: border-box; }

        @keyframes ftSlideUp {
          from { opacity: 0; transform: translateY(18px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .ft {
          background: #0a1f14;
          color: #ffffff;
          font-family: 'Inter', 'Helvetica Neue', sans-serif;
          position: relative;
          overflow: hidden;
        }
        .ft::before {
          content: '';
          position: absolute; inset: 0;
          background:
            radial-gradient(ellipse 55% 70% at 88% -10%, rgba(82,183,136,0.16), transparent 62%),
            radial-gradient(ellipse 45% 60% at 0% 110%, rgba(26,122,72,0.12), transparent 65%);
          pointer-events: none;
        }

        .ft-accent {
          height: 3px; width: 100%;
          background: linear-gradient(90deg, #1a7a48 0%, #52B788 55%, #b7e4cd 100%);
        }

        .ft-wrap {
          max-width: 1180px; margin: 0 auto;
          padding: clamp(46px, 6vw, 76px) clamp(18px, 5vw, 48px) 26px;
          position: relative; z-index: 1;
        }

        .ft-anim { opacity: 0; }
        .ft-anim.go { animation: ftSlideUp .6s cubic-bezier(.22,.68,0,1.1) forwards; }
        .ft-anim.go.d1 { animation-delay: .04s; }
        .ft-anim.go.d2 { animation-delay: .11s; }
        .ft-anim.go.d3 { animation-delay: .18s; }
        .ft-anim.go.d4 { animation-delay: .25s; }

        .ft-grid {
          display: grid;
          grid-template-columns: 1.7fr 1fr 1fr 1fr 1.2fr;
          gap: clamp(24px, 3.4vw, 44px);
          padding-bottom: clamp(30px, 4vw, 46px);
        }

        /* ── brand ── */
        .ft-logo {
          font-size: 26px; font-weight: 800; letter-spacing: -0.9px;
          color: #ffffff; cursor: pointer; margin-bottom: 14px;
          display: inline-block; line-height: 1;
        }
        .ft-logo span { color: #52B788; }
        .ft-tagline {
          font-size: 13px; color: rgba(255,255,255,0.6);
          line-height: 1.75; max-width: 280px; margin-bottom: 18px;
        }
        .ft-live-badge {
          display: inline-flex; align-items: center; gap: 8px;
          border: 1px solid rgba(82,183,136,0.3);
          background: rgba(82,183,136,0.1);
          border-radius: 999px; padding: 6px 14px;
          font-size: 11px; color: #b7e4cd; font-weight: 500;
          letter-spacing: 0.2px; margin-bottom: 18px;
        }
        .ft-live-dot {
          width: 6px; height: 6px; border-radius: 50%;
          background: #52B788; flex-shrink: 0;
          box-shadow: 0 0 0 4px rgba(82,183,136,0.14);
        }
        .ft-trust {
          display: flex; flex-direction: column; gap: 7px;
          font-size: 11.5px; color: rgba(255,255,255,0.45);
        }
        .ft-trust span { display: inline-flex; align-items: center; gap: 7px; }
        .ft-trust i {
          width: 5px; height: 5px; border-radius: 50%;
          background: #1a7a48; box-shadow: 0 0 0 3px rgba(82,183,136,0.12);
          flex-shrink: 0;
        }

        /* ── nav columns ── */
        .ft-col-title {
          font-size: 10.5px; font-weight: 700; color: #52B788;
          text-transform: uppercase; letter-spacing: 1.5px;
          margin-bottom: 18px;
        }
        .ft-col-title::after {
          content: ''; display: block;
          width: 20px; height: 2px; border-radius: 2px;
          background: linear-gradient(90deg, #52B788, rgba(82,183,136,0));
          margin-top: 9px;
        }
        .ft-links { display: flex; flex-direction: column; gap: 12px; }
        .ft-link {
          font-size: 13px; font-weight: 400;
          color: rgba(255,255,255,0.68);
          cursor: pointer; transition: color .15s, transform .15s;
          background: none; border: none; padding: 0;
          font-family: inherit; text-align: left;
          width: fit-content;
        }
        .ft-link:hover { color: #ffffff; transform: translateX(4px); }
        .ft-link span { border-bottom: 1px solid transparent; padding-bottom: 1px; }
        .ft-link:hover span { border-bottom-color: rgba(82,183,136,0.55); }

        /* ── help card ── */
        .ft-cta {
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(82,183,136,0.22);
          border-radius: 16px;
          padding: 20px 18px;
          transition: border-color .2s ease, background .2s ease;
        }
        .ft-cta:hover { border-color: rgba(82,183,136,0.4); background: rgba(255,255,255,0.08); }
        .ft-cta-title { font-size: 13.5px; font-weight: 600; color: #ffffff; margin-bottom: 6px; }
        .ft-cta-sub { font-size: 12px; color: rgba(255,255,255,0.58); line-height: 1.6; margin-bottom: 16px; }
        .ft-cta-btn {
          width: 100%;
          background: #52B788; color: #062014;
          border: none; border-radius: 999px;
          padding: 10px 16px; font-size: 12.5px;
          font-weight: 700; font-family: inherit;
          cursor: pointer; transition: background .15s, transform .15s;
          text-align: center;
        }
        .ft-cta-btn:hover { background: #7fd3a9; transform: translateY(-1px); }

        .ft-hr {
          height: 1px; margin-bottom: 20px;
          background: linear-gradient(90deg, rgba(82,183,136,0.35), rgba(255,255,255,0.08) 40%, rgba(255,255,255,0.08));
        }

        .ft-bottom {
          display: flex; align-items: center;
          justify-content: space-between;
          gap: 16px; flex-wrap: wrap;
        }
        .ft-copy { font-size: 12px; color: rgba(255,255,255,0.42); }
        .ft-copy strong { color: rgba(255,255,255,0.85); font-weight: 600; }

        .ft-legal { display: flex; gap: 18px; align-items: center; flex-wrap: wrap; }
        .ft-legal-link {
          font-size: 12px; color: rgba(255,255,255,0.5);
          background: none; border: none; padding: 0;
          font-family: inherit; cursor: pointer;
          transition: color .15s;
        }
        .ft-legal-link:hover { color: #b7e4cd; }

        .ft-right { display: flex; align-items: center; gap: 16px; }
        .ft-socials { display: flex; gap: 10px; align-items: center; }
        .ft-social {
          width: 34px; height: 34px;
          display: flex; align-items: center; justify-content: center;
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 50%;
          color: rgba(255,255,255,0.6); cursor: pointer;
          transition: color .15s, border-color .15s, background .15s, transform .15s;
        }
        .ft-social:hover {
          color: #ffffff; background: rgba(82,183,136,0.14);
          border-color: rgba(82,183,136,0.4); transform: translateY(-2px);
        }
        .ft-top {
          display: inline-flex; align-items: center; gap: 7px;
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.12);
          border-radius: 999px; padding: 8px 15px;
          color: rgba(255,255,255,0.7); font-family: inherit;
          font-size: 11.5px; font-weight: 600; cursor: pointer;
          transition: color .15s, border-color .15s, background .15s, transform .15s;
        }
        .ft-top:hover {
          color: #ffffff; border-color: rgba(82,183,136,0.45);
          background: rgba(82,183,136,0.12); transform: translateY(-2px);
        }

        @media (max-width: 980px) {
          .ft-grid { grid-template-columns: 1.5fr 1fr 1fr 1fr; }
          .ft-grid > .ft-cta-col { display: none; }
        }
        @media (max-width: 760px) {
          .ft-grid { grid-template-columns: 1.2fr 1fr 1fr; gap: 28px; }
        }
        @media (max-width: 600px) {
          .ft-grid { grid-template-columns: 1fr 1fr; gap: 26px 18px; }
          .ft-grid > .ft-brand-col { grid-column: 1 / -1; }
          .ft-bottom { flex-direction: column; align-items: flex-start; gap: 14px; }
          .ft-right { width: 100%; justify-content: space-between; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ft-anim { opacity: 1; animation: none !important; }
        }
      `}</style>

      <footer className="ft" ref={ref}>
        <div className="ft-accent" />

        <div className="ft-wrap">
          <div className="ft-grid">

            {/* Brand */}
            <div className={`ft-brand-col ft-anim ${visible ? "go d1" : ""}`}>
              <div className="ft-logo" onClick={() => router.push("/")}>
                Auc<span>ville</span>
              </div>
              <p className="ft-tagline">
                Real-time bidding on thousands of items. Verified sellers, every purchase protected.
              </p>
              <span className="ft-live-badge"><span className="ft-live-dot" /> Live auctions, 24/7</span>
              <div className="ft-trust">
                <span><i /> Secure payments powered by Stripe</span>
                <span><i /> Shipping &amp; labels by FedEx</span>
              </div>
            </div>

            {/* Browse */}
            <div className={`ft-anim ${visible ? "go d2" : ""}`}>
              <div className="ft-col-title">Browse</div>
              <div className="ft-links">{renderLinks(BROWSE_ITEMS)}</div>
            </div>

            {/* Account */}
            <div className={`ft-anim ${visible ? "go d3" : ""}`}>
              <div className="ft-col-title">Account</div>
              <div className="ft-links">{renderLinks(ACCOUNT_ITEMS)}</div>
            </div>

            {/* Support */}
            <div className={`ft-anim ${visible ? "go d3" : ""}`}>
              <div className="ft-col-title">Support</div>
              <div className="ft-links">{renderLinks(SUPPORT_ITEMS)}</div>
            </div>

            {/* Help card */}
            <div className={`ft-cta-col ft-anim ${visible ? "go d4" : ""}`}>
              <div className="ft-col-title">Need help?</div>
              <div className="ft-cta">
                <div className="ft-cta-title">Questions about an order?</div>
                <div className="ft-cta-sub">
                  Our team can help with shipping, bidding, or account issues.
                </div>
                <button className="ft-cta-btn" onClick={() => router.push("/orders")}>
                  View my orders →
                </button>
              </div>
            </div>

          </div>

          <div className="ft-hr" />

          <div className={`ft-bottom ft-anim ${visible ? "go d4" : ""}`}>
            <div className="ft-copy">
              © {new Date().getFullYear()} <strong>Aucville</strong>. All rights reserved.
            </div>

            <div className="ft-legal">
              <button className="ft-legal-link" onClick={() => router.push("/policy")}>Privacy &amp; Policy</button>
              <button className="ft-legal-link" onClick={() => router.push("/contact")}>Contact</button>
            </div>

            <div className="ft-right">
              <div className="ft-socials">
                <button className="ft-social" aria-label="Twitter">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.259 5.63 5.905-5.63zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                  </svg>
                </button>
                <button className="ft-social" aria-label="Instagram">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="2" y="2" width="20" height="20" rx="5"/>
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
                  </svg>
                </button>
                <button className="ft-social" aria-label="LinkedIn">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7H10v-7a6 6 0 0 1 6-6zM2 9h4v12H2z"/>
                    <circle cx="4" cy="4" r="2"/>
                  </svg>
                </button>
              </div>

              <button className="ft-top" onClick={goTop}>
                Back to top
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M12 19V5M5 12l7-7 7 7" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
