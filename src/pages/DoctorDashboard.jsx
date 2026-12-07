import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { requestFirebaseToken } from "../lib/firebase"; // <-- Added this import
import { motion, AnimatePresence } from "framer-motion";

/* ── ECG Animation ── */
function ECGPulse() {
  const d = "M0,18 L20,18 L26,18 L30,2 L34,34 L38,18 L44,18 L60,18 L66,18 L70,2 L74,34 L78,18 L84,18 L100,18 L106,18 L110,2 L114,34 L118,18 L124,18 L140,18 L146,18 L150,2 L154,34 L158,18 L164,18 L180,18 L186,18 L190,2 L194,34 L198,18 L204,18 L220,18 L226,18 L230,2 L234,34 L238,18 L244,18 L260,18 L266,18 L270,2 L274,34 L278,18 L284,18 L300,18 L306,18 L310,2 L314,34 L318,18 L324,18 L340,18";
  
  return (
    <div className="pd-ecg-wrap" style={{ margin: "16px 0", height: "36px", overflow: "hidden", position: "relative" }}>
      <svg width="100%" height="36" viewBox="0 0 340 36" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ecgGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="transparent" />
            <stop offset="30%" stopColor="var(--b400)" />
            <stop offset="70%" stopColor="var(--b600)" />
            <stop offset="100%" stopColor="transparent" />
          </linearGradient>
        </defs>
        <path fill="none" stroke="url(#ecgGrad)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
          style={{ animation: "ecg-scroll 6s linear infinite" }}
          d={d}
          pathLength="100"
          strokeDasharray="60 100" />
      </svg>
      <style>{`@keyframes ecg-scroll { from { stroke-dashoffset: 160; } to { stroke-dashoffset: 0; } }`}</style>
    </div>
  );
}

/* ── Donut Progress Chart ── */
function Donut({ pct = 0 }) {
  const r = 52, cx = 70, cy = 70, circ = 2 * Math.PI * r;
  const completedDash = (pct / 100) * circ;
  const inProgressPct = Math.min(22, 100 - pct);
  const inProgressDash = (inProgressPct / 100) * circ;
  return (
    <motion.svg width="140" height="140" viewBox="0 0 140 140"
      initial={{ rotate: -5, opacity: 0 }}
      animate={{ rotate: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: "easeOut" }}
    >
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f1f5f9" strokeWidth="16" />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e2e8f0" strokeWidth="16"
        strokeDasharray={`${circ} ${circ}`} transform={`rotate(-90 ${cx} ${cy})`} />
      <motion.circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--b300)" strokeWidth="16"
        strokeLinecap="round"
        initial={{ strokeDasharray: `0 ${circ}` }}
        animate={{ strokeDasharray: `${inProgressDash} ${circ}` }}
        transition={{ duration: 1.2, delay: 0.4, ease: "easeOut" }}
        transform={`rotate(${-90 + (pct / 100) * 360} ${cx} ${cy})`} />
      <motion.circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--b700)" strokeWidth="16"
        strokeLinecap="round"
        initial={{ strokeDasharray: `0 ${circ}` }}
        animate={{ strokeDasharray: `${completedDash} ${circ}` }}
        transition={{ duration: 1.4, delay: 0.2, ease: [0.34, 1.1, 0.64, 1] }}
        transform={`rotate(-90 ${cx} ${cy})`} />
      <text x={cx} y={cy - 4} textAnchor="middle"
        fontFamily="var(--serif)" fontSize="28" fontWeight="500" fill="var(--b950)">{pct}%</text>
      <text x={cx} y={cy + 16} textAnchor="middle"
        fontFamily="var(--sans)" fontSize="11" fontWeight="700" fill="#64748b" style={{ letterSpacing: "0.05em" }}>DONE</text>
    </motion.svg>
  );
}

/* ── Animated Counter ── */
function AnimatedNumber({ value }) {
  const [displayed, setDisplayed] = useState(0);
  useEffect(() => {
    let start = 0;
    const end = value;
    if (end === 0) { setDisplayed(0); return; }
    const step = Math.ceil(end / 24);
    const timer = setInterval(() => {
      start += step;
      if (start >= end) { setDisplayed(end); clearInterval(timer); }
      else setDisplayed(start);
    }, 35);
    return () => clearInterval(timer);
  }, [value]);
  return <>{displayed}</>;
}

/* ── Floating Pill Decoration ── */
function FloatingPill({ style, delay = 0 }) {
  return (
    <motion.div
      style={{
        ...style,
        width: 60, height: 60,
        borderRadius: "20px",
        background: "var(--b100)",
        position: "fixed",
        pointerEvents: "none",
        zIndex: 0,
        opacity: 0.2,
      }}
      animate={{ y: [0, -20, 0], rotate: [0, 10, -5, 0] }}
      transition={{ duration: 6 + delay, repeat: Infinity, ease: "easeInOut", delay }}
    />
  );
}

