import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { requestFirebaseToken } from "../lib/firebase";

/**
 * Normalizes Malaysian Phone Numbers
 */
function normalizeMYPhone(input) {
  let c = input.trim().replace(/[\s-]/g, "");
  if (!/^\+?\d+$/.test(c)) return { error: "Phone number can only contain digits, spaces, hyphens, and optional +60." };
  if (c.startsWith("+60")) c = "0" + c.slice(3);
  else if (c.startsWith("60")) c = "0" + c.slice(2);
  if (!c.startsWith("01")) return { error: "Phone must be a Malaysian mobile number starting with 01." };
  if (c.startsWith("011")) { if (c.length !== 11) return { error: "Invalid phone. 011 numbers must be 11 digits." }; }
  else { if (c.length !== 10) return { error: "Invalid phone. Must be 10 digits." }; }
  return { value: "+60" + c.slice(1) };
}

/**
 * Avatar Uploader Component
 */
function AvatarUploader({ avatarUrl, fullName, onFileChange, onRemove }) {
  const [drag, setDrag] = useState(false);
  const fileRef = useRef();
  const initials = (fullName || "D").charAt(0).toUpperCase();

  const handleDrop = (e) => {
    e.preventDefault(); 
    setDrag(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) onFileChange(file);
  };

  return (
    <div className="pd-avatar-wrap">
      <div className="pd-avatar-ring" onClick={() => fileRef.current?.click()}>
        {avatarUrl
          ? <img src={avatarUrl} alt="Avatar" className="pd-avatar-img" />
          : <span className="pd-avatar-initial">{initials}</span>
        }
        <div className="pd-avatar-badge">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
            <circle cx="12" cy="13" r="4"/>
          </svg>
        </div>
      </div>

      <div
        className={`pd-dropzone${drag ? " drag" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--b600)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/>
          <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/>
        </svg>
        <span className="pd-dropzone-label">Click or drag to upload</span>
        <span className="pd-dropzone-sub">JPG, PNG — max 5 MB</span>
      </div>

      <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
        onChange={(e) => onFileChange(e.target.files?.[0] || null)} />

      {avatarUrl && (
        <button type="button" className="pd-avatar-remove" onClick={onRemove}>
          Remove photo
        </button>
      )}
    </div>
  );
}

/**
 * Main Profile Management Page
 */
export default function DoctorProfileManagement() {
  const { user, profile, refreshProfile } = useAuth();

  const [fullName, setFullName]               = useState("");
  const [phoneNumber, setPhoneNumber]         = useState("");
  const [specialization, setSpecialization]   = useState("");
  const [clinicName, setClinicName]           = useState("");
  const [bio, setBio]                         = useState("");
  const [qualifications, setQualifications]   = useState("");
  const [yearsOfExperience, setYearsOfExperience] = useState("");
  
  // NEW FEE FIELDS
  const [feeFirstVisit, setFeeFirstVisit]     = useState("");
  const [feeFollowUp, setFeeFollowUp]         = useState("");
  const [feeVideo, setFeeVideo]               = useState("");

  const [languages, setLanguages]             = useState("");
  const [avatarUrl, setAvatarUrl]             = useState("");
  const [avatarFile, setAvatarFile]           = useState(null);

  const [loading, setLoading]       = useState(false);
  const [uploading, setUploading]   = useState(false);
  const [errorMsg, setErrorMsg]     = useState("");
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
    if (!profile) return;
    
    // ── Set Form States ──
    setFullName(profile.full_name || "");
    setPhoneNumber(profile.phone_number || "");
    setSpecialization(profile.specialization || "");
    setClinicName(profile.clinic_name || "");
    setBio(profile.bio || "");
    setAvatarUrl(profile.avatar_url || "");
    setQualifications(profile.qualifications || "");
    setYearsOfExperience(profile.years_of_experience?.toString() || "");
    
    // LOAD NEW FEE FIELDS
    setFeeFirstVisit(profile.fee_first_visit?.toString() || "");
    setFeeFollowUp(profile.fee_follow_up?.toString() || "");
    setFeeVideo(profile.fee_video?.toString() || "");
    
    setLanguages(profile.languages || "");

    // ── Fetch Notification Settings ──
    async function loadSettings() {
      if (!user) return;
      const { data: profData } = await supabase
        .from("profiles")
        .select("fcm_token, email_alerts")
        .eq("id", user.id)
        .single();
      
      if (profData) {
        setNotificationsEnabled(!!profData.fcm_token);
        setEmailEnabled(profData.email_alerts !== false);
      }
    }
    
    loadSettings();
  }, [profile, user]);

  async function uploadAvatar() {
    if (!user || !avatarFile) return null;
    setUploading(true);
    try {
      const ext = avatarFile.name.split(".").pop();
      const path = `${user.id}/avatar.${ext}`;
      const { error } = await supabase.storage.from("profile-pictures").upload(path, avatarFile, { upsert: true });
      if (error) throw error;
      
      const { data } = supabase.storage.from("profile-pictures").getPublicUrl(path);
      return `${data.publicUrl}?t=${Date.now()}`;
    } catch (err) {
      setErrorMsg("Image upload failed: " + err.message);
      return null;
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e) {
    if (e) e.preventDefault();
    if (!user) return;
    setLoading(true);
    setErrorMsg("");

    const ph = normalizeMYPhone(phoneNumber);
    if (ph.error) { setLoading(false); setErrorMsg(ph.error); return; }

    try {
      let finalUrl = avatarUrl;
      if (avatarFile) {
        const uploaded = await uploadAvatar();
        if (!uploaded) { setLoading(false); return; }
        finalUrl = uploaded;
        setAvatarUrl(uploaded);
      }

      // Parse fees to numbers
      const parsedFirstVisit = feeFirstVisit ? parseFloat(feeFirstVisit) : null;
      const parsedFollowUp = feeFollowUp ? parseFloat(feeFollowUp) : null;
      const parsedVideo = feeVideo ? parseFloat(feeVideo) : null;

      const { error } = await supabase.from("profiles").update({
        full_name: fullName.trim(),
        phone_number: ph.value,
        specialization: specialization.trim(),
        clinic_name: clinicName.trim(),
        bio: bio.trim(),
        avatar_url: finalUrl || null,
        qualifications: qualifications.trim(),
        years_of_experience: yearsOfExperience ? parseInt(yearsOfExperience, 10) : null,
        fee_first_visit: parsedFirstVisit,
        fee_follow_up: parsedFollowUp,
        fee_video: parsedVideo,
        languages: languages.trim(),
      }).eq("id", user.id);

      if (error) throw error;

      // TRIGGER ANIMATIONS
      setLoading(false);
      setShowSuccess(true);
      showToast("Doctor profile updated successfully!");
      setAvatarFile(null);

      setTimeout(() => setShowSuccess(false), 2400);

      // DELAY REFRESH
      setTimeout(() => {
        refreshProfile(); 
      }, 2500); 

    } catch (err) {
      setLoading(false);
      setErrorMsg(err.message);
    }
  }

  const isBusy = loading || uploading;
  
  // Added the new fee fields to the progress calculator array
  const fields = [fullName, phoneNumber, specialization, clinicName, bio, qualifications, yearsOfExperience, feeFirstVisit, feeFollowUp, feeVideo, languages, avatarUrl];
  const pct = Math.round((fields.filter(Boolean).length / fields.length) * 100);

  // Sidebar variables
  const doctorName = profile?.full_name?.trim() || "Doctor";
  const clinicDisplay = profile?.clinic_name || "HealthConnect Clinic";
  const initialsSidebar = doctorName.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();

  const navLinks = [
    { to: "/dashboard/doctor",    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>, label: "Dashboard" },
    { to: "/appointments/doctor", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>, label: "Appointments" },
    { to: "/doctor/availability", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/></svg>, label: "Availability" },
    { to: "/profile/doctor",      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>, label: "My Profile", active: true },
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
        
        .pd-content { 
          padding: 40px; 
          flex: 1; 
          overflow-y: auto; 
          max-width: 1200px; 
          margin: 0 auto; 
          width: 100%; 
          animation: fadeUp 0.5s ease both; 
        }
        .pd-page-header { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 32px; flex-wrap: wrap; gap: 16px; }
        .pd-page-title { font-family: var(--serif); font-size: 40px; color: var(--b950); font-weight: 400; line-height: 1.1; margin-bottom: 6px; letter-spacing: -0.02em;}
        .pd-page-sub   { font-size: 15px; color: #64748b; max-width: 500px; }
        
        .pd-back { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 700; color: var(--b600); text-decoration: none; margin-bottom: 24px; transition: color 0.2s; }
        .pd-back:hover { color: var(--b800); text-decoration: underline; }

        .pd-banner {
          background: var(--b950); border-radius: 24px; padding: 32px 40px; margin-bottom: 32px;
          display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 24px; position: relative; overflow: hidden;
        }
        .pd-banner::after { content: ''; position: absolute; right: -50px; top: -50px; width: 200px; height: 200px; background: radial-gradient(circle, var(--b800) 0%, transparent 70%); border-radius: 50%; pointer-events: none; }
        .pd-banner-title { font-family: var(--serif); font-size: 32px; color: #fff; margin: 0 0 8px; font-weight: 400; letter-spacing: -0.01em; position: relative; z-index: 2;}
        .pd-banner-title em { font-style: italic; color: var(--b400); }
        .pd-banner-sub { font-size: 14.5px; color: var(--b200); margin: 0; max-width: 400px; position: relative; z-index: 2;}

        /* Heartbeat Progress Bar */
        .pd-progress-box { background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.15); border-radius: 16px; padding: 20px 24px; flex: 1; max-width: 400px; min-width: 280px; position: relative; z-index: 2; backdrop-filter: blur(8px); }
        .pd-hb-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .pd-hb-label { font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--b100); display: flex; align-items: center; gap: 8px; }
        .pd-hb-label-dot { width: 6px; height: 6px; border-radius: 50%; animation: pd-hb-pulse 1.4s ease-in-out infinite; transition: background 0.4s ease; }
        @keyframes pd-hb-pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.4; transform: scale(0.7); } }
        .pd-hb-pct { font-size: 16px; font-weight: 700; transition: color 0.4s ease; }
        .pd-hb-svg-wrap { position: relative; height: 32px; width: 100%; overflow: hidden; }
        .pd-hb-track { stroke: rgba(255,255,255,0.2); stroke-width: 2.5; fill: none; }
        .pd-hb-fill { stroke-width: 3; fill: none; transition: stroke-dashoffset 0.8s cubic-bezier(0.34,1.56,0.64,1), stroke 0.4s ease; }
        .pd-hb-glow { position: absolute; top: 50%; transform: translateY(-50%); width: 8px; height: 8px; border-radius: 50%; transition: left 0.8s cubic-bezier(0.34,1.56,0.64,1), background 0.4s ease, box-shadow 0.4s ease; pointer-events: none; }

        .pd-error { display: flex; align-items: center; gap: 10px; margin-bottom: 24px; border-radius: 14px; background: #fef2f2; border: 1.5px solid #fca5a5; padding: 14px 20px; font-size: 14px; font-weight: 500; color: #dc2626; animation: fadeUp 0.3s ease both; }

        .pd-grid { display: grid; grid-template-columns: 300px 1fr; gap: 24px; margin-bottom: 24px; align-items: start; }
        
        .pd-card { background: #fff; border-radius: 24px; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(8,47,73,0.03); padding: 32px; animation: fadeUp 0.4s ease 0.1s both; }
        .pd-section-title { display: flex; align-items: center; gap: 10px; margin-bottom: 24px; }
        .pd-section-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--b500); flex-shrink: 0; }
        .pd-section-title h2 { font-size: 18px; font-weight: 700; color: var(--b950); margin: 0; }

        /* Avatar Uploader */
        .pd-avatar-wrap { display: flex; flex-direction: column; align-items: center; gap: 20px; }
        .pd-avatar-ring {
          width: 120px; height: 120px; border-radius: 50%; border: 3px solid var(--b200); background: var(--b50); color: var(--b700);
          box-shadow: 0 8px 24px rgba(14,165,233,0.12); overflow: hidden; display: flex; align-items: center; justify-content: center; position: relative; cursor: pointer; flex-shrink: 0;
        }
        .pd-avatar-img { width: 100%; height: 100%; object-fit: cover; }
        .pd-avatar-initial { font-family: var(--serif); font-size: 48px; line-height: 1; }
        .pd-avatar-badge { position: absolute; bottom: 4px; right: 4px; width: 32px; height: 32px; border-radius: 50%; background: var(--b600); box-shadow: 0 4px 12px rgba(2,132,199,0.4); border: 2.5px solid #fff; display: flex; align-items: center; justify-content: center; }
        .pd-dropzone { width: 100%; box-sizing: border-box; border-radius: 16px; border: 2px dashed var(--b200); background: #f8fafc; padding: 20px 16px; display: flex; flex-direction: column; align-items: center; gap: 8px; cursor: pointer; transition: all 0.2s; }
        .pd-dropzone.drag, .pd-dropzone:hover { border-color: var(--b500); background: var(--b50); }
        .pd-dropzone-label { font-size: 13px; font-weight: 700; color: var(--b700); }
        .pd-dropzone-sub { font-size: 12px; color: #64748b; }
        .pd-avatar-remove { font-size: 13px; font-weight: 700; color: #ef4444; background: none; border: none; cursor: pointer; padding: 0; transition: color 0.2s; }
        .pd-avatar-remove:hover { color: #dc2626; text-decoration: underline; }

        .pd-name-preview { margin-top: 24px; padding-top: 20px; border-top: 1px solid #f1f5f9; text-align: center; width: 100%; }
        .pd-name-preview-name { font-family: var(--serif); font-size: 22px; color: var(--b950); }
        .pd-name-preview-spec { font-size: 13px; font-weight: 500; color: var(--b600); margin-top: 4px; }

        /* Account Chip */
        .pd-account-chip { background: #f8fafc; border-radius: 16px; padding: 20px 24px; border: 1px solid #e2e8f0; margin-bottom: 16px; }
        .pd-account-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
        .pd-account-key { font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 6px; }
        .pd-account-val { font-size: 14px; color: var(--b950); font-weight: 600; word-break: break-all; }
        .pd-account-divider { border: none; border-top: 1px solid #e2e8f0; margin: 0 0 16px; }
        .pd-role-badge { display: inline-flex; background: var(--b800); color: #fff; border-radius: 8px; padding: 6px 16px; font-size: 13px; font-weight: 700; text-transform: capitalize; }
        .pd-info-note { display: flex; gap: 12px; align-items: flex-start; background: #fffbeb; border-radius: 14px; padding: 14px 16px; border: 1px solid #fde68a; font-size: 13px; font-weight: 500; color: #b45309; line-height: 1.5; }

        /* Form */
        .pd-form { display: flex; flex-direction: column; gap: 24px; }
        .pd-form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
        .pd-label { display: block; font-size: 13.5px; font-weight: 700; color: var(--b950); margin-bottom: 8px; }
        .pd-input, .pd-textarea { width: 100%; box-sizing: border-box; border-radius: 14px; border: 1.5px solid #e2e8f0; background: #f8fafc; padding: 14px 18px; font-family: var(--sans); font-size: 14.5px; color: var(--b950); outline: none; transition: all 0.2s; }
        .pd-input::placeholder, .pd-textarea::placeholder { color: #94a3b8; }
        .pd-input:focus, .pd-textarea:focus { border-color: var(--b600); background: #fff; box-shadow: 0 0 0 3px rgba(2,132,199,0.1); }
        .pd-textarea { resize: vertical; min-height: 120px; }
        .pd-form-divider { height: 1px; background: #e2e8f0; border: none; margin: 8px 0; }
        
        .pd-form-footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; }
        .pd-form-footer-info { font-size: 13.5px; font-weight: 600; color: #64748b; }
        .pd-save-btn { display: flex; align-items: center; gap: 10px; background: var(--b800); color: #fff; border: none; border-radius: 14px; padding: 14px 32px; font-family: var(--sans); font-size: 14.5px; font-weight: 700; cursor: pointer; box-shadow: 0 8px 24px -4px rgba(7,89,133,0.3); transition: all 0.2s; }
        .pd-save-btn:hover:not(:disabled) { background: var(--b900); transform: translateY(-2px); }
        .pd-save-btn:disabled { opacity: 0.6; cursor: not-allowed; box-shadow: none; transform: none; }
        .pd-spinner { width: 16px; height: 16px; border: 2.5px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: pd-spin 0.7s linear infinite; }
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
        .pd-overlay-pill { background: #f0f9ff; border: 1px solid #bae6fd; color: var(--b800); font-size: 13.5px; font-weight: 700; padding: 6px 16px; border-radius: 100px; display: flex; align-items: center; gap: 8px; margin-top: 8px;}

        /* ---- Bottom toast ---- */
        .pd-bottom-toast { position: fixed; bottom: 32px; left: 50%; transform: translateX(-50%) translateY(80px); z-index: 9999; display: flex; align-items: center; gap: 12px; background: var(--b950); color: #fff; border-radius: 14px; padding: 14px 22px; box-shadow: 0 16px 40px -8px rgba(8,47,73,0.3); font-size: 14.5px; font-weight: 600; font-family: var(--sans); white-space: nowrap; transition: transform 0.4s cubic-bezier(0.34,1.56,0.64,1), opacity 0.4s ease; opacity: 0; pointer-events: none; }
        .pd-bottom-toast.visible { transform: translateX(-50%) translateY(0); opacity: 1; pointer-events: auto; }
        .pd-bottom-toast-icon { width: 28px; height: 28px; border-radius: 8px; background: #10b981; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .pd-bottom-toast-close { background: none; border: none; color: rgba(255,255,255,0.5); cursor: pointer; padding: 2px; display: flex; align-items: center; margin-left: 4px; transition: color 0.15s; }
        .pd-bottom-toast-close:hover { color: #fff; }

        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }

        /* ════ RESPONSIVE ════ */
        @media (max-width: 900px) {
          .pd-grid { grid-template-columns: 1fr; gap: 24px; }
        }

        @media (max-width: 768px) {
          .pd-sidebar       { display: none; }
          .pd-mobile-nav    { display: block; }
          .pd-mobile-header { display: flex; }
          .pd-layout        { flex-direction: column; }
          .pd-main          { padding-bottom: 80px; }
          .pd-content       { padding: 20px; }

          .pd-banner { padding: 24px; border-radius: 20px; gap: 16px; }
          .pd-banner-title { font-size: 26px; }
          .pd-progress-box { min-width: 100%; padding: 16px; }

          .pd-card { padding: 24px 20px; border-radius: 20px; }
          .pd-form-grid-2 { grid-template-columns: 1fr; gap: 16px; }
          .pd-save-btn { width: 100%; justify-content: center; }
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
                initialsSidebar
              )}
            </div>
            <div className="pd-sidebar-name">Dr. {doctorName}</div>
            <div className="pd-sidebar-spec">{profile?.specialization || profile?.role || "Specialist"}</div>
            <div className="pd-sidebar-clinic">{clinicDisplay}</div>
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
                {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : initialsSidebar}
              </div>
              <div>
                <div className="pd-mobile-header-name">Dr. {doctorName}</div>
                <div className="pd-mobile-header-role">My Profile</div>
              </div>
            </div>
          </header>

          <div className="pd-content">

            {/* Back link */}
            <Link to="/dashboard/doctor" className="pd-back">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
              Back to Dashboard
            </Link>

            {/* Banner */}
            <div className="pd-banner">
              <div className="pd-banner-deco" />
              <div>
                <div className="pd-eyebrow">
                  <span className="pd-eyebrow-dot" />
                  Professional Profile
                </div>
                <h1 className="pd-banner-title">Doctor <em>Profile</em></h1>
                <p className="pd-banner-sub">Keep your professional information accurate and up to date for your patients.</p>
              </div>
              
              {/* Heartbeat Progress Box */}
              <div className="pd-progress-box">
                {(() => {
                  const W = 416;
                  const H = 32;
                  const mid = H / 2;
                  const pts = [
                    [0, mid], [0.08, mid], [0.18, mid],
                    [0.22, mid - 10], [0.26, mid + 12],
                    [0.30, mid - 14], [0.34, mid + 14],
                    [0.38, mid - 6], [0.42, mid],
                    [0.52, mid], [0.62, mid],
                    [0.66, mid - 10], [0.70, mid + 12],
                    [0.74, mid - 14], [0.78, mid + 14],
                    [0.82, mid - 6], [0.86, mid],
                    [1.0, mid],
                  ].map(([x, y]) => [x * W, y]);

                  const toD = (points) => points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
                  const pathLen = 480;
                  const filled = pathLen * (pct / 100);
                  const glowLeft = `calc(${pct}% - 4px)`;
                  
                  const isComplete = pct === 100;
                  const barColor = isComplete ? "#10b981" : "#0ea5e9"; 
                  const dropShadow = isComplete ? "drop-shadow(0 0 4px rgba(16,185,129,0.6))" : "drop-shadow(0 0 4px rgba(14,165,233,0.6))";

                  return (
                    <div className="pd-hb-wrap">
                      <div className="pd-hb-header">
                        <span className="pd-hb-label">
                          <span className="pd-hb-label-dot" style={{ background: barColor }} />
                          Profile Completion
                        </span>
                        <span className="pd-hb-pct" style={{ color: barColor }}>{pct}%</span>
                      </div>
                      <div className="pd-hb-svg-wrap">
                        <svg width="100%" height="32" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
                          <path className="pd-hb-track" d={toD(pts)} />
                          <path
                            className="pd-hb-fill"
                            d={toD(pts)}
                            strokeDasharray={`${pathLen}`}
                            strokeDashoffset={`${pathLen - filled}`}
                            stroke={barColor}
                            style={{ filter: dropShadow }}
                          />
                        </svg>
                        {pct > 2 && (
                          <div className="pd-hb-glow" style={{ 
                            left: glowLeft, 
                            background: barColor, 
                            boxShadow: `0 0 8px 3px ${isComplete ? 'rgba(16,185,129,0.5)' : 'rgba(14,165,233,0.5)'}` 
                          }} />
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Error Message */}
            {errorMsg && (
              <div className="pd-error">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                {errorMsg}
              </div>
            )}

            <div className="pd-grid">
              
              {/* Left Column: Avatar & Account Info */}
              <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
                <div className="pd-card">
                  <div className="pd-section-title">
                    <span className="pd-section-dot" />
                    <h2>Profile Photo</h2>
                  </div>
                  <AvatarUploader
                    avatarUrl={avatarUrl} fullName={fullName}
                    onFileChange={setAvatarFile}
                    onRemove={() => { setAvatarUrl(""); setAvatarFile(null); }}
                  />
                  {fullName && (
                    <div className="pd-name-preview">
                      <div className="pd-name-preview-name">{fullName}</div>
                      {specialization && <div className="pd-name-preview-spec">{specialization}</div>}
                    </div>
                  )}
                </div>

                <div className="pd-card">
                  <div className="pd-section-title">
                    <span className="pd-section-dot" />
                    <h2>Account Details</h2>
                  </div>
                  <div className="pd-account-chip">
                    <div className="pd-account-grid">
                      <div>
                        <div className="pd-account-key">Email</div>
                        <div className="pd-account-val">{user?.email || "—"}</div>
                      </div>
                      <div>
                        <div className="pd-account-key">License No.</div>
                        <div className="pd-account-val">{profile?.license_number || "—"}</div>
                      </div>
                    </div>
                    <hr className="pd-account-divider" />
                    <div className="pd-account-key" style={{ marginBottom: "8px" }}>Role</div>
                    <span className="pd-role-badge">{profile?.role || "Doctor"}</span>
                  </div>
                  <div className="pd-info-note">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: "2px" }}>
                      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    Email, license number, and role are managed by admin and cannot be edited here.
                  </div>
                </div>
              </div>

              {/* Right Column: Form */}
              <div className="pd-card">
                <div className="pd-section-title">
                  <span className="pd-section-dot" />
                  <h2>Professional Information</h2>
                </div>

                <div className="pd-form">
                  <div className="pd-form-grid-2">
                    <div>
                      <label className="pd-label">Full Name</label>
                      <input className="pd-input" type="text" value={fullName} onChange={e => setFullName(e.target.value)} required placeholder="Dr. Ahmad bin Abdullah" />
                    </div>
                    <div>
                      <label className="pd-label">Phone Number</label>
                      <input className="pd-input" type="text" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} required placeholder="01X-XXXXXXX" />
                    </div>
                  </div>

                  <div className="pd-form-grid-2">
                    <div>
                      <label className="pd-label">Specialization</label>
                      <input className="pd-input" type="text" value={specialization} onChange={e => setSpecialization(e.target.value)} required placeholder="e.g. Cardiology" />
                    </div>
                    <div>
                      <label className="pd-label">Clinic / Hospital</label>
                      <input className="pd-input" type="text" value={clinicName} onChange={e => setClinicName(e.target.value)} required placeholder="e.g. HealthConnect Clinic" />
                    </div>
                  </div>

                  <div className="pd-form-grid-2">
                    <div>
                      <label className="pd-label">Degrees & Qualifications</label>
                      <input className="pd-input" type="text" value={qualifications} onChange={e => setQualifications(e.target.value)} placeholder="e.g. MBBS, MD (Cardiology)" />
                    </div>
                    <div>
                      <label className="pd-label">Years of Experience</label>
                      <input className="pd-input" type="number" min="0" value={yearsOfExperience} onChange={e => setYearsOfExperience(e.target.value)} placeholder="e.g. 10" />
                    </div>
                  </div>

                  {/* --- NEW FEE INPUTS GO HERE --- */}
                  <div className="pd-form-grid-2">
                    <div>
                      <label className="pd-label">First Consultation Fee (RM)</label>
                      <input className="pd-input" type="number" min="0" value={feeFirstVisit} onChange={e => setFeeFirstVisit(e.target.value)} placeholder="e.g. 100" />
                    </div>
                    <div>
                      <label className="pd-label">Follow-up Fee (RM)</label>
                      <input className="pd-input" type="number" min="0" value={feeFollowUp} onChange={e => setFeeFollowUp(e.target.value)} placeholder="e.g. 50" />
                    </div>
                  </div>

                  <div className="pd-form-grid-2">
                    <div>
                      <label className="pd-label">Video Consult Fee (RM)</label>
                      <input className="pd-input" type="number" min="0" value={feeVideo} onChange={e => setFeeVideo(e.target.value)} placeholder="e.g. 60" />
                    </div>
                    <div>
                      <label className="pd-label">Languages Spoken</label>
                      <input className="pd-input" type="text" value={languages} onChange={e => setLanguages(e.target.value)} placeholder="e.g. English, Malay, Mandarin" />
                    </div>
                  </div>

                  <div>
                    <label className="pd-label">About / Professional Bio</label>
                    <textarea className="pd-textarea" value={bio} onChange={e => setBio(e.target.value)} placeholder="Write a short professional introduction visible to your patients…" />
                  </div>

                  <hr className="pd-form-divider" />

                  <div className="pd-form-footer">
                    <span className="pd-form-footer-info">{pct}% of your profile is complete</span>
                    
                    <button type="button" onClick={handleSave} disabled={isBusy} className="pd-save-btn">
                      {isBusy ? (
                        <><span className="pd-spinner" /> Saving…</>
                      ) : (
                        <>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
                            <polyline points="17 21 17 13 7 13 7 21"/>
                            <polyline points="7 3 7 8 15 8"/>
                          </svg>
                          Save Changes
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>

        {/* ════ MOBILE BOTTOM NAV ════ */}
        <nav className="pd-mobile-nav">
          <div className="pd-mobile-nav-inner">
            {navLinks.map((item) => (
              <Link key={item.label} to={item.to} className={`pd-mobile-nav-item${item.active ? " active" : ""}`}>
                <div className="pd-mobile-nav-icon">{item.icon}</div>
                <span className="pd-mobile-nav-label">{item.label}</span>
              </Link>
            ))}
          </div>
        </nav>

      </div>

      {/* SUCCESS OVERLAY */}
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
            <p className="pd-overlay-title">Profile <em>saved!</em></p>
            <p className="pd-overlay-sub">Your information has been successfully updated.</p>
            <div className="pd-overlay-pill">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
              Changes are now visible to patients
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM TOAST */}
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