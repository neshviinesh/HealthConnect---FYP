import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Extract variables sent from your React frontend
    const { symptoms, age, durationDays, gender, severity } = await req.json();

    if (!symptoms || typeof symptoms !== "string") {
      return new Response(JSON.stringify({ error: "Symptoms are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const lower = symptoms.toLowerCase();

    // Basic hardcoded safety net for obvious emergencies
    const emergencyKeywords = [
      "chest pain",
      "shortness of breath",
      "fainting",
      "seizure",
      "severe bleeding",
      "one-sided weakness",
      "confusion",
    ];

    if (emergencyKeywords.some((k) => lower.includes(k))) {
      return new Response(
        JSON.stringify({
          possible_conditions: [],
          urgency: "high",
          advice:
            "Your symptoms may require urgent medical attention. Please seek immediate care.",
          see_doctor: true,
          emergency: true,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // ─── UPDATED PROMPT: Added strict severity logic ───
    const prompt = `
You are a symptom triage assistant for a telehealth website.

CRITICAL TRIAGE RULES FOR SEVERITY:
The user has reported a symptom severity of ${severity ?? "unknown"} out of 10. You MUST strictly use this to determine the 'urgency' level:
- If severity is 8, 9, or 10: 'urgency' MUST be "high" and 'see_doctor' MUST be true. Severe pain/symptoms are always a medical emergency, even for common ailments like back pain.
- If severity is 5, 6, or 7: 'urgency' MUST be at least "moderate".
- Only assign "low" urgency if the severity is 4 or below AND the symptoms are not life-threatening.

General Rules:
- Do NOT give a diagnosis.
- Only provide possible common conditions.
- Be cautious and concise.
- urgency must be exactly one of: low, moderate, high
- Always return valid JSON only.
- Do not include markdown fences (no \`\`\`json).
- This is not emergency diagnosis.

User input:
Symptoms: ${symptoms}
Age: ${age ?? "unknown"}
Gender: ${gender ?? "unknown"}
Duration in days: ${durationDays ?? "unknown"}
Severity (1-10 scale): ${severity ?? "unknown"}

Return JSON in exactly this shape:
{
  "possible_conditions": ["string"],
  "urgency": "low | moderate | high",
  "advice": "string",
  "see_doctor": true
}
`;

    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${Deno.env.get("GROQ_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.1-8b-instant",
        temperature: 0.2, // Kept low for deterministic JSON output
        messages: [
          {
            role: "system",
            content: "You are a careful health triage assistant. Return JSON only.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
      }),
    });

    const groqData = await groqRes.json();

    if (!groqRes.ok) {
      console.error("Groq API error:", groqData);
      return new Response(
        JSON.stringify({ error: "Failed to analyze symptoms." }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const raw = groqData?.choices?.[0]?.message?.content || "{}";

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = {
        possible_conditions: [],
        urgency: "moderate",
        advice: "Unable to analyze symptoms. Please consult a doctor.",
        see_doctor: true,
      };
    }

    return new Response(JSON.stringify(parsed), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Symptom checker function error:", err);

    return new Response(JSON.stringify({ error: "Server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});