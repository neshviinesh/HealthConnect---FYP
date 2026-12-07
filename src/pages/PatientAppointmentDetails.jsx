import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { createNotification } from "../lib/notifications";
import { requestFirebaseToken } from "../lib/firebase";
import { motion } from "framer-motion";

const STATUS_CONFIG = {
  pending:   { bg: "#fffbeb", border: "#fde68a", text: "#d97706", dot: "#f59e0b",  label: "Pending Review" },
  confirmed: { bg: "#f0fdf4", border: "#bbf7d0", text: "#16a34a", dot: "#22c55e",  label: "Confirmed" },
  completed: { bg: "#f0f9ff", border: "#bae6fd", text: "#0284c7", dot: "#0ea5e9",  label: "Completed" },
  cancelled: { bg: "#f8fafc", border: "#e2e8f0", text: "#64748b", dot: "#94a3b8",  label: "Cancelled" },
  rejected:  { bg: "#fef2f2", border: "#fecaca", text: "#dc2626", dot: "#ef4444",  label: "Rejected"  },
};

export default function PatientAppointmentDetails() {
  const { id } = useParams();
  const { user, profile } = useAuth();

  const [appointment, setAppointment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [rescheduleDate, setRescheduleDate] = useState("");
  const [availability, setAvailability] = useState(null);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState("");

  // ── Notifications & Toast State ──
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [isTogglingAlerts, setIsTogglingAlerts] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [isTogglingEmail, setIsTogglingEmail] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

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
    async function loadAppointment() {
      if (!user || !id) return;
      setLoading(true);

      // Fetch Notification Settings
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
        .eq("id", id)
        .eq("patient_id", user.id)
        .single();

      if (error) {
        console.error(error.message);
        setLoading(false);
        return;
      }

      // ── UPDATED FETCH TO INCLUDE NEW COLUMNS ──
      const { data: doctorData, error: doctorError } = await supabase
        .from("profiles")
        .select("full_name, specialization, clinic_name, avatar_url, qualifications, years_of_experience, bio, consultation_fee_range, languages, is_verified")
        .eq("id", data.doctor_id)
        .maybeSingle();

      if (doctorError) {
        console.error("Error fetching doctor profile:", doctorError.message);
      }

      setAppointment({
        ...data,
        doctor_name: doctorData?.full_name || "Unknown Doctor",
        doctor_specialization: doctorData?.specialization || "-",
        doctor_clinic: doctorData?.clinic_name || "-",
        doctor_avatar: doctorData?.avatar_url || "",
        doctor_qualifications: doctorData?.qualifications || null,
        doctor_experience: doctorData?.years_of_experience || null,
        doctor_bio: doctorData?.bio || null,
        doctor_fee: doctorData?.consultation_fee_range || null,
        doctor_languages: doctorData?.languages || null,
        doctor_verified: doctorData?.is_verified || false,
      });

      setLoading(false);
    }

    loadAppointment();
  }, [id, user]);

  useEffect(() => {
    async function loadRescheduleSlots() {
      setAvailability(null);
      setBookedSlots([]);
      setSelectedSlot("");
      if (!rescheduleDate || !appointment?.doctor_id) return;

      const chosen = new Date(rescheduleDate);
      const dayOfWeek = chosen.getDay();

      const { data: availabilityData, error: availabilityError } = await supabase
        .from("doctor_availability")
        .select("*")
        .eq("doctor_id", appointment.doctor_id)
        .eq("day_of_week", dayOfWeek)
        .eq("is_available", true)
        .maybeSingle();

      if (availabilityError) {
        setErrorMsg("Failed to load doctor availability.");
        return;
      }
      if (!availabilityData) {
        setAvailability(null);
        return;
      }
      setAvailability(availabilityData);

      const startOfDay = new Date(rescheduleDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(rescheduleDate);
      endOfDay.setHours(23, 59, 59, 999);

      const { data: bookedData, error: bookedError } = await supabase.rpc("get_booked_slots", {
        p_doctor_id: appointment.doctor_id,
        p_start: startOfDay.toISOString(),
        p_end: endOfDay.toISOString(),
      });

      if (bookedError) {
        setErrorMsg("Failed to load booked slots.");
        return;
      }

      const currentIso = new Date(appointment.appointment_time).toISOString();
      const bookedTimes = (bookedData || [])
        .filter((item) => new Date(item.appointment_time).toISOString() !== currentIso)
        .map((item) => new Date(item.appointment_time).toTimeString().slice(0, 5));

      setBookedSlots(bookedTimes);
    }

    loadRescheduleSlots();
  }, [rescheduleDate, appointment]);

  const generatedSlots = useMemo(() => {
    if (!availability?.start_time || !availability?.end_time || !rescheduleDate) return [];

    const slots = [];
    const duration = availability.slot_duration_minutes || 30;
    const [sH, sM] = availability.start_time.slice(0, 5).split(":").map(Number);
    const [eH, eM] = availability.end_time.slice(0, 5).split(":").map(Number);
    const start = new Date(`${rescheduleDate}T00:00:00`);
    start.setHours(sH, sM, 0, 0);
    const end = new Date(`${rescheduleDate}T00:00:00`);
    end.setHours(eH, eM, 0, 0);
    const current = new Date(start);
    const now = new Date();
    const isToday = rescheduleDate === new Date().toISOString().split("T")[0];

    while (current < end) {
      const hh = String(current.getHours()).padStart(2, "0");
      const mm = String(current.getMinutes()).padStart(2, "0");
      const timeStr = `${hh}:${mm}`;

      if (!bookedSlots.includes(timeStr) && !(isToday && current <= now)) {
        slots.push(timeStr);
      }

      current.setMinutes(current.getMinutes() + duration);
    }

    return slots;
  }, [availability, bookedSlots, rescheduleDate]);

  async function handleCancel() {
    if (!appointment) return;
    setActionLoading(true);
    setErrorMsg("");
    setSuccessMsg("");

    const { error } = await supabase
      .from("appointments")
      .update({ status: "cancelled", cancelled_by: "patient" })
      .eq("id", appointment.id)
      .eq("patient_id", user.id);

    if (error) {
      setActionLoading(false);
      setErrorMsg(error.message);
      return;
    }

    const dt = new Date(appointment.appointment_time);
    await createNotification({
      userId: appointment.doctor_id,
      title: "Appointment Cancelled",
      message: `A patient cancelled the appointment on ${dt.toLocaleDateString()} at ${dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`,
      type: "appointment_cancelled",
      relatedAppointmentId: appointment.id,
    });

    setAppointment((p) => ({ ...p, status: "cancelled", cancelled_by: "patient" }));
    setActionLoading(false);
    setSuccessMsg("Appointment cancelled successfully.");
  }

  async function handleReschedule() {
    setErrorMsg("");
    setSuccessMsg("");

    if (!appointment) {
      setErrorMsg("Appointment not found.");
      return;
    }
    if (!rescheduleDate) {
      setErrorMsg("Please choose a new date.");
      return;
    }
    if (!selectedSlot) {
      setErrorMsg("Please choose a new available slot.");
      return;
    }

    setActionLoading(true);

    try {
      const newDateTime = new Date(`${rescheduleDate}T${selectedSlot}:00`);
      if (Number.isNaN(newDateTime.getTime())) {
        setErrorMsg("Invalid date/time.");
        setActionLoading(false);
        return;
      }

      const { error } = await supabase
        .from("appointments")
        .update({
          appointment_time: newDateTime.toISOString(),
          status: "pending",
          rescheduled_by: "patient",
          cancelled_by: null,
        })
        .eq("id", appointment.id)
        .eq("patient_id", user.id);

      if (error) {
        setActionLoading(false);
        setErrorMsg(
          error.message?.toLowerCase().includes("duplicate") ||
          error.message?.toLowerCase().includes("unique")
            ? "Sorry, this slot was just taken. Please choose another time."
            : error.message
        );
        return;
      }

      await createNotification({
        userId: appointment.doctor_id,
        title: "Appointment Rescheduled",
        message: `A patient rescheduled the appointment to ${newDateTime.toLocaleDateString()} at ${newDateTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`,
        type: "appointment_rescheduled",
        relatedAppointmentId: appointment.id,
      });

      setAppointment((p) => ({
        ...p,
        appointment_time: newDateTime.toISOString(),
        status: "pending",
        rescheduled_by: "patient",
        cancelled_by: null,
      }));
      setRescheduleDate("");
      setSelectedSlot("");
      setAvailability(null);
      setBookedSlots([]);
      setActionLoading(false);
      setSuccessMsg("Appointment rescheduled successfully. Sent back for review.");
    } catch (err) {
      console.error(err);
      setErrorMsg("Something went wrong while rescheduling.");
      setActionLoading(false);
    }
  }

  const name = profile?.full_name?.trim() || "Patient";
  const initials = name.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 1s linear infinite', marginRight: 12 }}><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/></svg>
        <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
        Loading appointment details...
      </div>
    );
  }

  if (!appointment) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
        <p style={{ fontWeight: 700, fontSize: 20, color: '#082f49', fontFamily: "'DM Sans', sans-serif" }}>Appointment not found</p>
        <Link to="/appointments/patient" style={{ marginTop: 16, color: '#0284c7', textDecoration: 'none', fontWeight: 600, fontFamily: "'DM Sans', sans-serif" }}>← Back to Appointments</Link>
      </div>
    );
  }

  const dt = new Date(appointment.appointment_time);
  const createdAt = new Date(appointment.created_at);
  const canModify = !["cancelled", "completed", "rejected"].includes(appointment.status);
  const cfg = STATUS_CONFIG[appointment.status] || STATUS_CONFIG.cancelled;
  
  const isCompleted = appointment.status === "completed" || appointment.consultation_status === "completed";
  const showConsultationRoom = (appointment.status === "confirmed" || isCompleted) && appointment.mode !== "f2f";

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
          --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
          --shadow-md: 0 4px 16px rgba(8,47,73,0.08), 0 2px 6px rgba(8,47,73,0.04);
          --shadow-lg: 0 12px 40px rgba(8,47,73,0.12), 0 4px 12px rgba(8,47,73,0.06);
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
          z-index: 100;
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
        .pd-nav-label { font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.1em; padding: 0 12px; margin-bottom: 8px; display: block; }
        .pd-nav-item {
          display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 12px;
          font-size: 14.5px; font-weight: 600; color: #475569; text-decoration: none; cursor: pointer;
          transition: all 0.2s; position: relative; margin-bottom: 4px; border: none; background: none; 
          width: 100%; text-align: left; font-family: var(--sans);
        }
        .pd-nav-item:hover { background: var(--b50); color: var(--b900); }
        .pd-nav-item.active { background: var(--b800); color: #fff; box-shadow: 0 4px 12px rgba(7,89,133,0.25); }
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

        /* ════ MOBILE TOP HEADER ════ */
        .pd-mobile-header {
          display: none; background: #fff; border-bottom: 1px solid #e2e8f0; padding: 12px 20px;
          position: sticky; top: 0; z-index: 50; align-items: center; justify-content: space-between;
          box-shadow: 0 2px 12px rgba(8,47,73,0.03);
        }
        .pd-mobile-header-left { display: flex; align-items: center; gap: 12px; }
        .pd-mobile-avatar {
          width: 40px; height: 40px; border-radius: 12px; background: var(--b50); border: 1px solid var(--b200);
          display: flex; align-items: center; justify-content: center; color: var(--b700); font-size: 16px; font-weight: 700; overflow: hidden; flex-shrink: 0;
        }
        .pd-mobile-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .pd-mobile-header-name { font-size: 15px; font-weight: 700; color: var(--b950); }
        .pd-mobile-header-role { font-size: 12px; color: #64748b; font-weight: 500;}

        /* ════ MAIN CONTENT ════ */
        .pd-main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
        
        .pad-status-pill {
          display: inline-flex; align-items: center; gap: 7px;
          padding: 6px 14px 6px 10px; border-radius: 100px; font-size: 12.5px; font-weight: 700;
          border: 1.5px solid; transition: box-shadow 0.3s;
        }
        .pad-status-dot { width: 7px; height: 7px; border-radius: 50%; animation: statusPulse 2s ease infinite; }
        @keyframes statusPulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.6;transform:scale(1.3)} }

        /* ══════ UNIFIED HERO ══════ */
        .pad-hero {
          background: linear-gradient(145deg, var(--b950) 0%, #0a3d5c 50%, var(--b800) 100%);
          padding: 24px 40px 80px; position: relative; overflow: hidden;
        }
        .pad-hero::before {
          content: ''; position: absolute; inset: 0;
          background: radial-gradient(ellipse 60% 80% at 80% 50%, rgba(14,165,233,0.15) 0%, transparent 60%),
                      radial-gradient(ellipse 40% 60% at 10% 80%, rgba(2,132,199,0.1) 0%, transparent 50%);
          pointer-events: none;
        }
        .pad-hero::after {
          content: ''; position: absolute; bottom: -1px; left: 0; right: 0; height: 48px;
          background: #f8fafc; clip-path: ellipse(55% 100% at 50% 100%);
        }
        .pad-hero-inner { position: relative; z-index: 2; max-width: 96%; margin: 0 auto; }
        
        .pad-hero-top {
          display: flex; align-items: center; justify-content: space-between;
          margin-bottom: 32px; padding-bottom: 20px; border-bottom: 1px solid rgba(255,255,255,0.1);
        }
        .pad-topbar-left { display: flex; align-items: center; gap: 16px; }
        .pad-back-btn {
          display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 600;
          color: rgba(255,255,255,0.8); text-decoration: none; padding: 7px 14px; border-radius: 10px;
          background: transparent; border: 1px solid transparent;
          transition: all 0.2s var(--ease); white-space: nowrap;
        }
        .pad-back-btn:hover { background: rgba(255,255,255,0.1); border-color: rgba(255,255,255,0.2); color: white; transform: translateX(-2px); }
        .pad-back-btn svg { transition: transform 0.2s var(--ease); }
        .pad-back-btn:hover svg { transform: translateX(-3px); }

        .pad-hero-kicker { font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: var(--b300); margin-bottom: 12px; opacity: 0; animation: slideInUp 0.6s var(--ease) 0.1s both; }
        .pad-hero-title { font-family: var(--serif); font-size: 52px; color: white; font-weight: 300; line-height: 1.05; letter-spacing: -0.025em; margin: 0 0 16px; opacity: 0; animation: slideInUp 0.6s var(--ease) 0.2s both; }
        .pad-hero-title em { font-style: italic; color: var(--b300); }
        .pad-hero-meta { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; opacity: 0; animation: slideInUp 0.6s var(--ease) 0.3s both; }
        .pad-hero-meta-chip { display: inline-flex; align-items: center; gap: 7px; padding: 6px 14px; background: rgba(255,255,255,0.1); backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.15); border-radius: 100px; font-size: 12.5px; color: rgba(255,255,255,0.85); font-weight: 500; }

        @keyframes slideInUp { from { opacity:0; transform: translateY(20px); } to { opacity:1; transform: translateY(0); } }

        /* ══════ CONTENT LAYOUT ══════ */
        .pad-body { width: 100%; max-width: 96%; margin: -32px auto 0; padding: 0 40px 120px; position: relative; z-index: 10; }

        /* ── ALERTS ── */
        .pd-alert { display: flex; align-items: center; gap: 10px; border-radius: 16px; padding: 16px 20px; font-size: 14.5px; font-weight: 500; margin-bottom: 24px; border: 1px solid; animation: slideInUp .3s ease both; }
        .pd-alert-error { background: #fef2f2; border-color: #fecaca; color: #dc2626; }
        .pd-alert-success { background: #f0fdf4; border-color: #bbf7d0; color: #16a34a; }

        /* ── TELECONSULT SMART ZONE ── */
        .tele-zone {
          width: 100%; margin-top: 32px;
          background: linear-gradient(135deg, #0c4a6e 0%, #075985 50%, #0369a1 100%);
          border-radius: 24px; padding: 36px 40px; margin-bottom: 32px;
          display: flex; align-items: center; justify-content: space-between; gap: 24px; flex-wrap: wrap;
          position: relative; overflow: hidden;
          box-shadow: var(--shadow-lg), 0 0 0 1px rgba(56,189,248,0.1);
          opacity: 0; animation: slideInUp 0.6s var(--ease) 0.15s both;
        }
        .tele-zone::before { content: ''; position: absolute; width: 320px; height: 320px; border-radius: 50%; background: radial-gradient(circle, rgba(14,165,233,0.2) 0%, transparent 70%); top: -100px; right: -80px; pointer-events: none; }
        .tele-zone::after { content: ''; position: absolute; width: 200px; height: 200px; border-radius: 50%; background: radial-gradient(circle, rgba(56,189,248,0.1) 0%, transparent 70%); bottom: -60px; left: 20%; pointer-events: none; }
        .tele-zone.done { background: white; border: 1.5px solid var(--b200); box-shadow: var(--shadow-md); }
        .tele-zone.done::before, .tele-zone.done::after { display: none; }
        .tele-badge { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; background: rgba(255,255,255,0.15); border: 1px solid rgba(255,255,255,0.2); border-radius: 100px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--b200); margin-bottom: 10px; position: relative; z-index: 2; }
        .tele-badge-dot { width: 6px; height: 6px; border-radius: 50%; background: #10b981; animation: statusPulse 2s infinite; }
        .tele-zone.done .tele-badge { background: var(--b50); border-color: var(--b200); color: var(--b700); }
        .tele-title { font-family: var(--serif); font-size: 30px; color: white; font-weight: 300; margin: 0 0 10px; position: relative; z-index: 2; }
        .tele-zone.done .tele-title { color: var(--b950); }
        .tele-desc { font-size: 14.5px; color: rgba(255,255,255,0.75); margin: 0; max-width: 440px; line-height: 1.6; position: relative; z-index: 2; }
        .tele-zone.done .tele-desc { color: #64748b; }
        .tele-btn {
          display: inline-flex; align-items: center; gap: 10px; padding: 16px 32px; border-radius: 100px;
          font-size: 15px; font-weight: 700; text-decoration: none; font-family: var(--sans); cursor: pointer; border: none;
          position: relative; z-index: 2; transition: all 0.25s var(--ease-spring); white-space: nowrap;
          background: #10b981; color: white; box-shadow: 0 8px 32px -8px rgba(16,185,129,0.6);
        }
        .tele-btn:hover { transform: translateY(-3px) scale(1.02); box-shadow: 0 16px 40px -8px rgba(16,185,129,0.7); }
        .tele-btn:active { transform: translateY(-1px) scale(0.99); }
        .tele-btn.view { background: var(--b700); box-shadow: 0 8px 32px -8px rgba(3,105,161,0.5); }
        .tele-btn.view:hover { box-shadow: 0 16px 40px -8px rgba(3,105,161,0.6); }
        .tele-btn-icon { width: 36px; height: 36px; border-radius: 50%; background: rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; transition: transform 0.2s var(--ease-spring); }
        .tele-btn:hover .tele-btn-icon { transform: scale(1.1); }

        /* ── GRID & CARDS ── */
        .pad-grid { display: grid; grid-template-columns: minmax(0, 1fr) 400px; gap: 32px; align-items: start; margin-top: 40px; }
        .pd-left-col { display: flex; flex-direction: column; gap: 32px; min-width: 0; }
        .pd-right-col { display: flex; flex-direction: column; gap: 32px; }

        .pd-card {
          background: white; border-radius: 20px; border: 1px solid #e8eef4;
          box-shadow: var(--shadow-md); overflow: hidden;
          opacity: 0; animation: slideInUp 0.5s var(--ease) both;
        }
        .pd-card-header {
          padding: 24px 32px; border-bottom: 1px solid #f1f5f9;
          display: flex; align-items: center; justify-content: space-between;
        }
        .pd-card-header-left { display: flex; align-items: center; gap: 12px; }
        .pd-card-icon { width: 38px; height: 38px; border-radius: 11px; background: var(--b50); color: var(--b600); display: flex; align-items: center; justify-content: center; box-shadow: inset 0 1px 0 rgba(255,255,255,0.8); }
        .pd-card-title { font-family: var(--serif); font-size: 18px; font-weight: 400; color: var(--b950); margin: 0; }
        .pd-card-body { padding: 32px; display: flex; flex-direction: column; gap: 24px; }

        /* ── INFO ROWS ── */
        .pd-list-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 16px 0; border-bottom: 1px dashed #e2e8f0; }
        .pd-list-row:last-child { border-bottom: none; padding-bottom: 0; }
        .pd-info-label { font-size: 14px; color: #64748b; font-weight: 500; white-space: nowrap; }
        .pd-info-value { font-size: 14.5px; font-weight: 700; color: var(--b950); text-align: right; }

        /* ── RESCHEDULE FORM ── */
        .pd-section-desc { font-size: 14.5px; color: #64748b; margin-top: -12px; margin-bottom: 24px; line-height: 1.5; }
        .pd-form-field { display: flex; flex-direction: column; gap: 8px; margin-bottom: 20px; }
        .pd-label { font-size: 13.5px; font-weight: 700; color: #475569; }
        .pd-input { background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 14px; padding: 12px 16px; font-size: 14.5px; font-family: var(--sans); color: var(--b950); outline: none; transition: all 0.2s; }
        .pd-input:focus { border-color: var(--b600); box-shadow: 0 0 0 4px var(--b100); background: #fff; }

        .pd-slot-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(80px, 1fr)); gap: 10px; }
        .pd-slot { background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 12px; padding: 10px 6px; font-size: 13.5px; font-weight: 600; color: #475569; font-family: var(--sans); cursor: pointer; transition: all 0.2s; text-align: center; }
        .pd-slot:hover { border-color: var(--b400); background: var(--b50); color: var(--b800); transform: translateY(-1px); }
        .pd-slot.active { background: var(--b800); border-color: var(--b800); color: #fff; box-shadow: 0 4px 12px rgba(7,89,133,0.3); }
        .pd-slot-empty { display: flex; align-items: center; gap: 8px; border-radius: 14px; padding: 14px 16px; font-size: 14px; font-weight: 500; background: #fef2f2; border: 1px dashed #fca5a5; color: #dc2626; }

        .pd-btn-primary {
          display: inline-flex; align-items: center; justify-content: center; background: var(--b800); color: #fff;
          border-radius: 50px; padding: 14px 28px; font-size: 14.5px; font-weight: 700; font-family: var(--sans);
          cursor: pointer; border: none; transition: background 0.2s, transform 0.2s; box-shadow: 0 6px 16px rgba(7,89,133,0.3); white-space: nowrap; width: 100%;
        }
        .pd-btn-primary:hover:not(:disabled) { background: var(--b900); transform: translateY(-2px); }
        .pd-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; box-shadow: none; transform: none; }

        /* ── CLEAN CANCEL BUTTON ── */
        .pd-btn-cancel-outline {
          display: inline-flex; align-items: center; justify-content: center;
          background: #fff; color: #dc2626; border: 1.5px solid #fecaca;
          border-radius: 12px; padding: 12px 24px; font-size: 14px; font-weight: 700; font-family: var(--sans);
          cursor: pointer; transition: all 0.2s; width: 100%;
        }
        .pd-btn-cancel-outline:hover:not(:disabled) { background: #fef2f2; border-color: #f87171; }
        .pd-btn-cancel-outline:disabled { opacity: 0.5; cursor: not-allowed; }

        /* ── DOCTOR PROFILE ── */
        .dossier-avatar-wrap { position: relative; margin-bottom: 8px; }
        .dossier-avatar { width: 100px; height: 100px; border-radius: 50%; object-fit: cover; border: 4px solid white; box-shadow: 0 8px 24px rgba(8,47,73,0.12); }
        .dossier-avatar-fallback { width: 100px; height: 100px; border-radius: 50%; background: linear-gradient(135deg, var(--b100), var(--b200)); border: 4px solid white; box-shadow: 0 8px 24px rgba(8,47,73,0.12); display: flex; align-items: center; justify-content: center; font-family: var(--serif); font-size: 40px; color: var(--b700); }
        .dossier-name { font-family: var(--serif); font-size: 24px; font-weight: 400; color: var(--b950); margin: 0 0 6px; }
        .pd-doctor-spec { font-size: 13.5px; font-weight: 700; color: var(--b600); background: var(--b50); border-radius: 50px; padding: 6px 16px; display: inline-block; margin-bottom: 24px; border: 1px solid var(--b200); }
        
        .pd-doc-bio { font-size: 14px; color: #64748b; line-height: 1.6; margin: 0 0 24px 0; text-align: center; font-style: italic; }
        
        .pd-doc-stats { display: flex; flex-direction: column; gap: 16px; width: 100%; text-align: left; background: #f8fafc; padding: 20px; border-radius: 16px; border: 1px solid #e2e8f0; }
        .pd-doc-stat-row { display: flex; align-items: flex-start; gap: 12px; }
        .pd-doc-stat-icon { color: var(--b600); flex-shrink: 0; margin-top: 2px;}
        .pd-doc-stat-text { color: var(--b950); font-weight: 600; font-size: 14px; }
        .pd-doc-stat-label { color: #94a3b8; font-weight: 700; display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }

        /* ── PREP DETAILS ── */
        .pd-prep-subtitle { font-size: 15px; font-weight: 700; color: var(--b950); margin: 0 0 12px; }
        .pd-prep-list { margin: 0 0 24px; padding-left: 20px; font-size: 14.5px; color: #475569; line-height: 1.6; }
        .pd-prep-list li { margin-bottom: 8px; }
        .pd-prep-text { font-size: 14.5px; color: #475569; line-height: 1.6; margin: 0; }

        .pd-spinner { width: 16px; height: 16px; border-radius: 50%; border: 2.5px solid rgba(255,255,255,0.3); border-top-color: #fff; animation: spin .8s linear infinite; display: inline-block; }
        .pd-btn-loading { display: inline-flex; align-items: center; gap: 8px; }

        /* ════ RESPONSIVE ════ */
        @media (max-width: 900px) {
          .pad-grid { grid-template-columns: 1fr; }
        }

        @media (max-width: 768px) {
          .pd-sidebar       { display: none; }
          .pd-mobile-nav    { display: block !important; }
          .pd-mobile-header { display: flex; }
          .pd-layout        { flex-direction: column; }
          .pd-main          { padding-bottom: 80px; }
          
          .pad-hero { padding: 24px 20px 64px; }
          .pad-hero-title { font-size: 38px; }
          .pad-body { padding: 0 20px 100px; }
          .pad-hero-top { flex-direction: column; align-items: flex-start; gap: 16px; border-bottom: none; margin-bottom: 24px; padding-bottom: 0; }
          .pad-status-pill { align-self: flex-start; }
        }

        /* ════ MOBILE BOTTOM NAV (Desktop Hide Fix) ════ */
        .pd-mobile-nav {
          display: none !important;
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
            </Link>
            <Link to="/doctors" className="pd-nav-item">
              <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
              Find a Doctor
            </Link>
            <Link to="/profile/patient" className="pd-nav-item">
              <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
              My Profile
            </Link>
          </div>

          <div className="pd-nav-section" >
            <span className="pd-nav-label">Notification Settings</span>
            
            {/* 1. Push Notifications Toggle */}
            <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3, duration: 0.3 }}>
              <label className="pd-toggle-wrapper">
                <div className="pd-toggle-label-group">
                  <div className="pd-nav-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                  </div>
                  Browser Alerts
                </div>
                <div className="pd-switch">
                  <input type="checkbox" checked={notificationsEnabled} onChange={handleToggleNotifications} disabled={isTogglingAlerts} />
                  <span className="pd-slider"></span>
                </div>
              </label>
            </motion.div>

            {/* 2. Email Notifications Toggle */}
            <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35, duration: 0.3 }}>
              <label className="pd-toggle-wrapper">
                <div className="pd-toggle-label-group">
                  <div className="pd-nav-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                  </div>
                  Email Alerts
                </div>
                <div className="pd-switch">
                  <input type="checkbox" checked={emailEnabled} onChange={handleToggleEmail} disabled={isTogglingEmail} />
                  <span className="pd-slider"></span>
                </div>
              </label>
            </motion.div>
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
                <div className="pd-mobile-header-name">{name}</div>
                <div className="pd-mobile-header-role">Patient Portal</div>
              </div>
            </div>
          </header>

          {/* ══ UNIFIED HERO ══ */}
          <header className="pad-hero">
            <div className="pad-hero-inner">
              
              {/* Top Row (Back Button & Status) */}
              <div className="pad-hero-top">
                <div className="pad-topbar-left">
                  <Link to="/appointments/patient" className="pad-back-btn">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                    Appointments
                  </Link>
                </div>
                <span className="pad-status-pill" style={{ background: cfg.bg, borderColor: cfg.border, color: cfg.text }}>
                  <span className="pad-status-dot" style={{ background: cfg.dot }} />
                  {cfg.label}
                </span>
              </div>

              {/* TITLE & META */}
              <p className="pad-hero-kicker">My Bookings</p>
              <h1 className="pad-hero-title">Appointment <em>Details</em></h1>
              <div className="pad-hero-meta">
                <span className="pad-hero-meta-chip">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/></svg>
                  {dt.toLocaleDateString(undefined, { weekday:'short', month:'short', day:'numeric', year:'numeric' })}
                </span>
                <span className="pad-hero-meta-chip">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  {dt.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}
                </span>
                <span className="pad-hero-meta-chip">
                  {appointment.mode === 'f2f' ? '🏥 In-Clinic' : '💻 Teleconsultation'}
                </span>
              </div>

            </div>
          </header>

          <main className="pad-body">

            {errorMsg && (
              <div className="pd-alert pd-alert-error">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="pd-alert pd-alert-success">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                {successMsg}
              </div>
            )}

            {/* ── TELECONSULT SMART ZONE ── */}
            {showConsultationRoom && (
              <div className={`tele-zone ${isCompleted ? 'done' : ''}`}>
                <div>
                  <div className="tele-badge">
                    {!isCompleted && <span className="tele-badge-dot" />}
                    {isCompleted ? 'Session Ended' : 'Live Session Available'}
                  </div>
                  <h3 className="tele-title">{isCompleted ? 'Consultation Recap' : 'Virtual Consultation Room'}</h3>
                  <p className="tele-desc">
                    {isCompleted 
                      ? "Your session has ended. Enter the room to view chat logs and unlock your medical summary."
                      : "Your appointment is confirmed. Join the virtual waiting room and begin your consultation when ready."}
                  </p>
                </div>
                <Link to={`/consultation/${appointment.id}`} className={`tele-btn ${isCompleted ? 'view' : ''}`}>
                  <span className="tele-btn-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      {isCompleted ? (
                        <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></>
                      ) : (
                        <><polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" ry="2" /></>
                      )}
                    </svg>
                  </span>
                  {isCompleted ? "View Medical Summary" : "Enter Waiting Room"}
                </Link>
              </div>
            )}

            <div className="pad-grid">
              <div className="pd-left-col">
                
                {/* ── OVERVIEW CARD ── */}
                <div className="pd-card">
                  <div className="pd-card-header">
                    <div className="pd-card-header-left">
                      <div className="pd-card-icon">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/></svg>
                      </div>
                      <h2 className="pd-card-title">Overview</h2>
                    </div>
                  </div>
                  <div className="pd-card-body">
                    <div className="pd-list-row">
                      <span className="pd-info-label">Date</span>
                      <span className="pd-info-value">{dt.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</span>
                    </div>
                    <div className="pd-list-row">
                      <span className="pd-info-label">Time</span>
                      <span className="pd-info-value">{dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                    <div className="pd-list-row">
                      <span className="pd-info-label">Mode</span>
                      <span className="pd-info-value">{appointment.mode === "f2f" ? "🏥 Face-to-face Clinic" : "💻 Online Teleconsultation"}</span>
                    </div>
                    <div className="pd-list-row">
                      <span className="pd-info-label">Reason</span>
                      <span className="pd-info-value">{appointment.reason || "No reason provided"}</span>
                    </div>
                    <div className="pd-list-row">
                      <span className="pd-info-label">Booked On</span>
                      <span className="pd-info-value" style={{fontWeight: 500}}>{createdAt.toLocaleDateString()} at {createdAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                    {appointment.rescheduled_by && (
                      <div className="pd-list-row">
                        <span className="pd-info-label">Rescheduled By</span>
                        <span className="pd-info-value">{appointment.rescheduled_by === "patient" ? "You" : "Doctor"}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* ── MANAGE APPOINTMENT (Unified Card) ── */}
                {canModify && (
                  <div className="pd-card">
                    <div className="pd-card-header">
                      <div className="pd-card-header-left">
                        <div className="pd-card-icon" style={{ background: '#f1f5f9', color: '#475569' }}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
                        </div>
                        <h2 className="pd-card-title">Manage Appointment</h2>
                      </div>
                    </div>
                    
                    <div className="pd-card-body">
                      
                      {/* Reschedule Section */}
                      <div>
                        <h3 style={{ fontSize: '15px', color: 'var(--b950)', marginBottom: '8px' }}>Reschedule Date & Time</h3>
                        <p className="pd-section-desc" style={{ marginBottom: '16px' }}>Choose a new date and pick from the available time slots.</p>

                        <div className="pd-form-field">
                          <input
                            type="date"
                            className="pd-input"
                            value={rescheduleDate}
                            onChange={(e) => setRescheduleDate(e.target.value)}
                            min={new Date().toISOString().split("T")[0]}
                          />
                        </div>

                        {rescheduleDate && (
                          <div className="pd-form-field" style={{ marginTop: '16px' }}>
                            <label className="pd-label">Available Time Slots</label>
                            {!availability ? (
                              <div className="pd-slot-empty">Doctor unavailable on this date.</div>
                            ) : generatedSlots.length === 0 ? (
                              <div className="pd-slot-empty">No slots available.</div>
                            ) : (
                              <div className="pd-slot-grid">
                                {generatedSlots.map((slot) => (
                                  <button
                                    key={slot}
                                    type="button"
                                    onClick={() => setSelectedSlot(slot)}
                                    className={`pd-slot ${selectedSlot === slot ? "active" : ""}`}
                                  >
                                    {formatTime(slot)}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        <button 
                          onClick={handleReschedule} 
                          disabled={actionLoading || !rescheduleDate || !selectedSlot} 
                          className="pd-btn-primary" 
                          style={{ marginTop: '16px', borderRadius: '12px' }}
                        >
                          {actionLoading ? "Processing…" : "Confirm Reschedule"}
                        </button>
                      </div>

                      <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '8px 0' }} />

                      {/* Cancel Section */}
                      <div>
                        <h3 style={{ fontSize: '15px', color: '#dc2626', marginBottom: '8px' }}>Cancel Appointment</h3>
                        <p className="pd-section-desc" style={{ marginBottom: '16px' }}>This will immediately remove your booking. This action cannot be undone.</p>
                        
                        <button 
                          onClick={handleCancel} 
                          disabled={actionLoading} 
                          className="pd-btn-cancel-outline"
                        >
                          {actionLoading ? "Processing…" : "Cancel Appointment"}
                        </button>
                      </div>

                    </div>
                  </div>
                )}
              </div>

              {/* ── RIGHT COLUMN ── */}
              <aside className="pd-right-col">
                
                {/* DOCTOR PROFILE CARD */}
                <div className="pd-card">
                  <div className="pd-card-header">
                    <h2 className="pd-card-title">Provider Details</h2>
                  </div>
                  <div className="pd-card-body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', paddingTop: '32px' }}>
                    <div className="dossier-avatar-wrap">
                      {appointment.doctor_avatar ? (
                        <img src={appointment.doctor_avatar} alt={appointment.doctor_name} className="dossier-avatar" />
                      ) : (
                        <div className="dossier-avatar-fallback">{appointment.doctor_name?.charAt(0)?.toUpperCase() || "D"}</div>
                      )}
                    </div>
                    
                    <h3 className="dossier-name" style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
                      Dr. {appointment.doctor_name}
                      {appointment.doctor_verified && (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="#10b981" stroke="#fff" strokeWidth="2" style={{ flexShrink: 0 }}><circle cx="12" cy="12" r="10"/><path d="M9 12l2 2 4-4"/></svg>
                      )}
                    </h3>
                    <span className="pd-doctor-spec">{appointment.doctor_specialization}</span>

                    {appointment.doctor_bio && (
                      <p className="pd-doc-bio">"{appointment.doctor_bio}"</p>
                    )}

                    <div className="pd-doc-stats">
                      {appointment.doctor_clinic && (
                        <div className="pd-doc-stat-row">
                          <div className="pd-doc-stat-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg></div>
                          <div>
                            <span className="pd-doc-stat-label">Clinic</span>
                            <span className="pd-doc-stat-text">{appointment.doctor_clinic}</span>
                          </div>
                        </div>
                      )}
                      
                      {appointment.doctor_experience && (
                        <div className="pd-doc-stat-row">
                          <div className="pd-doc-stat-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg></div>
                          <div>
                            <span className="pd-doc-stat-label">Experience</span>
                            <span className="pd-doc-stat-text">{appointment.doctor_experience} Years</span>
                          </div>
                        </div>
                      )}

                      {appointment.doctor_languages && (
                        <div className="pd-doc-stat-row">
                          <div className="pd-doc-stat-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg></div>
                          <div>
                            <span className="pd-doc-stat-label">Languages</span>
                            <span className="pd-doc-stat-text">{appointment.doctor_languages}</span>
                          </div>
                        </div>
                      )}

                      {appointment.doctor_fee && (
                        <div className="pd-doc-stat-row">
                          <div className="pd-doc-stat-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M12 12h.01"/><path d="M17 12h.01"/><path d="M7 12h.01"/></svg></div>
                          <div>
                            <span className="pd-doc-stat-label">Consultation Fee</span>
                            <span className="pd-doc-stat-text">{appointment.doctor_fee}</span>
                          </div>
                        </div>
                      )}

                      {appointment.doctor_qualifications && (
                        <div className="pd-doc-stat-row">
                          <div className="pd-doc-stat-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg></div>
                          <div>
                            <span className="pd-doc-stat-label">Qualifications</span>
                            <span className="pd-doc-stat-text">{appointment.doctor_qualifications}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* PREP CARD */}
                <div className="pd-card" style={{ background: '#f8fafc', boxShadow: 'none', border: '1px solid #e2e8f0' }}>
                  <div className="pd-card-header">
                    <h2 className="pd-card-title" style={{ fontSize: 18 }}>Good to Know</h2>
                  </div>
                  <div className="pd-card-body">
                    <div>
                      <h4 className="pd-prep-subtitle">Before your session</h4>
                      <ul className="pd-prep-list">
                        <li>Find a quiet, well-lit environment.</li>
                        <li>Ensure you have a stable internet connection.</li>
                        <li>Have your ID and past medical records ready.</li>
                      </ul>
                    </div>

                    <div>
                      <h4 className="pd-prep-subtitle">Fees & Billing</h4>
                      <p className="pd-prep-text">Consultation fees are determined by the doctor at the end of the session. You will need to complete payment to unlock your medical summary and prescription.</p>
                    </div>
                  </div>
                </div>

              </aside>
            </div>

          </main>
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

function formatTime(time24) {
  const [hourStr, minute] = time24.split(":");
  let hour = parseInt(hourStr, 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${hour}:${minute} ${ampm}`;
}