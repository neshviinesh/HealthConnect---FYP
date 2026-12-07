import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function RoleRoute({ allow, children }) {
  const { user, profile, loading, profileReady, isEmailConfirmed, isApproved } = useAuth();

  // 1. Log the exact state on every render (Kept exactly as you had it)
  console.log("🚦 RoleRoute State:", { loading, profileReady, user: user?.id, profile: profile?.role, allow });

  if (loading || !profileReady) {
    return <div className="p-6">Loading...</div>;
  }

  if (!user) {
    console.warn("❌ Kicked out: No user session found.");
    return <Navigate to="/login" replace />;
  }

  // ✅ NEW GATE: Email must be confirmed before role checking
  if (!isEmailConfirmed) {
    return <Navigate to="/register-success" replace />;
  }

  if (!profile) {
    console.warn("❌ Kicked out: User is logged in, but PROFILE is null.");
    return <Navigate to="/" replace />;
  }

  // ✅ NEW GATE: If user is a Doctor but NOT approved by admin
  // Patients are auto-approved in our previous step, so this only stops Doctors.
  if (profile.role === "doctor" && !isApproved) {
    console.warn("⏳ Kicked out: Doctor account pending admin approval.");
    return <Navigate to="/pending-approval" replace />;
  }

  const allowedRoles = Array.isArray(allow) ? allow : [allow];
  
  if (!allowedRoles.includes(profile.role)) {
    console.warn(`❌ Kicked out: Profile role '${profile.role}' is not in allowed list [${allowedRoles}]`);
    return <Navigate to="/" replace />;
  }

  console.log("✅ RoleRoute Passed! Rendering children.");
  return children;
}