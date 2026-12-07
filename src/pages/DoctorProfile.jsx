import { useEffect, useState, useMemo } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";

export default function DoctorProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [doctor, setDoctor] = useState(null);
  const [availabilities, setAvailabilities] = useState([]);
  const [loading, setLoading] = useState(true);

  const isDoctor = profile?.role === "doctor";

  useEffect(() => {
    async function loadDoctorData() {
      setLoading(true);
      
      // 1. Fetch Doctor Profile (Includes new fee fields)
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, full_name, specialization, clinic_name, bio, avatar_url, role, years_of_experience, qualifications, languages, fee_first_visit, fee_follow_up, fee_video")
        .eq("id", id)
        .eq("role", "doctor")
        .single();

      if (profileError) {
        console.error("Error loading doctor profile:", profileError.message);
        setDoctor(null);
      } else {
        setDoctor(profileData);
      }

      // 2. Fetch Real Availability
      const { data: availData, error: availError } = await supabase
        .from("doctor_availability")
        .select("*")
        .eq("doctor_id", id);

      if (!availError && availData) {
        setAvailabilities(availData);
      }

      setLoading(false);
    }
    
    loadDoctorData();
  }, [id]);

  function handleBook() {
    if (!user) { navigate("/login"); return; }
    if (profile?.role !== "patient") { navigate("/"); return; }
    navigate(`/book/${id}`);
  }

  // --- DYNAMIC AVAILABILITY LOGIC ---
  const { displayDays, hoursNote } = useMemo(() => {
    const daysMap = {
      1: { label: "Mon", active: false },
      2: { label: "Tue", active: false },
      3: { label: "Wed", active: false },
      4: { label: "Thu", active: false },
      5: { label: "Fri", active: false },
      6: { label: "Sat", active: false },
      0: { label: "Sun", active: false },
    };

    let minTime = "24:00";
    let maxTime = "00:00";

    availabilities.forEach((a) => {
      if (a.is_available && a.start_time && a.end_time) {
        if (daysMap[a.day_of_week]) {
          daysMap[a.day_of_week].active = true;
        }
        if (a.start_time < minTime) minTime = a.start_time;
        if (a.end_time > maxTime) maxTime = a.end_time;
      }
    });

    const arr = [daysMap[1], daysMap[2], daysMap[3], daysMap[4], daysMap[5], daysMap[6], daysMap[0]];

    function formatTimeShort(timeStr) {
      if (!timeStr) return "";
      const [h, m] = timeStr.split(":");
      const date = new Date();
      date.setHours(parseInt(h, 10), parseInt(m, 10));
      return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }

    const note = minTime !== "24:00" && maxTime !== "00:00"
      ? `Standard hours: ${formatTimeShort(minTime)} – ${formatTimeShort(maxTime)}`
      : "Consultation hours not currently set";

    return { displayDays: arr, hoursNote: note };
  }, [availabilities]);

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 1s linear infinite', marginRight: 12 }}><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/></svg>
        <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
        Loading provider profile...
      </div>
    );
  }

  if (!doctor) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
        <p style={{ fontWeight: 700, fontSize: 20, color: '#082f49', fontFamily: "'DM Sans', sans-serif" }}>Doctor Not Found</p>
        <p style={{ color: '#64748b', fontFamily: "'DM Sans', sans-serif", marginTop: 8 }}>The provider profile you are looking for does not exist.</p>
        <Link to="/doctors" style={{ marginTop: 24, color: '#0284c7', textDecoration: 'none', fontWeight: 600, fontFamily: "'DM Sans', sans-serif" }}>← Back to Directory</Link>
      </div>
    );
  }

  const initials = doctor.full_name?.charAt(0)?.toUpperCase() || "D";
  const userInitials = profile?.full_name?.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase() || (isDoctor ? "DR" : "PT");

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
        .pd-promo-btn { display: block; background: var(--b600); color: #fff; border: none; border-radius: 10px; padding: 10px; font-size: 13.5px; font-weight: 700; margin-top: 16px; cursor: pointer; text-decoration: none; box-shadow: 0 4px 12px rgba(2,132,199,0.3); transition: background 0.2s; position: relative; z-index: 2; }
        .pd-promo-btn:hover { background: var(--b500); }

        /* ════ MOBILE NAVIGATION ════ */
        .pd-mobile-nav { display: none; position: fixed; bottom: 0; left: 0; right: 0; background: #fff; border-top: 1px solid #e2e8f0; padding: 8px 0 max(8px, env(safe-area-inset-bottom)); z-index: 100; box-shadow: 0 -4px 24px rgba(8,47,73,0.08); }
        .pd-mobile-nav-inner { display: flex; justify-content: space-around; align-items: center; }
        .pd-mobile-nav-item { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px 12px; text-decoration: none; color: #64748b; font-family: var(--sans); transition: color .15s; min-width: 56px; }
        .pd-mobile-nav-item.active { color: var(--b800); }
        .pd-mobile-nav-item.active .pd-mobile-nav-icon { background: var(--b50); color: var(--b700); border-radius: 12px; padding: 6px 16px; }
        .pd-mobile-nav-icon { display: flex; align-items: center; justify-content: center; padding: 6px 16px; }
        .pd-mobile-nav-label { font-size: 10px; font-weight: 700; }
        
        .pd-mobile-header { display: none; background: #fff; border-bottom: 1px solid #e2e8f0; padding: 12px 20px; position: sticky; top: 0; z-index: 50; align-items: center; justify-content: space-between; box-shadow: 0 2px 12px rgba(8,47,73,0.03); }
        .pd-mobile-header-left { display: flex; align-items: center; gap: 12px; }
        .pd-mobile-avatar { width: 40px; height: 40px; border-radius: 12px; background: var(--b50); border: 1px solid var(--b200); display: flex; align-items: center; justify-content: center; color: var(--b700); font-size: 16px; font-weight: 700; overflow: hidden; flex-shrink: 0; }
        .pd-mobile-header-name { font-size: 15px; font-weight: 700; color: var(--b950); }
        .pd-mobile-header-role { font-size: 12px; color: #64748b; font-weight: 500;}

        /* ════ MAIN CONTENT ════ */
        .pd-main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
        
        .pd-content { 
          padding: 40px; 
          flex: 1; 
          overflow-y: auto; 
          animation: fadeUp 0.5s var(--ease) both; 
          max-width: 1400px; 
          margin: 0 auto; 
          width: 100%; 
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .pd-back-link { display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 700; color: var(--b600); text-decoration: none; margin-bottom: 24px; transition: color 0.2s; }
        .pd-back-link:hover { color: var(--b800); }

        /* ── HERO BANNER ── */
        .pd-hero-profile {
          background: linear-gradient(135deg, var(--b950) 0%, var(--b800) 100%);
          border-radius: 28px; padding: 48px; margin-bottom: 40px;
          display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 32px;
          box-shadow: 0 16px 40px -12px rgba(8,47,73,0.3); position: relative; overflow: hidden;
        }
        .pd-hero-profile::after {
          content: ''; position: absolute; width: 400px; height: 400px; border-radius: 50%;
          background: radial-gradient(circle, var(--b600) 0%, transparent 70%); top: -150px; right: -100px; pointer-events: none; opacity: 0.4;
        }
        
        .pd-hero-doc { display: flex; align-items: center; gap: 32px; position: relative; z-index: 2; }
        .pd-hero-avatar-wrap { position: relative; }
        .pd-hero-avatar { width: 140px; height: 140px; border-radius: 50%; border: 4px solid rgba(255,255,255,0.2); background: var(--b100); object-fit: cover; flex-shrink: 0; }
        .pd-hero-avatar-fallback { width: 140px; height: 140px; border-radius: 50%; border: 4px solid rgba(255,255,255,0.2); background: var(--b100); color: var(--b800); font-family: var(--serif); font-size: 48px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .pd-verified-badge { position: absolute; bottom: 8px; right: 8px; background: #10b981; color: white; width: 32px; height: 32px; border-radius: 50%; border: 3px solid var(--b900); display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(16,185,129,0.4);}
        
        .pd-hero-name { font-family: var(--serif); font-size: 48px; color: #fff; margin: 0 0 8px; font-weight: 400; line-height: 1.1; letter-spacing: -0.02em;}
        .pd-hero-spec { font-size: 18px; color: var(--b200); font-weight: 500; margin: 0 0 16px; }
        .pd-hero-clinic { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; color: #fff; background: rgba(255,255,255,0.1); padding: 8px 16px; border-radius: 50px; font-weight: 600; border: 1px solid rgba(255,255,255,0.15);}

        .pd-hero-actions { display: flex; flex-direction: column; align-items: flex-end; gap: 20px; position: relative; z-index: 2; }
        .pd-hero-stats { display: flex; gap: 16px; text-align: center;}
        .pd-hero-stat-box { background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 16px; padding: 12px 20px; backdrop-filter: blur(4px);}
        .pd-hero-stat-val { font-family: var(--serif); font-size: 28px; color: #fff; line-height: 1; margin-bottom: 4px; }
        .pd-hero-stat-val sup { font-size: 16px; }
        .pd-hero-stat-label { font-size: 11px; font-weight: 700; color: var(--b200); text-transform: uppercase; letter-spacing: 0.05em; }

        /* ── BUTTON STYLES MOVED TO FULL WIDTH ── */
        .pd-book-btn {
          display: flex; 
          width: 100%; 
          align-items: center; justify-content: center; gap: 10px; 
          background: #10b981; color: #fff; border-radius: 20px; padding: 20px 36px; 
          font-size: 18px; font-weight: 700; text-decoration: none; border: none; cursor: pointer;
          transition: background 0.2s, transform 0.2s; box-shadow: 0 8px 24px -6px rgba(16,185,129,0.5); font-family: var(--sans);
          margin-bottom: 8px;
        }
        .pd-book-btn:hover { background: #059669; transform: translateY(-2px); box-shadow: 0 12px 28px -6px rgba(16,185,129,0.6); }

        /* ── GRID & SURFACES ── */
        .pd-detail-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: 40px; align-items: start; }
        .pd-left-col { display: flex; flex-direction: column; gap: 32px; }
        .pd-right-col { display: flex; flex-direction: column; gap: 32px; }

        /* ── LAYERED DEPTH (No Boxes) ── */
        .pd-info-layer { margin-bottom: 24px; padding: 0 8px; }
        .pd-layer-title { font-size: 18px; font-weight: 700; color: var(--b950); margin: 0 0 20px; display: flex; align-items: center; gap: 10px; }
        .pd-layer-title::before { content: ''; width: 24px; height: 3px; background: var(--b400); display: block; border-radius: 10px;}
        
        .pd-layer-text { font-size: 15px; color: #475569; line-height: 1.7; margin: 0 0 24px; }
        
        .pd-layer-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 24px; }
        .pd-layer-item { display: flex; flex-direction: column; gap: 6px; }
        .pd-layer-label { font-size: 13px; color: #64748b; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
        .pd-layer-value { font-size: 15px; color: var(--b950); font-weight: 600; line-height: 1.5; display: flex; align-items: center; gap: 8px;}

        /* ── CARDS (Surfaces) ── */
        .pd-surface { background: #fff; border-radius: 24px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 24px rgba(8,47,73,0.03); }
        .pd-surface-header { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
        .pd-surface-icon { width: 40px; height: 40px; border-radius: 12px; background: var(--b50); color: var(--b700); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .pd-surface-title { font-family: var(--serif); font-size: 22px; font-weight: 400; color: var(--b950); margin: 0; }

        /* Availability Grid */
        .pd-avail-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; margin-bottom: 20px;}
        .pd-day-box { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px 0; border-radius: 16px; border: 1.5px solid #e2e8f0; background: #f8fafc; transition: all 0.2s;}
        .pd-day-box.active { background: var(--b50); border-color: var(--b300); }
        .pd-day-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
        .pd-day-box.active .pd-day-label { color: var(--b800); }
        .pd-day-dot { width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; color: #94a3b8; background: #fff; border: 1px solid #e2e8f0;}
        .pd-day-box.active .pd-day-dot { background: var(--b800); color: #fff; border-color: var(--b800); }
        .pd-avail-note { font-size: 13.5px; color: #64748b; font-weight: 500; text-align: center; margin: 0; padding-top: 16px; border-top: 1px dashed #e2e8f0;}

        /* Prep Details inside Surface */
        .pd-prep-subtitle { font-size: 14.5px; font-weight: 700; color: var(--b950); margin: 0 0 10px; }
        .pd-prep-list { margin: 0 0 20px; padding-left: 20px; font-size: 14px; color: #475569; line-height: 1.6; }
        .pd-prep-list li { margin-bottom: 6px; }

        /* ════ RESPONSIVE ════ */
        @media (max-width: 1024px) {
          .pd-detail-grid { grid-template-columns: 1fr; }
          .pd-right-col { grid-template-columns: 1fr 1fr; display: grid; gap: 24px; }
        }

        @media (max-width: 768px) {
          .pd-sidebar       { display: none; }
          .pd-mobile-nav    { display: block; }
          .pd-mobile-header { display: flex; }
          .pd-layout        { flex-direction: column; }
          .pd-main          { padding-bottom: 80px; }
          .pd-content       { padding: 20px; }

          .pd-hero-profile { padding: 32px 24px; flex-direction: column; align-items: flex-start; text-align: left; gap: 32px; border-radius: 20px;}
          .pd-hero-doc { flex-direction: column; align-items: flex-start; gap: 20px; }
          .pd-hero-avatar { width: 100px; height: 100px; }
          .pd-hero-avatar-fallback { width: 100px; height: 100px; font-size: 28px; }
          .pd-hero-name { font-size: 36px; }
          .pd-hero-actions { width: 100%; align-items: stretch; }
          .pd-hero-stats { justify-content: flex-start; }
          .pd-stat-box { flex: 1; }
          .pd-right-col { grid-template-columns: 1fr; }
          .pd-surface { padding: 24px; }
        }
      `}</style>

      <div className="pd-layout">
        
        {/* 2. Wrap Sidebar so it ONLY shows if logged in */}
        {user && (
          <aside className="pd-sidebar">
            <div className="pd-sidebar-profile">
              <div className="pd-sidebar-avatar">
                {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : userInitials}
              </div>
              <div>
                <div className="pd-sidebar-name">{profile?.full_name || (isDoctor ? "Doctor" : "Patient")}</div>
                <div className="pd-sidebar-spec">{isDoctor ? "Provider Portal" : "Patient Portal"}</div>
              </div>
            </div>

            <div className="pd-nav-section">
              <span className="pd-nav-label">Menu</span>
              <Link to={`/dashboard/${isDoctor ? 'doctor' : 'patient'}`} className="pd-nav-item">
                <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></div>
                Dashboard
              </Link>
              <Link to={`/appointments/${isDoctor ? 'doctor' : 'patient'}`} className="pd-nav-item">
                <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
                Appointments
              </Link>
              <Link to="/doctors" className="pd-nav-item active">
                <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                Find a Doctor
              </Link>
              <Link to={`/profile/${isDoctor ? 'doctor' : 'patient'}`} className="pd-nav-item">
                <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                My Profile
              </Link>
            </div>

            <div className="pd-promo">
              <p className="pd-promo-title">{isDoctor ? "Manage your " : "Take charge of your "} <em>{isDoctor ? "patients" : "health"}</em></p>
              <p className="pd-promo-sub">{isDoctor ? "Keep your schedule organised" : "Find top doctors and book instantly"}</p>
            </div>
          </aside>
        )}

        {/* ════ MAIN CONTENT ════ */}
        <div className="pd-main">
          
          {/* 3. Wrap Mobile Header so it ONLY shows if logged in */}
          {user && (
            <header className="pd-mobile-header">
              <div className="pd-mobile-header-left">
                <div className="pd-mobile-avatar">
                  {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : userInitials}
                </div>
                <div>
                  <div className="pd-mobile-header-name">{profile?.full_name || (isDoctor ? "Doctor" : "Patient")}</div>
                  <div className="pd-mobile-header-role">{isDoctor ? "Provider Portal" : "Patient Portal"}</div>
                </div>
              </div>
            </header>
          )}

          <div className="pd-content">
            <Link to="/doctors" className="pd-back-link">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              Back to Directory
            </Link>

            {/* ── HERO BANNER ── */}
            <div className="pd-hero-profile">
              <div className="pd-hero-doc">
                <div className="pd-hero-avatar-wrap">
                  {doctor.avatar_url ? (
                    <img src={doctor.avatar_url} alt={doctor.full_name} className="pd-hero-avatar" />
                  ) : (
                    <div className="pd-hero-avatar-fallback">{initials}</div>
                  )}
                  <div className="pd-verified-badge" title="Verified Professional">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  </div>
                </div>
                <div>
                  <h1 className="pd-hero-name">Dr. {doctor.full_name}</h1>
                  <p className="pd-hero-spec">{doctor.specialization || "General Practice"}</p>
                  <div className="pd-hero-clinic">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
                    {doctor.clinic_name || "MediConnect Clinic"}
                  </div>
                </div>
              </div>

              <div className="pd-hero-actions">
                {doctor.years_of_experience && (
                  <div className="pd-hero-stats">
                    <div className="pd-hero-stat-box">
                      <div className="pd-hero-stat-val">{doctor.years_of_experience}<sup>+</sup></div>
                      <div className="pd-hero-stat-label">Years Exp.</div>
                    </div>
                    <div className="pd-hero-stat-box">
                      <div className="pd-hero-stat-val">4.9</div>
                      <div className="pd-hero-stat-label">Rating</div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="pd-detail-grid">
              
              {/* ── LEFT COLUMN (Layered Info) ── */}
              <div className="pd-left-col">
                
                {/* ── PRICING & BOOKING ACTION AREA ── */}
                <div className="pd-surface">
                  <h3 className="pd-layer-title" style={{ marginBottom: '16px' }}>Consultation Fees</h3>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px dashed #e2e8f0', paddingBottom: '8px' }}>
                      <span style={{ fontSize: '15px', color: '#475569', fontWeight: 500 }}>First Consultation</span>
                      <span style={{ fontSize: '16px', color: 'var(--b950)', fontWeight: 700 }}>
                        {doctor.fee_first_visit ? `RM ${doctor.fee_first_visit}` : 'RM --'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px dashed #e2e8f0', paddingBottom: '8px' }}>
                      <span style={{ fontSize: '15px', color: '#475569', fontWeight: 500 }}>Follow-up Visit</span>
                      <span style={{ fontSize: '16px', color: 'var(--b950)', fontWeight: 700 }}>
                        {doctor.fee_follow_up ? `RM ${doctor.fee_follow_up}` : 'RM --'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '15px', color: '#475569', fontWeight: 500 }}>Video Consultation</span>
                      <span style={{ fontSize: '16px', color: 'var(--b950)', fontWeight: 700 }}>
                        {doctor.fee_video ? `RM ${doctor.fee_video}` : 'N/A'}
                      </span>
                    </div>
                  </div>

                  <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: '12px', fontSize: '12.5px', color: '#64748b', lineHeight: '1.5', marginBottom: '24px', display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '2px' }}><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                    <span><strong>Note:</strong> These are base consultation fees. Prescribed medications, lab tests, and procedures will incur additional charges.</span>
                  </div>

                  <button onClick={handleBook} className="pd-book-btn" style={{ marginBottom: 0 }}>
                    Book Appointment
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                  </button>
                  {!user && <p style={{ fontSize: 13, color: '#64748b', textAlign: 'center', marginTop: '12px', marginBottom: 0 }}>Login required to book</p>}
                </div>

                {/* ── DOCTOR INFO & CREDENTIALS CARD ── */}
                <div className="pd-surface">
                  <div className="pd-info-layer" style={{ padding: 0, marginBottom: '32px' }}>
                    <h3 className="pd-layer-title">About the Doctor</h3>
                    <p className="pd-layer-text" style={{ margin: 0 }}>
                      {doctor.bio?.trim() || "This provider has not added a biography yet. They are a verified medical professional within the HealthConnect network, committed to providing quality care."}
                    </p>
                  </div>

                  <div className="pd-info-layer" style={{ padding: 0, marginBottom: 0 }}>
                    <h3 className="pd-layer-title">Credentials & Expertise</h3>
                    <div className="pd-layer-grid">
                      <div className="pd-layer-item">
                        <span className="pd-layer-label">Qualifications</span>
                        <span className="pd-layer-value">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--b400)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
                          {doctor.qualifications || "Not specified"}
                        </span>
                      </div>
                      <div className="pd-layer-item">
                        <span className="pd-layer-label">Languages Spoken</span>
                        <span className="pd-layer-value">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--b400)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                          {doctor.languages || "English, Malay"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              {/* ── RIGHT COLUMN (Surface Cards) ── */}
              <div className="pd-right-col">
                
                {/* Availability Card */}
                <section className="pd-surface">
                  <div className="pd-surface-header">
                    <div className="pd-surface-icon">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                    </div>
                    <h2 className="pd-surface-title">Weekly Schedule</h2>
                  </div>

                  <div className="pd-avail-grid">
                    {displayDays.map((d) => (
                      <div key={d.label} className={`pd-day-box ${d.active ? "active" : ""}`}>
                        <div className="pd-day-label">{d.label}</div>
                        <div className="pd-day-dot">
                          {d.active ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> : "–"}
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="pd-avail-note">{hoursNote}</p>
                </section>

                {/* Info Card */}
                <section className="pd-surface" style={{background: '#f8fafc', boxShadow: 'none'}}>
                  <div className="pd-surface-header">
                    <div className="pd-surface-icon" style={{background: '#fffbeb', color: '#d97706'}}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                    </div>
                    <h2 className="pd-surface-title">Patient Note</h2>
                  </div>
                  <p className="pd-layer-text" style={{margin: 0}}>
                    Please review the doctor's specialization and qualifications carefully before booking. Appointment slots are subject to availability and will be confirmed by the doctor.
                  </p>
                </section>

              </div>
            </div>

          </div>
        </div>

        {/* 4. Wrap Mobile Nav so it ONLY shows if logged in */}
        {user && (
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
              <Link to="/doctors" className="pd-mobile-nav-item active">
                <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                <span className="pd-mobile-nav-label">Doctors</span>
              </Link>
              <Link to={`/profile/${isDoctor ? 'doctor' : 'patient'}`} className="pd-mobile-nav-item">
                <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                <span className="pd-mobile-nav-label">Profile</span>
              </Link>
            </div>
          </nav>
        )}

      </div>
    </>
  );
}