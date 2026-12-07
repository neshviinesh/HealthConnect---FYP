import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { requestFirebaseToken } from "../lib/firebase"; // <-- Added import

/* ── Custom Dynamic Multi-Segment Donut ── */
function MultiDonut({ data }) {
  const r = 54, cx = 70, cy = 70, circ = 2 * Math.PI * r;
  
  const total = (data.completed + data.confirmed + data.pending + data.cancelled) || 1;
  
  const p1 = (data.completed / total) * 100;
  const p2 = (data.confirmed / total) * 100;
  const p3 = (data.pending / total) * 100;
  const p4 = (data.cancelled / total) * 100;
  
  const d1 = (p1 / 100) * circ;
  const d2 = (p2 / 100) * circ;
  const d3 = (p3 / 100) * circ;
  const d4 = (p4 / 100) * circ;

  const o1 = 0;
  const o2 = -d1;
  const o3 = o2 - d2;
  const o4 = o3 - d3;

  return (
    <svg width="160" height="160" viewBox="0 0 140 140">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f1f5f9" strokeWidth="18" />
      
      {/* Completed - Blue (--b600) */}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#0284c7" strokeWidth="18" strokeDasharray={`${d1} ${circ}`} strokeDashoffset={o1} transform={`rotate(-90 ${cx} ${cy})`} style={{transition: 'stroke-dasharray 1s ease'}} />
        
      {/* Confirmed - Emerald */}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#10b981" strokeWidth="18" strokeDasharray={`${d2} ${circ}`} strokeDashoffset={o2} transform={`rotate(-90 ${cx} ${cy})`} style={{transition: 'stroke-dasharray 1s ease'}}/>
        
      {/* Pending - Amber */}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f59e0b" strokeWidth="18" strokeDasharray={`${d3} ${circ}`} strokeDashoffset={o3} transform={`rotate(-90 ${cx} ${cy})`} style={{transition: 'stroke-dasharray 1s ease'}}/>
        
      {/* Cancelled/Rejected - Red */}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#ef4444" strokeWidth="18" strokeDasharray={`${d4} ${circ}`} strokeDashoffset={o4} transform={`rotate(-90 ${cx} ${cy})`} style={{transition: 'stroke-dasharray 1s ease'}}/>
        
      <text x={cx} y={cy-5} textAnchor="middle" fontFamily="var(--serif)" fontSize="28" fill="var(--b950)">
        {Math.round(p1)}%
      </text>
      <text x={cx} y={cy+15} textAnchor="middle" fontFamily="var(--sans)" fontSize="11" fill="#64748b" fontWeight="700" letterSpacing="0.05em" textTransform="uppercase">
        Completed
      </text>
    </svg>
  );
}

/* ── Tiny Sparkline SVG ── */
function Sparkline({ color, trend }) {
  const pts = trend >= 0 
    ? "0,20 10,15 20,18 30,8 40,12 50,2" 
    : "0,2 10,12 20,8 30,18 40,15 50,20";
  return (
    <svg width="60" height="24" viewBox="0 0 50 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points={pts} />
    </svg>
  );
}

