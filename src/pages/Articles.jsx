import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

/* ─── Sub-components from Theme ──────────────────────────────── */
function AnimatedOrbs() {
  return (
    <div style={{ position:"fixed",inset:0,pointerEvents:"none",overflow:"hidden",zIndex:0 }} aria-hidden="true">
      {[
        { w:600,h:600,bg:"rgba(56,189,248,0.06)",t:"-150px",l:"-100px",delay:"0s" },
        { w:400,h:400,bg:"rgba(14,165,233,0.05)",t:"40%",r:"-80px",delay:"-7s" },
        { w:300,h:300,bg:"rgba(2,132,199,0.04)",b:"5%",l:"30%",delay:"-13s" },
        { w:250,h:250,bg:"rgba(56,189,248,0.04)",t:"60%",r:"20%",delay:"-4s" },
      ].map((o,i) => (
        <div key={i} style={{
          position:"absolute", borderRadius:"50%",
          width:o.w, height:o.h,
          background:`radial-gradient(circle,${o.bg},transparent 70%)`,
          top:o.t, left:o.l, right:o.r, bottom:o.b,
          filter:"blur(60px)",
          animation:`scOrbFloat 18s ease-in-out ${o.delay} infinite`,
        }} />
      ))}
    </div>
  );
}

function PulseDot({ color="#38bdf8", size=10 }) {
  return (
    <span style={{ position:"relative", display:"inline-flex", alignItems:"center", justifyContent:"center", width:size, height:size }}>
      <span style={{
        position:"absolute", inset:0, borderRadius:"50%",
        background:color, opacity:0.35,
        animation:"scPulseRing 2s ease-in-out infinite",
      }} />
      <span style={{ width:size*0.6, height:size*0.6, borderRadius:"50%", background:color, position:"relative", zIndex:1 }} />
    </span>
  );
}

