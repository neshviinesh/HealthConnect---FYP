import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "./supabaseClient"; // Update this import to match your app

export default function DashboardRouter() {
  const [loading, setLoading] = useState(true);
  const [targetRoute, setTargetRoute] = useState(null);

  useEffect(() => {
    const routeTraffic = async () => {
      try {
        // 1. Check if they are logged in at all
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
          // Not logged in? Send to login page.
          setTargetRoute("/login");
          setLoading(false);
          return;
        }

        // 2. They are logged in! Now, are they a doctor or a patient?
        // Let's check their profile in your database
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("role") // Assuming you have a 'role' column like 'doctor' or 'patient'
          .eq("id", session.user.id)
          .single();

        if (profile?.role === "doctor") {
          setTargetRoute("/dashboard/doctor");
        } else {
          // Default to patient dashboard
          setTargetRoute("/dashboard/patient");
        }
      } catch (err) {
        console.error("Routing error:", err);
        setTargetRoute("/login"); // Fallback to login if something breaks
      } finally {
        setLoading(false);
      }
    };

    routeTraffic();
  }, []);

  // Show a blank screen or a loading spinner while it figures out where to send them (takes milliseconds)
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: '20vh' }}>
        <h2>Loading your dashboard...</h2>
      </div>
    );
  }

  // Instantly redirect them to the correct page!
  return <Navigate to={targetRoute} replace />;
}