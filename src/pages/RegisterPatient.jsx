import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

export function validateIC(ic) {
  const pattern = /^\d{6}-\d{2}-\d{4}$/;
  if (!pattern.test(ic)) return "IC must follow format XXXXXX-XX-XXXX (e.g., 010203-10-1234).";
  const dob = ic.slice(0, 6);
  const mm = parseInt(dob.slice(2, 4), 10);
  const dd = parseInt(dob.slice(4, 6), 10);
  if (mm < 1 || mm > 12) return "Invalid IC: month must be 01–12.";
  if (dd < 1 || dd > 31) return "Invalid IC: day must be 01–31.";
  const thirtyDayMonths = [4, 6, 9, 11];
  if (thirtyDayMonths.includes(mm) && dd > 30) return "Invalid IC: this month has only 30 days.";
  if (mm === 2 && dd > 29) return "Invalid IC: February day must be 01–29.";
  return null;
}

export function normalizeMYPhone(input) {
  const raw = input.trim();
  let cleaned = raw.replace(/[\s-]/g, "");
  if (!/^\+?\d+$/.test(cleaned)) return { error: "Phone number can only contain digits, spaces, hyphens, and optional +60." };
  if (cleaned.startsWith("+60")) cleaned = "0" + cleaned.slice(3);
  else if (cleaned.startsWith("60")) cleaned = "0" + cleaned.slice(2);
  if (!cleaned.startsWith("0")) return { error: "Phone must start with 01... (or +60 / 60 prefix)." };
  if (!cleaned.startsWith("01")) return { error: "Phone must be a Malaysian mobile number starting with 01..." };
  const len = cleaned.length;
  if (cleaned.startsWith("011")) {
    if (len !== 11) return { error: "Invalid phone. 011 numbers must be 11 digits (e.g., 01123456789)." };
  } else {
    if (len !== 10) return { error: "Invalid phone. Must be 10 digits (e.g., 0123456789)." };
  }
  const e164 = "+60" + cleaned.slice(1);
  return { value: e164 };
}

