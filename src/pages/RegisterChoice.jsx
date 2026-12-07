import { Link } from "react-router-dom";

export default function RegisterChoice() {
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
        }

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        /* ── CENTERED LAYOUT ── */
        .r-layout {
          display: flex; min-height: 100vh;
          font-family: var(--sans); 
          background: var(--b50);
          align-items: center; 
          justify-content: center;
          position: relative;
          overflow: hidden;
        }

        /* Subtle animated background blobs */
        .r-blob {
          position: absolute; border-radius: 50%; filter: blur(80px); opacity: 0.4; pointer-events: none;
          animation: blobDrift 10s ease-in-out infinite alternate;
        }
        .r-blob-1 { width: 500px; height: 500px; background: var(--b200); top: -150px; right: -100px; }
        .r-blob-2 { width: 400px; height: 400px; background: var(--b300); bottom: -100px; left: -100px; animation-delay: -5s; }
        
        @keyframes blobDrift {
          from { transform: translate(0,0) scale(1); }
          to   { transform: translate(30px, 40px) scale(1.05); }
        }

        .r-form-wrap {
          width: 100%; max-width: 750px; 
          padding: 40px 20px;
          animation: fadeUp 0.5s var(--ease) both;
          position: relative; z-index: 10;
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* Header (Centered) */
        .r-header { 
          margin-bottom: 40px; 
          display: flex; 
          flex-direction: column; 
          align-items: center; 
          text-align: center;
        }
        .r-badge {
          display: inline-flex; align-items: center; gap: 6px;
          background: var(--white); border: 1px solid var(--b200);
          color: var(--b700); font-size: 11px; font-weight: 700; letter-spacing: 0.1em;
          text-transform: uppercase; padding: 5px 12px; border-radius: 50px;
          margin-bottom: 16px;
          box-shadow: 0 4px 12px rgba(14,165,233,0.05);
        }
        .r-badge-dot { width: 6px; height: 6px; background: var(--b500); border-radius: 50%; }
        .r-h1 {
          font-family: var(--serif); font-size: 46px; font-weight: 400;
          color: var(--b950); letter-spacing: -0.02em; line-height: 1.1; margin-bottom: 12px;
        }
        .r-h1 em { font-style: italic; color: var(--b600); }
        .r-sub { font-size: 16px; color: #64748b; line-height: 1.5; max-width: 380px; }

        /* Options */
        .r-options {
          display: flex; flex-direction: column; gap: 16px;
        }

        .r-option {
          display: flex; align-items: center; gap: 20px;
          padding: 24px; border-radius: 20px;
          border: 1.5px solid var(--b200); background: var(--white);
          text-decoration: none; transition: all 0.3s var(--ease);
          box-shadow: 0 4px 12px rgba(8,47,73,0.02);
        }

        .r-option:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 32px -8px rgba(3, 105, 161, 0.15);
          border-color: var(--b400); 
        }

        .r-opt-icon {
          width: 64px; height: 64px; border-radius: 16px;
          display: flex; align-items: center; justify-content: center;
          font-size: 32px; background: var(--b50);
          box-shadow: 0 4px 12px rgba(0,0,0,0.05);
          border: 1px solid var(--b100);
          transition: transform 0.3s var(--ease);
        }

        .r-option:hover .r-opt-icon {
          transform: scale(1.08);
          background: var(--white);
          border-color: var(--b200);
        }

        .r-opt-text { flex: 1; text-align: left; }
        .r-opt-title { 
          font-size: 18px; font-weight: 700; color: var(--b950); 
          margin: 0 0 4px 0; letter-spacing: -0.01em;
        }
        .r-opt-desc { 
          font-size: 14px; color: #64748b; margin: 0; line-height: 1.4; 
        }

        .r-opt-arrow { 
          color: var(--b400); transition: transform 0.2s, color 0.2s; 
        }
        .r-option:hover .r-opt-arrow { 
          transform: translateX(4px); color: var(--b600); 
        }

        /* Divider & Footer */
        .r-divider {
          display: flex; align-items: center; gap: 12px;
          margin: 32px 0 24px;
        }
        .r-divider-line { flex: 1; height: 1px; background: var(--b200); }
        .r-divider-text { font-size: 13px; color: #94a3b8; font-weight: 500; }

        .r-footer {
          text-align: center;
          font-size: 14.5px; color: #64748b;
        }
        .r-footer a {
          color: var(--b700); font-weight: 700; text-decoration: none; transition: 0.2s;
        }
        .r-footer a:hover { color: var(--b900); text-decoration: underline; }
      `}</style>

      <div className="r-layout">
        
        {/* Background Blobs */}
        <div className="r-blob r-blob-1" />
        <div className="r-blob r-blob-2" />

        <div className="r-form-wrap">
          <div className="r-header">
            <div className="r-badge">
              <span className="r-badge-dot" />
              Get Started
            </div>
            <h1 className="r-h1">Join Our <em>Network</em></h1>
            <p className="r-sub">Choose your account type to create your profile.</p>
          </div>

          <div className="r-options">
            {/* Patient Option */}
            <Link to="/register/patient" className="r-option">
              <div className="r-opt-icon">🧑‍⚕️</div>
              <div className="r-opt-text">
                <p className="r-opt-title">Register as Patient</p>
                <p className="r-opt-desc">Book appointments, manage records, and connect with doctors.</p>
              </div>
              <svg className="r-opt-arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12"/>
                <polyline points="12 5 19 12 12 19"/>
              </svg>
            </Link>

            {/* Doctor Option */}
            <Link to="/register/doctor" className="r-option">
              <div className="r-opt-icon">👨‍⚕️</div>
              <div className="r-opt-text">
                <p className="r-opt-title">Register as Doctor</p>
                <p className="r-opt-desc">Create your professional profile and manage your clinic.</p>
              </div>
              <svg className="r-opt-arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12"/>
                <polyline points="12 5 19 12 12 19"/>
              </svg>
            </Link>
          </div>

          <div className="r-divider">
            <div className="r-divider-line" />
            <span className="r-divider-text">Already have an account?</span>
            <div className="r-divider-line" />
          </div>

          <div className="r-footer">
            <Link to="/login">Sign in instead</Link>
          </div>

        </div>
      </div>
    </>
  );
}