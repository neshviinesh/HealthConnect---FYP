import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function AdminRoute({ children }) {
  // THE FIX: Changed 'session' to 'user' to match your AuthContext!
  const { user, profile } = useAuth();

  // 1. If there is NO user at all, kick to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // 2. If there IS a user, but the profile hasn't finished downloading yet... WAIT.
  if (user && !profile) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', color: '#1a365d', fontFamily: 'sans-serif' }}>
        <h2>Verifying Admin Credentials... ⏳</h2>
      </div>
    );
  }

  // 3. Once the profile fully loads, check if they are the boss
  if (profile.role !== "admin") {
    // If they aren't an admin, kick them back to their respective dashboards
    if (profile.role === "doctor") {
      return <Navigate to="/dashboard/doctor" replace />;
    }
    return <Navigate to="/dashboard/patient" replace />;
  }

  // 4. If they pass, open the door to the Admin Dashboard!
  return children;
}