export default function DoctorAnalytics() {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);

  const [metrics, setMetrics] = useState({
    revenueThisMonth: 0, revenueChange: 0, completedThisMonth: 0, completedChange: 0, upcomingCount: 0, cancellationRate: 0,
  });

  const [chartData, setChartData] = useState({
    trendDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    trendVals: [0, 0, 0, 0, 0, 0, 0], stackData: [], donutData: { completed: 0, confirmed: 0, pending: 0, cancelled: 0 }
  });

  const [insights, setInsights] = useState({ peakDay: "—", peakHour: "—", bestDay: "—" });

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
    async function fetchAnalytics() {
      if (!user) return;
      setLoading(true);

      const [apptRes, recordsRes, profRes] = await Promise.all([
        supabase.from('appointments').select('*').eq('doctor_id', user.id),
        supabase.from('consultation_records').select('consultation_fee, payment_status, consultation_date, created_at').eq('doctor_id', user.id),
        supabase.from("profiles").select("fcm_token, email_alerts").eq("id", user.id).single()
      ]);

      if (profRes.data) {
        setNotificationsEnabled(!!profRes.data.fcm_token);
        setEmailEnabled(profRes.data.email_alerts !== false);
      }

      const appointmentsData = apptRes.data || [];
      const recordsData = recordsRes.data || [];

      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();
      const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1;
      const lastMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;

      let revThisMonth = 0, revLastMonth = 0;
      recordsData.forEach(rec => {
        if (rec.payment_status === 'paid' && rec.consultation_fee) {
          const dt = new Date(rec.consultation_date || rec.created_at);
          if (dt.getMonth() === currentMonth && dt.getFullYear() === currentYear) revThisMonth += Number(rec.consultation_fee);
          else if (dt.getMonth() === lastMonth && dt.getFullYear() === lastMonthYear) revLastMonth += Number(rec.consultation_fee);
        }
      });

      let compThisMonth = 0, compLastMonth = 0, upcoming = 0, pastTotal = 0, cancelledTotal = 0;
      const dayCounts = [0, 0, 0, 0, 0, 0, 0];
      const hourCounts = new Array(24).fill(0);
      const statusCounts = { completed: 0, confirmed: 0, pending: 0, cancelled: 0 };
      const modeByDay = {
        1: { day: 'M', f2f: 0, online: 0 }, 2: { day: 'T', f2f: 0, online: 0 }, 3: { day: 'W', f2f: 0, online: 0 },
        4: { day: 'T', f2f: 0, online: 0 }, 5: { day: 'F', f2f: 0, online: 0 }, 6: { day: 'S', f2f: 0, online: 0 },
        0: { day: 'S', f2f: 0, online: 0 },
      };

      appointmentsData.forEach(appt => {
        const dt = new Date(appt.appointment_time);
        
        if (appt.status === 'completed') statusCounts.completed++;
        else if (appt.status === 'confirmed') statusCounts.confirmed++;
        else if (appt.status === 'pending') statusCounts.pending++;
        else if (appt.status === 'cancelled' || appt.status === 'rejected') statusCounts.cancelled++;

        if (dt > now) {
          if (appt.status === 'confirmed' || appt.status === 'pending') upcoming++;
        } else {
          pastTotal++;
          if (appt.status === 'cancelled' || appt.status === 'rejected') cancelledTotal++;
        }

        if (appt.status === 'completed') {
          if (dt.getMonth() === currentMonth && dt.getFullYear() === currentYear) compThisMonth++;
          else if (dt.getMonth() === lastMonth && dt.getFullYear() === lastMonthYear) compLastMonth++;
        }

        if (appt.status === 'completed' || appt.status === 'confirmed') {
          dayCounts[dt.getDay()]++;
          hourCounts[dt.getHours()]++;
          if (appt.mode === 'f2f') modeByDay[dt.getDay()].f2f++; else modeByDay[dt.getDay()].online++;
        }
      });

      const revChange = revLastMonth === 0 ? (revThisMonth > 0 ? 100 : 0) : Math.round(((revThisMonth - revLastMonth) / revLastMonth) * 100);
      const compChange = compLastMonth === 0 ? (compThisMonth > 0 ? 100 : 0) : Math.round(((compThisMonth - compLastMonth) / compLastMonth) * 100);
      const cancelRate = pastTotal === 0 ? 0 : ((cancelledTotal / pastTotal) * 100).toFixed(1);

      const trendVals = [dayCounts[1], dayCounts[2], dayCounts[3], dayCounts[4], dayCounts[5], dayCounts[6], dayCounts[0]];
      const maxTrend = Math.max(...trendVals) || 1;
      const normalizedTrends = trendVals.map(v => (v / maxTrend) * 100);

      const stackData = [1, 2, 3, 4, 5, 6, 0].map(d => {
        const total = modeByDay[d].f2f + modeByDay[d].online || 1;
        return { day: modeByDay[d].day, f2f: (modeByDay[d].f2f / total) * 100, online: (modeByDay[d].online / total) * 100 };
      });

      const daysStr = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const peakHourIdx = hourCounts.indexOf(Math.max(...hourCounts));
      const formatHour = (h) => `${h % 12 || 12}:00 ${h >= 12 ? 'PM' : 'AM'}`;

      setMetrics({ revenueThisMonth: revThisMonth, revenueChange: revChange, completedThisMonth: compThisMonth, completedChange: compChange, upcomingCount: upcoming, cancellationRate: cancelRate });
      setChartData({ trendDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], trendVals: normalizedTrends, stackData, donutData: statusCounts });
      setInsights({ peakDay: Math.max(...dayCounts) > 0 ? daysStr[dayCounts.indexOf(Math.max(...dayCounts))] : "N/A", peakHour: Math.max(...hourCounts) > 0 ? `${formatHour(peakHourIdx)} – ${formatHour(peakHourIdx + 2)}` : "N/A", bestDay: "Friday" });

      setLoading(false);
    }
    fetchAnalytics();
  }, [user, profile]);

  const doctorName = profile?.full_name?.trim() || "Doctor";
  const clinicName = profile?.clinic_name || "MediConnect Clinic";
  const initials   = doctorName.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();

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
        .pd-content { 
          padding: 40px; 
          flex: 1; 
          overflow-y: auto; 
          max-width: 1200px;
          margin: 0 auto; 
          width: 100%; 
          animation: fadeUp 0.5s ease both; 
        }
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
        
        .pd-hero-btn { display: inline-flex; align-items: center; gap: 8px; background: rgba(255,255,255,0.15); color: #fff; border: 1px solid rgba(255,255,255,0.3); border-radius: 50px; padding: 12px 24px; font-size: 14px; font-weight: 700; cursor: pointer; text-decoration: none; transition: all 0.2s; position: relative; z-index: 2; backdrop-filter: blur(4px);}
        .pd-hero-btn:hover { background: rgba(255,255,255,0.25); transform: translateY(-2px); }

        /* ── KPI GRID ── */
        .pd-kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 32px; }
        .pd-kpi-card { background: #fff; border-radius: 24px; padding: 24px; border: 1px solid #e2e8f0; box-shadow: 0 4px 20px rgba(8,47,73,0.04); transition: transform 0.2s, box-shadow 0.2s; animation: fadeUp 0.4s ease both; }
        .pd-kpi-card:hover { transform: translateY(-3px); box-shadow: 0 16px 32px -8px rgba(8,47,73,0.1); border-color: var(--b200); }
        .pd-kpi-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px; }
        .pd-kpi-label { font-size: 12.5px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; }
        .pd-kpi-value { font-family: var(--serif); font-size: 40px; color: var(--b950); line-height: 1; margin-bottom: 14px; }
        
        .pd-trend { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; }
        .pd-trend.up { color: #16a34a; }
        .pd-trend.down { color: #dc2626; }
        .pd-trend-bg { display: flex; align-items: center; justify-content: center; padding: 2px 8px; border-radius: 8px; }
        .pd-trend.up .pd-trend-bg { background: #dcfce7; }
        .pd-trend.down .pd-trend-bg { background: #fee2e2; }
        .pd-trend-text { color: #64748b; font-weight: 500; font-size: 12px; }

        /* ── CHARTS ── */
        .pd-charts-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 24px; margin-bottom: 32px; }
        .pd-surface { background: #fff; border-radius: 24px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 24px rgba(8,47,73,0.03); animation: fadeUp 0.5s ease 0.1s both; }
        .pd-surface-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
        .pd-surface-title { font-family: var(--serif); font-size: 24px; font-weight: 400; color: var(--b950); margin: 0; letter-spacing: -0.01em;}
        
        .pd-chart-select { border: 1px solid #e2e8f0; background: #f8fafc; padding: 8px 14px; border-radius: 10px; font-size: 13px; font-weight: 600; color: #475569; outline: none; cursor: pointer; font-family: var(--sans); transition: all 0.2s; }
        .pd-chart-select:hover { border-color: var(--b300); }

        /* Trend Bar Chart */
        .pd-bar-chart { display: flex; align-items: flex-end; justify-content: space-between; height: 200px; padding-bottom: 24px; border-bottom: 1px dashed #e2e8f0; margin-bottom: 16px; }
        .pd-bar-wrap { display: flex; flex-direction: column; align-items: center; gap: 12px; width: 100%; height: 100%; justify-content: flex-end; position: relative; }
        .pd-bar-bg { width: 36px; background: var(--b50); border-radius: 10px; position: relative; height: 100%; display: flex; align-items: flex-end; transition: opacity 0.2s; cursor: pointer; }
        .pd-bar-bg:hover { opacity: 0.8; }
        .pd-bar-fill { width: 100%; background: linear-gradient(180deg, var(--b600), var(--b800)); border-radius: 10px; transition: height 1s var(--ease); }
        .pd-bar-fill.accent { background: linear-gradient(180deg, #10b981, #047857); } /* Peak day is green */
        .pd-bar-val { position: absolute; top: -26px; width: 100%; text-align: center; font-size: 12px; font-weight: 700; color: var(--b950); opacity: 0; transition: opacity 0.2s; }
        .pd-bar-bg:hover .pd-bar-val { opacity: 1; }
        .pd-bar-label { font-size: 13px; font-weight: 600; color: #64748b; }

        /* Donut Legend */
        .pd-donut-wrap { display: flex; flex-direction: column; align-items: center; gap: 32px; }
        .pd-legend { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; width: 100%; }
        .pd-legend-item { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; color: #475569; }
        .pd-legend-dot { width: 10px; height: 10px; border-radius: 50%; }

        /* ── BOTTOM ROW ── */
        .pd-bottom-grid { display: grid; grid-template-columns: 1fr 1.5fr; gap: 24px; margin-bottom: 40px; }

        /* Insights */
        .pd-insight-list { display: flex; flex-direction: column; gap: 16px; }
        .pd-insight-item { display: flex; align-items: center; gap: 16px; padding: 16px 20px; border-radius: 16px; background: #f8fafc; border: 1px solid #e2e8f0; transition: transform 0.2s, background 0.2s; }
        .pd-insight-item:hover { transform: translateX(4px); background: #fff; border-color: var(--b200); box-shadow: 0 4px 12px rgba(8,47,73,0.03); }
        .pd-insight-icon { width: 48px; height: 48px; border-radius: 14px; background: #fff; box-shadow: 0 4px 12px rgba(8,47,73,0.06); display: flex; align-items: center; justify-content: center; font-size: 20px; flex-shrink: 0; }
        .pd-insight-text h4 { margin: 0 0 4px 0; font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
        .pd-insight-text p { margin: 0; font-size: 16px; font-weight: 700; color: var(--b950); }
        .pd-insight-text span { font-weight: 500; color: #64748b; font-size: 13.5px; }

        /* Stacked Bar */
        .pd-stack-row { display: flex; align-items: center; gap: 16px; margin-bottom: 20px; }
        .pd-stack-label { width: 32px; font-size: 14px; font-weight: 700; color: #64748b; }
        .pd-stack-bar-wrap { flex: 1; height: 16px; background: var(--b50); border-radius: 999px; display: flex; overflow: hidden; }
        .pd-stack-f2f { height: 100%; background: var(--b800); transition: width 1s ease; }
        .pd-stack-online { height: 100%; background: var(--b300); transition: width 1s ease; }
        .pd-stack-legend { display: flex; justify-content: flex-end; gap: 20px; margin-top: 24px; padding-top: 20px; border-top: 1px dashed #e2e8f0; }

        /* Loading */
        .pd-loading { padding: 80px 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; color: #64748b; font-size: 15px; font-weight: 500; }
        .pd-spinner { width: 32px; height: 32px; border: 3px solid var(--b200); border-top-color: var(--b600); border-radius: 50%; animation: spin 0.8s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* ════ PRINT MEDIA QUERY FIX ════ */
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .pd-sidebar, 
          .pd-mobile-nav, 
          .pd-mobile-header, 
          .pd-hero-btn,
          .pd-bottom-toast { 
            display: none !important; 
          }
          .pd-layout { display: block; background: #fff; }
          .pd-main { width: 100%; margin: 0; padding: 0; display: block; }
          .pd-content { max-width: 100%; padding: 0; overflow: visible; display: block; }
          
          /* Keep cards together, stop them breaking across pages */
          .pd-kpi-card, .pd-surface, .pd-insight-item { page-break-inside: avoid; }
          
          /* Retain Hero text colors */
          .pd-hero { padding: 24px; border-radius: 16px; page-break-inside: avoid; color: #fff !important; }
          .pd-hero-title, .pd-hero-sub, .pd-hero-eyebrow { color: #fff !important; }
        }

        /* Responsive */
        @media (max-width: 1100px) {
          .pd-kpi-grid { grid-template-columns: repeat(2, 1fr); }
          .pd-charts-grid { grid-template-columns: 1fr; }
          .pd-bottom-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 768px) {
          .pd-sidebar       { display: none; }
          .pd-mobile-nav    { display: block; }
          .pd-mobile-header { display: flex; }
          .pd-layout        { flex-direction: column; }
          .pd-main          { padding-bottom: 80px; }
          .pd-content       { padding: 20px; }

          .pd-hero { padding: 28px 24px; flex-direction: column; align-items: flex-start; gap: 20px; }
          .pd-hero-title { font-size: 32px; }
          .pd-kpi-grid { grid-template-columns: repeat(2, 1fr); gap: 12px; }
          .pd-kpi-card { padding: 20px; }
          .pd-kpi-value { font-size: 32px; }
          .pd-surface { padding: 24px; }
          .pd-stack-legend { justify-content: flex-start; flex-wrap: wrap; }
        }
        @media (max-width: 500px) {
          .pd-kpi-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="pd-layout">
        
        {/* ════ DESKTOP SIDEBAR ════ */}
        <aside className="pd-sidebar">
          <div className="pd-sidebar-profile">
            <div className="pd-sidebar-avatar">
              {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : initials}
            </div>
            <div className="pd-sidebar-name">Dr. {doctorName}</div>
            <div className="pd-sidebar-spec">{profile?.specialization || profile?.role || "Specialist"}</div>
            <div className="pd-sidebar-clinic">{clinicName}</div>
          </div>

          <div className="pd-nav-section">
            <span className="pd-nav-label">Menu</span>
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
            <Link to="#" className="pd-nav-item active">
              <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg></div>
              Analytics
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
          
          {/* Mobile Header */}
          <header className="pd-mobile-header">
            <div className="pd-mobile-header-left">
              <div className="pd-mobile-avatar">
                {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : initials}
              </div>
              <div>
                <div className="pd-mobile-header-name">Dr. {doctorName}</div>
                <div className="pd-mobile-header-role">Provider Portal</div>
              </div>
            </div>
          </header>

          <div className="pd-content">
            {loading ? (
              <div className="pd-loading">
                <div className="pd-spinner" />
                Crunching your performance metrics...
              </div>
            ) : (
              <>
                {/* ── HERO BANNER ── */}
                <div className="pd-hero">
                  <div className="pd-hero-title-wrap">
                    <div className="pd-hero-eyebrow">
                      <span className="pd-hero-eyebrow-dot" /> Performance & Metrics
                    </div>
                    <h1 className="pd-hero-title">Analytics <em>& Insights</em></h1>
                    <p className="pd-hero-sub">Track your clinic's performance, revenue, and patient trends in real-time.</p>
                  </div>
                  <button className="pd-hero-btn" onClick={() => window.print()}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    Export Report
                  </button>
                </div>

                {/* ── KPI CARDS ── */}
                <div className="pd-kpi-grid">
                  <div className="pd-kpi-card">
                    <div className="pd-kpi-header">
                      <span className="pd-kpi-label">Month Revenue</span>
                      <Sparkline color={metrics.revenueChange >= 0 ? "#16a34a" : "#dc2626"} trend={metrics.revenueChange >= 0 ? "up" : "down"} />
                    </div>
                    <div className="pd-kpi-value">RM {metrics.revenueThisMonth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    <div className={`pd-trend ${metrics.revenueChange >= 0 ? "up" : "down"}`}>
                      <div className="pd-trend-bg">{metrics.revenueChange >= 0 ? "↑" : "↓"} {Math.abs(metrics.revenueChange)}%</div>
                      <span className="pd-trend-text">from last month</span>
                    </div>
                  </div>

                  <div className="pd-kpi-card">
                    <div className="pd-kpi-header">
                      <span className="pd-kpi-label">Completed Consults</span>
                      <Sparkline color={metrics.completedChange >= 0 ? "var(--b600)" : "#dc2626"} trend={metrics.completedChange >= 0 ? "up" : "down"} />
                    </div>
                    <div className="pd-kpi-value">{metrics.completedThisMonth}</div>
                    <div className={`pd-trend ${metrics.completedChange >= 0 ? "up" : "down"}`}>
                      <div className="pd-trend-bg">{metrics.completedChange >= 0 ? "↑" : "↓"} {Math.abs(metrics.completedChange)}%</div>
                      <span className="pd-trend-text">from last month</span>
                    </div>
                  </div>

                  <div className="pd-kpi-card">
                    <div className="pd-kpi-header">
                      <span className="pd-kpi-label">Upcoming Appts</span>
                      <Sparkline color="var(--b800)" trend="up" />
                    </div>
                    <div className="pd-kpi-value">{metrics.upcomingCount}</div>
                    <div className="pd-trend up">
                      <div className="pd-trend-bg" style={{background: 'var(--b100)', color: 'var(--b800)'}}>Active</div>
                      <span className="pd-trend-text">pending & confirmed</span>
                    </div>
                  </div>

                  <div className="pd-kpi-card">
                    <div className="pd-kpi-header">
                      <span className="pd-kpi-label">Cancellation Rate</span>
                      <Sparkline color={metrics.cancellationRate > 10 ? "#dc2626" : "#16a34a"} trend={metrics.cancellationRate > 10 ? "down" : "up"} />
                    </div>
                    <div className="pd-kpi-value">{metrics.cancellationRate}%</div>
                    <div className={`pd-trend ${metrics.cancellationRate > 10 ? "down" : "up"}`}>
                      <div className="pd-trend-bg">{metrics.cancellationRate > 10 ? "High" : "Optimal"}</div>
                      <span className="pd-trend-text">all time average</span>
                    </div>
                  </div>
                </div>

                {/* ── CHARTS ROW ── */}
                <div className="pd-charts-grid">
                  <div className="pd-surface">
                    <div className="pd-surface-header">
                      <h3 className="pd-surface-title">Appointments Trend (All Time)</h3>
                      <select className="pd-chart-select"><option>Days of Week</option></select>
                    </div>
                    
                    <div className="pd-bar-chart">
                      {chartData.trendDays.map((day, i) => {
                        const val = chartData.trendVals[i];
                        const isPeak = val === 100 && val > 0;
                        return (
                          <div className="pd-bar-wrap" key={day}>
                            <div className="pd-bar-bg" style={{ height: "100%" }}>
                              <div className="pd-bar-val">{Math.round(val)}%</div>
                              <div className={`pd-bar-fill ${isPeak ? 'accent' : ''}`} style={{ height: `${val}%` }} />
                            </div>
                            <span className="pd-bar-label">{day}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pd-surface">
                    <div className="pd-surface-header">
                      <h3 className="pd-surface-title">Status Breakdown</h3>
                    </div>
                    <div className="pd-donut-wrap">
                      <MultiDonut data={chartData.donutData} />
                      <div className="pd-legend">
                        <div className="pd-legend-item"><span className="pd-legend-dot" style={{background: "#0284c7"}}/> Completed</div>
                        <div className="pd-legend-item"><span className="pd-legend-dot" style={{background: "#10b981"}}/> Confirmed</div>
                        <div className="pd-legend-item"><span className="pd-legend-dot" style={{background: "#f59e0b"}}/> Pending</div>
                        <div className="pd-legend-item"><span className="pd-legend-dot" style={{background: "#ef4444"}}/> Cancelled</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── BOTTOM ROW ── */}
                <div className="pd-bottom-grid">
                  <div className="pd-surface" style={{padding: '32px 24px'}}>
                    <div className="pd-surface-header" style={{ marginBottom: 20, padding: '0 8px' }}>
                      <h3 className="pd-surface-title">Professional Insights</h3>
                    </div>
                    <div className="pd-insight-list">
                      <div className="pd-insight-item">
                        <div className="pd-insight-icon">🔥</div>
                        <div className="pd-insight-text">
                          <h4>Peak Consultation Day</h4>
                          <p>{insights.peakDay} <span>(Highest volume)</span></p>
                        </div>
                      </div>
                      <div className="pd-insight-item">
                        <div className="pd-insight-icon">⏰</div>
                        <div className="pd-insight-text">
                          <h4>Peak Hours</h4>
                          <p>{insights.peakHour}</p>
                        </div>
                      </div>
                      <div className="pd-insight-item">
                        <div className="pd-insight-icon">✅</div>
                        <div className="pd-insight-text">
                          <h4>Best Attendance</h4>
                          <p>{insights.bestDay} <span>(Lowest no-show rate)</span></p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pd-surface">
                    <div className="pd-surface-header">
                      <h3 className="pd-surface-title">Consultation Format (By Day)</h3>
                    </div>
                    <div style={{ marginTop: 24 }}>
                      {chartData.stackData.map((row, i) => (
                        <div className="pd-stack-row" key={i}>
                          <span className="pd-stack-label">{row.day}</span>
                          <div className="pd-stack-bar-wrap">
                            <div className="pd-stack-f2f" style={{ width: `${row.f2f}%` }} />
                            <div className="pd-stack-online" style={{ width: `${row.online}%` }} />
                          </div>
                        </div>
                      ))}
                      
                      <div className="pd-stack-legend">
                        <div className="pd-legend-item">
                          <span className="pd-legend-dot" style={{background: "var(--b800)"}}/> Face-to-Face
                        </div>
                        <div className="pd-legend-item">
                          <span className="pd-legend-dot" style={{background: "var(--b300)"}}/> Online Telehealth
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* ════ MOBILE BOTTOM NAV ════ */}
        <nav className="pd-mobile-nav">
          <div className="pd-mobile-nav-inner">
            <Link to="/dashboard/doctor" className="pd-mobile-nav-item">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></div>
              <span className="pd-mobile-nav-label">Home</span>
            </Link>
            <Link to="/appointments/doctor" className="pd-mobile-nav-item">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
              <span className="pd-mobile-nav-label">Appts</span>
            </Link>
            <Link to="/doctor/availability" className="pd-mobile-nav-item">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
              <span className="pd-mobile-nav-label">Time</span>
            </Link>
            <Link to="#" className="pd-mobile-nav-item active">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg></div>
              <span className="pd-mobile-nav-label">Stats</span>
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