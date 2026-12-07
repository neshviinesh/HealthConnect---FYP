import { Link } from "react-router-dom";

export default function ClinicalGuidelines() {
  return (
    <>
      <style>{`
        /* Reusing the core tokens from your app */
        :root {
          --blue-950: #082f49;
          --blue-900: #0c4a6e;
          --blue-800: #075985;
          --blue-600: #0284c7;
          --blue-100: #e0f2fe;
          --blue-50:  #f0f9ff;
          --white: #ffffff;
          --ink:   #082f49;
          --muted: #374151;
          --sans: 'DM Sans', sans-serif;
          --serif: 'Fraunces', serif;
        }

        .cg-root {
          font-family: var(--sans);
          background: var(--blue-50);
          min-height: 100vh;
          color: var(--ink);
          padding-bottom: 80px;
        }

        /* Hero Header */
        .cg-header {
          background: var(--blue-950);
          padding: 100px 24px 80px;
          text-align: center;
          color: var(--white);
        }
        
        .cg-eyebrow {
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: var(--blue-400);
          margin-bottom: 16px;
        }

        .cg-title {
          font-family: var(--serif);
          font-size: clamp(36px, 5vw, 56px);
          font-weight: 400;
          letter-spacing: -0.02em;
          line-height: 1.1;
        }

        .cg-title em {
          font-style: italic;
          color: var(--blue-400);
        }

        /* Content Area */
        .cg-container {
          max-width: 800px;
          margin: -40px auto 0;
          background: var(--white);
          border-radius: 24px;
          padding: 56px;
          box-shadow: 0 20px 40px -12px rgba(8, 47, 73, 0.1);
          border: 1px solid rgba(186, 230, 253, 0.4);
        }

        @media (max-width: 768px) {
          .cg-container {
            margin: -20px 20px 0;
            padding: 32px 24px;
          }
        }

        .cg-section {
          margin-bottom: 48px;
        }
        .cg-section:last-child {
          margin-bottom: 0;
        }

        .cg-h2 {
          font-family: var(--serif);
          font-size: 24px;
          color: var(--blue-900);
          margin-bottom: 16px;
          border-bottom: 2px solid var(--blue-100);
          padding-bottom: 12px;
        }

        .cg-p {
          font-size: 16px;
          line-height: 1.8;
          color: var(--muted);
          margin-bottom: 16px;
        }

        .cg-list {
          list-style: none;
          padding: 0;
          margin: 0 0 16px 0;
        }

        .cg-list li {
          position: relative;
          padding-left: 28px;
          font-size: 16px;
          line-height: 1.6;
          color: var(--muted);
          margin-bottom: 12px;
        }

        .cg-list li::before {
          content: '✓';
          position: absolute;
          left: 0;
          top: 0;
          color: var(--blue-600);
          font-weight: 700;
        }

        .cg-back {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin-top: 40px;
          font-weight: 600;
          color: var(--blue-600);
          text-decoration: none;
          transition: color 0.2s;
        }

        .cg-back:hover {
          color: var(--blue-800);
        }
      `}</style>

      <div className="cg-root">
        <header className="cg-header">
          <div className="cg-eyebrow">Provider Resources</div>
          <h1 className="cg-title">Clinical <em>Guidelines</em></h1>
        </header>

        <main className="cg-container">
          <div className="cg-section">
            <h2 className="cg-h2">1. Telehealth Standards of Care</h2>
            <p className="cg-p">
              All healthcare providers operating on HealthConnect are expected to maintain the highest standards of remote care. Telehealth consultations should be treated with the same clinical rigor as in-person visits.
            </p>
            <ul className="cg-list">
              <li>Ensure you are in a private, well-lit, and quiet environment during consultations.</li>
              <li>Verify the patient's identity at the beginning of every session.</li>
              <li>If a condition cannot be adequately assessed via video, you must advise the patient to seek in-person medical attention.</li>
            </ul>
          </div>

          <div className="cg-section">
            <h2 className="cg-h2">2. Prescribing Policies</h2>
            <p className="cg-p">
              E-prescriptions are a core feature of our platform. However, patient safety is our top priority.
            </p>
            <ul className="cg-list">
              <li>Providers may only prescribe medications appropriate for telehealth diagnoses.</li>
              <li>Controlled substances and highly regulated medications are strictly prohibited from being prescribed via the platform.</li>
              <li>Always review the patient's uploaded medical history and allergy information before issuing any prescription.</li>
            </ul>
          </div>

          <div className="cg-section">
            <h2 className="cg-h2">3. Patient Privacy & Data (PDPA)</h2>
            <p className="cg-p">
              HealthConnect is fully PDPA-compliant. As a provider, you play a crucial role in maintaining this security.
            </p>
            <ul className="cg-list">
              <li>Do not record video or audio of the consultation using third-party software.</li>
              <li>Never share patient data, screenshots, or records outside of the secure HealthConnect provider dashboard.</li>
              <li>Ensure your personal devices used for consultations are password-protected and secure.</li>
            </ul>
          </div>

          <Link to="/" className="cg-back">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 19l-7-7 7-7"/>
            </svg>
            Back to Home
          </Link>
        </main>
      </div>
    </>
  );
}