/* ═══════════════════════════════════════════════════════════════ */
export default function Articles() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [news, setNews] = useState([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsError, setNewsError] = useState("");
  const [newsIndex, setNewsIndex] = useState(0);

  useEffect(() => {
    async function loadArticles() {
      setLoading(true);
      const { data, error } = await supabase
        .from("articles").select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false });
      if (error) { setErrorMsg("Failed to load articles."); }
      else setArticles(data || []);
      setLoading(false);
    }
    loadArticles();
  }, []);

  useEffect(() => {
    async function loadNews() {
      setNewsLoading(true);
      try {
        const res = await fetch("https://bwqcirozsatylbahkswq.supabase.co/functions/v1/get-health-news");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed");
        setNews(data.news || []);
      } catch (err) {
        setNewsError("Failed to load health news.");
      } finally {
        setNewsLoading(false);
      }
    }
    loadNews();
  }, []);

  // Auto-advance news carousel
  useEffect(() => {
    if (news.length < 2) return;
    const t = setInterval(() => setNewsIndex(i => (i + 1) % news.length), 5000);
    return () => clearInterval(t);
  }, [news]);

  const categories = useMemo(() => ["All", ...new Set(articles.map(a => a.category))], [articles]);

  const filteredArticles = useMemo(() => articles.filter(a => {
    const matchCat = selectedCategory === "All" || a.category === selectedCategory;
    const q = search.toLowerCase();
    const matchSearch = a.title.toLowerCase().includes(q) ||
      (a.summary || "").toLowerCase().includes(q) ||
      (a.author_name || "").toLowerCase().includes(q);
    return matchCat && matchSearch;
  }), [articles, selectedCategory, search]);

  const featuredArticle = filteredArticles[0];
  const restArticles = filteredArticles.slice(1);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');

        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
        :root{
          /* Ultra-Light, Airy Soft Cloud Blue Scale */
          --b50:#f8fafc;
          --b100:#f0f9ff;
          --b200:#e0f2fe;
          --b300:#bae6fd;
          --b400:#7dd3fc;
          --b500:#38bdf8;
          --b600:#0ea5e9;
          --b700:#0284c7;
          --b800:#0369a1;
          --b900:#0c4a6e;
          --b950:#082f49;
          
          --sans:'DM Sans',sans-serif;
          --serif:'Fraunces',serif;
          
          --ease:cubic-bezier(.16,1,.3,1);
        }

        @keyframes scOrbFloat{
          0%,100%{transform:translate(0,0) scale(1);}
          33%{transform:translate(30px,-40px) scale(1.06);}
          66%{transform:translate(-20px,25px) scale(.95);}
        }
        @keyframes scPulseRing{
          0%,100%{transform:scale(1);opacity:.3;}
          50%{transform:scale(2.2);opacity:0;}
        }
        @keyframes scSpin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
        @keyframes scShimmer{0%{background-position:200% 0;}100%{background-position:-200% 0;}}
        @keyframes artUp{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:translateY(0);}}

        .art-root {
          font-family: var(--sans);
          min-height: calc(100vh - 72px);
          background: #ffffff;
          padding-bottom: 4rem;
        }

        /* ── HERO BAND ── */
        .art-hero {
          overflow: hidden;
          background: var(--b200);
          position: relative;
          padding: 52px 24px 64px;
          margin-bottom: 1.75rem;
        }

        .art-hero-shimmer {
          position: absolute; inset: 0; pointer-events: none;
          background: linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.8) 50%, transparent 60%);
          background-size: 200% 100%;
          animation: scShimmer 4s linear infinite;
        }

        .art-hero-topbar {
          position: absolute; top: 0; left: 0; right: 0;
          height: 3px; 
          background: linear-gradient(90deg, var(--b300), var(--b500), var(--b300));
        }

        .art-hero-inner {
          max-width: 1300px;
          margin: 0 auto;
          position: relative;
          z-index: 1;
        }

        .art-eyebrow {
          display: inline-flex; align-items: center; gap: 8px;
          margin-bottom: 1rem;
          background: var(--b300); border: 1px solid var(--b400);
          color: var(--b900); font-size: .72rem; font-weight: 700;
          letter-spacing: .14em; text-transform: uppercase;
          padding: .4rem 1rem; border-radius: 100px;
        }

        .art-hero-title {
          font-family: var(--serif);
          font-size: clamp(36px, 5vw, 56px);
          font-weight: 400;
          color: var(--b950);
          letter-spacing: -0.02em;
          line-height: 1.05;
          margin: 0 0 12px;
        }

        .art-hero-title em { font-style: italic; color: var(--b700); }

        .art-hero-sub {
          font-size: .95rem;
          color: var(--b800);
          max-width: 480px;
          line-height: 1.65;
          margin: 0 0 28px;
        }

        /* Search bar */
        .art-search-wrap {
          position: relative;
          max-width: 520px;
        }

        .art-search-icon {
          position: absolute;
          left: 16px; top: 50%;
          transform: translateY(-50%);
          color: #9ca3af;
          pointer-events: none;
        }

        .art-search {
          width: 100%;
          background: #fff;
          border: 1.5px solid var(--b200);
          border-radius: 14px;
          padding: 13px 16px 13px 46px;
          font-size: .9rem;
          font-family: var(--sans);
          color: var(--b800);
          outline: none;
          box-sizing: border-box;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .art-search::placeholder { color: #9ca3af; }

        .art-search:focus {
          border-color: var(--b400);
          box-shadow: 0 0 0 3px rgba(56,189,248,.15);
        }

        /* ── MAIN CONTENT ── */
        .art-body {
          max-width: 1400px;
          margin: 0 auto;
          padding: 20px 24px 80px;
          position: relative;
          z-index: 1;
        }

        /* Disclaimer */
        .art-disclaimer {
          display: flex;
          align-items: center;
          gap: 10px;
          background: var(--b50);
          border: 1px solid var(--b200);
          border-radius: 12px;
          padding: 12px 16px;
          font-size: 13px;
          color: var(--b800);
          margin-bottom: 28px;
          animation: artUp 0.4s ease both;
        }

        /* Error */
        .art-error {
          display: flex; align-items: center; gap: 10px;
          background: #fff1f2; border: 1px solid #fda4af;
          border-radius: 12px; padding: 12px 16px;
          font-size: 13.5px; color: #9f1239;
          margin-bottom: 20px;
        }

        /* Category pills (Matches sc-chip) */
        .art-cats {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          margin-bottom: 32px;
          animation: artUp 0.4s ease 0.05s both;
        }

        .art-cat-btn {
          padding: .38rem .9rem; border-radius: 100px;
          border: 1px solid var(--b200);
          background: var(--b50); font-size: .8rem; font-weight: 500;
          color: var(--b800); cursor: pointer;
          transition: all .18s var(--ease);
          font-family: var(--sans);
        }

        .art-cat-btn:hover { border-color: var(--b300); background: var(--b100); transform: translateY(-1px); }

        .art-cat-btn.active {
          background: var(--b500); color: #fff; border-color: var(--b500);
          box-shadow: 0 4px 12px -4px rgba(56,189,248,.4);
        }
        .art-cat-btn.active:hover { background: var(--b600); }

        /* ── SECTION LABEL ── */
        .art-section-label {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 20px;
        }

        .art-section-title {
          font-family: var(--serif);
          font-size: 24px; font-weight: 400;
          color: var(--b900); margin: 0;
          letter-spacing: -0.01em;
          white-space: nowrap;
        }

        .art-section-title em { font-style: italic; color: var(--b700); }

        .art-section-line {
          flex: 1; height: 1px; background: var(--b100);
        }

        .art-section-count {
          font-size: 12px; font-weight: 600;
          color: #9ca3af;
          background: var(--b50);
          border: 1px solid var(--b200);
          padding: 3px 12px; border-radius: 100px;
          white-space: nowrap;
        }

        /* ── FEATURED ARTICLE ── */
        .art-featured {
          background: #fff; border-radius: 22px;
          border: 1px solid var(--b200);
          box-shadow: 0 8px 40px -12px rgba(14,165,233,.06);
          overflow: hidden;
          margin-bottom: 36px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          min-height: 300px;
          cursor: pointer;
          text-decoration: none;
          transition: transform 0.22s ease, box-shadow 0.22s ease;
          animation: artUp 0.5s ease 0.08s both;
        }

        @media (max-width: 680px) {
          .art-featured { grid-template-columns: 1fr; }
        }

        .art-featured:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 40px -10px rgba(14,165,233,.12);
        }

        .art-featured-img {
          width: 100%; height: 100%;
          object-fit: cover;
          min-height: 240px;
        }

        .art-featured-img-placeholder {
          background: linear-gradient(135deg, var(--b100), var(--b200));
          display: flex; align-items: center; justify-content: center;
          min-height: 240px;
        }

        .art-featured-body {
          padding: 32px 30px;
          display: flex; flex-direction: column; justify-content: center;
          position: relative;
        }

        .art-featured-body::before {
          content: '';
          position: absolute;
          top: 0; left: 0;
          width: 3px; height: 100%;
          background: linear-gradient(180deg, var(--b300), var(--b500));
        }

        .art-cat-tag {
          display: inline-flex; align-items: center; gap: 5px;
          background: var(--b50); border: 1px solid var(--b300);
          color: var(--b800);
          font-size: 11px; font-weight: 700;
          letter-spacing: 0.08em; text-transform: uppercase;
          padding: 4px 10px; border-radius: 100px;
          margin-bottom: 14px;
          align-self: flex-start;
        }

        .art-featured-title {
          font-family: var(--serif);
          font-size: clamp(20px, 2.5vw, 28px);
          font-weight: 400;
          color: var(--b950);
          line-height: 1.25;
          margin: 0 0 10px;
          letter-spacing: -0.01em;
        }

        .art-featured-summary {
          font-size: 14px; color: #4a6080;
          line-height: 1.65; margin: 0 0 20px;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .art-featured-meta {
          display: flex; align-items: center; gap: 10px;
          font-size: 12.5px; color: #9ca3af;
          flex-wrap: wrap;
        }

        .art-read-btn {
          display: inline-flex; align-items: center; gap: .6rem;
          background: var(--b500); color: #fff; text-decoration: none;
          border-radius: 14px; padding: .7rem 1.4rem;
          font-size: .85rem; font-weight: 700;
          font-family: var(--sans);
          margin-top: 16px; align-self: flex-start;
          transition: all 0.2s;
          box-shadow: 0 6px 20px -4px rgba(56,189,248,.4);
        }

        .art-read-btn:hover { background: var(--b600); transform: translateY(-2px); box-shadow: 0 10px 28px -4px rgba(14,165,233,.5); }

        /* ── ARTICLE GRID ── */
        .art-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 18px;
          margin-bottom: 56px;
        }

        .art-card {
          background: #fff;
          border-radius: 18px;
          border: 1px solid var(--b200);
          overflow: hidden;
          text-decoration: none;
          display: flex; flex-direction: column;
          transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
          animation: artUp 0.4s ease both;
        }

        .art-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 32px -8px rgba(14,165,233,.12);
          border-color: var(--b300);
        }

        .art-card-img {
          width: 100%; height: 180px;
          object-fit: cover;
        }

        .art-card-img-placeholder {
          height: 180px;
          background: linear-gradient(135deg, var(--b50), var(--b100));
          display: flex; align-items: center; justify-content: center;
        }

        .art-card-body { padding: 18px 20px 20px; display: flex; flex-direction: column; flex: 1; }

        .art-card-cat {
          font-size: 10.5px; font-weight: 700;
          letter-spacing: 0.1em; text-transform: uppercase;
          color: var(--b600); margin-bottom: 8px;
        }

        .art-card-title {
          font-family: var(--serif);
          font-size: 18px; font-weight: 400;
          color: var(--b950); line-height: 1.3;
          margin: 0 0 8px;
          letter-spacing: -0.01em;
        }

        .art-card-summary {
          font-size: 13px; color: #6b7280;
          line-height: 1.6; margin: 0;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          flex: 1;
        }

        .art-card-footer {
          margin-top: 14px;
          display: flex; align-items: center; justify-content: space-between;
          border-top: 1px solid var(--b100);
          padding-top: 12px;
        }

        .art-card-author {
          font-size: 12px; color: #9ca3af; font-weight: 500;
        }

        .art-card-link {
          font-size: 12.5px; font-weight: 600;
          color: var(--b600); display: flex; align-items: center; gap: 4px;
          transition: gap 0.15s;
        }

        .art-card:hover .art-card-link { gap: 7px; }

        /* Empty */
        .art-empty {
          display: flex; flex-direction: column;
          align-items: center; gap: 10px;
          padding: 48px 24px; text-align: center;
          background: #fff; border: 1.5px dashed var(--b300);
          border-radius: 18px; color: #9ca3af;
          margin-bottom: 40px;
        }

        .art-empty-title {
          font-family: var(--serif);
          font-size: 20px; color: var(--b900); margin: 4px 0 0;
        }

        /* ── NEWS CAROUSEL ── */
        .art-news-section { margin-top: 8px; }

        .art-news-featured {
          border-radius: 22px;
          overflow: hidden;
          border: 1px solid var(--b200);
          background: #fff;
          box-shadow: 0 8px 40px -12px rgba(14,165,233,.06);
          margin-bottom: 28px;
          position: relative;
          min-height: 260px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          cursor: pointer;
          animation: artUp 0.4s ease both;
        }

        @media (max-width: 640px) {
          .art-news-featured { grid-template-columns: 1fr; }
        }

        .art-news-img {
          width: 100%; height: 100%;
          object-fit: cover; min-height: 220px;
        }

        .art-news-img-placeholder {
          background: linear-gradient(135deg, var(--b50), var(--b100));
          display: flex; align-items: center; justify-content: center;
          min-height: 220px;
        }

        .art-news-body {
          padding: 28px 26px;
          display: flex; flex-direction: column; justify-content: center;
          position: relative;
        }

        .art-news-body::before {
          content: '';
          position: absolute;
          top: 0; left: 0;
          width: 3px; height: 100%;
          background: linear-gradient(180deg, var(--b300), var(--b500));
        }

        .art-news-source {
          display: inline-flex; align-items: center; gap: 5px;
          background: var(--b100); border: 1px solid var(--b300);
          color: var(--b700);
          font-size: 11px; font-weight: 700; letter-spacing: 0.08em;
          text-transform: uppercase; padding: 4px 10px; border-radius: 100px;
          margin-bottom: 12px; align-self: flex-start;
        }

        .art-news-title {
          font-family: var(--serif);
          font-size: clamp(18px, 2.2vw, 24px);
          font-weight: 400; color: var(--b950);
          line-height: 1.3; margin: 0 0 10px;
          letter-spacing: -0.01em;
        }

        .art-news-desc {
          font-size: 13.5px; color: #6b7280;
          line-height: 1.6; margin: 0 0 18px;
          display: -webkit-box;
          -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
        }

        .art-news-read-btn {
          display: inline-flex; align-items: center; gap: .5rem;
          background: #fff;
          color: var(--b600); border: 1.5px solid var(--b200); border-radius: 14px;
          padding: .6rem 1.2rem; font-size: .85rem; font-weight: 600; font-family: var(--sans);
          align-self: flex-start;
          transition: all 0.2s; text-decoration: none;
        }

        .art-news-read-btn:hover { background: var(--b50); border-color: var(--b300); }

        /* Carousel dots */
        .art-carousel-nav {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-bottom: 24px;
        }

        .art-carousel-dot {
          width: 8px; height: 8px; border-radius: 100px;
          background: var(--b200); border: none; cursor: pointer;
          padding: 0; transition: all 0.25s;
        }

        .art-carousel-dot.active {
          background: var(--b500);
          width: 22px;
        }

        .art-carousel-arrow {
          width: 32px; height: 32px;
          border-radius: 50%;
          border: 1.5px solid var(--b200);
          background: #fff;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; color: var(--b800);
          transition: all 0.15s;
        }

        .art-carousel-arrow:hover { border-color: var(--b300); background: var(--b50); }

        /* News grid */
        .art-news-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          gap: 16px;
        }

        .art-news-card {
          background: #fff;
          border-radius: 16px;
          border: 1px solid var(--b200);
          overflow: hidden;
          text-decoration: none;
          display: flex; flex-direction: column;
          transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
          animation: artUp 0.4s ease both;
        }

        .art-news-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 32px -8px rgba(14,165,233,.12);
          border-color: var(--b300);
        }

        .art-news-card-img {
          width: 100%; height: 160px; object-fit: cover;
        }

        .art-news-card-placeholder {
          height: 160px;
          background: linear-gradient(135deg, var(--b50), var(--b100));
          display: flex; align-items: center; justify-content: center;
        }

        .art-news-card-body { padding: 16px 18px 18px; display: flex; flex-direction: column; flex: 1; }

        .art-news-card-title {
          font-family: var(--serif);
          font-size: 16px; font-weight: 400;
          color: var(--b950); line-height: 1.35;
          margin: 0 0 7px; letter-spacing: -0.01em;
        }

        .art-news-card-desc {
          font-size: 12.5px; color: #6b7280; line-height: 1.55;
          margin: 0;
          display: -webkit-box;
          -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
          flex: 1;
        }

        .art-news-card-footer {
          margin-top: 12px;
          padding-top: 10px;
          border-top: 1px solid var(--b100);
          display: flex; align-items: center; justify-content: space-between;
        }

        .art-news-card-source {
          font-size: 11px; font-weight: 600;
          color: var(--b600); letter-spacing: 0.06em; text-transform: uppercase;
        }

        .art-news-card-link {
          font-size: 12px; font-weight: 600; color: var(--b600);
          display: flex; align-items: center; gap: 3px;
          transition: gap 0.15s;
        }

        .art-news-card:hover .art-news-card-link { gap: 6px; }

        /* Loading */
        .art-loading {
          display: flex; align-items: center; gap: 10px;
          padding: 32px 0; color: #9ca3af; font-size: 14px;
        }

        .art-dots { display: flex; gap: 5px; }
        .art-dots span {
          width: 7px; height: 7px; border-radius: 50%; background: var(--b300);
          animation: art-dp 1.2s ease-in-out infinite;
        }
        .art-dots span:nth-child(2) { animation-delay: 0.2s; background: var(--b500); }
        .art-dots span:nth-child(3) { animation-delay: 0.4s; }

        @keyframes art-dp {
          0%,80%,100% { transform:scale(0.7); opacity:0.4; }
          40% { transform:scale(1); opacity:1; }
        }
      `}</style>

      <div className="art-root">
        <AnimatedOrbs />

        {/* Hero */}
        <div className="art-hero">
          <div className="art-hero-shimmer" />
          <div className="art-hero-topbar" />
          <div className="art-hero-inner">
            <div className="art-eyebrow">
              <PulseDot color="#38bdf8" size={10} />
              Health Knowledge Hub
            </div>
            <h1 className="art-hero-title">Health <em>Articles</em> & Latest News</h1>
            <p className="art-hero-sub">Explore curated health articles and breaking healthcare news — all in one place.</p>

            <div className="art-search-wrap">
              <svg className="art-search-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                type="text"
                className="art-search"
                placeholder="Search articles by title, topic or author…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="art-body">

          {/* Disclaimer */}
          <div className="art-disclaimer">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--b600)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}>
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            This content is for informational purposes only and is not a substitute for professional medical advice.
          </div>

          {errorMsg && (
            <div className="art-error">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}>
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/>
              </svg>
              {errorMsg}
            </div>
          )}

          {/* ── ARTICLES SECTION ── */}
          <div className="art-section-label">
            <h2 className="art-section-title">Curated <em>Articles</em></h2>
            <div className="art-section-line" />
            {!loading && <span className="art-section-count">{filteredArticles.length} article{filteredArticles.length !== 1 ? "s" : ""}</span>}
          </div>

          {/* Category filters */}
          <div className="art-cats">
            {categories.map(cat => (
              <button
                key={cat}
                className={`art-cat-btn${selectedCategory === cat ? " active" : ""}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="art-loading">
              <div className="art-dots"><span/><span/><span/></div>
              Loading articles…
            </div>
          ) : filteredArticles.length === 0 ? (
            <div className="art-empty">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="var(--b300)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/>
              </svg>
              <p className="art-empty-title">No articles found</p>
              <p style={{fontSize:13.5,color:"#9ca3af"}}>Try a different search or category.</p>
            </div>
          ) : (
            <>
              {/* Featured article */}
              {featuredArticle && (
                <Link to={`/articles/${featuredArticle.slug}`} className="art-featured">
                  {featuredArticle.image_url ? (
                    <img src={featuredArticle.image_url} alt={featuredArticle.title} className="art-featured-img" />
                  ) : (
                    <div className="art-featured-img-placeholder">
                      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--b300)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/>
                      </svg>
                    </div>
                  )}
                  <div className="art-featured-body">
                    {featuredArticle.category && <span className="art-cat-tag">✦ {featuredArticle.category}</span>}
                    <h2 className="art-featured-title">{featuredArticle.title}</h2>
                    {featuredArticle.summary && <p className="art-featured-summary">{featuredArticle.summary}</p>}
                    <div className="art-featured-meta">
                      {featuredArticle.author_name && <span>By {featuredArticle.author_name}</span>}
                      <span>·</span>
                      <span>{new Date(featuredArticle.created_at).toLocaleDateString("en-MY", { day:"numeric", month:"short", year:"numeric" })}</span>
                    </div>
                    <span className="art-read-btn">
                      Read Article
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                      </svg>
                    </span>
                  </div>
                </Link>
              )}

              {/* Rest of articles */}
              {restArticles.length > 0 && (
                <div className="art-grid">
                  {restArticles.map((a, i) => (
                    <Link key={a.id} to={`/articles/${a.slug}`} className="art-card" style={{animationDelay:`${i*0.04}s`}}>
                      {a.image_url ? (
                        <img src={a.image_url} alt={a.title} className="art-card-img" />
                      ) : (
                        <div className="art-card-img-placeholder">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--b300)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/>
                          </svg>
                        </div>
                      )}
                      <div className="art-card-body">
                        {a.category && <div className="art-card-cat">✦ {a.category}</div>}
                        <h3 className="art-card-title">{a.title}</h3>
                        {a.summary && <p className="art-card-summary">{a.summary}</p>}
                        <div className="art-card-footer">
                          <span className="art-card-author">{a.author_name || "HealthConnect"}</span>
                          <span className="art-card-link">
                            Read more
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                            </svg>
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ── NEWS SECTION ── */}
          <div className="art-news-section">
            <div className="art-section-label" style={{marginTop:16}}>
              <h2 className="art-section-title">Latest <em>Health News</em></h2>
              <div className="art-section-line" />
              {!newsLoading && <span className="art-section-count">{news.length} stories</span>}
            </div>

            {newsError && (
              <div className="art-error">{newsError}</div>
            )}

            {newsLoading ? (
              <div className="art-loading">
                <div className="art-dots"><span/><span/><span/></div>
                Loading health news…
              </div>
            ) : news.length > 0 && (
              <>
                {/* Featured news carousel */}
                <div className="art-news-featured">
                  {news[newsIndex]?.image ? (
                    <img src={news[newsIndex].image} alt={news[newsIndex].title} className="art-news-img" />
                  ) : (
                    <div className="art-news-img-placeholder">
                      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--b300)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10l6 6v8a2 2 0 01-2 2z"/>
                        <polyline points="17 20 17 14 7 14 7 20"/><polyline points="7 4 7 8 15 8"/>
                      </svg>
                    </div>
                  )}
                  <div className="art-news-body">
                    <span className="art-news-source"><PulseDot color="#0ea5e9" size={8} /> Live News</span>
                    <h3 className="art-news-title">{news[newsIndex]?.title}</h3>
                    {news[newsIndex]?.description && (
                      <p className="art-news-desc">{news[newsIndex].description}</p>
                    )}
                    <a href={news[newsIndex]?.url} target="_blank" rel="noreferrer" className="art-news-read-btn">
                      Read Full Story
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                      </svg>
                    </a>
                  </div>
                </div>

                {/* Carousel nav */}
                <div className="art-carousel-nav">
                  <button className="art-carousel-arrow" onClick={() => setNewsIndex(i => (i - 1 + news.length) % news.length)}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="15 18 9 12 15 6"/>
                    </svg>
                  </button>
                  {news.map((_, i) => (
                    <button
                      key={i}
                      className={`art-carousel-dot${i === newsIndex ? " active" : ""}`}
                      onClick={() => setNewsIndex(i)}
                    />
                  ))}
                  <button className="art-carousel-arrow" onClick={() => setNewsIndex(i => (i + 1) % news.length)}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6"/>
                    </svg>
                  </button>
                </div>

                {/* News grid */}
                <div className="art-news-grid">
                  {news.map((n, i) => (
                    <a key={i} href={n.url} target="_blank" rel="noreferrer" className="art-news-card" style={{animationDelay:`${i*0.04}s`}}>
                      {n.image ? (
                        <img src={n.image} alt={n.title} className="art-news-card-img" />
                      ) : (
                        <div className="art-news-card-placeholder">
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--b300)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10l6 6v8a2 2 0 01-2 2z"/>
                          </svg>
                        </div>
                      )}
                      <div className="art-news-card-body">
                        <h4 className="art-news-card-title">{n.title}</h4>
                        {n.description && <p className="art-news-card-desc">{n.description}</p>}
                        <div className="art-news-card-footer">
                          <span className="art-news-card-source">News</span>
                          <span className="art-news-card-link">
                            Read
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                            </svg>
                          </span>
                        </div>
                      </div>
                    </a>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}