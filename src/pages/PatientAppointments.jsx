import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { requestFirebaseToken } from "../lib/firebase";

const badgeClass = s => ({
  pending: "badge-pending", confirmed: "badge-progress",
  completed: "badge-completed", rejected: "badge-rejected",
  cancelled: "badge-rejected",
}[s] || "badge-pending");

export default function PatientAppointments() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  // ── Notifications & Toast State ──
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [isTogglingAlerts, setIsTogglingAlerts] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // ADD THESE THREE LINES:
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [isTogglingEmail, setIsTogglingEmail] = useState(false);


  // Helper function to trigger the bottom toast
  function showToast(msg) {
    setToastMessage(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  }

  async function handleToggleNotifications() {
    setIsTogglingAlerts(true);
    try {
      if (notificationsEnabled) {
        const { error } = await supabase.from('profiles').update({ fcm_token: null }).eq('id', user.id);
        if (error) throw error;
        setNotificationsEnabled(false);
        showToast("Push notifications disabled.");
      } else {
        const token = await requestFirebaseToken();
        if (token) {
          const { error } = await supabase.from('profiles').update({ fcm_token: token }).eq('id', user.id);
          if (error) throw error;
          setNotificationsEnabled(true);
          showToast("Alerts enabled on this device.");
        }
      }
    } catch (e) {
      console.error("Error toggling notifications:", e);
      alert("Failed to update notification settings.");
    } finally {
      setIsTogglingAlerts(false);
    }
  }

  async function handleToggleEmail() {
    setIsTogglingEmail(true);
    try {
      const newVal = !emailEnabled;
      const { error } = await supabase.from('profiles').update({ email_alerts: newVal }).eq('id', user.id);
      if (error) throw error;
      
      setEmailEnabled(newVal);
      showToast(newVal ? "Email notifications enabled ✉️" : "Email notifications disabled 🔕");
    } catch (e) {
      console.error("Error toggling email:", e);
      showToast("Failed to update email settings.");
    } finally {
      setIsTogglingEmail(false);
    }
  }

 useEffect(() => {
    async function loadData() {
      if (!user) return;
      setLoading(true);

      // Fetch FCM Token AND Email Status
      const { data: profData } = await supabase
        .from("profiles")
        .select("fcm_token, email_alerts") // <-- Added email_alerts here
        .eq("id", user.id)
        .single();
      
      if (profData) {
        setNotificationsEnabled(!!profData.fcm_token);
        setEmailEnabled(profData.email_alerts !== false); // <-- Added this line
      }

      // Fetch Appointments (Unchanged)
      const { data, error } = await supabase
        .from("appointments")
        .select("*")
        .eq("patient_id", user.id)
        .order("appointment_time", { ascending: true });

      if (!error) {
        const enriched = await Promise.all(
          (data || []).map(async (appt) => {
            const { data: doc } = await supabase
              .from("profiles")
              .select("full_name, specialization, clinic_name")
              .eq("id", appt.doctor_id)
              .single();
            return {
              ...appt,
              doctor_name: doc?.full_name || "Unknown Doctor",
              doctor_specialization: doc?.specialization || "-",
              doctor_clinic: doc?.clinic_name || "-",
            };
          })
        );
        setAppointments(enriched);
      }
      setLoading(false);
    }
    loadData();
  }, [user]);

  const filters = ["all", "pending", "confirmed", "completed", "rejected", "cancelled"];
  const filtered = filter === "all" ? appointments : appointments.filter(a => a.status === filter);
  const upcoming = appointments.filter(a => ["pending","confirmed"].includes(a.status)).length;

  const name = profile?.full_name?.trim() || "Patient";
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

        .pd-layout { 
          display: flex; min-height: 100vh; font-family: var(--sans); 
          background: #f8fafc; color: var(--b950); 
        }

        /* ════ SIDEBAR ════ */
        .pd-sidebar {
          width: 260px; min-width: 260px; background: var(--white); 
          border-right: 1px solid #e2e8f0; display: flex; flex-direction: column; 
          padding: 32px 20px; position: sticky; top: 0; height: 100vh; overflow-y: auto; flex-shrink: 0;
          z-index: 10;
        }

        .pd-sidebar-profile { display: flex; flex-direction: column; align-items: center; text-align: center; margin-bottom: 32px; }
        .pd-sidebar-avatar {
          width: 88px; height: 88px; border-radius: 24px;
          background: var(--b50); border: 2px solid var(--b200); color: var(--b700);
          display: flex; align-items: center; justify-content: center;
          font-size: 32px; font-weight: 700; margin-bottom: 16px; overflow: hidden;
          box-shadow: 0 8px 24px rgba(14,165,233,0.12); 
        }
        .pd-sidebar-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .pd-sidebar-name { font-size: 16px; font-weight: 700; color: var(--b950); margin-bottom: 4px; }
        .pd-sidebar-spec { font-size: 12.5px; color: var(--b600); font-weight: 600; margin-bottom: 4px; }
        .pd-sidebar-clinic { font-size: 12px; color: #64748b; }

        .pd-nav-section { margin-bottom: 28px; }
        .pd-nav-label {
          font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; 
          letter-spacing: 0.1em; padding: 0 12px; margin-bottom: 8px; display: block;
        }
        .pd-nav-item {
          display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 12px;
          font-size: 14.5px; font-weight: 600; color: #475569; text-decoration: none; cursor: pointer;
          transition: all 0.2s; position: relative; margin-bottom: 4px; border: none; background: none; 
          width: 100%; text-align: left; font-family: var(--sans);
        }
        .pd-nav-item:hover { background: var(--b50); color: var(--b900); }
        .pd-nav-item.active { background: var(--b800); color: #fff; box-shadow: 0 4px 12px rgba(7,89,133,0.25); }
        .pd-nav-badge {
          margin-left: auto; background: #ef4444; color: #fff; font-size: 11px; 
          font-weight: 700; padding: 2px 8px; border-radius: 999px;
        }
        .pd-nav-icon { display: flex; align-items: center; justify-content: center; width: 20px; }
        
        /* ---- Custom Toggle Switches ---- */
        .pd-toggle-wrapper { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 10px 14px; border-radius: 12px; margin-bottom: 4px; transition: all 0.2s; cursor: pointer; }
        .pd-toggle-wrapper:hover { background: var(--b50); }
        .pd-toggle-label-group { display: flex; align-items: center; gap: 12px; font-size: 14.5px; font-weight: 600; color: #475569; }
        
        .pd-switch { position: relative; display: inline-block; width: 44px; height: 24px; flex-shrink: 0; }
        .pd-switch input { opacity: 0; width: 0; height: 0; }
        .pd-slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: #cbd5e1; transition: .3s; border-radius: 24px; }
        .pd-slider:before { position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px; background-color: white; transition: .3s; border-radius: 50%; box-shadow: 0 2px 4px rgba(0,0,0,0.2); }
        
        /* Green color when active, with disabled states */
        .pd-switch input:checked + .pd-slider { background-color: #10b981; } 
        .pd-switch input:focus + .pd-slider { box-shadow: 0 0 1px #10b981; }
        .pd-switch input:checked + .pd-slider:before { transform: translateX(20px); }
        .pd-switch input:disabled + .pd-slider { opacity: 0.5; cursor: not-allowed; }

        .pd-promo {
          margin-top: auto; background: var(--b950); border-radius: 20px; padding: 24px 20px; 
          position: relative; overflow: hidden; text-align: center;
        }
        .pd-promo::after {
          content: ''; position: absolute; width: 120px; height: 120px; border-radius: 50%;
          background: radial-gradient(circle, var(--b800) 0%, transparent 70%); bottom: -40px; right: -40px; pointer-events: none;
        }
        .pd-promo-title { font-family: var(--serif); font-size: 20px; color: #fff; line-height: 1.2; margin-bottom: 6px; position: relative; z-index: 2; }
        .pd-promo-title em { font-style: italic; color: var(--b400); }
        .pd-promo-sub { font-size: 12.5px; color: #94a3b8; margin-bottom: 16px; position: relative; z-index: 2; }
        .pd-promo-btn {
          display: block; background: var(--b600); color: #fff; border: none; border-radius: 10px;
          padding: 10px; font-size: 13.5px; font-weight: 700; cursor: pointer; text-decoration: none;
          box-shadow: 0 4px 12px rgba(2,132,199,0.3); transition: background 0.2s; position: relative; z-index: 2;
        }
        .pd-promo-btn:hover { background: var(--b500); }

        /* ════ MOBILE BOTTOM NAV ════ */
        .pd-mobile-nav {
          display: none; position: fixed; bottom: 0; left: 0; right: 0; background: #fff;
          border-top: 1px solid #e2e8f0; padding: 8px 0 max(8px, env(safe-area-inset-bottom));
          z-index: 100; box-shadow: 0 -4px 24px rgba(8,47,73,0.08);
        }
        .pd-mobile-nav-inner { display: flex; justify-content: space-around; align-items: center; }
        .pd-mobile-nav-item {
          display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px 12px;
          text-decoration: none; cursor: pointer; border: none; background: none; font-family: var(--sans);
          color: #64748b; position: relative; transition: color .15s; min-width: 56px;
        }
        .pd-mobile-nav-item.active { color: var(--b800); }
        .pd-mobile-nav-item.active .pd-mobile-nav-icon {
          background: var(--b50); color: var(--b700); border-radius: 12px; padding: 6px 16px;
        }
        .pd-mobile-nav-icon { display: flex; align-items: center; justify-content: center; padding: 6px 16px; }
        .pd-mobile-nav-label { font-size: 10px; font-weight: 700; }
        .pd-mobile-nav-badge {
          position: absolute; top: 2px; right: 10px; background: #ef4444; color: #fff;
          font-size: 9px; font-weight: 700; padding: 2px 6px; border-radius: 999px; min-width: 18px; text-align: center;
        }

        /* ════ MOBILE TOP HEADER ════ */
        .pd-mobile-header {
          display: none; background: #fff; border-bottom: 1px solid #e2e8f0; padding: 12px 20px;
          position: sticky; top: 0; z-index: 50; align-items: center; justify-content: space-between;
          box-shadow: 0 2px 12px rgba(8,47,73,0.03);
        }
        .pd-mobile-header-left { display: flex; align-items: center; gap: 12px; }
        .pd-mobile-avatar {
          width: 40px; height: 40px; border-radius: 12px; background: var(--b50); border: 1px solid var(--b200);
          display: flex; align-items: center; justify-content: center; color: var(--b700); font-size: 16px; font-weight: 700;
          overflow: hidden; flex-shrink: 0;
        }
        .pd-mobile-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .pd-mobile-header-name { font-size: 15px; font-weight: 700; color: var(--b950); }
        .pd-mobile-header-role { font-size: 12px; color: #64748b; font-weight: 500;}
        .pd-mobile-header-btn {
          background: var(--b800); color: #fff; border: none; border-radius: 10px;
          padding: 8px 16px; font-size: 13px; font-weight: 700; cursor: pointer; text-decoration: none;
          display: flex; align-items: center; gap: 6px; white-space: nowrap; box-shadow: 0 4px 12px rgba(7,89,133,0.2);
        }

        /* ════ MAIN CONTENT ════ */
        .pd-main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
        .pd-content { padding: 40px; flex: 1; overflow-y: auto; animation: fadeUp 0.5s var(--ease) both; max-width: 1200px; margin: 0 auto; width: 100%; }

        .pd-page-header { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 32px; flex-wrap: wrap; gap: 16px; }
        .pd-page-title { font-family: var(--serif); font-size: 40px; color: var(--b950); font-weight: 400; line-height: 1.1; margin-bottom: 6px; letter-spacing: -0.02em;}
        .pd-page-sub   { font-size: 15px; color: #64748b; }
        .pd-header-btns { display: flex; gap: 12px; align-items: center; }
        
        .pd-btn-primary {
          display: flex; align-items: center; gap: 8px; background: var(--b800); color: #fff; border: none; border-radius: 50px;
          padding: 12px 24px; font-size: 14px; font-weight: 700; cursor: pointer; text-decoration: none;
          box-shadow: 0 8px 24px -4px rgba(7,89,133,0.4); transition: background 0.2s, transform 0.2s;
        }
        .pd-btn-primary:hover { background: var(--b900); transform: translateY(-2px); }

        /* ── STATS ── */
        .pd-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 32px; }
        .pd-stat {
          background: #fff; border: 1px solid #e2e8f0; border-radius: 20px; padding: 24px;
          box-shadow: 0 4px 12px rgba(8,47,73,0.03); position: relative; overflow: hidden;
          transition: transform 0.2s, box-shadow 0.2s; animation: fadeUp .45s ease both;
        }
        .pd-stat:hover { transform: translateY(-3px); box-shadow: 0 16px 32px -8px rgba(8,47,73,0.1); border-color: var(--b200); }
        .pd-stat-label { font-size: 13.5px; font-weight: 600; color: #64748b; position: relative; z-index: 2; }
        .pd-stat-num { font-family: var(--serif); font-size: 48px; font-weight: 400; line-height: 1.1; margin-top: 8px; color: var(--b950); position: relative; z-index: 2; letter-spacing: -0.02em;}
        
        /* ── FILTERS ── */
        .pd-filters { display: flex; gap: 12px; margin-bottom: 24px; overflow-x: auto; padding-bottom: 8px; scrollbar-width: none; }
        .pd-filters::-webkit-scrollbar { display: none; }
        .pd-filter-btn {
          padding: 10px 20px; border-radius: 50px; font-size: 14px; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 8px;
          border: 1px solid #e2e8f0; background: #fff; color: #64748b; transition: all 0.2s; white-space: nowrap; flex-shrink: 0;
          box-shadow: 0 2px 8px rgba(8,47,73,0.02); font-family: var(--sans);
        }
        .pd-filter-btn:hover { border-color: var(--b400); color: var(--b700); background: var(--b50); transform: translateY(-1px); }
        .pd-filter-btn.active { background: var(--b800); color: #fff; border-color: var(--b800); box-shadow: 0 6px 16px rgba(7,89,133,0.25); }
        .pd-filter-count { background: #f1f5f9; color: #475569; border-radius: 100px; padding: 2px 8px; font-size: 11px; font-weight: 800; transition: all 0.2s; }
        .pd-filter-btn.active .pd-filter-count { background: rgba(255,255,255,0.2); color: #fff; }

        /* ── APPOINTMENT ROWS ── */
        .pd-appt-list { display: flex; flex-direction: column; gap: 16px; }
        .pd-appt-row {
          display: flex; align-items: center; gap: 20px; background: #fff; border: 1px solid #e2e8f0;
          border-radius: 20px; padding: 20px 24px; transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s; cursor: pointer;
          animation: fadeUp 0.4s ease both; font-family: var(--sans); text-align: left; width: 100%;
        }
        .pd-appt-row:hover { transform: translateY(-3px); box-shadow: 0 12px 28px -6px rgba(8,47,73,0.08); border-color: var(--b300); }

        .pd-appt-date { width: 64px; height: 64px; border-radius: 16px; background: var(--b50); border: 1px solid var(--b200); display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; }
        .pd-appt-day { font-family: var(--serif); font-size: 26px; color: var(--b950); line-height: 1; }
        .pd-appt-mon { font-size: 12px; font-weight: 700; color: var(--b600); text-transform: uppercase; margin-top: 2px; }

        .pd-appt-info { flex: 1; min-width: 0; }
        .pd-appt-doctor { font-size: 18px; font-weight: 700; color: var(--b950); margin: 0 0 4px; line-height: 1.2; }
        .pd-appt-spec { font-size: 14px; color: #475569; font-weight: 500; margin: 0 0 8px; }
        
        .pd-appt-meta { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
        .pd-appt-meta-item { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #64748b; font-weight: 500; }

        .pd-appt-right { display: flex; flex-direction: column; align-items: flex-end; gap: 12px; flex-shrink: 0; white-space: nowrap; }
        .pd-appt-mode { display: inline-flex; align-items: center; gap: 6px; background: #f8fafc; border: 1px solid #e2e8f0; color: #475569; font-size: 12px; font-weight: 700; padding: 6px 12px; border-radius: 10px; }
        
        .badge-completed { padding: 6px 14px; border-radius: 50px; font-size: 12.5px; font-weight: 700; background:#ecfdf5; color:#059669; border: 1px solid #a7f3d0; text-transform: capitalize; }
        .badge-progress  { padding: 6px 14px; border-radius: 50px; font-size: 12.5px; font-weight: 700; background:#eff6ff; color:#2563eb; border: 1px solid #bfdbfe; text-transform: capitalize; }
        .badge-pending   { padding: 6px 14px; border-radius: 50px; font-size: 12.5px; font-weight: 700; background:#fffbeb; color:#d97706; border: 1px solid #fde68a; text-transform: capitalize; }
        .badge-rejected  { padding: 6px 14px; border-radius: 50px; font-size: 12.5px; font-weight: 700; background:#fef2f2; color:#dc2626; border: 1px solid #fecaca; text-transform: capitalize; }

        /* Loading & Empty */
        .pd-loading { padding: 40px 0; color: #64748b; font-size: 15px; font-weight: 500; display: flex; align-items: center; gap: 12px; }
        .pd-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 60px 20px; text-align: center; background: #fff; border: 1px dashed var(--b300); border-radius: 24px; box-shadow: 0 4px 12px rgba(8,47,73,0.02); }
        .pd-empty-title { font-family: var(--serif); font-size: 24px; color: var(--b950); margin: 0; }
        .pd-empty-sub { font-size: 15px; color: #64748b; }

        /* ---- Bottom toast ---- */
        .pd-bottom-toast { position: fixed; bottom: 32px; left: 50%; transform: translateX(-50%) translateY(80px); z-index: 99999; display: flex; align-items: center; gap: 12px; background: var(--b950); color: #fff; border-radius: 14px; padding: 14px 22px; box-shadow: 0 16px 40px -8px rgba(8,47,73,0.3); font-size: 14.5px; font-weight: 600; font-family: var(--sans); white-space: nowrap; transition: transform 0.4s cubic-bezier(0.34,1.56,0.64,1), opacity 0.4s ease; opacity: 0; pointer-events: none; }
        .pd-bottom-toast.visible { transform: translateX(-50%) translateY(0); opacity: 1; pointer-events: auto; }
        .pd-bottom-toast-icon { width: 28px; height: 28px; border-radius: 8px; background: #10b981; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .pd-bottom-toast-close { background: none; border: none; color: rgba(255,255,255,0.5); cursor: pointer; padding: 2px; display: flex; align-items: center; margin-left: 4px; transition: color 0.15s; }
        .pd-bottom-toast-close:hover { color: #fff; }

        @keyframes fadeUp { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:translateY(0); } }

        /* ════ RESPONSIVE ════ */
        @media (max-width: 1100px) {
          .pd-stats { grid-template-columns: repeat(2, 1fr); gap: 16px; }
        }

        @media (max-width: 768px) {
          .pd-sidebar       { display: none; }
          .pd-mobile-nav    { display: block; }
          .pd-mobile-header { display: flex; }
          .pd-layout        { flex-direction: column; }
          .pd-main          { padding-bottom: 80px; }
          .pd-content       { padding: 20px; }

          .pd-page-header { margin-bottom: 24px; flex-direction: column; align-items: flex-start; }
          .pd-page-title  { font-size: 32px; }
          .pd-header-btns { display: none; }

          .pd-stats { grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 20px; }
          .pd-stat { padding: 16px; border-radius: 16px; }
          .pd-stat-num { font-size: 32px; }
          .pd-stat-label { font-size: 12px; }

          .pd-filters { padding-bottom: 4px; margin-bottom: 16px; }
          .pd-filter-btn { padding: 8px 16px; font-size: 13px; }

          .pd-appt-row { grid-template-columns: min-content 1fr; display: grid; gap: 16px; padding: 16px; border-radius: 16px; }
          .pd-appt-right { grid-column: 1 / -1; flex-direction: row; justify-content: space-between; align-items: center; padding-top: 12px; border-top: 1px solid #f1f5f9; width: 100%; }
          .pd-appt-date { width: 56px; height: 56px; border-radius: 14px; }
          .pd-appt-day { font-size: 22px; }
          .pd-appt-doctor { font-size: 16px; }
          .pd-appt-spec { font-size: 13px; margin-bottom: 6px; }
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
              <div className="pd-sidebar-spec">Patient Portal</div>
              <div className="pd-sidebar-clinic">{profile?.phone_number || "No phone added"}</div>
            </div>
          </div>

          <div className="pd-nav-section">
            <span className="pd-nav-label">Menu</span>
            <Link to="/dashboard/patient" className="pd-nav-item">
              <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></div>
              Dashboard
            </Link>
            <Link to="/appointments/patient" className="pd-nav-item active">
              <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
              My Appointments
              {upcoming > 0 && <span className="pd-nav-badge">{upcoming}</span>}
            </Link>
            <Link to="/doctors" className="pd-nav-item">
              <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg></div>
              Find a Doctor
            </Link>
            <Link to="/profile/patient" className="pd-nav-item">
              <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
              My Profile
            </Link>
          </div>

          <div className="pd-nav-section">
            <span className="pd-nav-label">Notification Settings</span>
            
            {/* 1. Push Notifications Toggle */}
            <label className="pd-toggle-wrapper">
              <div className="pd-toggle-label-group">
                <div className="pd-nav-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                </div>
                Browser Alerts
              </div>
              <div className="pd-switch">
                <input 
                  type="checkbox" 
                  checked={notificationsEnabled} 
                  onChange={handleToggleNotifications}
                  disabled={isTogglingAlerts}
                />
                <span className="pd-slider"></span>
              </div>
            </label>

            {/* 2. Email Notifications Toggle */}
            <label className="pd-toggle-wrapper">
              <div className="pd-toggle-label-group">
                <div className="pd-nav-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                </div>
                Email Inbox Alerts
              </div>
              <div className="pd-switch">
                <input 
                  type="checkbox" 
                  checked={emailEnabled} 
                  onChange={handleToggleEmail}
                  disabled={isTogglingEmail}
                />
                <span className="pd-slider"></span>
              </div>
            </label>
          </div>

        </aside>

        {/* ════ MAIN ════ */}
        <div className="pd-main">

          {/* ── Mobile Top Header ── */}
          <header className="pd-mobile-header">
            <div className="pd-mobile-header-left">
              <div className="pd-mobile-avatar">
                {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : initials}
              </div>
              <div>
                <div className="pd-mobile-header-name">{name}</div>
                <div className="pd-mobile-header-role">Patient Portal</div>
              </div>
            </div>
            <Link to="/doctors" className="pd-mobile-header-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Book
            </Link>
          </header>

          <div className="pd-content">

            {/* Page Header */}
            <div className="pd-page-header">
              <div>
                <h1 className="pd-page-title">My Appointments</h1>
                <p className="pd-page-sub">View and manage all your past and upcoming sessions.</p>
              </div>
              <div className="pd-header-btns">
                <Link to="/doctors" className="pd-btn-primary">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  Book Appointment
                </Link>
              </div>
            </div>

            {/* ── STATS ── */}
            {!loading && (
              <div className="pd-stats">
                {[
                  { label:"Total Bookings", val:appointments.length },
                  { label:"Upcoming",       val:upcoming },
                  { label:"Completed",      val:appointments.filter(a => a.status === "completed").length },
                  { label:"Cancelled",      val:appointments.filter(a => ["cancelled","rejected"].includes(a.status)).length },
                ].map((s,i) => (
                  <div className="pd-stat" key={i} style={{ animationDelay: `${i * 0.07}s` }}>
                    <p className="pd-stat-label">{s.label}</p>
                    <p className="pd-stat-num">{s.val}</p>
                  </div>
                ))}
              </div>
            )}

            {/* ── FILTERS ── */}
            <div className="pd-filters">
              {filters.map(f => {
                const count = f === "all" ? appointments.length : appointments.filter(a => a.status === f).length;
                return (
                  <button
                    key={f}
                    className={`pd-filter-btn ${filter === f ? "active" : ""}`}
                    onClick={() => setFilter(f)}
                  >
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                    <span className="pd-filter-count">{count}</span>
                  </button>
                );
              })}
            </div>

            {/* ── LIST ── */}
            <div className="pd-appt-list">
              {loading ? (
                <div className="pd-loading">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 1s linear infinite' }}><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/></svg>
                  <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
                  Loading appointments...
                </div>
              ) : filtered.length === 0 ? (
                <div className="pd-empty">
                  <p className="pd-empty-title">No appointments {filter !== "all" ? `found for "${filter}"` : "yet"}</p>
                  <p className="pd-empty-sub">
                    {filter !== "all" ? "Try changing the filter above." : "Book an appointment with a doctor to get started."}
                  </p>
                </div>
              ) : (
                filtered.map((appt, i) => (
                  <AppointmentRow
                    key={appt.id}
                    appointment={appt}
                    delay={i * 0.04}
                    onClick={() => navigate(`/appointments/patient/${appt.id}`)}
                  />
                ))
              )}
            </div>

          </div>
        </div>

        {/* ════ MOBILE BOTTOM NAV ════ */}
        <nav className="pd-mobile-nav">
          <div className="pd-mobile-nav-inner">
            <Link to="/dashboard/patient" className="pd-mobile-nav-item">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></div>
              <span className="pd-mobile-nav-label">Home</span>
            </Link>
            <Link to="/appointments/patient" className="pd-mobile-nav-item active">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
              <span className="pd-mobile-nav-label">Appts</span>
              {upcoming > 0 && <span className="pd-mobile-nav-badge">{upcoming}</span>}
            </Link>
            <Link to="/doctors" className="pd-mobile-nav-item">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg></div>
              <span className="pd-mobile-nav-label">Doctors</span>
            </Link>
            <Link to="/profile/patient" className="pd-mobile-nav-item">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
              <span className="pd-mobile-nav-label">Profile</span>
            </Link>
          </div>
        </nav>

      </div>

      {/* ════ BOTTOM TOAST ════ */}
      <div className={`pd-bottom-toast${toastVisible ? " visible" : ""}`}>
        <div className="pd-bottom-toast-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        {toastMessage}
        <button className="pd-bottom-toast-close" onClick={() => setToastVisible(false)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>
    </>
  );
}

function AppointmentRow({ appointment, onClick, delay }) {
  const dt  = new Date(appointment.appointment_time);
  const day = dt.getDate();
  const mon = dt.toLocaleDateString("en-MY", { month: "short" });
  const time = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <button className="pd-appt-row" onClick={onClick} style={{ animationDelay: `${delay}s` }}>
      
      <div className="pd-appt-date">
        <span className="pd-appt-day">{day}</span>
        <span className="pd-appt-mon">{mon}</span>
      </div>

      <div className="pd-appt-info">
        <p className="pd-appt-doctor">Dr. {appointment.doctor_name}</p>
        <p className="pd-appt-spec">{appointment.doctor_specialization}</p>
        
        <div className="pd-appt-meta">
          <span className="pd-appt-meta-item">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
            {time}
          </span>
          <span className="pd-appt-meta-item">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
            </svg>
            {appointment.doctor_clinic}
          </span>
        </div>
      </div>

      <div className="pd-appt-right">
        <span className={badgeClass(appointment.status)}>
          {appointment.status}
        </span>
        <div className="pd-appt-mode">
          {appointment.mode === "online" ? (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>
            </svg>
          )}
          {appointment.mode === "online" ? "Online" : "Clinic"}
        </div>
      </div>

    </button>
  );
}