import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Bell, LogOut, Activity, ChevronRight, Sparkles, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabaseClient";

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile, loading, logout } = useAuth();

  const [unreadCount, setUnreadCount] = useState(0);
  const [latestNotifications, setLatestNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const notifRef = useRef(null);

  useEffect(() => {
    async function loadNotificationsData() {
      if (!user) return;
      const { data: unreadData } = await supabase.from("notifications").select("id").eq("user_id", user.id).eq("is_read", false);
      setUnreadCount(unreadData?.length || 0);
      const { data: latestData } = await supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5);
      setLatestNotifications(latestData || []);
    }
    loadNotificationsData();
  }, [user]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  async function handleLogout() { await logout(); navigate("/"); }

  const dashboardPath = profile?.role === "doctor" ? "/dashboard/doctor" : "/dashboard/patient";
  const initials = profile?.full_name?.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase() || "??";

  const navLinks = [
    { to: "/doctors",         label: "Doctors"   },
    { to: "/articles",        label: "HealthHub" },
    { to: "/symptom-checker", label: "AI Triage" },
    { to: "/about",           label: "About"     },
  ];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');

        :root {
          /* Ultra-Light, Airy Soft Cloud Blue Scale */
          --b50: #f8fafc;
          --b100: #f0f9ff;
          --b200: #e0f2fe;
          --b300: #bae6fd;
          --b400: #7dd3fc;
          --b500: #38bdf8;
          --b600: #0ea5e9;
          --b700: #0284c7;
          --b800: #0369a1;
          --b900: #0c4a6e;
          --b950: #082f49;
          
          --serif: 'Fraunces', Georgia, serif;
          --sans:  'DM Sans', sans-serif;
          --expo: cubic-bezier(0.16, 1, 0.3, 1);
          --spring: cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        /* ── ROOT ─────────────────────────────────────── */
        .nb-root {
          width: 100%;
          position: sticky;
          top: 0;
          z-index: 9999;
          font-family: var(--sans);
          transition: all 0.4s var(--expo);
        }

        .nb-root.scrolled .nb-glass {
          background: rgba(255, 255, 255, 0.97);
          box-shadow: 0 4px 32px rgba(3, 105, 161, 0.10), 0 1px 0 rgba(56, 189, 248, 0.12);
          border-bottom-color: rgba(56, 189, 248, 0.15);
        }

        .nb-glass {
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: blur(24px) saturate(160%);
          -webkit-backdrop-filter: blur(24px) saturate(160%);
          border-bottom: 1px solid rgba(56, 189, 248, 0.08);
          transition: all 0.4s var(--expo);
        }

        .nb-container {
          max-width: 100%; 
          margin: 0 auto;
          padding: 0 32px;
          height: 76px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 32px;
        }

        /* ── LOGO ─────────────────────────────────────── */
        .nb-logo {
          display: flex;
          align-items: center;
          gap: 11px;
          text-decoration: none;
          flex-shrink: 0;
        }

        .nb-logo-mark {
          position: relative;
          width: 42px; height: 42px;
          flex-shrink: 0;
        }

        .nb-logo-ring {
          position: absolute; inset: 0;
          border-radius: 12px;
          background: linear-gradient(135deg, var(--b700), var(--b500));
          box-shadow: 0 6px 20px rgba(3, 105, 161, 0.30), inset 0 1px 0 rgba(255,255,255,0.15);
          display: flex; align-items: center; justify-content: center;
          transition: transform 0.5s var(--spring), box-shadow 0.4s ease;
        }
        .nb-logo:hover .nb-logo-ring {
          transform: rotate(-8deg) scale(1.08);
          box-shadow: 0 10px 28px rgba(3, 105, 161, 0.40);
        }

        .nb-logo-pulse {
          position: absolute;
          inset: -4px;
          border-radius: 15px;
          border: 1.5px solid var(--b400);
          opacity: 0;
          transform: scale(0.92);
          transition: all 0.4s var(--expo);
        }
        .nb-logo:hover .nb-logo-pulse {
          opacity: 0.5;
          transform: scale(1.08);
        }

        .nb-logo-wordmark {
          display: flex;
          flex-direction: column;
          line-height: 1;
          gap: 1px;
        }

        .nb-logo-top {
          font-family: var(--serif);
          font-size: 26px; 
          font-weight: 700;
          color: var(--b950);
          letter-spacing: -0.045em;
          line-height: 1;
          transition: color 0.3s ease;
        }
        .nb-logo-top em {
          font-style: italic;
          font-weight: 600;
          color: #0284c7;
        }
        .nb-logo:hover .nb-logo-top { color: var(--b800); }

        .nb-logo-sub {
          font-size: 11px; 
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.18em;
          color: var(--b500);
          opacity: 0.8;
        }

        /* ── NAV LINKS ────────────────────────────────── */
        .nb-nav {
          display: flex;
          align-items: center;
          gap: 40px;
          flex: 1;
          justify-content: center;
        }

        .nb-tab {
          position: relative;
          text-decoration: none;
          font-size: 16px; 
          font-weight: 600;
          color: #4b5563;
          letter-spacing: 0.04em;
          padding: 8px 14px;
          border-radius: 10px;
          transition: color 0.25s ease, background 0.25s ease;
          white-space: nowrap;
        }

        .nb-tab-inner {
          position: relative;
          z-index: 1;
        }

        .nb-tab-bg {
          position: absolute;
          inset: 0;
          border-radius: 10px;
          background: var(--b50);
          opacity: 0;
          transform: scale(0.85);
          transition: opacity 0.25s ease, transform 0.3s var(--spring);
        }

        .nb-tab:hover .nb-tab-bg,
        .nb-tab.active .nb-tab-bg {
          opacity: 1;
          transform: scale(1);
        }

        .nb-tab:hover, .nb-tab.active { color: var(--b700); }

        .nb-tab.active .nb-tab-inner::after {
          content: '';
          position: absolute;
          bottom: -2px; left: 50%; right: 50%;
          height: 2px;
          background: var(--b500);
          border-radius: 2px;
          animation: dotExpand 0.35s var(--expo) forwards;
        }
        @keyframes dotExpand {
          to { left: 0; right: 0; }
        }

        /* ── RIGHT ACTIONS ────────────────────────────── */
        .nb-right {
          display: flex;
          align-items: center;
          gap: 12px;
          flex-shrink: 0;
        }

        /* Sign In */
        .nb-signin {
          display: flex;
          align-items: center;
          gap: 8px;
          background: var(--b800);
          color: white;
          text-decoration: none;
          font-size: 16px; 
          font-weight: 700;
          letter-spacing: 0.02em;
          padding: 11px 24px;
          border-radius: 50px;
          box-shadow: 0 6px 20px -4px rgba(3, 105, 161, 0.45);
          transition: all 0.35s var(--spring);
          position: relative;
          overflow: hidden;
        }
        .nb-signin::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, var(--b600), var(--b800));
          opacity: 0;
          transition: opacity 0.3s ease;
        }
        .nb-signin:hover {
          transform: translateY(-2px) scale(1.03);
          box-shadow: 0 12px 28px -6px rgba(3, 105, 161, 0.55);
        }
        .nb-signin:hover::before { opacity: 1; }
        .nb-signin span, .nb-signin svg { position: relative; z-index: 1; }

        /* Dashboard link */
        .nb-dash-link {
          font-family: var(--serif);
          font-size: 18px; 
          font-weight: 600;
          font-style: italic;
          color: black; 
          text-decoration: none;
          padding: 8px 12px;
          border-radius: 8px;
          transition: all 0.25s ease;
          white-space: nowrap;
        }
        .nb-dash-link:hover {
          background: var(--b50);
          color: black; 
        }

        /* Bell */
        .nb-bell {
          position: relative;
          width: 40px; height: 40px;
          border-radius: 50%;
          background: transparent;
          border: 1.5px solid #e5e7eb;
          display: flex; align-items: center; justify-content: center;
          color: #6b7280;
          cursor: pointer;
          transition: all 0.3s var(--spring);
          flex-shrink: 0;
        }
        .nb-bell:hover {
          border-color: var(--b400);
          color: var(--b600);
          background: var(--b50);
          transform: scale(1.08);
        }
        .nb-bell.ringing { animation: bellRing 0.5s var(--spring); }
        @keyframes bellRing {
          0%  { transform: rotate(0); }
          20% { transform: rotate(18deg) scale(1.1); }
          40% { transform: rotate(-14deg); }
          60% { transform: rotate(10deg); }
          80% { transform: rotate(-6deg); }
          100%{ transform: rotate(0); }
        }

        .nb-badge {
          position: absolute;
          top: -2px; right: -2px;
          min-width: 17px; height: 17px;
          background: #ef4444;
          border-radius: 10px;
          border: 2px solid white;
          font-size: 10px; 
          font-weight: 800;
          color: white;
          display: flex; align-items: center; justify-content: center;
          padding: 0 3px;
          animation: badgePop 0.4s var(--spring);
        }
        @keyframes badgePop {
          0% { transform: scale(0); }
          100% { transform: scale(1); }
        }

        /* Avatar card */
        .nb-user-card {
          display: flex; align-items: center; gap: 10px;
          padding: 5px 14px 5px 5px;
          background: #f9fafb;
          border: 1.5px solid var(--b50);
          border-radius: 100px;
          cursor: default;
          transition: all 0.3s ease;
        }
        .nb-user-card:hover {
          border-color: var(--b300);
          background: var(--b50);
        }

        .nb-avatar {
          width: 32px; height: 32px;
          background: linear-gradient(135deg, var(--b700), var(--b500));
          color: white; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: 14px; 
          font-weight: 800;
          letter-spacing: 0.02em;
          flex-shrink: 0;
        }

        .nb-user-name {
          font-size: 16px; 
          font-weight: 700;
          color: var(--b950);
          max-width: 100px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .nb-logout {
          background: none; border: none;
          color: #9ca3af; cursor: pointer;
          padding: 0; display: flex;
          transition: color 0.2s, transform 0.2s;
        }
        .nb-logout:hover { color: #ef4444; transform: scale(1.15); }

        /* ── NOTIFICATION PANE ────────────────────────── */
        .nb-notif-wrap { position: relative; }

        .nb-notif-pane {
          position: absolute; top: calc(100% + 12px); right: 0;
          width: 340px;
          background: white;
          border-radius: 20px;
          box-shadow: 0 24px 48px -8px rgba(8, 47, 73, 0.18), 0 0 0 1px rgba(56, 189, 248, 0.08);
          overflow: hidden;
          animation: paneIn 0.35s var(--expo) both;
          transform-origin: top right;
        }
        @keyframes paneIn {
          from { opacity: 0; transform: scale(0.92) translateY(-8px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }

        .nb-notif-header {
          padding: 16px 20px;
          background: var(--b50);
          border-bottom: 1px solid rgba(56, 189, 248, 0.10);
          display: flex; justify-content: space-between; align-items: center;
        }

        .nb-notif-title {
          font-family: var(--serif);
          font-size: 19px; 
          font-weight: 700;
          color: var(--b950);
        }

        .nb-notif-all {
          font-size: 13px; 
          font-weight: 700;
          color: var(--b600);
          text-decoration: none;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          padding: 4px 10px;
          background: white;
          border-radius: 20px;
          border: 1px solid var(--b200);
          transition: all 0.2s;
        }
        .nb-notif-all:hover { background: var(--b600); color: white; }

        .nb-notif-body { max-height: 320px; overflow-y: auto; }

        .nb-notif-item {
          padding: 14px 20px;
          border-bottom: 1px solid #f9fafb;
          cursor: pointer;
          transition: background 0.2s;
        }
        .nb-notif-item:hover { background: var(--b50); }
        .nb-notif-item-title { font-weight: 700; font-size: 15px; color: var(--b950); } 
        .nb-notif-item-msg   { font-size: 14px; color: #6b7280; margin-top: 2px; line-height: 1.4; } 

        .nb-notif-empty {
          padding: 48px 20px;
          text-align: center;
          color: #9ca3af;
          font-size: 15px; 
        }
        .nb-notif-empty-icon { font-size: 28px; margin-bottom: 8px; opacity: 0.4; }

        /* ── MOBILE HAMBURGER ─────────────────────────── */
        .nb-burger {
          display: none;
          background: none; border: 1.5px solid #e5e7eb;
          border-radius: 10px;
          width: 40px; height: 40px;
          align-items: center; justify-content: center;
          color: #374151; cursor: pointer;
          transition: all 0.3s var(--spring);
          flex-shrink: 0;
        }
        .nb-burger:hover { border-color: var(--b400); color: var(--b600); background: var(--b50); }

        /* ── MOBILE DRAWER ────────────────────────────── */
        .nb-drawer-overlay {
          display: none;
          position: fixed; inset: 0; z-index: 9998;
          background: rgba(8, 47, 73, 0.35);
          backdrop-filter: blur(4px);
          animation: overlayIn 0.3s ease both;
        }
        @keyframes overlayIn { from { opacity: 0; } to { opacity: 1; } }

        .nb-drawer {
          position: fixed;
          top: 0; right: 0;
          width: min(320px, 90vw);
          height: 100dvh;
          background: white;
          z-index: 9999;
          display: flex; flex-direction: column;
          box-shadow: -12px 0 48px rgba(8, 47, 73, 0.15);
          animation: drawerIn 0.4s var(--expo) both;
        }
        @keyframes drawerIn {
          from { transform: translateX(100%); }
          to   { transform: translateX(0); }
        }

        .nb-drawer-head {
          padding: 20px 24px;
          display: flex; justify-content: space-between; align-items: center;
          border-bottom: 1px solid var(--b50);
        }

        .nb-drawer-close {
          background: none; border: 1.5px solid #e5e7eb;
          border-radius: 8px; width: 36px; height: 36px;
          display: flex; align-items: center; justify-content: center;
          color: #6b7280; cursor: pointer;
          transition: all 0.2s;
        }
        .nb-drawer-close:hover { border-color: #ef4444; color: #ef4444; }

        .nb-drawer-links {
          flex: 1;
          padding: 20px 16px;
          display: flex; flex-direction: column; gap: 4px;
          overflow-y: auto;
        }

        .nb-drawer-link {
          display: flex; align-items: center; justify-content: space-between;
          text-decoration: none;
          font-size: 18px; 
          font-weight: 600;
          color: #374151;
          padding: 14px 16px;
          border-radius: 12px;
          transition: all 0.2s;
        }
        .nb-drawer-link:hover, .nb-drawer-link.active {
          background: var(--b50);
          color: var(--b700);
        }
        .nb-drawer-link.active { color: var(--b800); }

        .nb-drawer-footer {
          padding: 20px 24px;
          border-top: 1px solid #f3f4f6;
        }

        .nb-drawer-signin {
          display: flex; align-items: center; justify-content: center; gap: 8px;
          background: var(--b800);
          color: white;
          text-decoration: none;
          font-size: 18px; 
          font-weight: 700;
          padding: 14px;
          border-radius: 14px;
          box-shadow: 0 8px 24px -6px rgba(3, 105, 161, 0.45);
          transition: all 0.3s var(--spring);
        }
        .nb-drawer-signin:hover { background: var(--b950); transform: scale(1.02); }

        .nb-drawer-user {
          display: flex; align-items: center; gap: 12px;
          padding: 12px 16px;
          background: var(--b50);
          border-radius: 14px;
          border: 1px solid var(--b200);
        }

        .nb-drawer-avatar {
          width: 40px; height: 40px;
          background: linear-gradient(135deg, var(--b700), var(--b500));
          color: white; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: 15px; 
          font-weight: 800; flex-shrink: 0;
        }

        .nb-drawer-user-info { flex: 1; min-width: 0; }
        .nb-drawer-user-name { font-size: 16px; font-weight: 700; color: var(--b950); }
        .nb-drawer-user-role {
          font-size: 13px; color: var(--b600);
          text-transform: capitalize;
          font-weight: 600;
        }

        .nb-drawer-logout {
          background: white; border: 1.5px solid #fca5a5;
          border-radius: 8px; padding: 8px;
          color: #ef4444; cursor: pointer;
          display: flex; align-items: center;
          transition: all 0.2s;
        }
        .nb-drawer-logout:hover { background: #fef2f2; }

        /* ── RESPONSIVE ───────────────────────────────── */
        @media (max-width: 900px) {
          .nb-nav { display: none; }
          .nb-dash-link { display: none; }
          .nb-burger { display: flex; }

          .nb-right { gap: 8px; }
          .nb-signin { padding: 10px 18px; font-size: 14px; } 
        }

        @media (max-width: 520px) {
          .nb-container { padding: 0 16px; height: 64px; }
          .nb-logo-top { font-size: 22px; } 
          .nb-logo-mark { width: 36px; height: 36px; }
          .nb-logo-ring { border-radius: 10px; }
          .nb-signin { display: none; }
          .nb-bell { display: none; } 
          .nb-user-card { display: none; } 
        }

        @media (min-width: 901px) {
          .nb-drawer-overlay { display: none !important; }
        }
      `}</style>

      {/* GLASS BAR */}
      <nav className={`nb-root ${scrolled ? "scrolled" : ""}`}>
        <div className="nb-glass">
          <div className="nb-container">

            {/* LOGO */}
            <Link to="/" className="nb-logo">
              <div className="nb-logo-mark">
                <div className="nb-logo-pulse" />
                <div className="nb-logo-ring">
                  <Activity size={20} color="white" strokeWidth={2.5} />
                </div>
              </div>
              <div className="nb-logo-wordmark">
                <div className="nb-logo-top">Health<em>Connect</em></div>
                <div className="nb-logo-sub">Medical Platform</div>
              </div>
            </Link>

            {/* CENTER NAV */}
            <nav className="nb-nav" aria-label="Main navigation">
              {navLinks.map(({ to, label }) => (
                <Link
                  key={to}
                  to={to}
                  className={`nb-tab ${location.pathname === to ? "active" : ""}`}
                >
                  <div className="nb-tab-bg" />
                  <span className="nb-tab-inner">{label}</span>
                </Link>
              ))}
            </nav>

            {/* RIGHT */}
            <div className="nb-right">
              {!loading && user ? (
                <>
                  <Link to={dashboardPath} className="nb-dash-link">My Dashboard</Link>

                  {/* Bell */}
                  <div className="nb-notif-wrap" ref={notifRef}>
                    <button
                      className={`nb-bell ${unreadCount > 0 ? "ringing" : ""}`}
                      onClick={() => setNotifOpen(!notifOpen)}
                      aria-label="Notifications"
                    >
                      <Bell size={18} />
                      {unreadCount > 0 && (
                        <span className="nb-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>
                      )}
                    </button>

                    {notifOpen && (
                      <div className="nb-notif-pane">
                        <div className="nb-notif-header">
                          <span className="nb-notif-title">Activity</span>
                          <Link to="/notifications" className="nb-notif-all" onClick={() => setNotifOpen(false)}>See all</Link>
                        </div>
                        <div className="nb-notif-body">
                          {latestNotifications.length === 0 ? (
                            <div className="nb-notif-empty">
                              <div className="nb-notif-empty-icon">🔔</div>
                              You're all caught up!
                            </div>
                          ) : (
                            latestNotifications.map(n => (
                              <div key={n.id} className="nb-notif-item"
                                onClick={() => { setNotifOpen(false); navigate("/notifications"); }}>
                                <div className="nb-notif-item-title">{n.title}</div>
                                <div className="nb-notif-item-msg">{n.message}</div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* User Card */}
                  <div className="nb-user-card">
                    <div className="nb-avatar">{initials}</div>
                    <span className="nb-user-name">{profile?.full_name?.split(" ")[0]}</span>
                    <button className="nb-logout" onClick={handleLogout} aria-label="Log out"><LogOut size={14} /></button>
                  </div>
                </>
              ) : !loading && (
                <Link to="/login" className="nb-signin">
                  <Sparkles size={14} fill="white" />
                  <span>Sign In</span>
                </Link>
              )}

              {/* Hamburger */}
              <button className="nb-burger" onClick={() => setMobileOpen(true)} aria-label="Open menu">
                <Menu size={20} />
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* MOBILE DRAWER */}
      {mobileOpen && (
        <>
          <div
            className="nb-drawer-overlay"
            style={{ display: "block" }}
            onClick={() => setMobileOpen(false)}
          />
          <aside className="nb-drawer">
            <div className="nb-drawer-head">
              <Link to="/" className="nb-logo" onClick={() => setMobileOpen(false)}>
                <div className="nb-logo-mark" style={{ width: 36, height: 36 }}>
                  <div className="nb-logo-ring" style={{ borderRadius: 10 }}>
                    <Activity size={18} color="white" strokeWidth={2.5} />
                  </div>
                </div>
                <div className="nb-logo-wordmark">
                  <div className="nb-logo-top" style={{ fontSize: 22 }}>Health<em>Connect</em></div>
                </div>
              </Link>
              <button className="nb-drawer-close" onClick={() => setMobileOpen(false)}><X size={16} /></button>
            </div>

            <div className="nb-drawer-links">
              {navLinks.map(({ to, label }) => (
                <Link
                  key={to}
                  to={to}
                  className={`nb-drawer-link ${location.pathname === to ? "active" : ""}`}
                >
                  {label}
                  <ChevronRight size={16} opacity={0.4} />
                </Link>
              ))}
              {user && (
                <Link to={dashboardPath} className="nb-drawer-link">
                  My Dashboard
                  <ChevronRight size={16} opacity={0.4} />
                </Link>
              )}
            </div>

            <div className="nb-drawer-footer">
              {user ? (
                <div className="nb-drawer-user">
                  <div className="nb-drawer-avatar">{initials}</div>
                  <div className="nb-drawer-user-info">
                    <div className="nb-drawer-user-name">{profile?.full_name}</div>
                    <div className="nb-drawer-user-role">{profile?.role}</div>
                  </div>
                  <button className="nb-drawer-logout" onClick={handleLogout} aria-label="Log out"><LogOut size={16} /></button>
                </div>
              ) : (
                <Link to="/login" className="nb-drawer-signin">
                  <Sparkles size={16} fill="white" />
                  Sign In to HealthConnect
                </Link>
              )}
            </div>
          </aside>
        </>
      )}
    </>
  );
}