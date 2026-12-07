import { useEffect, useState, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { requestFirebaseToken } from "../lib/firebase";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

const customMarker = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
});

/* ─── Animated count-up number ─── */
function AnimatedNumber({ value, duration = 1200 }) {
  const [display, setDisplay] = useState(0);
  const fired = useRef(false);
  useEffect(() => {
    if (!value || fired.current) return;
    fired.current = true;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min((now - t0) / duration, 1);
      setDisplay(Math.round((1 - Math.pow(1 - p, 3)) * value));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [value, duration]);
  return <>{display}</>;
}

/* ─── Skeleton card ─── */
function SkeletonCard() {
  return (
    <div className="pd-skeleton-card">
      <div className="pd-sk-cover" />
      <div className="pd-skeleton-top">
        <div className="pd-sk-avatar" />
        <div className="pd-sk-line" style={{ width: "55%", marginTop: 12 }} />
        <div className="pd-sk-line" style={{ width: "35%", marginTop: 12, height: 10, borderRadius: 100 }} />
      </div>
      <div className="pd-skeleton-body">
        <div className="pd-sk-line" style={{ width: "80%" }} />
        <div style={{ height: 1, background: "#f1f5f9", margin: "14px 0" }} />
        <div style={{ display: "flex", gap: 8 }}>
          <div className="pd-sk-line" style={{ flex: 1, height: 40, borderRadius: 12 }} />
          <div className="pd-sk-line" style={{ width: 44, height: 40, borderRadius: 12 }} />
        </div>
      </div>
    </div>
  );
}

/* ─── Clean & Trustworthy Doctor Card ─── */
function DocCard({ d, i }) {
  return (
    <div
      className="pd-doc-card"
      style={{ animationDelay: `${Math.min(i * 0.08, 0.56)}s` }}
    >
      {/* The Banner Background */}
      <div className="pd-doc-cover" />
      
      <div className="pd-doc-top">
        {/* Avatar popped up over the banner perfectly cropped */}
        <div className="pd-doc-avatar-wrap">
          {d.avatar_url
            ? <img src={d.avatar_url} alt={d.full_name || "Doctor"} />
            : d.full_name?.charAt(0)?.toUpperCase() || "D"}
          <div className="pd-doc-avail" />
        </div>
        <h3 className="pd-doc-name">{d.full_name ? `Dr. ${d.full_name}` : "Doctor"}</h3>
        <div className="pd-doc-spec">{d.specialization || "General Practice"}</div>
      </div>

      <div className="pd-doc-body">
        <p className="pd-doc-clinic">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          <span className="pd-doc-clinic-text">{d.clinic_name || "Clinic not specified"}</span>
        </p>
        <div className="pd-doc-divider" />
        <div className="pd-doc-actions">
          <Link to={`/doctors/${d.id}`} className="pd-doc-btn-book">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            Book Now
          </Link>
          <Link to={`/doctors/${d.id}`} className="pd-doc-btn-profile" title="View Profile">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          </Link>
        </div>
      </div>
    </div>
  );
}

/* ─── Main page ─── */
export default function Doctors() {
  const { user, profile } = useAuth();
  const [doctors,  setDoctors]  = useState([]);
  const [clinics,  setClinics]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeSpec, setActiveSpec] = useState("All");
  const [viewMode,   setViewMode]   = useState("grid");

  // ── Notifications & Toast State ──
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [isTogglingAlerts, setIsTogglingAlerts] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [isTogglingEmail, setIsTogglingEmail] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const mapCenter = [5.38, 100.31];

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
      showToast("Failed to update notification settings.");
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

  // Fetch doctors and clinics
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const [dRes, cRes] = await Promise.all([
        supabase.from("profiles").select("id,full_name,specialization,clinic_name,avatar_url,role").eq("role","doctor"),
        supabase.from("clinics").select("*"),
      ]);
      if (!dRes.error) setDoctors(dRes.data || []);
      if (!cRes.error) setClinics(cRes.data || []);
      setLoading(false);
    }
    loadData();
  }, []);

  // Fetch current user notification settings
  useEffect(() => {
    if (!user) return;
    async function fetchSettings() {
      const { data } = await supabase
        .from("profiles")
        .select("fcm_token, email_alerts") // <-- Added email_alerts here
        .eq("id", user.id)
        .single();
        
      if (data) {
        setNotificationsEnabled(!!data.fcm_token);
        setEmailEnabled(data.email_alerts !== false); // <-- Matches your dashboard logic
      }
    }
    fetchSettings();
  }, [user]);

  const specializations = useMemo(() => {
    const s = doctors.map(d => d.specialization).filter(Boolean);
    return ["All", ...Array.from(new Set(s)).sort()];
  }, [doctors]);

  const uniqueSpecCount = useMemo(() =>
    new Set(doctors.map(d => d.specialization).filter(Boolean)).size, [doctors]);

  const filteredDoctors = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return doctors.filter(d => {
      const ms = !q || [d.full_name, d.specialization, d.clinic_name].some(v => v?.toLowerCase().includes(q));
      const mp = activeSpec === "All" || d.specialization === activeSpec;
      return ms && mp;
    });
  }, [doctors, searchTerm, activeSpec]);

  const getDirections = (lat, lng) =>
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, "_blank");

  const name     = profile?.full_name?.trim() || "Patient";
  const initials = name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const isFiltered = searchTerm || activeSpec !== "All";

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}

        :root{
          --b950:#082f49;--b900:#0c4a6e;--b800:#075985;--b700:#0369a1;
          --b600:#0284c7;--b500:#0ea5e9;--b400:#38bdf8;--b300:#7dd3fc;
          --b200:#bae6fd;--b100:#e0f2fe;--b50:#f0f9ff;--white:#fff;
          --sans:'DM Sans',sans-serif;--serif:'Fraunces',serif;
          --ease:cubic-bezier(.16,1,.3,1);
        }

        /* ══ KEYFRAMES ══ */
        @keyframes fadeUp     { from{opacity:0;transform:translateY(18px)} to{opacity:1;transform:translateY(0)} }
        @keyframes popIn      { 0%{opacity:0;transform:scale(.88) translateY(16px)} 65%{opacity:1;transform:scale(1.03) translateY(-3px)} 100%{opacity:1;transform:scale(1) translateY(0)} }
        @keyframes pulseDot   { 0%,100%{box-shadow:0 0 0 0 rgba(34,197,94,.5)} 60%{box-shadow:0 0 0 7px rgba(34,197,94,0)} }
        @keyframes shimmerBar { 0%{background-position:-400px 0} 100%{background-position:400px 0} }
        @keyframes float1     { 0%,100%{transform:translate(0,0) scale(1)} 33%{transform:translate(40px,-30px) scale(1.06)} 66%{transform:translate(-20px,18px) scale(.94)} }
        @keyframes float2     { 0%,100%{transform:translate(0,0) scale(1)} 33%{transform:translate(-35px,24px) scale(1.08)} 66%{transform:translate(28px,-14px) scale(.93)} }
        @keyframes float3     { 0%,100%{transform:translate(0,0)} 50%{transform:translate(20px,-20px)} }
        @keyframes textShimmer{ 0%{background-position:200% center} 100%{background-position:-200% center} }
        @keyframes slideIn    { from{opacity:0;transform:translateX(-10px)} to{opacity:1;transform:translateX(0)} }
        @keyframes scaleIn    { from{opacity:0;transform:scale(.8)} to{opacity:1;transform:scale(1)} }

        /* ══ LAYOUT ══ */
        .pd-layout{display:flex;min-height:100vh;font-family:var(--sans);background:#f8fafc;color:var(--b950);position:relative;overflow-x:hidden}

        /* ── Animated background blobs ── */
        .pd-blob{position:fixed;border-radius:50%;pointer-events:none;z-index:0;filter:blur(70px);opacity:.045}
        .pd-blob-1{width:700px;height:700px;background:var(--b500);top:-200px;right:-200px;animation:float1 22s ease-in-out infinite}
        .pd-blob-2{width:500px;height:500px;background:var(--b400);bottom:50px;left:-180px;animation:float2 28s ease-in-out infinite}
        .pd-blob-3{width:300px;height:300px;background:var(--b300);top:40%;left:40%;animation:float3 18s ease-in-out infinite}

        /* ══ SIDEBAR ══ */
        .pd-sidebar{
          width:260px;min-width:260px;background:var(--white);border-right:1px solid #e2e8f0;
          display:flex;flex-direction:column;padding:32px 20px;position:sticky;top:0;
          height:100vh;overflow-y:auto;flex-shrink:0;z-index:50;
        }
        .pd-sidebar-profile{display:flex;flex-direction:column;align-items:center;text-align:center;margin-bottom:32px}
        .pd-sidebar-avatar{
          width:88px;height:88px;border-radius:24px;background:var(--b50);border:2px solid var(--b200);
          color:var(--b700);display:flex;align-items:center;justify-content:center;
          font-size:32px;font-weight:700;margin-bottom:16px;overflow:hidden;
          box-shadow:0 8px 24px rgba(14,165,233,.12);transition:transform .3s var(--ease),box-shadow .3s;
        }
        .pd-sidebar-avatar:hover{transform:scale(1.05);box-shadow:0 12px 32px rgba(14,165,233,.2)}
        .pd-sidebar-avatar img{width:100%;height:100%;object-fit:cover}
        .pd-sidebar-name{font-size:16px;font-weight:700;color:var(--b950);margin-bottom:4px}
        .pd-sidebar-spec{font-size:12.5px;color:var(--b600);font-weight:600;margin-bottom:4px}
        .pd-sidebar-clinic{font-size:12px;color:#64748b}
        .pd-nav-section{margin-bottom:28px}
        .pd-nav-label{font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.1em;padding:0 12px;margin-bottom:8px;display:block}
        .pd-nav-item{
          display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:12px;
          font-size:14.5px;font-weight:600;color:#475569;text-decoration:none;cursor:pointer;
          transition:all .2s;margin-bottom:4px;border:none;background:none;
          width:100%;text-align:left;font-family:var(--sans);
        }
        .pd-nav-item:hover{background:var(--b50);color:var(--b900);transform:translateX(3px)}
        .pd-nav-item.active{background:var(--b800);color:#fff;box-shadow:0 4px 12px rgba(7,89,133,.25)}
        .pd-nav-icon{display:flex;align-items:center;justify-content:center;width:20px}
        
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

        .pd-promo{
          margin-top:auto;background:var(--b950);border-radius:20px;padding:24px 20px;
          position:relative;overflow:hidden;text-align:center;
        }
        .pd-promo::after{content:'';position:absolute;width:120px;height:120px;border-radius:50%;background:radial-gradient(circle,var(--b800) 0%,transparent 70%);bottom:-40px;right:-40px;pointer-events:none}
        .pd-promo-title{font-family:var(--serif);font-size:20px;color:#fff;line-height:1.2;margin-bottom:6px;position:relative;z-index:2}
        .pd-promo-title em{font-style:italic;color:var(--b400)}
        .pd-promo-sub{font-size:12.5px;color:#94a3b8;margin-bottom:16px;position:relative;z-index:2}
        .pd-promo-btn{
          display:block;background:var(--b600);color:#fff;border:none;border-radius:10px;
          padding:10px;font-size:13.5px;font-weight:700;cursor:pointer;text-decoration:none;
          box-shadow:0 4px 12px rgba(2,132,199,.3);transition:all .2s;position:relative;z-index:2;
        }
        .pd-promo-btn:hover{background:var(--b500);transform:translateY(-2px);box-shadow:0 8px 20px rgba(2,132,199,.4)}

        /* ══ MOBILE NAV ══ */
        .pd-mobile-nav{
          display:none;position:fixed;bottom:0;left:0;right:0;background:#fff;
          border-top:1px solid #e2e8f0;padding:8px 0 max(8px,env(safe-area-inset-bottom));
          z-index:100;box-shadow:0 -4px 24px rgba(8,47,73,.08);
        }
        .pd-mobile-nav-inner{display:flex;justify-content:space-around;align-items:center}
        .pd-mobile-nav-item{
          display:flex;flex-direction:column;align-items:center;gap:4px;padding:4px 12px;
          text-decoration:none;cursor:pointer;border:none;background:none;
          font-family:var(--sans);color:#64748b;transition:color .15s;min-width:56px;
        }
        .pd-mobile-nav-item.active{color:var(--b800)}
        .pd-mobile-nav-item.active .pd-mobile-nav-icon{background:var(--b50);color:var(--b700);border-radius:12px;padding:6px 16px}
        .pd-mobile-nav-icon{display:flex;align-items:center;justify-content:center;padding:6px 16px}
        .pd-mobile-nav-label{font-size:10px;font-weight:700}

        /* ══ MOBILE HEADER ══ */
        .pd-mobile-header{
          display:none;background:#fff;border-bottom:1px solid #e2e8f0;padding:12px 20px;
          position:sticky;top:0;z-index:50;align-items:center;justify-content:space-between;
          box-shadow:0 2px 12px rgba(8,47,73,.03);
        }
        .pd-mobile-header-left{display:flex;align-items:center;gap:12px}
        .pd-mobile-avatar{
          width:40px;height:40px;border-radius:12px;background:var(--b50);border:1px solid var(--b200);
          display:flex;align-items:center;justify-content:center;color:var(--b700);
          font-size:16px;font-weight:700;overflow:hidden;flex-shrink:0;
        }
        .pd-mobile-avatar img{width:100%;height:100%;object-fit:cover}
        .pd-mobile-header-name{font-size:15px;font-weight:700;color:var(--b950)}
        .pd-mobile-header-role{font-size:12px;color:#64748b;font-weight:500}

        /* ══ MAIN ══ */
        .pd-main{flex:1;display:flex;flex-direction:column;min-width:0;position:relative;z-index:1}
        .pd-content{padding:40px;flex:1;max-width:1400px;margin:0 auto;width:100%}

        /* ── PAGE HEADER ── */
        .pd-page-header{margin-bottom:28px;animation:fadeUp .5s var(--ease) both}
        .pd-eyebrow{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--b600);margin-bottom:10px}
        .pd-eyebrow-dot{width:6px;height:6px;border-radius:50%;background:var(--b600);display:inline-block;animation:pulseDot 2s ease-in-out infinite}
        .pd-page-title{font-family:var(--serif);font-size:42px;color:var(--b950);font-weight:400;line-height:1.1;margin-bottom:8px;letter-spacing:-.02em}
        .pd-page-title em{
          font-style:italic;
          background:linear-gradient(120deg,var(--b700) 0%,var(--b500) 30%,var(--b300) 50%,var(--b500) 70%,var(--b700) 100%);
          background-size:300% 100%;
          -webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;
          animation:textShimmer 4s ease-in-out infinite;
        }
        .pd-page-sub{font-size:15px;color:#64748b;max-width:480px;line-height:1.6}

        /* ── STATS STRIP ── */
        .pd-stats-strip{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:20px}
        .pd-stat-card{
          background:#fff;border:1px solid #e2e8f0;border-radius:20px;
          padding:18px 20px;display:flex;align-items:center;gap:14px;
          box-shadow:0 2px 8px rgba(8,47,73,.03);
          animation:popIn .5s var(--ease) both;
          transition:transform .25s var(--ease),box-shadow .25s,border-color .2s;
          cursor:default;
        }
        .pd-stat-card:hover{transform:translateY(-4px) scale(1.02);box-shadow:0 12px 28px rgba(8,47,73,.09);border-color:var(--b200)}
        .pd-stat-card:nth-child(1){animation-delay:.05s}
        .pd-stat-card:nth-child(2){animation-delay:.12s}
        .pd-stat-card:nth-child(3){animation-delay:.19s}
        .pd-stat-icon{
          width:48px;height:48px;border-radius:14px;background:var(--b50);border:1px solid var(--b200);
          display:flex;align-items:center;justify-content:center;color:var(--b700);flex-shrink:0;
          transition:background .2s,border-color .2s,transform .2s;
        }
        .pd-stat-card:hover .pd-stat-icon{background:var(--b100);border-color:var(--b300);transform:rotate(-8deg) scale(1.1)}
        .pd-stat-num{font-family:var(--serif);font-size:28px;font-weight:400;color:var(--b950);line-height:1;margin-bottom:3px}
        .pd-stat-label{font-size:12px;font-weight:600;color:#64748b}

        /* ── CONTROLS BAR ── */
        .pd-controls-bar{
          background:#fff;border:1px solid #e2e8f0;border-radius:20px;
          padding:14px 16px;margin-bottom:20px;
          display:flex;flex-direction:column;gap:12px;
          box-shadow:0 2px 8px rgba(8,47,73,.03);
          animation:fadeUp .5s var(--ease) .1s both;
          transition:box-shadow .2s;
        }
        .pd-controls-bar:focus-within{box-shadow:0 0 0 3px rgba(14,165,233,.1),0 4px 20px rgba(8,47,73,.07)}
        .pd-controls-top{display:flex;align-items:center;gap:10px}
        .pd-search-wrap{flex:1;position:relative}
        .pd-search-input{
          width:100%;height:46px;padding:0 16px 0 46px;
          border:1.5px solid #e2e8f0;border-radius:13px;font-size:14px;
          font-family:var(--sans);color:var(--b950);background:var(--b50);
          outline:none;transition:border-color .25s,box-shadow .25s,background .25s;
        }
        .pd-search-input:focus{border-color:var(--b500);box-shadow:0 0 0 4px rgba(14,165,233,.12);background:#fff}
        .pd-search-input::placeholder{color:#94a3b8}
        .pd-search-icon{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#94a3b8;pointer-events:none;display:flex;transition:color .2s}
        .pd-search-wrap:focus-within .pd-search-icon{color:var(--b600)}
        .pd-view-toggle{display:flex;gap:4px;background:var(--b50);border:1px solid #e2e8f0;border-radius:13px;padding:4px;flex-shrink:0}
        .pd-view-btn{
          width:38px;height:38px;border-radius:9px;border:none;background:none;
          color:#94a3b8;display:flex;align-items:center;justify-content:center;
          cursor:pointer;transition:all .2s var(--ease);
        }
        .pd-view-btn.active{background:var(--b800);color:#fff;box-shadow:0 2px 10px rgba(7,89,133,.3);transform:scale(1.05)}
        .pd-view-btn:not(.active):hover{background:var(--b100);color:var(--b700);transform:scale(1.05)}
        .pd-spec-pills{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none}
        .pd-spec-pills::-webkit-scrollbar{display:none}
        .pd-spec-pill{
          flex-shrink:0;padding:7px 18px;border-radius:100px;font-size:12.5px;
          font-weight:600;font-family:var(--sans);border:1.5px solid #e2e8f0;
          background:#fff;color:#64748b;cursor:pointer;
          transition:all .2s var(--ease);white-space:nowrap;
          animation:slideIn .3s var(--ease) both;
        }
        .pd-spec-pill:hover{border-color:var(--b400);color:var(--b700);background:var(--b50);transform:translateY(-2px);box-shadow:0 4px 12px rgba(7,89,133,.1)}
        .pd-spec-pill.active{background:var(--b800);border-color:var(--b800);color:#fff;box-shadow:0 4px 12px rgba(7,89,133,.25);transform:translateY(-2px)}
        .pd-spec-pill:active{transform:scale(.96)}

        /* ── MAP CTA BANNER ── */
        .pd-map-cta{
          display:flex;align-items:center;justify-content:space-between;
          background:linear-gradient(135deg,var(--b50) 0%,#fff 100%);
          border:1px solid var(--b200);border-radius:18px;padding:14px 18px;margin-bottom:20px;
          animation:fadeUp .5s var(--ease) .14s both;
          transition:box-shadow .2s,transform .2s var(--ease);
        }
        .pd-map-cta:hover{box-shadow:0 8px 24px rgba(8,47,73,.06);transform:translateY(-2px)}
        .pd-map-cta-left{display:flex;align-items:center;gap:12px}
        .pd-map-cta-icon{color:var(--b600);display:flex;flex-shrink:0;animation:float3 4s ease-in-out infinite}
        .pd-map-cta-title{font-size:14px;font-weight:700;color:var(--b800)}
        .pd-map-cta-sub{font-size:12px;color:#64748b;margin-top:2px}
        .pd-map-cta-btn{
          display:flex;align-items:center;gap:6px;padding:10px 18px;
          border-radius:11px;background:var(--b800);color:#fff;
          font-size:13px;font-weight:700;border:none;cursor:pointer;
          transition:all .2s var(--ease);font-family:var(--sans);flex-shrink:0;white-space:nowrap;
        }
        .pd-map-cta-btn:hover{background:var(--b700);transform:translateY(-2px);box-shadow:0 6px 16px rgba(7,89,133,.3)}
        .pd-map-cta-btn:active{transform:scale(.97)}

        /* ── RESULTS BAR ── */
        .pd-results-bar{
          display:flex;align-items:center;justify-content:space-between;
          margin-bottom:20px;padding:0 2px;
          animation:fadeUp .4s var(--ease) .16s both;
        }
        .pd-results-count{font-size:13.5px;font-weight:600;color:#64748b;display:flex;align-items:center;gap:10px}
        .pd-results-count strong{color:var(--b950)}
        .pd-clear-btn{
          font-size:12px;font-weight:700;color:var(--b600);background:var(--b50);
          border:1px solid var(--b200);border-radius:8px;padding:5px 12px;
          cursor:pointer;font-family:var(--sans);transition:all .2s;
        }
        .pd-clear-btn:hover{background:var(--b100);color:var(--b800);transform:scale(1.05)}

        /* ── MAP SECTION ── */
        .pd-map-section{
          background:#fff;border-radius:22px;border:1px solid #e2e8f0;
          box-shadow:0 4px 12px rgba(8,47,73,.04);overflow:hidden;
          margin-bottom:32px;animation:fadeUp .5s var(--ease) both;
        }
        .pd-map-header{
          padding:14px 20px;display:flex;align-items:center;justify-content:space-between;
          border-bottom:1px solid #f1f5f9;background:linear-gradient(135deg,var(--b50) 0%,#fff 100%);
        }
        .pd-map-header-left{display:flex;align-items:center;gap:12px}
        .pd-map-icon-wrap{
          width:38px;height:38px;border-radius:10px;background:var(--b100);
          border:1px solid var(--b200);display:flex;align-items:center;justify-content:center;
          color:var(--b700);flex-shrink:0;
        }
        .pd-map-header-title{font-size:14.5px;font-weight:700;color:var(--b950)}
        .pd-map-header-sub{font-size:12px;color:#64748b;margin-top:1px}
        .pd-map-back-btn{
          display:flex;align-items:center;gap:6px;padding:9px 16px;
          border-radius:11px;background:var(--b800);color:#fff;
          font-size:13px;font-weight:700;border:none;cursor:pointer;
          transition:all .2s var(--ease);font-family:var(--sans);
        }
        .pd-map-back-btn:hover{background:var(--b700);transform:translateY(-2px);box-shadow:0 6px 16px rgba(7,89,133,.3)}
        .pd-map-container{height:460px}

        /* Leaflet */
        .leaflet-popup-content-wrapper{border-radius:16px !important;padding:0 !important;overflow:hidden;box-shadow:0 12px 24px rgba(8,47,73,.15) !important;border:1px solid #e2e8f0}
        .leaflet-popup-content{margin:0 !important;width:280px !important}
        .popup-img{width:100%;height:120px;object-fit:cover;background:var(--b50);border-bottom:1px solid #e2e8f0}
        .popup-body{padding:16px;font-family:var(--sans)}
        .popup-title{margin:0 0 4px;font-size:16px;font-weight:700;color:var(--b950)}
        .popup-address{margin:0 0 12px;font-size:12.5px;color:#64748b;line-height:1.4}
        .popup-doc-list{background:#f8fafc;border-radius:12px;padding:12px;margin-bottom:12px;border:1px solid #e2e8f0}
        .popup-doc-list-title{font-size:11px;font-weight:700;text-transform:uppercase;color:var(--b600);margin:0 0 10px;letter-spacing:.05em}
        .popup-doc-item{display:flex;align-items:center;gap:10px;margin-bottom:10px}
        .popup-doc-item:last-child{margin-bottom:0}
        .popup-doc-avatar{width:32px;height:32px;border-radius:50%;background:var(--b100);color:var(--b700);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0}
        .popup-doc-name{font-size:13px;font-weight:700;color:var(--b950);margin:0 0 2px}
        .popup-doc-spec{font-size:11.5px;color:#64748b;margin:0;font-weight:500}
        .popup-btn{
          width:100%;background:var(--b800);color:#fff;border:none;border-radius:10px;
          padding:10px;font-size:13.5px;font-weight:700;cursor:pointer;
          display:flex;align-items:center;justify-content:center;gap:8px;
          font-family:var(--sans);transition:all .2s;
        }
        .popup-btn:hover{background:var(--b900);transform:translateY(-1px)}

        /* ══ CLEAN DOCTOR GRID ══ */
        .pd-doc-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:22px;animation:fadeUp .5s var(--ease) .2s both}

        /* ══ CLEAN DOCTOR CARD (LINKEDIN POP-OUT STYLE) ══ */
        .pd-doc-card{
          background:#fff;border-radius:20px;border:1px solid #e2e8f0;
          box-shadow:0 2px 8px rgba(8,47,73,.04);overflow:hidden;
          display:flex;flex-direction:column;
          animation:fadeUp .5s var(--ease) both;
          transition:transform .25s var(--ease),box-shadow .25s var(--ease),border-color .25s;
          position: relative;
        }
        .pd-doc-card:hover{
          transform:translateY(-4px);
          box-shadow:0 12px 24px rgba(8,47,73,.08);
          border-color:#cbd5e1;
        }

        /* New Banner Cover */
        .pd-doc-cover {
          height: 80px;
          background: linear-gradient(135deg, var(--b300) 0%, var(--b600) 100%);
          width: 100%;
        }

        .pd-doc-top{
          background:#fff;
          padding: 0 20px 20px; /* Removed top padding */
          display:flex;flex-direction:column;align-items:center;
          border-bottom:1px solid #f1f5f9;
          position: relative;
        }

        /* The Classic Overlap Avatar Wrapper */
        .pd-doc-avatar-wrap{
          width: 120px; height: 120px; /* Big, solid presence */
          border-radius: 50%;
          background: var(--b50); 
          border: 4px solid #fff; /* Thick white border separates it from the banner */
          box-shadow: 0 4px 14px rgba(8, 47, 73, 0.12); /* Gives it that floating 3D look */
          position: relative;
          display: flex; align-items: center; justify-content: center;
          overflow: hidden; /* CRITICAL: Crops any messy background into a perfect circle */
          margin-top: -60px; /* Pulls exactly half the image up into the banner */
          margin-bottom: 16px;
          z-index: 2;
          font-family: var(--serif); font-size: 40px; color: var(--b700);
        }
        
        .pd-doc-avatar-wrap img{
          width: 100%; height: 100%; 
          object-fit: cover; /* Ensures their normal photo stretches perfectly to fill the circle */
        }

        /* Pulsing green dot adjusted for the avatar */
        .pd-doc-avail{
          position:absolute;width:18px;height:18px;border-radius:50%;
          background:#22c55e;border:3px solid #fff;
          bottom:8px;right:8px;z-index:3;
          animation:pulseDot 2.2s ease-in-out infinite;
        }

        .pd-doc-name{
          font-family:var(--serif);font-size:18px;font-weight:500;color:var(--b950);
          margin:0 0 8px;text-align:center;line-height:1.2;
        }
        .pd-doc-spec{
          background:var(--b50);color:var(--b700);
          font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;
          padding:6px 14px;border-radius:100px;border:1px solid var(--b100);
          text-align:center;
        }

        .pd-doc-body{padding:18px;display:flex;flex-direction:column;flex:1;background:#fff} 
        
        .pd-doc-clinic{
          font-size:13px;color:#64748b;display:flex;align-items:center;gap:6px;
          font-weight:500;margin-bottom:14px;
        }
        .pd-doc-clinic svg{flex-shrink:0;color:var(--b400)}
        .pd-doc-clinic-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .pd-doc-divider{height:1px;background:#f1f5f9;margin-bottom:14px}
        .pd-doc-actions{display:flex;gap:8px;margin-top:auto}

        /* Standard Solid Book Now */
        .pd-doc-btn-book{
          flex:1;display:flex;align-items:center;justify-content:center;gap:6px;
          background:var(--b800);color:#fff;font-size:13px;font-weight:700;
          padding:11px 12px;border-radius:13px;text-decoration:none;
          transition:all .2s var(--ease);border:none;cursor:pointer;
          font-family:var(--sans);
        }
        .pd-doc-btn-book:hover{background:var(--b700);transform:translateY(-2px);box-shadow:0 6px 16px rgba(7,89,133,.25)}
        .pd-doc-btn-book:active{transform:scale(.97)}

        .pd-doc-btn-profile{
          width:43px;height:43px;display:flex;align-items:center;justify-content:center;flex-shrink:0;
          background:#fff;color:var(--b700);border-radius:13px;text-decoration:none;
          transition:all .2s var(--ease);border:1.5px solid #e2e8f0;
        }
        .pd-doc-btn-profile:hover{border-color:var(--b400);background:var(--b50);color:var(--b800);transform:scale(1.08) rotate(-5deg)}
        .pd-doc-btn-profile:active{transform:scale(.95)}

        /* ── CLEAN SKELETON (Adjusted for LinkedIn look) ── */
        .pd-skeleton-card{background:#fff;border-radius:20px;border:1px solid #e2e8f0;overflow:hidden;display:flex;flex-direction:column;position:relative}
        
        .pd-sk-cover {
          height: 80px;
          background: linear-gradient(90deg,#f1f5f9 25%,#e2e8f0 50%,#f1f5f9 75%);
          background-size: 400px 100%;
          animation: shimmerBar 1.6s linear infinite;
        }

        .pd-skeleton-top{
          background:#fff;
          padding: 0 20px 20px;display:flex;flex-direction:column;align-items:center;
          border-bottom:1px solid #f1f5f9;
        }
        .pd-sk-avatar{
          width:120px;height:120px;border-radius:50%;
          border: 4px solid #fff;
          margin-top: -60px; /* Matches the new doctor avatar margin */
          margin-bottom: 16px;
          z-index: 2;
          background:linear-gradient(90deg,#f1f5f9 25%,#e2e8f0 50%,#f1f5f9 75%);
          background-size:400px 100%;
          animation:shimmerBar 1.6s linear infinite;
        }
        .pd-skeleton-body{padding:18px}
        .pd-sk-line{
          height:13px;border-radius:6px;
          background:linear-gradient(90deg,#f1f5f9 25%,#e2e8f0 50%,#f1f5f9 75%);
          background-size:400px 100%;
          animation:shimmerBar 1.6s linear infinite;
          display:block;margin:0 auto;
        }

        /* ── NO RESULTS ── */
        .pd-no-results{
          display:flex;flex-direction:column;align-items:center;justify-content:center;
          padding:80px 20px;text-align:center;background:#fff;
          border:1.5px dashed var(--b200);border-radius:24px;
          animation:scaleIn .4s var(--ease) both;
        }
        .pd-no-results-icon{
          width:68px;height:68px;border-radius:50%;background:var(--b50);
          border:1px solid var(--b200);display:flex;align-items:center;justify-content:center;
          color:var(--b300);margin-bottom:16px;
          animation:float3 4s ease-in-out infinite;
        }
        .pd-no-results-title{font-family:var(--serif);font-size:26px;color:var(--b950);margin:0 0 8px}
        .pd-no-results-sub{font-size:14.5px;color:#64748b;margin:0 0 22px;line-height:1.6;max-width:360px}
        .pd-no-results-btn{
          padding:11px 26px;border-radius:13px;background:var(--b800);color:#fff;
          font-size:13.5px;font-weight:700;border:none;cursor:pointer;
          transition:all .2s var(--ease);font-family:var(--sans);
        }
        .pd-no-results-btn:hover{background:var(--b700);transform:translateY(-3px);box-shadow:0 8px 20px rgba(7,89,133,.3)}

        /* ---- Bottom toast ---- */
        .pd-bottom-toast { position: fixed; bottom: 32px; left: 50%; transform: translateX(-50%) translateY(80px); z-index: 99999; display: flex; align-items: center; gap: 12px; background: var(--b950); color: #fff; border-radius: 14px; padding: 14px 22px; box-shadow: 0 16px 40px -8px rgba(8,47,73,0.3); font-size: 14.5px; font-weight: 600; font-family: var(--sans); white-space: nowrap; transition: transform 0.4s cubic-bezier(0.34,1.56,0.64,1), opacity 0.4s ease; opacity: 0; pointer-events: none; }
        .pd-bottom-toast.visible { transform: translateX(-50%) translateY(0); opacity: 1; pointer-events: auto; }
        .pd-bottom-toast-icon { width: 28px; height: 28px; border-radius: 8px; background: #10b981; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .pd-bottom-toast-close { background: none; border: none; color: rgba(255,255,255,0.5); cursor: pointer; padding: 2px; display: flex; align-items: center; margin-left: 4px; transition: color 0.15s; }
        .pd-bottom-toast-close:hover { color: #fff; }

        /* ════ RESPONSIVE ════ */
        @media(max-width:1100px){.pd-doc-grid{grid-template-columns:repeat(3,1fr)}}
        @media(max-width:900px) {.pd-doc-grid{grid-template-columns:repeat(2,1fr)}}
        @media(max-width:768px){
          .pd-sidebar{display:none}
          .pd-mobile-nav{display:block}
          .pd-mobile-header{display:flex}
          .pd-layout{flex-direction:column}
          .pd-main{padding-bottom:80px}
          .pd-content{padding:20px}
          .pd-page-title{font-size:34px}
          .pd-stats-strip{gap:10px}
          .pd-stat-card{padding:14px 12px;gap:10px}
          .pd-stat-icon{width:38px;height:38px;border-radius:10px}
          .pd-stat-num{font-size:22px}
          .pd-map-container{height:380px}
          .pd-blob{opacity:.025}
        }
        @media(max-width:540px){
          .pd-doc-grid{grid-template-columns:1fr}
          .pd-stats-strip{grid-template-columns:1fr}
          .pd-map-cta{flex-direction:column;align-items:flex-start;gap:12px}
          .pd-map-cta-btn{width:100%;justify-content:center}
        }
      `}</style>

      <div className="pd-layout">
        <div className="pd-blob pd-blob-1" />
        <div className="pd-blob pd-blob-2" />
        <div className="pd-blob pd-blob-3" />

        {user && (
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
              <Link to="/appointments/patient" className="pd-nav-item">
                <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
                My Appointments
              </Link>
              <Link to="/doctors" className="pd-nav-item active">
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
        )}

        <div className="pd-main">
          {user && (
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
          )}

          <div className="pd-content">
            <div className="pd-page-header">
              <div className="pd-eyebrow"><span className="pd-eyebrow-dot" />Healthcare Network</div>
              <h1 className="pd-page-title">Find Your <em>Doctor</em></h1>
              <p className="pd-page-sub">Browse verified specialists and clinics nearby to book your next appointment.</p>
            </div>

            {!loading && (
              <div className="pd-stats-strip">
                <div className="pd-stat-card">
                  <div className="pd-stat-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg></div>
                  <div>
                    <div className="pd-stat-num"><AnimatedNumber value={doctors.length} /></div>
                    <div className="pd-stat-label">Verified Doctors</div>
                  </div>
                </div>
                <div className="pd-stat-card">
                  <div className="pd-stat-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg></div>
                  <div>
                    <div className="pd-stat-num"><AnimatedNumber value={clinics.length} /></div>
                    <div className="pd-stat-label">Partner Clinics</div>
                  </div>
                </div>
                <div className="pd-stat-card">
                  <div className="pd-stat-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/></svg></div>
                  <div>
                    <div className="pd-stat-num"><AnimatedNumber value={uniqueSpecCount} /></div>
                    <div className="pd-stat-label">Specializations</div>
                  </div>
                </div>
              </div>
            )}

            {!loading && doctors.length > 0 && (
              <div className="pd-controls-bar">
                <div className="pd-controls-top">
                  <div className="pd-search-wrap">
                    <div className="pd-search-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    </div>
                    <input
                      className="pd-search-input"
                      placeholder="Search by name, specialty, or clinic..."
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                    />
                  </div>
                  <div className="pd-view-toggle">
                    <button className={`pd-view-btn ${viewMode === "grid" ? "active" : ""}`} onClick={() => setViewMode("grid")} title="Grid view">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                    </button>
                    <button className={`pd-view-btn ${viewMode === "map" ? "active" : ""}`} onClick={() => setViewMode("map")} title="Map view">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>
                    </button>
                  </div>
                </div>
                {specializations.length > 1 && (
                  <div className="pd-spec-pills">
                    {specializations.map((spec, i) => (
                      <button
                        key={spec}
                        className={`pd-spec-pill ${activeSpec === spec ? "active" : ""}`}
                        onClick={() => setActiveSpec(spec)}
                        style={{ animationDelay: `${i * 0.04}s` }}
                      >
                        {spec}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {loading ? (
              <div className="pd-doc-grid">
                {Array.from({ length: 8 }, (_, i) => <SkeletonCard key={i} />)}
              </div>

            ) : viewMode === "map" ? (
              clinics.length > 0 ? (
                <div className="pd-map-section">
                  <div className="pd-map-header">
                    <div className="pd-map-header-left">
                      <div className="pd-map-icon-wrap">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                      </div>
                      <div>
                        <div className="pd-map-header-title">Clinic Locations</div>
                        <div className="pd-map-header-sub">{clinics.length} clinic{clinics.length !== 1 ? "s" : ""} in Penang</div>
                      </div>
                    </div>
                    <button className="pd-map-back-btn" onClick={() => setViewMode("grid")}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                      Grid View
                    </button>
                  </div>
                  <div className="pd-map-container">
                    <MapContainer center={mapCenter} zoom={12} scrollWheelZoom={false} style={{ height: "100%", width: "100%", zIndex: 1 }}>
                      <TileLayer attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" />
                      {clinics.map(clinic => {
                        const clinicDoctors = doctors.filter(doc => doc.clinic_name === clinic.name);
                        return (
                          <Marker key={clinic.id} position={[clinic.latitude, clinic.longitude]} icon={customMarker}>
                            <Popup>
                              <div>
                                {clinic.image_url && <img src={clinic.image_url} alt={clinic.name} className="popup-img" />}
                                <div className="popup-body">
                                  <h3 className="popup-title">{clinic.name}</h3>
                                  <p className="popup-address">{clinic.address}</p>
                                  <div className="popup-doc-list">
                                    <h4 className="popup-doc-list-title">Available Doctors</h4>
                                    {clinicDoctors.length > 0 ? clinicDoctors.map(doc => (
                                      <div className="popup-doc-item" key={doc.id}>
                                        <div className="popup-doc-avatar">
                                          {doc.avatar_url ? <img src={doc.avatar_url} style={{ width:"100%",height:"100%",borderRadius:"50%",objectFit:"cover" }} alt="doc" /> : doc.full_name?.charAt(0)?.toUpperCase() || "D"}
                                        </div>
                                        <div>
                                          <p className="popup-doc-name">{doc.full_name}</p>
                                          <p className="popup-doc-spec">{doc.specialization || "General"}</p>
                                        </div>
                                      </div>
                                    )) : <p style={{ fontSize:"12px",color:"#94a3b8",margin:0 }}>No doctors listed yet.</p>}
                                  </div>
                                  <button className="popup-btn" onClick={() => getDirections(clinic.latitude, clinic.longitude)}>
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
                                    Get Directions
                                  </button>
                                </div>
                              </div>
                            </Popup>
                          </Marker>
                        );
                      })}
                    </MapContainer>
                  </div>
                </div>
              ) : (
                <div className="pd-no-results">
                  <div className="pd-no-results-icon">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>
                  </div>
                  <p className="pd-no-results-title">No clinic data</p>
                  <p className="pd-no-results-sub">No clinic locations found to display on the map.</p>
                  <button className="pd-no-results-btn" onClick={() => setViewMode("grid")}>Back to Grid</button>
                </div>
              )

            ) : (
              <>
                {clinics.length > 0 && (
                  <div className="pd-map-cta">
                    <div className="pd-map-cta-left">
                      <div className="pd-map-cta-icon">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                      </div>
                      <div>
                        <div className="pd-map-cta-title">Prefer to browse by location?</div>
                        <div className="pd-map-cta-sub">{clinics.length} clinic{clinics.length !== 1 ? "s" : ""} visible on the map</div>
                      </div>
                    </div>
                    <button className="pd-map-cta-btn" onClick={() => setViewMode("map")}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>
                      View on Map
                    </button>
                  </div>
                )}

                <div className="pd-results-bar">
                  <span className="pd-results-count">
                    Showing <strong>{filteredDoctors.length}</strong> of <strong>{doctors.length}</strong> doctor{doctors.length !== 1 ? "s" : ""}
                  </span>
                  {isFiltered && (
                    <button className="pd-clear-btn" onClick={() => { setSearchTerm(""); setActiveSpec("All"); }}>
                      Clear filters ×
                    </button>
                  )}
                </div>

                {filteredDoctors.length === 0 ? (
                  <div className="pd-no-results">
                    <div className="pd-no-results-icon">
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    </div>
                    <p className="pd-no-results-title">No matches found</p>
                    <p className="pd-no-results-sub">
                      {searchTerm
                        ? `No doctors match "${searchTerm}"${activeSpec !== "All" ? ` in ${activeSpec}` : ""}.`
                        : `No doctors found for the "${activeSpec}" specialization.`}
                    </p>
                    <button className="pd-no-results-btn" onClick={() => { setSearchTerm(""); setActiveSpec("All"); }}>
                      Clear Filters
                    </button>
                  </div>
                ) : (
                  <div className="pd-doc-grid">
                    {filteredDoctors.map((d, i) => <DocCard key={d.id} d={d} i={i} />)}
                  </div>
                )}
              </>
            )}

          </div>
        </div>

        {user && (
          <nav className="pd-mobile-nav">
            <div className="pd-mobile-nav-inner">
              <Link to="/dashboard/patient" className="pd-mobile-nav-item">
                <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></div>
                <span className="pd-mobile-nav-label">Home</span>
              </Link>
              <Link to="/appointments/patient" className="pd-mobile-nav-item">
                <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
                <span className="pd-mobile-nav-label">Appts</span>
              </Link>
              <Link to="/doctors" className="pd-mobile-nav-item active">
                <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                <span className="pd-mobile-nav-label">Doctors</span>
              </Link>
              <Link to="/profile/patient" className="pd-mobile-nav-item">
                <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                <span className="pd-mobile-nav-label">Profile</span>
              </Link>
            </div>
          </nav>
        )}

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