const PROJ_COLORS = ["#0284c7", "#10b981", "#d97706", "#8b5cf6", "#ef4444"];
const PROJ_ICONS  = [
  <><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></>, // Manage
  <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></>, // All
  <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></>, // Profile
  <><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></>, // Pending
  <><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></> // Completed
];

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1], delay },
});

export default function DoctorDashboard() {
  const { user, profile } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [refillRequests, setRefillRequests] = useState([]); 
  const [loading, setLoading] = useState(true);
  const [weekOffset, setWeekOffset] = useState(0); 

  // ── Notifications & Toast State ──
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [isTogglingAlerts, setIsTogglingAlerts] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [isTogglingEmail, setIsTogglingEmail] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // ── T&C Modal State ──
  const [showTncModal, setShowTncModal] = useState(() => {
    return sessionStorage.getItem("tnc_accepted") !== "true";
  });

  // ── NEW: Prescription Approval Modal States ──
  const [showApproveModal, setShowApproveModal] = useState(null);
  const [rxForm, setRxForm] = useState({ dosage: "", route: "Oral", frequency: "", duration: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Helper function to trigger the bottom toast
  function showToast(msg) {
    setToastMessage(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  }

  // Handle Notification Toggles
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

  // Abstracted the fetch logic so we can call it on mount and on real-time updates
  const fetchRefills = async () => {
    if (!user) return; // Add safety check
    const { data: refData } = await supabase
      .from("refill_requests")
      .select("*")
      .eq("status", "pending")
      .eq("doctor_id", user.id) // Only fetch this doctor's requests
      .order("created_at", { ascending: false });

    if (refData && refData.length > 0) {
      const enrichedRefills = await Promise.all(
        refData.map(async r => {
          const { data: p } = await supabase.from("profiles").select("full_name").eq("id", r.patient_id).single();
          return { ...r, patient_name: p?.full_name || "Unknown Patient" };
        })
      );
      setRefillRequests(enrichedRefills);
    } else {
      setRefillRequests([]);
    }
  };

  useEffect(() => {
    async function load() {
      if (!user) return;
      setLoading(true);
      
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

      // Fetch Appointments
      const { data, error } = await supabase
        .from("appointments").select("*")
        .eq("doctor_id", user.id)
        .order("appointment_time", { ascending: true });
      
      if (!error) {
        const enriched = await Promise.all(
          (data || []).map(async a => {
            const { data: p } = await supabase.from("profiles").select("full_name").eq("id", a.patient_id).single();
            return { ...a, patient_name: p?.full_name || "Unknown Patient" };
          })
        );
        setAppointments(enriched);
      }

      // Initial Fetch Pending Refill Requests
      await fetchRefills();

      setLoading(false);
    }
    load();
  }, [user]);

  // Real-Time Syncing for the Action Inbox
  useEffect(() => {
    if (!user) return;

    // Filter the real-time channel to only listen for this doctor's updates
    const refillChannel = supabase.channel(`dashboard-refill-requests-${user.id}`)
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'refill_requests',
        filter: `doctor_id=eq.${user.id}`
      }, () => {
        // Whenever there is a new request, or one gets approved/denied, refetch the inbox!
        fetchRefills();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(refillChannel);
    };
  }, [user]);

  // Handle Refill Actions (For Rejections/Needs Consult)
  async function handleRefillAction(id, newStatus) {
    const { error } = await supabase.from("refill_requests").update({ status: newStatus }).eq("id", id);
    if (!error) {
      setRefillRequests(prev => prev.filter(req => req.id !== id));
      showToast(newStatus === 'approved' ? "Prescription Refill Approved!" : "Patient notified they require a consult.");
    } else {
      showToast("Failed to process request.");
    }
  }

  // Handle Official Prescription Approval Submit
  async function handleApproveSubmit(e) {
    e.preventDefault();
    setIsSubmitting(true);
    
    const { error } = await supabase.from("refill_requests").update({ 
      status: 'approved',
      dosage: rxForm.dosage,
      route: rxForm.route,
      frequency: rxForm.frequency,
      duration: rxForm.duration
    }).eq("id", showApproveModal.id);

    setIsSubmitting(false);
    
    if (!error) {
      setRefillRequests(prev => prev.filter(req => req.id !== showApproveModal.id));
      setShowApproveModal(null);
      setRxForm({ dosage: "", route: "Oral", frequency: "", duration: "" }); // Reset form
      showToast("E-Prescription successfully sent!");
    } else {
      showToast("Failed to generate the e-prescription.");
    }
  }

  const doctorName = profile?.full_name?.trim() || "Doctor";
  const clinicName = profile?.clinic_name || "HealthConnect Clinic";
  const pending   = appointments.filter(a => a.status === "pending").length;
  const confirmed = appointments.filter(a => a.status === "confirmed").length;
  const completed = appointments.filter(a => a.status === "completed").length;
  const total     = appointments.length;
  const pct       = total > 0 ? Math.round((completed / total) * 100) : 0;
  const initials  = doctorName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  const chartData = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0, 0]; 
    
    // Shift the base date by however many weeks the offset is
    const baseDate = new Date();
    baseDate.setDate(baseDate.getDate() + (weekOffset * 7));
    
    const dayOfWeek = baseDate.getDay(); 
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; 
    
    const startOfWeek = new Date(baseDate);
    startOfWeek.setDate(baseDate.getDate() + diffToMonday);
    startOfWeek.setHours(0, 0, 0, 0);
    
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    appointments.forEach(a => {
      if (!a.appointment_time) return;
      const d = new Date(a.appointment_time);
      if (d >= startOfWeek && d <= endOfWeek && a.status !== "cancelled" && a.status !== "rejected") {
        counts[d.getDay()]++;
      }
    });

    const ordered = [counts[1], counts[2], counts[3], counts[4], counts[5], counts[6], counts[0]];
    const max = Math.max(...ordered) || 1;
    const heights = ordered.map(c => (c / max) * 100);
    
    // Only highlight 'today' if we are actually looking at the current week
    const isCurrentWeek = weekOffset === 0;
    const realToday = new Date().getDay();
    const today = isCurrentWeek ? (realToday === 0 ? 6 : realToday - 1) : -1; 
    const peak = ordered.every(c => c === 0) ? -1 : ordered.indexOf(Math.max(...ordered));
    
    // Format a nice label like "Jun 24 - Jun 30"
    const startStr = startOfWeek.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const endStr = endOfWeek.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    
    return { 
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], 
      heights, counts: ordered, peak, today, 
      weekLabel: `${startStr} - ${endStr}` 
    };
  }, [appointments, weekOffset]);

  const projItems = [
    { name: "Manage Availability", sub: "Set your open slots",    link: "/doctor/availability" },
    { name: "All Appointments",    sub: `${total} total`,         link: "/appointments/doctor" },
    { name: "Edit Profile",        sub: "Keep info up to date",   link: "/profile/doctor" },
    { name: "Pending Requests",    sub: `${pending} need action`, link: "/appointments/doctor" },
    { name: "Completed Sessions",  sub: `${completed} finished`,  link: "/appointments/doctor" },
  ];

  const badgeClass = s => ({
    pending: "badge-pending", confirmed: "badge-progress",
    completed: "badge-completed", rejected: "badge-rejected",
    cancelled: "badge-rejected",
  }[s] || "badge-pending");

  // Only look for future appointments that are confirmed or pending
  const nextAppt = appointments.find(a => {
    const isFuture = new Date(a.appointment_time) > new Date();
    const isValidStatus = a.status === "confirmed" || a.status === "pending";
    return isFuture && isValidStatus;
  });

  const navLinks = [
    { to: "/dashboard/doctor",    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>, label: "Dashboard",    active: true  },
    { to: "/appointments/doctor", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>, label: "Appointments", badge: pending > 0 ? pending : null },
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
          width: 56px; height: 56px; border-radius: 16px; background: var(--b50); border: 1px solid var(--b200);
          display: flex; align-items: center; justify-content: center; color: var(--b700); font-size: 20px; font-weight: 700;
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
        .pd-content { padding: 40px; flex: 1; overflow-y: auto; max-width: 1200px; margin: 0 auto; width: 100%; }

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
        .pd-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 24px; }
        .pd-stat {
          background: #fff; border: 1px solid #e2e8f0; border-radius: 20px; padding: 24px;
          box-shadow: 0 4px 12px rgba(8,47,73,0.03); position: relative; overflow: hidden;
          transition: transform 0.2s, box-shadow 0.2s;
        }
        .pd-stat:hover { transform: translateY(-3px); box-shadow: 0 16px 32px -8px rgba(8,47,73,0.1); border-color: var(--b200); }
        .pd-stat.hero { background: var(--b950); border-color: transparent; }
        .pd-stat.hero::after { content: ''; position: absolute; inset: 0; background: radial-gradient(circle at top right, var(--b800), transparent 70%); pointer-events: none; }
        
        .pd-stat-label { font-size: 13.5px; font-weight: 600; position: relative; z-index: 2; }
        .pd-stat.hero .pd-stat-label { color: var(--b200); }
        .pd-stat:not(.hero) .pd-stat-label { color: #64748b; }
        
        .pd-stat-num { font-family: var(--serif); font-size: 48px; font-weight: 400; line-height: 1.1; margin-top: 8px; position: relative; z-index: 2; letter-spacing: -0.02em;}
        .pd-stat.hero .pd-stat-num { color: #fff; }
        .pd-stat:not(.hero) .pd-stat-num { color: var(--b950); }
        
        .pd-stat-foot { display: flex; align-items: center; gap: 8px; margin-top: 12px; font-size: 12.5px; font-weight: 500; position: relative; z-index: 2; }
        .pd-stat.hero .pd-stat-foot { color: var(--b300); }
        .pd-stat:not(.hero) .pd-stat-foot { color: #94a3b8; }

        /* ── GRIDS ── */
        .pd-mid { display: grid; grid-template-columns: 1fr 300px 280px; gap: 20px; margin-bottom: 24px; }
        .pd-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 24px; padding: 28px; box-shadow: 0 4px 12px rgba(8,47,73,0.03); }
        .pd-card-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
        .pd-card-title { font-size: 18px; font-weight: 700; color: var(--b950); display: flex; align-items: center; gap: 8px;}

        /* Charts */
        .pd-card-pill { font-family: var(--sans); font-size: 10px; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: var(--b100); color: var(--b800); border: 1px solid var(--b200); }
        .pd-chart-wrap { display: flex; align-items: flex-end; gap: 8px; height: 150px; padding-top: 20px; margin-top: 10px; }
        .pd-bar-col { display: flex; flex-direction: column; align-items: center; gap: 8px; flex: 1; height: 100%; }
        .pd-bar-track { flex: 1; width: 100%; border-radius: 8px; background: var(--b50); display: flex; align-items: flex-end; position: relative; border: 1px solid var(--b200); transition: opacity 0.2s; cursor: pointer; }
        .pd-bar-track:hover { opacity: 0.8; }
        .pd-bar-fill { width: 100%; border-radius: 6px; background: var(--b500); transition: height 1s cubic-bezier(0.34, 1.4, 0.64, 1); min-height: 4px; }
        .pd-bar-fill.peak { background: #d97706; }
        .pd-bar-tooltip { position: absolute; top: -32px; left: 50%; transform: translateX(-50%); background: var(--b950); color: #fff; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 8px; opacity: 0; pointer-events: none; transition: opacity 0.2s; box-shadow: 0 4px 12px rgba(8,47,73,0.2); }
        .pd-bar-track:hover .pd-bar-tooltip { opacity: 1; }
        .pd-bar-label { font-size: 11px; font-weight: 700; color: #64748b; }
        .pd-bar-label.today { color: #d97706; }

        .pd-legend { display: flex; flex-direction: column; gap: 12px; margin-top: 24px; }
        .pd-legend-item { display: flex; align-items: center; gap: 12px; font-size: 13.5px; color: #475569; font-weight: 600; }
        .pd-legend-dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }

        /* Quick actions */
        .pd-new-btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 1px solid #cbd5e1; border-radius: 10px;
          padding: 6px 12px; font-size: 12.5px; font-weight: 700; color: #475569; cursor: pointer; 
          background: #fff; transition: all 0.2s; text-decoration: none;
        }
        .pd-new-btn:hover { border-color: var(--b400); color: var(--b700); background: var(--b50); }

        .pd-proj-item {
          display: flex; align-items: center; gap: 14px; padding: 12px; border-radius: 14px; text-decoration: none;
          transition: background 0.2s; border: 1px solid transparent; margin-bottom: 8px;
        }
        .pd-proj-item:last-child { margin-bottom: 0; }
        .pd-proj-item:hover { background: #f8fafc; border-color: #e2e8f0; }
        .pd-proj-ico { width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
        .pd-proj-name { font-size: 14px; font-weight: 700; color: var(--b950); margin-bottom: 2px;}
        .pd-proj-due  { font-size: 12px; color: #64748b; }

        /* Reminder */
        .pd-reminder-label { font-size: 12px; font-weight: 700; color: var(--b500); text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 12px; }
        .pd-reminder-title { font-family: var(--serif); font-size: 24px; color: var(--b950); line-height: 1.2; margin-bottom: 8px; }
        .pd-reminder-time  { font-size: 14px; color: #64748b; margin-bottom: 24px; font-weight: 500;}
        .pd-reminder-btn {
          display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%;
          background: var(--b50); color: var(--b700); border: 1px solid var(--b200); border-radius: 12px;
          padding: 14px; font-size: 14px; font-weight: 700; cursor: pointer; transition: all 0.2s; text-decoration: none;
        }
        .pd-reminder-btn:hover { background: var(--b100); color: var(--b800); border-color: var(--b300); }

        /* Appt List */
        .pd-team-row { display: flex; align-items: center; gap: 16px; padding: 16px 0; border-bottom: 1px solid #f1f5f9; }
        .pd-team-row:last-child { border-bottom: none; }
        .pd-team-avatar {
          width: 44px; height: 44px; border-radius: 14px; flex-shrink: 0; background: var(--b50); border: 1px solid var(--b200);
          display: flex; align-items: center; justify-content: center; color: var(--b600); font-size: 16px; font-weight: 700;
        }
        .pd-team-name { font-size: 15px; font-weight: 700; color: var(--b950); margin-bottom: 4px; }
        .pd-team-task { font-size: 13px; color: #64748b; font-weight: 500;}
        .pd-team-badge { margin-left: auto; padding: 6px 12px; border-radius: 50px; font-size: 12px; font-weight: 700; text-transform: capitalize; white-space: nowrap; }
        
        .badge-completed { background:#ecfdf5; color:#059669; border: 1px solid #a7f3d0; }
        .badge-progress  { background:#eff6ff; color:#2563eb; border: 1px solid #bfdbfe; }
        .badge-pending   { background:#fffbeb; color:#d97706; border: 1px solid #fde68a; }
        .badge-rejected  { background:#fef2f2; color:#dc2626; border: 1px solid #fecaca; }

        /* ════ T&C MODALS CSS ════ */
        .pd-modal-overlay { position: fixed; inset: 0; background: rgba(8,47,73,0.5); backdrop-filter: blur(4px); z-index: 99999 !important; display: flex; align-items: center; justify-content: center; padding: 20px; }
        .pd-modal { background: #fff; border-radius: 24px; padding: 32px; width: 100%; max-width: 500px; box-shadow: 0 24px 48px rgba(0,0,0,0.2); animation: fadeUp 0.3s ease; max-height: 90vh; overflow-y: auto;}
        .pd-modal::-webkit-scrollbar { width: 6px; }
        .pd-modal::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        .pd-modal-title { font-family: var(--serif); font-size: 24px; color: var(--b950); margin-bottom: 8px; }
        .pd-modal-actions { display: flex; gap: 12px; margin-top: 24px; position: sticky; bottom: 0; background: #fff; padding-top: 10px; }
        .pd-btn-submit { flex: 1; padding: 12px; background: var(--b600); color: #fff; font-weight: 700; border: none; border-radius: 12px; cursor: pointer; transition: background 0.2s; }
        .pd-btn-submit:hover { background: var(--b700); }

        /* ── NEW: Approval Form Inputs ── */
        .pd-input-group { margin-bottom: 16px; text-align: left; }
        .pd-label { display: block; font-size: 13px; font-weight: 700; color: var(--b950); margin-bottom: 6px; }
        .pd-input, .pd-select { width: 100%; padding: 12px 16px; border: 1px solid #cbd5e1; border-radius: 12px; font-family: var(--sans); font-size: 15px; outline: none; transition: border-color 0.2s; }
        .pd-input:focus, .pd-select:focus { border-color: var(--b500); box-shadow: 0 0 0 3px var(--b100); }
        .pd-btn-cancel { flex: 1; padding: 12px; background: #f1f5f9; color: #475569; font-weight: 700; border: none; border-radius: 12px; cursor: pointer; transition: background 0.2s; }
        .pd-btn-cancel:hover { background: #e2e8f0; }
        .pd-modal-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }

        /* ---- Bottom toast ---- */
        .pd-bottom-toast { position: fixed; bottom: 32px; left: 50%; transform: translateX(-50%) translateY(80px); z-index: 99999; display: flex; align-items: center; gap: 12px; background: var(--b950); color: #fff; border-radius: 14px; padding: 14px 22px; box-shadow: 0 16px 40px -8px rgba(8,47,73,0.3); font-size: 14.5px; font-weight: 600; font-family: var(--sans); white-space: nowrap; transition: transform 0.4s cubic-bezier(0.34,1.56,0.64,1), opacity 0.4s ease; opacity: 0; pointer-events: none; }
        .pd-bottom-toast.visible { transform: translateX(-50%) translateY(0); opacity: 1; pointer-events: auto; }
        .pd-bottom-toast-icon { width: 28px; height: 28px; border-radius: 8px; background: #10b981; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .pd-bottom-toast-close { background: none; border: none; color: rgba(255,255,255,0.5); cursor: pointer; padding: 2px; display: flex; align-items: center; margin-left: 4px; transition: color 0.15s; }
        .pd-bottom-toast-close:hover { color: #fff; }

        @keyframes fadeUp { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:translateY(0); } }

        /* ════ RESPONSIVE ════ */
        @media (max-width: 1100px) {
          .pd-stats { grid-template-columns: repeat(2, 1fr); }
          .pd-mid   { grid-template-columns: 1fr 1fr; }
          .pd-mid > div:nth-child(3) { grid-column: 1 / -1; }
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
          
          .pd-stats { grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 20px; }
          .pd-stat { padding: 20px; border-radius: 16px; }
          .pd-stat-num { font-size: 36px; }
          
          .pd-mid { grid-template-columns: 1fr; gap: 16px; margin-bottom: 20px; }
          .pd-mid > div:nth-child(3) { grid-column: auto; }
          .pd-card { padding: 20px; border-radius: 20px; }
          
          .pd-modal-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="pd-layout">
        
        <FloatingPill style={{ top: "12%", right: "18%" }} delay={0} />
        <FloatingPill style={{ top: "60%", left: "10%" }} delay={2.5} />

        {/* ════ DESKTOP SIDEBAR ════ */}
        <motion.aside className="pd-sidebar"
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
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

          <div className="pd-nav-section" >
            <span className="pd-nav-label">Notification Settings</span>
            
            {/* 1. Push Notifications Toggle */}
            <motion.label className="pd-toggle-wrapper"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3, duration: 0.3 }}
            >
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
            </motion.label>

            {/* 2. Email Notifications Toggle */}
            <motion.label className="pd-toggle-wrapper"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.35, duration: 0.3 }}
            >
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
            </motion.label>
          </div>

        </motion.aside>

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
                <div className="pd-mobile-header-role">{profile?.specialization || "Specialist"}</div>
              </div>
            </div>
            <Link to="/doctor/availability" className="pd-mobile-header-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Time
            </Link>
          </header>

          <div className="pd-content">

            {/* Page Header */}
            <motion.div className="pd-page-header" {...fadeUp(0.05)}>
              <div>
                <p style={{
                  fontSize: "24px", fontFamily: "var(--serif)", fontWeight: "600", marginBottom: "8px",
                  background: "linear-gradient(90deg, var(--b700) 0%, var(--b400) 100%)",
                  WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", display: "inline-block"
                }}>
                  Good day, welcome back 👋
                </p>
                <h1 className="pd-page-title">Dr. {doctorName.split(" ")[0]}'s Dashboard</h1>
                <p className="pd-page-sub">Plan, prioritize, and manage your patient consultations with ease.</p>
              </div>
              <div className="pd-header-btns">
                <Link to="/doctor/availability" className="pd-btn-primary">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  Add Availability
                </Link>
              </div>
            </motion.div>

            {/* ── STATS ── */}
            <div className="pd-stats">
              {[
                { label: "Total Visits",    val: total,     foot: "All time",        hero: true  },
                { label: "Pending Reqs",    val: pending,   foot: "Awaiting action", hero: false },
                { label: "Confirmed Appts", val: confirmed, foot: "Approved",        hero: false },
                { label: "Completed",       val: completed, foot: "Finished sessions", hero: false },
              ].map((s, i) => (
                <motion.div className={`pd-stat${s.hero ? " hero" : ""}`} key={i}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.1 + i * 0.05 }}
                >
                  <p className="pd-stat-label">{s.label}</p>
                  <p className="pd-stat-num"><AnimatedNumber value={s.val} /></p>
                  <div className="pd-stat-foot">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
                    {s.foot}
                  </div>
                </motion.div>
              ))}
            </div>

            {/* ── MIDDLE ROW A ── */}
            <div className="pd-mid">

              {/* ── WEEK NAVIGATION BAR CHART ── */}
              <motion.div className="pd-card" {...fadeUp(0.2)}>
                <div className="pd-card-header" style={{ alignItems: "flex-start" }}>
                  <div>
                    <p className="pd-card-title">
                      {weekOffset === 0 ? "This Week's Flow" : weekOffset < 0 ? "Past Flow" : "Future Flow"}
                      <span className="pd-card-pill">Week View</span>
                    </p>
                    <p style={{ fontSize: "12px", color: "#64748b", marginTop: "6px", fontWeight: "600" }}>
                      {chartData.weekLabel}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button className="pd-new-btn" style={{ padding: "6px 8px" }} onClick={() => setWeekOffset(w => w - 1)}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
                    </button>
                    {weekOffset !== 0 && (
                      <button className="pd-new-btn" style={{ padding: "6px 10px" }} onClick={() => setWeekOffset(0)}>
                        Today
                      </button>
                    )}
                    <button className="pd-new-btn" style={{ padding: "6px 8px" }} onClick={() => setWeekOffset(w => w + 1)}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                    </button>
                  </div>
                </div>
                <div className="pd-chart-wrap">
                  {chartData.days.map((day, i) => {
                    const h = loading ? 0 : chartData.heights[i];
                    const count = chartData.counts[i];
                    const isPeak = i === chartData.peak && count > 0;
                    const isToday = i === chartData.today;
                    return (
                      <div className="pd-bar-col" key={day}>
                        <div className="pd-bar-track">
                          <div className="pd-bar-tooltip">{count}</div>
                          <motion.div
                            className={`pd-bar-fill${isPeak ? " peak" : ""}`}
                            initial={{ height: "4%" }}
                            animate={{ height: `${h === 0 ? 4 : h}%` }}
                            transition={{ duration: 0.5 }}
                          />
                        </div>
                        <span className={`pd-bar-label${isToday ? " today" : ""}`}>{day}</span>
                      </div>
                    );
                  })}
                </div>
              </motion.div>

              {/* Next Appointment */}
              <motion.div className="pd-card" {...fadeUp(0.25)}>
                <p className="pd-reminder-label">Next Up</p>
                <ECGPulse />
                <motion.p className="pd-reminder-title"
                  key={nextAppt?.patient_name}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {nextAppt?.patient_name ? `Session with ${nextAppt.patient_name}` : "No upcoming visits"}
                </motion.p>
                <p className="pd-reminder-time">
                  {nextAppt?.appointment_time
                    ? `Time: ${new Date(nextAppt.appointment_time).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}`
                    : "You're all clear for now"}
                </p>
                <Link to="/appointments/doctor" className="pd-reminder-btn">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  View All Schedule
                </Link>
              </motion.div>

              {/* Refill Requests Inbox (MOVED HERE) */}
              <motion.div className="pd-card" {...fadeUp(0.3)} style={{ background: "var(--b50)", border: "1px solid var(--b200)" }}>
                <div className="pd-card-header">
                  <p className="pd-card-title">Action Inbox</p>
                  {refillRequests.length > 0 && <span className="pd-nav-badge" style={{ position: 'relative', top: 0, right: 0 }}>{refillRequests.length}</span>}
                </div>
                
                <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "10px", maxHeight: "250px", overflowY: "auto" }}>
                  {loading ? (
                    <p style={{ fontSize: 13, color: '#64748b' }}>Checking inbox...</p>
                  ) : refillRequests.length === 0 ? (
                    <div style={{ padding: '20px', textAlign: 'center', background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                      <p style={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>You're all caught up!</p>
                      <p style={{ fontSize: 11.5, color: '#94a3b8' }}>No pending refill requests.</p>
                    </div>
                  ) : (
                    refillRequests.map(req => (
                      <div key={req.id} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "12px", boxShadow: "0 2px 8px rgba(0,0,0,0.02)" }}>
                        <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--b950)" }}>{req.medication_name}</p>
                        <p style={{ fontSize: "12.5px", color: "#64748b", marginBottom: "12px", display: "flex", alignItems: "center", gap: "4px" }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                          Patient: {req.patient_name}
                        </p>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button onClick={() => setShowApproveModal(req)} style={{ flex: 1, padding: "8px", fontSize: "12px", fontWeight: 700, background: "#d1fae5", color: "#059669", border: "1px solid #a7f3d0", borderRadius: "8px", cursor: "pointer", transition: "transform 0.1s" }} onMouseOver={e=>e.target.style.transform="translateY(-2px)"} onMouseOut={e=>e.target.style.transform="translateY(0)"}>
                            Approve
                          </button>
                          <button onClick={() => handleRefillAction(req.id, 'consult_required')} style={{ flex: 1, padding: "8px", fontSize: "12px", fontWeight: 700, background: "#fee2e2", color: "#dc2626", border: "1px solid #fecaca", borderRadius: "8px", cursor: "pointer", transition: "transform 0.1s" }} onMouseOver={e=>e.target.style.transform="translateY(-2px)"} onMouseOut={e=>e.target.style.transform="translateY(0)"}>
                            Needs Consult
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>

            </div>

            {/* ── MIDDLE ROW B ── */}
            <div className="pd-mid">

              {/* Recent Patients */}
              <motion.div className="pd-card" {...fadeUp(0.35)}>
                <div className="pd-card-header">
                  <p className="pd-card-title">Recent Patients</p>
                  <Link to="/appointments/doctor" className="pd-new-btn">View All</Link>
                </div>
                <div>
                  <AnimatePresence>
                    {loading ? (
                      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ fontSize: 14, color: "#94a3b8", padding: "12px 0", fontWeight: 500 }}>
                        Loading...
                      </motion.p>
                    ) : appointments.length === 0 ? (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ padding: '30px 20px', textAlign: 'center', background: 'var(--b50)', borderRadius: '16px', border: '1px dashed var(--b200)' }}>
                        <p style={{ fontWeight: 700, color: 'var(--b800)', fontSize: 15, marginBottom: 4 }}>No appointments yet</p>
                        <p style={{ fontSize: 13, color: '#64748b' }}>Your patient list will appear here once booked.</p>
                      </motion.div>
                    ) : appointments.slice(0, 4).map((a, i) => (
                      <motion.div className="pd-team-row" key={a.id || i}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.3 + i * 0.05 }}
                      >
                        <div className="pd-team-avatar">{(a.patient_name || "P").charAt(0)}</div>
                        <div>
                          <p className="pd-team-name">{a.patient_name || "Unknown Patient"}</p>
                          <p className="pd-team-task">{a.notes || "Consultation Session"}</p>
                        </div>
                        <span className={`pd-team-badge ${badgeClass(a.status)}`}>{a.status}</span>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </motion.div>

              {/* Donut Progress */}
              <motion.div className="pd-card" {...fadeUp(0.4)}>
                <p className="pd-card-title" style={{ marginBottom: 20 }}>Appointment Progress</p>
                <div style={{ display: "flex", justifyContent: "center" }}>
                  <Donut pct={pct} />
                </div>
                <div className="pd-legend">
                  {[
                    { color: "var(--b700)", label: "Completed", dashed: false },
                    { color: "var(--b300)", label: "In Progress", dashed: false },
                    { color: "var(--b100)", label: "Pending", dashed: true },
                  ].map((l, i) => (
                    <motion.div className="pd-legend-item" key={l.label}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.5 + i * 0.1 }}
                    >
                      <div className="pd-legend-dot" style={{ background: l.color, border: l.dashed ? "1px solid var(--b300)" : "none" }} />
                      {l.label}
                    </motion.div>
                  ))}
                </div>
              </motion.div>

              {/* Quick Links (MOVED HERE) */}
              <motion.div className="pd-card" {...fadeUp(0.45)}>
                <div className="pd-card-header">
                  <p className="pd-card-title">Quick Actions</p>
                </div>
                {projItems.map((p, i) => (
                  <Link to={p.link} key={i} className="pd-proj-item">
                    <div className="pd-proj-ico" style={{ color: PROJ_COLORS[i], background: `${PROJ_COLORS[i]}15` }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        {PROJ_ICONS[i]}
                      </svg>
                    </div>
                    <div>
                      <p className="pd-proj-name">{p.name}</p>
                      <p className="pd-proj-due">{p.sub}</p>
                    </div>
                  </Link>
                ))}
              </motion.div>

            </div>

          </div>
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

        {/* ════ T&C STRICT MODAL ════ */}
        {showTncModal && (
          <div className="pd-modal-overlay">
            <div className="pd-modal" onClick={e => e.stopPropagation()}>
              <h2 className="pd-modal-title">NOTICE & TERMS OF USE</h2>
              
              <div style={{ fontSize: "14px", color: "var(--b950)", lineHeight: "1.6", marginBottom: "24px", marginTop: "12px" }}>
                <p style={{ marginBottom: "12px" }}>By accessing this teleconsultation platform, you strictly agree to the following conditions:</p>
                
                <ul style={{ paddingLeft: "20px", marginBottom: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                  <li><strong>No Recording Allowed:</strong> Patients and doctors are strictly prohibited from recording, screen-capturing, or photographing any part of the audio/video consultation.</li>
                  <li><strong>Strict Confidentiality:</strong> You must not share, distribute, or expose any personal, medical, or contact details of patients or healthcare providers to any third parties.</li>
                  <li><strong>System Integrity:</strong> Misuse of this system, unauthorized access to records, or scraping of available platform information is a severe violation.</li>
                  <li><strong>Exclusive Payment Channel:</strong> All consultation fees and related transactions must be processed securely and exclusively through this platform. Direct transfers, cash payments, or any off-platform financial arrangements between patients and healthcare providers are strictly prohibited.</li>
                  <li><strong>Appropriate Use:</strong> This platform is intended for scheduled teleconsultations only. In the event of a severe medical emergency, users must immediately contact local emergency services.</li>
                </ul>
                
                <p style={{ color: "var(--b800)", fontWeight: "700", background: "var(--b50)", padding: "12px", borderRadius: "8px", border: "1px solid var(--b200)" }}>
                  Failure to comply with these terms will result in immediate account suspension and possible disciplinary or legal action.
                </p>
              </div>

              <div className="pd-modal-actions">
                <button 
                  type="button" 
                  className="pd-btn-submit" 
                  style={{ width: "100%", fontSize: "15px" }}
                  onClick={() => {
                    sessionStorage.setItem("tnc_accepted", "true");
                    setShowTncModal(false);
                  }}
                >
                  I Understand and Agree
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ════ PRESCRIPTION APPROVAL MODAL ════ */}
        {showApproveModal && (
          <div className="pd-modal-overlay" onClick={() => setShowApproveModal(null)}>
            <div className="pd-modal" onClick={e => e.stopPropagation()}>
              <h2 className="pd-modal-title">Write Prescription</h2>
              <p style={{ fontSize: "14px", color: "#64748b", marginBottom: "24px" }}>
                Approving <strong style={{ color: "var(--b950)" }}>{showApproveModal.medication_name}</strong> for {showApproveModal.patient_name}.
              </p>
              
              <form onSubmit={handleApproveSubmit}>
                <div className="pd-modal-grid">
                  
                  <div className="pd-input-group">
                    <label className="pd-label">Dosage (e.g. 500mg, 10ml)</label>
                    <input 
                      type="text" 
                      className="pd-input" 
                      placeholder="Enter exact dosage" 
                      required
                      value={rxForm.dosage} 
                      onChange={e => setRxForm({...rxForm, dosage: e.target.value})}
                    />
                  </div>
                  
                  <div className="pd-input-group">
                    <label className="pd-label">Route of Administration</label>
                    <select 
                      className="pd-select" 
                      value={rxForm.route} 
                      onChange={e => setRxForm({...rxForm, route: e.target.value})}
                    >
                      <option value="Oral">Oral (Mouth)</option>
                      <option value="Topical">Topical (Skin)</option>
                      <option value="Inhalation">Inhalation</option>
                      <option value="Sublingual">Sublingual (Under Tongue)</option>
                      <option value="Ophthalmic">Ophthalmic (Eye)</option>
                      <option value="Otic">Otic (Ear)</option>
                    </select>
                  </div>

                  <div className="pd-input-group">
                    <label className="pd-label">Frequency</label>
                    <input 
                      type="text" 
                      className="pd-input" 
                      placeholder="e.g. TDS (3x Daily), PRN" 
                      required
                      value={rxForm.frequency} 
                      onChange={e => setRxForm({...rxForm, frequency: e.target.value})}
                    />
                  </div>

                  <div className="pd-input-group">
                    <label className="pd-label">Total Duration</label>
                    <input 
                      type="text" 
                      className="pd-input" 
                      placeholder="e.g. 1 Week, 5 Days" 
                      required
                      value={rxForm.duration} 
                      onChange={e => setRxForm({...rxForm, duration: e.target.value})}
                    />
                  </div>

                </div>

                <div className="pd-modal-actions">
                  <button type="button" className="pd-btn-cancel" onClick={() => setShowApproveModal(null)}>Cancel</button>
                  <button type="submit" className="pd-btn-submit" disabled={isSubmitting}>
                    {isSubmitting ? "Signing..." : "E-Sign & Approve"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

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

      </div>
    </>
  );
}