import { useState, useEffect } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function AdminDashboard() {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  
  // We now fetch ALL doctors and store them here
  const [allDoctors, setAllDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  
  // UI States
  const [activeTab, setActiveTab] = useState("pending"); // "pending" | "verified"
  const [selectedDoctor, setSelectedDoctor] = useState(null);

  useEffect(() => {
    fetchDoctors();
  }, []);

  async function fetchDoctors() {
    setLoading(true);
    // Fetch ALL users who are doctors
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("role", "doctor")
      .order("created_at", { ascending: false }); // Newest first

    if (error) {
      console.error("Error fetching doctors:", error);
    } else {
      setAllDoctors(data || []);
    }
    setLoading(false);
  }

  async function approveDoctor(doctorId) {
    setActionLoading(doctorId);
    
    const { error } = await supabase
      .from("profiles")
      .update({ is_verified: true })
      .eq("id", doctorId);

    setActionLoading(null);

    if (error) {
      alert("Failed to approve doctor: " + error.message);
    } else {
      // Instantly update the local state to move them to the Verified tab
      setAllDoctors((prev) => 
        prev.map((doc) => doc.id === doctorId ? { ...doc, is_verified: true } : doc)
      );
      
      // Close the modal if we approved the doctor we are currently viewing
      if (selectedDoctor?.id === doctorId) {
        setSelectedDoctor(null);
      }
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  // Derived calculations for our dashboard stats
  const pendingDoctors = allDoctors.filter(doc => !doc.is_verified);
  const verifiedDoctors = allDoctors.filter(doc => doc.is_verified);
  
  // Determine which list to show based on the active tab
  const displayedDoctors = activeTab === "pending" ? pendingDoctors : verifiedDoctors;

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

        .admin-root {
          font-family: var(--sans);
          min-height: calc(100vh - 76px); 
          background: #f8fafc; 
          color: #0f172a;
          padding-top: 40px;
          padding-bottom: 80px;
        }

        .admin-container {
          max-width: 1440px;
          width: 96%;
          margin: 0 auto;
          padding: 0 24px;
          animation: fadeUp 0.5s var(--ease) both;
        }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* ── Header ── */
        .admin-header { margin-bottom: 32px; display: flex; justify-content: space-between; align-items: flex-end; }
        .admin-header-left { flex: 1; }
        .admin-badge {
          display: inline-flex; align-items: center; gap: 6px;
          background: var(--b50); border: 1px solid var(--b200);
          color: var(--b700); font-size: 11px; font-weight: 700; letter-spacing: 0.1em;
          text-transform: uppercase; padding: 5px 12px; border-radius: 50px;
          margin-bottom: 12px;
        }
        .admin-badge-dot { width: 6px; height: 6px; background: var(--b500); border-radius: 50%; }
        
        .admin-header h1 { 
          font-family: var(--serif); font-size: 42px; font-weight: 400; 
          color: var(--b950); margin: 0 0 8px 0; letter-spacing: -0.02em;
        }
        .admin-header h1 em { font-style: italic; color: var(--b600); }
        .admin-header p { margin: 0; color: #64748b; font-size: 16px; max-width: 600px; line-height: 1.5; }

        /* ── Metrics Grid ── */
        .metrics-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          margin-bottom: 36px;
        }
        .metric-card {
          background: var(--white);
          border: 1px solid #e2e8f0;
          border-radius: 20px;
          padding: 24px;
          display: flex;
          align-items: center;
          gap: 20px;
          box-shadow: 0 4px 12px rgba(8,47,73,0.03);
          transition: transform 0.2s var(--ease), box-shadow 0.2s var(--ease);
        }
        .metric-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 24px rgba(8,47,73,0.06);
        }
        .metric-icon {
          width: 56px; height: 56px; border-radius: 16px;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
        }
        .metric-icon.blue { background: var(--b50); color: var(--b600); border: 1px solid var(--b200); }
        .metric-icon.green { background: #ecfdf5; color: #10b981; border: 1px solid #a7f3d0; }
        .metric-icon.orange { background: #fffbeb; color: #f59e0b; border: 1px solid #fde68a; }
        
        .metric-info h3 { margin: 0 0 4px 0; font-size: 13.5px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; }
        .metric-info p { margin: 0; font-size: 32px; font-weight: 700; color: var(--b950); line-height: 1; font-family: var(--serif); }

        /* ── Tabs ── */
        .tabs-wrap {
          display: flex; gap: 8px; margin-bottom: 24px;
          background: #e2e8f0; padding: 6px; border-radius: 14px;
          display: inline-flex;
        }
        .tab-btn {
          background: transparent; color: #475569; border: none;
          padding: 10px 20px; border-radius: 10px; font-weight: 600; font-size: 14px;
          cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 8px;
        }
        .tab-btn:hover:not(.active) { color: #0f172a; background: rgba(255,255,255,0.5); }
        .tab-btn.active {
          background: var(--white); color: var(--b900);
          box-shadow: 0 2px 8px rgba(0,0,0,0.05);
        }
        .tab-badge {
          background: var(--b100); color: var(--b700); padding: 2px 8px; border-radius: 20px; font-size: 12px;
        }
        .tab-btn.active .tab-badge.orange { background: #fef3c7; color: #d97706; }
        .tab-btn.active .tab-badge.green { background: #d1fae5; color: #059669; }

        /* ── Card & Table ── */
        .admin-card {
          background: var(--white); border-radius: 20px; 
          border: 1px solid #e2e8f0;
          box-shadow: 0 12px 32px -8px rgba(8,47,73,0.06); 
          overflow: hidden;
        }

        .admin-table { width: 100%; border-collapse: collapse; }
        .admin-table th {
          background: var(--b50); padding: 18px 24px; text-align: left;
          font-size: 12.5px; font-weight: 700; color: var(--b800);
          text-transform: uppercase; letter-spacing: 0.08em; 
          border-bottom: 1px solid var(--b200);
        }
        .admin-table td {
          padding: 20px 24px; border-bottom: 1px solid #f1f5f9; vertical-align: middle;
          transition: background 0.2s ease;
        }
        .admin-table tr:last-child td { border-bottom: none; }
        .admin-table tr:hover td { background: #f8fafc; }

        .doc-profile { display: flex; align-items: center; gap: 16px; }
        .doc-avatar {
          width: 48px; height: 48px; border-radius: 16px; object-fit: cover;
          background: var(--b50); border: 1px solid var(--b200);
          display: flex; align-items: center; justify-content: center;
          color: var(--b600); font-weight: 700; font-size: 18px;
        }
        .doc-info h3 { margin: 0 0 4px; font-size: 16px; font-weight: 600; color: var(--b950); }
        .doc-info p { margin: 0; font-size: 13.5px; color: #64748b; }

        .doc-badge {
          display: inline-flex; background: var(--b50); color: var(--b700);
          padding: 6px 12px; border-radius: 8px; font-size: 13px; font-weight: 600;
          border: 1px solid var(--b200);
        }
        
        .doc-license {
          font-family: monospace; font-size: 14.5px; color: var(--b900);
          background: #f1f5f9; padding: 6px 10px; border-radius: 6px;
        }

        .status-badge {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 6px 12px; border-radius: 50px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em;
        }
        .status-badge.pending { background: #fffbeb; color: #d97706; border: 1px solid #fde68a; }
        .status-badge.verified { background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; }
        .status-dot { width: 6px; height: 6px; border-radius: 50%; }
        .status-badge.pending .status-dot { background: #d97706; animation: pulse 2s infinite; }
        .status-badge.verified .status-dot { background: #059669; }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }

        /* ── Actions ── */
        .actions-wrap { display: flex; align-items: center; gap: 10px; }

        .btn-view {
          background: #ffffff; color: #475569; border: 1px solid #cbd5e1;
          border-radius: 10px; padding: 10px 16px; font-weight: 600; font-size: 13.5px;
          cursor: pointer; transition: all 0.2s var(--ease); display: flex; align-items: center; gap: 6px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.02);
        }
        .btn-view:hover { background: #f8fafc; color: var(--b900); border-color: #94a3b8; transform: translateY(-1px); }

        .btn-approve {
          background: #10b981; color: #fff; border: none; border-radius: 10px;
          padding: 10px 20px; font-weight: 600; font-size: 13.5px;
          cursor: pointer; transition: all 0.2s var(--ease);
          display: flex; align-items: center; gap: 6px; 
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.25);
        }
        .btn-approve:hover:not(:disabled) { background: #059669; transform: translateY(-1px); box-shadow: 0 6px 16px rgba(16, 185, 129, 0.35); }
        .btn-approve:active:not(:disabled) { transform: translateY(0); }
        .btn-approve:disabled { opacity: 0.6; cursor: not-allowed; box-shadow: none; }

        /* ── Empty State ── */
        .empty-state { text-align: center; padding: 80px 20px; color: #64748b; }
        .empty-icon-wrap {
          width: 80px; height: 80px; background: var(--b50); border-radius: 50%;
          display: flex; align-items: center; justify-content: center; margin: 0 auto 20px;
          color: var(--b400); border: 2px solid var(--b200);
        }
        .empty-state h3 { font-size: 20px; color: var(--b950); margin: 0 0 8px; font-weight: 700; }
        .empty-state p { font-size: 15px; margin: 0; }

        /* ─── CENTERED MODAL UI ─── */
        .modal-overlay {
          position: fixed; inset: 0; 
          background: rgba(8, 47, 73, 0.4); backdrop-filter: blur(6px); 
          z-index: 10000; 
          opacity: 0; pointer-events: none; transition: opacity 0.3s var(--ease);
          display: flex; align-items: center; justify-content: center;
          padding: 20px;
        }
        .modal-overlay.open { opacity: 1; pointer-events: auto; }

        .modal-card {
          width: 100%; max-width: 640px; max-height: 90vh;
          background: #fff; border-radius: 24px;
          box-shadow: 0 24px 60px -12px rgba(8,47,73,0.25);
          display: flex; flex-direction: column;
          transform: scale(0.95) translateY(10px); opacity: 0;
          transition: transform 0.4s var(--ease), opacity 0.4s var(--ease);
          overflow: hidden; 
        }
        .modal-overlay.open .modal-card { 
          transform: scale(1) translateY(0); opacity: 1; 
        }

        .modal-header {
          padding: 28px 32px 24px; border-bottom: 1px solid #f1f5f9; background: var(--white);
          display: flex; justify-content: space-between; align-items: flex-start;
          flex-shrink: 0;
        }
        .modal-close {
          background: #f1f5f9; border: none; width: 36px; height: 36px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center; color: #64748b;
          cursor: pointer; transition: all 0.2s; flex-shrink: 0;
        }
        .modal-close:hover { background: #e2e8f0; color: #0f172a; transform: scale(1.05); }

        .modal-head-info { display: flex; align-items: center; gap: 20px; }
        .modal-head-avatar {
          width: 72px; height: 72px; border-radius: 20px; object-fit: cover;
          background: var(--b50); border: 2px solid var(--b200); color: var(--b600);
          display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: 700;
          box-shadow: 0 8px 24px rgba(14,165,233,0.1);
        }
        .modal-head-text h2 { margin: 0 0 6px; font-size: 24px; color: var(--b950); letter-spacing: -0.01em; }
        .modal-head-text p { margin: 0; font-size: 15px; color: #64748b; font-weight: 500;}

        .modal-body {
          flex: 1; overflow-y: auto; padding: 32px; display: flex; flex-direction: column; gap: 32px;
          background: #fcfdfd;
        }

        .modal-section-title {
          font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em;
          color: var(--b400); margin: 0 0 16px 0; display: flex; align-items: center; gap: 12px;
        }
        .modal-section-title::after {
          content: ''; flex: 1; height: 1px; background: var(--b100);
        }

        .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .info-card {
          background: var(--white); border: 1px solid var(--b100); border-radius: 16px; padding: 18px;
          box-shadow: 0 4px 12px rgba(8,47,73,0.02);
        }
        .info-card.full { grid-column: 1 / -1; }
        .info-label { font-size: 12.5px; color: #94a3b8; font-weight: 600; margin-bottom: 6px; }
        .info-value { font-size: 15px; color: var(--b950); font-weight: 600; line-height: 1.4; }
        .info-value.license { color: var(--b700); font-family: monospace; font-size: 16px; background: var(--b50); padding: 4px 8px; border-radius: 6px; display: inline-block;}

        .modal-footer {
          padding: 24px 32px; border-top: 1px solid #f1f5f9; background: var(--white);
          display: flex; justify-content: flex-end; gap: 12px; flex-shrink: 0;
        }
        .modal-footer .btn-approve {
          width: 100%; justify-content: center; padding: 16px; font-size: 16px; border-radius: 14px;
        }

        /* Responsive */
        @media (max-width: 900px) {
          .metrics-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="admin-root">
        <div className="admin-container">
          
          {/* Header */}
          <div className="admin-header">
            <div className="admin-header-left">
              <div className="admin-badge">
                <span className="admin-badge-dot" />
                Admin Portal
              </div>
              <h1>Welcome Back, <em>Admin</em></h1>
              <p>Review medical licenses and oversee verified practitioners.</p>
            </div>
          </div>

          {/* Metrics Grid */}
          <div className="metrics-grid">
            <div className="metric-card">
              <div className="metric-icon blue">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
              </div>
              <div className="metric-info">
                <h3>Total Doctors</h3>
                <p>{allDoctors.length}</p>
              </div>
            </div>
            
            <div className="metric-card">
              <div className="metric-icon green">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
              </div>
              <div className="metric-info">
                <h3>Verified Active</h3>
                <p>{verifiedDoctors.length}</p>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-icon orange">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="12" cy="15" r="2"/></svg>
              </div>
              <div className="metric-info">
                <h3>Pending Review</h3>
                <p>{pendingDoctors.length}</p>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="tabs-wrap">
            <button 
              className={`tab-btn ${activeTab === 'pending' ? 'active' : ''}`}
              onClick={() => setActiveTab('pending')}
            >
              Pending Approvals
              <span className={`tab-badge ${activeTab === 'pending' ? 'orange' : ''}`}>{pendingDoctors.length}</span>
            </button>
            <button 
              className={`tab-btn ${activeTab === 'verified' ? 'active' : ''}`}
              onClick={() => setActiveTab('verified')}
            >
              Verified Doctors
              <span className={`tab-badge ${activeTab === 'verified' ? 'green' : ''}`}>{verifiedDoctors.length}</span>
            </button>
          </div>

          {/* Main Table Card */}
          <div className="admin-card">
            {loading ? (
              <div className="empty-state">
                <svg className="pa-spinner" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--b400)" strokeWidth="2" style={{margin: '0 auto 16px', animation: 'spin 1s linear infinite', borderRadius: '50%', border: '2px solid var(--b100)', borderTopColor: 'var(--b500)'}}></svg>
                <p>Loading records...</p>
              </div>
            ) : displayedDoctors.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon-wrap">
                  {activeTab === "pending" ? (
                     <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                  ) : (
                     <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
                  )}
                </div>
                <h3>{activeTab === "pending" ? "You're all caught up!" : "No Verified Doctors"}</h3>
                <p>{activeTab === "pending" ? "There are no doctors waiting for approval right now." : "You haven't approved any doctors yet."}</p>
              </div>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Doctor Profile</th>
                    <th>Status</th>
                    <th>License Number</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedDoctors.map((doc) => (
                    <tr key={doc.id}>
                      <td>
                        <div className="doc-profile">
                          {doc.avatar_url ? (
                            <img src={doc.avatar_url} alt="Avatar" className="doc-avatar" />
                          ) : (
                            <div className="doc-avatar">{doc.full_name?.charAt(0)}</div>
                          )}
                          <div className="doc-info">
                            <h3>{doc.full_name}</h3>
                            <p>{doc.specialization || "General Practitioner"}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className={`status-badge ${doc.is_verified ? 'verified' : 'pending'}`}>
                          <span className="status-dot" />
                          {doc.is_verified ? "Verified" : "Pending"}
                        </div>
                      </td>
                      <td><span className="doc-license">{doc.license_number}</span></td>
                      <td>
                        <div className="actions-wrap">
                          <button 
                            className="btn-view"
                            onClick={() => setSelectedDoctor(doc)}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                            View Profile
                          </button>
                          
                          {/* Only show Approve button in table if they are pending */}
                          {!doc.is_verified && (
                            <button 
                              className="btn-approve"
                              onClick={() => approveDoctor(doc.id)}
                              disabled={actionLoading === doc.id}
                            >
                              {actionLoading === doc.id ? "..." : (
                                <>
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                                  Approve
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* ─── CENTERED MODAL ─── */}
      <div 
        className={`modal-overlay ${selectedDoctor ? 'open' : ''}`} 
        onClick={(e) => {
          if(e.target === e.currentTarget) setSelectedDoctor(null);
        }}
      >
        <div className="modal-card">
          {selectedDoctor && (
            <>
              <div className="modal-header">
                <div className="modal-head-info">
                  {selectedDoctor.avatar_url ? (
                    <img src={selectedDoctor.avatar_url} alt="Avatar" className="modal-head-avatar" />
                  ) : (
                    <div className="modal-head-avatar">{selectedDoctor.full_name?.charAt(0)}</div>
                  )}
                  <div className="modal-head-text">
                    <h2>{selectedDoctor.full_name}</h2>
                    <p>{selectedDoctor.specialization || "General Practitioner"}</p>
                  </div>
                </div>
                <button className="modal-close" onClick={() => setSelectedDoctor(null)}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>

              <div className="modal-body">
                
                <div>
                  <h4 className="modal-section-title">Verification Info</h4>
                  <div className="info-grid">
                    <div className="info-card full">
                      <div className="info-label">Medical License Number (MMC)</div>
                      <div className="info-value license">{selectedDoctor.license_number}</div>
                    </div>
                    <div className="info-card">
                      <div className="info-label">Status</div>
                      {selectedDoctor.is_verified ? (
                        <div className="info-value" style={{color: '#059669', display: 'flex', alignItems: 'center', gap: '6px'}}>
                          <span style={{width: '8px', height:'8px', background:'#059669', borderRadius:'50%'}} /> Active & Verified
                        </div>
                      ) : (
                        <div className="info-value" style={{color: '#d97706', display: 'flex', alignItems: 'center', gap: '6px'}}>
                          <span style={{width: '8px', height:'8px', background:'#d97706', borderRadius:'50%'}} /> Pending Approval
                        </div>
                      )}
                    </div>
                    <div className="info-card">
                      <div className="info-label">Applied On</div>
                      <div className="info-value">
                        {new Date(selectedDoctor.created_at).toLocaleDateString('en-MY', { year: 'numeric', month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="modal-section-title">Professional Details</h4>
                  <div className="info-grid">
                    <div className="info-card full">
                      <div className="info-label">Registered Clinic / Hospital</div>
                      <div className="info-value">{selectedDoctor.clinic_name || "Not Specified"}</div>
                    </div>
                    <div className="info-card">
                      <div className="info-label">Experience</div>
                      <div className="info-value">{selectedDoctor.years_of_experience ? `${selectedDoctor.years_of_experience} Years` : "N/A"}</div>
                    </div>
                    <div className="info-card">
                      <div className="info-label">Consultation Fee</div>
                      <div className="info-value">{selectedDoctor.consultation_fee_range || "N/A"}</div>
                    </div>
                    <div className="info-card full">
                      <div className="info-label">Qualifications</div>
                      <div className="info-value" style={{fontWeight: 500, color: '#475569'}}>{selectedDoctor.qualifications || "No qualifications listed."}</div>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="modal-section-title">Contact & Personal</h4>
                  <div className="info-grid">
                    <div className="info-card full">
                      <div className="info-label">Phone Number</div>
                      <div className="info-value">{selectedDoctor.phone_number || "N/A"}</div>
                    </div>
                    <div className="info-card">
                      <div className="info-label">Gender</div>
                      <div className="info-value">{selectedDoctor.gender || "N/A"}</div>
                    </div>
                    <div className="info-card">
                      <div className="info-label">Age</div>
                      <div className="info-value">{selectedDoctor.age ? `${selectedDoctor.age} years old` : "N/A"}</div>
                    </div>
                  </div>
                </div>

              </div>

              {/* Only render the footer/Approve button if the doctor is NOT verified yet */}
              {!selectedDoctor.is_verified && (
                <div className="modal-footer">
                  <button 
                    className="btn-approve"
                    onClick={() => approveDoctor(selectedDoctor.id)}
                    disabled={actionLoading === selectedDoctor.id}
                  >
                    {actionLoading === selectedDoctor.id ? "Approving..." : (
                      <>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                        Approve Doctor Account
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

    </>
  );
}