export default function RegisterPatient() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [icNumber, setIcNumber] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreeTnC, setAgreeTnC] = useState(false); // <--- New State
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const fieldsDone = [
    fullName.trim().length > 0,
    icNumber.length === 14,
    age.toString().trim().length > 0,
    gender !== "",
    phone.trim().length > 0,
    email.trim().length > 0,
    password.length > 0,
    confirmPassword.length > 0 && confirmPassword === password,
    agreeTnC // <--- Added to progress calculation
  ].filter(Boolean).length;

  const progress = Math.round((fieldsDone / 9) * 100); // <--- Now out of 9

  async function handleRegister(e) {
    e.preventDefault();
    setErrorMsg("");

    if (!fullName || !icNumber || !age || !gender || !phone || !email || !password || !confirmPassword) {
      setErrorMsg("All fields are required."); return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match."); return;
    }
    if (!agreeTnC) {
      setErrorMsg("You must agree to the Terms & Conditions and Privacy Policy to register."); return;
    }

    const icError = validateIC(icNumber);
    if (icError) { setErrorMsg(icError); return; }
    const phoneResult = normalizeMYPhone(phone);
    if (phoneResult.error) { setErrorMsg(phoneResult.error); return; }

    const phoneE164 = phoneResult.value;
    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          role: "patient",
          full_name: fullName.trim(),
          ic_number: icNumber,
          age: parseInt(age, 10),
          gender: gender,
          phone_number: phoneE164
        },
        emailRedirectTo: `${window.location.origin}/auth/callback`
      }
    });

    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    const userId = data?.user?.id;
    if (!userId) {
      setErrorMsg("Registration succeeded, but user ID was not returned.");
      return;
    }

    if (!data.session) {
      navigate("/register-success", { state: { email } });
    } else {
      navigate("/dashboard");
    }
  }

  const steps = [
    { label: "Personal", icon: "👤", done: fieldsDone >= 4 },
    { label: "Contact", icon: "📞", done: fieldsDone >= 6 },
    { label: "Security", icon: "🔒", done: fieldsDone >= 9 }, // <--- Updates to 9
  ];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');

        :root {
          --b950: #082f49;
          --b900: #0c4a6e;
          --b800: #075985;
          --b700: #0369a1;
          --b600: #0284c7;
          --b500: #0ea5e9;
          --b400: #38bdf8;
          --b300: #7dd3fc;
          --b200: #bae6fd;
          --b100: #e0f2fe;
          --b50:  #f0f9ff;
          --white: #ffffff;
          --sans: 'DM Sans', sans-serif;
          --serif: 'Fraunces', serif;
          --ease: cubic-bezier(0.16, 1, 0.3, 1);
          --radius-md: 14px;
          --radius-lg: 20px;
        }

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        /* ── LAYOUT ── */
        .r-layout {
          display: flex; min-height: 100vh;
          font-family: var(--sans); background: var(--white);
        }

        /* ── LEFT PANEL (Full Bleed Image) ── */
        .r-left {
          flex: 0 0 45%;
          position: relative; overflow: hidden;
          background: var(--b950);
        }
        
        .r-left-img {
          position: absolute; inset: 0;
          width: 100%; height: 100%;
          object-fit: cover;
          z-index: 0;
          opacity: 0.9;
        }

        /* ── RIGHT PANEL ── */
        .r-right {
          flex: 1; display: flex; align-items: flex-start;
          justify-content: flex-start;
          padding: 60px 40px 60px 80px; 
          overflow-y: auto; background: var(--white);
        }

        .r-form-wrap {
          width: 100%; max-width: 100%; 
          animation: fadeUp 0.5s var(--ease) both;
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* Header */
        .r-header { margin-bottom: 28px; }
        .r-h1 {
          font-family: var(--serif); font-size: 46px; font-weight: 400;
          color: var(--b950); letter-spacing: -0.02em; line-height: 1.1; margin-bottom: 8px;
        }
        .r-h1 em { font-style: italic; color: var(--b600); }
        .r-sub { font-size: 15px; color: #64748b; line-height: 1.5; }

        /* Step indicators */
        .r-steps {
          display: flex; align-items: center; gap: 0;
          margin-bottom: 28px; padding: 16px 20px;
          background: var(--b50); border-radius: var(--radius-lg);
          border: 1px solid var(--b100);
        }
        .r-step { display: flex; flex-direction: column; align-items: center; gap: 5px; flex: 1; }
        .r-step-circle {
          width: 32px; height: 32px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: 14px; transition: all 0.3s var(--ease);
          border: 2px solid var(--b200); background: var(--white); color: var(--b300);
        }
        .r-step.done .r-step-circle {
          background: var(--b800); border-color: var(--b800); color: var(--white);
          font-size: 12px;
        }
        .r-step-lbl { font-size: 11px; font-weight: 600; color: var(--b400); letter-spacing: 0.04em; }
        .r-step.done .r-step-lbl { color: var(--b700); }
        .r-step-connector { flex: 1; height: 2px; background: var(--b100); border-radius: 2px; max-width: 40px; }
        .r-step-connector.done { background: var(--b500); }

        /* Progress */
        .r-progress-wrap { margin-bottom: 28px; }
        .r-progress-top {
          display: flex; justify-content: space-between; align-items: baseline;
          margin-bottom: 8px;
        }
        .r-progress-label { font-size: 12px; font-weight: 700; color: var(--b800); letter-spacing: 0.06em; text-transform: uppercase; }
        .r-progress-pct {
          font-size: 22px; font-weight: 700; color: var(--b600);
          font-feature-settings: 'tnum'; line-height: 1;
        }
        .r-progress-track {
          height: 8px; background: var(--b100); border-radius: 50px; overflow: hidden;
        }
        .r-progress-fill {
          height: 100%; border-radius: 50px;
          background: linear-gradient(90deg, var(--b600), var(--b400));
          transition: width 0.5s var(--ease);
          position: relative;
        }
        .r-progress-fill::after {
          content: ''; position: absolute; right: 0; top: 50%;
          transform: translateY(-50%);
          width: 12px; height: 12px; border-radius: 50%;
          background: var(--b400); border: 2px solid var(--white);
          box-shadow: 0 0 0 2px var(--b400);
          opacity: ${progress > 0 ? 1 : 0};
        }

        /* Error */
        .r-error {
          display: flex; align-items: flex-start; gap: 10px;
          background: #fef2f2; border: 1px solid #fecaca;
          border-radius: var(--radius-md); padding: 14px 16px;
          margin-bottom: 24px; font-size: 14px; color: #b91c1c; line-height: 1.4;
        }
        .r-error svg { flex-shrink: 0; margin-top: 1px; }

        /* Section label */
        .r-section {
          display: flex; align-items: center; gap: 10px;
          margin: 28px 0 16px;
        }
        .r-section-icon {
          width: 28px; height: 28px; background: var(--b50);
          border: 1px solid var(--b200); border-radius: 8px;
          display: flex; align-items: center; justify-content: center; font-size: 13px;
        }
        .r-section-text {
          font-size: 11px; font-weight: 700; letter-spacing: 0.12em;
          text-transform: uppercase; color: var(--b700);
        }
        .r-section-line { flex: 1; height: 1px; background: var(--b100); }

        /* Fields */
        .r-fields { display: flex; flex-direction: column; gap: 14px; }
        .r-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .r-field { display: flex; flex-direction: column; gap: 5px; }
        .r-label {
          font-size: 13px; font-weight: 600; color: var(--b950);
          display: flex; align-items: center; gap: 6px;
        }
        .r-required { color: var(--b500); font-size: 11px; }
        
        /* Input wrapper with floating label feel */
        .r-input-box {
          position: relative; border-radius: var(--radius-md);
          border: 1.5px solid #e2e8f0; background: #f8fafc;
          transition: border-color 0.2s, background 0.2s, box-shadow 0.2s;
          display: flex; align-items: center;
        }
        .r-input-box:focus-within {
          border-color: var(--b400); background: var(--white);
          box-shadow: 0 0 0 4px rgba(14,165,233,0.1);
        }
        .r-input-box:focus-within .r-input-icon { color: var(--b600); }

        .r-input-icon {
          position: absolute; left: 14px; color: #94a3b8;
          display: flex; align-items: center; pointer-events: none;
          transition: color 0.2s;
        }

        .r-input {
          width: 100%; border: none; background: transparent; outline: none;
          padding: 13px 16px 13px 42px;
          font-size: 15px; font-family: var(--sans); color: var(--b950);
        }
        .r-input.no-icon { padding-left: 16px; }
        .r-input::placeholder { color: #94a3b8; }
        
        select.r-input { cursor: pointer; appearance: none; padding-right: 36px; }

        .r-input-suffix {
          position: absolute; right: 12px; display: flex; align-items: center;
          color: #94a3b8; pointer-events: none;
        }

        .r-eye {
          position: absolute; right: 0; top: 0; bottom: 0;
          display: flex; align-items: center; padding: 0 14px;
          background: none; border: none; cursor: pointer; color: #94a3b8;
          border-radius: 0 var(--radius-md) var(--radius-md) 0;
          transition: color 0.2s;
        }
        .r-eye:hover { color: var(--b600); }

        .r-hint { font-size: 11.5px; color: #94a3b8; display: flex; align-items: center; gap: 4px; }

        /* Password strength */
        .r-pw-strength { display: flex; gap: 4px; margin-top: 6px; }
        .r-pw-bar {
          height: 3px; flex: 1; border-radius: 2px;
          background: #e2e8f0; transition: background 0.3s;
        }

        /* ── Checkbox T&C ── */
        .r-checkbox-wrap {
          display: flex; align-items: flex-start; gap: 12px;
          margin-top: 24px; padding: 12px 16px;
          background: var(--b50); border-radius: var(--radius-md);
          border: 1px dashed var(--b200);
        }
        .r-checkbox {
          appearance: none; width: 20px; height: 20px;
          border: 1.5px solid #cbd5e1; border-radius: 6px;
          background: var(--white); cursor: pointer;
          position: relative; flex-shrink: 0; transition: all 0.2s;
          margin-top: 1px;
        }
        .r-checkbox:checked {
          background: var(--b600); border-color: var(--b600);
        }
        .r-checkbox:checked::after {
          content: ''; position: absolute; left: 6px; top: 2px;
          width: 5px; height: 10px; border: solid var(--white);
          border-width: 0 2px 2px 0; transform: rotate(45deg);
        }
        .r-checkbox:focus-visible { outline: 2px solid var(--b200); outline-offset: 2px; }
        
        .r-checkbox-label {
          font-size: 13.5px; color: #475569; line-height: 1.5; cursor: pointer;
          user-select: none;
        }
        .r-checkbox-link {
          color: var(--b700); font-weight: 600; text-decoration: none; transition: color 0.2s;
        }
        .r-checkbox-link:hover { color: var(--b900); text-decoration: underline; }

        /* Submit button */
        .r-submit {
          display: flex; width: 100%; justify-content: center; align-items: center; gap: 10px;
          background: var(--b800); color: var(--white);
          border: none; border-radius: 50px;
          padding: 17px 32px; font-size: 16px; font-weight: 600; font-family: var(--sans);
          margin-top: 20px; cursor: pointer;
          transition: background 0.2s, transform 0.18s, box-shadow 0.2s;
          box-shadow: 0 8px 24px -4px rgba(7,89,133,0.4);
          position: relative; overflow: hidden;
        }
        .r-submit::before {
          content: ''; position: absolute; inset: 0;
          background: linear-gradient(135deg, transparent 0%, rgba(255,255,255,0.08) 100%);
          pointer-events: none;
        }
        .r-submit:hover:not(:disabled) {
          background: var(--b900); transform: translateY(-2px);
          box-shadow: 0 14px 32px -4px rgba(7,89,133,0.5);
        }
        .r-submit:active:not(:disabled) { transform: translateY(0); }
        .r-submit:disabled { background: #cbd5e1; color: #94a3b8; box-shadow: none; cursor: not-allowed; }

        .r-spinner {
          width: 18px; height: 18px;
          border: 2.5px solid rgba(255,255,255,0.35); border-top-color: var(--white);
          border-radius: 50%; animation: spin 0.7s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* Footer */
        .r-footer {
          text-align: center; margin-top: 24px;
          padding-top: 20px; border-top: 1px solid var(--b100);
          font-size: 14px; color: #64748b;
        }
        .r-footer a {
          color: var(--b700); font-weight: 700; text-decoration: none; transition: 0.2s;
        }
        .r-footer a:hover { color: var(--b900); text-decoration: underline; }

        /* Trust badges */
        .r-trust {
          display: flex; align-items: center; justify-content: center;
          gap: 16px; margin-top: 20px; flex-wrap: wrap;
        }
        .r-trust-item {
          display: flex; align-items: center; gap: 5px;
          font-size: 11.5px; color: #94a3b8; font-weight: 500;
        }
        .r-trust-icon { color: var(--b400); font-size: 13px; }

        /* Responsive */
        @media (max-width: 900px) {
          .r-layout { flex-direction: column; }
          .r-left { display: none; }
          .r-right { padding: 40px 20px; justify-content: center; } 
          .r-row { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="r-layout">

        {/* ─── LEFT PANEL (Full Bleed Image) ─── */}
        <div className="r-left">
          <img 
            src="https://images.unsplash.com/photo-1550831107-1553da8c8464?w=1200&q=80&auto=format&fit=crop" 
            alt="Modern clinic environment" 
            className="r-left-img" 
          />
        </div>

        {/* ─── RIGHT PANEL ─── */}
        <div className="r-right">
          <div className="r-form-wrap">

            <div className="r-header">
              <h1 className="r-h1">Create Your<em> Patient Account</em></h1>
              <p className="r-sub">Join thousands accessing world-class care — quick, secure, and free.</p>
            </div>

            {/* Step indicators */}
            <div className="r-steps">
              {steps.map((step, i) => (
                <div style={{ display: "contents" }} key={step.label}>
                  <div className={`r-step ${step.done ? "done" : ""}`}>
                    <div className="r-step-circle">
                      {step.done ? (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      ) : (
                        <span style={{ fontSize: 14 }}>{step.icon}</span>
                      )}
                    </div>
                    <span className="r-step-lbl">{step.label}</span>
                  </div>
                  {i < steps.length - 1 && (
                    <div className={`r-step-connector ${step.done ? "done" : ""}`} />
                  )}
                </div>
              ))}
            </div>

            {/* Progress bar */}
            <div className="r-progress-wrap">
              <div className="r-progress-top">
                <span className="r-progress-label">Profile setup</span>
                <span className="r-progress-pct">{progress}%</span>
              </div>
              <div className="r-progress-track">
                <div className="r-progress-fill" style={{ width: `${progress}%` }} />
              </div>
            </div>

            {/* Error */}
            {errorMsg && (
              <div className="r-error">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleRegister}>

              {/* PERSONAL */}
              <div className="r-section">
                <div className="r-section-icon">👤</div>
                <span className="r-section-text">Personal Information</span>
                <div className="r-section-line" />
              </div>

              <div className="r-fields">
                <div className="r-field">
                  <label className="r-label">
                    Full Name <span className="r-required">(as per IC)</span>
                  </label>
                  <div className="r-input-box">
                    <span className="r-input-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                    </span>
                    <input type="text" className="r-input" placeholder="e.g., Ahmad Bin Ali"
                      value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                  </div>
                </div>

                <div className="r-field">
                  <label className="r-label">IC Number <span className="r-required">(NRIC)</span></label>
                  <div className="r-input-box">
                    <span className="r-input-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
                    </span>
                    <input type="text" className="r-input" placeholder="XXXXXX-XX-XXXX"
                      value={icNumber} maxLength={14} required
                      onChange={(e) => {
                        let value = e.target.value.replace(/[^0-9]/g, "");
                        if (value.length > 6) value = value.slice(0, 6) + "-" + value.slice(6);
                        if (value.length > 9) value = value.slice(0, 9) + "-" + value.slice(9);
                        setIcNumber(value);
                      }}
                    />
                    {icNumber.length === 14 && (
                      <span style={{ position: "absolute", right: 14, color: "#22c55e" }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      </span>
                    )}
                  </div>
                  <div className="r-hint">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                    Format: 010203-10-1234
                  </div>
                </div>

                <div className="r-row">
                  <div className="r-field">
                    <label className="r-label">Age</label>
                    <div className="r-input-box">
                      <span className="r-input-icon">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                      </span>
                      <input type="number" min="0" className="r-input" placeholder="e.g., 25"
                        value={age} onChange={(e) => setAge(e.target.value)} required />
                    </div>
                  </div>

                  <div className="r-field">
                    <label className="r-label">Gender</label>
                    <div className="r-input-box">
                      <span className="r-input-icon">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 12l4-4 4 4"/></svg>
                      </span>
                      <select className="r-input" value={gender}
                        onChange={(e) => setGender(e.target.value)} required>
                        <option value="" disabled>Select</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                      </select>
                      <span className="r-input-suffix">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6"/></svg>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* CONTACT */}
              <div className="r-section">
                <div className="r-section-icon">📞</div>
                <span className="r-section-text">Contact Details</span>
                <div className="r-section-line" />
              </div>

              <div className="r-fields">
                <div className="r-field">
                  <label className="r-label">Phone Number</label>
                  <div className="r-input-box">
                    <span className="r-input-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81a19.79 19.79 0 01-3.07-8.65A2 2 0 012 1h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 8.91a16 16 0 006.18 6.18l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/></svg>
                    </span>
                    <input type="tel" className="r-input" placeholder="012-3456789"
                      value={phone} onChange={(e) => setPhone(e.target.value)} required />
                  </div>
                  <div className="r-hint">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                    Malaysian mobile only · +60 or 01x format accepted
                  </div>
                </div>

                <div className="r-field">
                  <label className="r-label">Email Address</label>
                  <div className="r-input-box">
                    <span className="r-input-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                    </span>
                    <input type="email" className="r-input" placeholder="you@example.com"
                      value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                </div>
              </div>

              {/* SECURITY */}
              <div className="r-section">
                <div className="r-section-icon">🔒</div>
                <span className="r-section-text">Security</span>
                <div className="r-section-line" />
              </div>

              <div className="r-fields">
                <div className="r-field">
                  <label className="r-label">Password</label>
                  <div className="r-input-box">
                    <span className="r-input-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
                    </span>
                    <input type={showPassword ? "text" : "password"} className="r-input"
                      style={{ paddingRight: 48 }} placeholder="Create a strong password"
                      value={password} onChange={(e) => setPassword(e.target.value)} required />
                    <button type="button" className="r-eye" onClick={() => setShowPassword(v => !v)} tabIndex={-1}>
                      {showPassword ? (
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                      ) : (
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      )}
                    </button>
                  </div>
                  {/* Password strength bars */}
                  {password.length > 0 && (
                    <div className="r-pw-strength">
                      {[1, 2, 3, 4].map(level => {
                        const strength = Math.min(4, Math.floor(password.length / 3));
                        const colors = ["#ef4444", "#f97316", "#eab308", "#22c55e"];
                        return (
                          <div key={level} className="r-pw-bar" style={{
                            background: level <= strength ? colors[strength - 1] : undefined
                          }} />
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="r-field">
                  <label className="r-label">Confirm Password</label>
                  <div className="r-input-box" style={{
                    borderColor: confirmPassword && confirmPassword !== password ? "#fca5a5" : undefined
                  }}>
                    <span className="r-input-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                    </span>
                    <input type={showConfirm ? "text" : "password"} className="r-input"
                      style={{ paddingRight: 48 }} placeholder="Re-enter your password"
                      value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                    <button type="button" className="r-eye" onClick={() => setShowConfirm(v => !v)} tabIndex={-1}>
                      {showConfirm ? (
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                      ) : (
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      )}
                    </button>
                  </div>
                  {confirmPassword && confirmPassword !== password && (
                    <div className="r-hint" style={{ color: "#ef4444" }}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                      Passwords don't match
                    </div>
                  )}
                  {confirmPassword && confirmPassword === password && password.length > 0 && (
                    <div className="r-hint" style={{ color: "#22c55e" }}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                      Passwords match
                    </div>
                  )}
                </div>
              </div>

              {/* ── T&C CHECKBOX ── */}
              <div className="r-checkbox-wrap">
                <input 
                  type="checkbox" 
                  id="tncCheckbox" 
                  className="r-checkbox" 
                  checked={agreeTnC} 
                  onChange={(e) => setAgreeTnC(e.target.checked)} 
                />
                <label htmlFor="tncCheckbox" className="r-checkbox-label">
                  I have read and agree to the <Link to="/terms" className="r-checkbox-link" target="_blank">Terms & Conditions</Link> and <Link to="/privacy" className="r-checkbox-link" target="_blank">Privacy Policy</Link>.
                </label>
              </div>

              <button type="submit" disabled={loading} className="r-submit">
                {loading ? (
                  <><span className="r-spinner" /> Creating your account…</>
                ) : (
                  <>
                    Create Account
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                  </>
                )}
              </button>

              <div className="r-footer">
                Already have an account? <Link to="/login">Sign in here</Link>
              </div>

            </form>
          </div>
        </div>
      </div>
    </>
  );
}