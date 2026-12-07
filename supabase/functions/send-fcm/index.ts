import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { initializeApp, getApps, cert } from "npm:firebase-admin/app";
import { getMessaging } from "npm:firebase-admin/messaging";

// 1. Authenticate with Firebase securely
const serviceAccountStr = Deno.env.get("FIREBASE_SERVICE_ACCOUNT");
const serviceAccount = serviceAccountStr ? JSON.parse(serviceAccountStr) : {};

// 2. Safe modular Firebase initialization
if (!getApps().length) {
  initializeApp({
    credential: cert(serviceAccount),
  });
}

// ── THE VIP EMAIL LIST ──
const VIP_EMAIL_TYPES = [
  "appointment_booked",
  "appointment_pending",
  "appointment_confirmed", 
  "prescription_approved",
  "appointment_cancelled",
  "consultation_message",
  "payment_requierd",
  "consultation_started"
];

// ── REDIRECT URL FOR EMAIL BUTTON ──
const websiteUrl = "https://myonlinehealthconnect.my";

Deno.serve(async (req) => {
  try {
    const payload = await req.json();
    const record = payload.record;

    if (payload.type !== "INSERT" || !record) {
      return new Response("Not an insert event", { status: 200 });
    }

    // Bulletproof ID check (works whether your column is user_id or patient_id)
    const targetId = record.user_id || record.patient_id;
    console.log(`Processing notification for User ID: ${targetId}`);

    if (!targetId) {
      throw new Error("No user_id or patient_id found in the notification record.");
    }

    // Connect to Supabase
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // 1. Fetch the patient profile (Push tokens, settings, name)
    const { data: profile } = await supabase
      .from("profiles")
      .select("fcm_token, email_alerts, full_name") 
      .eq("id", targetId)
      .single();

    if (!profile) {
      return new Response("Profile not found.", { status: 404 });
    }

    // 2. Fetch the SECURE email from the auth.users table!
    const { data: authData } = await supabase.auth.admin.getUserById(targetId);
    const userEmail = authData.user?.email;

    const promises = []; 

    // ── 4A. PUSH NOTIFICATION ──
    if (profile.fcm_token) {
      const message = {
        data: {
          title: record.title || "HealthConnect Alert",
          body: record.message || "You have a new update.",
        },
        token: profile.fcm_token,
      };

      // Using the modular getMessaging() function
      const pushPromise = getMessaging().send(message)
        .then(res => console.log("🔥 Push notification sent:", res))
        .catch(err => console.error("🚨 Push error:", err));
        
      promises.push(pushPromise);
    } else {
      console.log("No FCM token found, skipping push notification.");
    }

    // ── 4B. EMAIL NOTIFICATION ──
    const isVip = VIP_EMAIL_TYPES.includes(record.type);
    const wantsEmails = profile.email_alerts !== false; 
    const hasEmail = !!userEmail; 

    if (isVip && wantsEmails && hasEmail) {
      console.log(`📧 Sending VIP Email to ${userEmail}...`); 
      const resendApiKey = Deno.env.get("RESEND_API_KEY");
      
      const emailPromise = fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${resendApiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: "HealthConnect <notifications@myonlinehealthconnect.my>", 
          to: [userEmail], 
          subject: record.title || "HealthConnect Update",
          html: `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; padding: 30px; border-radius: 8px; box-shadow: 0 4px 10px rgba(0,0,0,0.05); border: 1px solid #e2e8f0; color: #0f172a;">
              
              <div style="text-align: center; padding-bottom: 20px; border-bottom: 2px solid #f1f5f9;">
                <h1 style="color: #0ea5e9; margin: 0; font-size: 24px; letter-spacing: -0.5px;">HealthConnect</h1>
              </div>

              <div style="padding: 20px 0;">
                <p style="font-size: 16px; margin-bottom: 20px; color: #334155;">Hi ${profile.full_name?.split(' ')[0] || "there"},</p>
                
                <div style="font-size: 16px; background: #f8fafc; padding: 20px; border-radius: 8px; border-left: 4px solid #0ea5e9; margin: 24px 0;">
                  <strong style="color: #0f172a; font-size: 18px; display: block; margin-bottom: 8px;">${record.title || "New Update"}</strong>
                  <p style="margin: 0; color: #475569; line-height: 1.6;">${record.message}</p>
                </div>

                <div style="text-align: center; margin: 35px 0;">
                  <a href="${websiteUrl}" style="background-color: #0ea5e9; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 16px; display: inline-block;">
                    View in Dashboard
                  </a>
                </div>
              </div>

              <div style="text-align: center; margin-top: 32px; border-top: 1px solid #e2e8f0; padding-top: 20px;">
                <p style="font-size: 12px; color: #94a3b8; line-height: 1.5; margin: 0;">
                  You are receiving this because your email alerts are enabled.<br>
                  Need help? <a href="${websiteUrl}/support" style="color: #0ea5e9; text-decoration: none;">Contact Support</a>
                </p>
              </div>
            </div>
          `
        })
      })
      .then(res => res.json())
      .then(data => console.log("📧 Email sent result:", data))
      .catch(err => console.error("🚨 Email error:", err));

      promises.push(emailPromise);
    } else {
      console.log(`Skipping email. VIP: ${isVip}, WantsEmail: ${wantsEmails}, HasEmail: ${hasEmail}`);
    }

    await Promise.all(promises);

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error: any) {
    console.error("🚨 Master Dispatcher Error:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
});