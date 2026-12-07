import { supabase } from "./supabaseClient";

export async function createNotification({
  userId,
  title,
  message,
  type,
  relatedAppointmentId = null,
}) {
  // 🚨 1. Safety Check: Did the UI forget to send the User ID?
  if (!userId) {
    alert("❌ ERROR: createNotification was called, but userId is missing/undefined!");
    return { success: false };
  }

  const { error } = await supabase.from("notifications").insert({
    user_id: userId,
    title,
    message,
    type,
    related_appointment_id: relatedAppointmentId,
  });

  // 🚨 2. Supabase Check: Did the database reject the insert?
  if (error) {
    alert("❌ SUPABASE REJECTED IT: " + error.message);
    console.error("Notification insert error:", error.message);
    return { success: false, error };
  }

  return { success: true };
}