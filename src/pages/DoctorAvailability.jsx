import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { requestFirebaseToken } from "../lib/firebase";

const days = [
  { label: "Sunday",    value: 0, short: "Sun" },
  { label: "Monday",    value: 1, short: "Mon" },
  { label: "Tuesday",   value: 2, short: "Tue" },
  { label: "Wednesday", value: 3, short: "Wed" },
  { label: "Thursday",  value: 4, short: "Thu" },
  { label: "Friday",    value: 5, short: "Fri" },
  { label: "Saturday",  value: 6, short: "Sat" },
];

export default function DoctorAvailability() {
  const { user, profile } = useAuth();
  const [schedule, setSchedule] = useState(
    days.map((day) => ({
      day_of_week: day.value,
      label: day.label,
      short: day.short,
      is_available: false,
      start_time: "09:00",
      end_time: "17:00",
      slot_duration_minutes: 30,
    }))
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");
  const [showSuccess, setShowSuccess] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  // ── Notifications & Toast State ──
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [isTogglingAlerts, setIsTogglingAlerts] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [isTogglingEmail, setIsTogglingEmail] = useState(false);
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
    async function loadAvailability() {
      if (!user) return;
      setLoading(true);

      // ── 1. NEW: Fetch Notification Settings ──
      const { data: profData } = await supabase
        .from("profiles")
        .select("fcm_token, email_alerts")
        .eq("id", user.id)
        .single();
      
      if (profData) {
        setNotificationsEnabled(!!profData.fcm_token);
        setEmailEnabled(profData.email_alerts !== false);
      }
      // ─────────────────────────────────────────

      // ── 2. EXISTING: Load Availability Data ──
      const { data, error } = await supabase
        .from("doctor_availability")
        .select("*")
        .eq("doctor_id", user.id);

      if (error) {
        console.error("Error loading availability:", error.message);
        setLoading(false);
        return;
      }

      if (data && data.length > 0) {
        const merged = days.map((day) => {
          const existing = data.find((d) => d.day_of_week === day.value);
          return {
            day_of_week: day.value,
            label: day.label,
            short: day.short,
            is_available: existing?.is_available ?? false,
            start_time: existing?.start_time?.slice(0, 5) || "09:00",
            end_time: existing?.end_time?.slice(0, 5) || "17:00",
            slot_duration_minutes: existing?.slot_duration_minutes || 30,
          };
        });
        setSchedule(merged);
      }
      setLoading(false);
    }
    loadAvailability();
  }, [user]);

  function updateDay(index, field, value) {
    setSchedule((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  async function handleSave() {
    if (!user) return;
    setSaving(true);
    setMessage("");

    const payload = schedule.map((day) => ({
      doctor_id: user.id,
      day_of_week: day.day_of_week,
      is_available: day.is_available,
      start_time: day.is_available ? day.start_time : null,
      end_time: day.is_available ? day.end_time : null,
      slot_duration_minutes: day.slot_duration_minutes,
    }));

    const { error: deleteError } = await supabase
      .from("doctor_availability")
      .delete()
      .eq("doctor_id", user.id);

    if (deleteError) {
      setMessage("Failed to clear old schedule.");
      setMessageType("error");
      setSaving(false);
      return;
    }

    const { error: insertError } = await supabase
      .from("doctor_availability")
      .insert(payload);

    if (insertError) {
      setMessage("Failed to save schedule.");
      setMessageType("error");
      setSaving(false);
      return;
    }

    setMessage("Availability saved successfully!");
    setMessageType("success");
    setSaving(false);
    setShowSuccess(true);
    setToastVisible(true);
    setTimeout(() => setShowSuccess(false), 2200);
    setTimeout(() => setToastVisible(false), 3500);
  }

  const availableCount = schedule.filter((d) => d.is_available).length;

  // Sidebar variables
  const doctorName = profile?.full_name?.trim() || "Doctor";
  const clinicName = profile?.clinic_name || "HealthConnect Clinic";
  const initials   = doctorName.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();

  const navLinks = [
    { to: "/dashboard/doctor",    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>, label: "Dashboard" },
    { to: "/appointments/doctor", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>, label: "Appointments" },
    { to: "/doctor/availability", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/></svg>, label: "Availability", active: true },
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
        
        /* CHANGED: max-width is now 100% to allow the content card to stretch to the edges */
        .pd-content { 
          padding: 40px; 
          flex: 1; 
          overflow-y: auto; 
          max-width: 1200px; /* Adjust this number (e.g., 1000px, 1400px, or 80%) */
          margin: 0 auto;    /* This keeps it centered */
          width: 100%; 
          animation: fadeUp 0.5s ease both; 
        }

        .pd-page-header { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 32px; flex-wrap: wrap; gap: 16px; }
        .pd-page-title { font-family: var(--serif); font-size: 40px; color: var(--b950); font-weight: 400; line-height: 1.1; margin-bottom: 6px; letter-spacing: -0.02em;}
        .pd-page-sub   { font-size: 15px; color: #64748b; max-width: 500px; }
        
        .pd-avail-badge { background: var(--b800); color: #fff; font-size: 13px; font-weight: 700; padding: 8px 18px; border-radius: 100px; white-space: nowrap; }

        .pd-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 24px; padding: 0; overflow: hidden; box-shadow: 0 4px 12px rgba(8,47,73,0.03); margin-bottom: 24px; }
        
        /* Card top bar */
        .pd-card-top { background: var(--b950); padding: 24px 28px; display: flex; align-items: center; justify-content: space-between; position: relative; }
        .pd-card-top::after { content: ''; position: absolute; right: -50px; top: -50px; width: 150px; height: 150px; background: radial-gradient(circle, var(--b800) 0%, transparent 70%); border-radius: 50%; pointer-events: none; }
        .pd-card-top-left { display: flex; align-items: center; gap: 16px; position: relative; z-index: 2; }
        .pd-card-top-icon { width: 44px; height: 44px; border-radius: 14px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.15); display: flex; align-items: center; justify-content: center; }
        .pd-card-top-title { font-family: var(--serif); font-size: 22px; color: #fff; margin: 0; font-weight: 400; }
        .pd-card-top-title em { font-style: italic; color: var(--b400); }
        .pd-card-top-sub { font-size: 13px; color: var(--b200); margin: 0; }
        
        .pd-card-body { padding: 28px; }

        .pd-loading { display: flex; align-items: center; gap: 10px; padding: 24px 0; color: #64748b; font-size: 14.5px; font-weight: 500; }
        .pd-loading-dots { display: flex; gap: 5px; }
        .pd-loading-dots span { width: 8px; height: 8px; border-radius: 50%; background: var(--b400); animation: pd-pulse 1.2s ease-in-out infinite; }
        .pd-loading-dots span:nth-child(2) { animation-delay: 0.2s; background: var(--b600); }
        .pd-loading-dots span:nth-child(3) { animation-delay: 0.4s; background: var(--b800); }
        @keyframes pd-pulse { 0%, 80%, 100% { transform: scale(0.7); opacity: 0.4; } 40% { transform: scale(1); opacity: 1; } }

        .pd-days { display: flex; flex-direction: column; gap: 12px; }

        .pd-day-row { border-radius: 16px; border: 1px solid #e2e8f0; background: #f8fafc; padding: 18px 22px; transition: all 0.2s; animation: fadeUp 0.4s ease both; }
        .pd-day-row:nth-child(1) { animation-delay: 0.05s; }
        .pd-day-row:nth-child(2) { animation-delay: 0.08s; }
        .pd-day-row:nth-child(3) { animation-delay: 0.11s; }
        .pd-day-row:nth-child(4) { animation-delay: 0.14s; }
        .pd-day-row:nth-child(5) { animation-delay: 0.17s; }
        .pd-day-row:nth-child(6) { animation-delay: 0.20s; }
        .pd-day-row:nth-child(7) { animation-delay: 0.23s; }

        .pd-day-row.active { border-color: var(--b400); background: #fff; box-shadow: 0 4px 16px rgba(14,165,233,0.06); }

        .pd-day-inner { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }

        /* Toggle switch */
        .pd-toggle-wrap { display: flex; align-items: center; gap: 12px; flex-shrink: 0; min-width: 140px; }
        .pd-toggle { position: relative; display: inline-block; width: 44px; height: 24px; flex-shrink: 0; }
        .pd-toggle input { opacity: 0; width: 0; height: 0; }
        .pd-toggle-slider { position: absolute; inset: 0; background: #cbd5e1; border-radius: 100px; cursor: pointer; transition: background 0.25s ease; }
        .pd-toggle-slider::before { content: ''; position: absolute; width: 18px; height: 18px; border-radius: 50%; background: #fff; left: 3px; top: 3px; box-shadow: 0 1px 4px rgba(0,0,0,0.18); transition: transform 0.25s ease; }
        .pd-toggle input:checked + .pd-toggle-slider { background: var(--b600); }
        .pd-toggle input:checked + .pd-toggle-slider::before { transform: translateX(20px); }

        .pd-day-name { font-size: 15px; font-weight: 700; color: var(--b950); min-width: 80px; }
        .pd-day-row:not(.active) .pd-day-name { color: #94a3b8; }
        .pd-unavail-label { font-size: 13.5px; color: #94a3b8; font-style: italic; }

        /* Time controls */
        .pd-controls { display: flex; align-items: center; gap: 12px; flex: 1; flex-wrap: wrap; }
        .pd-ctrl-group { display: flex; flex-direction: column; gap: 4px; }
        .pd-ctrl-label { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #64748b; }
        
        .pd-ctrl-input, .pd-ctrl-select { border: 1px solid #cbd5e1; border-radius: 12px; padding: 8px 14px; font-size: 14px; font-family: var(--sans); font-weight: 500; color: var(--b950); background: #f8fafc; outline: none; transition: all 0.2s; cursor: pointer; }
        .pd-ctrl-input:not(:disabled):focus, .pd-ctrl-input:not(:disabled):hover,
        .pd-ctrl-select:not(:disabled):focus, .pd-ctrl-select:not(:disabled):hover { border-color: var(--b600); background: #fff; box-shadow: 0 0 0 3px rgba(14,165,233,0.1); }
        .pd-ctrl-input:disabled, .pd-ctrl-select:disabled { opacity: 0.4; cursor: not-allowed; background: #f1f5f9; }
        
        .pd-ctrl-select { appearance: none; padding-right: 32px; background-image: url("data:image/svg+xml,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%2364748b' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 12px center; }
        .pd-ctrl-sep { font-size: 14px; color: #94a3b8; padding-top: 20px; font-weight: 700; }

        /* Footer */
        .pd-footer { display: flex; align-items: center; justify-content: space-between; margin-top: 24px; padding-top: 24px; border-top: 1px solid #e2e8f0; flex-wrap: wrap; gap: 16px; }
        .pd-footer-info { font-size: 13.5px; font-weight: 500; color: #64748b; display: flex; align-items: center; gap: 8px; }

        .pd-save-btn { display: flex; align-items: center; gap: 8px; background: var(--b800); color: #fff; border: none; border-radius: 12px; padding: 12px 24px; font-size: 14.5px; font-weight: 700; font-family: var(--sans); cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 16px -4px rgba(7,89,133,0.3); }
        .pd-save-btn:hover:not(:disabled) { background: var(--b900); transform: translateY(-1px); }
        .pd-save-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .pd-spinner { width: 16px; height: 16px; border: 2.5px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: pd-spin 0.8s linear infinite; }
        @keyframes pd-spin { to { transform: rotate(360deg); } }

        /* ---- Success overlay ---- */
        .pd-overlay { position: fixed; inset: 0; z-index: 9998; display: flex; align-items: center; justify-content: center; pointer-events: none; }
        .pd-overlay-backdrop { position: absolute; inset: 0; background: rgba(8,47,73,0.3); backdrop-filter: blur(4px); animation: pd-fade-in 0.25s ease both; }
        @keyframes pd-fade-in { from { opacity: 0; } to { opacity: 1; } }
        .pd-overlay.hide .pd-overlay-backdrop { animation: pd-fade-out 0.35s ease 1.8s both; }
        @keyframes pd-fade-out { from { opacity: 1; } to { opacity: 0; } }

        .pd-overlay-box { position: relative; z-index: 1; background: #fff; border-radius: 24px; padding: 40px 48px; display: flex; flex-direction: column; align-items: center; gap: 14px; box-shadow: 0 24px 64px -12px rgba(8,47,73,0.2); border: 1px solid #e2e8f0; animation: pd-pop-in 0.45s cubic-bezier(0.34,1.56,0.64,1) both; text-align: center; min-width: 280px; }
        .pd-overlay.hide .pd-overlay-box { animation: pd-pop-out 0.3s ease 1.8s both; }
        @keyframes pd-pop-in { from { opacity: 0; transform: scale(0.8) translateY(12px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        @keyframes pd-pop-out { from { opacity: 1; transform: scale(1); } to { opacity: 0; transform: scale(0.85); } }

        .pd-overlay-check { width: 72px; height: 72px; border-radius: 50%; background: #10b981; display: flex; align-items: center; justify-content: center; position: relative; }
        .pd-overlay-check::before { content: ''; position: absolute; inset: -6px; border-radius: 50%; border: 2px solid rgba(16,185,129,0.4); animation: pd-ring 1.6s ease-in-out infinite; }
        @keyframes pd-ring { 0%, 100% { transform: scale(1); opacity: 0.6; } 50% { transform: scale(1.15); opacity: 0; } }
        .pd-overlay-checkmark { animation: pd-check-draw 0.4s ease 0.15s both; }
        @keyframes pd-check-draw { from { stroke-dashoffset: 30; opacity: 0; } to { stroke-dashoffset: 0; opacity: 1; } }

        .pd-overlay-title { font-family: var(--serif); font-size: 26px; font-weight: 400; color: var(--b950); margin: 0; letter-spacing: -0.01em; }
        .pd-overlay-title em { font-style: italic; color: var(--b600); }
        .pd-overlay-sub { font-size: 14px; color: #64748b; margin: 0; }
        .pd-overlay-days-pill { background: #f0f9ff; border: 1px solid #bae6fd; color: var(--b800); font-size: 13.5px; font-weight: 700; padding: 6px 16px; border-radius: 100px; }

        /* ---- Bottom toast ---- */
        .pd-bottom-toast { position: fixed; bottom: 32px; left: 50%; transform: translateX(-50%) translateY(80px); z-index: 9999; display: flex; align-items: center; gap: 12px; background: var(--b950); color: #fff; border-radius: 14px; padding: 14px 22px; box-shadow: 0 16px 40px -8px rgba(8,47,73,0.3); font-size: 14.5px; font-weight: 600; font-family: var(--sans); white-space: nowrap; transition: transform 0.4s cubic-bezier(0.34,1.56,0.64,1), opacity 0.4s ease; opacity: 0; pointer-events: none; }
        .pd-bottom-toast.visible { transform: translateX(-50%) translateY(0); opacity: 1; pointer-events: auto; }
        .pd-bottom-toast-icon { width: 28px; height: 28px; border-radius: 8px; background: #10b981; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .pd-bottom-toast-close { background: none; border: none; color: rgba(255,255,255,0.5); cursor: pointer; padding: 2px; display: flex; align-items: center; margin-left: 4px; transition: color 0.15s; }
        .pd-bottom-toast-close:hover { color: #fff; }

        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }

        /* ════ RESPONSIVE ════ */
        @media (max-width: 768px) {
          .pd-sidebar       { display: none; }
          .pd-mobile-nav    { display: block; }
          .pd-mobile-header { display: flex; }
          .pd-layout        { flex-direction: column; }
          .pd-main          { padding-bottom: 80px; }
          .pd-content       { padding: 20px; }

          .pd-page-header { margin-bottom: 24px; }
          .pd-page-title  { font-size: 28px; }
          .pd-avail-badge { display: none; }
          
          .pd-card { border-radius: 20px; }
          .pd-card-top { padding: 20px; }
          .pd-card-body { padding: 20px; }
          
          .pd-day-row { padding: 16px; border-radius: 14px; }
          .pd-day-inner { flex-direction: column; align-items: flex-start; gap: 16px; }
          .pd-controls { width: 100%; justify-content: space-between; gap: 8px; }
          .pd-ctrl-group { flex: 1; }
          .pd-ctrl-input { padding: 8px; font-size: 13px; }
          .pd-ctrl-select { padding: 8px; font-size: 13px; }
          
          .pd-footer { flex-direction: column; align-items: stretch; gap: 16px; }
          .pd-save-btn { justify-content: center; }
        }
      `}</style>

      <div className="pd-layout">
        
        {/* ════ DESKTOP SIDEBAR ════ */}
        <aside className="pd-sidebar">
          <div className="pd-sidebar-profile">
            <div className="pd-sidebar-avatar">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Profile" />
              ) : (
                initials
              )}
            </div>
            <div className="pd-sidebar-name">Dr. {doctorName}</div>
            <div className="pd-sidebar-spec">{profile?.specialization || profile?.role || "Specialist"}</div>
            <div className="pd-sidebar-clinic">{clinicName}</div>
          </div>

          <div className="pd-nav-section">
            <span className="pd-nav-label">Menu</span>
            {navLinks.map((item) => (
              <Link key={item.label} to={item.to} className={`pd-nav-item${item.active ? " active" : ""}`}>
                <div className="pd-nav-icon">{item.icon}</div>
                {item.label}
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

        {/* ════ MAIN CONTENT ════ */}
        <div className="pd-main">

          {/* ── Mobile Top Header ── */}
          <header className="pd-mobile-header">
            <div className="pd-mobile-header-left">
              <div className="pd-mobile-avatar">
                {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : initials}
              </div>
              <div>
                <div className="pd-mobile-header-name">Dr. {doctorName}</div>
                <div className="pd-mobile-header-role">Availability</div>
              </div>
            </div>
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
                  Schedule Settings
                </p>
                <h1 className="pd-page-title">Manage <em>Availability</em></h1>
                <p className="pd-page-sub">Set your working hours for each day of the week to allow patients to book appointments.</p>
              </div>
              {!loading && (
                <div className="pd-avail-badge">
                  {availableCount} day{availableCount !== 1 ? "s" : ""} active
                </div>
              )}
            </div>

            {/* Card */}
            <div className="pd-card">

              {/* Card top */}
              <div className="pd-card-top">
                <div className="pd-card-top-left">
                  <div className="pd-card-top-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                      <line x1="16" y1="2" x2="16" y2="6"/>
                      <line x1="8" y1="2" x2="8" y2="6"/>
                      <line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                  </div>
                  <div>
                    <p className="pd-card-top-title">Weekly <em>Schedule</em></p>
                    <p className="pd-card-top-sub">Toggle days on and configure time slots</p>
                  </div>
                </div>
              </div>

              {/* Body */}
              <div className="pd-card-body">
                {loading ? (
                  <div className="pd-loading">
                    <div className="pd-loading-dots">
                      <span /><span /><span />
                    </div>
                    Loading your schedule…
                  </div>
                ) : (
                  <>
                    <div className="pd-days">
                      {schedule.map((day, index) => (
                        <div
                          key={day.day_of_week}
                          className={`pd-day-row${day.is_available ? " active" : ""}`}
                        >
                          <div className="pd-day-inner">

                            {/* Toggle + day name */}
                            <div className="pd-toggle-wrap">
                              <label className="pd-toggle">
                                <input
                                  type="checkbox"
                                  checked={day.is_available}
                                  onChange={(e) => updateDay(index, "is_available", e.target.checked)}
                                />
                                <span className="pd-toggle-slider" />
                              </label>
                              <span className="pd-day-name">{day.label}</span>
                            </div>

                            {/* Time controls */}
                            {day.is_available ? (
                              <div className="pd-controls">
                                <div className="pd-ctrl-group">
                                  <span className="pd-ctrl-label">Start Time</span>
                                  <input
                                    type="time"
                                    className="pd-ctrl-input"
                                    value={day.start_time}
                                    onChange={(e) => updateDay(index, "start_time", e.target.value)}
                                  />
                                </div>

                                <div className="pd-ctrl-sep">→</div>

                                <div className="pd-ctrl-group">
                                  <span className="pd-ctrl-label">End Time</span>
                                  <input
                                    type="time"
                                    className="pd-ctrl-input"
                                    value={day.end_time}
                                    onChange={(e) => updateDay(index, "end_time", e.target.value)}
                                  />
                                </div>

                                <div className="pd-ctrl-group">
                                  <span className="pd-ctrl-label">Duration</span>
                                  <select
                                    className="pd-ctrl-select"
                                    value={day.slot_duration_minutes}
                                    onChange={(e) => updateDay(index, "slot_duration_minutes", Number(e.target.value))}
                                  >
                                    <option value={15}>15 min</option>
                                    <option value={20}>20 min</option>
                                    <option value={30}>30 min</option>
                                    <option value={45}>45 min</option>
                                    <option value={60}>60 min</option>
                                  </select>
                                </div>
                              </div>
                            ) : (
                              <span className="pd-unavail-label">Not available this day</span>
                            )}

                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pd-footer">
                      <p className="pd-footer-info">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                        </svg>
                        Changes apply to future bookings only
                      </p>

                      <button
                        onClick={handleSave}
                        disabled={saving}
                        className="pd-save-btn"
                      >
                        {saving ? (
                          <><span className="pd-spinner" /> Saving…</>
                        ) : (
                          <>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/>
                              <polyline points="17 21 17 13 7 13 7 21"/>
                              <polyline points="7 3 7 8 15 8"/>
                            </svg>
                            Save Availability
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}
              </div>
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
              </Link>
            ))}
          </div>
        </nav>

      </div>

      {/* Success Overlay */}
      {showSuccess && (
        <div className="pd-overlay">
          <div className="pd-overlay-backdrop" />
          <div className="pd-overlay-box">
            <div className="pd-overlay-check">
              <svg className="pd-overlay-checkmark" width="34" height="34" viewBox="0 0 24 24" fill="none"
                stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
                style={{strokeDasharray:30, strokeDashoffset:30}}>
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </div>
            <p className="pd-overlay-title">Schedule <em>saved!</em></p>
            <p className="pd-overlay-sub">Your availability has been successfully updated.</p>
            <div className="pd-overlay-days-pill">
              {availableCount} day{availableCount !== 1 ? "s" : ""} active this week
            </div>
          </div>
        </div>
      )}

      {/* Bottom Toast */}
      <div className={`pd-bottom-toast${toastVisible ? " visible" : ""}`}>
        <div className="pd-bottom-toast-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        Availability saved successfully!
        <button className="pd-bottom-toast-close" onClick={() => setToastVisible(false)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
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