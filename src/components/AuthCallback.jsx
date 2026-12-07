import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

export default function AuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    const processVerification = async () => {
      try {
        // 1. Check if there is a verification 'code' in the URL
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');

        if (code) {
          // 2. We MUST exchange this code with Supabase to finalize the email verification!
          await supabase.auth.exchangeCodeForSession(code);
        } else {
          // If using an older hash-based URL (#access_token), just give it half a second to process
          await new Promise(resolve => setTimeout(resolve, 500));
        }

        // 3. NOW that the database knows you are verified, it is safe to wipe the session
        await supabase.auth.signOut();

        // 4. Send them to login
        navigate("/login", { 
          replace: true, 
          state: { verifiedMsg: "Email verified successfully! Please log in to continue." } 
        });

      } catch (error) {
        console.error("Verification error:", error);
        navigate("/login", { replace: true });
      }
    };

    processVerification();
  }, [navigate]);

  return (
    <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', fontFamily: 'sans-serif', color: '#1a365d' }}>
      <h2>Verifying your email securely... 🔒</h2>
    </div>
  );
}
