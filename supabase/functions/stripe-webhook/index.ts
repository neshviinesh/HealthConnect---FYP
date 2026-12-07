import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import Stripe from 'https://esm.sh/stripe@14.17.0?target=deno'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3'

// 1. Initialize Stripe
const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') as string, {
  apiVersion: '2023-10-16',
  httpClient: Stripe.createFetchHttpClient(),
})

// 2. Initialize Supabase Admin Client (so we can bypass RLS and force the update)
const supabaseUrl = Deno.env.get('SUPABASE_URL') as string
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') as string
const supabase = createClient(supabaseUrl, supabaseServiceKey)

serve(async (req) => {
  const signature = req.headers.get('Stripe-Signature')
  const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET')

  if (!signature || !webhookSecret) {
    return new Response('Webhook secret or signature missing', { status: 400 })
  }

  try {
    const body = await req.text()
    
    // 3. Verify this request actually came from Stripe (Hack prevention!)
    const event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret)

    // 4. If the payment was successful...
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as any
      
      // Grab that secret appointmentId we hid in the metadata earlier!
      const appointmentId = session.metadata?.appointmentId

      if (appointmentId) {
        // 5. UNLOCK THE DATA! Change payment_status to 'paid'
        const { error } = await supabase
          .from('consultation_records')
          .update({ payment_status: 'paid' })
          .eq('appointment_id', appointmentId)

        if (error) {
          console.error('Error updating database:', error)
          return new Response('Database update failed', { status: 500 })
        }
        console.log(`Successfully unlocked appointment: ${appointmentId}`)
      }
    }

    return new Response(JSON.stringify({ received: true }), { status: 200 })
  } catch (err) {
    console.error(`Webhook Error: ${err.message}`)
    return new Response(`Webhook Error: ${err.message}`, { status: 400 })
  }
})