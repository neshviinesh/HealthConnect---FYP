import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";

import RoleRoute from "./components/RoleRoute";
import PatientDashboard from "./pages/PatientDashboard";
import DoctorDashboard from "./pages/DoctorDashboard";
import BookAppointment from "./pages/BookAppointment";
import RegisterSuccess from "./pages/RegisterSuccess";
import Home from "./pages/Home";
import Services from "./pages/Services";
import Doctors from "./pages/Doctors";
import DoctorProfile from "./pages/DoctorProfile";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Login from "./pages/Login";
import RegisterChoice from "./pages/RegisterChoice";
import RegisterPatient from "./pages/RegisterPatient";
import RegisterDoctor from "./pages/RegisterDoctor";
import PatientAppointments from "./pages/PatientAppointments";
import PatientAppointmentDetails from "./pages/PatientAppointmentDetails";
import DoctorAppointments from "./pages/DoctorAppointments";
import DoctorAppointmentDetails from "./pages/DoctorAppointmentDetails";
import DoctorAvailability from "./pages/DoctorAvailability";
import PatientProfile from "./pages/PatientProfile";
import DoctorProfileManagement from "./pages/DoctorProfileManagement";
import Notifications from "./pages/Notifications";
import ConsultationRoom from "./pages/ConsultationRoom";
import ConsultationCall from "./pages/ConsultationCall";
import Articles from "./pages/Articles";
import ArticleDetails from "./pages/ArticleDetails";
import SymptomCheckerPage from "./pages/SymptomCheckerPage";
import CompleteConsultation from "./pages/CompleteConsultation";
import DoctorAnalytics from "./pages/DoctorAnalytics";
import GlobalNotificationListener from "./components/GlobalNotificationListener";
import { AuthProvider } from "./context/AuthContext";
import AuthCallback from "./components/AuthCallback";
import PendingApproval from "./pages/PendingApproval";
import AdminDashboard from "./pages/AdminDashboard";
import AdminRoute from "./components/AdminRoute";
import ClinicalGuidelines from './pages/ClinicalGuidelines';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsOfService from './pages/TermsOfService';



export default function App() {
  return (
    <BrowserRouter>
      {/* 🚨 THE GLOBAL LISTENER GOES HERE 🚨 */}
      <GlobalNotificationListener />
      
      <Navbar />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/services" element={<Services />} />
        <Route path="/doctors" element={<Doctors />} />
        <Route path="/doctors/:id" element={<DoctorProfile />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />

        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<RegisterChoice />} />
        <Route path="/register/patient" element={<RegisterPatient />} />
        <Route path="/register/doctor" element={<RegisterDoctor />} />
        <Route path="/register-success" element={<RegisterSuccess />} />


        <Route
          path="/dashboard/patient"
          element={
            <RoleRoute allow="patient">
              <PatientDashboard />
            </RoleRoute>
          }
        />

        <Route
          path="/dashboard/doctor"
          element={
            <RoleRoute allow="doctor">
              <DoctorDashboard />
            </RoleRoute>
          }
        />

        <Route
          path="/book/:doctorId"
          element={
            <RoleRoute allow="patient">
              <BookAppointment />
            </RoleRoute>
          }
        />

        <Route
          path="/appointments/patient"
          element={
            <RoleRoute allow="patient">
              <PatientAppointments />
            </RoleRoute>
          }
        />

        <Route
          path="/appointments/patient/:id"
          element={
            <RoleRoute allow="patient">
              <PatientAppointmentDetails />
            </RoleRoute>
          }
        />

        <Route
          path="/appointments/doctor"
          element={
            <RoleRoute allow="doctor">
              <DoctorAppointments />
            </RoleRoute>
          }
        />

        <Route
          path="/appointments/doctor/:id"
          element={
            <RoleRoute allow="doctor">
              <DoctorAppointmentDetails />
            </RoleRoute>
          }
        />

        <Route
          path="/doctor/availability"
          element={
            <RoleRoute allow="doctor">
              <DoctorAvailability />
            </RoleRoute>
          }
        />

        <Route
          path="/profile/patient"
          element={
            <RoleRoute allow="patient">
              <PatientProfile />
            </RoleRoute>
          }
        />

        <Route
          path="/profile/doctor"
          element={
            <RoleRoute allow="doctor">
              <DoctorProfileManagement />
            </RoleRoute>
          }
        />

        <Route
          path="/notifications"
          element={
            <RoleRoute allow={["patient", "doctor"]}>
              <Notifications />
            </RoleRoute>
          }
        />

        <Route
          path="/consultation/:appointmentId"
          element={
            <RoleRoute allow={["patient", "doctor"]}>
              <ConsultationRoom />
            </RoleRoute>
          }
        />

        <Route
          path="/consultation/:appointmentId/call"
          element={
            <RoleRoute allow={["patient", "doctor"]}>
              <ConsultationCall />
            </RoleRoute>
          }
        />
        <Route path="/articles" element={<Articles />} />
        <Route path="/articles/:slug" element={<ArticleDetails />} />
        <Route path="/symptom-checker" element={<SymptomCheckerPage />} />
        <Route path="/doctor/complete/:appointmentId" element={<CompleteConsultation />} />
        <Route path="/analytics/doctor" element={<DoctorAnalytics />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/provider/guidelines" element={<ClinicalGuidelines />} />
        <Route path="/pending-approval" element={<PendingApproval />} />
        <Route 
          path="/dashboard/admin" 
          element={
            <AdminRoute>
              <AdminDashboard />
            </AdminRoute>
          } 
        />

      </Routes>
    </BrowserRouter>
  );
}