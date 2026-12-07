// create-checkout — hardened version.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.17.0?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") as string, {
  apiVersion: "2023-10-16",
  httpClient: Stripe.createFetchHttpClient(),
});

const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*", 
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    // 1. Who is calling? (verify_jwt only proves *a* token exists — we need the actual user)
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !user) return json({ error: "Unauthorized" }, 401);

    const { appointmentId, returnUrl } = await req.json();
    if (!appointmentId || typeof returnUrl !== "string") return json({ error: "Invalid request" }, 400);

    // 2. Only redirect back to our own site
    let origin: string;
    try { origin = new URL(returnUrl).origin; } catch { return json({ error: "Invalid returnUrl" }, 400); }
    if (!allowedOrigins.includes(origin)) return json({ error: "Invalid returnUrl" }, 400);

    // 3. Read the REAL fee from the database (service role bypasses RLS, so we check ownership ourselves)
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: record, error: recErr } = await admin
      .from("consultation_records")
      .select("consultation_fee, payment_status, patient_id")
      .eq("appointment_id", appointmentId)
      .maybeSingle();

    if (recErr || !record) return json({ error: "Record not found" }, 404);
    if (record.patient_id !== user.id) return json({ error: "Forbidden" }, 403);
    if (record.payment_status === "paid") return json({ error: "Already paid" }, 409);

    const fee = Number(record.consultation_fee);
    if (!Number.isFinite(fee) || fee <= 0) return json({ error: "No fee due" }, 400);

    // 4. Create the Stripe session using the server-side amount (MYR → sen)
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [{
        price_data: {
          currency: "myr",
          product_data: { name: "Teleconsultation Fee", description: `Appointment ${appointmentId}` },
          unit_amount: Math.round(fee * 100),
        },
        quantity: 1,
      }],
      mode: "payment",
      success_url: `${origin}${new URL(returnUrl).pathname}?payment=success`,
      cancel_url: `${origin}${new URL(returnUrl).pathname}?payment=cancelled`,
      metadata: { appointmentId },
    });

    return json({ url: session.url });
  } catch (err) {
    console.error("create-checkout error:", err); // detail stays in server logs
    return json({ error: "Could not start checkout" }, 500);
  }
});
