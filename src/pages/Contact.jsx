import React from 'react';

export default function Contact() {
  return (
    // Background: #f0f4ff | Text dark: #1a2a4a
    <div className="min-h-screen bg-[#f0f4ff] text-[#1a2a4a]" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      
      {/* 1. HERO SECTION */}
      <section className="py-20 px-6 text-center border-b border-[#c3d4f0] bg-white">
        <div className="max-w-4xl mx-auto">
          <h1 
            className="text-5xl md:text-6xl text-[#1a365d] mb-4 leading-tight" 
            style={{ fontFamily: "'Instrument Serif', serif" }}
          >
            How can we <span className="italic text-[#2b6cb0]">help you?</span>
          </h1>
          {/* Text mid: #4a6080 */}
          <p className="text-lg text-[#4a6080] max-w-2xl mx-auto font-medium">
            Whether you're a patient needing assistance or a doctor looking to join our network, our support team is ready to assist you.
          </p>
        </div>
      </section>

      {/* 2. MAIN CONTENT GRID */}
      <section className="py-16 px-6 max-w-6xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-16">
          
          {/* LEFT COLUMN: Contact Info & Emergency */}
          <div className="flex flex-col gap-8">
            
            {/* 🚨 Emergency Disclaimer (Crucial for HealthTech) */}
            <div className="bg-[#fff5f5] p-6 rounded-2xl border-2 border-[#fca5a5] shadow-sm">
              <h3 className="text-xl font-bold text-[#c53030] mb-2 flex items-center gap-2">
                <span className="text-2xl">🚨</span> Medical Emergency?
              </h3>
              <p className="text-[#c53030] leading-relaxed">
                HealthConnect is a booking and management platform, not an emergency service. <strong>If you are experiencing a medical emergency, please call 999 immediately</strong> or visit your nearest hospital.
              </p>
            </div>

            {/* Support Info Cards */}
            <div className="bg-white p-8 rounded-2xl border border-[#c3d4f0] shadow-sm">
              <h3 className="text-2xl font-bold text-[#1a365d] mb-6 border-b border-[#c3d4f0] pb-4">
                Get in Touch
              </h3>
              
              <div className="space-y-6">
                <div>
                  <h4 className="text-sm uppercase tracking-wider text-[#7a9abf] font-bold mb-1">Patient Support</h4>
                  <p className="text-lg text-[#2b6cb0] font-medium">support@healthconnect.com.my</p>
                  <p className="text-[#4a6080] text-sm">Mon-Fri, 9am - 6pm (MYT)</p>
                </div>
                
                <div>
                  <h4 className="text-sm uppercase tracking-wider text-[#7a9abf] font-bold mb-1">Practitioner Onboarding</h4>
                  <p className="text-lg text-[#2b6cb0] font-medium">doctors@healthconnect.com.my</p>
                  <p className="text-[#4a6080] text-sm">Dedicated VIP support for medical professionals.</p>
                </div>

                <div>
                  <h4 className="text-sm uppercase tracking-wider text-[#7a9abf] font-bold mb-1">Headquarters</h4>
                  {/* Added a Penang placeholder address to match your Malaysian context */}
                  <p className="text-lg text-[#1a2a4a] font-medium">Bayan Lepas Tech Hub</p>
                  <p className="text-[#4a6080] text-sm">Penang, Malaysia</p>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: The Contact Form */}
          <div className="bg-white p-10 rounded-2xl border border-[#c3d4f0] shadow-sm">
            <h2 
              className="text-3xl text-[#1a365d] mb-8"
              style={{ fontFamily: "'Instrument Serif', serif" }}
            >
              Send us a message
            </h2>
            
            <form className="space-y-6" onSubmit={(e) => e.preventDefault()}>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="flex flex-col">
                  <label className="text-sm font-bold text-[#1a2a4a] mb-2">First Name</label>
                  <input 
                    type="text" 
                    className="p-3 border border-[#c3d4f0] rounded-xl focus:outline-none focus:border-[#2b6cb0] focus:ring-1 focus:ring-[#2b6cb0] transition bg-[#f0f4ff]/50"
                    placeholder="John"
                  />
                </div>
                <div className="flex flex-col">
                  <label className="text-sm font-bold text-[#1a2a4a] mb-2">Last Name</label>
                  <input 
                    type="text" 
                    className="p-3 border border-[#c3d4f0] rounded-xl focus:outline-none focus:border-[#2b6cb0] focus:ring-1 focus:ring-[#2b6cb0] transition bg-[#f0f4ff]/50"
                    placeholder="Doe"
                  />
                </div>
              </div>

              <div className="flex flex-col">
                <label className="text-sm font-bold text-[#1a2a4a] mb-2">Email Address</label>
                <input 
                  type="email" 
                  className="p-3 border border-[#c3d4f0] rounded-xl focus:outline-none focus:border-[#2b6cb0] focus:ring-1 focus:ring-[#2b6cb0] transition bg-[#f0f4ff]/50"
                  placeholder="john@example.com"
                />
              </div>

              <div className="flex flex-col">
                <label className="text-sm font-bold text-[#1a2a4a] mb-2">I am a...</label>
                <select className="p-3 border border-[#c3d4f0] rounded-xl focus:outline-none focus:border-[#2b6cb0] focus:ring-1 focus:ring-[#2b6cb0] transition bg-[#f0f4ff]/50 text-[#1a2a4a]">
                  <option>Patient looking for help</option>
                  <option>Doctor interested in joining</option>
                  <option>Business Partnership</option>
                  <option>Other / Technical Issue</option>
                </select>
              </div>

              <div className="flex flex-col">
                <label className="text-sm font-bold text-[#1a2a4a] mb-2">Message</label>
                <textarea 
                  rows="5"
                  className="p-3 border border-[#c3d4f0] rounded-xl focus:outline-none focus:border-[#2b6cb0] focus:ring-1 focus:ring-[#2b6cb0] transition bg-[#f0f4ff]/50 resize-none"
                  placeholder="How can we help you today?"
                ></textarea>
              </div>

              <button 
                type="submit"
                className="w-full py-4 bg-[#e53e3e] text-white font-bold rounded-xl shadow-md hover:bg-[#c53030] transition duration-200 text-lg mt-4"
              >
                Send Message
              </button>
            </form>
          </div>

        </div>
      </section>

    </div>
  );
}