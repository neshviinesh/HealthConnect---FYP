import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";

export default function About() {
  // Refs for our sections to trigger animations
  const heroRef = useRef(null);
  const whyRef = useRef(null);
  const ecoRef = useRef(null);
  const teamRef = useRef(null);
  const ctaRef = useRef(null);

  // Scroll Reveal Effect
  useEffect(() => {
    const isMobile = window.innerWidth <= 768;
    const triggerThreshold = isMobile ? 0.1 : 0.2;
    const triggerMargin = isMobile ? "0px 0px -50px 0px" : "0px";

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
          } else {
            entry.target.classList.remove("in-view");
          }
        });
      },
      {
        threshold: triggerThreshold,
        rootMargin: triggerMargin,
      }
    );

    const refs = [heroRef, whyRef, ecoRef, teamRef, ctaRef];
    refs.forEach(ref => {
      if (ref.current) observer.observe(ref.current);
    });

    return () => {
      refs.forEach(ref => {
        if (ref.current) observer.unobserve(ref.current);
      });
    };
  }, []);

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

        .ab-layout {
          font-family: var(--sans);
          background: #f8fafc;
          color: var(--b950);
          min-height: 100vh;
          width: 100%;
          overflow-x: hidden;
        }

        /* ── ANIMATION BASE CLASSES ── */
        .fade-up-element {
          opacity: 0;
          transform: translateY(40px);
          transition: opacity 0.8s var(--ease), transform 0.8s var(--ease);
        }

        .ab-section-title { 
          font-family: var(--serif); font-size: clamp(32px, 4vw, 40px); color: var(--b950); 
          text-align: center; margin: 0 0 16px; font-weight: 400; letter-spacing: -0.01em;
        }
        .ab-section-sub {
          text-align: center; color: #64748b; font-size: 16px; max-width: 600px; margin: 0 auto 56px; line-height: 1.6;
        }

        /* ── 1. HERO SECTION ── */
        .ab-hero {
          padding: 80px 4vw; 
          background: #fff;
          border-bottom: 1px solid #e2e8f0;
          position: relative;
          overflow: hidden;
          width: 100%;
        }
        .ab-hero::before {
          content: ''; position: absolute; top: -100px; right: -100px;
          width: 600px; height: 600px; background: radial-gradient(circle, var(--b50) 0%, transparent 70%);
          pointer-events: none;
        }
        .ab-hero-inner { 
          max-width: 1400px; margin: 0 auto; position: relative; z-index: 2; 
          display: grid; grid-template-columns: 1fr 1fr; gap: 60px; align-items: center;
        }
        .ab-hero.in-view .fade-up-element { opacity: 1; transform: translateY(0); }

        .ab-hero-title {
          font-family: var(--serif);
          font-size: clamp(40px, 5vw, 64px);
          color: var(--b950);
          line-height: 1.1;
          margin: 0 0 24px;
          letter-spacing: -0.02em;
        }
        .ab-hero-title em { font-style: italic; color: var(--b600); }
        .ab-hero-sub {
          font-size: clamp(16px, 2vw, 18px);
          color: #475569;
          line-height: 1.7;
          margin: 0 0 32px;
        }
        .ab-hero-image-wrap {
          border-radius: 32px; overflow: hidden; box-shadow: 0 24px 48px -12px rgba(8,47,73,0.15);
          position: relative;
        }
        .ab-hero-image-wrap img {
          width: 100%; height: auto; display: block; object-fit: cover; aspect-ratio: 4/3;
        }

        /* ── 2. THE "WHY" ── */
        .ab-why { padding: 120px 4vw; max-width: 1400px; margin: 0 auto; width: 100%; }
        .ab-why.in-view .ab-section-title, .ab-why.in-view .ab-section-sub { opacity: 1; transform: translateY(0); }

        .ab-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
        
        .ab-card {
          background: #fff; border-radius: 24px; padding: 40px;
          transition: transform 0.8s var(--ease), opacity 0.8s var(--ease), box-shadow 0.3s var(--ease);
          opacity: 0; transform: translateY(40px);
        }
        .ab-why.in-view .ab-card { opacity: 1; transform: translateY(0); }
        .ab-why.in-view .ab-card:nth-child(1) { transition-delay: 0.1s; }
        .ab-why.in-view .ab-card:nth-child(2) { transition-delay: 0.2s; }
        .ab-why.in-view .ab-card:hover { transform: translateY(-4px); }
        
        .ab-card-problem { border: 1px solid #fecaca; box-shadow: 0 12px 32px -8px rgba(220,38,38,0.1); }
        .ab-card-problem:hover { box-shadow: 0 20px 40px -8px rgba(220,38,38,0.15); border-color: #f87171;}
        .ab-card-problem-title { font-size: 24px; font-weight: 700; color: #dc2626; margin: 0 0 16px; display: flex; align-items: center; gap: 12px; }
        
        .ab-card-solution { border: 1px solid var(--b200); box-shadow: 0 12px 32px -8px rgba(8,47,73,0.06); }
        .ab-card-solution:hover { box-shadow: 0 20px 40px -8px rgba(8,47,73,0.12); border-color: var(--b300);}
        .ab-card-solution-title { font-size: 24px; font-weight: 700; color: var(--b700); margin: 0 0 16px; display: flex; align-items: center; gap: 12px; }
        
        .ab-card-icon { font-size: 28px; line-height: 1; }
        .ab-card-text { font-size: 16px; color: #475569; line-height: 1.6; margin: 0; }

        /* ── 3. DUAL ECOSYSTEM ── */
        .ab-eco { background: linear-gradient(135deg, var(--b950) 0%, var(--b800) 100%); color: #fff; padding: 120px 4vw; position: relative; overflow: hidden; width: 100%; }
        .ab-eco::after { content: ''; position: absolute; width: 800px; height: 800px; border-radius: 50%; background: radial-gradient(circle, var(--b600) 0%, transparent 70%); top: -400px; right: -300px; pointer-events: none; opacity: 0.3; }
        .ab-eco-inner { max-width: 1400px; margin: 0 auto; position: relative; z-index: 2; }
        .ab-eco-title { font-family: var(--serif); font-size: clamp(32px, 4vw, 40px); color: #fff; text-align: center; margin: 0 0 56px; font-weight: 400; }
        
        .ab-eco-card {
          background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1);
          border-radius: 28px; padding: 48px; backdrop-filter: blur(12px);
          box-shadow: 0 24px 48px -12px rgba(0,0,0,0.2);
          opacity: 0; transform: translateY(40px);
          transition: opacity 0.8s var(--ease), transform 0.8s var(--ease);
        }
        .ab-eco.in-view .ab-eco-card { opacity: 1; transform: translateY(0); }
        .ab-eco.in-view .ab-eco-card:nth-child(1) { transition-delay: 0.1s; }
        .ab-eco.in-view .ab-eco-card:nth-child(2) { transition-delay: 0.3s; }

        .ab-eco-card-title { font-size: 28px; font-weight: 700; color: #fff; margin: 0 0 24px; padding-bottom: 24px; border-bottom: 1px solid rgba(255,255,255,0.1); }
        
        .ab-eco-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 20px; }
        .ab-eco-list li { display: flex; align-items: flex-start; gap: 16px; font-size: 16px; color: var(--b100); line-height: 1.5; font-weight: 500;}
        .ab-eco-check { color: #10b981; flex-shrink: 0; margin-top: 2px; }

        /* ── 4. TEAM SECTION ── */
        .ab-team { padding: 120px 4vw; max-width: 1400px; margin: 0 auto; width: 100%; }
        .ab-team.in-view .ab-section-title, .ab-team.in-view .ab-section-sub { opacity: 1; transform: translateY(0); }
        .ab-team-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 32px; }
        
        .ab-team-card {
          background: #fff; border-radius: 24px; padding: 24px; border: 1px solid #e2e8f0;
          text-align: center; transition: all 0.3s var(--ease);
          opacity: 0; transform: translateY(40px);
        }
        .ab-team.in-view .ab-team-card { opacity: 1; transform: translateY(0); }
        .ab-team.in-view .ab-team-card:nth-child(1) { transition-delay: 0.1s; }
        .ab-team.in-view .ab-team-card:nth-child(2) { transition-delay: 0.2s; }
        .ab-team.in-view .ab-team-card:nth-child(3) { transition-delay: 0.3s; }
        .ab-team.in-view .ab-team-card:hover { transform: translateY(-6px); box-shadow: 0 20px 40px -8px rgba(8,47,73,0.1); border-color: var(--b200); }
        
        .ab-team-img { width: 120px; height: 120px; border-radius: 50%; object-fit: cover; margin: 0 auto 20px; border: 4px solid var(--b50); }
        .ab-team-name { font-size: 20px; font-weight: 700; color: var(--b950); margin: 0 0 4px; }
        .ab-team-role { font-size: 14px; color: var(--b600); font-weight: 600; margin: 0 0 12px; text-transform: uppercase; letter-spacing: 0.05em; }
        .ab-team-bio { font-size: 14px; color: #64748b; line-height: 1.5; margin: 0; }

        /* ── 5. CTA ── */
        .ab-cta { padding: 120px 4vw; text-align: center; background: #fff; border-top: 1px solid #e2e8f0; width: 100%; }
        .ab-cta-inner { max-width: 800px; margin: 0 auto; }
        .ab-cta.in-view .fade-up-element { opacity: 1; transform: translateY(0); }

        .ab-cta-title { font-family: var(--serif); font-size: 40px; color: var(--b950); margin: 0 0 40px; font-weight: 400; letter-spacing: -0.01em;}
        .ab-cta-actions { display: flex; justify-content: center; gap: 20px; flex-wrap: wrap; }
        
        .ab-btn-primary {
          display: inline-flex; align-items: center; justify-content: center;
          background: var(--b800); color: #fff; padding: 16px 36px; border-radius: 50px;
          font-size: 16px; font-weight: 700; text-decoration: none; transition: all 0.2s;
          box-shadow: 0 8px 24px -4px rgba(7,89,133,0.4); border: none;
        }
        .ab-btn-primary:hover { background: var(--b900); transform: translateY(-2px); }
        
        .ab-btn-secondary {
          display: inline-flex; align-items: center; justify-content: center;
          background: #fff; color: var(--b950); padding: 16px 36px; border-radius: 50px;
          font-size: 16px; font-weight: 700; text-decoration: none; transition: all 0.2s;
          border: 1.5px solid #e2e8f0; box-shadow: 0 4px 12px rgba(8,47,73,0.03);
        }
        .ab-btn-secondary:hover { border-color: var(--b400); color: var(--b700); background: var(--b50); transform: translateY(-2px); }

        /* ════ FOOTER ════ */
        .footer { background: var(--b950); padding: 80px 4vw 32px; color: rgba(255,255,255,0.65); width: 100%; }
        .footer-inner { max-width: 100%; margin: 0 auto; width: 100%; }
        .footer-grid { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 48px; margin-bottom: 64px; }
        
        .footer-brand-logo { font-family: var(--serif); font-size: 28px; color: var(--white); margin-bottom: 16px; font-weight: 700; letter-spacing: -0.02em; }
        .footer-brand-logo em { font-style: italic; color: var(--b400); }
        .footer-p { font-size: 15px; line-height: 1.7; max-width: 320px; }
        
        .footer-h4 { color: var(--white); font-size: 13px; font-weight: 700; margin-bottom: 20px; letter-spacing: 0.1em; text-transform: uppercase; }
        .footer-links { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 14px; }
        .footer-links a { color: rgba(255,255,255,0.65); text-decoration: none; font-size: 14.5px; transition: color 0.2s, transform 0.2s; display: inline-flex; cursor: pointer; }
        .footer-links a:hover { color: var(--b300); transform: translateX(4px); }
        
        .footer-bottom { border-top: 1px solid rgba(255,255,255,0.1); padding-top: 32px; display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
        .footer-socials { display: flex; gap: 20px; }
        .footer-socials a { color: rgba(255,255,255,0.5); transition: color 0.2s, transform 0.2s; }
        .footer-socials a:hover { color: var(--white); transform: translateY(-2px); }
        .footer-socials svg { width: 20px; height: 20px; }

        /* ── RESPONSIVE ── */
        @media (max-width: 960px) {
          .ab-hero-inner { grid-template-columns: 1fr; text-align: center; }
          .ab-hero-sub { margin: 0 auto 32px; }
          .ab-grid-2 { grid-template-columns: 1fr; }
          .ab-team-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 860px) {
          .footer-grid { grid-template-columns: 1fr 1fr; }
        }
        @media (max-width: 600px) {
          .ab-hero { padding: 60px 24px; }
          .ab-cta-actions { flex-direction: column; width: 100%; }
          .ab-btn-primary, .ab-btn-secondary { width: 100%; }
          .footer-grid { grid-template-columns: 1fr; gap: 40px; }
          .footer-bottom { flex-direction: column; gap: 20px; text-align: center; }
        }
      `}</style>

      <div className="ab-layout">
        
        {/* 1. HERO SECTION */}
        <section className="ab-hero" ref={heroRef}>
          <div className="ab-hero-inner fade-up-element">
            <div>
              <h1 className="ab-hero-title">
                Modernizing Healthcare, <br />
                <em>One Connection at a Time.</em>
              </h1>
              <p className="ab-hero-sub">
                We bridge the gap between patients and top-tier medical specialists through seamless digital booking, secure records, and instant communication.
              </p>
              <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", justifyContent: "center" }}>
                <Link to="/doctors" className="ab-btn-primary" style={{ padding: "12px 28px" }}>Find a Doctor</Link>
                <Link to="/contact" className="ab-btn-secondary" style={{ padding: "12px 28px" }}>Contact Us</Link>
              </div>
            </div>
            <div className="ab-hero-image-wrap">
              {/* FIXED: Replaced broken image with a fresh, working Unsplash image of a doctor */}
              <img src="https://images.unsplash.com/photo-1551076805-e1869033e561?auto=format&fit=crop&q=80&w=1000" alt="Doctor using modern technology" />
            </div>
          </div>
        </section>

        {/* 2. THE "WHY" */}
        <section className="ab-why" ref={whyRef}>
          <h2 className="ab-section-title fade-up-element">Why We Built HealthConnect</h2>
          <p className="ab-section-sub fade-up-element">The healthcare system was built for the past. We are building the tools for the future of patient care.</p>
          
          <div className="ab-grid-2">
            <div className="ab-card ab-card-problem">
              <h3 className="ab-card-problem-title">
                <span className="ab-card-icon">⚠️</span> The Problem
              </h3>
              <p className="ab-card-text">
                Seeing a doctor shouldn't mean spending three hours in a crowded waiting room, losing paper prescriptions, or struggling to find a specialist you can genuinely trust. The friction in healthcare hurts both patients and providers.
              </p>
            </div>
            <div className="ab-card ab-card-solution">
              <h3 className="ab-card-solution-title">
                <span className="ab-card-icon">💡</span> The Solution
              </h3>
              <p className="ab-card-text">
                We built this platform to give patients instant access to certified medical professionals, while giving doctors the modern tools they need to manage their practice efficiently, securely, and seamlessly.
              </p>
            </div>
          </div>
        </section>

        {/* 3. THE DUAL ECOSYSTEM */}
        <section className="ab-eco" ref={ecoRef}>
          <div className="ab-eco-inner">
            <h2 className="ab-eco-title fade-up-element">One Platform, Two Ecosystems</h2>
            <div className="ab-grid-2">
              <div className="ab-eco-card">
                <h3 className="ab-eco-card-title">For Patients</h3>
                <ul className="ab-eco-list">
                  <li>
                    <svg className="ab-eco-check" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    Find the right specialist instantly.
                  </li>
                  <li>
                    <svg className="ab-eco-check" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    Book and manage appointments digitally.
                  </li>
                  <li>
                    <svg className="ab-eco-check" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    Receive real-time push notifications.
                  </li>
                  <li>
                    <svg className="ab-eco-check" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    Keep your medical history securely in one place.
                  </li>
                </ul>
              </div>
              <div className="ab-eco-card">
                <h3 className="ab-eco-card-title">For Doctors</h3>
                <ul className="ab-eco-list">
                  <li>
                    <svg className="ab-eco-check" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    Run a complete digital clinic.
                  </li>
                  <li>
                    <svg className="ab-eco-check" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    Manage your schedule with zero double-bookings.
                  </li>
                  <li>
                    <svg className="ab-eco-check" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    Access secure patient histories effortlessly.
                  </li>
                  <li>
                    <svg className="ab-eco-check" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    Streamline your administrative overhead.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 4. MEET THE TEAM */}
        <section className="ab-team" ref={teamRef}>
          <h2 className="ab-section-title fade-up-element">Meet Our Leadership</h2>
          <p className="ab-section-sub fade-up-element">Led by experienced healthcare professionals and technologists dedicated to transforming patient care.</p>
          
          <div className="ab-team-grid">
            <div className="ab-team-card">
              <img className="ab-team-img" src="https://encrypted-tbn0.gstatic.com/licensed-image?q=tbn:ANd9GcRua8KAwe4FpNczYXI5xDegwYpeZ_parnI6AuTO6b8KjaNMbLjWAmY3oz_58qQyQPpFOgTtrNtppR0ToNM" alt="Dr. Aisyah Rahman" />
              <h3 className="ab-team-name">Dr. Aisyah Rahman</h3>
              <p className="ab-team-role">Chief Medical Officer</p>
              <p className="ab-team-bio">Former head of cardiology with 15+ years experience managing clinical operations at top-tier hospitals.</p>
            </div>
            <div className="ab-team-card">
              <img className="ab-team-img" src="https://encrypted-tbn1.gstatic.com/licensed-image?q=tbn:ANd9GcT-_Jpi074IPcWR2HfhAqU23lGtuI1DdtM5bG9FCTkUOWq2s9W4ljsCp9ADrd0z8nzQaKYNJRpjXTqhSGM" alt="Marcus Chen" />
              <h3 className="ab-team-name">Marcus Chen</h3>
              <p className="ab-team-role">CEO & Co-Founder</p>
              <p className="ab-team-bio">Tech entrepreneur with a background in secure enterprise infrastructure and digital compliance.</p>
            </div>
            <div className="ab-team-card">
              <img className="ab-team-img" src="https://encrypted-tbn2.gstatic.com/licensed-image?q=tbn:ANd9GcQy2ma2OkoJTX56osU1uPhfRJRkgCfF0YPO07IoP6Rbi16VAzKnt3XcdV1ihjI7WKS4OX_pa7gX1IwATIM" alt="Dr. Kavitha Krishnan" />
              <h3 className="ab-team-name">Dr. Kavitha Krishnan</h3>
              <p className="ab-team-role">Head of Telehealth</p>
              <p className="ab-team-bio">Pioneer in remote diagnostics and digital patient workflows, ensuring high-quality virtual care.</p>
            </div>
          </div>
        </section>

        {/* 5. CALL TO ACTION */}
        <section className="ab-cta" ref={ctaRef}>
          <div className="ab-cta-inner fade-up-element">
            <h2 className="ab-cta-title">Ready to experience the future of healthcare?</h2>
            <div className="ab-cta-actions">
              <Link to="/doctors" className="ab-btn-primary">
                Find a Doctor
              </Link>
              <Link to="/register" className="ab-btn-secondary">
                Join as a Practitioner
              </Link>
            </div>
          </div>
        </section>

        {/* 6. FOOTER */}
        <footer className="footer">
          <div className="footer-inner">
            <div className="footer-grid">
              
              {/* Brand Col */}
              <div className="footer-brand">
                <div className="footer-brand-logo">
                  Health<em>Connect</em>
                </div>
                <p className="footer-p">
                  Bridging the gap between patients and world-class healthcare. Get the care you deserve from the comfort of your home.
                </p>
              </div>

              {/* Links Col 1 */}
              <div>
                <h4 className="footer-h4">Patients</h4>
                <ul className="footer-links">
                  <li><Link to="/doctors">Find a Doctor</Link></li>
                  <li><Link to="/#how">How it Works</Link></li>
                </ul>
              </div>

              {/* Links Col 2 */}
              <div>
                <h4 className="footer-h4">Providers</h4>
                <ul className="footer-links">
                  <li><Link to="/register">Join Network</Link></li>
                  <li><Link to="/provider/guidelines">Clinical Guidelines</Link></li>
                </ul>
              </div>

              {/* Links Col 3 */}
              <div>
                <h4 className="footer-h4">Company</h4>
                <ul className="footer-links">
                  <li><Link to="/about" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>About Us</Link></li>
                  <li><Link to="/contact">Contact Support</Link></li>
                  <li><Link to="/privacy">Privacy Policy</Link></li>
                  <li><Link to="/terms">Terms of Service</Link></li>
                </ul>
              </div>
            </div>

            {/* Bottom Bar */}
            <div className="footer-bottom">
              <div>&copy; {new Date().getFullYear()} HealthConnect. All rights reserved.</div>
              <div className="footer-socials">
                <a href="https://x.com/i/flow/login" target="_blank" rel="noopener noreferrer" aria-label="Twitter">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/></svg>
                </a>
                <a href="https://www.instagram.com/accounts/login/" target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
                </a>
                <a href="https://www.facebook.com/login/" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
                </a>
              </div>
            </div>
          </div>
        </footer>

      </div>
    </>
  );
}