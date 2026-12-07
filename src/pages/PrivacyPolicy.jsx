import { Link } from "react-router-dom";

export default function PrivacyPolicy() {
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
          <div className="legal-eyebrow">Data Protection</div>
          <h1 className="legal-title">Privacy <em>Policy</em></h1>
        </header>

        <main className="legal-container">
          <div className="legal-section">
            <h2 className="legal-h2">1. Information We Collect</h2>
            <p className="legal-p">
              At HealthConnect, we are committed to protecting your privacy. To provide our telehealth services, we collect:
            </p>
            <ul className="legal-list">
              <li><strong>Personal Data:</strong> Name, email, phone number, and date of birth.</li>
              <li><strong>Health Data:</strong> Medical history, allergies, past prescriptions, and consultation notes.</li>
              <li><strong>Technical Data:</strong> IP address, browser type, and device information for security purposes.</li>
            </ul>
          </div>

          <div className="legal-section">
            <h2 className="legal-h2">2. How We Use Your Information</h2>
            <p className="legal-p">
              We only use your data to facilitate your healthcare journey on our platform. This includes:
            </p>
            <ul className="legal-list">
              <li>Connecting you with board-certified healthcare providers.</li>
              <li>Processing your secure video consultations and generating e-prescriptions.</li>
              <li>Sending appointment reminders and important account updates.</li>
            </ul>
          </div>

          <div className="legal-section">
            <h2 className="legal-h2">3. Data Security & PDPA Compliance</h2>
            <p className="legal-p">
              Your medical data is highly sensitive, and we treat it with the strict security measures it requires. All data transmitted through HealthConnect is encrypted using industry-standard protocols. We comply fully with the Personal Data Protection Act (PDPA) and will never sell your personal or medical data to third parties.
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