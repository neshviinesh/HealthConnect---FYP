import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS for browser requests (so your React app is allowed to call this)
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // 1. Verify the user is actually logged into your React app!
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
    )

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser()

    if (authError || !user) {
      throw new Error('Unauthorized. Only logged-in users can access video servers.')
    }

    // 2. Grab your secure Cloudflare keys from the Supabase secrets you added earlier
    const apiToken = Deno.env.get('CLOUDFLARE_API_TOKEN')
    const keyId = Deno.env.get('CLOUDFLARE_TURN_KEY_ID')

    if (!apiToken || !keyId) {
      throw new Error('Server configuration error: Missing Cloudflare credentials.')
    }

    // 3. Ask Cloudflare for a fresh, 24-hour credential
    const cfResponse = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ ttl: 86400 }) // 86400 seconds = 24 hours
    })

    if (!cfResponse.ok) {
      const errorText = await cfResponse.text()
      throw new Error(`Cloudflare rejected the request: ${errorText}`)
    }

    // 4. Send the Cloudflare JSON payload right back to your React frontend
    const turnData = await cfResponse.json()

    return new Response(
      JSON.stringify(turnData),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error("Edge Function Error:", error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})