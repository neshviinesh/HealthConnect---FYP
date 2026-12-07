import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";

export default function GlobalNotificationListener() {
  const { user } = useAuth();
  const [toast, setToast] = useState(null);

  // ── 1. SUPABASE DATABASE LISTENER ──
  useEffect(() => {
    // If no user is logged in, don't listen
    if (!user) return;

    console.log("🎧 Listening for real-time notifications...");

    const channel = supabase
      .channel("realtime-notifications")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`, // CRITICAL: Only listen for THIS user's alerts
        },
        (payload) => {
          console.log("🔔 BING! New notification:", payload.new);
          
          setToast(payload.new);

          // Auto-hide the database toast after 6 seconds
          setTimeout(() => {
            setToast(null);
          }, 6000);
        }
      )
      .subscribe();

    // Cleanup listener when component unmounts
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // ── 2. LOCAL UI EVENT LISTENER ──
  useEffect(() => {
    const handleLocalToast = (event) => {
      setToast(event.detail);
      
      // Auto-hide UI toasts after 4 seconds (feels snappier)
      setTimeout(() => {
        setToast(null);
      }, 4000); 
    };

    window.addEventListener("show-local-toast", handleLocalToast);

    return () => {
      window.removeEventListener("show-local-toast", handleLocalToast);
    };
  }, []);

  // If there is no active notification, render nothing
  if (!toast) return null;

  // ── 3A. CENTERED POPUP LAYOUT (For Big Actions) ──
  if (toast.layout === "center") {
    return (
      <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm transition-all duration-300 ease-out animate-in fade-in">
        <div className="flex w-full max-w-sm transform flex-col items-center gap-4 rounded-3xl bg-white p-8 text-center shadow-2xl animate-in zoom-in-95">
          
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-50 text-4xl text-green-600 shadow-inner">
            {toast.type === "success" ? "" : toast.type === "error" ? "❌" : "🔔"}
          </div>

          <div>
            <h3 className="text-xl font-bold text-slate-900">{toast.title}</h3>
            <p className="mt-2 text-sm font-medium leading-relaxed text-slate-500">
              {toast.message}
            </p>
          </div>

          <button 
            onClick={() => setToast(null)}
            className="mt-4 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white transition-transform hover:scale-[1.02] active:scale-95"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  // ── 3B. STANDARD CORNER TOAST LAYOUT (For Background Alerts) ──
  return (
    <div className="fixed top-24 right-6 z-[99999] flex w-80 max-w-sm transform flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl transition-all duration-500 ease-out animate-in slide-in-from-top-5 sm:slide-in-from-right-8">
      <div className="flex items-start gap-4">
        
        {/* Dynamic Icon based on notification type */}
        <div className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
          {toast.type === "success" ? "✅" : 
           toast.type === "error" ? "❌" :
           toast.type === "appointment_reminder" ? "⏰" : 
           toast.type === "payment_required" ? "💳" : 
           toast.type === "consultation_completed" ? "✅" : "🔔"}
        </div>

        <div className="flex-1">
          <h3 className="text-sm font-bold text-slate-900">{toast.title}</h3>
          <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600">
            {toast.message}
          </p>
        </div>

        {/* Close Button */}
        <button 
          onClick={() => setToast(null)}
          className="shrink-0 text-slate-400 hover:text-slate-600"
        >
          ✕
        </button>
      </div>
    </div>
  );
}