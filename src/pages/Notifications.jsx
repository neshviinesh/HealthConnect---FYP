import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";

export default function Notifications() {
  const { user, profile } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const isDoctor = profile?.role === "doctor";

  useEffect(() => {
    async function loadNotifications() {
      if (!user) return;
      setLoading(true);

      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error loading notifications:", error.message);
      } else {
        setNotifications(data || []);
      }

      setLoading(false);
    }

    loadNotifications();
  }, [user]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  async function markAsRead(notificationId) {
    const target = notifications.find((n) => n.id === notificationId);
    if (!target || target.is_read) return;

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notificationId);

    if (!error) {
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === notificationId ? { ...n, is_read: true } : n
        )
      );
    }
  }

  async function markAllAsRead() {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (!unreadIds.length) return;

    setMarkingAll(true);

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .in("id", unreadIds);

    if (error) {
      console.error("Error marking all as read:", error.message);
    } else {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    }

    setMarkingAll(false);
  }

  function getNotificationLink(notification) {
    if (!notification.related_appointment_id) return "/";
    if (isDoctor) {
      return `/appointments/doctor/${notification.related_appointment_id}`;
    }
    return `/appointments/patient/${notification.related_appointment_id}`;
  }

  function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function getRelativeTime(dateString) {
    const now = new Date();
    const date = new Date(dateString);
    const diffMs = now - date;
    const diffMinutes = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMinutes < 1) return "Just now";
    if (diffMinutes < 60) return `${diffMinutes} min ago`;
    if (diffHours < 24) return `${diffHours} hr ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;

    return formatDate(dateString);
  }

  function getNotificationCategory(notification) {
    const text = `${notification.title || ""} ${notification.message || ""}`.toLowerCase();

    if (text.includes("cancel") || text.includes("declined") || text.includes("rejected")) {
      return { label: "Important", type: "danger" };
    }
    if (text.includes("complete") || text.includes("confirmed") || text.includes("approved")) {
      return { label: "Update", type: "success" };
    }
    if (text.includes("appointment") || text.includes("reschedule")) {
      return { label: "Appointment", type: "info" };
    }
    return { label: "Notice", type: "neutral" };
  }

  const name = profile?.full_name?.trim() || (isDoctor ? "Doctor" : "Patient");
  const initials = name.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --b950: #082f49; --b900: #0c4a6e; --b800: #075985; --b700: #0369a1;
          --b600: #0284c7; --b500: #0ea5e9; --b400: #38bdf8; --b300: #7dd3fc;
          --b200: #bae6fd; --b100: #e0f2fe; --b50:  #f0f9ff; --white: #ffffff;
          --sans: 'DM Sans', sans-serif; --serif: 'Fraunces', serif;
          --ease: cubic-bezier(0.16, 1, 0.3, 1);
        }

        .pd-layout { display: flex; min-height: 100vh; font-family: var(--sans); background: #f8fafc; color: var(--b950); }

        /* ════ SIDEBAR ════ */
        .pd-sidebar { width: 260px; min-width: 260px; background: var(--white); border-right: 1px solid #e2e8f0; display: flex; flex-direction: column; padding: 32px 20px; position: sticky; top: 0; height: 100vh; overflow-y: auto; flex-shrink: 0; z-index: 10; }
        .pd-sidebar-profile { display: flex; flex-direction: column; align-items: center; text-align: center; margin-bottom: 32px; }
        .pd-sidebar-avatar { width: 88px; height: 88px; border-radius: 24px; background: var(--b50); border: 2px solid var(--b200); color: var(--b700); display: flex; align-items: center; justify-content: center; font-size: 32px; font-weight: 700; margin-bottom: 16px; overflow: hidden; box-shadow: 0 8px 24px rgba(14,165,233,0.12); }
        .pd-sidebar-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .pd-sidebar-name { font-size: 16px; font-weight: 700; color: var(--b950); margin-bottom: 4px; }
        .pd-sidebar-spec { font-size: 12.5px; color: var(--b600); font-weight: 600; margin-bottom: 4px; }
        .pd-sidebar-clinic { font-size: 12px; color: #64748b; }

        .pd-nav-section { margin-bottom: 28px; }
        .pd-nav-label { font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.1em; padding: 0 12px; margin-bottom: 8px; display: block; }
        .pd-nav-item { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 12px; font-size: 14.5px; font-weight: 600; color: #475569; text-decoration: none; cursor: pointer; transition: all 0.2s; position: relative; margin-bottom: 4px; border: none; background: none; width: 100%; text-align: left; font-family: var(--sans); }
        .pd-nav-item:hover { background: var(--b50); color: var(--b900); }
        .pd-nav-item.active { background: var(--b800); color: #fff; box-shadow: 0 4px 12px rgba(7,89,133,0.25); }
        .pd-nav-icon { display: flex; align-items: center; justify-content: center; width: 20px; }

        .pd-promo { margin-top: auto; background: var(--b950); border-radius: 20px; padding: 24px 20px; position: relative; overflow: hidden; text-align: center; }
        .pd-promo::after { content: ''; position: absolute; width: 120px; height: 120px; border-radius: 50%; background: radial-gradient(circle, var(--b800) 0%, transparent 70%); bottom: -40px; right: -40px; pointer-events: none; }
        .pd-promo-title { font-family: var(--serif); font-size: 20px; color: #fff; line-height: 1.2; margin-bottom: 6px; position: relative; z-index: 2; }
        .pd-promo-title em { font-style: italic; color: var(--b400); }
        .pd-promo-sub { font-size: 12.5px; color: #94a3b8; margin-bottom: 16px; position: relative; z-index: 2; }
        .pd-promo-btn { display: block; background: var(--b600); color: #fff; border: none; border-radius: 10px; padding: 10px; font-size: 13.5px; font-weight: 700; cursor: pointer; text-decoration: none; box-shadow: 0 4px 12px rgba(2,132,199,0.3); transition: background 0.2s; position: relative; z-index: 2; }
        .pd-promo-btn:hover { background: var(--b500); }

        /* ════ MOBILE ════ */
        .pd-mobile-nav { display: none; position: fixed; bottom: 0; left: 0; right: 0; background: #fff; border-top: 1px solid #e2e8f0; padding: 8px 0 max(8px, env(safe-area-inset-bottom)); z-index: 100; box-shadow: 0 -4px 24px rgba(8,47,73,0.08); }
        .pd-mobile-nav-inner { display: flex; justify-content: space-around; align-items: center; }
        .pd-mobile-nav-item { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px 12px; text-decoration: none; cursor: pointer; border: none; background: none; font-family: var(--sans); color: #64748b; position: relative; transition: color .15s; min-width: 56px; }
        .pd-mobile-nav-item.active { color: var(--b800); }
        .pd-mobile-nav-item.active .pd-mobile-nav-icon { background: var(--b50); color: var(--b700); border-radius: 12px; padding: 6px 16px; }
        .pd-mobile-nav-icon { display: flex; align-items: center; justify-content: center; padding: 6px 16px; }
        .pd-mobile-nav-label { font-size: 10px; font-weight: 700; }
        .pd-mobile-header { display: none; background: #fff; border-bottom: 1px solid #e2e8f0; padding: 12px 20px; position: sticky; top: 0; z-index: 50; align-items: center; justify-content: space-between; box-shadow: 0 2px 12px rgba(8,47,73,0.03); }
        .pd-mobile-header-left { display: flex; align-items: center; gap: 12px; }
        .pd-mobile-avatar { width: 40px; height: 40px; border-radius: 12px; background: var(--b50); border: 1px solid var(--b200); display: flex; align-items: center; justify-content: center; color: var(--b700); font-size: 16px; font-weight: 700; overflow: hidden; flex-shrink: 0; }
        .pd-mobile-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .pd-mobile-header-name { font-size: 15px; font-weight: 700; color: var(--b950); }
        .pd-mobile-header-role { font-size: 12px; color: #64748b; font-weight: 500;}

        /* ════ MAIN CONTENT ════ */
        .pd-main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
        .pd-content { padding: 40px; flex: 1; overflow-y: auto; animation: fadeUp 0.5s var(--ease) both; max-width: 1200px; margin: 0 auto; width: 100%; }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* ── HERO BANNER ── */
        .pd-hero { background: linear-gradient(135deg, var(--b950) 0%, var(--b800) 100%); border-radius: 28px; padding: 40px; margin-bottom: 32px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 20px; box-shadow: 0 16px 40px -12px rgba(8,47,73,0.3); position: relative; overflow: hidden; }
        .pd-hero::after { content: ''; position: absolute; width: 300px; height: 300px; border-radius: 50%; background: radial-gradient(circle, var(--b600) 0%, transparent 70%); top: -100px; right: -50px; pointer-events: none; opacity: 0.4; }
        .pd-hero-title-wrap { position: relative; z-index: 2; }
        .pd-hero-eyebrow { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--b200); margin-bottom: 8px; }
        .pd-hero-eyebrow-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--b400); display: inline-block; }
        .pd-hero-title { font-family: var(--serif); font-size: 40px; color: #fff; font-weight: 400; line-height: 1.1; margin: 0; letter-spacing: -0.02em;}
        .pd-hero-title em { font-style: italic; color: var(--b400); }
        .pd-hero-sub { font-size: 15px; color: var(--b100); max-width: 480px; line-height: 1.5; margin-top: 8px;}
        
        /* Dashboard Stats inside Hero */
        .pd-hero-stats { display: flex; gap: 16px; position: relative; z-index: 2; }
        .pd-stat-box { background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); padding: 12px 20px; border-radius: 16px; backdrop-filter: blur(4px); text-align: center;}
        .pd-stat-label { font-size: 11px; font-weight: 700; color: var(--b200); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
        .pd-stat-val { font-family: var(--serif); font-size: 28px; color: #fff; line-height: 1; }
        .pd-stat-box.highlight { background: rgba(239,68,68,0.15); border-color: rgba(248,113,113,0.3); }
        .pd-stat-box.highlight .pd-stat-label { color: #fca5a5; }

        /* ── TOP CONTROLS ── */
        .pd-controls { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; flex-wrap: wrap; gap: 16px; }
        .pd-controls-title { font-size: 18px; font-weight: 700; color: var(--b950); margin: 0; }
        .pd-controls-sub { font-size: 14px; color: #64748b; margin: 4px 0 0; }
        .pd-btn-read { display: inline-flex; align-items: center; gap: 8px; background: #fff; border: 1.5px solid #e2e8f0; border-radius: 50px; padding: 10px 20px; font-size: 13.5px; font-weight: 700; color: var(--b950); cursor: pointer; transition: all 0.2s; font-family: var(--sans); }
        .pd-btn-read:hover:not(:disabled) { border-color: var(--b400); color: var(--b700); background: var(--b50); }
        .pd-btn-read:disabled { opacity: 0.5; cursor: not-allowed; }

        /* ── NOTIFICATION LIST ── */
        .pd-notif-list { display: flex; flex-direction: column; gap: 16px; }
        .pd-notif-card { 
          background: #fff; border-radius: 20px; padding: 24px; border: 1px solid #e2e8f0; 
          box-shadow: 0 4px 12px rgba(8,47,73,0.02); display: flex; align-items: flex-start; justify-content: space-between; gap: 20px;
          transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s; text-decoration: none; animation: fadeUp 0.4s ease both;
        }
        .pd-notif-card:hover { transform: translateY(-2px); box-shadow: 0 12px 24px -8px rgba(8,47,73,0.08); }
        
        .pd-notif-card.unread { background: #f8fafc; border-color: var(--b300); }
        .pd-notif-card.unread:hover { border-color: var(--b500); }

        .pd-notif-content { flex: 1; }
        
        /* Category Badges */
        .pd-badge-wrap { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
        .pd-new-pill { background: #ef4444; color: #fff; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; padding: 4px 10px; border-radius: 50px; box-shadow: 0 4px 10px rgba(239,68,68,0.4); }
        .pd-cat-pill { padding: 4px 12px; border-radius: 50px; font-size: 11.5px; font-weight: 700; border: 1px solid; display: inline-block;}
        
        .pd-cat-danger { background: #fef2f2; color: #dc2626; border-color: #fecaca; }
        .pd-cat-success { background: #f0fdf4; color: #16a34a; border-color: #bbf7d0; }
        .pd-cat-info { background: var(--b50); color: var(--b700); border-color: var(--b200); }
        .pd-cat-neutral { background: #f8fafc; color: #64748b; border-color: #e2e8f0; }

        .pd-notif-title { font-family: var(--sans); font-size: 16px; font-weight: 700; color: var(--b950); margin: 0 0 6px; }
        .pd-notif-desc { font-size: 14.5px; color: #475569; margin: 0 0 12px; line-height: 1.5; }
        .pd-notif-time { font-size: 13px; font-weight: 600; color: var(--b600); display: flex; align-items: center; gap: 8px; }
        .pd-notif-time span { color: #94a3b8; font-weight: 500; }

        .pd-notif-actions { display: flex; flex-direction: column; gap: 10px; align-items: flex-end; flex-shrink: 0; }
        .pd-notif-btn { background: var(--b800); color: #fff; padding: 10px 20px; border-radius: 50px; font-size: 13.5px; font-weight: 700; transition: background 0.2s; white-space: nowrap; border: none; cursor: pointer; }
        .pd-notif-card:hover .pd-notif-btn { background: var(--b900); }
        .pd-mark-btn { background: none; border: none; color: #64748b; font-size: 12.5px; font-weight: 600; cursor: pointer; text-decoration: underline; font-family: var(--sans); }
        .pd-mark-btn:hover { color: var(--b700); }

        /* Loading & Empty */
        .pd-loading { padding: 60px 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; color: #64748b; font-size: 15px; font-weight: 500; }
        .pd-spinner { width: 32px; height: 32px; border: 3px solid var(--b200); border-top-color: var(--b600); border-radius: 50%; animation: spin 0.8s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }

        .pd-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 80px 20px; text-align: center; background: #fff; border: 1px dashed var(--b300); border-radius: 24px; }
        .pd-empty-title { font-family: var(--serif); font-size: 24px; color: var(--b950); margin: 0; }
        .pd-empty-sub { font-size: 15px; color: #64748b; max-width: 400px; line-height: 1.5; margin: 0;}

        /* Responsive */
        @media (max-width: 768px) {
          .pd-sidebar       { display: none; }
          .pd-mobile-nav    { display: block; }
          .pd-mobile-header { display: flex; }
          .pd-layout        { flex-direction: column; }
          .pd-main          { padding-bottom: 80px; }
          .pd-content       { padding: 20px; }

          .pd-hero { padding: 28px 24px; flex-direction: column; align-items: flex-start; gap: 24px; }
          .pd-hero-title { font-size: 32px; }
          .pd-hero-stats { width: 100%; justify-content: space-between; }
          .pd-stat-box { flex: 1; padding: 12px; }
          
          .pd-controls { flex-direction: column; align-items: flex-start; }
          .pd-notif-card { flex-direction: column; gap: 16px; padding: 20px; }
          .pd-notif-actions { width: 100%; flex-direction: row-reverse; justify-content: space-between; align-items: center; }
        }
      `}</style>

      <div className="pd-layout">
        
        {/* ════ DESKTOP SIDEBAR ════ */}
        <aside className="pd-sidebar">
          <div className="pd-sidebar-profile">
            <div className="pd-sidebar-avatar">
              {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : initials}
            </div>
            <div>
              <div className="pd-sidebar-name">{name}</div>
              <div className="pd-sidebar-spec">{isDoctor ? "Provider Portal" : "Patient Portal"}</div>
              <div className="pd-sidebar-clinic">{profile?.phone_number || "No phone added"}</div>
            </div>
          </div>

          <div className="pd-nav-section">
            <span className="pd-nav-label">Menu</span>
            {isDoctor ? (
              <>
                <Link to="/dashboard/doctor" className="pd-nav-item">
                  <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></div>
                  Dashboard
                </Link>
                <Link to="/appointments/doctor" className="pd-nav-item">
                  <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
                  Appointments
                </Link>
                <Link to="/doctor/availability" className="pd-nav-item">
                  <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
                  Availability
                </Link>
                <Link to="/profile/doctor" className="pd-nav-item">
                  <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                  My Profile
                </Link>
                <Link to="/doctor/analytics" className="pd-nav-item">
                  <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg></div>
                  Analytics
                </Link>
              </>
            ) : (
              <>
                <Link to="/dashboard/patient" className="pd-nav-item">
                  <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></div>
                  Dashboard
                </Link>
                <Link to="/appointments/patient" className="pd-nav-item">
                  <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
                  My Appointments
                </Link>
                <Link to="/doctors" className="pd-nav-item">
                  <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg></div>
                  Find a Doctor
                </Link>
                <Link to="/profile/patient" className="pd-nav-item">
                  <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                  My Profile
                </Link>
              </>
            )}
          </div>

        </aside>

        {/* ════ MAIN CONTENT ════ */}
        <div className="pd-main">
          
          {/* Mobile Header */}
          <header className="pd-mobile-header">
            <div className="pd-mobile-header-left">
              <div className="pd-mobile-avatar">
                {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : initials}
              </div>
              <div>
                <div className="pd-mobile-header-name">{name}</div>
                <div className="pd-mobile-header-role">{isDoctor ? "Provider Portal" : "Patient Portal"}</div>
              </div>
            </div>
          </header>

          <div className="pd-content">
            
            {/* Hero Banner */}
            <div className="pd-hero">
              <div className="pd-hero-title-wrap">
                <div className="pd-hero-eyebrow">
                  <span className="pd-hero-eyebrow-dot" /> Notification Center
                </div>
                <h1 className="pd-hero-title">Stay on top of every <em>update</em></h1>
                <p className="pd-hero-sub">View appointment changes, confirmations, and important activity in one clean place.</p>
              </div>

              <div className="pd-hero-stats">
                <div className="pd-stat-box">
                  <div className="pd-stat-label">Total</div>
                  <div className="pd-stat-val">{notifications.length}</div>
                </div>
                <div className={`pd-stat-box ${unreadCount > 0 ? 'highlight' : ''}`}>
                  <div className="pd-stat-label">Unread</div>
                  <div className="pd-stat-val">{unreadCount}</div>
                </div>
              </div>
            </div>

            {/* Controls */}
            <div className="pd-controls">
              <div>
                <h2 className="pd-controls-title">Your Notifications</h2>
                <p className="pd-controls-sub">
                  {unreadCount > 0 ? `You have ${unreadCount} unread notification${unreadCount > 1 ? "s" : ""}.` : "You're all caught up."}
                </p>
              </div>
              <button onClick={markAllAsRead} disabled={unreadCount === 0 || markingAll} className="pd-btn-read">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                {markingAll ? "Marking..." : "Mark all as read"}
              </button>
            </div>

            {/* List */}
            <div className="pd-notif-list">
              {loading ? (
                <div className="pd-loading">
                  <div className="pd-spinner" />
                  Loading notifications...
                </div>
              ) : notifications.length === 0 ? (
                <div className="pd-empty">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--b300)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                  <p className="pd-empty-title">No notifications yet</p>
                  <p className="pd-empty-sub">When there are appointment updates, reminders, or changes, they’ll appear here.</p>
                </div>
              ) : (
                notifications.map((notification, index) => {
                  const category = getNotificationCategory(notification);
                  return (
                    <div
                      key={notification.id}
                      className={`pd-notif-card ${!notification.is_read ? "unread" : ""}`}
                      style={{ animationDelay: `${index * 0.05}s` }}
                    >
                      <div className="pd-notif-content">
                        <div className="pd-badge-wrap">
                          {!notification.is_read && <span className="pd-new-pill">New</span>}
                          <span className={`pd-cat-pill pd-cat-${category.type}`}>{category.label}</span>
                        </div>
                        <h3 className="pd-notif-title">{notification.title}</h3>
                        <p className="pd-notif-desc">{notification.message}</p>
                        <div className="pd-notif-time">
                          {getRelativeTime(notification.created_at)}
                          <span>• {formatDate(notification.created_at)}</span>
                        </div>
                      </div>

                      <div className="pd-notif-actions">
                        <Link 
                          to={getNotificationLink(notification)} 
                          onClick={() => markAsRead(notification.id)}
                          className="pd-notif-btn"
                        >
                          View Details
                        </Link>
                        {!notification.is_read && (
                          <button onClick={() => markAsRead(notification.id)} className="pd-mark-btn">Mark as read</button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          </div>
        </div>

        {/* ════ MOBILE BOTTOM NAV ════ */}
        <nav className="pd-mobile-nav">
          <div className="pd-mobile-nav-inner">
            <Link to={`/dashboard/${isDoctor ? 'doctor' : 'patient'}`} className="pd-mobile-nav-item">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></div>
              <span className="pd-mobile-nav-label">Home</span>
            </Link>
            <Link to={`/appointments/${isDoctor ? 'doctor' : 'patient'}`} className="pd-mobile-nav-item">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
              <span className="pd-mobile-nav-label">Appts</span>
            </Link>
            <Link to="/notifications" className="pd-mobile-nav-item active">
              <div className="pd-mobile-nav-icon" style={{position:'relative'}}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                {unreadCount > 0 && <span style={{position:'absolute', top:-2, right:-4, width:8, height:8, background:'#ef4444', borderRadius:'50%'}}/>}
              </div>
              <span className="pd-mobile-nav-label">Alerts</span>
            </Link>
            <Link to={`/profile/${isDoctor ? 'doctor' : 'patient'}`} className="pd-mobile-nav-item">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
              <span className="pd-mobile-nav-label">Profile</span>
            </Link>
          </div>
        </nav>

      </div>
    </>
  );
}