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
          background: #eef8f2;
          color: #143d2b;
          font-family: 'Inter', 'Helvetica Neue', sans-serif;
          position: relative;
          overflow: hidden;
        }
        .ft::before {
          content: '';
          position: absolute; inset: 0;
          background:
            radial-gradient(ellipse 60% 80% at 100% 0%, rgba(82,183,136,0.16), transparent 60%),
            radial-gradient(ellipse 40% 50% at 0% 100%, rgba(26,122,72,0.06), transparent 60%);
          pointer-events: none;
        }

        .ft-accent {
          height: 3px; width: 100%;
          background: linear-gradient(90deg, #1a7a48 0%, #52B788 50%, #1a7a48 100%);
        }

        .ft-wrap {
          max-width: 1180px; margin: 0 auto;
          padding: 40px clamp(18px, 5vw, 48px) 22px;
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
          grid-template-columns: 1.6fr 1fr 1fr 1fr;
          gap: clamp(20px, 3vw, 40px);
          padding-bottom: 28px;
          align-items: start;
        }

        /* ── brand ── */
        .ft-logo {
          display: inline-flex; align-items: center; gap: 10px;
          cursor: pointer; margin-bottom: 12px;
        }
        .ft-logo-mark {
          width: 44px; height: 44px; border-radius: 12px;
          overflow: hidden; flex-shrink: 0;
        }
        .ft-logo-mark img, .ft-logo-mark svg { width: 44px; height: 44px; display: block; object-fit: contain; }
        .ft-logo-wordmark {
          font-size: 26px; font-weight: 800; letter-spacing: -0.9px;
          color: #143d2b; line-height: 1;
        }
        .ft-logo-wordmark span { color: #1a7a48; }
        .ft-tagline {
          font-size: 13px; color: #4f6a5d;
          line-height: 1.7; max-width: 300px; margin: 0;
        }

        /* ── nav columns ── */
        .ft-col-title {
          font-size: 11px; font-weight: 700; color: #1a7a48;
          text-transform: uppercase; letter-spacing: 1.4px;
          margin-bottom: 14px;
        }
        .ft-links { display: flex; flex-direction: column; gap: 10px; }
        .ft-link {
          font-size: 13px; font-weight: 400;
          color: #4f6a5d;
          cursor: pointer; transition: color .15s, transform .15s;
          background: none; border: none; padding: 0;
          font-family: inherit; text-align: left;
          width: fit-content;
        }
        .ft-link:hover { color: #143d2b; transform: translateX(3px); }
        .ft-link span { border-bottom: 1px solid transparent; padding-bottom: 1px; }
        .ft-link:hover span { border-bottom-color: rgba(26,122,72,0.35); }

        .ft-hr {
          height: 1px; margin-bottom: 16px;
          background: rgba(20,61,43,0.12);
        }

        .ft-bottom {
          display: flex; align-items: center;
          justify-content: space-between;
          gap: 16px; flex-wrap: wrap;
        }
        .ft-copy { font-size: 12px; color: #5f766c; }
        .ft-copy strong { color: #143d2b; font-weight: 600; }


        .ft-right { display: flex; align-items: center; gap: 14px; }
        .ft-socials { display: flex; gap: 8px; align-items: center; }
        .ft-social {
          width: 32px; height: 32px;
          display: flex; align-items: center; justify-content: center;
          background: #ffffff;
          border: 1px solid rgba(20,61,43,0.14);
          border-radius: 50%;
          color: #4f6a5d; cursor: pointer;
          transition: color .15s, border-color .15s, background .15s, transform .15s;
        }
        .ft-social:hover {
          color: #ffffff; background: #1a7a48;
          border-color: #1a7a48; transform: translateY(-2px);
        }
        .ft-top {
          display: inline-flex; align-items: center; gap: 7px;
          background: #ffffff;
          border: 1px solid rgba(20,61,43,0.16);
          border-radius: 999px; padding: 7px 14px;
          color: #2f5a45; font-family: inherit;
          font-size: 11.5px; font-weight: 600; cursor: pointer;
          transition: color .15s, border-color .15s, background .15s, transform .15s;
        }
        .ft-top:hover {
          color: #ffffff; border-color: #1a7a48;
          background: #1a7a48; transform: translateY(-2px);
        }

        @media (max-width: 860px) {
          .ft-grid { grid-template-columns: 1.2fr 1fr 1fr; gap: 24px; }
          .ft-grid > .ft-support-col { grid-column: 1 / -1; }
          .ft-grid > .ft-support-col .ft-links { flex-direction: row; flex-wrap: wrap; gap: 8px 18px; }
        }
        @media (max-width: 600px) {
          .ft-grid { grid-template-columns: 1fr 1fr; gap: 22px 18px; }
          .ft-grid > .ft-brand-col { grid-column: 1 / -1; }
          .ft-grid > .ft-support-col { grid-column: auto; }
          .ft-grid > .ft-support-col .ft-links { flex-direction: column; gap: 10px; }
          .ft-bottom { flex-direction: column; align-items: flex-start; gap: 12px; }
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
                <div className="ft-logo-mark">
                  <img src="/logo.png" alt="Aucville logo" width="44" height="44" />
                </div>
                <span className="ft-logo-wordmark">Auc<span>ville</span></span>
              </div>
              <p className="ft-tagline">
                Real-time auctions with verified sellers and secure checkout.
              </p>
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
            <div className={`ft-support-col ft-anim ${visible ? "go d4" : ""}`}>
              <div className="ft-col-title">Support</div>
              <div className="ft-links">{renderLinks(SUPPORT_ITEMS)}</div>
            </div>

          </div>

          <div className="ft-hr" />

          <div className={`ft-bottom ft-anim ${visible ? "go d4" : ""}`}>
            <div className="ft-copy">
              © {new Date().getFullYear()} <strong>Aucville</strong>. All rights reserved.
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
