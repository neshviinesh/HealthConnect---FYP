import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { requestFirebaseToken } from "../lib/firebase";

const statusTabs = [
  { key: "all",       label: "All"       },
  { key: "pending",   label: "Pending"   },
  { key: "confirmed", label: "Confirmed" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "rejected",  label: "Rejected"  },
];

export default function DoctorAppointments() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments]       = useState([]);
  const [loadingAppointments, setLoadingAppointments] = useState(true);
  const [activeTab, setActiveTab]             = useState("all");
  const [searchTerm, setSearchTerm]           = useState("");
  
  // ── Notifications & Toast State ──
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [isTogglingAlerts, setIsTogglingAlerts] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [isTogglingEmail, setIsTogglingEmail] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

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
    async function loadAppointments() {
      if (!user) return;
      setLoadingAppointments(true);

      // Fetch FCM Token AND Email Status
      const { data: profData } = await supabase
        .from("profiles")
        .select("fcm_token, email_alerts")
        .eq("id", user.id)
        .single();
      
      if (profData) {
        setNotificationsEnabled(!!profData.fcm_token);
        setEmailEnabled(profData.email_alerts !== false);
      }

      const { data, error } = await supabase
        .from("appointments")
        .select("*")
        .eq("doctor_id", user.id)
        .order("appointment_time", { ascending: true });
        
      if (error) {
        console.error("Error loading doctor appointments:", error.message);
      } else {
        const enriched = await Promise.all(
          (data || []).map(async (appt) => {
            const { data: patientData } = await supabase
              .from("profiles")
              .select("full_name, phone_number, ic_number")
              .eq("id", appt.patient_id)
              .single();
            return {
              ...appt,
              patient_name:  patientData?.full_name    || "Unknown Patient",
              patient_phone: patientData?.phone_number || "-",
              patient_ic:    patientData?.ic_number    || "-",
            };
          })
        );
        setAppointments(enriched);
      }
      setLoadingAppointments(false);
    }
    loadAppointments();
  }, [user]);

  const counts = useMemo(() => ({
    all:       appointments.length,
    pending:   appointments.filter((a) => a.status === "pending").length,
    confirmed: appointments.filter((a) => a.status === "confirmed").length,
    completed: appointments.filter((a) => a.status === "completed").length,
    cancelled: appointments.filter((a) => a.status === "cancelled").length,
    rejected:  appointments.filter((a) => a.status === "rejected").length,
  }), [appointments]);

  const filteredAppointments = useMemo(() => {
    let result = [...appointments];
    if (activeTab !== "all") result = result.filter((a) => a.status === activeTab);
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      result = result.filter(
        (a) =>
          a.patient_name.toLowerCase().includes(q) ||
          a.patient_phone.toLowerCase().includes(q) ||
          a.patient_ic.toLowerCase().includes(q)
      );
    }
    return result;
  }, [appointments, activeTab, searchTerm]);

  const grouped = useMemo(() => {
    const map = {};
    filteredAppointments.forEach((appt) => {
      const d   = new Date(appt.appointment_time);
      const key = d.toDateString();
      if (!map[key]) map[key] = { date: d, items: [] };
      map[key].items.push(appt);
    });
    return Object.values(map);
  }, [filteredAppointments]);

  const todayCount = useMemo(() => {
    const today = new Date().toDateString();
    return appointments.filter(
      (a) => new Date(a.appointment_time).toDateString() === today
    ).length;
  }, [appointments]);

  const upcomingCount = useMemo(() => {
    const now = new Date();
    return appointments.filter(
      (a) =>
        new Date(a.appointment_time) > now &&
        a.status !== "cancelled" &&
        a.status !== "rejected"
    ).length;
  }, [appointments]);

  const doctorName = profile?.full_name?.trim() || "Doctor";
  const clinicName = profile?.clinic_name || "HealthConnect Clinic";
  const initials   = doctorName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const pending    = counts.pending;

  const navLinks = [
    { to: "/dashboard/doctor",    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>, label: "Dashboard" },
    { to: "/appointments/doctor", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>, label: "Appointments", active: true, badge: pending > 0 ? pending : null },
    { to: "/doctor/availability", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/></svg>, label: "Availability" },
    { to: "/profile/doctor",      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>, label: "My Profile"   },
    { to: "/analytics/doctor",    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>, label: "Analytics"    },
  ];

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
        .pd-sidebar {
          width: 260px; min-width: 260px; background: var(--white); 
          border-right: 1px solid #e2e8f0; display: flex; flex-direction: column; 
          padding: 32px 20px; position: sticky; top: 0; height: 100vh; overflow-y: auto; flex-shrink: 0; z-index: 10;
        }
        .pd-sidebar-profile { display: flex; flex-direction: column; align-items: center; text-align: center; margin-bottom: 32px; }
        .pd-sidebar-avatar {
          width: 88px; height: 88px; border-radius: 24px; background: var(--b50); border: 2px solid var(--b200); color: var(--b700);
          display: flex; align-items: center; justify-content: center; font-size: 32px; font-weight: 700; margin-bottom: 16px; overflow: hidden;
          box-shadow: 0 8px 24px rgba(14,165,233,0.12); 
        }
        .pd-sidebar-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .pd-sidebar-name { font-size: 16px; font-weight: 700; color: var(--b950); margin-bottom: 4px; }
        .pd-sidebar-spec { font-size: 12.5px; color: var(--b600); font-weight: 600; margin-bottom: 4px; }
        .pd-sidebar-clinic { font-size: 12px; color: #64748b; }

        .pd-nav-section { margin-bottom: 28px; }
        .pd-nav-label { font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.1em; padding: 0 12px; margin-bottom: 8px; display: block; }
        .pd-nav-item {
          display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 12px;
          font-size: 14.5px; font-weight: 600; color: #475569; text-decoration: none; cursor: pointer;
          transition: all 0.2s; position: relative; margin-bottom: 4px; border: none; background: none; width: 100%; text-align: left; font-family: var(--sans);
        }
        .pd-nav-item:hover { background: var(--b50); color: var(--b900); }
        .pd-nav-item.active { background: var(--b800); color: #fff; box-shadow: 0 4px 12px rgba(7,89,133,0.25); }
        .pd-nav-badge { margin-left: auto; background: #ef4444; color: #fff; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; }
        .pd-nav-icon { display: flex; align-items: center; justify-content: center; width: 20px; }

        /* ---- Custom Toggle Switches ---- */
        .pd-toggle-wrapper { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 10px 14px; border-radius: 12px; margin-bottom: 4px; transition: all 0.2s; cursor: pointer; }
        .pd-toggle-wrapper:hover { background: var(--b50); }
        .pd-toggle-label-group { display: flex; align-items: center; gap: 12px; font-size: 14.5px; font-weight: 600; color: #475569; }
        
        .pd-switch { position: relative; display: inline-block; width: 44px; height: 24px; flex-shrink: 0; }
        .pd-switch input { opacity: 0; width: 0; height: 0; }
        .pd-slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: #cbd5e1; transition: .3s; border-radius: 24px; }
        .pd-slider:before { position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px; background-color: white; transition: .3s; border-radius: 50%; box-shadow: 0 2px 4px rgba(0,0,0,0.2); }
        
        .pd-switch input:checked + .pd-slider { background-color: #10b981; } 
        .pd-switch input:focus + .pd-slider { box-shadow: 0 0 1px #10b981; }
        .pd-switch input:checked + .pd-slider:before { transform: translateX(20px); }
        .pd-switch input:disabled + .pd-slider { opacity: 0.5; cursor: not-allowed; }

        /* ---- Bottom toast ---- */
        .pd-bottom-toast { position: fixed; bottom: 32px; left: 50%; transform: translateX(-50%) translateY(80px); z-index: 99999; display: flex; align-items: center; gap: 12px; background: var(--b950); color: #fff; border-radius: 14px; padding: 14px 22px; box-shadow: 0 16px 40px -8px rgba(8,47,73,0.3); font-size: 14.5px; font-weight: 600; font-family: var(--sans); white-space: nowrap; transition: transform 0.4s cubic-bezier(0.34,1.56,0.64,1), opacity 0.4s ease; opacity: 0; pointer-events: none; }
        .pd-bottom-toast.visible { transform: translateX(-50%) translateY(0); opacity: 1; pointer-events: auto; }
        .pd-bottom-toast-icon { width: 28px; height: 28px; border-radius: 8px; background: #10b981; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .pd-bottom-toast-close { background: none; border: none; color: rgba(255,255,255,0.5); cursor: pointer; padding: 2px; display: flex; align-items: center; margin-left: 4px; transition: color 0.15s; }
        .pd-bottom-toast-close:hover { color: #fff; }

        .pd-promo { margin-top: auto; background: var(--b950); border-radius: 20px; padding: 24px 20px; position: relative; overflow: hidden; text-align: center; }
        .pd-promo::after {
          content: ''; position: absolute; width: 120px; height: 120px; border-radius: 50%;
          background: radial-gradient(circle, var(--b800) 0%, transparent 70%); bottom: -40px; right: -40px; pointer-events: none;
        }
        .pd-promo-title { font-family: var(--serif); font-size: 20px; color: #fff; line-height: 1.2; margin-bottom: 6px; position: relative; z-index: 2; }
        .pd-promo-title em { font-style: italic; color: var(--b400); }
        .pd-promo-sub { font-size: 12.5px; color: #94a3b8; margin-bottom: 16px; position: relative; z-index: 2; }
        .pd-promo-btn { display: block; background: var(--b600); color: #fff; border: none; border-radius: 10px; padding: 10px; font-size: 13.5px; font-weight: 700; cursor: pointer; text-decoration: none; box-shadow: 0 4px 12px rgba(2,132,199,0.3); transition: background 0.2s; position: relative; z-index: 2; }
        .pd-promo-btn:hover { background: var(--b500); }

        /* ════ MOBILE BOTTOM NAV ════ */
        .pd-mobile-nav {
          display: none; position: fixed; bottom: 0; left: 0; right: 0; background: #fff; border-top: 1px solid #e2e8f0;
          padding: 8px 0 max(8px, env(safe-area-inset-bottom)); z-index: 100; box-shadow: 0 -4px 24px rgba(8,47,73,0.08);
        }
        .pd-mobile-nav-inner { display: flex; justify-content: space-around; align-items: center; }
        .pd-mobile-nav-item {
          display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px 12px;
          text-decoration: none; cursor: pointer; border: none; background: none; font-family: var(--sans);
          color: #64748b; position: relative; transition: color .15s; min-width: 56px;
        }
        .pd-mobile-nav-item.active { color: var(--b800); }
        .pd-mobile-nav-item.active .pd-mobile-nav-icon { background: var(--b50); color: var(--b700); border-radius: 12px; padding: 6px 16px; }
        .pd-mobile-nav-icon { display: flex; align-items: center; justify-content: center; padding: 6px 16px; }
        .pd-mobile-nav-label { font-size: 10px; font-weight: 700; }
        .pd-mobile-nav-badge { position: absolute; top: 2px; right: 10px; background: #ef4444; color: #fff; font-size: 9px; font-weight: 700; padding: 2px 6px; border-radius: 999px; min-width: 18px; text-align: center; }

        /* ════ MOBILE TOP HEADER ════ */
        .pd-mobile-header {
          display: none; background: #fff; border-bottom: 1px solid #e2e8f0; padding: 12px 20px;
          position: sticky; top: 0; z-index: 50; align-items: center; justify-content: space-between; box-shadow: 0 2px 12px rgba(8,47,73,0.03);
        }
        .pd-mobile-header-left { display: flex; align-items: center; gap: 12px; }
        .pd-mobile-avatar {
          width: 40px; height: 40px; border-radius: 12px; background: var(--b50); border: 1px solid var(--b200);
          display: flex; align-items: center; justify-content: center; color: var(--b700); font-size: 16px; font-weight: 700; overflow: hidden; flex-shrink: 0;
        }
        .pd-mobile-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .pd-mobile-header-name { font-size: 15px; font-weight: 700; color: var(--b950); }
        .pd-mobile-header-role { font-size: 12px; color: #64748b; font-weight: 500;}
        .pd-mobile-header-btn {
          background: var(--b800); color: #fff; border: none; border-radius: 10px; padding: 8px 16px; font-size: 13px; font-weight: 700;
          cursor: pointer; text-decoration: none; display: flex; align-items: center; gap: 6px; white-space: nowrap; box-shadow: 0 4px 12px rgba(7,89,133,0.2);
        }

        /* ════ MAIN CONTENT ════ */
        .pd-main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
        .pd-content { padding: 40px; flex: 1; overflow-y: auto; max-width: 1200px; margin: 0 auto; width: 100%; animation: fadeUp 0.5s ease both; }

        .pd-page-header { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 32px; flex-wrap: wrap; gap: 16px; }
        .pd-page-title { font-family: var(--serif); font-size: 40px; color: var(--b950); font-weight: 400; line-height: 1.1; margin-bottom: 6px; letter-spacing: -0.02em;}
        .pd-page-sub   { font-size: 15px; color: #64748b; max-width: 500px; }
        .pd-header-btns { display: flex; gap: 12px; align-items: center; }
        .pd-btn-primary {
          display: flex; align-items: center; gap: 8px; background: var(--b800); color: #fff; border: none; border-radius: 50px;
          padding: 12px 24px; font-size: 14px; font-weight: 700; cursor: pointer; text-decoration: none;
          box-shadow: 0 8px 24px -4px rgba(7,89,133,0.4); transition: background 0.2s, transform 0.2s;
        }
        .pd-btn-primary:hover { background: var(--b900); transform: translateY(-2px); }

        /* ── STATS ── */
        .pd-stats { display: flex; gap: 20px; margin-bottom: 24px; }
        .pd-stat {
          background: #fff; border: 1px solid #e2e8f0; border-radius: 20px; padding: 24px; flex: 1; min-width: 140px;
          box-shadow: 0 4px 12px rgba(8,47,73,0.03); position: relative; overflow: hidden; transition: transform 0.2s, box-shadow 0.2s;
        }
        .pd-stat:hover { transform: translateY(-3px); box-shadow: 0 16px 32px -8px rgba(8,47,73,0.1); border-color: var(--b200); }
        .pd-stat.hero { background: var(--b950); border-color: transparent; }
        .pd-stat.hero::after { content: ''; position: absolute; inset: 0; background: radial-gradient(circle at top right, var(--b800), transparent 70%); pointer-events: none; }
        .pd-stat-label { font-size: 13.5px; font-weight: 600; position: relative; z-index: 2; }
        .pd-stat.hero .pd-stat-label { color: var(--b200); }
        .pd-stat:not(.hero) .pd-stat-label { color: #64748b; }
        .pd-stat-num { font-family: var(--serif); font-size: 44px; font-weight: 400; line-height: 1.1; margin-top: 8px; position: relative; z-index: 2; letter-spacing: -0.02em;}
        .pd-stat.hero .pd-stat-num { color: #fff; }
        .pd-stat:not(.hero) .pd-stat-num { color: var(--b950); }
        
        /* ── CARDS & LISTS ── */
        .pd-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 24px; padding: 28px; box-shadow: 0 4px 12px rgba(8,47,73,0.03); margin-bottom: 24px; }
        .pd-card-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; }
        .pd-card-title { font-size: 18px; font-weight: 700; color: var(--b950); }
        
        /* ── SEARCH & TABS ── */
        .pd-search-wrap { position: relative; margin-bottom: 24px; }
        .pd-search-icon { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: #94a3b8; pointer-events: none; }
        .pd-search-input { width: 100%; padding: 14px 16px 14px 46px; border-radius: 16px; border: 1px solid #e2e8f0; background: #f8fafc; font-family: var(--sans); font-size: 15px; color: var(--b950); transition: all 0.2s; outline: none; }
        .pd-search-input::placeholder { color: #94a3b8; }
        .pd-search-input:focus { border-color: var(--b400); background: #fff; box-shadow: 0 0 0 3px rgba(56,189,248,0.15); }
        
        .pd-tabs { display: flex; flex-wrap: wrap; gap: 8px; }
        .pd-tab { display: inline-flex; align-items: center; gap: 8px; padding: 8px 16px; border-radius: 999px; background: #fff; border: 1px solid #e2e8f0; font-size: 14px; font-weight: 600; color: #64748b; cursor: pointer; transition: all 0.2s; font-family: var(--sans); }
        .pd-tab:hover { background: #f8fafc; border-color: #cbd5e1; color: var(--b900); }
        .pd-tab.active { background: var(--b800); border-color: var(--b800); color: #fff; box-shadow: 0 4px 12px rgba(7,89,133,0.25); }
        .pd-tab-count { background: #e2e8f0; color: #475569; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
        .pd-tab.active .pd-tab-count { background: rgba(255,255,255,0.2); color: #fff; }

        /* ── DATES & APPOINTMENTS ── */
        .pd-date-divider { display: flex; align-items: center; gap: 12px; margin: 28px 0 16px; }
        .pd-date-label { font-size: 12px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.1em; }
        .pd-date-label.today { color: var(--b600); }
        .pd-date-line { flex: 1; height: 1px; background: #f1f5f9; }

        .pd-appt-item { display: block; width: 100%; text-align: left; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 20px 24px; margin-bottom: 12px; cursor: pointer; transition: all 0.2s; font-family: var(--sans); position: relative; overflow: hidden; }
        .pd-appt-item::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; opacity: 0; transition: opacity 0.2s; }
        .pd-appt-item:hover { border-color: var(--b300); box-shadow: 0 8px 24px rgba(8,47,73,0.06); transform: translateY(-2px); }
        .pd-appt-item:hover::before { opacity: 1; }
        
        .pd-appt-item.s-pending::before { background: #f59e0b; }
        .pd-appt-item.s-confirmed::before { background: #38bdf8; }
        .pd-appt-item.s-completed::before { background: #10b981; }
        .pd-appt-item.s-cancelled::before { background: #94a3b8; }
        .pd-appt-item.s-rejected::before { background: #ef4444; }

        .pd-appt-body { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
        .pd-appt-main { flex: 1; min-width: 0; }
        .pd-appt-top { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
        .pd-appt-name { font-size: 16px; font-weight: 700; color: var(--b950); }
        
        .pd-appt-meta { display: flex; flex-wrap: wrap; gap: 8px 20px; font-size: 13.5px; color: #64748b; font-weight: 500; }
        .pd-meta-item { display: flex; align-items: center; gap: 6px; }
        .pd-meta-icon { color: #94a3b8; flex-shrink: 0; }

        .pd-badge { padding: 4px 12px; border-radius: 50px; font-size: 11px; font-weight: 700; text-transform: capitalize; white-space: nowrap; }
        .badge-completed { background:#ecfdf5; color:#059669; border: 1px solid #a7f3d0; }
        .badge-progress  { background:#eff6ff; color:#2563eb; border: 1px solid #bfdbfe; }
        .badge-pending   { background:#fffbeb; color:#d97706; border: 1px solid #fde68a; }
        .badge-rejected  { background:#fef2f2; color:#dc2626; border: 1px solid #fecaca; }

        .pd-arrow { font-size: 20px; color: var(--b300); transition: all 0.2s; opacity: 0; transform: translateX(-10px); }
        .pd-appt-item:hover .pd-arrow { opacity: 1; transform: translateX(0); color: var(--b600); }

        /* Empty & Loading */
        .pd-empty { text-align: center; padding: 60px 20px; background: #f8fafc; border: 1.5px dashed #e2e8f0; border-radius: 16px; }
        .pd-empty-icon { font-size: 40px; margin-bottom: 16px; opacity: 0.5; }
        .pd-empty-title { font-size: 16px; font-weight: 700; color: var(--b900); margin-bottom: 6px; }
        .pd-empty-sub { font-size: 14px; color: #64748b; }
        
        .pd-skeleton { height: 100px; background: #f1f5f9; border-radius: 16px; margin-bottom: 12px; animation: pulse 1.5s infinite; }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }

        /* ════ RESPONSIVE ════ */
        @media (max-width: 1024px) {
          .pd-stats { flex-wrap: wrap; }
          .pd-stat { min-width: 45%; }
        }

        @media (max-width: 768px) {
          .pd-sidebar       { display: none; }
          .pd-mobile-nav    { display: block; }
          .pd-mobile-header { display: flex; }
          .pd-layout        { flex-direction: column; }
          .pd-main          { padding-bottom: 80px; }
          .pd-content       { padding: 20px; }

          .pd-page-header { margin-bottom: 24px; }
          .pd-page-title  { font-size: 28px; }
          .pd-header-btns { display: none; }
          
          .pd-stats { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 8px; margin-bottom: 16px; scrollbar-width: none; }
          .pd-stats::-webkit-scrollbar { display: none; }
          .pd-stat { flex: 0 0 auto; min-width: 120px; padding: 20px; border-radius: 16px; }
          .pd-stat-num { font-size: 36px; }
          
          .pd-card { padding: 20px; border-radius: 20px; margin-bottom: 20px; }
          
          .pd-tabs { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 8px; scrollbar-width: none; }
          .pd-tabs::-webkit-scrollbar { display: none; }
          .pd-tab { flex-shrink: 0; white-space: nowrap; }

          .pd-appt-item { padding: 16px; border-radius: 14px; }
          .pd-appt-meta { gap: 8px 12px; font-size: 12px; }
          .pd-arrow { display: none; }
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
              <div className="pd-sidebar-name">Dr. {doctorName}</div>
              <div className="pd-sidebar-spec">{profile?.specialization || profile?.role || "Specialist"}</div>
              <div className="pd-sidebar-clinic">{clinicName}</div>
            </div>
          </div>

          <div className="pd-nav-section">
            <span className="pd-nav-label">Menu</span>
            {navLinks.map((item) => (
              <Link key={item.label} to={item.to} className={`pd-nav-item${item.active ? " active" : ""}`}>
                <div className="pd-nav-icon">{item.icon}</div>
                {item.label}
                {item.badge && <span className="pd-nav-badge">{item.badge}</span>}
              </Link>
            ))}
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
                Email Alerts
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
                <div className="pd-mobile-header-name">Dr. {doctorName}</div>
                <div className="pd-mobile-header-role">Appointments</div>
              </div>
            </div>
            <Link to="/doctor/availability" className="pd-mobile-header-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Time
            </Link>
          </header>

          <div className="pd-content">

            {/* Page Header */}
            <div className="pd-page-header">
              <div>
                <p style={{
                  fontSize: "24px", fontFamily: "var(--serif)", fontWeight: "600", marginBottom: "8px",
                  background: "linear-gradient(90deg, var(--b700) 0%, var(--b400) 100%)",
                  WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", display: "inline-block"
                }}>
                  Schedule overview
                </p>
                <h1 className="pd-page-title">Appointments</h1>
                <p className="pd-page-sub">Track, filter and act on every patient appointment from one place.</p>
              </div>
              <div className="pd-header-btns">
                <Link to="/doctor/availability" className="pd-btn-primary">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  Manage Availability
                </Link>
              </div>
            </div>

            {/* ── STATS ── */}
            <div className="pd-stats">
              {[
                { label: "Total Visits",    val: counts.all,       foot: "All time",          hero: true  },
                { label: "Today",           val: todayCount,       foot: "Scheduled today",   hero: false },
                { label: "Upcoming",        val: upcomingCount,    foot: "Confirmed active",  hero: false },
                { label: "Pending Reqs",    val: counts.pending,   foot: "Awaiting action",   hero: false },
                { label: "Completed",       val: counts.completed, foot: "Finished sessions", hero: false },
              ].map((s, i) => (
                <div className={`pd-stat${s.hero ? " hero" : ""}`} key={i}>
                  <p className="pd-stat-label">{s.label}</p>
                  <p className="pd-stat-num">{s.val}</p>
                  <div className="pd-stat-foot">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
                    {s.foot}
                  </div>
                </div>
              ))}
            </div>

            {/* ── FILTER & TABS ── */}
            <div className="pd-card">
              <div className="pd-search-wrap">
                <svg className="pd-search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                <input
                  className="pd-search-input"
                  type="text"
                  placeholder="Search by name, phone, or IC..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <div className="pd-tabs">
                {statusTabs.map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`pd-tab${activeTab === tab.key ? " active" : ""}`}
                  >
                    {tab.label}
                    <span className="pd-tab-count">{counts[tab.key]}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* ── APPOINTMENTS LIST ── */}
            <div className="pd-card">
              <div className="pd-card-header" style={{ marginBottom: "0" }}>
                <h2 className="pd-card-title">Results</h2>
                <span className="pd-tab-count" style={{ fontSize: "12px", padding: "4px 12px" }}>
                  {filteredAppointments.length} matching
                </span>
              </div>

              {loadingAppointments ? (
                <div style={{ marginTop: "24px" }}>
                  {[1, 2, 3].map((i) => <div key={i} className="pd-skeleton" style={{ animationDelay: `${i * 0.2}s` }} />)}
                </div>
              ) : filteredAppointments.length === 0 ? (
                <div className="pd-empty" style={{ marginTop: "24px" }}>
                  <div className="pd-empty-icon">📂</div>
                  <p className="pd-empty-title">No appointments found</p>
                  <p className="pd-empty-sub">Try adjusting your filter or search term.</p>
                </div>
              ) : (
                grouped.map((group) => {
                  const isToday    = group.date.toDateString() === new Date().toDateString();
                  const isTomorrow = group.date.toDateString() === new Date(Date.now() + 86400000).toDateString();
                  const label = isToday
                    ? "Today"
                    : isTomorrow
                    ? "Tomorrow"
                    : group.date.toLocaleDateString(undefined, {
                        weekday: "long", day: "numeric", month: "long", year: "numeric",
                      });

                  return (
                    <div key={group.date.toDateString()}>
                      <div className="pd-date-divider">
                        <span className={`pd-date-label${isToday ? " today" : ""}`}>{label}</span>
                        <div className="pd-date-line" />
                      </div>

                      {group.items.map((appt) => {
                        const dt = new Date(appt.appointment_time);
                        const badgeStyle = {
                          pending: "badge-pending", confirmed: "badge-progress",
                          completed: "badge-completed", rejected: "badge-rejected",
                          cancelled: "badge-rejected",
                        }[appt.status] || "badge-pending";

                        return (
                          <button
                            key={appt.id}
                            className={`pd-appt-item s-${appt.status}`}
                            onClick={() => navigate(`/appointments/doctor/${appt.id}`)}
                          >
                            <div className="pd-appt-body">
                              <div className="pd-appt-main">
                                <div className="pd-appt-top">
                                  <span className="pd-appt-name">{appt.patient_name}</span>
                                  <span className={`pd-badge ${badgeStyle}`}>{appt.status}</span>
                                </div>
                                
                                <div className="pd-appt-meta">
                                  <span className="pd-meta-item">
                                    <svg className="pd-meta-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                                    {dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                  </span>
                                  <span className="pd-meta-item">
                                    <svg className="pd-meta-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                                    {dt.toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                                  </span>
                                  <span className="pd-meta-item">
                                    <svg className="pd-meta-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.15 12 19.79 19.79 0 0 1 1.08 3.38 2 2 0 0 1 3.07 1h3a2 2 0 0 1 2 1.72c.127.96.36 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.09 8.91a16 16 0 0 0 5.97 5.97l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 21 16z"/></svg>
                                    {appt.patient_phone}
                                  </span>
                                  <span className="pd-meta-item" style={{ color: appt.mode === 'f2f' ? 'var(--b700)' : '#7c3aed' }}>
                                    {appt.mode === "f2f" ? "🏥 Face-to-face" : "💻 Online"}
                                  </span>
                                </div>
                              </div>
                              <div className="pd-arrow">
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                              </div>
                            </div>
                          </button>
                        );
                      })}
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
            {navLinks.map(item => (
              <Link key={item.label} to={item.to} className={`pd-mobile-nav-item${item.active ? " active" : ""}`}>
                <div className="pd-mobile-nav-icon">{item.icon}</div>
                <span className="pd-mobile-nav-label">{item.label}</span>
                {item.badge && <span className="pd-mobile-nav-badge">{item.badge}</span>}
              </Link>
            ))}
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