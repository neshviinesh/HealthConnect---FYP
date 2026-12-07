import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { createNotification } from "../lib/notifications";
import { requestFirebaseToken } from "../lib/firebase";
import { motion } from "framer-motion";

const STATUS_CONFIG = {
  pending:   { bg: "#fffbeb", border: "#fde68a", text: "#d97706", dot: "#f59e0b",  label: "Pending Review",  glow: "rgba(245,158,11,0.2)" },
  confirmed: { bg: "#f0fdf4", border: "#bbf7d0", text: "#16a34a", dot: "#22c55e",  label: "Confirmed",       glow: "rgba(34,197,94,0.2)"  },
  completed: { bg: "#f0f9ff", border: "#bae6fd", text: "#0284c7", dot: "#0ea5e9",  label: "Completed",       glow: "rgba(14,165,233,0.2)" },
  cancelled: { bg: "#f8fafc", border: "#e2e8f0", text: "#64748b", dot: "#94a3b8",  label: "Cancelled",       glow: "rgba(148,163,184,0.2)"},
  rejected:  { bg: "#fef2f2", border: "#fecaca", text: "#dc2626", dot: "#ef4444",  label: "Rejected",        glow: "rgba(239,68,68,0.2)"  },
};

function evaluateVitals(vitals, patientHeight) {
  if (!vitals) return [];
  const results = [];
  if (vitals.blood_oxygen) {
    const o2 = Number(vitals.blood_oxygen);
    let status = 'success'; let text = 'Normal';
    if (o2 < 90) { status = 'danger'; text = 'Critical Low'; }
    else if (o2 < 95) { status = 'warning'; text = 'Below Normal'; }
    results.push({ label: 'SpO₂', value: `${o2}%`, status, text, icon: '🫁' });
  }
  if (vitals.heart_rate) {
    const hr = Number(vitals.heart_rate);
    let status = 'success'; let text = 'Normal';
    if (hr < 60) { status = 'warning'; text = 'Bradycardia'; }
    else if (hr > 100 && hr <= 120) { status = 'warning'; text = 'Elevated'; }
    else if (hr > 120) { status = 'danger'; text = 'Tachycardia'; }
    results.push({ label: 'Heart Rate', value: `${hr}`, unit: 'bpm', status, text, icon: '♥' });
  }
  if (vitals.blood_pressure) {
    const parts = vitals.blood_pressure.split('/');
    if (parts.length === 2) {
      const sys = Number(parts[0]); const dia = Number(parts[1]);
      let status = 'success'; let text = 'Normal';
      if (sys >= 140 || dia >= 90) { status = 'danger'; text = 'Stage 2'; }
      else if (sys >= 130 || dia >= 85) { status = 'warning'; text = 'Stage 1'; }
      else if (sys > 120 && dia < 85) { status = 'warning'; text = 'Elevated'; }
      else if (sys < 90 || dia < 60) { status = 'warning'; text = 'Hypotension'; }
      results.push({ label: 'Blood Pressure', value: vitals.blood_pressure, unit: 'mmHg', status, text, icon: '🩺' });
    }
  }
  if (vitals.temperature) {
    const t = Number(vitals.temperature);
    let status = 'success'; let text = 'Normal';
    if (t < 36.1) { status = 'warning'; text = 'Low'; }
    else if (t > 37.2 && t <= 38.0) { status = 'warning'; text = 'Low-grade'; }
    else if (t > 38.0) { status = 'danger'; text = 'High Fever'; }
    results.push({ label: 'Temperature', value: `${t}`, unit: '°C', status, text, icon: '🌡' });
  }
  if (vitals.weight && patientHeight) {
    const w = Number(vitals.weight); const h = Number(patientHeight) / 100;
    const bmi = (w / (h * h)).toFixed(1);
    let status = 'success'; let text = 'Healthy';
    if (bmi < 18.5) { status = 'warning'; text = 'Underweight'; }
    else if (bmi >= 30) { status = 'danger'; text = 'Obese'; }
    else if (bmi >= 25) { status = 'warning'; text = 'Overweight'; }
    results.push({ label: 'BMI', value: bmi, unit: '', status, text, icon: '⚖' });
  }
  return results;
}

/* ── MICRO-COMPONENTS ── */
function VitalCard({ vital, delay = 0 }) {
  const colors = { success: { bg: '#d1fae5', text: '#059669', bar: '#22c55e' }, warning: { bg: '#fef3c7', text: '#d97706', bar: '#f59e0b' }, danger: { bg: '#fee2e2', text: '#dc2626', bar: '#ef4444' } };
  const c = colors[vital.status];
  return (
    <div className="vital-card" style={{ animationDelay: `${delay}ms` }}>
      <div className="vital-icon-wrap">{vital.icon}</div>
      <div className="vital-content">
        <span className="vital-label">{vital.label}</span>
        <div className="vital-value-row">
          <span className="vital-value">{vital.value}</span>
          {vital.unit && <span className="vital-unit">{vital.unit}</span>}
        </div>
        <span className="vital-badge" style={{ background: c.bg, color: c.text }}>{vital.text}</span>
      </div>
      <div className="vital-accent-bar" style={{ background: c.bar }} />
    </div>
  );
}

function InfoRow({ label, value, icon, delay = 0 }) {
  return (
    <div className="info-row" style={{ animationDelay: `${delay}ms` }}>
      {icon && <span className="info-row-icon">{icon}</span>}
      <span className="info-row-label">{label}</span>
      <span className="info-row-value">{value}</span>
    </div>
  );
}

