import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { requestFirebaseToken } from "../lib/firebase";

const PROJ_COLORS = ["#0284c7", "#10b981", "#d97706", "#8b5cf6"];

/* ── CLINICAL LOGIC ENGINE ── */
function evaluateVitals(vitals, patientHeight) {
  if (!vitals) return [];
  const results = [];

  // 1. SpO2 (Blood Oxygen)
  if (vitals.blood_oxygen) {
    const o2 = Number(vitals.blood_oxygen);
    let status = 'success'; let text = 'Normal';
    if (o2 < 90) { status = 'danger'; text = 'Critical Low'; }
    else if (o2 < 95) { status = 'warning'; text = 'Below Normal'; }
    results.push({ label: 'SpO2', value: `${o2}%`, status, text });
  }

  // 2. Heart Rate
  if (vitals.heart_rate) {
    const hr = Number(vitals.heart_rate);
    let status = 'success'; let text = 'Normal';
    if (hr < 60) { status = 'warning'; text = 'Low (Bradycardia)'; }
    else if (hr > 100 && hr <= 120) { status = 'warning'; text = 'Elevated'; }
    else if (hr > 120) { status = 'danger'; text = 'High (Tachycardia)'; }
    results.push({ label: 'Heart Rate', value: `${hr} bpm`, status, text });
  }

  // 3. Blood Pressure
  if (vitals.blood_pressure) {
    const parts = vitals.blood_pressure.split('/');
    if (parts.length === 2) {
      const sys = Number(parts[0]);
      const dia = Number(parts[1]);
      let status = 'success'; let text = 'Normal';
      
      if (sys >= 140 || dia >= 90) { status = 'danger'; text = 'High (Stage 2)'; }
      else if (sys >= 130 || dia >= 85) { status = 'warning'; text = 'High (Stage 1)'; }
      else if (sys > 120 && dia < 85) { status = 'warning'; text = 'Elevated'; }
      else if (sys < 90 || dia < 60) { status = 'warning'; text = 'Low (Hypotension)'; }
      
      results.push({ label: 'Blood Pressure', value: vitals.blood_pressure, status, text });
    }
  }

  // 4. Temperature
  if (vitals.temperature) {
    const t = Number(vitals.temperature);
    let status = 'success'; let text = 'Normal';
    if (t < 36.1) { status = 'warning'; text = 'Low'; }
    else if (t > 37.2 && t <= 38.0) { status = 'warning'; text = 'Low-grade Fever'; }
    else if (t > 38.0) { status = 'danger'; text = 'High Fever'; }
    results.push({ label: 'Temperature', value: `${t} °C`, status, text });
  }

  // 5. BMI (Uses Weight from Vitals + Height from Profile)
  if (vitals.weight && patientHeight) {
    const w = Number(vitals.weight);
    const h = Number(patientHeight) / 100;
    const bmi = (w / (h * h)).toFixed(1);
    let status = 'success'; let text = 'Normal Weight';
    if (bmi < 18.5) { status = 'warning'; text = 'Underweight'; }
    else if (bmi >= 30) { status = 'danger'; text = 'Obese'; }
    else if (bmi >= 25) { status = 'warning'; text = 'Overweight'; }
    
    results.push({ label: 'BMI', value: bmi, status, text });
    results.push({ label: 'Weight', value: `${w} kg`, status: 'neutral', text: '' });
  } else if (vitals.weight) {
    results.push({ label: 'Weight', value: `${vitals.weight} kg`, status: 'neutral', text: '' });
  }

  return results;
}

