import { createContext, useContext, useEffect, useState, useRef } from "react";
import { supabase } from "../lib/supabaseClient";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileReady, setProfileReady] = useState(false);

  const activeUserId = useRef(null);

  async function fetchProfile(userId) {
    setProfileReady(false);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (error) {
        console.error("fetchProfile error:", error.message);
        setProfile(null);
        return;
      }
      setProfile(data || null);
    } catch (e) {
      console.error("fetchProfile exception:", e);
      setProfile(null);
    } finally {
      setProfileReady(true);
    }
  }

  async function refreshProfile() {
    if (!user?.id) return null;
    return await fetchProfile(user.id);
  }

  async function logout() {
    try {
      // ── WIPING T&C MEMORY ON LOGOUT ──
      sessionStorage.removeItem("tnc_accepted");
      
      await supabase.auth.signOut({ scope: "local" });
    } catch (e) {
      console.warn("Logout error:", e);
    } finally {
      setUser(null);
      setProfile(null);
      setProfileReady(false);
      activeUserId.current = null;
    }
  }

  useEffect(() => {
    let mounted = true;

    async function handleSession(session) {
      const sessionUser = session?.user ?? null;

      if (sessionUser && activeUserId.current === sessionUser.id) {
        // If the email just got confirmed, we might need to refresh even if ID is same
        // But usually, onAuthStateChange handles the 'SIGNED_IN' event after confirmation
        return; 
      }

      setUser(sessionUser);

      if (sessionUser) {
        activeUserId.current = sessionUser.id;
        await fetchProfile(sessionUser.id);
      } else {
        activeUserId.current = null;
        setProfile(null);
        setProfileReady(true);
      }

      if (mounted) setLoading(false);
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) handleSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      
      console.log("🔄 SUPABASE EVENT:", event);
      
      // If a user confirms their email, Supabase fires 'SIGNED_IN' or 'USER_UPDATED'
      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        handleSession(session);
      }
      
      if (event === "SIGNED_OUT") {
        handleSession(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // ✅ HELPER STATES for your UI (ProtectedRoutes)
  // These make it very easy to check the user's progress
  const isEmailConfirmed = !!user?.email_confirmed_at;
  const isApproved = !!profile?.is_verified;
  const userRole = profile?.role || null;

  return (
    <AuthContext.Provider
      value={{ 
        user, 
        profile, 
        loading, 
        profileReady, 
        logout, 
        refreshProfile,
        // New helper flags
        isEmailConfirmed,
        isApproved,
        userRole
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}