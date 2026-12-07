import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { Activity, Stethoscope, Sparkles } from "lucide-react"; 

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  
  // Grab the success message if they were redirected from the email verification
  const successMessage = location.state?.verifiedMsg;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setLoading(false);
      setErrorMsg(error.message);
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;

    if (userId) {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .single();

      setLoading(false);

      if (profileError) {
        setErrorMsg(profileError.message);
        return;
      }

      // Route users based on their specific role
      if (profile.role === "admin") {
        navigate("/dashboard/admin");
      } else if (profile.role === "doctor") {
        navigate("/dashboard/doctor");
      } else {
        navigate("/dashboard/patient");
      }
    } else {
      setLoading(false);
      navigate("/");
    }
  }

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
          --spring: cubic-bezier(0.34, 1.56, 0.64, 1);
          --radius-md: 14px;
          --radius-lg: 20px;
        }

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        /* ── LAYOUT ── */
        .r-layout {
          display: flex; min-height: 100vh;
          font-family: var(--sans); background: var(--white);
        }

        /* ── FORM SIDE (Left Panel) ── */
        .r-form-side {
          flex: 1; display: flex; align-items: flex-start; 
          justify-content: flex-start; 
          padding: 12vh 40px 60px 80px; 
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

        /* ── BRAND SIDE (Right Panel) ── */
        .r-brand-side {
          flex: 0 0 45%;
          position: relative; overflow: hidden;
          background: #f8fafc;
          border-left: 1px solid #f1f5f9;
          display: flex; align-items: center; justify-content: center;
        }

        /* The New Background Image */
        .r-side-img {
          position: absolute; inset: 0;
          width: 100%; height: 100%;
          object-fit: cover;
          z-index: 0;
        }

        /* Huge Background Watermark Icon */
        .r-watermark-icon {
          position: absolute;
          bottom: -15%;
          right: -10%;
          width: 480px;
          height: 480px;
          color: var(--b900);
          opacity: 0.04; 
          transform: rotate(-15deg);
          pointer-events: none;
          z-index: 1;
        }

        /* Content Wrapper inside Right Side */
        .r-brand-content {
          position: relative; z-index: 2;
          display: flex; flex-direction: column; align-items: center; gap: 36px;
        }

        /* Floating Top Badge */
        .r-floating-badge {
          display: inline-flex; align-items: center; gap: 8px;
          background: rgba(255, 255, 255, 0.6);
          border: 1px solid rgba(255, 255, 255, 0.8);
          backdrop-filter: blur(12px);
          color: var(--b700);
          padding: 8px 18px;
          border-radius: 100px;
          font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
          animation: floatBadge 4s ease-in-out infinite alternate;
          box-shadow: 0 8px 24px rgba(0,0,0,0.04);
        }
        @keyframes floatBadge {
          from { transform: translateY(0px); }
          to   { transform: translateY(-8px); }
        }

        /* The Massive Logo */
        .r-big-brand {
          display: flex; flex-direction: column; align-items: center; gap: 24px;
          text-decoration: none; text-align: center;
          transition: transform 0.4s var(--spring);
        }
        .r-big-brand:hover { transform: translateY(-4px) scale(1.02); }

        .r-big-mark {
          position: relative; width: 110px; height: 110px; flex-shrink: 0;
        }

        .r-big-ring {
          position: absolute; inset: 0; border-radius: 32px;
          background: linear-gradient(135deg, var(--b700), var(--b500));
          box-shadow: 0 16px 40px rgba(3, 105, 161, 0.30), inset 0 2px 0 rgba(255,255,255,0.15);
          display: flex; align-items: center; justify-content: center;
          transition: transform 0.5s var(--spring), box-shadow 0.4s ease;
        }
        .r-big-brand:hover .r-big-ring {
          transform: rotate(-8deg) scale(1.08);
          box-shadow: 0 24px 56px rgba(3, 105, 161, 0.40);
        }

        .r-big-pulse {
          position: absolute; inset: -8px; border-radius: 40px;
          border: 2px solid var(--b400); opacity: 0; transform: scale(0.92);
          transition: all 0.4s var(--ease);
        }
        .r-big-brand:hover .r-big-pulse { opacity: 0.5; transform: scale(1.08); }

        .r-big-wordmark { display: flex; flex-direction: column; line-height: 1; gap: 8px; }
        
        .r-big-top {
          font-family: var(--serif); font-size: 58px; font-weight: 700;
          color: var(--b950); letter-spacing: -0.04em; line-height: 1;
          text-shadow: 0 12px 32px rgba(8,47,73,0.05);
        }
        .r-big-top em { font-style: italic; font-weight: 600; color: var(--b600); }
        
        .r-big-sub {
          font-size: 16px; font-weight: 700; text-transform: uppercase;
          letter-spacing: 0.25em; color: var(--b500); opacity: 0.9;
        }

        /* Tagline below logo */
        .r-tagline {
          text-align: center;
          color: #475569; 
          font-size: 16.5px;
          line-height: 1.6;
          font-weight: 500;
          max-width: 320px;
        }
        .r-tagline strong { color: var(--b950); font-weight: 800; }

        /* Header */
        .r-header { margin-bottom: 32px; }
        .r-badge {
          display: inline-flex; align-items: center; gap: 6px;
          background: var(--b50); border: 1px solid var(--b200);
          color: var(--b700); font-size: 11px; font-weight: 700; letter-spacing: 0.1em;
          text-transform: uppercase; padding: 5px 12px; border-radius: 50px;
          margin-bottom: 14px;
        }
        .r-badge-dot { width: 6px; height: 6px; background: var(--b500); border-radius: 50%; }
        .r-h1 {
          font-family: var(--serif); font-size: 46px; font-weight: 400;
          color: var(--b950); letter-spacing: -0.02em; line-height: 1.1; margin-bottom: 8px;
        }
        .r-h1 em { font-style: italic; color: var(--b600); }
        .r-sub { font-size: 15px; color: #64748b; line-height: 1.5; }

        /* Banners */
        .r-error {
          display: flex; align-items: flex-start; gap: 10px;
          background: #fef2f2; border: 1px solid #fecaca;
          border-radius: var(--radius-md); padding: 14px 16px;
          margin-bottom: 24px; font-size: 14px; color: #b91c1c; line-height: 1.4;
        }
        .r-error svg { flex-shrink: 0; margin-top: 1px; }

        .r-success {
          display: flex; align-items: center; gap: 10px;
          background: #d1fae5; border: 1px solid #a7f3d0;
          border-radius: var(--radius-md); padding: 14px 16px;
          margin-bottom: 24px; font-size: 14px; color: #065f46; line-height: 1.4;
        }
        .r-success svg { flex-shrink: 0; }

        /* Fields */
        .r-fields { display: flex; flex-direction: column; gap: 20px; }
        .r-field { display: flex; flex-direction: column; gap: 6px; }
        .r-label {
          font-size: 13.5px; font-weight: 600; color: var(--b950);
          display: block;
        }
        
        /* Input wrapper */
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
          padding: 14px 16px 14px 42px;
          font-size: 15px; font-family: var(--sans); color: var(--b950);
        }
        .r-input::placeholder { color: #94a3b8; }

        .r-eye {
          position: absolute; right: 0; top: 0; bottom: 0;
          display: flex; align-items: center; padding: 0 14px;
          background: none; border: none; cursor: pointer; color: #94a3b8;
          border-radius: 0 var(--radius-md) var(--radius-md) 0;
          transition: color 0.2s;
        }
        .r-eye:hover { color: var(--b600); }

        /* Submit button */
        .r-submit {
          display: flex; width: 100%; justify-content: center; align-items: center; gap: 10px;
          background: var(--b800); color: var(--white);
          border: none; border-radius: 50px;
          padding: 17px 32px; font-size: 16px; font-weight: 600; font-family: var(--sans);
          margin-top: 12px; cursor: pointer;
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

        /* Divider */
        .r-divider {
          display: flex; align-items: center; gap: 12px;
          margin: 32px 0 24px;
        }
        .r-divider-line { flex: 1; height: 1px; background: var(--b100); }
        .r-divider-text { font-size: 13px; color: #94a3b8; font-weight: 500; }

        /* Footer */
        .r-footer {
          text-align: center;
          font-size: 14.5px; color: #64748b;
        }
        .r-footer a {
          color: var(--b700); font-weight: 700; text-decoration: none; transition: 0.2s;
        }
        .r-footer a:hover { color: var(--b900); text-decoration: underline; }

        /* Responsive */
        @media (max-width: 900px) {
          .r-layout { flex-direction: column; }
          .r-brand-side { display: none; }
          .r-form-side { padding: 40px 20px; justify-content: center; } 
        }
      `}</style>

      <div className="r-layout">
        
        {/* ─── FORM SIDE (Left Panel) ─── */}
        <div className="r-form-side">
          <div className="r-form-wrap">

            <div className="r-header">
              <div className="r-badge">
                <span className="r-badge-dot" />
                Secure Login
              </div>
              <h1 className="r-h1">Welcome <em>Back</em></h1>
              <p className="r-sub">Enter your credentials to securely access your dashboard.</p>
            </div>

            {/* SUCCESS BANNER */}
            {successMessage && (
              <div className="r-success">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                {successMessage}
              </div>
            )}

            {/* ERROR BANNER */}
            {errorMsg && (
              <div className="r-error">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="r-fields">
                
                <div className="r-field">
                  <label className="r-label">Email Address</label>
                  <div className="r-input-box">
                    <span className="r-input-icon">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                    </span>
                    <input
                      type="email"
                      className="r-input"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="r-field">
                  <label className="r-label">Password</label>
                  <div className="r-input-box">
                    <span className="r-input-icon">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
                    </span>
                    <input
                      type={showPassword ? "text" : "password"}
                      className="r-input"
                      style={{ paddingRight: 48 }}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="r-eye"
                      onClick={() => setShowPassword((v) => !v)}
                      tabIndex={-1}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      )}
                    </button>
                  </div>
                </div>

              </div>

              <button type="submit" disabled={loading} className="r-submit">
                {loading ? (
                  <>
                    <span className="r-spinner" />
                    Signing in…
                  </>
                ) : (
                  <>
                    Sign In
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12"/>
                      <polyline points="12 5 19 12 12 19"/>
                    </svg>
                  </>
                )}
              </button>

              <div className="r-divider">
                <div className="r-divider-line" />
                <span className="r-divider-text">New here?</span>
                <div className="r-divider-line" />
              </div>

              <div className="r-footer">
                Don't have an account? <Link to="/register">Create one</Link>
              </div>

            </form>
          </div>
        </div>

        {/* ─── BRAND SIDE (Right Panel - Image Background + Logo) ─── */}
        <div className="r-brand-side">
          {/* Your Custom Unsplash Image as Background */}
          <img 
            src="https://images.unsplash.com/photo-1628372095387-017d1099fc19?w=1200&auto=format&fit=crop&q=80"
            alt="Hospital corridor background" 
            className="r-side-img" 
          />

          {/* 🔥 ADD THIS ONE LINE: A subtle dark blue overlay so the logo ALWAYS pops 🔥 */}
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(160, 229, 241, 0.68)', zIndex: 1 }} />
          
          {/* Huge Stethoscope Watermark */}
          <Stethoscope className="r-watermark-icon" strokeWidth={1} />
          
          <div className="r-brand-content">
            
            {/* Floating Top Badge */}
            <div className="r-floating-badge">
              <Sparkles size={14} />
              <span>Your Health, Elevated</span>
            </div>

            {/* Massive Logo */}
            <Link to="/" className="r-big-brand">
              <div className="r-big-mark">
                <div className="r-big-pulse" />
                <div className="r-big-ring">
                  <Activity size={52} color="white" strokeWidth={2.5} />
                </div>
              </div>
              <div className="r-big-wordmark">
                <div className="r-big-top">Health<em>Connect</em></div>
                <div className="r-big-sub">Medical Platform</div>
              </div>
            </Link>

            {/* Elegant Tagline */}
            <div className="r-tagline">
              <p>Seamlessly connecting patients with <strong>world-class care</strong>, right at your fingertips.</p>
            </div>

          </div>
        </div>

      </div>
    </>
  );
}