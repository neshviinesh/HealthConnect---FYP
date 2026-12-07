import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function PendingApproval() {
  const { logout, refreshProfile, profile } = useAuth();
  const navigate = useNavigate();
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    await refreshProfile(); // Re-fetches the profile from Supabase
    setRefreshing(false);
    
    // If the admin approved them while they were on this page, the next render 
    // or navigation will naturally push them to the dashboard via your RoleRoute.
    // Let's force a hard reload to the dashboard route to trigger the check.
    navigate("/dashboard/doctor");
  }

  async function handleSignOut() {
    await logout();
    navigate("/");
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=DM+Sans:wght@300;400;500;600&display=swap');

        .pa-root {
          font-family: 'DM Sans', sans-serif;
          min-height: calc(100vh - 72px);
          background: #f0f4ff;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 40px 16px;
          position: relative;
          overflow: hidden;
        }

        .pa-root::before {
          content: '';
          position: absolute;
          top: -120px; right: -120px;
          width: 420px; height: 420px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(43,108,176,0.13) 0%, transparent 70%);
          pointer-events: none;
        }

        .pa-root::after {
          content: '';
          position: absolute;
          bottom: -100px; left: -100px;
          width: 360px; height: 360px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(229,62,62,0.08) 0%, transparent 70%);
          pointer-events: none;
        }

        .pa-card {
          width: 100%;
          max-width: 460px;
          background: #fff;
          border-radius: 24px;
          border: 1px solid #c3d4f0;
          overflow: hidden;
          box-shadow: 0 24px 60px -12px rgba(26,54,93,0.14);
          animation: fadeUp 0.5s ease both;
          position: relative;
          z-index: 1;
          text-align: center;
          padding: 40px 32px;
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(22px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .pa-icon-wrap {
          width: 80px;
          height: 80px;
          margin: 0 auto 24px;
          background: #eef4ff;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 4px solid #fff;
          box-shadow: 0 0 0 1px #c3d4f0, 0 8px 16px rgba(43,108,176,0.1);
          color: #2b6cb0;
        }

        .pa-title {
          font-family: 'Instrument Serif', serif;
          font-size: 32px;
          font-weight: 400;
          color: #1a365d;
          margin: 0 0 12px;
          line-height: 1.1;
        }

        .pa-title em {
          font-style: italic;
          color: #2b6cb0;
        }

        .pa-desc {
          font-size: 15px;
          color: #4a6080;
          line-height: 1.6;
          margin: 0 0 24px;
        }

        .pa-status-box {
          background: #fff8f1;
          border: 1px solid #feebc8;
          border-radius: 12px;
          padding: 16px;
          margin-bottom: 32px;
          display: flex;
          align-items: center;
          gap: 12px;
          text-align: left;
        }

        .pa-status-icon {
          color: #dd6b20;
          flex-shrink: 0;
          animation: pulse 2s infinite;
        }

        @keyframes pulse {
          0% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.1); opacity: 0.7; }
          100% { transform: scale(1); opacity: 1; }
        }

        .pa-status-text {
          font-size: 13.5px;
          color: #9c4221;
          font-weight: 500;
          line-height: 1.4;
        }

        .pa-actions {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .pa-btn-primary {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          background: #2b6cb0;
          color: #fff;
          border: none;
          border-radius: 12px;
          padding: 14px 16px;
          font-size: 15px;
          font-weight: 600;
          font-family: 'DM Sans', sans-serif;
          cursor: pointer;
          transition: background 0.2s, transform 0.1s;
        }

        .pa-btn-primary:hover:not(:disabled) { background: #1a365d; transform: translateY(-1px); }
        .pa-btn-primary:active:not(:disabled) { transform: translateY(0); }
        .pa-btn-primary:disabled { opacity: 0.7; cursor: not-allowed; }

        .pa-btn-secondary {
          width: 100%;
          background: transparent;
          color: #7a9abf;
          border: none;
          padding: 12px;
          font-size: 14px;
          font-weight: 600;
          font-family: 'DM Sans', sans-serif;
          cursor: pointer;
          transition: color 0.2s;
        }

        .pa-btn-secondary:hover { color: #1a365d; text-decoration: underline; }

        .pa-spinner {
          width: 16px; height: 16px;
          border: 2px solid rgba(255,255,255,0.4);
          border-top-color: #fff; border-radius: 50%;
          animation: spin 0.7s linear infinite; flex-shrink: 0;
        }

        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      <div className="pa-root">
        <div className="pa-card">
          <div className="pa-icon-wrap">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/>
              <line x1="3" y1="10" x2="21" y2="10"/>
              <circle cx="12" cy="15" r="2"/>
            </svg>
          </div>

          <h1 className="pa-title">Account <em>Pending</em></h1>
          
          <p className="pa-desc">
            Welcome, Dr. {profile?.full_name?.split(' ')[0] || 'Doctor'}! Thank you for registering with us. 
            To ensure patient safety, our admin team must manually verify your medical license before granting access to the dashboard.
          </p>

          <div className="pa-status-box">
            <div className="pa-status-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
              </svg>
            </div>
            <div className="pa-status-text">
              Status: Under Review. <br/>
              This process usually takes 1-24 hours.
            </div>
          </div>

          <div className="pa-actions">
            <button 
              className="pa-btn-primary" 
              onClick={handleRefresh} 
              disabled={refreshing}
            >
              {refreshing ? (
                <><span className="pa-spinner" /> Checking...</>
              ) : (
                <>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="23 4 23 10 17 10"/>
                    <polyline points="1 20 1 14 7 14"/>
                    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
                  </svg>
                  Refresh Status
                </>
              )}
            </button>
            
            <button className="pa-btn-secondary" onClick={handleSignOut}>
              Sign out for now
            </button>
          </div>
        </div>
      </div>
    </>
  );
}