export default function DoctorAppointmentDetails() {
  const { id } = useParams();
  const { user, profile } = useAuth();
  
  // Sidebar State
  const [pendingCount, setPendingCount] = useState(0);

  // Detail Page State
  const [appointment, setAppointment] = useState(null);
  const [patientVitals, setPatientVitals] = useState(null);
  const [patientMeds, setPatientMeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [confirmAction, setConfirmAction] = useState(null);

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
    async function loadData() {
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

      // Fetch sidebar pending count
      const { count } = await supabase
        .from("appointments")
        .select("*", { count: 'exact', head: true })
        .eq("doctor_id", user.id)
        .eq("status", "pending");
      if (count !== null) setPendingCount(count);

      // Fetch Appointment Details
      const { data, error } = await supabase.from("appointments").select("*").eq("id", id).eq("doctor_id", user.id).single();
      if (error) { setLoading(false); return; }
      
      const { data: patientData } = await supabase.from("profiles").select("*").eq("id", data.patient_id).maybeSingle();
      
      setAppointment({
        ...data,
        patient_name: patientData?.full_name || "Unknown Patient",
        patient_phone: patientData?.phone_number || "-",
        patient_ic: patientData?.ic_number || "-",
        patient_avatar: patientData?.avatar_url || "",
        patient_age: patientData?.age || "-",
        patient_gender: patientData?.gender || "-",
        patient_blood_type: patientData?.blood_type || "-",
        patient_height_raw: patientData?.height || null,
        patient_height: patientData?.height ? `${patientData.height} cm` : "-",
        patient_weight: patientData?.weight ? `${patientData.weight} kg` : "-",
        patient_allergies: patientData?.allergies || "None reported",
        patient_emergency: patientData?.emergency_contact || "-",
      });

      const { data: vitalsData } = await supabase.from("patient_vitals").select("*").eq("patient_id", data.patient_id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (vitalsData) setPatientVitals(vitalsData);
      
      const { data: medsData } = await supabase.from("patient_medications").select("*").eq("patient_id", data.patient_id).eq("status", "active");
      if (medsData) setPatientMeds(medsData);
      
      setLoading(false);
    }
    loadData();
  }, [id, user]);

  async function updateStatus(newStatus) {
    if (!appointment) return;
    setActionLoading(true);
    setErrorMsg(""); setSuccessMsg(""); setConfirmAction(null);
    const updatePayload = newStatus === "cancelled" ? { status: "cancelled", cancelled_by: "doctor" } : { status: newStatus };
    const { error } = await supabase.from("appointments").update(updatePayload).eq("id", appointment.id).eq("doctor_id", user.id);
    if (error) { setActionLoading(false); setErrorMsg(error.message); return; }
    
    const dt = new Date(appointment.appointment_time);
    const timeStr = `${dt.toLocaleDateString()} at ${dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    const notifs = {
      confirmed: { title: "Appointment Approved", message: `Your appointment on ${timeStr} has been approved.`, type: "appointment_confirmed" },
      rejected:  { title: "Appointment Rejected", message: `Your appointment on ${timeStr} has been rejected.`,  type: "appointment_rejected"  },
      cancelled: { title: "Appointment Cancelled", message: `Your appointment on ${timeStr} was cancelled by the doctor.`, type: "appointment_cancelled" },
    };
    
    if (notifs[newStatus]) {
      await createNotification({ userId: appointment.patient_id, ...notifs[newStatus], relatedAppointmentId: appointment.id });
      setSuccessMsg(`Appointment ${newStatus} successfully.`);
    }
    
    setAppointment(prev => ({ ...prev, ...updatePayload }));
    if (newStatus === 'rejected') setPendingCount(prev => Math.max(0, prev - 1));
    if (newStatus === 'confirmed' && appointment.status === 'pending') setPendingCount(prev => Math.max(0, prev - 1));
    
    setActionLoading(false);
  }

  // Sidebar Variables
  const doctorName = profile?.full_name?.trim() || "Doctor";
  const clinicName = profile?.clinic_name || "HealthConnect Clinic";
  const docInitials = doctorName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  const navLinks = [
    { to: "/dashboard/doctor",    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>, label: "Dashboard" },
    { to: "/appointments/doctor", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>, label: "Appointments", badge: pendingCount > 0 ? pendingCount : null, active: true },
    { to: "/doctor/availability", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/></svg>, label: "Availability" },
    { to: "/profile/doctor",      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>, label: "My Profile"   },
    { to: "/analytics/doctor",    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>, label: "Analytics"    },
  ];

  if (loading) return (
    <div className="loading-screen">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');
        .loading-screen { display:flex; min-height:100vh; background:#f8fafc; align-items:center; justify-content:center; flex-direction:column; gap:20px; font-family:'DM Sans',sans-serif; }
        .loading-pulse { width:56px; height:56px; border-radius:50%; background:linear-gradient(135deg,#0284c7,#0ea5e9); animation:pulse-ring 1.4s ease infinite; box-shadow:0 0 0 0 rgba(2,132,199,0.4); }
        @keyframes pulse-ring { 0%{box-shadow:0 0 0 0 rgba(2,132,199,0.4);} 70%{box-shadow:0 0 0 20px rgba(2,132,199,0);} 100%{box-shadow:0 0 0 0 rgba(2,132,199,0);} }
        .loading-text { font-size:15px; font-weight:600; color:#64748b; letter-spacing:0.03em; }
        .loading-dot { display:inline-block; animation:dots 1.4s infinite; } 
        .loading-dot:nth-child(2){animation-delay:.2s} .loading-dot:nth-child(3){animation-delay:.4s}
        @keyframes dots { 0%,80%,100%{opacity:0;transform:translateY(0)} 40%{opacity:1;transform:translateY(-4px)} }
      `}</style>
      <div className="loading-pulse" />
      <p className="loading-text">Loading patient dossier<span className="loading-dot">.</span><span className="loading-dot">.</span><span className="loading-dot">.</span></p>
    </div>
  );

  if (!appointment) return (
    <div style={{ display:'flex', minHeight:'100vh', background:'#f8fafc', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:16, fontFamily:"'DM Sans',sans-serif" }}>
      <div style={{ fontSize:64 }}>🔍</div>
      <p style={{ fontWeight:700, fontSize:20, color:'#082f49' }}>Appointment not found</p>
      <Link to="/appointments/doctor" style={{ color:'#0284c7', textDecoration:'none', fontWeight:600, padding:'10px 24px', background:'#e0f2fe', borderRadius:50 }}>← Back to Appointments</Link>
    </div>
  );

  const dt = new Date(appointment.appointment_time);
  const createdAt = new Date(appointment.created_at);
  const showPendingActions = appointment.status === "pending";
  const showConfirmedActions = appointment.status === "confirmed";
  const isCompleted = appointment.status === "completed" || appointment.consultation_status === "completed";
  const showConsultationRoom = (appointment.status === "confirmed" || isCompleted) && appointment.mode !== "f2f";
  const cfg = STATUS_CONFIG[appointment.status] || STATUS_CONFIG.cancelled;
  const evaluatedVitals = evaluateVitals(patientVitals, appointment.patient_height_raw);

  const tabs = [
    { id: "overview", label: "Overview", icon: "📋" },
    { id: "vitals", label: "Vitals", icon: "💓", badge: evaluatedVitals.filter(v => v.status !== 'success').length || null },
    { id: "medications", label: "Medications", icon: "💊", badge: patientMeds.length || null },
  ];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --b950: #082f49; --b900: #0c4a6e; --b800: #075985; --b700: #0369a1;
          --b600: #0284c7; --b500: #0ea5e9; --b400: #38bdf8; --b300: #7dd3fc;
          --b200: #bae6fd; --b100: #e0f2fe; --b50: #f0f9ff; --white: #ffffff;
          --sans: 'DM Sans', sans-serif; --serif: 'Fraunces', serif;
          --ease: cubic-bezier(0.16, 1, 0.3, 1);
          --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
          --shadow-sm: 0 1px 3px rgba(8,47,73,0.06), 0 1px 2px rgba(8,47,73,0.04);
          --shadow-md: 0 4px 16px rgba(8,47,73,0.08), 0 2px 6px rgba(8,47,73,0.04);
          --shadow-lg: 0 12px 40px rgba(8,47,73,0.12), 0 4px 12px rgba(8,47,73,0.06);
          --shadow-xl: 0 24px 64px rgba(8,47,73,0.16), 0 8px 24px rgba(8,47,73,0.08);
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

        /* ════ MAIN CONTENT ════ */
        .pd-main { flex: 1; display: flex; flex-direction: column; min-width: 0; position: relative; padding-bottom: 100px; }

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

        /* ══════ ALERTS ══════ */
        .pad-alert { display: flex; align-items: center; gap: 12px; padding: 16px 20px; border-radius: 14px; font-size: 14px; font-weight: 500; margin-bottom: 24px; border: 1px solid; animation: slideInUp 0.4s var(--ease) both; }
        .pad-alert-icon { width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .pad-alert-error { background: #fef2f2; border-color: #fecaca; color: #dc2626; }
        .pad-alert-error .pad-alert-icon { background: #fee2e2; }
        .pad-alert-success { background: #f0fdf4; border-color: #bbf7d0; color: #16a34a; }
        .pad-alert-success .pad-alert-icon { background: #dcfce7; }

        /* ══════ TELE ZONE ══════ */
        .tele-zone {
          width: 100%; margin-top: 32px;
          background: linear-gradient(135deg, #0c4a6e 0%, #075985 50%, #0369a1 100%);
          border-radius: 24px; padding: 36px 40px; margin-bottom: 32px;
          display: flex; align-items: center; justify-content: space-between; gap: 24px; flex-wrap: wrap;
          position: relative; overflow: hidden;
          box-shadow: var(--shadow-lg), 0 0 0 1px rgba(56,189,248,0.1);
          opacity: 0; animation: slideInUp 0.6s var(--ease) 0.15s both;
        }
        .tele-zone::before {
          content: ''; position: absolute; width: 320px; height: 320px; border-radius: 50%;
          background: radial-gradient(circle, rgba(14,165,233,0.2) 0%, transparent 70%);
          top: -100px; right: -80px; pointer-events: none;
        }
        .tele-zone::after {
          content: ''; position: absolute; width: 200px; height: 200px; border-radius: 50%;
          background: radial-gradient(circle, rgba(56,189,248,0.1) 0%, transparent 70%);
          bottom: -60px; left: 20%; pointer-events: none;
        }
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

        /* ══════ TWO-COL GRID ══════ */
        .pad-grid { display: grid; grid-template-columns: minmax(0, 1fr) 400px; gap: 32px; align-items: start; }

        /* ══════ CARDS ══════ */
        .pad-card {
          background: white; border-radius: 20px; border: 1px solid #e8eef4;
          box-shadow: var(--shadow-md); overflow: hidden;
          opacity: 0; animation: slideInUp 0.5s var(--ease) both;
        }
        .pad-card-header {
          padding: 22px 28px; border-bottom: 1px solid #f1f5f9;
          display: flex; align-items: center; justify-content: space-between;
        }
        .pad-card-header-left { display: flex; align-items: center; gap: 12px; }
        .pad-card-icon { width: 38px; height: 38px; border-radius: 11px; background: var(--b50); color: var(--b600); display: flex; align-items: center; justify-content: center; box-shadow: inset 0 1px 0 rgba(255,255,255,0.8); }
        .pad-card-title { font-family: var(--serif); font-size: 18px; font-weight: 400; color: var(--b950); margin: 0; }
        .pad-card-subtitle { font-size: 12.5px; color: #94a3b8; font-weight: 500; margin-top: 2px; }

        /* ══════ TABS (inside card) ══════ */
        .tab-bar { display: flex; gap: 4px; padding: 6px; background: #f8fafc; border-radius: 14px; margin: 0 28px 24px; }
        .tab-btn {
          flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px;
          padding: 9px 12px; border-radius: 10px; font-size: 13px; font-weight: 600; font-family: var(--sans);
          cursor: pointer; border: none; background: transparent; color: #64748b;
          transition: all 0.2s var(--ease); position: relative; white-space: nowrap;
        }
        .tab-btn:hover { color: var(--b700); background: rgba(2,132,199,0.05); }
        .tab-btn.active { background: white; color: var(--b800); box-shadow: 0 2px 8px rgba(8,47,73,0.08), 0 1px 2px rgba(8,47,73,0.04); }
        .tab-badge { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; border-radius: 50%; background: #fef3c7; color: #d97706; font-size: 10px; font-weight: 800; }
        .tab-badge.danger { background: #fee2e2; color: #dc2626; }
        .tab-content { padding: 0 28px 28px; }

        /* ══════ INFO ROWS ══════ */
        .info-rows-wrap { display: flex; flex-direction: column; gap: 0; }
        .info-row {
          display: flex; align-items: center; gap: 12px; padding: 14px 0;
          border-bottom: 1px solid #f1f5f9; opacity: 0; animation: slideInUp 0.4s var(--ease) both;
        }
        .info-row:last-child { border-bottom: none; }
        .info-row-icon { font-size: 16px; width: 32px; text-align: center; flex-shrink: 0; }
        .info-row-label { font-size: 13.5px; color: #64748b; font-weight: 500; flex: 1; }
        .info-row-value { font-size: 14px; font-weight: 700; color: var(--b950); text-align: right; }
        .info-row-value.mono { font-family: 'SF Mono', 'Fira Code', monospace; font-size: 13px; }

        /* ══════ VITALS ══════ */
        .vitals-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .vital-card {
          background: #f8fafc; border: 1px solid #e8eef4; border-radius: 16px;
          padding: 14px 16px 14px 14px; display: flex; align-items: flex-start; gap: 12px;
          position: relative; overflow: hidden; cursor: default;
          opacity: 0; animation: slideInUp 0.4s var(--ease) both;
          transition: transform 0.2s var(--ease-spring), box-shadow 0.2s var(--ease);
        }
        .vital-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
        .vital-icon-wrap { font-size: 20px; line-height: 1; flex-shrink: 0; margin-top: 2px; }
        .vital-content { flex: 1; min-width: 0; }
        .vital-label { font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em; display: block; margin-bottom: 4px; }
        .vital-value-row { display: flex; align-items: baseline; gap: 4px; margin-bottom: 6px; }
        .vital-value { font-size: 22px; font-weight: 800; color: var(--b950); line-height: 1; }
        .vital-unit { font-size: 12px; font-weight: 600; color: #94a3b8; }
        .vital-badge { display: inline-block; padding: 3px 8px; border-radius: 6px; font-size: 10.5px; font-weight: 700; }
        .vital-accent-bar { position: absolute; top: 0; right: 0; width: 3px; height: 100%; border-radius: 0 16px 16px 0; }
        .vitals-empty { text-align: center; padding: 32px; color: #94a3b8; }
        .vitals-empty-icon { font-size: 36px; margin-bottom: 8px; }
        .vitals-empty-text { font-size: 14px; font-weight: 500; }

        /* ══════ MEDICATIONS ══════ */
        .med-list { display: flex; flex-direction: column; gap: 10px; }
        .med-item {
          display: flex; align-items: center; gap: 14px; padding: 14px 16px;
          background: #f8fafc; border: 1px solid #e8eef4; border-radius: 14px;
          opacity: 0; animation: slideInUp 0.4s var(--ease) both;
          transition: all 0.2s var(--ease);
        }
        .med-item:hover { background: var(--b50); border-color: var(--b200); transform: translateX(3px); }
        .med-icon { width: 36px; height: 36px; border-radius: 10px; background: white; border: 1px solid var(--b200); display: flex; align-items: center; justify-content: center; font-size: 16px; flex-shrink: 0; box-shadow: var(--shadow-sm); }
        .med-name { font-size: 14px; font-weight: 700; color: var(--b950); margin-bottom: 2px; }
        .med-dosage { font-size: 12.5px; color: #64748b; font-weight: 500; }
        .med-empty { text-align: center; padding: 32px; color: #94a3b8; }

        /* ══════ RIGHT SIDEBAR ══════ */
        .dossier-card { background: white; border-radius: 20px; border: 1px solid #e8eef4; box-shadow: var(--shadow-md); overflow: hidden; opacity: 0; animation: slideInUp 0.5s var(--ease) 0.1s both; }
        .dossier-profile { padding: 32px 24px 24px; display: flex; flex-direction: column; align-items: center; text-align: center; border-bottom: 1px solid #f1f5f9; }
        .dossier-avatar-wrap { position: relative; margin-bottom: 16px; }
        .dossier-avatar {
          width: 96px; height: 96px; border-radius: 50%; object-fit: cover;
          border: 3px solid white; box-shadow: 0 0 0 3px var(--b200), var(--shadow-lg);
          transition: transform 0.3s var(--ease-spring);
        }
        .dossier-avatar:hover { transform: scale(1.05); }
        .dossier-avatar-fallback {
          width: 96px; height: 96px; border-radius: 50%;
          background: linear-gradient(135deg, var(--b100), var(--b200));
          border: 3px solid white; box-shadow: 0 0 0 3px var(--b200), var(--shadow-lg);
          display: flex; align-items: center; justify-content: center;
          font-family: var(--serif); font-size: 40px; color: var(--b700);
          transition: transform 0.3s var(--ease-spring);
        }
        .dossier-avatar-fallback:hover { transform: scale(1.05); }
        .dossier-online-badge {
          position: absolute; bottom: 4px; right: 4px;
          width: 18px; height: 18px; border-radius: 50%;
          background: #22c55e; border: 2.5px solid white;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        .dossier-name { font-family: var(--serif); font-size: 22px; font-weight: 400; color: var(--b950); margin: 0 0 4px; }
        .dossier-id { font-size: 12px; color: #94a3b8; font-weight: 500; margin-bottom: 14px; }
        .dossier-chips { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
        .dossier-chip { padding: 4px 12px; border-radius: 100px; font-size: 12px; font-weight: 700; }
        .dossier-chip-neutral { background: #f1f5f9; color: #475569; }
        .dossier-chip-blood { background: #fee2e2; color: #dc2626; border: 1px solid #fecaca; }

        /* ── DOSSIER SECTIONS ── */
        .dossier-section { padding: 20px 24px; border-bottom: 1px solid #f1f5f9; }
        .dossier-section:last-child { border-bottom: none; }
        .dossier-section-title { font-size: 10.5px; font-weight: 800; color: #94a3b8; letter-spacing: 0.1em; text-transform: uppercase; margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between; }
        
        .dossier-stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .dossier-stat { background: #f8fafc; border: 1px solid #e8eef4; border-radius: 12px; padding: 12px; text-align: center; }
        .dossier-stat-val { font-size: 18px; font-weight: 800; color: var(--b950); display: block; }
        .dossier-stat-lbl { font-size: 11px; color: #94a3b8; font-weight: 600; margin-top: 2px; display: block; }

        .allergy-box { background: linear-gradient(135deg, #fff5f5, #fff1f2); border: 1.5px solid #fca5a5; border-radius: 14px; padding: 16px; display: flex; align-items: flex-start; gap: 12px; }
        .allergy-icon { width: 36px; height: 36px; border-radius: 10px; background: #fee2e2; display: flex; align-items: center; justify-content: center; font-size: 16px; flex-shrink: 0; }
        .allergy-label { font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #ef4444; margin-bottom: 4px; }
        .allergy-value { font-size: 13.5px; font-weight: 700; color: #991b1b; line-height: 1.4; }

        .contact-rows { display: flex; flex-direction: column; gap: 0; }
        .contact-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px dashed #f1f5f9; }
        .contact-row:last-child { border-bottom: none; padding-bottom: 0; }
        .contact-label { font-size: 12.5px; color: #94a3b8; font-weight: 500; }
        .contact-value { font-size: 13px; font-weight: 700; color: var(--b950); text-align: right; }

        /* ══════ FLOATING ACTION BAR ══════ */
        .pad-fab {
          position: fixed; bottom: 28px; left: calc(50% + 130px); transform: translateX(-50%);
          z-index: 100; display: flex; align-items: center; gap: 10px;
          background: rgba(255,255,255,0.92); backdrop-filter: blur(20px) saturate(1.8);
          border: 1px solid rgba(226,232,240,0.8); border-radius: 100px;
          padding: 10px 16px; box-shadow: var(--shadow-xl), 0 0 0 1px rgba(255,255,255,0.5);
          opacity: 0; animation: fabIn 0.6s var(--ease-spring) 0.4s both;
        }
        @keyframes fabIn { from { opacity:0; transform: translateX(-50%) translateY(24px) scale(0.9); } to { opacity:1; transform: translateX(-50%) translateY(0) scale(1); } }
        .fab-info { padding: 0 8px; font-size: 13px; font-weight: 600; color: #64748b; white-space: nowrap; }
        .fab-divider { width: 1px; height: 28px; background: #e2e8f0; flex-shrink: 0; }
        .fab-btn {
          display: inline-flex; align-items: center; gap: 8px; padding: 11px 22px; border-radius: 100px;
          font-size: 14px; font-weight: 700; font-family: var(--sans); cursor: pointer; border: none;
          transition: all 0.25s var(--ease-spring); white-space: nowrap;
        }
        .fab-btn:disabled { opacity: 0.55; cursor: not-allowed; transform: none !important; }
        .fab-btn-approve { background: var(--b800); color: white; box-shadow: 0 6px 20px -4px rgba(7,89,133,0.5); }
        .fab-btn-approve:hover:not(:disabled) { background: var(--b900); transform: translateY(-2px); box-shadow: 0 10px 28px -4px rgba(7,89,133,0.6); }
        .fab-btn-reject { background: white; color: #64748b; border: 1.5px solid #e2e8f0; }
        .fab-btn-reject:hover:not(:disabled) { background: #f8fafc; border-color: #cbd5e1; color: var(--b950); transform: translateY(-1px); }
        .fab-btn-cancel { background: white; color: #dc2626; border: 1.5px solid #fecaca; }
        .fab-btn-cancel:hover:not(:disabled) { background: #fef2f2; transform: translateY(-1px); }

        /* ══════ CONFIRM MODAL ══════ */
        .modal-overlay {
          position: fixed; inset: 0; z-index: 200; display: flex; align-items: center; justify-content: center;
          background: rgba(8,47,73,0.4); backdrop-filter: blur(4px);
          animation: fadeIn 0.2s ease;
        }
        @keyframes fadeIn { from { opacity:0; } to { opacity:1; } }
        .modal-box {
          background: white; border-radius: 24px; padding: 36px; max-width: 440px; width: calc(100% - 40px);
          box-shadow: var(--shadow-xl); animation: modalIn 0.35s var(--ease-spring);
        }
        @keyframes modalIn { from { opacity:0; transform: scale(0.85) translateY(20px); } to { opacity:1; transform: scale(1) translateY(0); } }
        .modal-icon { width: 56px; height: 56px; border-radius: 16px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 20px; }
        .modal-icon-reject { background: #f1f5f9; }
        .modal-icon-cancel { background: #fee2e2; }
        .modal-title { font-family: var(--serif); font-size: 24px; color: var(--b950); margin: 0 0 10px; font-weight: 400; }
        .modal-desc { font-size: 14.5px; color: #64748b; line-height: 1.6; margin-bottom: 28px; }
        .modal-actions { display: flex; gap: 10px; }
        .modal-btn-cancel { flex: 1; padding: 12px; border-radius: 12px; background: #f1f5f9; color: #475569; border: none; font-size: 14px; font-weight: 700; font-family: var(--sans); cursor: pointer; transition: all 0.2s; }
        .modal-btn-cancel:hover { background: #e2e8f0; }
        .modal-btn-confirm-reject { flex: 1.5; padding: 12px; border-radius: 12px; background: #475569; color: white; border: none; font-size: 14px; font-weight: 700; font-family: var(--sans); cursor: pointer; transition: all 0.2s; }
        .modal-btn-confirm-reject:hover { background: #334155; }
        .modal-btn-confirm-cancel { flex: 1.5; padding: 12px; border-radius: 12px; background: #dc2626; color: white; border: none; font-size: 14px; font-weight: 700; font-family: var(--sans); cursor: pointer; transition: all 0.2s; }
        .modal-btn-confirm-cancel:hover { background: #b91c1c; }

        /* ══════ SPINNER ══════ */
        .fab-spinner { width: 16px; height: 16px; border-radius: 50%; border: 2.5px solid rgba(255,255,255,0.35); border-top-color: white; animation: spin 0.7s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* ══════ RESPONSIVE ══════ */
        @media (max-width: 900px) { .pad-grid { grid-template-columns: 1fr; } .dossier-card { order: -1; } }
        @media (max-width: 768px) {
          .pd-sidebar        { display: none; }
          .pd-mobile-nav     { display: block; }
          .pd-mobile-header  { display: flex; }
          .pd-layout         { flex-direction: column; }
          .pd-main           { padding-bottom: 80px; }
          
          .pad-hero { padding: 24px 20px 64px; }
          .pad-hero-title { font-size: 38px; }
          .pad-body { padding: 0 20px 100px; }
          .fab-info { display: none; } .fab-divider { display: none; }
          .pad-fab { width: calc(100% - 32px); justify-content: center; bottom: 16px; left: 50%; }
          .pad-hero-top { flex-direction: column; align-items: flex-start; gap: 16px; border-bottom: none; margin-bottom: 24px; padding-bottom: 0; }
          .pad-status-pill { align-self: flex-start; }
        }
      `}</style>

      {/* ══ CONFIRM MODAL ══ */}
      {confirmAction && (
        <div className="modal-overlay" onClick={() => setConfirmAction(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className={`modal-icon modal-icon-${confirmAction}`}>
              {confirmAction === 'reject' ? '🚫' : '✕'}
            </div>
            <h3 className="modal-title">
              {confirmAction === 'reject' ? 'Reject Appointment?' : 'Cancel Appointment?'}
            </h3>
            <p className="modal-desc">
              {confirmAction === 'reject'
                ? `This will reject ${appointment.patient_name}'s appointment request. A notification will be sent to the patient.`
                : `This will cancel the confirmed appointment with ${appointment.patient_name}. The patient will be notified of this change.`}
            </p>
            <div className="modal-actions">
              <button className="modal-btn-cancel" onClick={() => setConfirmAction(null)}>Keep it</button>
              <button
                className={confirmAction === 'reject' ? 'modal-btn-confirm-reject' : 'modal-btn-confirm-cancel'}
                onClick={() => updateStatus(confirmAction === 'reject' ? 'rejected' : 'cancelled')}
              >
                {confirmAction === 'reject' ? 'Yes, Reject' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="pd-layout">

        {/* ════ DESKTOP SIDEBAR ════ */}
        <motion.aside className="pd-sidebar"
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="pd-sidebar-profile">
            <div className="pd-sidebar-avatar">
              {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : docInitials}
            </div>
            <div>
              <div className="pd-sidebar-name">Dr. {doctorName}</div>
              <div className="pd-sidebar-spec">{profile?.specialization || profile?.role || "Specialist"}</div>
              <div className="pd-sidebar-clinic">{clinicName}</div>
            </div>
          </div>

          <div className="pd-nav-section">
            <span className="pd-nav-label">Menu</span>
            {navLinks.map((item, i) => (
              <motion.div key={item.to}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + i * 0.05, duration: 0.3 }}
              >
                <Link to={item.to} className={`pd-nav-item${item.active ? " active" : ""}`}>
                  <div className="pd-nav-icon">{item.icon}</div>
                  {item.label}
                  {item.badge && <span className="pd-nav-badge">{item.badge}</span>}
                </Link>
              </motion.div>
            ))}
          </div>

          <div className="pd-nav-section">
            <span className="pd-nav-label">Notification Settings</span>
            
            {/* 1. Push Notifications Toggle */}
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3, duration: 0.3 }}
            >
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
            </motion.div>

            {/* 2. Email Notifications Toggle */}
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.35, duration: 0.3 }}
            >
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
            </motion.div>
          </div>

        </motion.aside>

        {/* ════ MAIN CONTENT ════ */}
        <div className="pd-main">

          {/* ── Mobile Top Header ── */}
          <header className="pd-mobile-header">
            <div className="pd-mobile-header-left">
              <div className="pd-mobile-avatar">
                {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : docInitials}
              </div>
              <div>
                <div className="pd-mobile-header-name">Dr. {doctorName}</div>
                <div className="pd-mobile-header-role">{profile?.specialization || "Specialist"}</div>
              </div>
            </div>
          </header>

          {/* ══ UNIFIED HERO ══ */}
          <header className="pad-hero">
            <div className="pad-hero-inner">
              
              {/* Top Row (Back Button & Status) */}
              <div className="pad-hero-top">
                <div className="pad-topbar-left">
                  <Link to="/appointments/doctor" className="pad-back-btn">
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
              <p className="pad-hero-kicker">Patient Dossier</p>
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

          {/* ══ BODY ══ */}
          <main className="pad-body">

            {errorMsg && (
              <div className="pad-alert pad-alert-error">
                <div className="pad-alert-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="pad-alert pad-alert-success">
                <div className="pad-alert-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg></div>
                <span>{successMsg}</span>
              </div>
            )}

            {/* ══ TELECONSULT ZONE ══ */}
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
                      ? "Session complete. Access the full transcript and clinical summary below."
                      : "Your appointment is confirmed and the consultation room is ready. Enter to prepare for your patient."}
                  </p>
                </div>
                <Link to={`/consultation/${appointment.id}`} className={`tele-btn ${isCompleted ? 'view' : ''}`}>
                  <span className="tele-btn-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      {isCompleted
                        ? <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></>
                        : <><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></>
                      }
                    </svg>
                  </span>
                  {isCompleted ? 'View Summary' : 'Enter Lobby'}
                </Link>
              </div>
            )}

            <div className="pad-grid">
              {/* ══ LEFT ══ */}
              <div style={{ display:'flex', flexDirection:'column', gap:24, minWidth: 0 }}>

                {/* Appointment Card with Tabs */}
                <div className="pad-card" style={{ animationDelay:'0.05s' }}>
                  <div className="pad-card-header">
                    <div className="pad-card-header-left">
                      <div className="pad-card-icon">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/></svg>
                      </div>
                      <div>
                        <h2 className="pad-card-title">Patient File</h2>
                        <p className="pad-card-subtitle">Overview · Vitals · Medications</p>
                      </div>
                    </div>
                    {patientVitals?.created_at && (
                      <span style={{ fontSize:11.5, color:'#94a3b8', fontWeight:600, background:'#f8fafc', padding:'4px 10px', borderRadius:8, border:'1px solid #e8eef4' }}>
                        Vitals: {new Date(patientVitals.created_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  {/* Tab bar */}
                  <div style={{ padding:'16px 28px 0' }}>
                    <div className="tab-bar">
                      {tabs.map(tab => (
                        <button key={tab.id} className={`tab-btn${activeTab===tab.id?' active':''}`} onClick={() => setActiveTab(tab.id)}>
                          <span>{tab.icon}</span>
                          <span>{tab.label}</span>
                          {tab.badge ? <span className={`tab-badge${tab.id==='vitals'&&evaluatedVitals.some(v=>v.status==='danger')?' danger':''}`}>{tab.badge}</span> : null}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="tab-content">
                    {/* OVERVIEW TAB */}
                    {activeTab === 'overview' && (
                      <div className="info-rows-wrap">
                        <InfoRow icon="📅" label="Date" value={dt.toLocaleDateString(undefined,{weekday:'long',year:'numeric',month:'long',day:'numeric'})} delay={0} />
                        <InfoRow icon="🕐" label="Time" value={dt.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})} delay={40} />
                        <InfoRow icon={appointment.mode === 'f2f' ? '🏥' : '💻'} label="Mode" value={appointment.mode === 'f2f' ? 'Face-to-face Clinic' : 'Online Teleconsultation'} delay={80} />
                        <InfoRow icon="📝" label="Chief Complaint" value={appointment.reason || 'No reason provided'} delay={120} />
                        <InfoRow icon="🗓" label="Booked On" value={`${createdAt.toLocaleDateString()} at ${createdAt.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}`} delay={160} />
                      </div>
                    )}

                    {/* VITALS TAB */}
                    {activeTab === 'vitals' && (
                      evaluatedVitals.length > 0 ? (
                        <div className="vitals-grid">
                          {evaluatedVitals.map((v, i) => <VitalCard key={i} vital={v} delay={i * 60} />)}
                        </div>
                      ) : (
                        <div className="vitals-empty">
                          <div className="vitals-empty-icon">📊</div>
                          <p className="vitals-empty-text">No recent vitals recorded</p>
                        </div>
                      )
                    )}

                    {/* MEDICATIONS TAB */}
                    {activeTab === 'medications' && (
                      patientMeds.length > 0 ? (
                        <div className="med-list">
                          {patientMeds.map((m, i) => (
                            <div className="med-item" key={i} style={{ animationDelay:`${i*60}ms` }}>
                              <div className="med-icon">💊</div>
                              <div style={{ flex:1 }}>
                                <div className="med-name">{m.name}</div>
                                {m.dosage && <div className="med-dosage">{m.dosage}</div>}
                              </div>
                              <span style={{ fontSize:11, fontWeight:700, color:'#16a34a', background:'#d1fae5', padding:'3px 8px', borderRadius:6 }}>Active</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="med-empty">
                          <div style={{ fontSize:36, marginBottom:8 }}>💊</div>
                          <p style={{ fontSize:14, fontWeight:500, color:'#94a3b8' }}>No active medications</p>
                        </div>
                      )
                    )}
                  </div>
                </div>

              </div>

              {/* ══ RIGHT SIDEBAR ══ */}
              <aside>
                <div className="dossier-card">

                  {/* Profile */}
                  <div className="dossier-profile">
                    <div className="dossier-avatar-wrap">
                      {appointment.patient_avatar
                        ? <img src={appointment.patient_avatar} alt={appointment.patient_name} className="dossier-avatar" />
                        : <div className="dossier-avatar-fallback">{appointment.patient_name?.charAt(0)?.toUpperCase()||'P'}</div>
                      }
                      <div className="dossier-online-badge" />
                    </div>
                    <h3 className="dossier-name">{appointment.patient_name}</h3>
                    <p className="dossier-id">IC: {appointment.patient_ic}</p>
                    <div className="dossier-chips">
                      <span className="dossier-chip dossier-chip-neutral">{appointment.patient_age} yrs</span>
                      <span className="dossier-chip dossier-chip-neutral" style={{ textTransform:'capitalize' }}>{appointment.patient_gender}</span>
                      <span className="dossier-chip dossier-chip-blood">{appointment.patient_blood_type}</span>
                    </div>
                  </div>

                  {/* Body Stats */}
                  <div className="dossier-section">
                    <h4 className="dossier-section-title">Body Stats</h4>
                    <div className="dossier-stat-grid">
                      <div className="dossier-stat">
                        <span className="dossier-stat-val">{appointment.patient_height}</span>
                        <span className="dossier-stat-lbl">Height</span>
                      </div>
                      <div className="dossier-stat">
                        <span className="dossier-stat-val">{appointment.patient_weight}</span>
                        <span className="dossier-stat-lbl">Weight</span>
                      </div>
                    </div>
                  </div>

                  {/* Allergies */}
                  <div className="dossier-section">
                    <h4 className="dossier-section-title">Allergies & Warnings</h4>
                    <div className="allergy-box">
                      <div className="allergy-icon">⚠️</div>
                      <div>
                        <p className="allergy-label">Known Allergies</p>
                        <p className="allergy-value">{appointment.patient_allergies}</p>
                      </div>
                    </div>
                  </div>

                  {/* Contact */}
                  <div className="dossier-section">
                    <h4 className="dossier-section-title">Contact & Emergency</h4>
                    <div className="contact-rows">
                      <div className="contact-row">
                        <span className="contact-label">📞 Phone</span>
                        <span className="contact-value">{appointment.patient_phone}</span>
                      </div>
                      <div className="contact-row">
                        <span className="contact-label">🚨 Emergency</span>
                        <span className="contact-value">{appointment.patient_emergency}</span>
                      </div>
                    </div>
                  </div>

                </div>
              </aside>
            </div>
          </main>

          {/* ══ FLOATING ACTION BAR ══ */}
          {(showPendingActions || showConfirmedActions) && (
            <div className="pad-fab">
              <span className="fab-info">
                {showPendingActions ? '⏳ Awaiting your review' : '✓ Appointment confirmed'}
              </span>
              <div className="fab-divider" />

              {showPendingActions && (
                <>
                  <button onClick={() => setConfirmAction('reject')} disabled={actionLoading} className="fab-btn fab-btn-reject">
                    Reject
                  </button>
                  <button onClick={() => updateStatus('confirmed')} disabled={actionLoading} className="fab-btn fab-btn-approve">
                    {actionLoading
                      ? <><div className="fab-spinner" /> Processing…</>
                      : <><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg> Approve</>
                    }
                  </button>
                </>
              )}

              {showConfirmedActions && (
                <button onClick={() => setConfirmAction('cancel')} disabled={actionLoading} className="fab-btn fab-btn-cancel">
                  {actionLoading ? <><div className="fab-spinner" style={{borderTopColor:'#dc2626',borderColor:'rgba(220,38,38,0.3)'}} /> Processing…</> : 'Cancel Appointment'}
                </button>
              )}
            </div>
          )}

        </div>

        {/* ════ MOBILE BOTTOM NAV ════ */}
        <nav className="pd-mobile-nav">
          <div className="pd-mobile-nav-inner">
            {navLinks.map(item => (
              <Link key={item.to} to={item.to} className={`pd-mobile-nav-item${item.active ? " active" : ""}`}>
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