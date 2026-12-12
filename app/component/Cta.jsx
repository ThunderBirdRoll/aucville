"use client";
import { useRef, useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Zap, ShieldCheck, Truck, ArrowRight } from "lucide-react";

const FEATURES = [
  { icon: Zap,         title: "Live in 3 minutes", sub: "No lengthy setup" },
  { icon: ShieldCheck, title: "Secure payments",  sub: "Every transaction covered" },
  { icon: Truck,       title: "Door-to-door shipping", sub: "Handled end to end" },
];

const TESTIMONIALS = [
  {
    quote: "Listed a watch on a Tuesday, had three solid bids by Thursday. Funds hit my account the day after it closed.",
    name: "M. Reyes",
    role: "Verified seller",
  },
  {
    quote: "Shipping label was generated automatically once payment cleared. I didn't have to think about logistics at all.",
    name: "J. Okafor",
    role: "Verified seller",
  },
  {
    quote: "Sold furniture I thought would sit for weeks. Got a fair price in four days, no back-and-forth haggling.",
    name: "S. Whitfield",
    role: "Verified seller",
  },
];

export default function CreateAuctionCTA() {
  const router = useRouter();
  const ref = useRef(null);
  const [vis, setVis] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) setVis(true); },
      { threshold: 0.08 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        *, *::before, *::after { box-sizing: border-box; }

        .cs {
          background: #f4faf6;
          font-family: 'Inter', 'Helvetica Neue', sans-serif;
          padding: clamp(64px, 8vw, 110px) clamp(20px, 5vw, 64px);
          position: relative; overflow: hidden;
        }
        .cs::before {
          content: ''; position: absolute; inset: 0; pointer-events: none;
          background: radial-gradient(ellipse 50% 60% at 85% 10%, rgba(82,183,136,0.12), transparent 65%);
        }

        .cs-inner {
          max-width: 1180px; margin: 0 auto;
          display: grid; grid-template-columns: 1fr 0.95fr;
          gap: clamp(40px, 6vw, 88px); align-items: center;
          position: relative; z-index: 1;
        }

        /* ── left ── */
        .cs-tag {
          display: inline-flex; align-items: center; gap: 7px;
          font-size: 10.5px; font-weight: 700; letter-spacing: 1.6px;
          text-transform: uppercase; color: #1a7a48;
          background: rgba(82,183,136,0.1);
          border: 1px solid rgba(26,122,72,0.2);
          border-radius: 999px; padding: 7px 14px;
          margin-bottom: 22px;
        }
        .cs-h2 {
          font-size: clamp(36px, 4.6vw, 60px);
          font-weight: 800; color: #0a1f14;
          line-height: 1.06; letter-spacing: -2.2px;
          margin-bottom: 16px;
        }
        .cs-h2 mark {
          background: none; color: #1a7a48; position: relative; display: inline-block;
        }
        .cs-h2 mark::after {
          content: ''; position: absolute; bottom: 0; left: 0;
          height: 3px; width: 0; border-radius: 2px;
          background: #52B788; transition: width .9s cubic-bezier(.22,.68,0,1.1) .35s;
        }
        .cs-inner.v .cs-h2 mark::after { width: 100%; }
        .cs-lead {
          font-size: 14px; color: #3d5246; line-height: 1.75;
          max-width: 440px; margin-bottom: 30px;
        }

        .cs-features { display: grid; gap: 12px; margin-bottom: 32px; }
        .cs-feature {
          display: flex; align-items: center; gap: 14px;
          background: #ffffff;
          border: 1px solid rgba(10,31,20,0.08);
          border-radius: 14px; padding: 14px 18px;
          box-shadow: 0 6px 18px rgba(10,31,20,0.04);
          transition: transform .2s, border-color .2s, box-shadow .2s;
        }
        .cs-feature:hover {
          transform: translateY(-2px);
          border-color: rgba(26,122,72,0.3);
          box-shadow: 0 12px 26px rgba(10,31,20,0.08);
        }
        .cs-feature-icon {
          width: 38px; height: 38px; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          border-radius: 11px;
          background: rgba(82,183,136,0.12); color: #1a7a48;
        }
        .cs-feature-title { font-size: 13.5px; font-weight: 700; color: #0a1f14; }
        .cs-feature-sub { font-size: 11.5px; color: #7d9487; margin-top: 2px; }
        .cs-feature svg { margin-left: auto; color: #b5d4c3; flex-shrink: 0; }

        .cs-btns { display: flex; gap: 10px; flex-wrap: wrap; }
        .cs-btn-p, .cs-btn-s {
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          padding: 13px 24px; border-radius: 999px;
          font-size: 13px; font-weight: 700; font-family: inherit;
          cursor: pointer; transition: background .2s, color .2s, border-color .2s, transform .2s;
        }
        .cs-btn-p {
          background: #0a1f14; color: #ffffff; border: 1px solid #0a1f14;
          box-shadow: 0 10px 22px rgba(10,31,20,0.16);
        }
        .cs-btn-p:hover { background: #1a7a48; border-color: #1a7a48; transform: translateY(-2px); }
        .cs-btn-s {
          background: rgba(255,255,255,0.7); color: #145c35;
          border: 1px solid rgba(26,122,72,0.25);
        }
        .cs-btn-s:hover { background: #ffffff; border-color: #1a7a48; transform: translateY(-2px); }

        /* ── right: testimonials ── */
        .cs-right-head {
          display: flex; align-items: center; gap: 8px;
          font-size: 10.5px; font-weight: 700; letter-spacing: 1.5px;
          text-transform: uppercase; color: #7d9487;
          margin-bottom: 18px;
        }
        .cs-right-head span { width: 22px; height: 1px; background: #52B788; }
        .cs-quotes { display: grid; gap: 14px; }
        .cs-quote {
          background: #ffffff;
          border: 1px solid rgba(10,31,20,0.08);
          border-radius: 16px; padding: 20px 22px;
          box-shadow: 0 12px 30px rgba(10,31,20,0.06);
          transition: transform .3s, box-shadow .3s;
        }
        .cs-quote:hover { transform: translateY(-3px); box-shadow: 0 18px 38px rgba(10,31,20,0.1); }
        .cs-quote-mark {
          font-family: Georgia, serif; font-size: 30px; line-height: 0.8;
          color: #52B788; margin-bottom: 8px;
        }
        .cs-quote-text {
          font-size: 13px; color: #1f2d24; line-height: 1.65;
          margin-bottom: 16px;
        }
        .cs-quote-foot { display: flex; align-items: center; gap: 10px; }
        .cs-quote-avatar {
          width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          background: #1a7a48; color: #ffffff;
          font-size: 11px; font-weight: 700;
        }
        .cs-quote-name { font-size: 12px; font-weight: 700; color: #0a1f14; }
        .cs-quote-role { font-size: 10.5px; color: #1a7a48; margin-top: 1px; }

        @media (max-width: 820px) {
          .cs-inner { grid-template-columns: 1fr; gap: 48px; }
        }
        @media (max-width: 480px) {
          .cs-h2 { letter-spacing: -1.4px; }
          .cs-feature { padding: 12px 14px; }
          .cs-btn-p, .cs-btn-s { width: 100%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .cs-feature, .cs-quote, .cs-btn-p, .cs-btn-s, .cs-h2 mark::after { transition: none; }
        }
      `}</style>

      <section className={`cs ${vis ? "v" : ""}`} ref={ref}>
        <div className="cs-inner">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={vis ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, ease: [0.22, 0.68, 0, 1.05] }}
          >
            <span className="cs-tag">For sellers</span>
            <h2 className="cs-h2">List today.<br />Get <mark>real bids.</mark></h2>
            <p className="cs-lead">
              Turn what you already own into a competitive auction. Simple setup,
              verified buyers, and secure payouts — handled for you.
            </p>

            <div className="cs-features">
              {FEATURES.map(({ icon: Icon, title, sub }) => (
                <div className="cs-feature" key={title}>
                  <div className="cs-feature-icon"><Icon size={18} strokeWidth={2} /></div>
                  <div>
                    <div className="cs-feature-title">{title}</div>
                    <div className="cs-feature-sub">{sub}</div>
                  </div>
                  <ArrowRight size={15} />
                </div>
              ))}
            </div>

            <div className="cs-btns">
              <button className="cs-btn-p" onClick={() => router.push("/create-auction")}>
                Start an auction <ArrowRight size={15} />
              </button>
              <button className="cs-btn-s" onClick={() => router.push("/auction")}>
                View live auctions
              </button>
            </div>
          </motion.div>

          <div>
            <div className="cs-right-head"><span /> Trusted by sellers</div>
            <div className="cs-quotes">
              {TESTIMONIALS.map((t) => (
                <div className="cs-quote" key={t.name}>
                  <div className="cs-quote-mark">“</div>
                  <p className="cs-quote-text">{t.quote}</p>
                  <div className="cs-quote-foot">
                    <div className="cs-quote-avatar">{t.name.charAt(0)}</div>
                    <div>
                      <div className="cs-quote-name">{t.name}</div>
                      <div className="cs-quote-role">{t.role}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
