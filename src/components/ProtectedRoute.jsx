import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children }) {
  const { user, loading, profileReady, isEmailConfirmed } = useAuth();

  if (loading || !profileReady) return <div className="p-6">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;

  // ✅ NEW GATE: If logged in but email is not confirmed, send to success/info page
  if (!isEmailConfirmed) {
    return <Navigate to="/register-success" replace />;
  }

  return children;
}