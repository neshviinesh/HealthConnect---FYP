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
  const initials = (fullName || "P").charAt(0).toUpperCase();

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
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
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

export default function PatientProfile() {
  const { user, profile, refreshProfile } = useAuth();

  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [age, setAge] = useState(""); 
  const [gender, setGender] = useState(""); 
  const [bloodType, setBloodType] = useState("");
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [allergies, setAllergies] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarFile, setAvatarFile] = useState(null);

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  
  // ── Notifications & Toast State ──
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [isTogglingAlerts, setIsTogglingAlerts] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [isTogglingEmail, setIsTogglingEmail] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setPhoneNumber(profile.phone_number || "");
      setAge(profile.age?.toString() || ""); 
      setGender(profile.gender || ""); 
      setAvatarUrl(profile.avatar_url || "");
      setBloodType(profile.blood_type || "");
      setWeight(profile.weight?.toString() || "");
      setHeight(profile.height?.toString() || "");
      setAllergies(profile.allergies || "");
      setEmergencyContact(profile.emergency_contact || "");
    }
  }, [profile]);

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
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    setErrorMsg("");

    const ph = normalizeMYPhone(phoneNumber);
    if (ph.error) { setLoading(false); setErrorMsg("Phone Error: " + ph.error); return; }

    let finalEmContact = emergencyContact;
    if (emergencyContact.trim()) {
      const emPh = normalizeMYPhone(emergencyContact);
      if (emPh.error) { setLoading(false); setErrorMsg("Emergency Contact Error: " + emPh.error); return; }
      finalEmContact = emPh.value;
    }

    try {
      let finalUrl = avatarUrl;
      if (avatarFile) {
        const uploaded = await uploadAvatar();
        if (!uploaded) { setLoading(false); return; }
        finalUrl = uploaded;
        setAvatarUrl(uploaded);
      }

      const { error } = await supabase.from("profiles").update({
        full_name: fullName.trim(),
        phone_number: ph.value,
        age: age ? parseInt(age, 10) : null, 
        gender: gender || null, 
        avatar_url: finalUrl || null,
        blood_type: bloodType || null,
        weight: weight ? parseFloat(weight) : null,
        height: height ? parseFloat(height) : null,
        allergies: allergies.trim() || null,
        emergency_contact: finalEmContact || null,
      }).eq("id", user.id);

      if (error) throw error;

      await refreshProfile();
      setAvatarFile(null);
      
      setLoading(false);
      setShowSuccess(true);
      showToast("Profile successfully updated!");
      
      setTimeout(() => setShowSuccess(false), 2400);
    } catch (err) {
      setLoading(false);
      setErrorMsg(err.message);
    }
  }

  const isBusy = loading || uploading;
  const fields = [fullName, phoneNumber, age, gender, bloodType, weight, height, allergies, emergencyContact, avatarUrl];
  const pct = Math.round((fields.filter(Boolean).length / fields.length) * 100);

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
        
        /* Green color when active, with disabled states */
        .pd-switch input:checked + .pd-slider { background-color: #10b981; } 
        .pd-switch input:focus + .pd-slider { box-shadow: 0 0 1px #10b981; }
        .pd-switch input:checked + .pd-slider:before { transform: translateX(20px); }
        .pd-switch input:disabled + .pd-slider { opacity: 0.5; cursor: not-allowed; }

        .pd-promo { margin-top: auto; background: var(--b950); border-radius: 20px; padding: 24px 20px; position: relative; overflow: hidden; text-align: center; }
        .pd-promo::after { content: ''; position: absolute; width: 120px; height: 120px; border-radius: 50%; background: radial-gradient(circle, var(--b800) 0%, transparent 70%); bottom: -40px; right: -40px; pointer-events: none; }
        .pd-promo-title { font-family: var(--serif); font-size: 20px; color: #fff; line-height: 1.2; margin-bottom: 6px; position: relative; z-index: 2; }
        .pd-promo-title em { font-style: italic; color: var(--b400); }
        .pd-promo-sub { font-size: 12.5px; color: #94a3b8; margin-bottom: 16px; position: relative; z-index: 2; }
        .pd-promo-btn { display: block; background: var(--b600); color: #fff; border: none; border-radius: 10px; padding: 10px; font-size: 13.5px; font-weight: 700; cursor: pointer; text-decoration: none; box-shadow: 0 4px 12px rgba(2,132,199,0.3); transition: background 0.2s; position: relative; z-index: 2; }
        .pd-promo-btn:hover { background: var(--b500); }

        /* ════ MOBILE NAVIGATION ════ */
        .pd-mobile-nav { display: none; position: fixed; bottom: 0; left: 0; right: 0; background: #fff; border-top: 1px solid #e2e8f0; padding: 8px 0 max(8px, env(safe-area-inset-bottom)); z-index: 100; box-shadow: 0 -4px 24px rgba(8,47,73,0.08); }
        .pd-mobile-nav-inner { display: flex; justify-content: space-around; align-items: center; }
        .pd-mobile-nav-item { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px 12px; text-decoration: none; cursor: pointer; border: none; background: none; font-family: var(--sans); color: #64748b; transition: color .15s; min-width: 56px; }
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
        .pd-main { flex: 1; display: flex; flex-direction: column; min-width: 0; position: relative; padding-bottom: 100px; }
        .pd-content { padding: 40px; flex: 1; overflow-y: auto; animation: fadeUp 0.5s var(--ease) both; max-width: 1000px; margin: 0 auto; width: 100%; }

        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to   { opacity: 1; transform: translateY(0); } }

        /* ── BANNER ── */
        .pd-banner { background: var(--b950); border-radius: 24px; padding: 32px 36px; margin-bottom: 32px; position: relative; overflow: hidden; box-shadow: 0 16px 32px -12px rgba(8,47,73,0.2); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 20px; }
        .pd-banner::after { content: ''; position: absolute; width: 220px; height: 220px; border-radius: 50%; background: radial-gradient(circle, var(--b800) 0%, transparent 70%); top: -50px; right: -50px; pointer-events: none; }
        .pd-banner-title { font-family: var(--serif); font-size: clamp(28px, 4vw, 36px); color: #fff; margin: 0; line-height: 1.15; position: relative; z-index: 2; font-weight: 400; letter-spacing: -0.02em;}
        .pd-banner-title em { font-style: italic; color: var(--b400); }
        .pd-banner-sub { font-size: 15px; color: var(--b200); margin: 8px 0 0; max-width: 380px; position: relative; z-index: 2; }

        /* ── Heartbeat Progress Bar ── */
        .pd-progress-box { background: rgba(255,255,255,0.06); border-radius: 18px; padding: 20px 24px; backdrop-filter: blur(6px); flex: 1; max-width: 400px; min-width: 280px; position: relative; z-index: 2; border: 1px solid rgba(255,255,255,0.1); }
        .pd-hb-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .pd-hb-label { font-size: 11.5px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--b200); display: flex; align-items: center; gap: 8px; }
        .pd-hb-label-dot { width: 6px; height: 6px; border-radius: 50%; animation: pd-hb-pulse 1.4s ease-in-out infinite; transition: background 0.4s ease; }
        @keyframes pd-hb-pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.4; transform: scale(0.7); } }
        .pd-hb-pct { font-size: 16px; font-weight: 700; transition: color 0.4s ease; font-family: var(--sans); }
        .pd-hb-svg-wrap { position: relative; height: 32px; width: 100%; overflow: hidden; }
        .pd-hb-track { stroke: rgba(255,255,255,0.15); stroke-width: 2.5; fill: none; }
        .pd-hb-fill { stroke-width: 3; fill: none; transition: stroke-dashoffset 0.8s cubic-bezier(0.34,1.56,0.64,1), stroke 0.4s ease; }
        .pd-hb-glow { position: absolute; top: 50%; transform: translateY(-50%); width: 8px; height: 8px; border-radius: 50%; transition: left 0.8s cubic-bezier(0.34,1.56,0.64,1), background 0.4s ease, box-shadow 0.4s ease; pointer-events: none; }

        /* ── GRID & CARDS ── */
        .pd-profile-grid { display: grid; grid-template-columns: 320px 1fr; gap: 24px; align-items: start; }
        
        .pd-card { background: #fff; border-radius: 24px; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(8,47,73,0.03); overflow: hidden; animation: fadeUp 0.4s ease both; }
        .pd-card-header { padding: 24px 32px; border-bottom: 1px solid #f1f5f9; display: flex; align-items: center; gap: 12px; }
        .pd-card-icon { width: 36px; height: 36px; border-radius: 10px; background: var(--b50); color: var(--b700); display: flex; align-items: center; justify-content: center; }
        .pd-card-title { font-family: var(--serif); font-size: 20px; font-weight: 400; color: var(--b950); margin: 0; }
        .pd-card-body { padding: 32px; display: flex; flex-direction: column; gap: 24px; }
        
        /* ── AVATAR UPLOADER ── */
        .pd-avatar-wrap { display: flex; flex-direction: column; align-items: center; gap: 20px; }
        .pd-avatar-ring { width: 120px; height: 120px; border-radius: 28px; background: var(--b50); border: 2px solid var(--b200); color: var(--b700); box-shadow: 0 12px 24px rgba(8,47,73,0.06); display: flex; align-items: center; justify-content: center; position: relative; cursor: pointer; flex-shrink: 0; overflow: hidden; }
        .pd-avatar-img { width: 100%; height: 100%; object-fit: cover; }
        .pd-avatar-initial { font-family: var(--serif); font-size: 48px; line-height: 1; font-weight: 400; }
        .pd-avatar-badge { position: absolute; bottom: 8px; right: 8px; width: 28px; height: 28px; border-radius: 50%; background: var(--b800); box-shadow: 0 4px 12px rgba(7,89,133,0.4); display: flex; align-items: center; justify-content: center; }
        .pd-dropzone { width: 100%; box-sizing: border-box; border-radius: 16px; border: 2px dashed #cbd5e1; background: #f8fafc; padding: 20px 16px; display: flex; flex-direction: column; align-items: center; gap: 6px; cursor: pointer; transition: all 0.2s; }
        .pd-dropzone.drag, .pd-dropzone:hover { border-color: var(--b500); background: var(--b50); }
        .pd-dropzone-label { font-size: 13.5px; font-weight: 700; color: var(--b800); }
        .pd-dropzone-sub { font-size: 12px; color: #64748b; }
        .pd-avatar-remove { font-size: 12.5px; font-weight: 700; color: #ef4444; background: none; border: none; cursor: pointer; padding: 0; font-family: var(--sans); }
        .pd-avatar-remove:hover { text-decoration: underline; }

        .pd-name-preview { margin-top: 24px; padding-top: 20px; border-top: 1px solid #e2e8f0; text-align: center; width: 100%; }
        .pd-name-preview-name { font-family: var(--serif); font-size: 24px; color: var(--b950); }
        .pd-name-preview-spec { font-size: 13px; color: #64748b; margin-top: 4px; font-weight: 500;}

        /* ── ACCOUNT CHIP ── */
        .pd-account-chip { background: var(--b50); border-radius: 20px; padding: 24px; border: 1px solid var(--b200); margin-bottom: 16px; }
        .pd-account-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
        .pd-account-key { font-size: 11px; font-weight: 700; color: var(--b600); text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 6px; }
        .pd-account-val { font-size: 14px; color: var(--b950); font-weight: 600; word-break: break-all; }
        .pd-account-divider { border: none; border-top: 1px solid var(--b200); margin: 0 0 16px; }
        .pd-role-badge { display: inline-flex; background: var(--b800); color: #fff; border-radius: 8px; padding: 6px 14px; font-size: 12.5px; font-weight: 700; }
        .pd-info-note { display: flex; gap: 10px; align-items: flex-start; background: #fffbeb; border-radius: 12px; padding: 14px 16px; border: 1px solid #fde68a; font-size: 13px; color: #92400e; line-height: 1.5; font-weight: 500;}

        /* ── FORMS & INPUTS ── */
        .pd-form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
        .pd-label { display: block; font-size: 13.5px; font-weight: 700; color: #475569; margin-bottom: 8px; }
        .pd-input, .pd-textarea {
          width: 100%; box-sizing: border-box; border-radius: 14px; border: 1.5px solid #e2e8f0;
          background: #f8fafc; padding: 14px 16px; font-family: var(--sans); font-size: 15px;
          color: var(--b950); outline: none; transition: all 0.2s; font-weight: 500;
        }
        .pd-input::placeholder, .pd-textarea::placeholder { color: #94a3b8; font-weight: 400; }
        .pd-input:focus, .pd-textarea:focus { border-color: var(--b500); box-shadow: 0 0 0 4px var(--b100); background: #fff; }
        .pd-textarea { resize: vertical; min-height: 100px; }
        
        /* ── PILL SELECTORS ── */
        .pd-pill-group { display: flex; flex-wrap: wrap; gap: 10px; }
        .pd-pill {
          padding: 12px 20px; border-radius: 14px; border: 1.5px solid #e2e8f0; background: #f8fafc;
          cursor: pointer; color: #64748b; font-weight: 700; font-size: 14px; font-family: var(--sans);
          transition: all 0.2s; display: inline-flex; align-items: center; justify-content: center;
        }
        .pd-pill:hover { background: #f1f5f9; border-color: #cbd5e1; }
        .pd-pill.active { background: var(--b50); border-color: var(--b600); color: var(--b800); box-shadow: 0 4px 12px rgba(2,132,199,0.15); }

        /* ── FLOATING ACTION BAR ── */
        .pd-action-bar {
          position: fixed; bottom: 32px; left: 50%; transform: translateX(-50%); z-index: 90;
          background: rgba(255, 255, 255, 0.85); backdrop-filter: blur(12px); border: 1px solid #e2e8f0;
          border-radius: 100px; padding: 12px 24px; box-shadow: 0 16px 40px -8px rgba(8,47,73,0.15);
          display: flex; align-items: center; gap: 24px; animation: fadeUp 0.5s ease both 0.2s;
        }
        .pd-action-info { font-size: 13.5px; font-weight: 600; color: #64748b; }
        
        .pd-btn-save {
          display: flex; align-items: center; gap: 8px; background: var(--b800); color: #fff; border: none; border-radius: 50px;
          padding: 12px 28px; font-family: var(--sans); font-size: 14.5px; font-weight: 700; cursor: pointer;
          box-shadow: 0 8px 20px -4px rgba(7,89,133,0.4); transition: background 0.2s, transform 0.2s;
        }
        .pd-btn-save:hover:not(:disabled) { background: var(--b900); transform: translateY(-2px); }
        .pd-btn-save:disabled { opacity: 0.6; cursor: not-allowed; box-shadow: none; transform: none; }
        
        .pd-spinner { width: 16px; height: 16px; border: 2.5px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: spin 0.8s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* ── ERROR ── */
        .pd-error { display: flex; align-items: center; gap: 10px; margin-bottom: 24px; border-radius: 16px; background: #fef2f2; border: 1px solid #fecaca; padding: 16px 20px; font-size: 14px; font-weight: 500; color: #dc2626; animation: fadeUp 0.3s ease both; }

        /* ── SUCCESS OVERLAY ── */
        .pd-overlay { position: fixed; inset: 0; z-index: 10000; display: flex; align-items: center; justify-content: center; }
        .pd-overlay-backdrop { position: absolute; inset: 0; background: rgba(8,47,73,0.4); backdrop-filter: blur(4px); animation: fadeIn 0.25s ease both; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

        .pd-overlay-box {
          position: relative; z-index: 1; background: #fff; border-radius: 28px; padding: 48px 56px;
          display: flex; flex-direction: column; align-items: center; gap: 16px;
          box-shadow: 0 32px 80px -12px rgba(8,47,73,0.25); border: 1px solid #e2e8f0;
          animation: popIn 0.4s var(--ease) both; text-align: center;
        }
        @keyframes popIn { from { opacity: 0; transform: scale(0.9) translateY(10px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        .pd-overlay-check { width: 80px; height: 80px; border-radius: 50%; background: #10b981; display: flex; align-items: center; justify-content: center; position: relative; box-shadow: 0 12px 24px rgba(16,185,129,0.3); }
        .pd-overlay-checkmark { stroke-dasharray: 40; stroke-dashoffset: 40; animation: checkDraw 0.5s ease 0.2s forwards; }
        @keyframes checkDraw { to { stroke-dashoffset: 0; } }
        .pd-overlay-title { font-family: var(--serif); font-size: 32px; font-weight: 400; color: var(--b950); margin: 0; letter-spacing: -0.02em; }
        .pd-overlay-sub { font-size: 15px; color: #64748b; margin: 0; }

        /* ── BOTTOM TOAST ── */
        .pd-toast {
          position: fixed; bottom: 100px; left: 50%; transform: translateX(-50%) translateY(80px);
          z-index: 10001; display: flex; align-items: center; gap: 14px; background: var(--b950);
          color: #fff; border-radius: 16px; padding: 16px 24px; box-shadow: 0 16px 40px -8px rgba(8,47,73,0.4);
          font-size: 14.5px; font-weight: 600; font-family: var(--sans); white-space: nowrap;
          transition: transform 0.4s var(--ease), opacity 0.4s ease; opacity: 0; pointer-events: none;
        }
        .pd-toast.visible { transform: translateX(-50%) translateY(0); opacity: 1; pointer-events: auto; }
        .pd-toast-icon { width: 32px; height: 32px; border-radius: 10px; background: #10b981; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .pd-toast-close { background: none; border: none; color: rgba(255,255,255,0.5); cursor: pointer; padding: 2px; display: flex; align-items: center; margin-left: 4px; transition: color 0.15s; }
        .pd-toast-close:hover { color: #fff; }

        /* ════ RESPONSIVE ════ */
        @media (max-width: 900px) {
          .pd-profile-grid { grid-template-columns: 1fr; }
        }

        @media (max-width: 768px) {
          .pd-sidebar       { display: none; }
          .pd-mobile-nav    { display: block; }
          .pd-mobile-header { display: flex; }
          .pd-layout        { flex-direction: column; }
          .pd-main          { padding-bottom: 80px; }
          .pd-content       { padding: 20px; }

          .pd-banner { padding: 24px; flex-direction: column; align-items: flex-start; }
          .pd-banner-title { font-size: 28px; }
          .pd-progress-box { max-width: 100%; width: 100%; min-width: 0; }
          
          .pd-form-grid-2 { grid-template-columns: 1fr; gap: 20px; }
          .pd-action-bar { width: calc(100% - 40px); bottom: 80px; justify-content: space-between; gap: 12px; padding: 12px 16px; border-radius: 20px;}
          .pd-action-info { display: none; }
          .pd-btn-save { width: 100%; justify-content: center; }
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
            <Link to="/appointments/patient" className="pd-nav-item">
              <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
              My Appointments
            </Link>
            <Link to="/doctors" className="pd-nav-item">
              <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg></div>
              Find a Doctor
            </Link>
            <Link to="/profile/patient" className="pd-nav-item active">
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

        {/* ════ MAIN CONTENT ════ */}
        <div className="pd-main">
          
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

          <div className="pd-content">

            {/* Banner */}
            <div className="pd-banner">
              <div>
                <h1 className="pd-banner-title">My Health <em>Dashboard</em></h1>
                <p className="pd-banner-sub">Keep your medical data updated for better clinical care.</p>
              </div>
              
              <div className="pd-progress-box">
                {(() => {
                  const W = 416; const H = 32; const mid = H / 2;
                  const pts = [
                    [0, mid], [0.08, mid], [0.18, mid], [0.22, mid - 10], [0.26, mid + 12],
                    [0.30, mid - 14], [0.34, mid + 14], [0.38, mid - 6], [0.42, mid], [0.52, mid], [0.62, mid],
                    [0.66, mid - 10], [0.70, mid + 12], [0.74, mid - 14], [0.78, mid + 14], [0.82, mid - 6], [0.86, mid], [1.0, mid],
                  ].map(([x, y]) => [x * W, y]);

                  const toD = (points) => points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
                  const pathLen = 480; const filled = pathLen * (pct / 100); const glowLeft = `calc(${pct}% - 4px)`;
                  const isComplete = pct === 100;
                  const barColor = isComplete ? "#10b981" : "var(--b400)";
                  const dropShadow = isComplete ? "drop-shadow(0 0 6px rgba(16,185,129,0.5))" : "drop-shadow(0 0 6px rgba(56,189,248,0.5))";

                  return (
                    <div style={{ width: "100%" }}>
                      <div className="pd-hb-header">
                        <span className="pd-hb-label"><span className="pd-hb-label-dot" style={{ background: barColor }} />Profile Completion</span>
                        <span className="pd-hb-pct" style={{ color: barColor }}>{pct}%</span>
                      </div>
                      <div className="pd-hb-svg-wrap">
                        <svg width="100%" height="32" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
                          <path className="pd-hb-track" d={toD(pts)} />
                          <path className="pd-hb-fill" d={toD(pts)} strokeDasharray={`${pathLen}`} strokeDashoffset={`${pathLen - filled}`} stroke={barColor} style={{ filter: dropShadow }} />
                        </svg>
                        {pct > 2 && (
                          <div className="pd-hb-glow" style={{ left: glowLeft, background: barColor, boxShadow: `0 0 8px 3px ${isComplete ? 'rgba(16,185,129,0.4)' : 'rgba(56,189,248,0.4)'}` }} />
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {errorMsg && (
              <div className="pd-error">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                {errorMsg}
              </div>
            )}

            <div className="pd-profile-grid">
              
              {/* Left Column (Avatar & Account) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <div className="pd-card">
                  <div className="pd-card-body" style={{ padding: "32px 24px" }}>
                    <AvatarUploader
                      avatarUrl={avatarUrl} fullName={fullName}
                      onFileChange={setAvatarFile}
                      onRemove={() => { setAvatarUrl(""); setAvatarFile(null); }}
                    />
                    {fullName && (
                      <div className="pd-name-preview">
                        <div className="pd-name-preview-name">{fullName}</div>
                        <div className="pd-name-preview-spec">Patient ID: {user?.id?.slice(0,8).toUpperCase()}</div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pd-card">
                  <div className="pd-card-header">
                    <div className="pd-card-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></div>
                    <h2 className="pd-card-title">Security</h2>
                  </div>
                  <div className="pd-card-body">
                    <div className="pd-account-chip">
                      <div className="pd-account-grid">
                        <div>
                          <div className="pd-account-key">Email</div>
                          <div className="pd-account-val">{user?.email || "—"}</div>
                        </div>
                        <div>
                          <div className="pd-account-key">IC Number</div>
                          <div className="pd-account-val">{profile?.ic_number || "—"}</div>
                        </div>
                      </div>
                      <hr className="pd-account-divider" />
                      <div className="pd-account-key" style={{ marginBottom: 10 }}>Account Status</div>
                      <span className="pd-role-badge">Verified Patient</span>
                    </div>
                    <div className="pd-info-note">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                        <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                      </svg>
                      Email and IC Number are locked. Contact support to change these.
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column (The Form Cards) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                
                {/* Personal Info Card */}
                <div className="pd-card">
                  <div className="pd-card-header">
                    <div className="pd-card-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                    <h2 className="pd-card-title">Personal Details</h2>
                  </div>
                  <div className="pd-card-body">
                    <div className="pd-form-grid-2">
                      <div>
                        <label className="pd-label">Full Name</label>
                        <input className="pd-input" type="text" value={fullName} onChange={e => setFullName(e.target.value)} required placeholder="Ahmad bin Abdullah" />
                      </div>
                      <div>
                        <label className="pd-label">Phone Number</label>
                        <input className="pd-input" type="text" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} required placeholder="01X-XXXXXXX" />
                      </div>
                      <div>
                        <label className="pd-label">Age</label>
                        <input className="pd-input" type="number" min="0" max="150" value={age} onChange={e => setAge(e.target.value)} placeholder="e.g. 32" />
                      </div>
                      <div>
                        <label className="pd-label">Biological Gender</label>
                        <div className="pd-pill-group">
                          {['male', 'female'].map(g => (
                            <button key={g} type="button" onClick={() => setGender(g)} className={`pd-pill ${gender === g ? 'active' : ''}`}>
                              {g.charAt(0).toUpperCase() + g.slice(1)}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Medical ID Card */}
                <div className="pd-card">
                  <div className="pd-card-header">
                    <div className="pd-card-icon" style={{color: '#dc2626', background: '#fef2f2'}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20.42 4.58a5.4 5.4 0 0 0-7.65 0l-.77.78-.77-.78a5.4 5.4 0 0 0-7.65 0C1.46 6.7 1.33 10.28 4 13l8 8 8-8c2.67-2.72 2.54-6.3.42-8.42z"/></svg></div>
                    <h2 className="pd-card-title">Medical ID</h2>
                  </div>
                  <div className="pd-card-body">
                    <div style={{ marginBottom: 24 }}>
                      <label className="pd-label">Blood Type</label>
                      <div className="pd-pill-group">
                        {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(t => (
                          <button key={t} type="button" onClick={() => setBloodType(t)} className={`pd-pill ${bloodType === t ? 'active' : ''}`} style={{minWidth: 54}}>
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="pd-form-grid-2">
                      <div>
                        <label className="pd-label">Weight (kg)</label>
                        <input className="pd-input" type="number" step="0.1" min="0" value={weight} onChange={e => setWeight(e.target.value)} placeholder="e.g. 65.5" />
                      </div>
                      <div>
                        <label className="pd-label">Height (cm)</label>
                        <input className="pd-input" type="number" step="0.1" min="0" value={height} onChange={e => setHeight(e.target.value)} placeholder="e.g. 170" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Emergency & Notes Card */}
                <div className="pd-card">
                  <div className="pd-card-header">
                    <div className="pd-card-icon" style={{color: '#d97706', background: '#fffbeb'}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></div>
                    <h2 className="pd-card-title">Emergency & Allergies</h2>
                  </div>
                  <div className="pd-card-body">
                    <div style={{ marginBottom: 24 }}>
                      <label className="pd-label">Emergency Contact Phone</label>
                      <input className="pd-input" type="text" value={emergencyContact} onChange={e => setEmergencyContact(e.target.value)} placeholder="01X-XXXXXXX" />
                    </div>
                    <div>
                      <label className="pd-label">Allergies & Medical Notes</label>
                      <textarea className="pd-textarea" value={allergies} onChange={e => setAllergies(e.target.value)} placeholder="List any food allergies, drug allergies, or chronic conditions..." />
                    </div>
                  </div>
                </div>

              </div>
            </div>
          </div>
        </div>

        {/* ── FLOATING ACTION BAR ── */}
        <div className="pd-action-bar">
          <div className="pd-action-info">
            <span style={{ color: 'var(--b600)', fontWeight: 800 }}>{pct}%</span> Complete
          </div>
          <button type="button" onClick={handleSave} disabled={isBusy} className="pd-btn-save">
            {isBusy ? (
              <><span className="pd-spinner" /> Saving…</>
            ) : (
              <>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
                  <polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>
                </svg>
                Save Profile
              </>
            )}
          </button>
        </div>

        {/* ════ MOBILE BOTTOM NAV ════ */}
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
            <Link to="/doctors" className="pd-mobile-nav-item">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg></div>
              <span className="pd-mobile-nav-label">Doctors</span>
            </Link>
            <Link to="/profile/patient" className="pd-mobile-nav-item active">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
              <span className="pd-mobile-nav-label">Profile</span>
            </Link>
          </div>
        </nav>

      </div>

      {/* ── SUCCESS OVERLAY ── */}
      {showSuccess && (
        <div className="pd-overlay">
          <div className="pd-overlay-backdrop" />
          <div className="pd-overlay-box">
            <div className="pd-overlay-check">
              <svg className="pd-overlay-checkmark" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </div>
            <div>
              <p className="pd-overlay-title">Profile <em>Saved!</em></p>
              <p className="pd-overlay-sub">Your medical information has been updated.</p>
            </div>
          </div>
        </div>
      )}

      {/* ── BOTTOM TOAST ── */}
      <div className={`pd-toast${toastVisible ? " visible" : ""}`}>
        <div className="pd-toast-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        {toastMessage}
        <button className="pd-toast-close" onClick={() => setToastVisible(false)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>
    </>
  );
}