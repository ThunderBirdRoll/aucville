"use client";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";

const PLACEHOLDERS = [
  "Search phones, laptops, cameras…",
  "Search clothes, shoes, watches…",
  "Search furniture, décor, appliances…",
  "Search plots, houses, apartments…",
];

// ── Banner gallery panels ──
const GALLERY = [
  { eyebrow: "Curated lots", label: "Timepieces", href: "/auction?search=watch", img: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1200&q=80" },
  { eyebrow: "Just listed", label: "Cameras", href: "/auction?search=camera", img: "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=1200&q=80" },
  { eyebrow: "Editors' picks", label: "Interiors", href: "/auction?search=furniture", img: "https://images.unsplash.com/photo-1567016432779-094069958ea5?auto=format&fit=crop&w=1200&q=80" },
];

export default function Hero() {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [displayPlaceholder, setDisplayPlaceholder] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(false);
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 });
  const heroRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 100);
    return () => clearTimeout(t);
  }, []);

  function handleSearch() {
    if (!query.trim()) { router.push("/auction"); return; }
    const params = new URLSearchParams();
    params.set("search", query.trim());
    router.push(`/auction?${params}`);
  }

  useEffect(() => {
    const target = PLACEHOLDERS[phraseIndex];
    let timeout;
    if (!isDeleting && displayPlaceholder.length < target.length) {
      timeout = setTimeout(() => setDisplayPlaceholder(target.slice(0, displayPlaceholder.length + 1)), 38);
    } else if (!isDeleting && displayPlaceholder.length === target.length) {
      timeout = setTimeout(() => setIsDeleting(true), 1800);
    } else if (isDeleting && displayPlaceholder.length > 0) {
      timeout = setTimeout(() => setDisplayPlaceholder(displayPlaceholder.slice(0, -1)), 18);
    } else {
      timeout = setTimeout(() => {
        setIsDeleting(false);
        setPhraseIndex((i) => (i + 1) % PLACEHOLDERS.length);
      }, 0);
    }
    return () => clearTimeout(timeout);
  }, [displayPlaceholder, isDeleting, phraseIndex]);

  useEffect(() => {
    function handleMouseMove(e) {
      const el = heroRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      setMouse({ x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) });
    }
    const el = heroRef.current;
    el?.addEventListener("mousemove", handleMouseMove);
    return () => el?.removeEventListener("mousemove", handleMouseMove);
  }, []);

  const gx = 50 + (mouse.x - 0.5) * 30;
  const gy = 50 + (mouse.y - 0.5) * 30;

  function searchTag(tag) {
    const params = new URLSearchParams();
    params.set("search", tag);
    setQuery(tag);
    router.push(`/auction?${params}`);
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;0,9..144,500;1,9..144,400&family=Inter:wght@400;500;600;700;800&display=swap');

        .hero {
          min-height: calc(100svh - 62px);
          display: flex;
          flex-direction: column;
          /* fade into the white section below — no sharp boundary line */
          background: linear-gradient(180deg, #f4faf6 0%, #f4faf6 calc(100% - 88px), #ffffff 100%);
          font-family: 'Inter', 'Helvetica Neue', sans-serif;
          overflow: hidden;
          position: relative;
        }

        .hero-glow {
          position: absolute; inset: 0; pointer-events: none; z-index: 0;
          background:
            radial-gradient(ellipse 55% 48% at 50% 12%, rgba(82,183,136,0.22) 0%, rgba(187,237,212,0.09) 46%, transparent 72%),
            linear-gradient(180deg, #ffffff 0%, rgba(255,255,255,0) 38%);
        }

        .hero-head {
          flex: 1;
          display: flex; flex-direction: column; justify-content: center;
          max-width: 880px; width: 100%; margin: 0 auto;
          padding: 18px 20px 22px;
          text-align: center;
          position: relative; z-index: 1;
        }

        .hero-kicker {
          font-size: clamp(13px, 1.5vw, 17px);
          font-weight: 700; letter-spacing: 0.2px;
          color: #0a1f14; margin: 0 0 8px;
        }
        .hero-kicker em { font-style: normal; color: #1a7a48; }

        h1.hero-h1 {
          font-family: 'Inter', 'Helvetica Neue', Arial, sans-serif;
          font-size: clamp(44px, 7vw, 78px);
          font-weight: 800;
          color: #0a1f14;
          line-height: 1.05;
          letter-spacing: -3px;
          margin: 0 0 8px;
        }
        h1.hero-h1 em {
          font-style: normal;
          font-weight: 800;
          color: #1a7a48;
        }
        /* hollow (outlined) heading — only where text-stroke is supported */
        @supports (-webkit-text-stroke: 1px #000) {
          h1.hero-h1 {
            color: transparent;
            -webkit-text-stroke: 2.5px #0a1f14;
            paint-order: stroke fill;
          }
          h1.hero-h1 em {
            color: transparent;
            -webkit-text-stroke: 2.5px #1a7a48;
          }
        }
        @media (max-width: 640px) {
          h1.hero-h1 { letter-spacing: -2px; }
          @supports (-webkit-text-stroke: 1px #000) {
            h1.hero-h1, h1.hero-h1 em { -webkit-text-stroke-width: 1.6px; }
          }
        }

        .subtext {
          font-size: clamp(13px, 1.5vw, 15px);
          color: #3d5246; max-width: 540px;
          line-height: 1.8; margin: 0 auto 12px;
          font-weight: 400; letter-spacing: 0.1px;
        }

        /* ════════ Pill CTAs ════════ */
        .hero-actions {
          display: flex; justify-content: center; align-items: center;
          gap: 10px; flex-wrap: wrap;
        }
        .hero-cta {
          display: inline-flex; align-items: center; gap: 10px;
          background: #0a1f14; color: #ffffff; border: none;
          border-radius: 999px; padding: 14px 26px;
          font-size: 13px; font-weight: 600; cursor: pointer;
          font-family: 'Inter', sans-serif;
          box-shadow: 0 10px 24px rgba(10,31,20,0.16);
          transition: background .2s ease, transform .2s ease, box-shadow .2s ease;
        }
        .hero-cta:hover {
          background: #1a7a48; transform: translateY(-2px);
          box-shadow: 0 14px 28px rgba(10,31,20,0.2);
        }
        .hero-cta:active { transform: none; }
        .hero-cta svg { transition: transform .2s ease; }
        .hero-cta:hover svg { transform: translateX(4px); }
        .hero-cta-ghost {
          display: inline-flex; align-items: center; gap: 8px;
          background: rgba(255,255,255,0.7);
          border: 1px solid rgba(26,122,72,0.25);
          color: #145c35; border-radius: 999px;
          padding: 13px 22px; font-size: 13px; font-weight: 600;
          cursor: pointer; font-family: 'Inter', sans-serif;
          transition: background .2s, border-color .2s, transform .2s;
        }
        .hero-cta-ghost:hover {
          background: #ffffff; border-color: #1a7a48; transform: translateY(-2px);
        }

        /* ════════ Search bar — small + fully rounded ════════ */
        .hero-search { max-width: 420px; margin: 30px auto 0; }
        .search-row {
          display: flex; gap: 6px; max-width: 360px;
          padding: 4px; margin: 0 auto;
          background: rgba(255,255,255,0.6);
          border: 1px solid rgba(10,31,20,0.1);
          border-radius: 999px;
          backdrop-filter: blur(12px) saturate(160%);
          -webkit-backdrop-filter: blur(12px) saturate(160%);
          box-shadow: 0 6px 18px rgba(10,31,20,0.06), inset 0 1px 0 rgba(255,255,255,0.6);
          transition: box-shadow .25s ease, border-color .25s ease;
        }
        .search-row:focus-within {
          border-color: rgba(26,122,72,0.35);
          box-shadow: 0 8px 22px rgba(10,31,20,0.09), 0 0 0 4px rgba(26,122,72,0.08);
        }
        .search-box {
          flex: 1; display: flex; align-items: center;
          border-radius: 999px; padding: 0 12px;
          gap: 8px; min-width: 0;
        }
        .search-input {
          flex: 1; border: none; outline: none;
          font-size: 13px; color: #0a1f14;
          background: transparent; padding: 9px 0;
          font-family: inherit; font-weight: 400; min-width: 0;
        }
        .search-input::placeholder { color: #8fada0; }
        .search-btn {
          background: #145c35; color: #fff;
          border: none; border-radius: 999px;
          padding: 0 18px; font-size: 12.5px;
          font-weight: 600; letter-spacing: 0.2px;
          cursor: pointer; font-family: 'Inter', sans-serif;
          transition: background .2s ease, transform .15s ease;
          white-space: nowrap; height: 36px; flex-shrink: 0;
        }
        .search-btn:hover  { background: #0f4527; }
        .search-btn:active { transform: none; }

        .trending {
          display: flex; gap: 7px; margin-top: 14px;
          flex-wrap: wrap; align-items: center; justify-content: center;
        }
        .trending-label { font-size: 11px; color: #8fada0; font-weight: 500; }
        .trend-tag {
          font-size: 11px; color: #3d5246;
          background: rgba(255,255,255,0.7);
          border: 1px solid #c8ddd5;
          border-radius: 20px; padding: 3px 10px;
          cursor: pointer; font-weight: 400;
          transition: background .14s, border-color .14s, color .14s;
        }
        .trend-tag:hover { background: #fff; border-color: #1a7a48; color: #0f4527; }

        /* ════════ full-width curved gallery strip ════════ */
        .hero-strip-wrap {
          position: relative; z-index: 1; flex-shrink: 0;
          margin-top: 10px;
          /* lift the strip a little off the section end */
          padding-bottom: clamp(14px, 2.5vh, 28px);
        }
        /* light-green arc overlapping the top edge of the images (reference look) */
        .hero-curve {
          position: absolute; top: 0; left: -2%; width: 104%; height: clamp(18px, 2.4vw, 36px);
          z-index: 5; pointer-events: none;
          border-radius: 0 0 50% 50% / 0 0 100% 100%;
          background: linear-gradient(180deg, #f4faf6 0%, #f4faf6 55%, rgba(244,250,246,0) 100%);
        }
        .hero-strip {
          display: flex; align-items: center; justify-content: center;
          gap: 0; width: 100%; max-width: none; margin: 0;
          padding: 0;
          height: clamp(170px, 26vh, 300px);
          perspective: 1400px;
          transform-style: preserve-3d;
        }
        .strip-panel {
          position: relative; flex: 1 1 0; min-width: 0; height: 100%;
          overflow: hidden; border-radius: 0;
          background: #dceae2; cursor: pointer;
          backface-visibility: hidden;
          box-shadow: 0 10px 30px rgba(10,31,20,0.13), 0 2px 8px rgba(10,31,20,0.07);
          transition: transform .6s cubic-bezier(.2,.8,.2,1), box-shadow .6s ease;
        }
        .strip-panel:nth-child(1) {
          z-index: 1;
        }
        .strip-panel:nth-child(2) {
          z-index: 3;
        }
        .strip-panel:nth-child(3) {
          z-index: 1;
        }
        .strip-panel:nth-child(1):hover {
          box-shadow: 0 14px 36px rgba(10,31,20,0.18);
          z-index: 4;
        }
        .strip-panel:nth-child(2):hover {
          box-shadow: 0 16px 40px rgba(10,31,20,0.2);
          z-index: 4;
        }
        .strip-panel:nth-child(3):hover {
          box-shadow: 0 14px 36px rgba(10,31,20,0.18);
          z-index: 4;
        }
        .strip-image {
          position: absolute; inset: 0;
          background-size: cover; background-position: center;
        }
        /* bottom fade — melts into the white section below (no border) */
        .strip-panel::after {
          content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 46%;
          background: linear-gradient(0deg, #ffffff 0%, rgba(255,255,255,0.92) 26%, rgba(255,255,255,0) 100%);
        }
        .strip-label {
          position: absolute; left: 16px; bottom: 12px; z-index: 2;
          color: #0a1f14; font-family: 'Inter', 'Helvetica Neue', sans-serif;
          font-weight: 700;
          font-size: clamp(13px, 1.5vw, 18px); letter-spacing: 0.2px;
        }
        .strip-label span {
          display: block; font-family: 'Inter', sans-serif;
          font-size: 9.5px; letter-spacing: 1.6px; text-transform: uppercase;
          color: rgba(10,31,20,0.55); margin-bottom: 3px; font-weight: 600;
        }
        .strip-panel:focus-visible { outline: 2px solid #1a7a48; outline-offset: 3px; }

        @media (max-width: 860px) {
          .hero-head { padding: 24px 18px 28px; }
          .hero-strip { height: clamp(130px, 20vh, 210px); gap: 0; padding: 0; }
          .strip-panel { border-radius: 0; }
          .strip-label { left: 10px; bottom: 10px; }
        }

        @media (max-width: 520px) {
          .hero-actions { flex-direction: column; }
          .hero-cta, .hero-cta-ghost { width: 100%; justify-content: center; }
          .strip-label { font-size: 12px; }
          .strip-label span { font-size: 8px; letter-spacing: 1px; }
          .search-row { max-width: 100%; border-radius: 999px; gap: 5px; }
          .search-btn { height: 36px; padding: 0 16px; }
        }

        @media (max-height: 760px) {
          .hero-head { padding-top: 14px; padding-bottom: 14px; }
          .subtext { margin-bottom: 14px; }
          .hero-search { margin-top: 20px; }
          .hero-strip-wrap { padding-bottom: 14px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .hero-cta, .hero-cta-ghost, .search-row { transition: none; }
          .strip-panel, .strip-image { transition: none; }
        }
      `}</style>

      <section className="hero" ref={heroRef}>
        <div
          className="hero-glow"
          style={{
            background: `radial-gradient(ellipse 55% 48% at ${gx}% ${gy}%, rgba(82,183,136,0.22) 0%, rgba(187,237,212,0.09) 46%, transparent 72%), linear-gradient(180deg, #ffffff 0%, rgba(255,255,255,0) 38%)`,
          }}
        />

        <div className="hero-head">
          <motion.div
            className="hero-kicker"
            initial={{ opacity: 0, y: 12 }}
            animate={visible ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.06 }}
          >
            Bid Smart. <em>Win Big.</em> Save More.
          </motion.div>
          <motion.h1
            className="hero-h1"
            initial={{ opacity: 0, y: 14 }}
            animate={visible ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.65, delay: 0.12 }}
          >
            The art of the <em>perfect find.</em>
          </motion.h1>

          <motion.p
            className="subtext"
            initial={{ opacity: 0, y: 14 }}
            animate={visible ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.55, delay: 0.22 }}
          >
            Bid in real time on verified listings — every purchase protected.
          </motion.p>

          <motion.div
            className="hero-actions"
            initial={{ opacity: 0, y: 14 }}
            animate={visible ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.55, delay: 0.3 }}
          >
            <button className="hero-cta" onClick={() => router.push("/auction")}>
              Explore the collection
              <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button className="hero-cta-ghost" onClick={() => router.push("/create-auction")}>
              Sell an item
              <svg width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M12 5v14M5 12h14" strokeLinecap="round" />
              </svg>
            </button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={visible ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.55, delay: 0.38 }}
          >
            <div className="hero-search">
              <div className="search-row">
                <div className="search-box">
                  <svg width="14" height="14" fill="none" stroke="#7aab92" strokeWidth="1.8" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
                    <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
                  </svg>
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                    placeholder={displayPlaceholder}
                    className="search-input"
                  />
                </div>
                <button className="search-btn" onClick={handleSearch}>Search</button>
              </div>

              <div className="trending">
                <span className="trending-label">Trending:</span>
                {["Watches", "Cameras", "Furniture"].map((tag) => (
                  <button className="trend-tag" key={tag} onClick={() => searchTag(tag)}>
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </div>

        <div className="hero-strip-wrap">
          <div className="hero-curve" aria-hidden="true" />
          <div className="hero-strip">
            {GALLERY.map((panel) => (
              <div
                className="strip-panel"
                key={panel.label}
                role="button"
                tabIndex={0}
                onClick={() => router.push(panel.href)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && router.push(panel.href)}
              >
                <div className="strip-image" role="img" aria-label={panel.label} style={{ backgroundImage: `url(${panel.img})` }} />
                <div className="strip-label">
                  <span>{panel.eyebrow}</span>
                  {panel.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
