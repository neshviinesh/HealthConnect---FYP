import { Link } from "react-router-dom";

export default function TermsOfService() {
  return (
    <>
      <style>{`
        :root {
          --blue-950: #082f49; --blue-900: #0c4a6e; --blue-800: #075985;
          --blue-600: #0284c7; --blue-100: #e0f2fe; --blue-50:  #f0f9ff;
          --white: #ffffff; --ink: #082f49; --muted: #374151;
          --sans: 'DM Sans', sans-serif; --serif: 'Fraunces', serif;
        }
        .legal-root { font-family: var(--sans); background: var(--blue-50); min-height: 100vh; color: var(--ink); padding-bottom: 80px; }
        .legal-header { background: var(--blue-950); padding: 100px 24px 80px; text-align: center; color: var(--white); }
        .legal-eyebrow { font-size: 12px; font-weight: 700; letter-spacing: 0.15em; text-transform: uppercase; color: var(--blue-400); margin-bottom: 16px; }
        .legal-title { font-family: var(--serif); font-size: clamp(36px, 5vw, 56px); font-weight: 400; letter-spacing: -0.02em; line-height: 1.1; }
        .legal-title em { font-style: italic; color: var(--blue-400); }
        .legal-container { max-width: 800px; margin: -40px auto 0; background: var(--white); border-radius: 24px; padding: 56px; box-shadow: 0 20px 40px -12px rgba(8, 47, 73, 0.1); border: 1px solid rgba(186, 230, 253, 0.4); }
        @media (max-width: 768px) { .legal-container { margin: -20px 20px 0; padding: 32px 24px; } }
        .legal-section { margin-bottom: 48px; }
        .legal-section:last-child { margin-bottom: 0; }
        .legal-h2 { font-family: var(--serif); font-size: 24px; color: var(--blue-900); margin-bottom: 16px; border-bottom: 2px solid var(--blue-100); padding-bottom: 12px; }
        .legal-p { font-size: 16px; line-height: 1.8; color: var(--muted); margin-bottom: 16px; }
        .legal-list { list-style: none; padding: 0; margin: 0 0 16px 0; }
        .legal-list li { position: relative; padding-left: 28px; font-size: 16px; line-height: 1.6; color: var(--muted); margin-bottom: 12px; }
        .legal-list li::before { content: '✓'; position: absolute; left: 0; top: 0; color: var(--blue-600); font-weight: 700; }
        .legal-back { display: inline-flex; align-items: center; gap: 8px; margin-top: 40px; font-weight: 600; color: var(--blue-600); text-decoration: none; transition: color 0.2s; }
        .legal-back:hover { color: var(--blue-800); }
      `}</style>

      <div className="legal-root">
        <header className="legal-header">
          <div className="legal-eyebrow">User Agreement</div>
          <h1 className="legal-title">Terms of <em>Service</em></h1>
        </header>

        <main className="legal-container">
          <div className="legal-section">
            <h2 className="legal-h2">1. Not for Medical Emergencies</h2>
            <p className="legal-p">
              <strong>DO NOT use HealthConnect for medical emergencies.</strong> If you are experiencing a life-threatening emergency, please call 999 (or your local emergency number) or go to the nearest emergency room immediately. Telehealth is designed for non-emergency consultations only.
            </p>
          </div>

          <div className="legal-section">
            <h2 className="legal-h2">2. Platform vs. Provider Responsibilities</h2>
            <p className="legal-p">
              HealthConnect provides the software platform to connect you with independent healthcare professionals. 
            </p>
            <ul className="legal-list">
              <li>The doctor-patient relationship is formed exclusively between you and the provider you choose.</li>
              <li>HealthConnect itself does not provide medical advice, diagnoses, or treatment.</li>
              <li>Providers on our platform are responsible for their own clinical decisions and prescriptions.</li>
            </ul>
          </div>

          <div className="legal-section">
            <h2 className="legal-h2">3. User Responsibilities</h2>
            <p className="legal-p">
              By using our service, you agree to provide accurate, current, and complete information regarding your medical history and current symptoms. Misrepresenting your health information can lead to incorrect diagnoses or dangerous drug interactions.
            </p>
          </div>

          <Link to="/" className="legal-back">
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