export default function PatientDashboard() {
  const { user, profile } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [unpaidBill, setUnpaidBill] = useState(null); 
  const [loading, setLoading] = useState(true);

  // Bottom Toast State
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Notifications State
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [isTogglingAlerts, setIsTogglingAlerts] = useState(false);
  
  // NEW: Email State
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [isTogglingEmail, setIsTogglingEmail] = useState(false);

  // Health Hub States
  const [patientProfile, setPatientProfile] = useState(null);
  const [medications, setMedications] = useState([]);
  const [vitalsHistory, setVitalsHistory] = useState([]);
  const [refillHistory, setRefillHistory] = useState([]); 
  const [showWeightHistory, setShowWeightHistory] = useState(false);
  const [showRefGuide, setShowRefGuide] = useState(false);
  
  // Modal States
  const [showTncModal, setShowTncModal] = useState(() => {
    return sessionStorage.getItem("tnc_accepted") !== "true";
  });
  const [showVitalsModal, setShowVitalsModal] = useState(false);
  const [showRefillModal, setShowRefillModal] = useState(false);
  const [showRefillHistoryModal, setShowRefillHistoryModal] = useState(false); // NEW History Modal state
  const [showEScriptModal, setShowEScriptModal] = useState(null); 
  
  // Vitals Form States
  const [formWeight, setFormWeight] = useState("");
  const [formBP, setFormBP] = useState("");
  const [formTemp, setFormTemp] = useState("");
  const [formHR, setFormHR] = useState("");
  const [formO2, setFormO2] = useState("");
  
  // Refill Form States
  const [formMedication, setFormMedication] = useState("");
  const [formDoctorId, setFormDoctorId] = useState(""); 
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Helper function to trigger the bottom toast
  function showToast(msg) {
    setToastMessage(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  }

  const fetchMedications = async () => {
    if (!user) return;
    const { data: medsData } = await supabase
      .from("patient_medications")
      .select("*")
      .eq("patient_id", user.id)
      .eq("status", "active")
      .order("created_at", { ascending: false });
    
    if (medsData) {
      const uniqueMeds = [];
      const seen = new Set();
      for (const med of medsData) {
        const nameStr = med.name.toLowerCase().trim();
        if (!seen.has(nameStr)) {
          seen.add(nameStr);
          uniqueMeds.push(med);
        }
      }
      setMedications(uniqueMeds);
    }
  };

  useEffect(() => {
    async function load() {
      if (!user) return;
      setLoading(true);

      const { data: profData } = await supabase
        .from("profiles")
        .select("height, weight, fcm_token, email_alerts")
        .eq("id", user.id)
        .single();
      
      if (profData) {
        setPatientProfile(profData);
        setNotificationsEnabled(!!profData.fcm_token);
        setEmailEnabled(profData.email_alerts !== false);
      }

      const { data, error } = await supabase
        .from("appointments")
        .select("*")
        .eq("patient_id", user.id)
        .order("appointment_time", { ascending: true });

      if (!error) {
        const enriched = await Promise.all(
          (data || []).map(async (appt) => {
            const { data: doctorData } = await supabase
              .from("profiles")
              .select("full_name")
              .eq("id", appt.doctor_id)
              .single();
            return { ...appt, doctor_name: doctorData?.full_name || "Unknown Doctor" };
          })
        );
        setAppointments(enriched);
      }

      const { data: unpaidData } = await supabase
        .from("consultation_records")
        .select("appointment_id, consultation_fee, doctor_name_snapshot, consultation_date")
        .eq("patient_id", user.id)
        .eq("payment_status", "unpaid")
        .gt("consultation_fee", 0)
        .order("consultation_date", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (unpaidData) setUnpaidBill(unpaidData);

      await fetchMedications(); 

      const { data: vitalsRecords } = await supabase
        .from("patient_vitals")
        .select("*")
        .eq("patient_id", user.id)
        .order("created_at", { ascending: false })
        .limit(15); 

      if (vitalsRecords && vitalsRecords.length > 0) {
        setVitalsHistory(vitalsRecords);
        const latest = vitalsRecords[0];
        if (latest.weight) setFormWeight(latest.weight);
        if (latest.blood_pressure) setFormBP(latest.blood_pressure);
        if (latest.temperature) setFormTemp(latest.temperature);
        if (latest.heart_rate) setFormHR(latest.heart_rate);
        if (latest.blood_oxygen) setFormO2(latest.blood_oxygen);
      } else if (profData?.weight) {
        setFormWeight(profData.weight);
      }

      // Bumped up limit to 50 so we can show a good history
      const { data: refillData } = await supabase
        .from("refill_requests")
        .select(`*, profiles:doctor_id (full_name, clinic_name, license_number)`)
        .eq("patient_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);
        
      if (refillData) setRefillHistory(refillData);

      setLoading(false);
    }
    load();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    
    const patientChannel = supabase.channel(`patient-dashboard-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "patient_medications", filter: `patient_id=eq.${user.id}` }, 
        () => fetchMedications()
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "refill_requests", filter: `patient_id=eq.${user.id}` }, 
        async () => {
          const { data } = await supabase
            .from("refill_requests")
            .select(`*, profiles:doctor_id (full_name, clinic_name)`)
            .eq("patient_id", user.id)
            .order("created_at", { ascending: false })
            .limit(50); // Kept sync with the bump to 50
          if (data) setRefillHistory(data);
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(patientChannel); };
  }, [user]);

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

  async function handleLogVitals(e) {
    e.preventDefault();
    setIsSubmitting(true);
    
    const newEntry = {
      patient_id: user.id,
      weight: formWeight || null,
      blood_pressure: formBP || null,
      temperature: formTemp || null,
      heart_rate: formHR || null,
      blood_oxygen: formO2 || null,
    };

    const { error } = await supabase.from("patient_vitals").insert(newEntry);
    
    if (formWeight && !error) {
      await supabase.from("profiles").update({ weight: formWeight }).eq("id", user.id);
      setPatientProfile(prev => ({ ...prev, weight: formWeight }));
    }

    setIsSubmitting(false);
    
    if (!error) {
      setVitalsHistory(prev => [{ ...newEntry, created_at: new Date().toISOString() }, ...prev]);
      setShowVitalsModal(false);
      setFormBP(""); setFormTemp(""); setFormHR(""); setFormO2("");
      showToast("Vitals successfully logged & evaluated!");
    } else {
      alert("Failed to log vitals.");
    }
  }

  async function handleRequestRefill(e) {
    e.preventDefault();
    setIsSubmitting(true);
    
    const { error } = await supabase.from("refill_requests").insert({
      patient_id: user.id,
      doctor_id: formDoctorId, 
      medication_name: formMedication,
      status: "pending",
    });
    
    setIsSubmitting(false);
    if (!error) {
      setShowRefillModal(false);
      setFormMedication("");
      setFormDoctorId(""); 
      showToast("Refill request sent to your doctor!");
    } else {
      alert("Failed to request refill.");
    }
  }

  const name = profile?.full_name?.trim() || "Patient";
  const initials = name.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase();
  const upcomingCount = appointments.filter(a => a.status === "confirmed" || a.status === "pending").length;

  const nextAppt = appointments.find(a =>
    new Date(a.appointment_time) > new Date() &&
    (a.status === 'confirmed' || a.status === 'pending')
  );

  const latestVitals = vitalsHistory[0] || null;
  const evaluatedVitals = evaluateVitals(latestVitals, patientProfile?.height);

  const weightLogs = useMemo(() => {
    const logsWithWeight = vitalsHistory.filter(v => v.weight);
    const uniqueDays = [];
    const seenDates = new Set();
    
    for (const log of logsWithWeight) {
      const dateStr = new Date(log.created_at).toLocaleDateString('en-MY');
      if (!seenDates.has(dateStr)) {
        seenDates.add(dateStr);
        uniqueDays.push(log);
      }
    }
    return uniqueDays.slice(0, 5); 
  }, [vitalsHistory]);

  const weightTrend = useMemo(() => {
    if (weightLogs.length < 2) return null;
    const current = Number(weightLogs[0].weight);
    const previous = Number(weightLogs[1].weight);
    if (!current || !previous) return null;
    
    const diff = (current - previous).toFixed(1);
    if (diff > 0) return { text: `↑ ${diff} kg`, class: "danger" };
    if (diff < 0) return { text: `↓ ${Math.abs(diff)} kg`, class: "success" };
    return { text: "No change", class: "neutral" };
  }, [weightLogs]);

  const myDoctors = useMemo(() => {
    const docs = [];
    const seen = new Set();
    appointments.forEach(a => {
      if (a.doctor_id && !seen.has(a.doctor_id)) {
        seen.add(a.doctor_id);
        docs.push({ id: a.doctor_id, name: a.doctor_name });
      }
    });
    return docs;
  }, [appointments]);

  const badgeClass = s => ({
    pending:"badge-pending", confirmed:"badge-progress",
    completed:"badge-completed", rejected:"badge-rejected",
    cancelled:"badge-rejected",
  }[s] || "badge-pending");

  const projItems = [
    { name:"Find a Doctor",  due:"Browse specialists",       link:"/doctors", icon: <><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></> },
    { name:"My Appointments",due:"Manage your schedule",     link:"/appointments/patient", icon: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></> },
    { name:"Manage Profile", due:"Update your details",      link:"/profile/patient", icon: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></> },
    { name:"Contact Support",due:"Get help with your account",link:"/contact", icon: <><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></> },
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

        /* Sidebar */
        .pd-sidebar { width: 260px; min-width: 260px; background: var(--white); border-right: 1px solid #e2e8f0; display: flex; flex-direction: column; padding: 32px 20px; position: sticky; top: 0; height: 100vh; overflow-y: auto; flex-shrink: 0; z-index: 10;}
        .pd-sidebar-profile { display: flex; flex-direction: column; align-items: center; text-align: center; margin-bottom: 32px; }
        .pd-sidebar-avatar { width: 120px; height: 120px; border-radius: 32px; background: var(--b50); border: 2px solid var(--b200); color: var(--b700); display: flex; align-items: center; justify-content: center; font-size: 42px; font-weight: 700; margin-bottom: 16px; overflow: hidden; box-shadow: 0 8px 24px rgba(14,165,233,0.12); }
        .pd-sidebar-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .pd-sidebar-name { font-size: 16px; font-weight: 700; color: var(--b950); margin-bottom: 4px; }
        .pd-sidebar-spec { font-size: 12.5px; color: var(--b600); font-weight: 600; margin-bottom: 4px; }
        .pd-sidebar-clinic { font-size: 12px; color: #64748b; }

        .pd-nav-section { margin-bottom: 28px; }
        .pd-nav-label { font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.1em; padding: 0 12px; margin-bottom: 8px; display: block; }
        .pd-nav-item { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 12px; font-size: 14.5px; font-weight: 600; color: #475569; text-decoration: none; cursor: pointer; transition: all 0.2s; margin-bottom: 4px; border: none; background: none; width: 100%; text-align: left;}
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
        
        /* Green color when active, with disabled states */
        .pd-switch input:checked + .pd-slider { background-color: #10b981; } 
        .pd-switch input:focus + .pd-slider { box-shadow: 0 0 1px #10b981; }
        .pd-switch input:checked + .pd-slider:before { transform: translateX(20px); }
        .pd-switch input:disabled + .pd-slider { opacity: 0.5; cursor: not-allowed; }

        /* Mobile Layout Components */
        .pd-mobile-nav { display: none; position: fixed; bottom: 0; left: 0; right: 0; background: #fff; border-top: 1px solid #e2e8f0; padding: 8px 0 max(8px, env(safe-area-inset-bottom)); z-index: 100; box-shadow: 0 -4px 24px rgba(8,47,73,0.08); }
        .pd-mobile-nav-inner { display: flex; justify-content: space-around; align-items: center; }
        .pd-mobile-nav-item { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px 12px; text-decoration: none; cursor: pointer; border: none; background: none; color: #64748b; }
        .pd-mobile-nav-item.active { color: var(--b800); }
        .pd-mobile-nav-item.active .pd-mobile-nav-icon { background: var(--b50); color: var(--b700); border-radius: 12px; padding: 6px 16px; }
        .pd-mobile-nav-icon { display: flex; align-items: center; justify-content: center; padding: 6px 16px; }
        .pd-mobile-nav-label { font-size: 10px; font-weight: 700; }
        .pd-mobile-header { display: none; background: #fff; border-bottom: 1px solid #e2e8f0; padding: 12px 20px; position: sticky; top: 0; z-index: 50; align-items: center; justify-content: space-between; }
        .pd-mobile-header-left { display: flex; align-items: center; gap: 12px; }
        .pd-mobile-avatar { width: 56px; height: 56px; border-radius: 16px; background: var(--b50); border: 1px solid var(--b200); display: flex; align-items: center; justify-content: center; color: var(--b700); font-size: 20px; font-weight: 700; overflow: hidden; }
        .pd-mobile-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .pd-mobile-header-name { font-size: 15px; font-weight: 700; }
        .pd-mobile-header-role { font-size: 12px; color: #64748b; }

        /* Main Elements */
        .pd-main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
        .pd-content { padding: 40px; flex: 1; overflow-y: auto; animation: fadeUp 0.5s var(--ease) both; max-width: 1200px; margin: 0 auto; width: 100%; }
        .pd-page-header { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 32px; flex-wrap: wrap; gap: 16px; }
        .pd-page-title { font-family: var(--serif); font-size: 40px; color: var(--b950); font-weight: 400; line-height: 1.1; margin-bottom: 6px; letter-spacing: -0.02em;}
        .pd-page-sub   { font-size: 15px; color: #64748b; }
        
        .pd-header-btns { display: flex; gap: 12px; align-items: center; }
        .pd-btn-primary { display: flex; align-items: center; gap: 8px; background: var(--b800); color: #fff; border: none; border-radius: 50px; padding: 12px 24px; font-size: 14px; font-weight: 700; text-decoration: none; box-shadow: 0 8px 24px -4px rgba(7,89,133,0.4); transition: transform 0.2s; }
        .pd-btn-primary:hover { background: var(--b900); transform: translateY(-2px); }
        .pd-btn-secondary { display: flex; align-items: center; gap: 8px; background: #fff; color: var(--b800); border: 1px solid var(--b300); border-radius: 50px; padding: 11px 24px; font-size: 14px; font-weight: 700; text-decoration: none; transition: transform 0.2s; }
        .pd-btn-secondary:hover { background: var(--b50); transform: translateY(-2px); }

        /* Banners & Cards */
        .pd-payment-banner { background: #fffbeb; border: 1px solid #fde68a; border-radius: 20px; padding: 24px 32px; display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 32px; box-shadow: 0 12px 32px -8px rgba(217,119,6,0.15); animation: fadeUp .4s ease both; }
        .pd-payment-banner-info h3 { font-size: 18px; margin-bottom: 6px; font-weight: 700; color: #92400e; display: flex; align-items: center; gap: 8px;}
        .pd-payment-banner-info p { font-size: 14.5px; color: #b45309; line-height: 1.5;}
        .pd-payment-banner-btn { background: #d97706; color: #fff; font-weight: 700; padding: 14px 28px; border-radius: 12px; text-decoration: none; font-size: 14.5px; flex-shrink: 0; box-shadow: 0 4px 12px rgba(217,119,6,0.3); transition: transform 0.2s, background 0.2s; }
        .pd-payment-banner-btn:hover { background: #b45309; transform: translateY(-2px); }

        .pd-whats-next { background: linear-gradient(135deg, var(--b950) 0%, var(--b800) 100%); border-radius: 24px; padding: 32px; color: #fff; margin-bottom: 32px; display: flex; justify-content: space-between; align-items: center; gap: 20px; box-shadow: 0 12px 32px -8px rgba(8,47,73,0.3); animation: fadeUp 0.4s ease both; }
        .pd-whats-next-left h2 { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: var(--b300); margin-bottom: 12px; display: flex; align-items: center; gap: 6px; }
        .wn-title { font-family: var(--serif); font-size: 28px; line-height: 1.2; margin-bottom: 8px; font-weight: 400; }
        .wn-sub { color: var(--b100); font-size: 15px; }
        .pd-whats-next-btn { background: var(--b400); color: var(--b950); font-weight: 700; padding: 14px 28px; border-radius: 14px; text-decoration: none; transition: all 0.2s; white-space: nowrap; font-size: 14.5px; }
        .pd-whats-next-btn:hover { background: var(--b300); transform: translateY(-2px); box-shadow: 0 8px 20px rgba(56,189,248,0.3); }

        .pd-health-bar { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 32px; }
        .pd-health-btn { background: #fff; border: 1px solid var(--b200); border-radius: 16px; padding: 20px 16px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; color: var(--b800); font-weight: 700; font-size: 14px; cursor: pointer; transition: all 0.2s; text-decoration: none; box-shadow: 0 4px 12px rgba(8,47,73,0.02); text-align: center; }
        .pd-health-btn:hover { background: var(--b50); border-color: var(--b400); transform: translateY(-2px); box-shadow: 0 12px 24px -6px rgba(14,165,233,0.15); }
        .pd-health-btn-icon { font-size: 26px; }

        .pd-mid { display: grid; grid-template-columns: 1fr 340px 260px; gap: 20px; margin-bottom: 24px; }
        .pd-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 24px; padding: 28px; box-shadow: 0 4px 12px rgba(8,47,73,0.03); animation: fadeUp .45s ease both; }
        .pd-card-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
        .pd-card-title { font-size: 18px; font-weight: 700; color: var(--b950); }

        /* Care Timeline */
        .pd-timeline { position: relative; padding-left: 20px; margin-top: 16px; border-left: 2px solid #e2e8f0; }
        .pd-timeline-item { position: relative; margin-bottom: 24px; }
        .pd-timeline-item:last-child { margin-bottom: 0; }
        .pd-timeline-item::before { content: ''; position: absolute; left: -27px; top: 2px; width: 12px; height: 12px; border-radius: 50%; background: var(--b400); border: 2px solid #fff; box-shadow: 0 0 0 1px var(--b200); }
        .pd-timeline-date { font-size: 12px; font-weight: 700; color: #94a3b8; text-transform: uppercase; margin-bottom: 4px; letter-spacing: 0.05em; }
        .pd-timeline-title { font-size: 15px; font-weight: 700; color: var(--b950); margin-bottom: 4px; }
        .pd-timeline-desc { font-size: 13.5px; color: #64748b; display: flex; align-items: center; gap: 8px;}

        /* Vitals Cards Grid */
        .pd-vitals-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin-bottom: 16px; }
        .pd-vital-box { border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; display: flex; flex-direction: column; gap: 6px; background: #f8fafc; position: relative; }
        .pd-vital-lbl { font-size: 11.5px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; }
        .pd-vital-val { font-size: 18px; font-weight: 700; color: var(--b950); }
        
        .vbadge { display: inline-block; padding: 4px 8px; border-radius: 8px; font-size: 11px; font-weight: 700; width: fit-content; }
        .vbadge.success { background: #d1fae5; color: #059669; }
        .vbadge.warning { background: #fef3c7; color: #d97706; }
        .vbadge.danger  { background: #fee2e2; color: #dc2626; }
        .vbadge.neutral { background: #e2e8f0; color: #475569; }

        /* Quick actions items */
        .pd-proj-item { display: flex; align-items: center; gap: 14px; padding: 12px; border-radius: 14px; text-decoration: none; border: 1px solid transparent; margin-bottom: 8px; }
        .pd-proj-item:last-child { margin-bottom: 0; }
        .pd-proj-item:hover { background: #f8fafc; border-color: #e2e8f0; }
        .pd-proj-ico { width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
        .pd-proj-name { font-size: 14px; font-weight: 700; color: var(--b950); margin-bottom: 2px;}
        .pd-proj-due  { font-size: 12px; color: #64748b; }
        .pd-reminder-label { font-size: 12px; font-weight: 700; color: var(--b500); text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 12px; }

        .badge-completed { background:#ecfdf5; color:#059669; border: 1px solid #a7f3d0; padding: 4px 10px; border-radius: 10px; font-size: 11px; font-weight: 700;}
        .badge-progress  { background:#eff6ff; color:#2563eb; border: 1px solid #bfdbfe; padding: 4px 10px; border-radius: 10px; font-size: 11px; font-weight: 700;}
        .badge-pending   { background:#fffbeb; color:#d97706; border: 1px solid #fde68a; padding: 4px 10px; border-radius: 10px; font-size: 11px; font-weight: 700;}
        .badge-rejected  { background:#fef2f2; color:#dc2626; border: 1px solid #fecaca; padding: 4px 10px; border-radius: 10px; font-size: 11px; font-weight: 700;}

        /* Modals */
        .pd-modal-overlay { position: fixed; inset: 0; background: rgba(8,47,73,0.5); backdrop-filter: blur(4px); z-index: 99999 !important; display: flex; align-items: center; justify-content: center; padding: 20px; }
        .pd-modal { background: #fff; border-radius: 24px; padding: 32px; width: 100%; max-width: 500px; box-shadow: 0 24px 48px rgba(0,0,0,0.2); animation: fadeUp 0.3s ease; max-height: 90vh; overflow-y: auto;}
        .pd-modal::-webkit-scrollbar { width: 6px; }
        .pd-modal::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        .pd-modal-title { font-family: var(--serif); font-size: 24px; color: var(--b950); margin-bottom: 8px; }
        .pd-modal-sub { color: #64748b; font-size: 14px; margin-bottom: 24px; }
        .pd-modal-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
        @media (max-width: 500px) { .pd-modal-grid { grid-template-columns: 1fr; } }
        
        .pd-input-group { margin-bottom: 16px; }
        .pd-label { display: block; font-size: 13px; font-weight: 700; color: var(--b950); margin-bottom: 6px; }
        .pd-input, .pd-select { width: 100%; padding: 12px 16px; border: 1px solid #cbd5e1; border-radius: 12px; font-family: var(--sans); font-size: 15px; outline: none; transition: border-color 0.2s; }
        .pd-input:focus, .pd-select:focus { border-color: var(--b500); box-shadow: 0 0 0 3px var(--b100); }
        .pd-modal-actions { display: flex; gap: 12px; margin-top: 24px; position: sticky; bottom: 0; background: #fff; padding-top: 10px; }
        .pd-btn-cancel { flex: 1; padding: 12px; background: #f1f5f9; color: #475569; font-weight: 700; border: none; border-radius: 12px; cursor: pointer; transition: background 0.2s; }
        .pd-btn-cancel:hover { background: #e2e8f0; }
        .pd-btn-submit { flex: 1; padding: 12px; background: var(--b600); color: #fff; font-weight: 700; border: none; border-radius: 12px; cursor: pointer; transition: background 0.2s; }
        .pd-btn-submit:hover { background: var(--b700); }

        /* ---- Bottom toast ---- */
        .pd-bottom-toast { position: fixed; bottom: 32px; left: 50%; transform: translateX(-50%) translateY(80px); z-index: 99999; display: flex; align-items: center; gap: 12px; background: var(--b950); color: #fff; border-radius: 14px; padding: 14px 22px; box-shadow: 0 16px 40px -8px rgba(8,47,73,0.3); font-size: 14.5px; font-weight: 600; font-family: var(--sans); white-space: nowrap; transition: transform 0.4s cubic-bezier(0.34,1.56,0.64,1), opacity 0.4s ease; opacity: 0; pointer-events: none; }
        .pd-bottom-toast.visible { transform: translateX(-50%) translateY(0); opacity: 1; pointer-events: auto; }
        .pd-bottom-toast-icon { width: 28px; height: 28px; border-radius: 8px; background: #10b981; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .pd-bottom-toast-close { background: none; border: none; color: rgba(255,255,255,0.5); cursor: pointer; padding: 2px; display: flex; align-items: center; margin-left: 4px; transition: color 0.15s; }
        .pd-bottom-toast-close:hover { color: #fff; }

        @keyframes fadeUp { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:translateY(0); } }

        @media (max-width: 1100px) {
          .pd-mid { grid-template-columns: 1fr 1fr; }
          .pd-mid > div:nth-child(3) { grid-column: 1 / -1; }
        }
        @media (max-width: 768px) {
          .pd-sidebar        { display: none; }
          .pd-mobile-nav    { display: block; }
          .pd-mobile-header { display: flex; }
          .pd-layout        { flex-direction: column; }
          .pd-main          { padding-bottom: 80px; }
          .pd-content       { padding: 20px; }
          .pd-whats-next    { flex-direction: column; align-items: flex-start; text-align: left; padding: 24px; }
          .pd-whats-next-btn{ width: 100%; text-align: center; }
          .pd-health-bar    { grid-template-columns: 1fr 1fr; }
          .pd-page-header { margin-bottom: 24px; }
          .pd-page-title  { font-size: 28px; }
          .pd-header-btns { display: none; }
          .pd-mid { grid-template-columns: 1fr; gap: 16px; margin-bottom: 20px; }
          .pd-mid > div:nth-child(3) { grid-column: auto; }
          .pd-card { padding: 20px; border-radius: 20px; }
        }

        /* Print styling for the E-Script */
        @media print {
          /* Hide the main dashboard completely so it doesn't cause extra blank pages */
          .pd-layout { display: none !important; }
          
          /* Strip away overlays and shadows for a clean white print */
          .pd-modal-overlay { 
            position: absolute; 
            inset: 0; 
            background: transparent !important; 
            padding: 0; 
            display: block; 
          }
          
          .pd-modal { 
            position: static; 
            box-shadow: none !important; 
            max-width: 100% !important; 
            padding: 0; 
            margin: 0; 
            background: white !important;
          }
          
          /* Hide the close/print buttons from the PDF */
          .pd-modal-actions { display: none !important; }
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
            <Link to="/dashboard/patient" className="pd-nav-item active">
              <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></div>
              Dashboard
            </Link>
            <Link to="/appointments/patient" className="pd-nav-item">
              <div className="pd-nav-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
              My Appointments
              {upcomingCount > 0 && <span className="pd-nav-badge">{upcomingCount}</span>}
            </Link>
            <Link to="/doctors" className="pd-nav-item">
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

          {/* Mobile Top Header */}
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
            <Link to="/doctors" className="pd-mobile-header-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Book
            </Link>
          </header>

          <div className="pd-content">

            {/* Page Header */}
            <div className="pd-page-header">
              <div>
                <p style={{ fontSize: "24px", fontFamily: "var(--serif)", fontWeight: "600", marginBottom: "8px", background: "linear-gradient(90deg, var(--b700) 0%, var(--b400) 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", display: "inline-block" }}>
                  Welcome Back, {name.split(' ')[0]} 👋
                </p>
                <h1 className="pd-page-title">Patient Dashboard</h1>
                <p className="pd-page-sub">Manage your appointments and track your healthcare updates.</p>
              </div>
              <div className="pd-header-btns">
                <Link to="/symptom-checker" className="pd-btn-secondary">
                  <span style={{ fontSize: "18px" }}>🧠</span> Check Symptoms
                </Link>
                <Link to="/doctors" className="pd-btn-primary">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  Book Appointment
                </Link>
              </div>
            </div>

            {/* dynamic billing banner */}
            {!loading && unpaidBill && (
              <div className="pd-payment-banner">
                <div className="pd-payment-banner-info">
                  <h3>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                    Pending Payment
                  </h3>
                  <p>Please complete the payment of <strong>RM {Number(unpaidBill.consultation_fee).toFixed(2)}</strong> to unlock your medical records from your session with Dr. {unpaidBill.doctor_name_snapshot || "your doctor"}.</p>
                </div>
                <Link to={`/consultation/${unpaidBill.appointment_id}`} className="pd-payment-banner-btn">
                  Pay RM {Number(unpaidBill.consultation_fee).toFixed(2)} Now
                </Link>
              </div>
            )}

            {/* WHAT'S NEXT HERO BANNER */}
            {nextAppt ? (
              <div className="pd-whats-next">
                <div className="pd-whats-next-left">
                  <h2><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> What's Next</h2>
                  <p className="wn-title">Consultation with Dr. {nextAppt.doctor_name}</p>
                  <p className="wn-sub">{new Date(nextAppt.appointment_time).toLocaleString('en-MY', { dateStyle: "full", timeStyle: "short" })}</p>
                </div>
                <Link to="/appointments/patient" className="pd-whats-next-btn">View Details</Link>
              </div>
            ) : (
              <div className="pd-whats-next">
                <div className="pd-whats-next-left">
                  <h2><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> What's Next</h2>
                  <p className="wn-title">No upcoming appointments.</p>
                  <p className="wn-sub">Feeling unwell? Check your symptoms or book a consultation today.</p>
                </div>
                <Link to="/doctors" className="pd-whats-next-btn">Book Consultation</Link>
              </div>
            )}

            {/* HEALTH HUB QUICK BAR */}
            <div className="pd-health-bar">
              <Link to="/symptom-checker" className="pd-health-btn">
                <span className="pd-health-btn-icon">🧠</span> Check Symptoms
              </Link>
              <button className="pd-health-btn" onClick={() => setShowRefillModal(true)}>
                <span className="pd-health-btn-icon">💊</span> Request Refill
              </button>
              <button className="pd-health-btn" onClick={() => setShowVitalsModal(true)}>
                <span className="pd-health-btn-icon">❤️</span> Log Vitals
              </button>
            </div>

            {/* MIDDLE ROW */}
            <div className="pd-mid">

              {/* Care Timeline */}
              <div className="pd-card">
                <div className="pd-card-header">
                  <p className="pd-card-title">Care Timeline</p>
                  <Link to="/appointments/patient" style={{ fontSize: 13, fontWeight: 700, color: 'var(--b600)', textDecoration: 'none' }}>View All</Link>
                </div>
                
                <div>
                  {loading ? (
                    <p style={{fontSize:14,color:"#94a3b8",padding:"12px 0", fontWeight: 500}}>Loading timeline...</p>
                  ) : appointments.length === 0 ? (
                    <div style={{ padding: '40px 20px', textAlign: 'center', background: 'var(--b50)', borderRadius: '16px', border: '1px dashed var(--b200)' }}>
                      <p style={{ fontWeight: 700, color: 'var(--b800)', fontSize: 15, marginBottom: 4 }}>No history yet</p>
                      <p style={{ fontSize: 13, color: '#64748b' }}>Book an appointment to start your health journey.</p>
                    </div>
                  ) : (
                    <div className="pd-timeline">
                      {appointments.slice(0, 5).map((a,i) => {
                        const dt = new Date(a.appointment_time);
                        return (
                          <div className="pd-timeline-item" key={i}>
                            <p className="pd-timeline-date">{dt.toLocaleDateString('en-MY', { month: 'short', day: 'numeric', year: 'numeric'})}</p>
                            <p className="pd-timeline-title">Consultation with Dr. {a.doctor_name}</p>
                            <p className="pd-timeline-desc">
                              Status: <span className={`pd-team-badge ${badgeClass(a.status)}`} style={{ padding: "2px 8px", fontSize: "10px", marginLeft: "4px" }}>{a.status}</span>
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* HEALTH SNAPSHOT */}
              <div className="pd-card">
                <div className="pd-card-header">
                  <p className="pd-card-title">Health Snapshot</p>
                </div>
                
                <div style={{ marginBottom: "32px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
                    <p className="pd-reminder-label" style={{ color: "#94a3b8", margin: 0 }}>Latest Vitals</p>
                    <div style={{ display: "flex", gap: "12px" }}>
                      <button 
                        onClick={() => { setShowRefGuide(!showRefGuide); setShowWeightHistory(false); }}
                        style={{ background: "none", border: "none", color: "var(--b700)", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                      >
                        {showRefGuide ? "Hide Guide" : "💡 Normal Levels Guide"}
                      </button>
                      {weightLogs.length > 0 && (
                        <button 
                          onClick={() => { setShowWeightHistory(!showWeightHistory); setShowRefGuide(false); }}
                          style={{ background: "none", border: "none", color: "var(--b600)", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                        >
                          {showWeightHistory ? "Hide History" : "📊 View Weight Log"}
                        </button>
                      )}
                    </div>
                  </div>

                  {evaluatedVitals.length > 0 ? (
                    <>
                      <div className="pd-vitals-grid">
                        {evaluatedVitals.map((v, i) => (
                          <div className="pd-vital-box" key={i}>
                            <span className="pd-vital-lbl">{v.label}</span>
                            <span className="pd-vital-val">
                              {v.value}
                              {v.label === "Weight" && weightTrend && (
                                <span className={`vbadge ${weightTrend.class}`} style={{ fontSize: "10px", marginLeft: "6px", display: "inline-block", padding: "2px 6px" }}>
                                  {weightTrend.text}
                                </span>
                              )}
                            </span>
                            {v.text && <span className={`vbadge ${v.status}`}>{v.text}</span>}
                          </div>
                        ))}
                      </div>

                      {showRefGuide && (
                        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderLeft: "4px solid var(--b500)", borderRadius: "12px", padding: "16px", marginTop: "12px", animation: "fadeUp 0.25s ease both" }}>
                          <p style={{ fontSize: "11px", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", marginBottom: "12px", letterSpacing: "0.05em" }}>Standard Adult Reference Ranges</p>
                          
                          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", borderBottom: "1px solid #e2e8f0", paddingBottom: "6px" }}>
                              <span style={{ fontWeight: 600 }}>Blood Pressure</span>
                              <span style={{ color: "#059669", fontWeight: 700 }}>Less than 120/80 mmHg</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", borderBottom: "1px solid #e2e8f0", paddingBottom: "6px" }}>
                              <span style={{ fontWeight: 600 }}>Blood Oxygen (SpO2)</span>
                              <span style={{ color: "#059669", fontWeight: 700 }}>95% – 100%</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", borderBottom: "1px solid #e2e8f0", paddingBottom: "6px" }}>
                              <span style={{ fontWeight: 600 }}>BMI Range</span>
                              <span style={{ color: "#059669", fontWeight: 700 }}>18.5 – 24.9 (Normal)</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", borderBottom: "1px solid #e2e8f0", paddingBottom: "6px" }}>
                              <span style={{ fontWeight: 600 }}>Heart Rate</span>
                              <span style={{ color: "#059669", fontWeight: 700 }}>60 – 100 bpm</span>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                              <span style={{ fontWeight: 600 }}>Body Temperature</span>
                              <span style={{ color: "#059669", fontWeight: 700 }}>36.1°C – 37.2°C</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {showWeightHistory && weightLogs.length > 0 && (
                        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "12px", marginTop: "12px", animation: "fadeUp 0.25s ease both" }}>
                          <p style={{ fontSize: "11px", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", marginBottom: "8px", letterSpacing: "0.05em" }}>Weight Tracking Journey</p>
                          {weightLogs.map((item, idx, arr) => (
                            <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", padding: "6px 0", borderBottom: idx === arr.length - 1 ? "none" : "1px solid #e2e8f0" }}>
                              <span style={{ color: "#64748b" }}>
                                {new Date(item.created_at).toLocaleDateString('en-MY', { month: 'short', day: 'numeric', year: 'numeric' })}
                              </span>
                              <span style={{ fontWeight: 700, color: "var(--b950)" }}>{item.weight} kg</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <div style={{ padding: '20px', textAlign: 'center', background: 'var(--b50)', borderRadius: '12px', border: '1px dashed var(--b200)' }}>
                      <p style={{ fontSize: 13, color: '#64748b' }}>No vitals logged recently.</p>
                    </div>
                  )}
                </div>

                {/* ── UPGRADED MEDICATIONS WIDGET ── */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                    <p className="pd-reminder-label" style={{ color: "#94a3b8", margin: 0 }}>Active Medications</p>
                    <button onClick={() => setShowRefillModal(true)} style={{ background: "none", border: "none", color: "var(--b600)", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}>
                      + Request Refill
                    </button>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {medications.length > 0 ? (
                      medications.slice(0, 4).map((med, idx) => (
                        <div key={med.id || idx} style={{ padding: "12px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", display: "flex", alignItems: "center", gap: 12 }}>
                          <div style={{ width: 36, height: 36, borderRadius: "10px", background: "var(--b50)", border: "1px solid var(--b200)", color: "var(--b600)", display: "flex", alignItems: "center", justify: "center", fontSize: 16, flexShrink: 0 }}>💊</div>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <p style={{ margin: 0, fontSize: "14px", fontWeight: 700, color: "var(--b950)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{med.name}</p>
                            <p style={{ margin: "2px 0 0", fontSize: "12.5px", color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{med.dosage || "As directed"}</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div style={{ padding: '20px', textAlign: 'center', background: 'var(--b50)', borderRadius: '12px', border: '1px dashed var(--b200)' }}>
                        <p style={{ fontSize: 13, color: '#64748b' }}>No active medications.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* ── NEW: REFILL REQUEST STATUS WIDGET (Limited to 3) ── */}
                <div style={{ marginTop: "24px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                    <p className="pd-reminder-label" style={{ color: "#94a3b8", margin: 0 }}>Recent Refill Requests</p>
                    {refillHistory.length > 3 && (
                      <button 
                        onClick={() => setShowRefillHistoryModal(true)} 
                        style={{ background: "none", border: "none", color: "var(--b600)", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
                      >
                        View History
                      </button>
                    )}
                  </div>
                  
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {refillHistory.length > 0 ? (
                      refillHistory.slice(0, 3).map((req, idx) => (
                        <div key={req.id || idx} style={{ padding: "16px", background: "#fff", border: "1px solid #e2e8f0", borderRadius: "14px", display: "flex", flexDirection: "column", gap: "12px" }}>
                          
                          {/* 1. Text Details (Stacked) */}
                          <div>
                            <p style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--b950)" }}>
                              {req.medication_name}
                            </p>
                            <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#64748b" }}>
                              Requested from: Dr. {req.profiles?.full_name || "Doctor"}
                            </p>
                          </div>
                          
                          {/* 2. Status Badge */}
                          <div>
                            {req.status === 'pending' && <span className="vbadge neutral" style={{ padding: "4px 10px", fontSize: "12px", display: "inline-block" }}>⏳ Pending</span>}
                            {req.status === 'approved' && <span className="vbadge success" style={{ padding: "4px 10px", fontSize: "12px", display: "inline-block" }}>✅ Approved</span>}
                            {req.status === 'consult_required' && <span className="vbadge danger" style={{ padding: "4px 10px", fontSize: "12px", display: "inline-block" }}>⚠️ Needs Consult</span>}
                          </div>
                          
                          {/* 3. Action Buttons */}
                          {req.status === 'approved' && (
                            <button 
                              onClick={() => setShowEScriptModal(req)}
                              style={{ width: "100%", background: "var(--b50)", color: "var(--b700)", border: "1px solid var(--b200)", padding: "10px", borderRadius: "10px", fontSize: "13px", fontWeight: 700, cursor: "pointer", transition: "all 0.2s" }}
                              onMouseOver={(e) => { e.target.style.background = "var(--b100)"; e.target.style.transform = "translateY(-2px)"; }}
                              onMouseOut={(e) => { e.target.style.background = "var(--b50)"; e.target.style.transform = "translateY(0)"; }}
                            >
                              📄 View E-Prescription
                            </button>
                          )}
                          
                          {req.status === 'consult_required' && (
                            <Link 
                              to={`/book/${req.doctor_id}`} 
                              style={{ display: "block", width: "100%", background: "#fee2e2", color: "#dc2626", border: "1px solid #fecaca", padding: "10px", borderRadius: "10px", fontSize: "13px", fontWeight: 700, textAlign: "center", textDecoration: "none", transition: "all 0.2s" }}
                              onMouseOver={(e) => { e.target.style.background = "#fecaca"; e.target.style.transform = "translateY(-2px)"; }}
                              onMouseOut={(e) => { e.target.style.background = "#fee2e2"; e.target.style.transform = "translateY(0)"; }}
                            >
                              📅 Book Appointment with Dr. {req.profiles?.full_name?.split(' ')[0] || "Doctor"}
                            </Link>
                          )}
                        </div>
                      ))
                    ) : (
                      <div style={{ padding: '16px', textAlign: 'center', background: 'var(--b50)', borderRadius: '12px', border: '1px dashed var(--b200)' }}>
                        <p style={{ fontSize: 13, color: '#64748b' }}>No recent requests.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Quick Links */}
              <div className="pd-card">
                <div className="pd-card-header">
                  <p className="pd-card-title">Account Tools</p>
                </div>
                {projItems.map((p,i) => (
                  <Link to={p.link} key={i} className="pd-proj-item">
                    <div className="pd-proj-ico" style={{color: PROJ_COLORS[i], background: `${PROJ_COLORS[i]}15`}}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        {p.icon}
                      </svg>
                    </div>
                    <div>
                      <p className="pd-proj-name">{p.name}</p>
                      <p className="pd-proj-due">{p.due}</p>
                    </div>
                  </Link>
                ))}
              </div>

            </div>
          </div>
        </div>

        {/* MOBILE BOTTOM NAV */}
        <nav className="pd-mobile-nav">
          <div className="pd-mobile-nav-inner">
            <Link to="/dashboard/patient" className="pd-mobile-nav-item active">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></div>
              <span className="pd-mobile-nav-label">Home</span>
            </Link>
            <Link to="/appointments/patient" className="pd-mobile-nav-item">
              <div className="pd-mobile-nav-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
              <span className="pd-mobile-nav-label">Appts</span>
              {upcomingCount > 0 && <span className="pd-mobile-nav-badge">{upcomingCount}</span>}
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

      {/* MODALS */}
      
      {/* Vitals Modal */}
      {showVitalsModal && (
        <div className="pd-modal-overlay" onClick={() => setShowVitalsModal(false)}>
          <div className="pd-modal" onClick={e => e.stopPropagation()}>
            <h2 className="pd-modal-title">Log Vitals</h2>
            <p className="pd-modal-sub">Update your current health metrics.</p>
            
            <div style={{ background: "var(--b50)", border: "1px dashed var(--b300)", borderRadius: "12px", padding: "12px 16px", marginBottom: "20px", fontSize: "13px", color: "var(--b800)", lineHeight: "1.5", display: "flex", gap: "10px", alignItems: "flex-start" }}>
              <span style={{ fontSize: "18px", marginTop: "-2px" }}>⌚</span>
              <span><strong>Device Guide:</strong> Use your smartwatch, fitness tracker, home digital thermometer, or blood pressure monitor to capture these metrics. If you don't have a device for a specific reading, just leave it blank!</span>
            </div>
            
            <form onSubmit={handleLogVitals}>
              <div className="pd-modal-grid">
                <div className="pd-input-group" style={{ marginBottom: 0 }}>
                  <label className="pd-label">Weight (kg)</label>
                  <input 
                    type="number" 
                    className="pd-input" 
                    placeholder="e.g. 72.5" 
                    step="0.1"
                    value={formWeight} 
                    onChange={e => setFormWeight(e.target.value)}
                  />
                </div>
                <div className="pd-input-group" style={{ marginBottom: 0 }}>
                  <label className="pd-label">Blood Pressure</label>
                  <input 
                    type="text" 
                    className="pd-input" 
                    placeholder="e.g. 120/80" 
                    value={formBP} 
                    onChange={e => setFormBP(e.target.value)}
                  />
                </div>
                <div className="pd-input-group" style={{ marginBottom: 0 }}>
                  <label className="pd-label">Temperature (°C)</label>
                  <input 
                    type="number" 
                    className="pd-input" 
                    placeholder="e.g. 36.5" 
                    step="0.1"
                    value={formTemp} 
                    onChange={e => setFormTemp(e.target.value)}
                  />
                </div>
                <div className="pd-input-group" style={{ marginBottom: 0 }}>
                  <label className="pd-label">Heart Rate (bpm)</label>
                  <input 
                    type="number" 
                    className="pd-input" 
                    placeholder="e.g. 75" 
                    value={formHR} 
                    onChange={e => setFormHR(e.target.value)}
                  />
                </div>
                <div className="pd-input-group" style={{ marginBottom: 0 }}>
                  <label className="pd-label">Blood Oxygen (%)</label>
                  <input 
                    type="number" 
                    className="pd-input" 
                    placeholder="e.g. 98" 
                    max="100"
                    value={formO2} 
                    onChange={e => setFormO2(e.target.value)}
                  />
                </div>
              </div>
              
              {!patientProfile?.height && (
                <p style={{ fontSize: "12.5px", color: "#d97706", marginTop: "12px", display: "flex", gap: "6px", alignItems: "center" }}>
                  <span style={{ fontSize: "16px" }}>💡</span> Add your height in "My Profile" to automatically calculate your BMI!
                </p>
              )}
              
              <div className="pd-modal-actions">
                <button type="button" className="pd-btn-cancel" onClick={() => setShowVitalsModal(false)}>Cancel</button>
                <button type="submit" className="pd-btn-submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : "Save Vitals"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Refill Request Modal */}
      {showRefillModal && (
        <div className="pd-modal-overlay" onClick={() => setShowRefillModal(false)}>
          <div className="pd-modal" onClick={e => e.stopPropagation()}>
            <h2 className="pd-modal-title">Request Refill</h2>
            <p className="pd-modal-sub">Ask your doctor to renew an active prescription.</p>
            
            <form onSubmit={handleRequestRefill}>
              <div className="pd-input-group">
                <label className="pd-label">Select Medication</label>
                {medications.length > 0 ? (
                  <select 
                    className="pd-select" 
                    value={formMedication} 
                    onChange={e => setFormMedication(e.target.value)}
                    required
                  >
                    <option value="">-- Choose a medication --</option>
                    {medications.map((med, idx) => (
                      <option key={med.id || idx} value={med.name}>{med.name} ({med.dosage || "As directed"})</option>
                    ))}
                  </select>
                ) : (
                  <p style={{ fontSize: '13px', color: '#ef4444' }}>No active medications found on your profile.</p>
                )}
              </div>

              {/* Doctor Dropdown */}
              <div className="pd-input-group">
                <label className="pd-label">Send Request To</label>
                {myDoctors.length > 0 ? (
                  <select 
                    className="pd-select" 
                    value={formDoctorId} 
                    onChange={e => setFormDoctorId(e.target.value)}
                    required
                  >
                    <option value="">-- Choose your doctor --</option>
                    {myDoctors.map(doc => (
                      <option key={doc.id} value={doc.id}>Dr. {doc.name}</option>
                    ))}
                  </select>
                ) : (
                  <p style={{ fontSize: '13px', color: '#ef4444', background: '#fee2e2', padding: '8px', borderRadius: '8px' }}>
                    You need to have an appointment history to request refills.
                  </p>
                )}
              </div>

              <div className="pd-modal-actions">
                <button type="button" className="pd-btn-cancel" onClick={() => setShowRefillModal(false)}>Cancel</button>
                <button type="submit" className="pd-btn-submit" disabled={isSubmitting || medications.length === 0 || myDoctors.length === 0}>
                  {isSubmitting ? "Sending..." : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── NEW: REFILL HISTORY MODAL ── */}
      {showRefillHistoryModal && (
        <div className="pd-modal-overlay" onClick={() => setShowRefillHistoryModal(false)}>
          <div className="pd-modal" onClick={e => e.stopPropagation()}>
            <h2 className="pd-modal-title">Refill History</h2>
            <p className="pd-modal-sub">All your past and current prescription refill requests.</p>
            
            <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: "60vh", overflowY: "auto", paddingRight: "4px" }}>
              {refillHistory.map((req, idx) => (
                <div key={req.id || idx} style={{ padding: "16px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "14px", display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div>
                    <p style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "var(--b950)" }}>
                      {req.medication_name}
                    </p>
                    <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#64748b" }}>
                      Requested from: Dr. {req.profiles?.full_name || "Doctor"}
                    </p>
                    <p style={{ margin: "4px 0 0", fontSize: "11px", color: "#94a3b8" }}>
                      Date: {new Date(req.created_at).toLocaleDateString('en-MY')}
                    </p>
                  </div>
                  
                  <div>
                    {req.status === 'pending' && <span className="vbadge neutral" style={{ padding: "4px 10px", fontSize: "12px", display: "inline-block" }}>⏳ Pending</span>}
                    {req.status === 'approved' && <span className="vbadge success" style={{ padding: "4px 10px", fontSize: "12px", display: "inline-block" }}>✅ Approved</span>}
                    {req.status === 'consult_required' && <span className="vbadge danger" style={{ padding: "4px 10px", fontSize: "12px", display: "inline-block" }}>⚠️ Needs Consult</span>}
                  </div>
                  
                  {req.status === 'approved' && (
                    <button 
                      onClick={() => setShowEScriptModal(req)}
                      style={{ width: "100%", background: "#fff", color: "var(--b700)", border: "1px solid var(--b200)", padding: "10px", borderRadius: "10px", fontSize: "13px", fontWeight: 700, cursor: "pointer", transition: "all 0.2s" }}
                      onMouseOver={(e) => { e.target.style.background = "var(--b50)"; e.target.style.transform = "translateY(-2px)"; }}
                      onMouseOut={(e) => { e.target.style.background = "#fff"; e.target.style.transform = "translateY(0)"; }}
                    >
                      📄 View E-Prescription
                    </button>
                  )}
                  
                  {req.status === 'consult_required' && (
                    <Link 
                      to={`/book/${req.doctor_id}`} 
                      style={{ display: "block", width: "100%", background: "#fee2e2", color: "#dc2626", border: "1px solid #fecaca", padding: "10px", borderRadius: "10px", fontSize: "13px", fontWeight: 700, textAlign: "center", textDecoration: "none", transition: "all 0.2s" }}
                      onMouseOver={(e) => { e.target.style.background = "#fecaca"; e.target.style.transform = "translateY(-2px)"; }}
                      onMouseOut={(e) => { e.target.style.background = "#fee2e2"; e.target.style.transform = "translateY(0)"; }}
                    >
                      📅 Book Appointment
                    </Link>
                  )}
                </div>
              ))}
            </div>

            <div className="pd-modal-actions">
              <button type="button" className="pd-btn-cancel" onClick={() => setShowRefillHistoryModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ── REAL E-PRESCRIPTION MODAL ── */}
      {showEScriptModal && (
        <div className="pd-modal-overlay" onClick={() => setShowEScriptModal(null)}>
          <div className="pd-modal" style={{ background: "#f8fafc", maxWidth: "650px", padding: "24px" }} onClick={e => e.stopPropagation()}>
            
            <div style={{ background: "#fff", padding: "32px", borderRadius: "12px", border: "1px solid #cbd5e1", boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1)", position: "relative" }}>
              
              {/* HEADER: Clinic & Doctor Details */}
              <div style={{ borderBottom: "2px solid var(--b950)", paddingBottom: "16px", marginBottom: "20px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <h2 style={{ fontFamily: "var(--serif)", fontSize: "24px", color: "var(--b950)", margin: "0 0 4px 0" }}>
                    {showEScriptModal.profiles?.clinic_name || "Telehealth Medical Center"}
                  </h2>
                </div>
                <div style={{ textAlign: "right" }}>
                  <h3 style={{ fontSize: "16px", fontWeight: 700, color: "var(--b950)", margin: "0 0 4px 0" }}>
                    Dr. {showEScriptModal.profiles?.full_name}
                  </h3>
                  {/* Using your actual license_number column for MMC */}
                  <p style={{ fontSize: "12px", color: "var(--b700)", fontWeight: 700, margin: 0 }}>
                    MMC No: {showEScriptModal.profiles?.license_number || "Pending"}
                  </p>
                  <p style={{ fontSize: "11px", color: "#94a3b8", textTransform: "uppercase", marginTop: "8px", fontWeight: 700 }}>
                    Date Issued: <span style={{ color: "var(--b950)" }}>{new Date(showEScriptModal.created_at).toLocaleDateString('en-MY')}</span>
                  </p>
                </div>
              </div>

              {/* PATIENT DETAILS */}
              <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "24px" }}>
                <p style={{ color: "var(--b800)", fontSize: "12px", fontWeight: 700, textTransform: "uppercase", marginBottom: "12px", letterSpacing: "0.05em", borderBottom: "1px solid #cbd5e1", paddingBottom: "6px" }}>
                  Patient Information
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", fontSize: "13px" }}>
                  <div>
                    <p style={{ margin: "0 0 4px 0" }}><span style={{ color: "#64748b" }}>Name:</span> <strong style={{ color: "var(--b950)" }}>{profile?.full_name || "Patient"}</strong></p>
                    <p style={{ margin: "0 0 4px 0" }}><span style={{ color: "#64748b" }}>Age:</span> <strong style={{ color: "var(--b950)" }}>{profile?.age || "N/A"} Years</strong></p>
                  </div>
                  <div>
                    {/* Using your actual ic_number column */}
                    <p style={{ margin: "0 0 4px 0" }}><span style={{ color: "#64748b" }}>IC / Passport:</span> <strong style={{ color: "var(--b950)" }}>{profile?.ic_number || "N/A"}</strong></p>
                  </div>
                </div>
              </div>

              {/* MEDICATION DETAILS */}
              <div style={{ marginBottom: "32px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "8px", borderBottom: "2px solid var(--b950)", paddingBottom: "8px", marginBottom: "16px" }}>
                  <span style={{ fontSize: "18px", fontWeight: 700, color: "var(--b900)", fontFamily: "var(--serif)" }}>℞</span>
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Prescription Details</span>
                </div>
                
                <div style={{ paddingLeft: "26px" }}>
                  <p style={{ fontSize: "16px", fontWeight: 700, color: "var(--b950)", margin: "0 0 6px 0" }}>
                    {showEScriptModal.medication_name}
                  </p>
                  
                  {/* Grid for exact dosage instructions from your new columns */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, auto)", gap: "16px", background: "var(--b50)", padding: "12px", borderRadius: "8px", border: "1px solid var(--b200)", width: "100%" }}>
                    <div>
                      <p style={{ fontSize: "11px", color: "#64748b", margin: "0 0 2px 0", textTransform: "uppercase" }}>Dosage</p>
                      <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--b900)", margin: 0 }}>{showEScriptModal.dosage || "As Directed"}</p>
                    </div>
                    <div>
                      <p style={{ fontSize: "11px", color: "#64748b", margin: "0 0 2px 0", textTransform: "uppercase" }}>Route</p>
                      <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--b900)", margin: 0 }}>{showEScriptModal.route || "Oral"}</p>
                    </div>
                    <div>
                      <p style={{ fontSize: "11px", color: "#64748b", margin: "0 0 2px 0", textTransform: "uppercase" }}>Frequency</p>
                      <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--b900)", margin: 0 }}>{showEScriptModal.frequency || "TDS (3x Daily)"}</p>
                    </div>
                    <div>
                      <p style={{ fontSize: "11px", color: "#64748b", margin: "0 0 2px 0", textTransform: "uppercase" }}>Duration</p>
                      <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--b900)", margin: 0 }}>{showEScriptModal.duration || "1 Week"}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* SIGNATURE BLOCK */}
              <div style={{ display: "flex", justifyContent: "flex-end", borderTop: "1px dashed #cbd5e1", paddingTop: "24px", marginTop: "24px" }}>
                <div style={{ textAlign: "center", width: "220px" }}>
                  <div style={{ borderBottom: "1.5px solid var(--b950)", paddingBottom: "8px", marginBottom: "8px" }}>
                    <span style={{ fontFamily: "var(--sans)", fontSize: "13px", fontWeight: 700, color: "#000", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      E-Signed Authenticated
                    </span>
                  </div>
                  <p style={{ fontSize: "14px", fontWeight: 700, color: "var(--b950)", margin: "0 0 4px 0" }}>Dr. {showEScriptModal.profiles?.full_name}</p>
                  <p style={{ fontSize: "12px", color: "#64748b", margin: 0 }}>Registered Medical Practitioner</p>
                </div>
              </div>

            </div>

            {/* Action Buttons */}
            <div className="pd-modal-actions" style={{ marginTop: "20px" }}>
              <button type="button" className="pd-btn-cancel" onClick={() => setShowEScriptModal(null)}>Close</button>
              <button type="button" className="pd-btn-submit" onClick={() => window.print()}>🖨️ Save as PDF</button>
            </div>
          </div>
        </div>
      )}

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
              {/* No cancel button! They must agree to continue */}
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