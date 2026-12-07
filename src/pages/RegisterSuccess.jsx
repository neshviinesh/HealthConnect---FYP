import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom"; 
import { supabase } from "../lib/supabaseClient";

export default function RegisterSuccess() {
  const [visible, setVisible] = useState(false);
  const location = useLocation();
  const userEmail = location.state?.email || "your email"; 

  useEffect(() => {
    // We sign out to ensure no stale sessions exist before they verify email
    supabase.auth.signOut({ scope: "local" });
    const t = setTimeout(() => setVisible(true), 80);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');

        :root {
          --b950: #082f49;
          --b900: #0c4a6e;
          --b800: #075985;
          --b700: #0369a1;
          --b600: #0284c7;
          --b500: #0ea5e9;
          --b400: #38bdf8;
          --b300: #7dd3fc;
          --b200: #bae6fd;
          --b100: #e0f2fe;
          --b50:  #f0f9ff;
          --white: #ffffff;
          --sans: 'DM Sans', sans-serif;
          --serif: 'Fraunces', serif;
          --ease: cubic-bezier(0.16, 1, 0.3, 1);
        }

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        /* ── LAYOUT (Locked to 1 screen, no scrolling) ── */
        .rs-layout {
          display: flex; 
          height: 100vh; /* Locks to exact screen height */
          height: 100dvh; /* Better mobile handling */
          font-family: var(--sans); 
          background: var(--b50);
          align-items: center; 
          justify-content: center;
          position: relative;
          overflow: hidden; /* Kills the scrollbar */
          padding: 20px;
        }

        /* Subtle animated background blobs */
        .rs-blob {
          position: absolute; border-radius: 50%; filter: blur(80px); opacity: 0.4; pointer-events: none;
          animation: blobDrift 10s ease-in-out infinite alternate;
        }
        .rs-blob-1 { width: 500px; height: 500px; background: var(--b200); top: -150px; right: -100px; }
        .rs-blob-2 { width: 400px; height: 400px; background: var(--b300); bottom: -100px; left: -100px; animation-delay: -5s; }
        
        @keyframes blobDrift {
          from { transform: translate(0,0) scale(1); }
          to   { transform: translate(30px, 40px) scale(1.05); }
        }

        /* Confetti */
        .rs-confetti {
          position: absolute; inset: 0; pointer-events: none; overflow: hidden; z-index: 5;
        }
        .rs-dot {
          position: absolute; border-radius: 50%;
          animation: rs-fall linear both; opacity: 0;
        }
        @keyframes rs-fall {
          0%   { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(360deg); opacity: 0; }
        }

        /* Card (Tightened up to guarantee it fits) */
        .rs-card {
          width: 100%; max-width: 440px; 
          background: var(--white);
          border-radius: 24px;
          border: 1px solid var(--b200);
          box-shadow: 0 24px 60px -12px rgba(8,47,73,0.1);
          padding: 36px 32px 32px; /* Tighter padding */
          display: flex; flex-direction: column; align-items: center; text-align: center;
          position: relative; z-index: 10;
          opacity: 0; transform: translateY(28px) scale(0.97);
          transition: opacity 0.5s var(--ease), transform 0.5s var(--ease);
          max-height: 90vh; /* Extra safety for tiny screens */
        }
        .rs-card.show { opacity: 1; transform: translateY(0) scale(1); }

        /* Animated Mail Icon */
        .rs-icon-wrap {
          position: relative; margin-bottom: 20px; /* Tighter margin */
        }
        .rs-icon-ring {
          width: 72px; height: 72px; border-radius: 50%; /* Slightly smaller */
          background: var(--b50); border: 2px solid var(--b200);
          display: flex; align-items: center; justify-content: center;
          position: relative; color: var(--b600);
          box-shadow: 0 8px 24px rgba(14,165,233,0.12);
        }
        .rs-icon-ring::before {
          content: ''; position: absolute; inset: -6px; border-radius: 50%;
          border: 2px solid var(--b400);
          animation: rs-ring-pulse 2s ease-in-out infinite;
        }
        @keyframes rs-ring-pulse {
          0%, 100% { transform: scale(1); opacity: 0.5; }
          50% { transform: scale(1.15); opacity: 0; }
        }
        .rs-icon-svg {
          animation: rs-check-pop 0.6s cubic-bezier(0.34,1.56,0.64,1) 0.2s both;
        }
        @keyframes rs-check-pop {
          from { transform: scale(0) rotate(-15deg); opacity: 0; }
          to   { transform: scale(1) rotate(0deg); opacity: 1; }
        }

        /* Typography */
        .rs-badge {
          display: inline-flex; align-items: center; gap: 6px;
          background: var(--b50); border: 1px solid var(--b200);
          color: var(--b700); font-size: 11px; font-weight: 700; letter-spacing: 0.1em;
          text-transform: uppercase; padding: 5px 12px; border-radius: 50px;
          margin-bottom: 12px;
        }
        .rs-badge-dot { width: 6px; height: 6px; background: var(--b500); border-radius: 50%; }
        
        .rs-h1 {
          font-family: var(--serif); font-size: 36px; font-weight: 400; /* Slightly smaller */
          color: var(--b950); letter-spacing: -0.02em; line-height: 1.1; margin-bottom: 8px;
        }
        .rs-h1 em { font-style: italic; color: var(--b600); }
        
        .rs-sub {
          font-size: 14.5px; color: #64748b; line-height: 1.4; margin-bottom: 24px; /* Tighter margin */
        }
        .rs-sub strong { color: var(--b950); font-weight: 700; }

        /* List Items */
        .rs-list {
          width: 100%; display: flex; flex-direction: column; gap: 10px; margin-bottom: 28px;
        }
        .rs-list-item {
          display: flex; align-items: center; gap: 14px;
          background: #fafafa; border: 1px solid #e5e7eb;
          border-radius: 14px; padding: 14px; text-align: left;
          animation: fadeUpItem 0.4s var(--ease) both;
        }
        .rs-list-item:nth-child(1) { animation-delay: 0.3s; }
        .rs-list-item:nth-child(2) { animation-delay: 0.4s; }
        .rs-list-item:nth-child(3) { animation-delay: 0.5s; }
        @keyframes fadeUpItem {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .rs-list-icon {
          width: 36px; height: 36px; border-radius: 10px;
          display: flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .rs-list-icon.blue  { background: var(--b100); color: var(--b600); }
        .rs-list-icon.alert { background: #fffbeb; color: #d97706; }
        .rs-list-icon.green { background: #dcfce7; color: #059669; }

        .rs-list-text { font-size: 14.5px; color: var(--b950); font-weight: 700; line-height: 1.2; margin-bottom: 2px; }
        .rs-list-sub { font-size: 12.5px; color: #64748b; font-weight: 400; line-height: 1.3; }

        /* Button */
        .rs-btn {
          display: flex; width: 100%; justify-content: center; align-items: center; gap: 10px;
          background: var(--b800); color: var(--white);
          border: none; border-radius: 50px; text-decoration: none;
          padding: 16px 32px; font-size: 15.5px; font-weight: 700; font-family: var(--sans);
          transition: background 0.2s, transform 0.18s, box-shadow 0.2s;
          box-shadow: 0 12px 32px -6px rgba(7,89,133,0.5);
          animation: fadeUpItem 0.4s var(--ease) 0.6s both;
        }
        .rs-btn:hover {
          background: var(--b900); transform: translateY(-2px);
          box-shadow: 0 18px 40px -6px rgba(7,89,133,0.55);
        }
        .rs-btn:active { transform: translateY(0); }
        .rs-btn-arrow { transition: transform 0.2s ease; }
        .rs-btn:hover .rs-btn-arrow { transform: translateX(4px); }

      `}</style>

      <div className="rs-layout">
        
        {/* Background Blobs */}
        <div className="rs-blob rs-blob-1" />
        <div className="rs-blob rs-blob-2" />

        {/* Confetti (Updated to Theme Colors) */}
        <div className="rs-confetti">
          {[
            { left:"8%",  size:7,  color:"#38bdf8", delay:"0.1s", dur:"3.2s" },
            { left:"18%", size:5,  color:"#0ea5e9", delay:"0.4s", dur:"2.8s" },
            { left:"30%", size:8,  color:"#075985", delay:"0.0s", dur:"3.5s" },
            { left:"44%", size:5,  color:"#bae6fd", delay:"0.6s", dur:"3.0s" },
            { left:"57%", size:9,  color:"#0284c7", delay:"0.2s", dur:"2.6s" },
            { left:"68%", size:6,  color:"#38bdf8", delay:"0.5s", dur:"3.3s" },
            { left:"78%", size:7,  color:"#0ea5e9", delay:"0.3s", dur:"2.9s" },
            { left:"89%", size:5,  color:"#075985", delay:"0.7s", dur:"3.1s" },
            { left:"24%", size:6,  color:"#bae6fd", delay:"1.0s", dur:"3.4s" },
            { left:"62%", size:8,  color:"#0284c7", delay:"0.9s", dur:"2.7s" },
          ].map((d, i) => (
            <div
              key={i}
              className="rs-dot"
              style={{
                left: d.left,
                top: `-${d.size}px`,
                width: d.size,
                height: d.size,
                background: d.color,
                animationDelay: d.delay,
                animationDuration: d.dur,
                animationIterationCount: "3",
              }}
            />
          ))}
        </div>

        <div className={`rs-card ${visible ? "show" : ""}`}>
          
          <div className="rs-icon-wrap">
            <div className="rs-icon-ring">
              <svg className="rs-icon-svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 13V6a2 2 0 00-2-2H4a2 2 0 00-2 2v12a2 2 0 002 2h8"/>
                <polyline points="22,7 12,14 2,7"/>
                <path d="M16 21l2 2 4-4"/>
              </svg>
            </div>
          </div>

          <div className="rs-badge">
            <span className="rs-badge-dot" />
            Verification Required
          </div>
          
          <h1 className="rs-h1">You're Almost <em>There!</em></h1>
          <p className="rs-sub">We've sent a secure verification link to<br/><strong>{userEmail}</strong></p>

          <div className="rs-list">
            <div className="rs-list-item">
              <div className="rs-list-icon blue">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
                </svg>
              </div>
              <div>
                <div className="rs-list-text">Profile created</div>
                <div className="rs-list-sub">Your details are safely stored.</div>
              </div>
            </div>

            <div className="rs-list-item">
              <div className="rs-list-icon alert">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
              </div>
              <div>
                <div className="rs-list-text">Check your inbox</div>
                <div className="rs-list-sub">Click the link in the email to verify.</div>
              </div>
            </div>

            <div className="rs-list-item">
              <div className="rs-list-icon green">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/>
                </svg>
              </div>
              <div>
                <div className="rs-list-text">Ready to sign in</div>
                <div className="rs-list-sub">Access your dashboard immediately after.</div>
              </div>
            </div>
          </div>

          <Link to="/login" className="rs-btn">
            Go to Login
            <svg className="rs-btn-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="5" y1="12" x2="19" y2="12"/>
              <polyline points="12 5 19 12 12 19"/>
            </svg>
          </Link>

        </div>
      </div>
    </>
  );
}