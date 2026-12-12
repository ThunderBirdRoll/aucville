"use client";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";

const PLACEHOLDERS = [
  "Search phones, laptops, cameras…",
  "Search clothes, shoes, watches…",
  "Search furniture, décor, appliances…",
  "Search plots, houses, apartments…",
];

// ── Card stack data ──
const LOTS = [
  { lotNo: "0148", item: "Vintage Leica M6, Black Paint", bid: "$2,140", bidders: "14", closes: "06:12 am", stub: "4471-A", img: "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=500&q=70" },
  { lotNo: "0149", item: "Mid-Century Walnut Sideboard", bid: "$980", bidders: "9", closes: "11:47 pm", stub: "4471-B", img: "https://images.unsplash.com/photo-1567016432779-094069958ea5?auto=format&fit=crop&w=500&q=70" },
  { lotNo: "0150", item: "Rolex Datejust, Steel & Gold", bid: "$6,400", bidders: "27", closes: "02:35 pm", stub: "4471-C", img: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=500&q=70" },
  { lotNo: "0151", item: "1967 Gibson SG Standard", bid: "$3,250", bidders: "18", closes: "19:02 am", stub: "4471-D", img: "https://images.unsplash.com/photo-1525201548942-d8732f6617a0?auto=format&fit=crop&w=500&q=70" },
];

// fixed alternating tilt per stack position — hand-dealt look, not random-per-render
const TILTS = [-3.5, 4, -5.5, 3];

// ── Banner gallery panels ──
const GALLERY = [
  { eyebrow: "Curated lots", label: "Timepieces", href: "/auction?search=watch", img: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1200&q=80" },
  { eyebrow: "Just listed", label: "Cameras", href: "/auction?search=camera", img: "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=1200&q=80" },
  { eyebrow: "Editors' picks", label: "Interiors", href: "/auction?search=furniture", img: "https://images.unsplash.com/photo-1567016432779-094069958ea5?auto=format&fit=crop&w=1200&q=80" },
];

// ── Desktop: fanned ticket stack — click the FRONT card to send it to the back ──
function TicketStack({ lots }) {
  const [cards, setCards] = useState(lots);
  const wrapRef = useRef(null);
  const lastScrollY = useRef(0);
  const cooldown = useRef(false);

  // cycle the whole stack forward by one — used by scroll
  const advance = useCallback(() => {
    if (cooldown.current) return;
    cooldown.current = true;
    setCards((prev) => {
      const next = [...prev];
      next.unshift(next.pop());
      return next;
    });
    setTimeout(() => { cooldown.current = false; }, 850);
  }, []);

  // send the front card to the back of the stack — used by click/tap
  const sendToBack = useCallback((lotNo) => {
    setCards((prev) => {
      const idx = prev.findIndex((c) => c.lotNo === lotNo);
      if (idx === -1) return prev;
      const next = [...prev];
      const [picked] = next.splice(idx, 1);
      next.push(picked);
      return next;
    });
  }, []);

  // scroll-triggered advance — only while the stack is in/near viewport
  useEffect(() => {
    lastScrollY.current = window.scrollY;
    function handleScroll() {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const inView = rect.top < window.innerHeight && rect.bottom > 0;
      const currentY = window.scrollY;
      if (inView && Math.abs(currentY - lastScrollY.current) > 70) {
        advance();
        lastScrollY.current = currentY;
      }
    }
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [advance]);

  return (
    <div className="ticket-stack" ref={wrapRef} aria-label="Live auction lots">
      {cards.map((lot, index) => {
        const tilt = TILTS[index % TILTS.length];
        return (
          <motion.div
            key={lot.lotNo}
            className="ticket"
            role="button"
            tabIndex={index === 0 ? 0 : -1}
            onClick={() => index === 0 && sendToBack(lot.lotNo)}
            onKeyDown={(e) => index === 0 && (e.key === "Enter" || e.key === " ") && sendToBack(lot.lotNo)}
            initial={false}
            animate={{
              top: index * -14,
              x: index * (index % 2 === 0 ? 6 : -6),
              rotate: index === 0 ? 0 : tilt,
              scale: 1 - index * 0.055,
              opacity: index < 4 ? 1 - index * 0.16 : 0,
            }}
            whileHover={index === 0 ? { scale: 1.02, y: -4 } : {}}
            transition={{ duration: 0.85, ease: [0.45, 0, 0.15, 1] }}
            style={{ zIndex: cards.length - index, cursor: index === 0 ? "pointer" : "default" }}
          >
            <div className="ticket-discount">20% <span>off</span> buyer's premium</div>

            <div className="ticket-img" style={{ backgroundImage: `url(${lot.img})` }}>
              <span className="ticket-badge"><span className="live-dot" />Live</span>
            </div>

            <div className="ticket-mid">
              <div className="ticket-stats">
                <div>
                  <div className="ticket-stat-label">Current bid</div>
                  <div className="ticket-stat-val green">{lot.bid}</div>
                </div>
                <div>
                  <div className="ticket-stat-label">Bidders</div>
                  <div className="ticket-stat-val">{lot.bidders}</div>
                </div>
                <div>
                  <div className="ticket-stat-label">Closes</div>
                  <div className="ticket-stat-val">{lot.closes}</div>
                </div>
              </div>
            </div>
          </motion.div>
        );
      })}
      <div className="ticket-hint">Click the front card or scroll to browse lots</div>
    </div>
  );
}

// ── Mobile: horizontal marquee of compact live-lot chips — not a shrunk ticket ──
function MobileLotMarquee({ lots }) {
  const doubled = [...lots, ...lots];
  return (
    <div className="lot-marquee">
      <div className="lot-marquee-track">
        {doubled.map((lot, i) => (
          <div className="lot-chip" key={`${lot.lotNo}-${i}`}>
            <span className="lot-chip-dot" />
            <span className="lot-chip-name">{lot.item}</span>
            <span className="lot-chip-bid">{lot.bid}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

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
      setIsDeleting(false);
      setPhraseIndex((i) => (i + 1) % PLACEHOLDERS.length);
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

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;0,9..144,500;1,9..144,400&family=Inter:wght@400;500;600&display=swap');

        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50%       { opacity: 0.35; transform: scale(0.8); }
        }
        @keyframes shimmer {
          0%   { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        @keyframes marqueeScroll {
          from { transform: translateX(0); }
          to   { transform: translateX(-50%); }
        }

        .hero {
          background: #f4faf6;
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
          position: relative; z-index: 1;
          max-width: 880px; margin: 0 auto;
          padding: clamp(46px, 6vw, 82px) 20px clamp(56px, 6vw, 88px);
          text-align: center;
        }

        .hero-eyebrow {
          display: inline-flex; align-items: center; gap: 9px;
          padding: 7px 15px; border-radius: 999px;
          background: rgba(255,255,255,0.78);
          border: 1px solid rgba(26,122,72,0.2);
          color: #1a7a48; font-size: 10.5px; font-weight: 600;
          letter-spacing: 1.6px; text-transform: uppercase;
          box-shadow: 0 4px 16px rgba(10,31,20,0.04);
        }

        .lot-eyebrow {
          display: inline-flex; align-items: baseline; gap: 10px;
          margin-bottom: 22px;
        }
        .lot-eyebrow .lot-no {
          font-family: 'Fraunces', Georgia, serif;
          font-style: italic;
          font-size: 13px;
          color: #1a7a48;
        }
        .lot-eyebrow .lot-sep { width: 22px; height: 1px; background: #c8ddd5; }
        .lot-eyebrow .lot-text {
          font-size: 11px; color: #5c6b62; font-weight: 500;
          letter-spacing: 1.4px; text-transform: uppercase;
          display: inline-flex; align-items: center; gap: 6px;
        }
        .live-dot {
          width: 6px; height: 6px;
          background: #1a7a48; border-radius: 50%; flex-shrink: 0;
          animation: pulse 1.5s ease-in-out infinite;
        }

        h1.hero-h1 {
          font-family: 'Fraunces', Georgia, serif;
          font-size: clamp(38px, 6vw, 66px);
          font-weight: 400;
          color: #0a1f14;
          line-height: 1.08;
          letter-spacing: -1.2px;
          margin: 22px 0 16px;
        }
        h1.hero-h1 em {
          font-style: italic;
          font-weight: 400;
          color: #1a7a48;
        }

        .subtext {
          font-size: clamp(13px, 1.5vw, 15px);
          color: #3d5246; max-width: 540px;
          line-height: 1.8; margin: 0 auto 28px;
          font-weight: 400; letter-spacing: 0.1px;
        }

        /* ════════ Pill CTAs + curved image strip ════════ */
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
        .hero-search { max-width: 420px; margin: 30px auto 0; }
        .trending { justify-content: center; }

        .hero-strip-wrap { position: relative; z-index: 1; }
        .hero-curve {
          position: absolute; top: -1px; left: -2%; right: -2%;
          height: clamp(26px, 4vw, 52px);
          background: #f4faf6;
          border-radius: 0 0 50% 50% / 0 0 100% 100%;
          z-index: 2; pointer-events: none;
        }
        .hero-strip {
          display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;
          max-width: 1240px; margin: 0 auto;
          padding: 0 clamp(10px, 3vw, 28px);
          height: clamp(180px, 25vw, 310px);
        }
        .strip-panel {
          position: relative; overflow: hidden; border-radius: 4px;
          background: #dceae2; cursor: pointer;
        }
        .strip-image {
          position: absolute; inset: 0;
          background-size: cover; background-position: center;
          transition: transform .7s cubic-bezier(.2,.7,.2,1);
        }
        .strip-panel:hover .strip-image { transform: scale(1.06); }
        .strip-panel::after {
          content: ''; position: absolute; inset: 0;
          background: linear-gradient(180deg, rgba(10,31,20,0.02) 35%, rgba(10,31,20,0.55) 100%);
        }
        .strip-label {
          position: absolute; left: 16px; bottom: 14px; z-index: 1;
          color: #ffffff; font-family: 'Fraunces', Georgia, serif;
          font-size: clamp(13px, 1.5vw, 18px); letter-spacing: 0.2px;
        }
        .strip-label span {
          display: block; font-family: 'Inter', sans-serif;
          font-size: 9.5px; letter-spacing: 1.6px; text-transform: uppercase;
          color: rgba(255,255,255,0.8); margin-bottom: 3px; font-weight: 500;
        }

        .live-lots {
          max-width: 1240px; margin: 0 auto;
          padding: clamp(34px, 5vw, 62px) clamp(18px, 4vw, 36px) 20px;
        }
        .live-lots-title {
          font-family: 'Fraunces', Georgia, serif;
          font-size: clamp(22px, 2.5vw, 30px);
          color: #0a1f14; text-align: center; margin-bottom: 6px;
        }
        .live-lots-sub {
          text-align: center; font-size: 12px; color: #7d9487; margin-bottom: 26px;
        }

        /* ════════ Search bar — small + fully rounded, desktop & mobile ════════ */
        .search-row {
          display: flex; gap: 6px; max-width: 360px;
          padding: 4px;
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
        .search-btn:active { transform: scale(0.97); }

        .trending {
          display: flex; gap: 7px; margin-top: 14px;
          flex-wrap: wrap; align-items: center;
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

        /* ════════ Desktop ticket stack ════════ */
        .ticket-stack-outer {
          flex: 1 1 380px;
          max-width: 380px;
          display: flex;
          flex-direction: column;
          align-items: center;
          margin-top: 22px; /* clearance so the discount ribbon never gets clipped */
        }

        .ticket-stack {
          position: relative;
          width: 100%;
          max-width: 340px;
          height: 300px;
          user-select: none;
        }

        .ticket {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 300px;
          background: #ffffff;
          border: 1px solid rgba(10,31,20,0.12);
          border-radius: 18px;
          padding: 0 28px 24px;
          box-shadow: 0 20px 50px rgba(10,31,20,0.1), 0 4px 14px rgba(10,31,20,0.05);
          display: flex;
          flex-direction: column;
        }
        .ticket-img {
          margin: 0 -28px 16px;
          height: 130px;
          background-size: cover;
          background-position: center;
          position: relative;
          flex-shrink: 0;
          border-radius: 17px 17px 0 0;
          overflow: hidden;
        }
        .ticket-img::after {
          content: '';
          position: absolute; inset: 0;
          background: linear-gradient(180deg, rgba(10,31,20,0.05) 0%, rgba(10,31,20,0.35) 100%);
        }
        .ticket-img .ticket-badge { position: absolute; top: 14px; right: 14px; z-index: 1; background: rgba(255,255,255,0.92); }
        .ticket:focus-visible { outline: 2px solid #1a7a48; outline-offset: 4px; }
        .ticket-top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px; }
        .ticket-label { font-size: 10px; color: #8a968d; font-weight: 600; letter-spacing: 1.6px; text-transform: uppercase; margin-bottom: 4px; }
        .ticket-lotnum { font-family: 'Fraunces', Georgia, serif; font-size: 24px; color: #0a1f14; font-weight: 400; }
        .ticket-badge { display: inline-flex; align-items: center; gap: 5px; background: rgba(26,122,72,0.08); border: 1px solid rgba(26,122,72,0.22); border-radius: 20px; padding: 4px 10px; font-size: 10.5px; color: #1a7a48; font-weight: 600; }
        .ticket-mid { margin-top: 18px; }
        .ticket-item-label { font-size: 10px; color: #8a968d; font-weight: 600; letter-spacing: 1.2px; text-transform: uppercase; margin-bottom: 6px; }
        .ticket-item-name {
          font-family: 'Fraunces', Georgia, serif; font-size: 18px; color: #0a1f14; font-weight: 500;
          line-height: 1.3; margin-bottom: 12px;
          display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
        }
        .ticket-stats { display: flex; gap: 18px; }
        .ticket-stat-label { font-size: 9.5px; color: #8a968d; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 4px; }
        .ticket-stat-val { font-family: 'Fraunces', Georgia, serif; font-size: 17px; color: #0a1f14; font-weight: 500; }
        .ticket-stat-val.green { color: #1a7a48; }
        .ticket-bottom { margin-top: auto; padding-top: 20px; display: flex; justify-content: space-between; align-items: center; }
        .ticket-foot-label { font-size: 10px; color: #8a968d; font-weight: 500; }
        .ticket-stub-no { font-family: 'Fraunces', Georgia, serif; font-style: italic; font-size: 11.5px; color: #b5bcb6; }
        .ticket-discount {
          position: absolute; top: -10px; right: 20px;
          background: #0a1f14; color: #ffffff;
          font-family: 'Inter', sans-serif; font-size: 11.5px; font-weight: 600;
          padding: 6px 13px; border-radius: 10px;
          box-shadow: 0 8px 18px rgba(10,31,20,0.22);
          transform: rotate(3deg);
          white-space: nowrap;
          z-index: 5;
        }
        .ticket-discount span { color: #6fcf9d; }

        .ticket-hint {
          margin-top: 14px;
          font-size: 11px; color: #8fada0; font-weight: 400;
          text-align: center; letter-spacing: 0.2px;
        }

        /* ════════ Mobile marquee — distinct signature, not a shrunk ticket ════════ */
        .lot-marquee {
          width: 100vw;
          margin-left: calc(-50vw + 50%);
          overflow: hidden;
          -webkit-mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);
          mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);
        }
        .lot-marquee-track {
          display: flex;
          gap: 10px;
          width: max-content;
          animation: marqueeScroll 26s linear infinite;
          padding: 2px 0;
        }
        .lot-chip {
          display: flex; align-items: center; gap: 8px;
          background: #ffffff;
          border: 1px solid #e3ece7;
          border-radius: 30px;
          padding: 9px 16px 9px 12px;
          white-space: nowrap;
          box-shadow: 0 2px 8px rgba(10,31,20,0.04);
        }
        .lot-chip-dot { width: 6px; height: 6px; border-radius: 50%; background: #1a7a48; flex-shrink: 0; }
        .lot-chip-name { font-size: 12.5px; color: #1f2d24; font-weight: 500; }
        .lot-chip-bid { font-size: 12.5px; color: #1a7a48; font-weight: 600; }

        @media (max-width: 860px) {
          .hero-head { padding-bottom: 44px; }
          .hero-strip { height: clamp(150px, 28vw, 230px); }
          .strip-label { left: 10px; bottom: 10px; }
          .ticket-stack-outer { display: none; }
          .live-lots { padding-top: 26px; }
        }

        @media (max-width: 520px) {
          .hero-actions { flex-direction: column; }
          .hero-cta, .hero-cta-ghost { width: 100%; justify-content: center; }
          .strip-label { font-size: 12px; }
          .strip-label span { font-size: 8px; letter-spacing: 1px; }
          .search-row { max-width: 100%; border-radius: 999px; gap: 5px; }
          .search-btn { height: 36px; padding: 0 16px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .live-dot { animation: none; }
          .lot-marquee-track { animation: none; }
          .strip-image { transition: none; }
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
            className="hero-eyebrow"
            initial={{ opacity: 0, y: 10 }}
            animate={visible ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.5 }}
          >
            <span className="live-dot" />
            Live auctions · Verified sellers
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
            Rare watches, design and collectibles — bid in real time on
            verified listings. Every purchase protected, every seller vetted.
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
                  <button
                    className="trend-tag"
                    key={tag}
                    onClick={() => {
                      const params = new URLSearchParams();
                      params.set("search", tag);
                      setQuery(tag);
                      router.push(`/auction?${params}`);
                    }}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* mobile-only signature element, sits under the search/trending block */}
            <div className="lot-marquee-mobile-wrap" style={{ marginTop: 24 }}>
              <MobileOnly>
                <MobileLotMarquee lots={LOTS} />
              </MobileOnly>
            </div>
          </motion.div>
        </div>

        <div className="hero-strip-wrap">
          <div className="hero-curve" />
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

        <div className="live-lots">
          <h2 className="live-lots-title">Happening right now</h2>
          <p className="live-lots-sub">Click the front card or scroll to browse live lots</p>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <motion.div
              className="ticket-stack-outer"
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={visible ? { opacity: 1, y: 0, scale: 1 } : {}}
              transition={{ duration: 0.7, delay: 0.3, ease: [0.22, 0.68, 0, 1.05] }}
            >
              <TicketStack lots={LOTS} />
            </motion.div>
          </div>
        </div>
      </section>
    </>
  );
}

// renders children only below the desktop breakpoint — avoids SSR/CSS-only hacks for marquee duplication logic
function MobileOnly({ children }) {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 860);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  if (!isMobile) return null;
  return children;
}