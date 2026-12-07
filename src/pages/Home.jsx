import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Home() {
  const { user, profile, loading } = useAuth();
  
  // Refs for our sections
  const heroRef = useRef(null);
  const featuresRef = useRef(null); 
  const howRef = useRef(null);
  const reviewsRef = useRef(null);

  const dashboardPath =
    profile?.role === "doctor" ? "/dashboard/doctor" : "/dashboard/patient";

  // Mouse tracking effect for the dynamic background glow (Hero Section)
  useEffect(() => {
    const heroElement = heroRef.current;
    if (!heroElement) return;

    const handleMouseMove = (e) => {
      const rect = heroElement.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      heroElement.style.setProperty("--x", `${x}px`);
      heroElement.style.setProperty("--y", `${y}px`);
    };

    heroElement.addEventListener("mousemove", handleMouseMove);
    return () => heroElement.removeEventListener("mousemove", handleMouseMove);
  }, []);

  // Scroll Reveal Effect for ALL Sections
  useEffect(() => {
    const isMobile = window.innerWidth <= 768;
    const triggerThreshold = isMobile ? 0.1 : 0.5;
    const triggerMargin = isMobile ? "0px 0px -100px 0px" : "0px"; 

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
          } else {
            entry.target.classList.remove("in-view");
          }
        });
      },
      { 
        threshold: triggerThreshold, 
        rootMargin: triggerMargin 
      } 
    );

    if (heroRef.current) observer.observe(heroRef.current);
    if (featuresRef.current) observer.observe(featuresRef.current);
    if (howRef.current) observer.observe(howRef.current);
    if (reviewsRef.current) observer.observe(reviewsRef.current);

    return () => {
      if (heroRef.current) observer.unobserve(heroRef.current);
      if (featuresRef.current) observer.unobserve(featuresRef.current);
      if (howRef.current) observer.unobserve(howRef.current);
      if (reviewsRef.current) observer.unobserve(reviewsRef.current);
    };
  }, []);

  // Smooth scroll handler for the "How it Works" footer link
  const scrollToHow = (e) => {
    e.preventDefault();
    if (howRef.current) {
      howRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --blue-950: #082f49;
          --blue-900: #0c4a6e;
          --blue-800: #075985;
          --blue-700: #0369a1;
          --blue-600: #0284c7;
          --blue-500: #0ea5e9;
          --blue-400: #38bdf8;
          --blue-300: #7dd3fc;
          --blue-200: #bae6fd;
          --blue-100: #e0f2fe;
          --blue-50:  #f0f9ff;
          --white: #ffffff;
          --ink:   #082f49;
          --muted: #374151;
          --sans: 'DM Sans', sans-serif;
          --serif: 'Fraunces', serif;
          --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
        }

        .hc-root {
          font-family: var(--sans);
          background: var(--white);
          overflow-x: hidden;
          color: var(--ink);
        }

        .hero {
          position: relative;
          min-height: 100vh;
          display: grid;
          grid-template-columns: 48% 52%; 
          background: var(--blue-50);
          overflow: hidden;
        }

        .hero-cursor-glow {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background: radial-gradient(
            400px circle at var(--x, 50%) var(--y, 50%), 
            rgba(3, 105, 161, 0.25), 
            transparent 80%
          );
          z-index: 1;
        }

        .hero-blob {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          opacity: 0.35;
          pointer-events: none;
          animation: blobDrift 12s ease-in-out infinite alternate;
          z-index: 0;
        }
        .hero-blob-a {
          width: 640px; height: 640px;
          background: var(--blue-300);
          top: -200px; right: -100px;
        }
        .hero-blob-b {
          width: 420px; height: 420px;
          background: var(--blue-400);
          bottom: -120px; left: -80px;
          animation-delay: -5s;
        }
        @keyframes blobDrift {
          from { transform: translate(0,0) scale(1); }
          to   { transform: translate(40px, 30px) scale(1.08); }
        }

        .hero-grid {
          position: absolute; inset: 0;
          background-image:
            linear-gradient(rgba(14,165,233,0.07) 1px, transparent 1px),
            linear-gradient(90deg, rgba(14,165,233,0.07) 1px, transparent 1px);
          background-size: 60px 60px;
          pointer-events: none;
          z-index: 0;
        }

        .hero-heartbeat {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          left: 0;
          width: 100%;
          height: 140px;
          z-index: 2; 
          pointer-events: auto; 
          opacity: 0;
          animation: heartbeatFadeIn 1s ease-out 0.2s forwards;
          transition: transform 0.4s var(--ease-out-expo), opacity 0.4s ease;
        }

        .hero-heartbeat:hover {
          transform: translateY(-50%) scale(1.08);
          opacity: 0.95 !important;
        }

        .hb-bg-track {
          stroke: rgba(233, 11, 11, 0.15);
          stroke-width: 2px;
          fill: none;
          vector-effect: non-scaling-stroke;
          transition: stroke 0.4s ease;
        }

        .hero-heartbeat:hover .hb-bg-track {
          stroke: rgba(233, 11, 11, 0.4);
        }

        .hb-bg-pulse {
          stroke: #0f97f1;
          stroke-width: 3.5px;
          fill: none;
          stroke-linecap: round;
          stroke-linejoin: round;
          vector-effect: non-scaling-stroke;
          filter: drop-shadow(0 0 6px rgba(240, 24, 8, 0.8));
          stroke-dasharray: 20 100;
          animation: pulseLoop 3.5s linear infinite;
          transition: stroke-width 0.4s ease, filter 0.4s ease;
        }

        .hero-heartbeat:hover .hb-bg-pulse {
          stroke-width: 5.5px;
          filter: drop-shadow(0 0 14px rgba(240, 24, 8, 1));
        }

        @keyframes pulseLoop {
          0% { stroke-dashoffset: 120; }
          100% { stroke-dashoffset: 0; }
        }

        @keyframes heartbeatFadeIn {
          to { opacity: 0.55; }
        }

        .hero-left {
          position: relative;
          z-index: 3;
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 20px 52px 180px 72px;
          gap: 0;
          pointer-events: none;
        }
        .hero-left > * { pointer-events: auto; }

        .hero-left > * { 
          opacity: 0; 
          transform: translateX(-60px); 
          transition: opacity 0.3s ease, transform 0.3s ease;
        }
        
        .hero.in-view .hero-left > * {
          opacity: 1; 
          transform: translateX(0);
          transition: opacity 1s var(--ease-out-expo), transform 1s var(--ease-out-expo);
        }
        
        .hero.in-view .hero-left > *:nth-child(1) { transition-delay: 0.1s; }
        .hero.in-view .hero-left > *:nth-child(2) { transition-delay: 0.2s; }
        .hero.in-view .hero-left > *:nth-child(3) { transition-delay: 0.3s; }
        .hero.in-view .hero-left > *:nth-child(4) { transition-delay: 0.4s; }
        .hero.in-view .hero-left > *:nth-child(5) { transition-delay: 0.5s; }

        .hero-pill {
          display: inline-flex; align-items: center; gap: 8px;
          background: var(--white); border: 1.5px solid var(--blue-300);
          color: var(--blue-800); font-size: 12.5px; font-weight: 600;
          padding: 6px 16px 6px 10px; border-radius: 100px;
          margin-bottom: 28px; width: fit-content;
          box-shadow: 0 2px 12px rgba(14,165,233,0.15);
        }
        .pill-dot {
          width: 10px; height: 10px; border-radius: 50%;
          background: var(--blue-500);
          box-shadow: 0 0 0 3px rgba(14,165,233,0.25);
          animation: pulse 2s ease-in-out infinite;
        }
        @keyframes pulse {
          0%,100% { box-shadow: 0 0 0 3px rgba(14,165,233,0.25); }
          50%     { box-shadow: 0 0 0 7px rgba(14,165,233,0.08); }
        }

        .hero-eyebrow {
          font-size: 11px; font-weight: 700; letter-spacing: 0.2em;
          text-transform: uppercase; color: var(--blue-600); margin-bottom: 14px;
        }

        .hero-h1 {
          font-family: var(--serif); font-size: clamp(40px, 4.8vw, 70px);
          font-weight: 700; color: var(--blue-950); line-height: 1.06;
          letter-spacing: -0.02em; margin-bottom: 20px;
        }
        .hero-h1 em { font-style: italic; color: var(--blue-600); }

        .hero-p {
          font-size: clamp(15px, 1.4vw, 17px); color: var(--muted);
          line-height: 1.75; max-width: 420px; margin-bottom: 38px;
        }

        .hero-btns { display: flex; gap: 12px; flex-wrap: wrap; }

        .btn-solid {
          display: inline-flex; align-items: center; gap: 9px;
          background: var(--blue-800); color: var(--white); text-decoration: none;
          border-radius: 50px; padding: 15px 32px; font-size: 15px; font-weight: 600;
          font-family: var(--sans); box-shadow: 0 12px 32px -6px rgba(7,89,133,0.5);
          transition: background 0.2s, transform 0.18s, box-shadow 0.2s;
          position: relative; overflow: hidden;
        }
        .btn-solid::after {
          content: ''; position: absolute; inset: 0;
          background: linear-gradient(120deg, transparent 30%, rgba(255,255,255,0.12) 50%, transparent 70%);
          transform: translateX(-100%); transition: transform 0.5s;
        }
        .btn-solid:hover::after { transform: translateX(100%); }
        .btn-solid:hover {
          background: var(--blue-900); transform: translateY(-2px);
          box-shadow: 0 18px 40px -6px rgba(7,89,133,0.55);
        }

        .btn-ghost {
          display: inline-flex; align-items: center; gap: 9px;
          background: transparent; color: var(--blue-800);
          border: 1.5px solid var(--blue-400); text-decoration: none;
          border-radius: 50px; padding: 14px 28px; font-size: 15px; font-weight: 600;
          font-family: var(--sans); transition: background 0.2s, transform 0.18s, border-color 0.2s;
        }
        .btn-ghost:hover {
          background: var(--blue-100); border-color: var(--blue-500); transform: translateY(-2px);
        }

        .btn-wait {
          display: inline-flex; align-items: center; gap: 9px;
          background: #e5e7eb; color: #9ca3af; border-radius: 50px; padding: 15px 32px;
          font-size: 15px; font-weight: 600; cursor: default;
        }

        .hero-right {
          position: relative;
          z-index: 3;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px 72px 180px 52px;
          pointer-events: none; 
        }

        .hero-img-container {
          pointer-events: auto; 
          position: relative;
          width: 100%;
          max-width: 700px; 
          aspect-ratio: 3 / 2;
          animation: panFromRight 1.2s var(--ease-out-expo) 0.8s both;
        }

        @keyframes panFromRight {
          from { opacity: 0; transform: translateX(60px); }
          to   { opacity: 1; transform: translateX(0); }
        }

        .hero-img-backdrop {
          position: absolute;
          top: 6%;
          right: -6%;
          width: 100%;
          height: 100%;
          background: var(--blue-800);
          border-radius: 32px;
          z-index: 1;
          box-shadow: inset 0 0 40px rgba(0,0,0,0.15);
        }

        .hero-img-dots {
          position: absolute;
          bottom: -12%;
          right: -10%;
          width: 30%;
          aspect-ratio: 1;
          background-image: radial-gradient(var(--blue-500) 2.5px, transparent 2.5px);
          background-size: 18px 18px;
          z-index: 2;
          opacity: 0.6;
        }

        .hero-img-wrapper {
          position: absolute;
          inset: 0;
          border-radius: 32px;
          overflow: hidden;
          z-index: 3;
          box-shadow: 0 24px 64px -12px rgba(8,47,73,0.3);
          border: 8px solid var(--white);
          background: var(--blue-100);
        }

        .hero-slide {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 20%;
          opacity: 0;
          animation: heroSlideFade 15s infinite;
        }
        
        .hero-slide:nth-child(1) { animation-delay: 0s; }
        .hero-slide:nth-child(2) { animation-delay: 5s; }
        .hero-slide:nth-child(3) { animation-delay: 10s; }

        @keyframes heroSlideFade {
          0%, 25% { opacity: 1; transform: scale(1); }
          33%, 92% { opacity: 0; transform: scale(1.08); } 
          100% { opacity: 1; transform: scale(1); }
        }

        .features {
          background: var(--white);
          padding: 96px 24px 104px;
        }
        .section-inner { max-width: 1120px; margin: 0 auto; }
        .section-head { text-align: center; margin-bottom: 64px; }
        .section-eyebrow {
          display: inline-flex; align-items: center; gap: 7px;
          font-size: 11px; font-weight: 700;
          letter-spacing: 0.18em; text-transform: uppercase;
          color: var(--blue-600); margin-bottom: 16px;
        }
        .section-eyebrow-line {
          width: 28px; height: 1.5px; background: var(--blue-400);
        }
        .section-h2 {
          font-family: var(--serif);
          font-size: clamp(32px, 4vw, 52px);
          font-weight: 400; color: var(--blue-950);
          letter-spacing: -0.02em; line-height: 1.1;
        }
        .section-h2 em { font-style: italic; color: var(--blue-600); }

        .feat-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 24px;
        }
        @media (max-width: 860px) {
          .feat-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 540px) {
          .feat-grid { grid-template-columns: 1fr; }
        }

        .feat-card {
          border-radius: 24px;
          border: 1px solid #e5e7eb;
          background: #fafafa;
          padding: 36px 30px;
          position: relative; 
          overflow: hidden;
          opacity: 0;
          transform: translateY(50px);
          transition: transform 0.9s var(--ease-out-expo),
                      opacity 0.9s var(--ease-out-expo),
                      box-shadow 0.25s var(--ease-out-expo),
                      border-color 0.25s;
        }

        .features.in-view .feat-card {
          opacity: 1;
          transform: translateY(0);
        }

        .features .section-eyebrow {
          opacity: 0;
          transform: translateX(-250px);
          transition: opacity 0.8s var(--ease-out-expo), transform 0.8s var(--ease-out-expo);
        }

        .features .section-h2 {
          opacity: 0;
          transform: translateX(250px);
          transition: opacity 0.8s var(--ease-out-expo), transform 0.8s var(--ease-out-expo);
          transition-delay: 0.1s;
        }

        .features.in-view .section-eyebrow,
        .features.in-view .section-h2 {
          opacity: 1;
          transform: translateX(0);
        }

        .feat-card::before {
          content: '';
          position: absolute; top: 0; left: 0; right: 0; height: 3px;
          background: linear-gradient(90deg, var(--blue-400), var(--blue-600));
          transform: scaleX(0); transform-origin: left;
          transition: transform 0.35s var(--ease-out-expo);
        }

        .features.in-view .feat-card:hover {
          transform: translateY(-8px);
          box-shadow: 0 24px 56px -12px rgba(2,132,199,0.14);
          border-color: var(--blue-200);
          background: var(--white);
        }
        .feat-card:hover::before { transform: scaleX(1); }

        .feat-icon {
          width: 56px; height: 56px; border-radius: 18px;
          background: var(--blue-50);
          border: 1px solid var(--blue-200);
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 26px;
          transition: background 0.2s, transform 0.2s;
        }
        .feat-card:hover .feat-icon {
          background: var(--blue-100);
          transform: rotate(-4deg) scale(1.08);
        }
        .feat-icon svg { width: 26px; height: 26px; }
        .feat-title {
          font-family: var(--serif);
          font-size: 22px; font-weight: 400;
          color: var(--blue-950); margin-bottom: 12px;
          letter-spacing: -0.01em;
        }
        .feat-desc { font-size: 14.5px; color: #6b7280; line-height: 1.7; }
        .feat-link {
          display: inline-flex; align-items: center; gap: 6px;
          margin-top: 24px; font-size: 13.5px; font-weight: 700;
          color: var(--blue-700); text-decoration: none;
          transition: gap 0.2s, color 0.2s;
        }
        .feat-link:hover { gap: 11px; color: var(--blue-900); }

        .how {
          background: var(--blue-950);
          padding: 96px 24px 104px;
          position: relative; overflow: hidden;
        }
        .how::before {
          content: '';
          position: absolute; inset: 0;
          background-image:
            linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px);
          background-size: 60px 60px;
        }
        .how .section-h2 { color: var(--white); }
        .how .section-eyebrow { color: var(--blue-400); }
        .how .section-eyebrow-line { background: var(--blue-600); }

        .how .section-eyebrow, .how .section-h2 {
          opacity: 0;
          transform: translateY(30px);
          transition: opacity 0.8s var(--ease-out-expo), transform 0.8s var(--ease-out-expo);
        }
        .how.in-view .section-eyebrow, .how.in-view .section-h2 {
          opacity: 1;
          transform: translateY(0);
        }

        .how-steps {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 0;
          position: relative;
          margin-top: 64px;
        }
        .how-steps::before {
          content: '';
          position: absolute;
          top: 40px; left: calc(100% / 6);
          height: 3px; 
          background: linear-gradient(90deg, transparent, var(--blue-600), var(--blue-300));
          width: 0; 
          transition: width 1.5s ease-in-out;
          transition-delay: 0.3s;
          border-radius: 4px;
          box-shadow: 0 0 12px rgba(14, 165, 233, 0.6); 
          z-index: 1;
        }

        .how.in-view .how-steps::before {
          width: calc(100% * 2/3);
        }

        .how-steps::after {
          content: '';
          position: absolute;
          top: 41.5px;
          left: calc(100% / 6);
          width: 8px; 
          height: 8px;
          background: var(--white);
          border-radius: 50%;
          transform: translate(-50%, -50%) scale(0);
          box-shadow: 0 0 16px 6px var(--blue-300), 0 0 32px 12px var(--blue-500);
          transition: left 1.5s ease-in-out, transform 0.2s ease-out;
          transition-delay: 0.3s, 0.3s;
          z-index: 1; 
        }

        .how.in-view .how-steps::after {
          transform: translate(-50%, -50%) scale(1);
          left: calc(100% * 5/6);
        }

        .how-step {
          display: flex; flex-direction: column; align-items: center;
          text-align: center; padding: 0 24px;
          position: relative;
          z-index: 5; 
          opacity: 0;
          transform: scale(0.6);
          transition: opacity 0.3s ease, transform 0.3s ease; 
          transition-delay: 0s !important; 
        }

        .how.in-view .how-step {
          opacity: 1;
          transform: scale(1);
          transition: opacity 0.6s var(--ease-out-expo), transform 0.6s var(--ease-out-expo);
          transition-delay: var(--enter-delay) !important; 
        }

        .how-num-wrap {
          width: 80px; height: 80px; border-radius: 50%;
          background: var(--blue-800);
          border: 1px solid var(--blue-600);
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 32px;
          position: relative; z-index: 2;
          transition: transform 0.3s, background 0.3s, box-shadow 0.3s;
        }
        .how-step:hover .how-num-wrap {
          background: var(--blue-600);
          transform: scale(1.1);
          box-shadow: 0 0 0 8px rgba(14,165,233,0.12);
        }
        .how-num {
          font-family: var(--serif);
          font-size: 28px; font-weight: 400; font-style: italic;
          color: var(--blue-300); line-height: 1;
        }
        .how-title {
          font-family: var(--serif);
          font-size: 22px; font-weight: 400; color: var(--white);
          margin-bottom: 12px; letter-spacing: -0.01em;
        }
        .how-desc { font-size: 14px; color: rgba(255,255,255,0.5); line-height: 1.7; max-width: 240px; }

        .reviews { background: var(--blue-50); padding: 96px 24px 104px; }

        .reviews .section-eyebrow, .reviews .section-h2 {
          opacity: 0;
          transform: translateY(30px);
          transition: opacity 0.8s var(--ease-out-expo), transform 0.8s var(--ease-out-expo);
        }
        .reviews.in-view .section-eyebrow, .reviews.in-view .section-h2 {
          opacity: 1;
          transform: translateY(0);
        }

        .rev-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          margin-top: 64px;
        }
        @media (max-width: 860px) { .rev-grid { grid-template-columns: 1fr; } }

        .rev-card {
          background: var(--white);
          border-radius: 22px;
          padding: 30px;
          border: 1px solid rgba(186,230,253,0.5);
          opacity: 0;
          transform: translateY(30px);
          transition: opacity 0.3s ease, transform 0.3s ease, box-shadow 0.25s;
          transition-delay: 0s !important;
        }

        .reviews.in-view .rev-card {
          opacity: 1;
          transform: translateY(0);
          transition: opacity 0.8s ease, transform 0.8s var(--ease-out-expo), box-shadow 0.25s;
          transition-delay: var(--enter-delay) !important;
        }

        .reviews.in-view .rev-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 20px 48px -12px rgba(7,89,133,0.12);
        }

        .rev-stars { display: flex; gap: 3px; margin-bottom: 18px; }
        .rev-stars svg { width: 16px; height: 16px; }
        .rev-quote {
          font-size: 14.5px; color: #4b5563;
          line-height: 1.75; font-style: italic; margin-bottom: 22px;
        }
        .rev-author { display: flex; align-items: center; gap: 12px; }
        .rev-av {
          width: 42px; height: 42px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: 14px; font-weight: 700; flex-shrink: 0;
        }
        .rev-name { font-size: 14px; font-weight: 700; color: var(--blue-950); }
        .rev-loc  { font-size: 12px; color: #9ca3af; }

        .cta-band {
          background: var(--blue-800);
          padding: 96px 24px;
          text-align: center;
          position: relative; overflow: hidden;
        }
        .cta-band::before {
          content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px;
          background: linear-gradient(90deg, var(--blue-400), var(--blue-300), var(--blue-400));
          background-size: 200%;
          animation: shimmer 3s linear infinite;
        }
        @keyframes shimmer {
          from { background-position: 0 0; }
          to   { background-position: 200% 0; }
        }
        .cta-blob {
          position: absolute; border-radius: 50%;
          filter: blur(60px); opacity: 0.18; pointer-events: none;
        }
        .cta-blob-a { width: 420px; height: 420px; top: -200px; left: -100px; background: var(--blue-400); }
        .cta-blob-b { width: 320px; height: 320px; bottom: -160px; right: -80px; background: var(--blue-300); }
        .cta-h2 {
          font-family: var(--serif);
          font-size: clamp(32px, 4.5vw, 58px);
          font-weight: 400; color: var(--white);
          letter-spacing: -0.02em; line-height: 1.1;
          margin-bottom: 16px;
          position: relative; z-index: 1;
        }
        .cta-h2 em { font-style: italic; color: var(--blue-300); }
        .cta-p {
          font-size: 17px; color: rgba(255,255,255,0.65);
          margin-bottom: 40px; position: relative; z-index: 1;
        }
        .btn-cta {
          display: inline-flex; align-items: center; gap: 10px;
          background: var(--white); color: var(--blue-900);
          text-decoration: none; border-radius: 50px;
          padding: 17px 40px; font-size: 16px; font-weight: 700;
          font-family: var(--sans);
          box-shadow: 0 12px 40px rgba(0,0,0,0.25);
          position: relative; z-index: 1;
          transition: transform 0.2s, box-shadow 0.2s;
        }
        .btn-cta:hover {
          transform: translateY(-3px);
          box-shadow: 0 20px 48px rgba(0,0,0,0.3);
        }
          
        @media (max-width: 960px) {
          .hero { grid-template-columns: 1fr; min-height: unset; padding-top: 20px; }
          .hero-left { padding: 60px 24px 30px; align-items: center; text-align: center; }
          .hero-p { text-align: center; margin-bottom: 24px; }
          .hero-pill { align-self: center; }
          .hero-btns { justify-content: center; }
          .hero-right { padding: 20px 24px 60px; }
          .hero-heartbeat { top: 35%; height: 120px; }
          .how-steps { grid-template-columns: 1fr; gap: 40px; }
          .how-steps::before { display: none; }
          .rev-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 640px) {
          .feat-grid { grid-template-columns: 1fr; }
          .features, .how, .reviews, .cta-band { padding: 64px 20px; }
          .hero-btns { flex-direction: column; width: 100%; max-width: 320px; gap: 14px; }
          .btn-solid, .btn-ghost { justify-content: center; width: 100%; padding: 16px 24px; }
          .hero-img-container { max-width: 320px; aspect-ratio: 3 / 2; margin: 0 auto; width: 85%; }
          .hero-img-dots { display: none; }
          .hero-img-backdrop { right: -4%; top: 4%; }
          .hero-heartbeat { top: 40%; height: 100px; }
        }

        .footer {
          background: var(--blue-950);
          padding: 80px 24px 32px;
          color: rgba(255,255,255,0.65);
        }
        .footer-inner {
          max-width: 100%; 
          margin: 0 auto;
        }
        .footer-grid {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 1fr;
          gap: 48px;
          margin-bottom: 64px;
        }
        @media (max-width: 860px) {
          .footer-grid { grid-template-columns: 1fr 1fr; }
        }
        @media (max-width: 540px) {
          .footer-grid { grid-template-columns: 1fr; gap: 40px; }
        }
        
        .footer-brand-logo {
          font-family: var(--serif);
          font-size: 28px;
          color: var(--white);
          margin-bottom: 16px;
          font-weight: 700;
          letter-spacing: -0.02em;
        }
        .footer-brand-logo em { font-style: italic; color: var(--blue-400); }
        .footer-p { font-size: 15px; line-height: 1.7; max-width: 320px; }
        
        .footer-h4 {
          color: var(--white);
          font-size: 13px; font-weight: 700;
          margin-bottom: 20px;
          letter-spacing: 0.1em; text-transform: uppercase;
        }
        .footer-links { list-style: none; display: flex; flex-direction: column; gap: 14px; }
        .footer-links a {
          color: rgba(255,255,255,0.65);
          text-decoration: none; font-size: 14.5px;
          transition: color 0.2s, transform 0.2s;
          display: inline-flex;
          cursor: pointer;
        }
        .footer-links a:hover {
          color: var(--blue-300);
          transform: translateX(4px);
        }
        
        .footer-bottom {
          border-top: 1px solid rgba(255,255,255,0.1);
          padding-top: 32px;
          display: flex; justify-content: space-between; align-items: center;
          font-size: 13px;
        }
        @media (max-width: 640px) {
          .footer-bottom { flex-direction: column; gap: 20px; text-align: center; }
        }
        
        .footer-socials { display: flex; gap: 20px; }
        .footer-socials a {
          color: rgba(255,255,255,0.5);
          transition: color 0.2s, transform 0.2s;
        }
        .footer-socials a:hover { 
          color: var(--white); 
          transform: translateY(-2px);
        }
        .footer-socials svg { width: 20px; height: 20px; }
      `}</style>

      <div className="hc-root">
        <section className="hero" ref={heroRef}>
          <div className="hero-cursor-glow" />
          <div className="hero-blob hero-blob-a" />
          <div className="hero-blob hero-blob-b" />
          <div className="hero-grid" />

          <div className="hero-heartbeat">
            <svg width="100%" height="100%" viewBox="0 0 1200 100" preserveAspectRatio="none">
              <path 
                className="hb-bg-track" 
                d="M0,50 L200,50 L210,40 L220,70 L235,15 L250,80 L260,45 L270,50 L600,50 L610,40 L620,70 L635,15 L650,80 L660,45 L670,50 L1000,50 L1010,40 L1020,70 L1035,15 L1050,80 L1060,45 L1070,50 L1200,50" 
              />
              <path 
                className="hb-bg-pulse" 
                pathLength="100" 
                d="M0,50 L200,50 L210,40 L220,70 L235,15 L250,80 L260,45 L270,50 L600,50 L610,40 L620,70 L635,15 L650,80 L660,45 L670,50 L1000,50 L1010,40 L1020,70 L1035,15 L1050,80 L1060,45 L1070,50 L1200,50" 
              />
            </svg>
          </div>

          <div className="hero-left">
            <div className="hero-pill">
              <div className="pill-dot" />
              {!loading && user
                ? `Welcome back${profile?.full_name ? `, ${profile.full_name}` : ""}!`
                : "2,400+ certified doctors online"}
            </div>

            <p className="hero-eyebrow">Your trusted online doctor</p>

            <h1 className="hero-h1">
              Introducing<br /><em>HealthConnect</em>
            </h1>

            <p className="hero-p">
              Skip the waiting room. Connect with board-certified specialists in minutes — video consults, e-prescriptions, and follow-ups all in one place.
            </p>

            <div className="hero-btns">
              {loading ? (
                <span className="btn-wait">Please wait…</span>
              ) : user ? (
                <>
                  <Link to={dashboardPath} className="btn-solid">
                    Go to Dashboard
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                  </Link>
                  <Link to="/doctors" className="btn-ghost">Browse Doctors</Link>
                </>
              ) : (
                <>
                  <Link to="/register" className="btn-solid">
                    Get Started Free
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                  </Link>
                  <Link to="/doctors" className="btn-ghost">Browse Doctors</Link>
                </>
              )}
            </div>
          </div>

          <div className="hero-right">
            <div className="hero-img-container">
              <div className="hero-img-backdrop" />
              <div className="hero-img-dots" />
              
              <div className="hero-img-wrapper">
                <img
                  src="https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?q=80&w=1200&auto=format&fit=crop"
                  alt="Confident female doctor"
                  className="hero-slide"
                />
                <img
                  src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=1200&auto=format&fit=crop"
                  alt="Patient on laptop"
                  className="hero-slide"
                />
                <img
                  src="https://images.unsplash.com/photo-1622253692010-333f2da6031d?q=80&w=1200&auto=format&fit=crop"
                  alt="Friendly male doctor"
                  className="hero-slide"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="features" ref={featuresRef}>
          <div className="section-inner">
            <div className="section-head">
              <div className="section-eyebrow">
                <div className="section-eyebrow-line" />
                Why HealthConnect
                <div className="section-eyebrow-line" />
              </div>
              <h2 className="section-h2">Everything you need,<br /><em>in one place</em></h2>
            </div>

            <div className="feat-grid">
              {[
                {
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2"/>
                      <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
                      <line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                  ),
                  title: "Easy Appointment Booking",
                  desc: "Schedule visits with trusted doctors in just a few clicks. Pick your slot, confirm, and you're done — no phone calls needed.",
                  link: "/doctors", linkText: "Browse doctors",
                },
                {
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="7" width="14" height="10" rx="2.5"/>
                      <path d="M16 10l5-2v8l-5-2"/>
                    </svg>
                  ),
                  title: "HD Video Consultation",
                  desc: "Video call your doctor from anywhere, anytime. Get professional advice, diagnosis, and a prescription — without leaving home.",
                  link: "/doctors", linkText: "Start a consult",
                },
                {
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
                      <polyline points="14 2 14 8 20 8"/>
                      <line x1="9" y1="15" x2="15" y2="15"/>
                      <line x1="9" y1="11" x2="15" y2="11"/>
                    </svg>
                  ),
                  title: "E-Prescriptions & Reports",
                  desc: "Receive digital prescriptions and reports instantly after your consult. Share securely with any pharmacy or clinic.",
                  link: user ? dashboardPath : "/register", linkText: user ? "View dashboard" : "Sign up free",
                },
                {
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                      <path d="M13.73 21a2 2 0 01-3.46 0"/>
                    </svg>
                  ),
                  title: "Smart Reminders",
                  desc: "Never miss an appointment. Get timely SMS and email alerts, and reschedule easily with a single tap when plans change.",
                  link: user ? dashboardPath : "/register", linkText: user ? "Manage reminders" : "Get started",
                },
                {
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                    </svg>
                  ),
                  title: "Private & Secure",
                  desc: "Fully encrypted, PDPA-compliant consultations. Your health data is visible only to you and your doctor — always.",
                  link: "/register", linkText: "Learn more",
                },
                {
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/>
                      <circle cx="9" cy="7" r="4"/>
                      <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>
                    </svg>
                  ),
                  title: "50+ Specialities",
                  desc: "From general practice to cardiology, dermatology, and mental health — find the right specialist for any concern.",
                  link: "/doctors", linkText: "Explore specialities",
                },
              ].map((f, i) => (
                <div className="feat-card" key={i} style={{ transitionDelay: `${i * 0.18}s` }}>
                  <div className="feat-icon">{f.icon}</div>
                  <h3 className="feat-title">{f.title}</h3>
                  <p className="feat-desc">{f.desc}</p>
                  <Link to={f.link} className="feat-link">
                    {f.linkText}
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="how" ref={howRef} id="how">
          <div className="section-inner">
            <div className="section-head">
              <div className="section-eyebrow">
                <div className="section-eyebrow-line" />
                How it works
                <div className="section-eyebrow-line" />
              </div>
              <h2 className="section-h2" style={{ color: "var(--white)" }}>
                Three steps to<br /><em>better health</em>
              </h2>
            </div>
            <div className="how-steps">
              {[
                {
                  n: "01", title: "Create your profile",
                  desc: "Sign up in under 2 minutes. Add your medical history so your doctor is prepared before the call even starts.",
                },
                {
                  n: "02", title: "Pick your doctor",
                  desc: "Browse verified specialists by expertise, availability, and patient ratings. Read real reviews before you choose.",
                },
                {
                  n: "03", title: "Start your consult",
                  desc: "Join the secure video call, get your diagnosis, prescription, and follow-up plan — all in one seamless session.",
                },
              ].map((s, i) => (
                <div className="how-step" key={s.n} style={{ "--enter-delay": `${0.5 + (i * 0.4)}s` }}>
                  <div className="how-num-wrap">
                    <span className="how-num">{s.n}</span>
                  </div>
                  <h3 className="how-title">{s.title}</h3>
                  <p className="how-desc">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="reviews" ref={reviewsRef}>
          <div className="section-inner">
            <div className="section-head">
              <div className="section-eyebrow">
                <div className="section-eyebrow-line" />
                Patient stories
                <div className="section-eyebrow-line" />
              </div>
              <h2 className="section-h2">Real care,<br /><em>real results</em></h2>
            </div>
            <div className="rev-grid">
              {[
                {
                  quote: "I was skeptical at first, but my consultation with the cardiologist was more thorough than any in-person visit I've ever had. Got my results within the hour.",
                  name: "Rajan Menon", loc: "Kuala Lumpur", init: "RM", bg: "#dbeafe", col: "#1e40af",
                },
                {
                  quote: "As a working mum with two kids, finding time to see a doctor felt impossible. HealthConnect changed everything — my prescription was ready the same day.",
                  name: "Nurul Ain", loc: "Penang", init: "NA", bg: "#fce7f3", col: "#9d174d",
                },
                {
                 quote: "The mental health support was exceptional. My therapist was empathetic, well-prepared, and the session felt completely private and comfortable.",
                  name: "Chen Wei Liang", loc: "Johor Bahru", init: "CW", bg: "#dbeafe", col: "#1e40af",
                },
              ].map((r, i) => (
                <div className="rev-card" key={r.name} style={{ "--enter-delay": `${0.2 + (i * 0.15)}s` }}>
                  <div className="rev-stars">
                    {[1,2,3,4,5].map(s => (
                      <svg key={s} viewBox="0 0 24 24" fill="#f59e0b">
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                      </svg>
                    ))}
                  </div>
                  <p className="rev-quote">"{r.quote}"</p>
                  <div className="rev-author">
                    <div className="rev-av" style={{ background: r.bg, color: r.col }}>{r.init}</div>
                    <div>
                      <div className="rev-name">{r.name}</div>
                      <div className="rev-loc">{r.loc}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {!user && !loading && (
          <section className="cta-band">
            <div className="cta-blob cta-blob-a" />
            <div className="cta-blob cta-blob-b" />
            <h2 className="cta-h2">
              Ready to take control<br />of your <em>health?</em>
            </h2>
            <p className="cta-p">
              Join thousands of patients who trust HealthConnect every day.
            </p>
            <Link to="/register" className="btn-cta">
              Create Account
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M12 5l7 7-7 7"/>
              </svg>
            </Link>
          </section>
        )}

        <footer className="footer">
          <div className="footer-inner">
            <div className="footer-grid">
              <div className="footer-brand">
                <div className="footer-brand-logo">
                  Health<em>Connect</em>
                </div>
                <p className="footer-p">
                  Bridging the gap between patients and world-class healthcare. Get the care you deserve from the comfort of your home.
                </p>
              </div>

              <div>
                <h4 className="footer-h4">Patients</h4>
                <ul className="footer-links">
                  <li><Link to="/doctors">Find a Doctor</Link></li>
                  <li><a href="#how" onClick={scrollToHow}>How it Works</a></li>
                </ul>
              </div>

              <div>
                <h4 className="footer-h4">Providers</h4>
                <ul className="footer-links">
                  <li><Link to="/register">Join Network</Link></li>
                  <li><Link to="/provider/guidelines">Clinical Guidelines</Link></li>
                </ul>
              </div>

              <div>
                <h4 className="footer-h4">Company</h4>
                <ul className="footer-links">
                  <li><Link to="/about">About Us</Link></li>
                  <li><Link to="/contact">Contact Support</Link></li>
                  <li><Link to="/privacy">Privacy Policy</Link></li>
                  <li><Link to="/terms">Terms of Service</Link></li>
                </ul>
              </div>
            </div>

            <div className="footer-bottom">
              <div>&copy; {new Date().getFullYear()} HealthConnect. All rights reserved.</div>
              <div className="footer-socials">
                <a href="https://x.com/i/flow/login" target="_blank" rel="noopener noreferrer" aria-label="Twitter">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/></svg>
                </a>
                <a href="https://www.instagram.com/accounts/login/" target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
                </a>
                <a href="https://www.facebook.com/login/" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
                </a>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}