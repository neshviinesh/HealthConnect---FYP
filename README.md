# HealthConnect 🩺

HealthConnect is a comprehensive, cloud-native Single Page Application (SPA) and Smart Appointment & Health Management System designed specifically for private clinics in Malaysia. 

## 🌟 Project Overview
Built to address accessibility and operational efficiency in modern healthcare, this platform provides a centralized ecosystem for appointment management, secure teleconsultation, and proactive symptom assessment. By replacing fragmented, manual scheduling with an integrated digital workflow, HealthConnect significantly reduces administrative burdens and patient wait times.

## 🚀 Core Modules & Features

*   **User Management:** Enforces strict Role-Based Access Control (RBAC) for Patients, Doctors, and Administrators[cite: 1]. Includes an administrative verification pipeline that securely holds new doctor registrations in a "Pending Approval" state until their medical credentials and license numbers are manually verified.
*   **Appointment Management:** Features real-time scheduling powered by a dynamic availability algorithm that physically prevents double-booking. Private clinic doctors have full control to manually review, approve, or reject incoming appointment requests.
*   **Teleconsultation Engine:** A custom-built peer-to-peer (P2P) WebRTC architecture. Features high-fidelity video/audio streaming, real-time WebSocket chat, and integrated digital forms for doctors to author clinical notes and prescriptions directly within the call interface.
*   **AI Triage & Symptom Assessment:** Integrates an intelligent symptom checker that evaluates patient inputs to provide urgency classifications and condition explanations. Crucially, it features a synchronous "Emergency Keyword Bypass" that instantly flags life-threatening conditions (e.g., chest pain) locally, preventing API delays and urging immediate physical care.
*   **Payment Integration:** Processes consultation fees in Malaysian Ringgit (MYR) via the Stripe payment gateway. Utilizes event-driven webhooks to automatically unlock a patient's post-consultation medical records the moment a transaction succeeds.
*   **Clinical & Performance Analytics:** Visual dashboards aggregate financial and operational data, allowing doctors to track appointment volume trends, patient metrics, and Stripe-verified consultation revenue.
*   **Health Education Hub:** A dynamic content feed that securely proxies the Mediastack API to display the latest global medical news and articles, promoting health literacy and preventive care.
*   **Dual-Path Notifications:** A highly reliable alert system that combines Supabase Realtime for instant in-app toasts with Firebase Cloud Messaging (FCM) via Service Workers for background device push notifications.

## 🛠️ Architecture & Tech Stack

HealthConnect utilizes a decoupled, serverless Backend-as-a-Service (BaaS) architecture to ensure high performance and zero infrastructure overhead.

*   **Frontend:** React.js, Tailwind CSS (Mobile-first, responsive UI).
*   **Backend & Database:** Supabase (ACID-compliant PostgreSQL, Supabase Auth, Storage buckets for sensitive medical assets, and Realtime WebSockets).
*   **Serverless Logic:** Supabase Edge Functions (Deno runtime).
*   **External APIs & Microservices:**
    *   **Video/Audio:** WebRTC via Cloudflare TURN/STUN servers for restrictive NAT traversal.
    *   **AI Inference:** Groq API leveraging the Meta Llama 3.1 8B model.
    *   **Payments:** Stripe API (Stripe Checkout).
    *   **Push Notifications:** Firebase Cloud Messaging (FCM)
    *   **News Data:** Mediastack API.

## 🗄️ Database & Security

All sensitive healthcare data is protected by **PostgreSQL Row-Level Security (RLS)**, ensuring a zero-trust data environment Core operational tables include:
*   `profiles`, `clinics`, `appointments`, `consultation_records`, `webrtc_signals`, `consultation_messages`, `reviews`, `notifications`.

## 🧪 Testing Suite

*   **Unit Testing (Vitest):** Rigorously validates pure functions, including the dynamic temporal allocation algorithm, regional telemetry formatting (Malaysian IC and phone numbers), and the emergency keyword detection logic.
*   **Integration Testing (Postman):** Verifies microservice handshakes, secure Edge Function proxying, Stripe webhook signature validations, and AI prompt sanitization.
*   **End-to-End (E2E) Testing:** Full simulation of multi-role user workflows (from registration to completed teleconsultation and payment) executed within a dedicated staging environment.

---

## 💻 Local Development Setup

### Prerequisites
*   Node.js & npm installed locally.
*   An active Supabase project.
*   Active developer API keys for Stripe, Groq, Firebase, Mediastack, and Cloudflare.

### Installation

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/your-username/healthconnect.git](https://github.com/your-username/healthconnect.git)
   cd healthconnect
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Create a `.env` file in the root of your project:
   ```env
   # Supabase Configuration
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   

   ```

4. **Deploy Backend Infrastructure:**
   Ensure all PostgreSQL tables, RLS policies, and Supabase Edge Functions (`symptom-checker`, `condition-explainer`, `create-checkout`, `stripe-webhook`, `get-turn-credentials`, `send-fcm`, `get-health-news`) are pushed to your remote Supabase instance.

5. **Start the Development Server:**
   ```bash
   npm run dev
   ```

## 🔮 Future Roadmap

*   **FPX Online Banking Payment Integration:** Expanding the payment gateway to support Malaysia's dominant FPX banking system for greater local accessibility.
*   **Progressive Web App (PWA):** Evolving the responsive SPA into a mobile-installable application for iOS and Android[cite: 1].
*   **Smart AI Triage with Medical History:** Upgrading the symptom checker to safely factor in historical patient records for highly accurate, personalized triage.
