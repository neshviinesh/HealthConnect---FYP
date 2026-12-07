import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { createNotification } from "../lib/notifications";
import { requestFirebaseToken } from "../lib/firebase";
import { motion, AnimatePresence } from "framer-motion";

export default function ConsultationRoom() {
  const { appointmentId } = useParams();
  const { user, profile } = useAuth();

  const [appointment, setAppointment] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState("");

  const [recordId, setRecordId] = useState(null);
  const [notes, setNotes] = useState("");
  const [prescriptionText, setPrescriptionText] = useState(""); 
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [treatmentPlan, setTreatmentPlan] = useState("");
  const [medicationResponse, setMedicationResponse] = useState("");
  const [followUpPlan, setFollowUpPlan] = useState("");
  const [doctorPrivateNotes, setDoctorPrivateNotes] = useState("");
  const [isFinalized, setIsFinalized] = useState(false);

  // Structured medications
  const [patientMedications, setPatientMedications] = useState([]);

  const [consultationFee, setConsultationFee] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState("unpaid");

  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachmentName, setAttachmentName] = useState("");

  const [previousRecords, setPreviousRecords] = useState([]);
  const [expandedRecordId, setExpandedRecordId] = useState(null);
  const [selectedPastRecord, setSelectedPastRecord] = useState(null);

  // E-Prescription Modal State
  const [showEScriptModal, setShowEScriptModal] = useState(false);

  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [hasReviewed, setHasReviewed] = useState(false);
  const [reviewData, setReviewData] = useState(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMsg, setReviewMsg] = useState("");

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // ── Notifications & Toast State ──
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [isTogglingAlerts, setIsTogglingAlerts] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [isTogglingEmail, setIsTogglingEmail] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  const bottomRef = useRef(null);

  const isDoctor = profile?.role === "doctor";

  const isCompleted =
    appointment?.status === "completed" ||
    appointment?.consultation_status === "completed";

  const isLocked = !isDoctor && paymentStatus === "unpaid" && consultationFee > 0;

  const endedAtDate = appointment?.ended_at ? new Date(appointment.ended_at) : null;
  const isWithin24Hours = endedAtDate && (new Date() - endedAtDate) < 24 * 60 * 60 * 1000;

  const canChat = appointment?.consultation_status === "active" || (isCompleted && isWithin24Hours);

  function showToast(msg) {
    setToastMessage(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  }

  async function handleToggleNotifications() {
    setIsTogglingAlerts(true);
    try {
      if (notificationsEnabled) {
        const { error } = await supabase.from('profiles').update({ fcm_token: null }).eq('id', user.id);
        if (error) throw error;
        setNotificationsEnabled(false);
        showToast("Push notifications disabled.");
      } else {
        const token = await requestFirebaseToken();
        if (token) {
          const { error } = await supabase.from('profiles').update({ fcm_token: token }).eq('id', user.id);
          if (error) throw error;
          setNotificationsEnabled(true);
          showToast("Alerts enabled on this device.");
        }
      }
    } catch (e) {
      console.error("Error toggling notifications:", e);
      alert("Failed to update notification settings.");
    } finally {
      setIsTogglingAlerts(false);
    }
  }

  async function handleToggleEmail() {
    setIsTogglingEmail(true);
    try {
      const newVal = !emailEnabled;
      const { error } = await supabase.from('profiles').update({ email_alerts: newVal }).eq('id', user.id);
      if (error) throw error;
      
      setEmailEnabled(newVal);
      showToast(newVal ? "Email notifications enabled ✉️" : "Email notifications disabled 🔕");
    } catch (e) {
      console.error("Error toggling email:", e);
      showToast("Failed to update email settings.");
    } finally {
      setIsTogglingEmail(false);
    }
  }

  useEffect(() => {
    async function loadRoom() {
      if (!user || !appointmentId) return;
      setLoading(true);
      setErrorMsg("");
      setSuccessMsg("");

      // Fetch Notification Settings
      const { data: profData } = await supabase
        .from("profiles")
        .select("fcm_token, email_alerts")
        .eq("id", user.id)
        .single();
      
      if (profData) {
        setNotificationsEnabled(!!profData.fcm_token);
        setEmailEnabled(profData.email_alerts !== false);
      }

      const { data: appointmentData, error: appointmentError } = await supabase
        .from("appointments").select("*").eq("id", appointmentId).single();

      if (appointmentError || !appointmentData) {
        setErrorMsg("Consultation room not found.");
        setLoading(false);
        return;
      }

      const isParticipant = appointmentData.patient_id === user.id || appointmentData.doctor_id === user.id;
      if (!isParticipant) { setErrorMsg("You are not allowed to access this consultation room."); setLoading(false); return; }
      if (appointmentData.status !== "confirmed" && appointmentData.status !== "completed") {
        setErrorMsg("Consultation is only available for confirmed appointments."); setLoading(false); return;
      }

      // Fetch expanded profiles for the E-prescription rendering
      const { data: doctorData } = await supabase.from("profiles").select("full_name, avatar_url, specialization, clinic_name, license_number").eq("id", appointmentData.doctor_id).maybeSingle();
      const { data: patientData } = await supabase.from("profiles").select("full_name, avatar_url, phone_number, age, ic_number").eq("id", appointmentData.patient_id).maybeSingle();

      setAppointment({
        ...appointmentData,
        consultation_status: appointmentData.consultation_status || "waiting",
        doctor_name: doctorData?.full_name || "Doctor",
        doctor_avatar: doctorData?.avatar_url || "",
        doctor_specialization: doctorData?.specialization || "-",
        doctor_clinic: doctorData?.clinic_name || "-",
        doctor_license: doctorData?.license_number || "Pending",
        patient_name: patientData?.full_name || "Patient",
        patient_avatar: patientData?.avatar_url || "",
        patient_phone: patientData?.phone_number || "-",
        patient_age: patientData?.age || "N/A",
        patient_ic: patientData?.ic_number || "N/A",
      });

      const { data: messageData, error: messageError } = await supabase.from("consultation_messages").select("*").eq("appointment_id", appointmentId).order("created_at", { ascending: true });
      if (!messageError) setMessages(messageData || []);

      const { data: recordData } = await supabase.from("consultation_records").select("*").eq("appointment_id", appointmentId).maybeSingle();
      if (recordData) {
        setRecordId(recordData.id);
        setNotes(recordData.notes || "");
        setPrescriptionText(recordData.prescription || "");
        setChiefComplaint(recordData.chief_complaint || "");
        setSymptoms(recordData.symptoms || "");
        setDiagnosis(recordData.diagnosis || "");
        setTreatmentPlan(recordData.treatment_plan || "");
        setMedicationResponse(recordData.medication_response || "");
        setFollowUpPlan(recordData.follow_up_plan || "");
        setDoctorPrivateNotes(recordData.doctor_private_notes || "");
        setIsFinalized(recordData.is_finalized || false);
        setAttachmentUrl(recordData.attachment_url || "");
        setAttachmentName(recordData.attachment_name || "");
        setConsultationFee(parseFloat(recordData.consultation_fee) || 0);
        setPaymentStatus(recordData.payment_status || "unpaid");
      }

      const { data: medsData } = await supabase.from("patient_medications").select("*").eq("appointment_id", appointmentId).order("created_at", { ascending: true });
      if (medsData) setPatientMedications(medsData);

      const { data: revData } = await supabase.from("patient_reviews").select("*").eq("appointment_id", appointmentId).maybeSingle();
      if (revData) { setHasReviewed(true); setReviewData(revData); setRating(revData.rating); setReviewComment(revData.comment || ""); }

      if (profile?.role === "doctor") {
        const { data: previousRecordData } = await supabase.from("consultation_records").select("*").eq("patient_id", appointmentData.patient_id).neq("appointment_id", appointmentId).order("consultation_date", { ascending: false });
        if (previousRecordData) setPreviousRecords(previousRecordData || []);
      }

      setLoading(false);
    }
    loadRoom();
  }, [appointmentId, user, profile]);

  useEffect(() => {
    if (!appointmentId) return;

    const messageChannel = supabase.channel(`consultation-room-${appointmentId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "consultation_messages", filter: `appointment_id=eq.${appointmentId}` },
        (payload) => { setMessages((prev) => { const exists = prev.some((msg) => msg.id === payload.new.id); if (exists) return prev; return [...prev, payload.new]; }); })
      .subscribe();

    const appointmentChannel = supabase.channel(`consultation-appointment-${appointmentId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "appointments", filter: `id=eq.${appointmentId}` },
        (payload) => { setAppointment((prev) => prev ? { ...prev, ...payload.new, consultation_status: payload.new.consultation_status || prev.consultation_status } : prev); })
      .subscribe();

    const recordChannel = supabase.channel(`consultation-record-${appointmentId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "consultation_records", filter: `appointment_id=eq.${appointmentId}` },
        (payload) => {
          const newRec = payload.new;
          if (newRec && newRec.id) {
            setRecordId(newRec.id);
            setNotes(newRec.notes || "");
            setPrescriptionText(newRec.prescription || "");
            setChiefComplaint(newRec.chief_complaint || "");
            setSymptoms(newRec.symptoms || "");
            setDiagnosis(newRec.diagnosis || "");
            setTreatmentPlan(newRec.treatment_plan || "");
            setMedicationResponse(newRec.medication_response || "");
            setFollowUpPlan(newRec.follow_up_plan || "");
            setDoctorPrivateNotes(newRec.doctor_private_notes || "");
            setIsFinalized(newRec.is_finalized || false);
            setConsultationFee(parseFloat(newRec.consultation_fee) || 0);
            setPaymentStatus(newRec.payment_status || "unpaid");
          }
        })
      .subscribe();

    const medsChannel = supabase.channel(`consultation-meds-${appointmentId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "patient_medications", filter: `appointment_id=eq.${appointmentId}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setPatientMedications(prev => [...prev, payload.new]);
          } else if (payload.eventType === 'UPDATE') {
            setPatientMedications(prev => prev.map(m => m.id === payload.new.id ? payload.new : m));
          } else if (payload.eventType === 'DELETE') {
            setPatientMedications(prev => prev.filter(m => m.id !== payload.old.id));
          }
        })
      .subscribe();

    return () => { 
      supabase.removeChannel(messageChannel); 
      supabase.removeChannel(appointmentChannel); 
      supabase.removeChannel(recordChannel);
      supabase.removeChannel(medsChannel);
    };
  }, [appointmentId]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function handleStartConsultation() {
    if (!appointment || profile?.role !== "doctor") return;
    setErrorMsg(""); setSuccessMsg("");
    try {
      const { error } = await supabase.from("appointments").update({ consultation_status: "active" }).eq("id", appointment.id).eq("doctor_id", user.id);
      if (error) throw error;
      setAppointment((prev) => ({ ...prev, consultation_status: "active" }));
      await createNotification({ userId: appointment.patient_id, title: "Consultation Started", message: `Dr. ${appointment.doctor_name} started your consultation.`, type: "consultation_started", relatedAppointmentId: appointment.id });
      setSuccessMsg("Consultation started. You can open the call page now.");
    } catch (e) { setErrorMsg(e.message || "Failed to start consultation."); }
  }

  async function handleEndConsultation() {
    if (!appointment || profile?.role !== "doctor") return;
    setCompleting(true); setErrorMsg(""); setSuccessMsg("");
    try {
      const { error } = await supabase.from("appointments").update({ consultation_status: "completed", status: "completed", ended_at: new Date().toISOString() }).eq("id", appointment.id).eq("doctor_id", user.id);
      if (error) throw error;
      setAppointment((prev) => ({ ...prev, consultation_status: "completed", status: "completed", ended_at: new Date().toISOString() }));
      try {
        await createNotification({ userId: appointment.patient_id, title: "Consultation Completed", message: `Your consultation with Dr. ${appointment.doctor_name} has been completed.`, type: "consultation_completed", relatedAppointmentId: appointment.id });
        await createNotification({ userId: appointment.patient_id, title: "Rate Your Experience", message: `Please take a moment to rate your consultation with Dr. ${appointment.doctor_name}.`, type: "review_request", relatedAppointmentId: appointment.id });
        if (consultationFee > 0 && paymentStatus === "unpaid") {
          await createNotification({ userId: appointment.patient_id, title: "Payment Required", message: `Please complete the payment of RM ${Number(consultationFee).toFixed(2)} to unlock your diagnosis and prescription from Dr. ${appointment.doctor_name}.`, type: "payment_required", relatedAppointmentId: appointment.id });
        }
      } catch (notifError) { console.error("Notification Error (End Consult):", notifError); }
      setSuccessMsg("Consultation ended and appointment marked as completed.");
    } catch (e) { console.error("End consultation error:", e); setErrorMsg(e.message || "Failed to end consultation."); }
    finally { setCompleting(false); }
  }

  async function sendMessage(e) {
    e.preventDefault();
    if (!messageInput.trim() || !user || !appointment) return;
    const endedAtDateCheck = appointment.ended_at ? new Date(appointment.ended_at) : null;
    const isWithin24hCheck = endedAtDateCheck && (new Date() - endedAtDateCheck) < 24 * 60 * 60 * 1000;
    const hasPermission = appointment.consultation_status === "active" || (appointment.status === "completed" && isWithin24hCheck);
    if (!hasPermission) return;
    setSending(true); setErrorMsg("");
    const { data, error } = await supabase.from("consultation_messages").insert({ appointment_id: appointment.id, sender_id: user.id, message: messageInput.trim() }).select().single();
    setSending(false);
    if (error) { setErrorMsg(error.message); return; }
    setMessages((prev) => { const exists = prev.some((msg) => msg.id === data.id); if (exists) return prev; return [...prev, data]; });
    setMessageInput("");
    const recipientId = user.id === appointment.doctor_id ? appointment.patient_id : appointment.doctor_id;
    const senderName = profile?.role === "doctor" ? `Dr. ${appointment.doctor_name}` : appointment.patient_name;
    await createNotification({ userId: recipientId, title: "New Consultation Message", message: `${senderName} sent you a new message in the consultation room.`, type: "consultation_message", relatedAppointmentId: appointment.id });
  }

  const handlePayment = async () => {
    try {
      setIsRedirecting(true);
      const returnUrl = window.location.origin + window.location.pathname;
      const { data, error } = await supabase.functions.invoke('create-checkout', { body: { appointmentId: appointment.id, fee: consultationFee, returnUrl } });
      if (error) throw error;
      if (data?.url) window.location.href = data.url;
      else throw new Error("No checkout URL returned from Stripe.");
    } catch (err) { console.error("Payment redirect error:", err); alert("Could not start payment."); setIsRedirecting(false); }
  };

  async function handleSubmitReview(e) {
    e.preventDefault();
    if (rating === 0) { setReviewMsg("Please select a rating first."); return; }
    setSubmittingReview(true); setReviewMsg("");
    try {
      const { error } = await supabase.from("patient_reviews").insert({ appointment_id: appointment.id, doctor_id: appointment.doctor_id, patient_id: user.id, rating, comment: reviewComment.trim() || null });
      if (error) throw error;
      setHasReviewed(true); setReviewData({ rating, comment: reviewComment });
      try {
        await createNotification({ userId: appointment.doctor_id, title: "New Patient Feedback", message: `${appointment.patient_name} just left a ${rating}-star review for your recent consultation.`, type: "review_received", relatedAppointmentId: appointment.id });
      } catch (notifError) { console.error("Notification Error (Submit Review):", notifError); }
    } catch (err) { console.error("Review submission error:", err); setReviewMsg("Failed to submit review: " + err.message); }
    finally { setSubmittingReview(false); }
  }

  const userName = profile?.full_name?.trim() || "User";
  const clinicName = profile?.clinic_name || "HealthConnect Clinic";
  const userInitials = userName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  const navLinks = isDoctor ? [
    { to: "/dashboard/doctor",  icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>, label: "Dashboard" },
    { to: "/appointments/doctor", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>, label: "Appointments", active: true },
    { to: "/doctor/availability", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/></svg>, label: "Availability" },
    { to: "/profile/doctor",      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>, label: "My Profile"   },
    { to: "/analytics/doctor",    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>, label: "Analytics"    },
  ] : [
    { to: "/dashboard/patient",  icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>, label: "Dashboard" },
    { to: "/appointments/patient", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>, label: "Appointments", active: true },
    { to: "/doctors", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>, label: "Find a Doctor" },
    { to: "/profile/patient",      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>, label: "My Profile"   },
  ];

  if (loading) {
    return (
      <div className="loading-screen">
        <style>{`
          .loading-screen { display:flex; min-height:100vh; background:#f8fafc; align-items:center; justify-content:center; flex-direction:column; gap:20px; font-family:'DM Sans',sans-serif; }
          .loading-pulse { width:56px; height:56px; border-radius:50%; background:linear-gradient(135deg,#0284c7,#0ea5e9); animation:pulse-ring 1.4s ease infinite; box-shadow:0 0 0 0 rgba(2,132,199,0.4); }
          @keyframes pulse-ring { 0%{box-shadow:0 0 0 0 rgba(2,132,199,0.4);} 70%{box-shadow:0 0 0 20px rgba(2,132,199,0);} 100%{box-shadow:0 0 0 0 rgba(2,132,199,0);} }
          .loading-text { font-size:15px; font-weight:600; color:#64748b; letter-spacing:0.03em; }
        `}</style>
        <div className="loading-pulse" />
        <p className="loading-text">Loading consultation room...</p>
      </div>
    );
  }

  if (errorMsg && !appointment) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
        <p style={{ fontWeight: 700, fontSize: 20, color: '#082f49', fontFamily: "'DM Sans', sans-serif" }}>{errorMsg}</p>
        <Link to="/" style={{ marginTop: 16, color: '#0284c7', textDecoration: 'none', fontWeight: 600, fontFamily: "'DM Sans', sans-serif" }}>← Back to Home</Link>
      </div>
    );
  }

  const dt = new Date(appointment.appointment_time);
  
  const statusInfo = {
    active: { bg: "#f0fdf4", border: "#bbf7d0", text: "#16a34a", dot: "#22c55e", label: "Active" },
    completed: { bg: "#f0f9ff", border: "#bae6fd", text: "#0284c7", dot: "#0ea5e9", label: "Completed" },
    waiting: { bg: "#fffbeb", border: "#fde68a", text: "#d97706", dot: "#f59e0b", label: "Waiting" },
  }[appointment.consultation_status || "waiting"] || { bg: "#f8fafc", border: "#e2e8f0", text: "#64748b", dot: "#94a3b8", label: appointment.consultation_status };

  const ratingLabels = ["", "Poor", "Fair", "Good", "Great", "Excellent"];
  const ratingColors = ["", "#dc2626", "#d97706", "#eab308", "#10b981", "#0284c7"];

  const participantName = isDoctor ? appointment.patient_name : `Dr. ${appointment.doctor_name}`;
  const participantRole = isDoctor ? "Patient" : appointment.doctor_specialization || "Specialist";
  const participantAvatar = isDoctor ? appointment.patient_avatar : appointment.doctor_avatar;

  // FORMATTING THE PRESCRIPTION FOR DISPLAY
  let displayPrescription = prescriptionText;
  if (patientMedications.length > 0) {
    const medsList = patientMedications.map(m => `• ${m.name} ${m.dosage ? `(${m.dosage})` : ''}`).join('\n');
    displayPrescription = displayPrescription 
      ? `${displayPrescription}\n\nMedications:\n${medsList}` 
      : medsList;
  }

  const hasPrescriptionData = patientMedications.length > 0 || prescriptionText?.trim().length > 0;

  return (
    <div className="pd-layout">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --b950: #082f49; --b900: #0c4a6e; --b800: #075985; --b700: #0369a1;
          --b600: #0284c7; --b500: #0ea5e9; --b400: #38bdf8; --b300: #7dd3fc;
          --b200: #bae6fd; --b100: #e0f2fe; --b50:  #f0f9ff; --white: #ffffff;
          --sans: 'DM Sans', sans-serif; --serif: 'Fraunces', serif;
          --ease: cubic-bezier(0.16, 1, 0.3, 1);
          --shadow-md: 0 4px 16px rgba(8,47,73,0.08), 0 2px 6px rgba(8,47,73,0.04);
          --shadow-lg: 0 12px 40px rgba(8,47,73,0.12), 0 4px 12px rgba(8,47,73,0.06);
        }

        .pd-layout { display: flex; min-height: 100vh; font-family: var(--sans); background: #f8fafc; color: var(--b950); }

        /* ════ SIDEBAR ════ */
        .pd-sidebar {
          width: 260px; min-width: 260px; background: var(--white); 
          border-right: 1px solid #e2e8f0; display: flex; flex-direction: column; 
          padding: 32px 20px; position: sticky; top: 0; height: 100vh; overflow-y: auto; flex-shrink: 0;
          z-index: 10;
        }
        .pd-sidebar-profile { display: flex; flex-direction: column; align-items: center; text-align: center; margin-bottom: 32px; }
        .pd-sidebar-avatar {
          width: 88px; height: 88px; border-radius: 24px; background: var(--b50); border: 2px solid var(--b200); color: var(--b700);
          display: flex; align-items: center; justify-content: center; font-size: 32px; font-weight: 700; margin-bottom: 16px; overflow: hidden;
          box-shadow: 0 8px 24px rgba(14,165,233,0.12); 
        }
        .pd-sidebar-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .pd-sidebar-name { font-size: 16px; font-weight: 700; color: var(--b950); margin-bottom: 4px; }
        .pd-sidebar-spec { font-size: 12.5px; color: var(--b600); font-weight: 600; margin-bottom: 4px; }
        .pd-sidebar-clinic { font-size: 12px; color: #64748b; }
        .pd-nav-section { margin-bottom: 28px; }
        .pd-nav-label { font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.1em; padding: 0 12px; margin-bottom: 8px; display: block; }
        .pd-nav-item {
          display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 12px;
          font-size: 14.5px; font-weight: 600; color: #475569; text-decoration: none; cursor: pointer;
          transition: all 0.2s; position: relative; margin-bottom: 4px; border: none; background: none; width: 100%; text-align: left;
        }
        .pd-nav-item:hover { background: var(--b50); color: var(--b900); }
        .pd-nav-item.active { background: var(--b800); color: #fff; box-shadow: 0 4px 12px rgba(7,89,133,0.25); }
        .pd-nav-icon { display: flex; align-items: center; justify-content: center; width: 20px; }

        /* ---- Custom Toggle Switches ---- */
        .pd-toggle-wrapper { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 10px 14px; border-radius: 12px; margin-bottom: 4px; transition: all 0.2s; cursor: pointer; }
        .pd-toggle-wrapper:hover { background: var(--b50); }
        .pd-toggle-label-group { display: flex; align-items: center; gap: 12px; font-size: 14.5px; font-weight: 600; color: #475569; }
        
        .pd-switch { position: relative; display: inline-block; width: 44px; height: 24px; flex-shrink: 0; }
        .pd-switch input { opacity: 0; width: 0; height: 0; }
        .pd-slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: #cbd5e1; transition: .3s; border-radius: 24px; }
        .pd-slider:before { position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px; background-color: white; transition: .3s; border-radius: 50%; box-shadow: 0 2px 4px rgba(0,0,0,0.2); }
        
        .pd-switch input:checked + .pd-slider { background-color: #10b981; } 
        .pd-switch input:focus + .pd-slider { box-shadow: 0 0 1px #10b981; }
        .pd-switch input:checked + .pd-slider:before { transform: translateX(20px); }
        .pd-switch input:disabled + .pd-slider { opacity: 0.5; cursor: not-allowed; }

        /* ---- Bottom toast ---- */
        .pd-bottom-toast { position: fixed; bottom: 32px; left: 50%; transform: translateX(-50%) translateY(80px); z-index: 99999; display: flex; align-items: center; gap: 12px; background: var(--b950); color: #fff; border-radius: 14px; padding: 14px 22px; box-shadow: 0 16px 40px -8px rgba(8,47,73,0.3); font-size: 14.5px; font-weight: 600; font-family: var(--sans); white-space: nowrap; transition: transform 0.4s cubic-bezier(0.34,1.56,0.64,1), opacity 0.4s ease; opacity: 0; pointer-events: none; }
        .pd-bottom-toast.visible { transform: translateX(-50%) translateY(0); opacity: 1; pointer-events: auto; }
        .pd-bottom-toast-icon { width: 28px; height: 28px; border-radius: 8px; background: #10b981; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .pd-bottom-toast-close { background: none; border: none; color: rgba(255,255,255,0.5); cursor: pointer; padding: 2px; display: flex; align-items: center; margin-left: 4px; transition: color 0.15s; }
        .pd-bottom-toast-close:hover { color: #fff; }

        /* ════ MOBILE BOTTOM NAV ════ */
        .pd-mobile-nav {
          display: none; position: fixed; bottom: 0; left: 0; right: 0; background: #fff;
          border-top: 1px solid #e2e8f0; padding: 8px 0 max(8px, env(safe-area-inset-bottom));
          z-index: 100; box-shadow: 0 -4px 24px rgba(8,47,73,0.08);
        }
        .pd-mobile-nav-inner { display: flex; justify-content: space-around; align-items: center; }
        .pd-mobile-nav-item {
          display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px 12px;
          text-decoration: none; cursor: pointer; border: none; background: none; font-family: var(--sans);
          color: #64748b; position: relative; transition: color .15s; min-width: 56px;
        }
        .pd-mobile-nav-item.active { color: var(--b800); }
        .pd-mobile-nav-item.active .pd-mobile-nav-icon { background: var(--b50); color: var(--b700); border-radius: 12px; padding: 6px 16px; }
        .pd-mobile-nav-icon { display: flex; align-items: center; justify-content: center; padding: 6px 16px; }
        .pd-mobile-nav-label { font-size: 10px; font-weight: 700; }

        /* ════ MOBILE TOP HEADER ════ */
        .pd-mobile-header {
          display: none; background: #fff; border-bottom: 1px solid #e2e8f0; padding: 12px 20px;
          position: sticky; top: 0; z-index: 50; align-items: center; justify-content: space-between;
          box-shadow: 0 2px 12px rgba(8,47,73,0.03);
        }
        .pd-mobile-header-left { display: flex; align-items: center; gap: 12px; }
        .pd-mobile-avatar {
          width: 40px; height: 40px; border-radius: 12px; background: var(--b50); border: 1px solid var(--b200);
          display: flex; align-items: center; justify-content: center; color: var(--b700); font-size: 16px; font-weight: 700;
          overflow: hidden; flex-shrink: 0;
        }
        .pd-mobile-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .pd-mobile-header-name { font-size: 15px; font-weight: 700; color: var(--b950); }
        .pd-mobile-header-role { font-size: 12px; color: #64748b; font-weight: 500;}

        /* ════ MAIN CONTENT ════ */
        .pd-main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
        
        .pad-status-pill {
          display: inline-flex; align-items: center; gap: 7px;
          padding: 6px 14px 6px 10px; border-radius: 100px; font-size: 12.5px; font-weight: 700;
          border: 1.5px solid; transition: box-shadow 0.3s;
        }
        .pad-status-dot { width: 7px; height: 7px; border-radius: 50%; animation: statusPulse 2s ease infinite; }
        @keyframes statusPulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.6;transform:scale(1.3)} }

        /* ══════ UNIFIED HERO ══════ */
        .pad-hero {
          background: linear-gradient(145deg, var(--b950) 0%, #0a3d5c 50%, var(--b800) 100%);
          padding: 24px 40px 80px; position: relative; overflow: hidden;
        }
        .pad-hero::before {
          content: ''; position: absolute; inset: 0;
          background: radial-gradient(ellipse 60% 80% at 80% 50%, rgba(14,165,233,0.15) 0%, transparent 60%),
                      radial-gradient(ellipse 40% 60% at 10% 80%, rgba(2,132,199,0.1) 0%, transparent 50%);
          pointer-events: none;
        }
        .pad-hero::after {
          content: ''; position: absolute; bottom: -1px; left: 0; right: 0; height: 48px;
          background: #f8fafc; clip-path: ellipse(55% 100% at 50% 100%);
        }
        .pad-hero-inner { position: relative; z-index: 2; max-width: 96%; margin: 0 auto; }
        
        .pad-hero-top {
          display: flex; align-items: center; justify-content: space-between;
          margin-bottom: 32px; padding-bottom: 20px; border-bottom: 1px solid rgba(255,255,255,0.1);
        }
        .pad-topbar-left { display: flex; align-items: center; gap: 16px; }
        .pad-back-btn {
          display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 600;
          color: rgba(255,255,255,0.8); text-decoration: none; padding: 7px 14px; border-radius: 10px;
          background: transparent; border: 1px solid transparent; transition: all 0.2s var(--ease); white-space: nowrap;
        }
        .pad-back-btn:hover { background: rgba(255,255,255,0.1); border-color: rgba(255,255,255,0.2); color: white; transform: translateX(-2px); }
        .pad-back-btn svg { transition: transform 0.2s var(--ease); }
        .pad-back-btn:hover svg { transform: translateX(-3px); }

        .pad-hero-kicker { font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: var(--b300); margin-bottom: 12px; opacity: 0; animation: slideInUp 0.6s var(--ease) 0.1s both; }
        .pad-hero-title { font-family: var(--serif); font-size: 52px; color: white; font-weight: 300; line-height: 1.05; letter-spacing: -0.025em; margin: 0 0 16px; opacity: 0; animation: slideInUp 0.6s var(--ease) 0.2s both; }
        .pad-hero-title em { font-style: italic; color: var(--b300); }
        .pad-hero-meta { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; opacity: 0; animation: slideInUp 0.6s var(--ease) 0.3s both; }
        .pad-hero-meta-chip { display: inline-flex; align-items: center; gap: 7px; padding: 6px 14px; background: rgba(255,255,255,0.1); backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.15); border-radius: 100px; font-size: 12.5px; color: rgba(255,255,255,0.85); font-weight: 500; }

        @keyframes slideInUp { from { opacity:0; transform: translateY(20px); } to { opacity:1; transform: translateY(0); } }

        /* ══════ CONTENT LAYOUT ══════ */
        .pad-body { width: 100%; max-width: 96%; margin: -32px auto 0; padding: 0 40px 120px; position: relative; z-index: 10; }

        /* ── ALERTS ── */
        .pd-alert { display: flex; align-items: center; gap: 10px; border-radius: 16px; padding: 16px 20px; font-size: 14.5px; font-weight: 500; margin-bottom: 24px; border: 1px solid; animation: slideInUp .3s ease both; }
        .pd-alert-error { background: #fef2f2; border-color: #fecaca; color: #dc2626; }
        .pd-alert-success { background: #f0fdf4; border-color: #bbf7d0; color: #16a34a; }

        /* ── ACTIVE TELECONSULT ZONE ── */
        .tele-zone {
          width: 100%; margin-top: 32px;
          background: linear-gradient(135deg, #0c4a6e 0%, #075985 50%, #0369a1 100%);
          border-radius: 24px; padding: 36px 40px; margin-bottom: 32px;
          display: flex; align-items: center; justify-content: space-between; gap: 24px; flex-wrap: wrap;
          position: relative; overflow: hidden;
          box-shadow: var(--shadow-lg), 0 0 0 1px rgba(56,189,248,0.1);
          opacity: 0; animation: slideInUp 0.6s var(--ease) 0.15s both;
        }
        .tele-zone::before { content: ''; position: absolute; width: 320px; height: 320px; border-radius: 50%; background: radial-gradient(circle, rgba(14,165,233,0.2) 0%, transparent 70%); top: -100px; right: -80px; pointer-events: none; }
        .tele-title { font-family: var(--serif); font-size: 30px; color: white; font-weight: 300; margin: 0 0 10px; position: relative; z-index: 2; }
        .tele-desc { font-size: 14.5px; color: rgba(255,255,255,0.75); margin: 0; max-width: 440px; line-height: 1.6; position: relative; z-index: 2; }
        .tele-btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 10px; padding: 16px 32px; border-radius: 100px;
          font-size: 15px; font-weight: 700; text-decoration: none; cursor: pointer; border: none; position: relative; z-index: 2; 
          background: #10b981; color: white; box-shadow: 0 8px 32px -8px rgba(16,185,129,0.6); transition: all 0.2s;
        }
        .tele-btn:hover { transform: translateY(-2px); box-shadow: 0 16px 40px -8px rgba(16,185,129,0.7); }
        .tele-btn-alt { background: var(--b600); box-shadow: 0 8px 32px -8px rgba(2,132,199,0.6); }
        .tele-btn-alt:hover { background: var(--b700); }
        .tele-btn-danger { background: #dc2626; box-shadow: 0 8px 32px -8px rgba(220,38,38,0.6); }
        .tele-btn-danger:hover { background: #b91c1c; }

        /* ── GRID & SURFACES ── */
        .pad-grid { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 32px; align-items: start; margin-top: 40px; }
        .pd-left-col { display: flex; flex-direction: column; gap: 32px; min-width: 0; }
        .pd-right-col { display: flex; flex-direction: column; gap: 32px; }

        .pd-card {
          background: white; border-radius: 24px; border: 1px solid #e8eef4;
          box-shadow: var(--shadow-md); overflow: hidden;
          display: flex; flex-direction: column;
        }
        .pd-card-header { padding: 24px 32px; border-bottom: 1px solid #f1f5f9; display: flex; align-items: center; justify-content: space-between; background: #fff; }
        .pd-card-title { font-family: var(--serif); font-size: 22px; font-weight: 400; color: var(--b950); margin: 0; letter-spacing: -0.01em; }
        .pd-card-sub { font-size: 13.5px; color: #64748b; margin-top: 4px; }

        /* ── CHAT UI GLOW-UP ── */
        .pd-chat-container { display: flex; flex-direction: column; height: 560px; background: #f8fafc; }
        .pd-chat-scroll { flex: 1; overflow-y: auto; padding: 24px 32px; display: flex; flex-direction: column; gap: 16px; }
        .pd-chat-scroll::-webkit-scrollbar { width: 6px; }
        .pd-chat-scroll::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 6px; }
        
        .chat-bubble-wrap { display: flex; width: 100%; }
        .chat-bubble-wrap.mine { justify-content: flex-end; }
        .chat-bubble-wrap.other { justify-content: flex-start; }
        
        .chat-bubble {
          padding: 14px 18px; font-size: 14.5px; max-width: 75%; line-height: 1.5;
          position: relative; animation: slideInUp 0.3s ease both;
        }
        .chat-bubble.mine {
          background: linear-gradient(135deg, var(--b700), var(--b800)); color: #fff;
          border-radius: 20px 20px 4px 20px; box-shadow: 0 4px 16px rgba(7,89,133,0.2);
        }
        .chat-bubble.other {
          background: #fff; color: var(--b950); border: 1px solid #e2e8f0;
          border-radius: 20px 20px 20px 4px; box-shadow: 0 4px 12px rgba(8,47,73,0.03);
        }
        .chat-time { display: block; font-size: 11px; margin-top: 6px; font-weight: 500; }
        .chat-bubble.mine .chat-time { color: rgba(255,255,255,0.7); text-align: right; }
        .chat-bubble.other .chat-time { color: #94a3b8; text-align: left; }

        .chat-input-area {
          padding: 20px 32px; background: rgba(255,255,255,0.8); backdrop-filter: blur(12px);
          border-top: 1px solid #e2e8f0; display: flex; gap: 12px; align-items: center;
        }
        .chat-input {
          flex: 1; background: #fff; border: 1.5px solid #cbd5e1; border-radius: 100px;
          padding: 14px 20px; font-size: 14.5px; font-family: var(--sans); color: var(--b950);
          outline: none; transition: all 0.2s; box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);
        }
        .chat-input:focus { border-color: var(--b600); box-shadow: 0 0 0 4px var(--b100); }
        .chat-input:disabled { background: #f1f5f9; cursor: not-allowed; }
        
        .chat-send-btn {
          width: 48px; height: 48px; border-radius: 50%; background: var(--b800); color: #fff;
          border: none; display: flex; align-items: center; justify-content: center;
          cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 12px rgba(7,89,133,0.25); flex-shrink: 0;
        }
        .chat-send-btn:hover:not(:disabled) { background: var(--b900); transform: translateY(-2px) scale(1.05); }
        .chat-send-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; box-shadow: none; }

        /* ── PAYMENT LOCKER ── */
        .payment-locker {
          background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
          border: 2px dashed #bae6fd; border-radius: 24px; padding: 48px 32px;
          text-align: center; display: flex; flex-direction: column; align-items: center;
        }
        .locker-icon { width: 72px; height: 72px; border-radius: 50%; background: #fff; color: var(--b600); display: flex; align-items: center; justify-content: center; margin-bottom: 20px; box-shadow: 0 8px 24px rgba(2,132,199,0.15); }
        .locker-title { font-family: var(--serif); font-size: 28px; color: var(--b950); margin: 0 0 12px; }
        .locker-desc { color: #64748b; font-size: 15px; max-width: 440px; margin: 0 auto 24px; line-height: 1.6; }
        .locker-price-tag { display: inline-flex; align-items: baseline; gap: 8px; background: #fff; border: 1.5px solid #bae6fd; padding: 12px 24px; border-radius: 16px; margin-bottom: 24px; color: var(--b950); }
        .locker-btn { background: #10b981; color: #fff; border: none; padding: 16px 32px; border-radius: 100px; font-size: 16px; font-weight: 700; cursor: pointer; transition: all 0.2s; box-shadow: 0 8px 24px -6px rgba(16,185,129,0.5); }
        .locker-btn:hover:not(:disabled) { background: #059669; transform: translateY(-2px); }

        /* ── MEDICAL DASHBOARD WIDGETS ── */
        .summary-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 32px; }
        .summary-widget { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 20px; overflow: hidden; display: flex; flex-direction: column; }
        .summary-widget-head { padding: 14px 20px; border-bottom: 1px solid #e2e8f0; background: #fff; display: flex; align-items: center; gap: 10px; }
        .summary-widget-icon { width: 28px; height: 28px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 14px; }
        .summary-widget-title { font-size: 12.5px; font-weight: 700; color: var(--b950); text-transform: uppercase; letter-spacing: 0.05em; margin: 0; }
        .summary-widget-body { padding: 20px; flex: 1; font-size: 14.5px; color: #475569; line-height: 1.6; white-space: pre-wrap; font-weight: 500; }
        .summary-empty { color: #94a3b8; font-style: italic; font-weight: 400; }

        /* ── PROFILE SIDEBAR ── */
        .side-profile { background: linear-gradient(145deg, var(--b950), var(--b800)); padding: 40px 24px; text-align: center; position: relative; overflow: hidden; }
        .side-profile::before { content: ''; position: absolute; inset: 0; background: radial-gradient(circle at top, rgba(255,255,255,0.1), transparent 60%); pointer-events: none; }
        .side-avatar { width: 100px; height: 100px; border-radius: 50%; border: 4px solid rgba(255,255,255,0.2); margin: 0 auto 16px; object-fit: cover; position: relative; z-index: 2; }
        .side-name { font-family: var(--serif); font-size: 24px; color: #fff; margin: 0 0 6px; position: relative; z-index: 2; }
        .side-role { font-size: 14px; color: var(--b200); font-weight: 600; position: relative; z-index: 2; }
        .side-info-list { padding: 24px; display: flex; flex-direction: column; gap: 16px; }

        /* ── INFO ROWS ── */
        .pd-list-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 12px 0; border-bottom: 1px dashed #e2e8f0; }
        .pd-list-row:last-child { border-bottom: none; padding-bottom: 0; }
        .pd-info-label { font-size: 13.5px; color: #64748b; font-weight: 500; }
        .pd-info-value { font-size: 14px; font-weight: 700; color: var(--b950); text-align: right; text-transform: capitalize;}

        /* ── BUTTONS ── */
        .pd-btn-primary { display: inline-flex; align-items: center; justify-content: center; background: var(--b800); color: #fff; border-radius: 50px; padding: 14px 28px; font-size: 14.5px; font-weight: 700; font-family: var(--sans); cursor: pointer; border: none; transition: background 0.2s, transform 0.2s; box-shadow: 0 6px 16px rgba(7,89,133,0.3); white-space: nowrap; width: 100%; }
        .pd-btn-primary:hover:not(:disabled) { background: var(--b900); transform: translateY(-2px); }
        
        .pd-btn-secondary { display: inline-flex; align-items: center; gap: 8px; background: #fff; color: var(--b800); border: 1px solid var(--b300); border-radius: 50px; padding: 11px 24px; font-size: 14px; font-weight: 700; text-decoration: none; transition: transform 0.2s; cursor: pointer; }
        .pd-btn-secondary:hover:not(:disabled) { background: var(--b50); transform: translateY(-2px); }

        .pd-rating-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(80px, 1fr)); gap: 10px; margin-bottom: 20px; }
        .pd-slot { background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 16px; padding: 12px 8px; font-size: 13.5px; font-weight: 600; color: #475569; font-family: var(--sans); cursor: pointer; transition: all 0.2s; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 6px; }
        .pd-slot:hover { border-color: var(--b400); background: var(--b50); color: var(--b800); transform: translateY(-2px); }
        .pd-slot.active { background: var(--b800); border-color: var(--b800); color: #fff; box-shadow: 0 4px 12px rgba(7,89,133,0.3); }

        /* ── MODAL OVERLAY & POPUP ── */
        .pd-modal-overlay {
          position: fixed; inset: 0; background: rgba(8, 47, 73, 0.4); backdrop-filter: blur(6px);
          display: flex; align-items: center; justify-content: center; z-index: 9999; padding: 20px;
        }
        .pd-modal-content {
          background: #fff; width: 100%; max-width: 800px; max-height: 85vh; border-radius: 24px;
          box-shadow: var(--shadow-lg); overflow-y: auto; display: flex; flex-direction: column;
        }
        .pd-modal-header {
          padding: 24px 32px; border-bottom: 1px solid #f1f5f9; display: flex; align-items: center; 
          justify-content: space-between; position: sticky; top: 0; background: #fff; z-index: 10;
        }
        .pd-modal-header h2 { margin: 0; font-family: var(--serif); font-size: 24px; color: var(--b950); }
        .pd-modal-close {
          background: #f8fafc; border: 1.5px solid #e2e8f0; width: 36px; height: 36px; border-radius: 50%; 
          display: flex; align-items: center; justify-content: center; cursor: pointer; color: #64748b; 
          transition: all 0.2s; font-weight: bold;
        }
        .pd-modal-close:hover { background: #f1f5f9; color: #ef4444; border-color: #fca5a5; transform: rotate(90deg); }

        /* ── E-PRESCRIPTION PRINT STYLING ── */
        @media print {
          /* Hide everything in the layout EXCEPT the modal */
          .pd-layout > *:not(.pd-modal-overlay) { 
            display: none !important; 
          }
          
          /* Reset the layout wrapper to a normal block */
          .pd-layout {
            display: block !important;
            background: white !important;
          }

          /* Reset the modal overlay so it prints cleanly at the top of the page */
          .pd-modal-overlay { 
            position: relative !important; 
            inset: auto !important;
            background: transparent !important; 
            padding: 0 !important; 
            display: block !important; 
          }
          
          /* Strip away shadows, rounded corners, and scrolling */
          .pd-modal-content { 
            box-shadow: none !important; 
            max-width: 100% !important; 
            border-radius: 0 !important; 
            padding: 0 !important; 
            margin: 0 !important; 
            background: white !important; 
            overflow: visible !important;
          }

          .escript-print-area {
            box-shadow: none !important; 
            border: none !important; 
            padding: 0 !important; 
            width: 100% !important;
          }

          /* Hide print and close buttons */
          .no-print { display: none !important; }
        }

        @media (max-width: 1100px) { .summary-grid { grid-template-columns: 1fr; } }
        @media (max-width: 900px) { .pad-grid { grid-template-columns: 1fr; } }
        @media (max-width: 768px) {
          .pd-sidebar { display: none; }
          .pd-mobile-nav { display: block !important; }
          .pd-mobile-header { display: flex; }
          .pd-layout { flex-direction: column; }
          .pd-main { padding-bottom: 80px; }
          .pad-hero { padding: 24px 20px 64px; }
          .pad-hero-title { font-size: 38px; }
          .pad-body { padding: 0 20px 100px; }
          .pad-hero-top { flex-direction: column; align-items: flex-start; gap: 16px; border-bottom: none; margin-bottom: 24px; padding-bottom: 0; }
          .summary-grid { padding: 20px; }
          .pd-chat-container { height: 400px; }
        }
      `}</style>

      {/* ════ DESKTOP SIDEBAR ════ */}
      <motion.aside className="pd-sidebar"
        initial={{ x: -20, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="pd-sidebar-profile">
          <div className="pd-sidebar-avatar">
            {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : userInitials}
          </div>
          <div>
            <div className="pd-sidebar-name">{isDoctor ? `Dr. ${userName}` : userName}</div>
            <div className="pd-sidebar-spec">{profile?.specialization || (isDoctor ? "Specialist" : "Patient Portal")}</div>
            {isDoctor && <div className="pd-sidebar-clinic">{clinicName}</div>}
          </div>
        </div>

        <div className="pd-nav-section">
          <span className="pd-nav-label">Menu</span>
          {navLinks.map((item, i) => (
            <motion.div key={item.to}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 + i * 0.05, duration: 0.3 }}
            >
              <Link to={item.to} className={`pd-nav-item${item.active ? " active" : ""}`}>
                <div className="pd-nav-icon">{item.icon}</div>
                {item.label}
              </Link>
            </motion.div>
          ))}
        </div>

        <div className="pd-nav-section" >
          <span className="pd-nav-label">Notification Settings</span>
          
          {/* 1. Push Notifications Toggle */}
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3, duration: 0.3 }}>
            <label className="pd-toggle-wrapper">
              <div className="pd-toggle-label-group">
                <div className="pd-nav-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                </div>
                Browser Alerts
              </div>
              <div className="pd-switch">
                <input type="checkbox" checked={notificationsEnabled} onChange={handleToggleNotifications} disabled={isTogglingAlerts} />
                <span className="pd-slider"></span>
              </div>
            </label>
          </motion.div>

          {/* 2. Email Notifications Toggle */}
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35, duration: 0.3 }}>
            <label className="pd-toggle-wrapper">
              <div className="pd-toggle-label-group">
                <div className="pd-nav-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                </div>
                Email Alerts
              </div>
              <div className="pd-switch">
                <input type="checkbox" checked={emailEnabled} onChange={handleToggleEmail} disabled={isTogglingEmail} />
                <span className="pd-slider"></span>
              </div>
            </label>
          </motion.div>
        </div>
      </motion.aside>

      {/* ════ MAIN CONTENT ════ */}
      <div className="pd-main">

        {/* ── Mobile Top Header ── */}
        <header className="pd-mobile-header">
          <div className="pd-mobile-header-left">
            <div className="pd-mobile-avatar">
              {profile?.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : userInitials}
            </div>
            <div>
              <div className="pd-mobile-header-name">{isDoctor ? `Dr. ${userName}` : userName}</div>
              <div className="pd-mobile-header-role">{profile?.specialization || (isDoctor ? "Specialist" : "Patient Portal")}</div>
            </div>
          </div>
        </header>
        
        {/* ── UNIFIED HERO ── */}
        <header className="pad-hero">
          <div className="pad-hero-inner">
            <div className="pad-hero-top">
              <div className="pad-topbar-left">
                <Link to={`/appointments/${isDoctor ? "doctor" : "patient"}/${appointmentId}`} className="pad-back-btn">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                  Appointment Details
                </Link>
              </div>
              <span className="pad-status-pill" style={{ background: statusInfo.bg, borderColor: statusInfo.border, color: statusInfo.text }}>
                <span className="pad-status-dot" style={{ background: statusInfo.dot }} />
                {statusInfo.label}
              </span>
            </div>

            <p className="pad-hero-kicker">Workspace</p>
            <h1 className="pad-hero-title">Consultation <em>Lobby</em></h1>
            <div className="pad-hero-meta">
              <span className="pad-hero-meta-chip">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/></svg>
                {dt.toLocaleDateString(undefined, { weekday:'short', month:'short', day:'numeric', year:'numeric' })}
              </span>
              <span className="pad-hero-meta-chip">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                {dt.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}
              </span>
            </div>
          </div>
        </header>

        <main className={`pad-body ${showEScriptModal ? 'escript-modal-active' : ''}`}>

          {errorMsg && (
            <div className="pd-alert pd-alert-error">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="pd-alert pd-alert-success">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              {successMsg}
            </div>
          )}

          {/* ── ACTIVE TELECONSULT ZONE ── */}
          {!isCompleted && (
            <div className="tele-zone">
              <div>
                <h3 className="tele-title">Video Consultation</h3>
                <p className="tele-desc">The secure video workspace opens in a dedicated window for a better clinical experience.</p>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                {isDoctor && appointment.consultation_status === "waiting" && (
                  <button onClick={handleStartConsultation} className="tele-btn">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                    Start Consultation
                  </button>
                )}
                
                {(appointment.consultation_status === "active" || appointment.consultation_status === "waiting") && (
                  <>
                    <Link to={`/consultation/${appointment.id}/call`} className="tele-btn tele-btn-alt">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                      Enter Call Room
                    </Link>
                  </>
                )}

                {isDoctor && appointment.consultation_status === "active" && (
                  <button onClick={handleEndConsultation} disabled={completing} className="tele-btn tele-btn-danger">
                    {completing ? "Processing…" : "End Consultation"}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="pad-grid">
            
            {/* ── LEFT COLUMN ── */}
            <div className="pd-left-col">
              
              {/* ── MEDICAL SUMMARY OR PAYMENT LOCKER ── */}
              {(isCompleted || isFinalized) && (
                <div className="pd-card">
                  <div className="pd-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h2 className="pd-card-title">Post-Consultation Dashboard</h2>
                      <p className="pd-card-sub" style={{ margin: 0 }}>{isDoctor ? "Finalized clinical record." : "Your diagnosis, notes, and prescription."}</p>
                    </div>
                    {isFinalized && (
                      <span style={{ padding: "6px 12px", background: "#f0fdf4", color: "#16a34a", borderRadius: "50px", fontSize: "12px", fontWeight: 700, border: "1px solid #bbf7d0" }}>
                        ✓ Finalized
                      </span>
                    )}
                  </div>

                  {isLocked ? (
                    <div className="payment-locker" style={{ margin: 32 }}>
                      <div className="locker-icon">
                        <svg width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                      </div>
                      <h3 className="locker-title">Records Locked</h3>
                      <p className="locker-desc">Your diagnosis and prescription are ready. Please complete the consultation payment to securely unlock your full medical dossier.</p>
                      
                      <div className="locker-price-tag">
                        <span style={{ fontSize: 32, fontWeight: 800 }}>RM {consultationFee.toFixed(2)}</span>
                        <span style={{ fontSize: 13, color: "#64748b", fontWeight: 600, textTransform: "uppercase" }}>Due</span>
                      </div>
                      
                      <button onClick={handlePayment} disabled={isRedirecting} className="locker-btn">
                        {isRedirecting ? "Connecting to Checkout…" : `Pay Securely via Stripe`}
                      </button>
                      <p style={{ margin: "16px 0 0", fontSize: 12, color: "#94a3b8", fontWeight: 600 }}>Secured by 256-bit encryption</p>
                    </div>
                  ) : (
                    <div>
                      {consultationFee > 0 && (
                        <div style={{ margin: "24px 32px 0", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 16, padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                          <span style={{ fontSize: 14.5, fontWeight: 700, color: "var(--b950)" }}>Consultation Fee</span>
                          <span style={{ fontSize: 16, fontWeight: 800, color: "var(--b800)" }}>RM {consultationFee.toFixed(2)} <span style={{ fontSize: 12, fontWeight: 700, color: "#10b981", textTransform: "uppercase", padding: "2px 8px", background: "#d1fae5", borderRadius: "50px", marginLeft: 8 }}>Paid</span></span>
                        </div>
                      )}
                      
                      <div className="summary-grid">
                        <Widget title="Diagnosis" icon="🩺" value={diagnosis} color="#0284c7" bg="#f0f9ff" />
                        <Widget title="Prescription" icon="💊" value={displayPrescription} color="#10b981" bg="#f0fdf4" />
                        <Widget title="Treatment Plan" icon="📋" value={treatmentPlan} color="#d97706" bg="#fffbeb" />
                        <Widget title="Follow-Up" icon="📅" value={followUpPlan} color="#8b5cf6" bg="#faf5ff" />
                        
                        <div style={{ gridColumn: '1 / -1' }}>
                          <Widget title="Consultation Notes" icon="📝" value={notes} color="#475569" bg="#f8fafc" />
                        </div>

                        {isDoctor && (
                          <>
                            <Widget title="Chief Complaint" icon="🗣" value={chiefComplaint} color="#475569" bg="#f8fafc" />
                            <Widget title="Symptoms" icon="🤒" value={symptoms} color="#475569" bg="#f8fafc" />
                            <div style={{ gridColumn: '1 / -1' }}>
                              <Widget title="Private Notes (Hidden from Patient)" icon="🔒" value={doctorPrivateNotes} color="#dc2626" bg="#fef2f2" />
                            </div>
                          </>
                        )}
                      </div>

                      {/* ── E-PRESCRIPTION BUTTON ── */}
                      {hasPrescriptionData && (
                        <div style={{ margin: "0 32px 24px" }}>
                          <button 
                            onClick={() => setShowEScriptModal(true)} 
                            className="pd-btn-secondary" 
                            style={{ width: "100%", justifyContent: "center", background: "#fff", color: "var(--b700)", border: "1.5px solid var(--b200)" }}
                          >
                            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                            View Official E-Prescription
                          </button>
                        </div>
                      )}

                      {attachmentUrl && (
                        <div style={{ margin: "0 32px 32px", padding: "20px", background: "var(--b50)", borderRadius: 16, border: "1px solid var(--b200)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                          <div>
                            <p style={{ margin: 0, fontSize: 11, fontWeight: 800, color: "var(--b600)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Medical Attachment</p>
                            <p style={{ margin: "4px 0 0", fontSize: 15, fontWeight: 700, color: "var(--b950)" }}>{attachmentName || "Consultation_Document.pdf"}</p>
                          </div>
                          <a href={attachmentUrl} target="_blank" rel="noreferrer" className="pd-btn-primary" style={{ width: 'auto', padding: '10px 20px', background: '#fff', color: 'var(--b800)', border: '1.5px solid var(--b200)', boxShadow: 'none' }}>
                            <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{marginRight: 8}}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                            Download
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ── SECURE CHAT INTERFACE ── */}
              <div className="pd-card">
                <div className="pd-card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div className="pd-card-icon" style={{ background: canChat ? '#dcfce7' : '#f1f5f9', color: canChat ? '#16a34a' : '#64748b' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    </div>
                    <div>
                      <h2 className="pd-card-title">Direct Messaging</h2>
                      <p className="pd-card-sub" style={{ margin: 0 }}>
                        {canChat ? (isWithin24Hours ? "Open for 24h post-session" : "Active session") : "Chat is closed"}
                      </p>
                    </div>
                  </div>
                  {canChat && <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 0 4px #dcfce7' }} />}
                </div>

                <div className="pd-chat-container">
                  <div className="pd-chat-scroll">
                    {messages.length === 0 ? (
                      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyItems: "center", justifyContent: 'center', color: "#94a3b8" }}>
                        <div style={{ width: 56, height: 56, borderRadius: "50%", background: "#fff", border: '2px dashed #cbd5e1', display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
                          <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                        </div>
                        <p style={{ margin: 0, fontWeight: 600 }}>No messages yet</p>
                        <p style={{ margin: 0, fontSize: 13 }}>Send a message to start the conversation.</p>
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const mine = msg.sender_id === user.id;
                        return (
                          <div key={msg.id} className={`chat-bubble-wrap ${mine ? 'mine' : 'other'}`}>
                            <div className={`chat-bubble ${mine ? 'mine' : 'other'}`}>
                              {msg.message}
                              <span className="chat-time">{new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={bottomRef} />
                  </div>

                  <form onSubmit={sendMessage} className="chat-input-area">
                    <input
                      type="text"
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      placeholder={canChat ? "Type a message..." : "Chat is closed"}
                      disabled={!canChat}
                      className="chat-input"
                    />
                    <button type="submit" disabled={sending || !messageInput.trim() || !canChat} className="chat-send-btn">
                      <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: -2 }}><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                    </button>
                  </form>
                </div>
              </div>

              {/* ── RATING / FEEDBACK (PATIENT) ── */}
              {isCompleted && !isDoctor && (
                <div className="pd-card">
                  <div className="pd-card-header">
                    <h2 className="pd-card-title">Rate Your Experience</h2>
                  </div>
                  <div className="pd-card-body">
                    {!hasReviewed ? (
                      <form onSubmit={handleSubmitReview} style={{ padding: 24 }}>
                        <p style={{ margin: "0 0 16px", fontSize: 14.5, fontWeight: 600, color: "var(--b950)" }}>How was your consultation with Dr. {appointment.doctor_name}?</p>
                        <div className="pd-rating-grid">
                          {[1, 2, 3, 4, 5].map((val) => {
                            const isActive = rating === val;
                            return (
                              <button
                                key={val}
                                type="button"
                                onMouseEnter={() => setHoverRating(val)}
                                onMouseLeave={() => setHoverRating(0)}
                                onClick={() => setRating(val)}
                                className={`pd-slot ${isActive ? "active" : ""}`}
                                style={isActive ? { background: ratingColors[val], borderColor: ratingColors[val] } : hoverRating === val ? { borderColor: ratingColors[val], color: ratingColors[val] } : {}}
                              >
                                <span style={{ fontSize: 28, marginBottom: 4 }}>{["", "😔", "😐", "🙂", "😊", "🤩"][val]}</span>
                                {ratingLabels[val]}
                              </button>
                            );
                          })}
                        </div>
                        
                        <div style={{ marginBottom: 24, marginTop: 24 }}>
                          <label style={{ display: "block", fontSize: 13.5, fontWeight: 700, color: "#475569", margin: "0 0 8px" }}>Leave a comment (optional)</label>
                          <textarea 
                            value={reviewComment} 
                            onChange={(e) => setReviewComment(e.target.value)} 
                            placeholder="Share details about your experience…" 
                            rows={3} 
                            className="pd-input" 
                            style={{ resize: "vertical", width: '100%', padding: '12px', borderRadius: '12px', background: '#f8fafc', border: '1.5px solid #cbd5e1' }} 
                          />
                        </div>

                        {reviewMsg && <p style={{ color: "#dc2626", fontSize: 14, fontWeight: 600, marginBottom: 16 }}>{reviewMsg}</p>}

                        <button type="submit" disabled={submittingReview} className="pd-btn-primary" style={{ width: 'auto' }}>
                          {submittingReview ? "Submitting…" : "Submit Feedback"}
                        </button>
                      </form>
                    ) : (
                      <div style={{ margin: 24, background: "var(--b50)", border: "1px solid var(--b200)", borderRadius: 16, padding: "24px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                          <div style={{ width: 64, height: 64, borderRadius: "50%", background: `${ratingColors[rating]}15`, border: `2px solid ${ratingColors[rating]}`, display: "flex", alignItems: "center", justifyContent: 'center', fontSize: 32, flexShrink: 0 }}>
                            {["", "😔", "😐", "🙂", "😊", "🤩"][rating]}
                          </div>
                          <div style={{ flex: 1 }}>
                            <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: ratingColors[rating] }}>{ratingLabels[rating]}</p>
                            <p style={{ margin: "4px 0 0", fontSize: 14, color: "#64748b", fontWeight: 500 }}>You rated this session {rating} out of 5 stars.</p>
                          </div>
                        </div>
                        {reviewComment && (
                          <div style={{ borderTop: "1px solid var(--b200)", paddingTop: 16, marginTop: 20 }}>
                            <p style={{ margin: 0, fontSize: 15, color: "var(--b950)", fontStyle: "italic", lineHeight: 1.6 }}>"{reviewComment}"</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>

            {/* ── RIGHT COLUMN (PARTICIPANT PROFILE) ── */}
            <aside className="pd-right-col">
              <div className="pd-card">
                <div className="side-profile">
                  <img src={participantAvatar || "https://via.placeholder.com/150"} alt="Avatar" className="side-avatar" />
                  <h3 className="side-name">{participantName}</h3>
                  <span className="side-role">{participantRole}</span>
                </div>
                <div className="side-info-list">
                  <div className="pd-list-row" style={{ padding: '8px 0' }}>
                    <span className="pd-info-label">Status</span>
                    <span className="pd-info-value">{appointment.status}</span>
                  </div>
                  <div className="pd-list-row" style={{ padding: '8px 0' }}>
                    <span className="pd-info-label">Mode</span>
                    <span className="pd-info-value">{appointment.mode === "f2f" ? "In-Clinic" : "Online"}</span>
                  </div>
                  {isDoctor && (
                    <div className="pd-list-row" style={{ padding: '8px 0' }}>
                      <span className="pd-info-label">Phone</span>
                      <span className="pd-info-value">{appointment.patient_phone}</span>
                    </div>
                  )}
                  {!isDoctor && appointment.doctor_clinic && (
                    <div className="pd-list-row" style={{ padding: '8px 0' }}>
                      <span className="pd-info-label">Clinic</span>
                      <span className="pd-info-value">{appointment.doctor_clinic}</span>
                    </div>
                  )}
                </div>
              </div>
              
              {/* PREVIOUS RECORDS - DOCTOR ONLY */}
              {isDoctor && previousRecords.length > 0 && (
                <div className="pd-card">
                  <div className="pd-card-header">
                    <h2 className="pd-card-title" style={{ fontSize: 18 }}>Past Records</h2>
                  </div>
                  <div className="pd-card-body" style={{ padding: "20px 24px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                      {previousRecords.map((record) => {
                        const isExpanded = expandedRecordId === record.id;
                        return (
                          <div key={record.id} style={{ border: "1px solid #e2e8f0", borderRadius: 16, overflow: "hidden" }}>
                            <div 
                              style={{ background: isExpanded ? "var(--b50)" : "#fff", padding: "16px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", transition: "background 0.2s" }}
                              onClick={() => setExpandedRecordId(isExpanded ? null : record.id)}
                            >
                              <div>
                                <p style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: "var(--b950)" }}>{record.diagnosis?.trim() ? record.diagnosis : "Consultation"}</p>
                                <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748b" }}>{new Date(record.consultation_date).toLocaleDateString()}</p>
                              </div>
                              <div style={{ color: "var(--b600)", transform: isExpanded ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.3s" }}>
                                <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
                              </div>
                            </div>
                            
                            <AnimatePresence>
                              {isExpanded && (
                                <motion.div 
                                  initial={{ height: 0, opacity: 0 }} 
                                  animate={{ height: "auto", opacity: 1 }} 
                                  exit={{ height: 0, opacity: 0 }}
                                  style={{ overflow: "hidden" }}
                                >
                                  <div style={{ padding: "16px", borderTop: "1px solid #e2e8f0", background: "#fff" }}>
                                    {[
                                      ["Treatment", record.treatment_plan],
                                      ["Notes", record.notes]
                                    ].map(([k, v]) => (
                                      <div key={k} style={{ marginBottom: 12 }}>
                                        <p style={{ margin: "0 0 4px", fontSize: 11, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase" }}>{k}</p>
                                        <p style={{ margin: 0, fontSize: 13.5, color: "var(--b950)", whiteSpace: "pre-wrap" }}>{v?.trim() ? v : "—"}</p>
                                      </div>
                                    ))}
                                    <button 
                                      type="button"
                                      onClick={(e) => { 
                                        e.stopPropagation(); 
                                        setSelectedPastRecord(record); 
                                      }} 
                                      style={{ background: "none", border: "none", cursor: "pointer", display: "inline-block", marginTop: 8, fontSize: 13, fontWeight: 700, color: "var(--b600)", padding: 0 }}
                                    >
                                      Open Full Record →
                                    </button>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </aside>

          </div>
        </main>
      </div>

      {/* ════ MOBILE BOTTOM NAV ════ */}
      <nav className="pd-mobile-nav">
        <div className="pd-mobile-nav-inner">
          {navLinks.map(item => (
            <Link key={item.to} to={item.to} className={`pd-mobile-nav-item${item.active ? " active" : ""}`}>
              <div className="pd-mobile-nav-icon">{item.icon}</div>
              <span className="pd-mobile-nav-label">{item.label}</span>
            </Link>
          ))}
        </div>
      </nav>

      {/* ════ E-PRESCRIPTION MODAL ════ */}
      {showEScriptModal && (
        <div className="pd-modal-overlay" onClick={() => setShowEScriptModal(false)}>
          <div className="pd-modal-content" style={{ background: "#f8fafc", maxWidth: "680px", padding: "24px" }} onClick={e => e.stopPropagation()}>
            
            <div className="escript-print-area" style={{ background: "#fff", padding: "40px", borderRadius: "12px", border: "1px solid #cbd5e1", boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1)", position: "relative" }}>
              
              {/* HEADER: Clinic & Doctor Details */}
              <div style={{ borderBottom: "2px solid var(--b950)", paddingBottom: "16px", marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <h2 style={{ fontFamily: "var(--serif)", fontSize: "24px", color: "var(--b950)", margin: "0 0 4px 0" }}>
                    {appointment.doctor_clinic || "Telehealth Medical Center"}
                  </h2>
                </div>
                <div style={{ textAlign: "right" }}>
                  <h3 style={{ fontSize: "16px", fontWeight: 700, color: "var(--b950)", margin: "0 0 4px 0" }}>
                    Dr. {appointment.doctor_name}
                  </h3>
                  <p style={{ fontSize: "12px", color: "var(--b700)", fontWeight: 700, margin: 0 }}>
                    MMC No: {appointment.doctor_license}
                  </p>
                  <p style={{ fontSize: "11px", color: "#94a3b8", textTransform: "uppercase", marginTop: "8px", fontWeight: 700 }}>
                    Date Issued: <span style={{ color: "var(--b950)" }}>{(endedAtDate || new Date()).toLocaleDateString('en-MY')}</span>
                  </p>
                </div>
              </div>

              {/* PATIENT DETAILS */}
              <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "24px" }}>
                <p style={{ color: "var(--b800)", fontSize: "12px", fontWeight: 700, textTransform: "uppercase", marginBottom: "12px", letterSpacing: "0.05em", borderBottom: "1px solid #cbd5e1", paddingBottom: "6px" }}>
                  Patient Information
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", fontSize: "13px" }}>
                  <div>
                    <p style={{ margin: "0 0 6px 0" }}><span style={{ color: "#64748b" }}>Name:</span> <strong style={{ color: "var(--b950)" }}>{appointment.patient_name}</strong></p>
                    <p style={{ margin: "0 0 6px 0" }}><span style={{ color: "#64748b" }}>Age:</span> <strong style={{ color: "var(--b950)" }}>{appointment.patient_age} Years</strong></p>
                  </div>
                  <div>
                    <p style={{ margin: "0 0 6px 0" }}><span style={{ color: "#64748b" }}>IC / Passport:</span> <strong style={{ color: "var(--b950)" }}>{appointment.patient_ic}</strong></p>
                  </div>
                </div>
              </div>

              {/* MEDICATION DETAILS */}
              <div style={{ marginBottom: "32px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "8px", borderBottom: "2px solid var(--b950)", paddingBottom: "8px", marginBottom: "20px" }}>
                  <span style={{ fontSize: "20px", fontWeight: 700, color: "var(--b900)", fontFamily: "var(--serif)" }}>℞</span>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Prescription Details</span>
                </div>
                
                <div style={{ paddingLeft: "26px" }}>
                  {patientMedications.length > 0 ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                      {patientMedications.map((med, idx) => (
                        <div key={idx}>
                          <p style={{ fontSize: "16px", fontWeight: 700, color: "var(--b950)", margin: "0 0 8px 0" }}>
                            {idx + 1}. {med.name}
                          </p>
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", background: "var(--b50)", padding: "12px", borderRadius: "8px", border: "1px solid var(--b200)" }}>
                            <div>
                              <p style={{ fontSize: "11px", color: "#64748b", margin: "0 0 2px 0", textTransform: "uppercase" }}>Dosage</p>
                              <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--b900)", margin: 0 }}>{med.dosage || "As Directed"}</p>
                            </div>
                            <div>
                              <p style={{ fontSize: "11px", color: "#64748b", margin: "0 0 2px 0", textTransform: "uppercase" }}>Route</p>
                              <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--b900)", margin: 0 }}>{med.route || "Oral"}</p>
                            </div>
                            <div>
                              <p style={{ fontSize: "11px", color: "#64748b", margin: "0 0 2px 0", textTransform: "uppercase" }}>Frequency</p>
                              <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--b900)", margin: 0 }}>{med.frequency || "TDS"}</p>
                            </div>
                            <div>
                              <p style={{ fontSize: "11px", color: "#64748b", margin: "0 0 2px 0", textTransform: "uppercase" }}>Duration</p>
                              <p style={{ fontSize: "13px", fontWeight: 700, color: "var(--b900)", margin: 0 }}>{med.duration || "1 Week"}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div>
                      <p style={{ fontSize: "14.5px", color: "var(--b950)", whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{prescriptionText}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* SIGNATURE BLOCK */}
              <div style={{ display: "flex", justifyContent: "flex-end", borderTop: "1px dashed #cbd5e1", paddingTop: "32px", marginTop: "32px" }}>
                <div style={{ textAlign: "center", width: "240px" }}>
                  <div style={{ borderBottom: "1.5px solid var(--b950)", paddingBottom: "12px", marginBottom: "12px" }}>
                    <span style={{ fontFamily: "var(--sans)", fontSize: "13px", fontWeight: 700, color: "#000", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      E-Signed Authenticated
                    </span>
                  </div>
                  <p style={{ fontSize: "14.5px", fontWeight: 700, color: "var(--b950)", margin: "0 0 4px 0" }}>Dr. {appointment.doctor_name}</p>
                  <p style={{ fontSize: "12px", color: "#64748b", margin: 0 }}>Registered Medical Practitioner</p>
                </div>
              </div>

            </div>

            {/* Action Buttons */}
            <div className="pd-modal-actions no-print" style={{ marginTop: "24px", display: "flex", gap: "12px", justifyContent: "flex-end" }}>
              <button type="button" className="pd-btn-secondary" onClick={() => setShowEScriptModal(false)}>Close</button>
              <button type="button" className="pd-btn-primary" style={{ width: "auto" }} onClick={() => window.print()}>🖨️ Save as PDF</button>
            </div>
          </div>
        </div>
      )}

      {/* ════ PAST RECORD MODAL ════ */}
      <AnimatePresence>
        {selectedPastRecord && (
          <div className="pd-modal-overlay" onClick={() => setSelectedPastRecord(null)}>
            <motion.div 
              className="pd-modal-content"
              initial={{ opacity: 0, y: 40, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="pd-modal-header">
                <h2>Medical Record: {new Date(selectedPastRecord.consultation_date).toLocaleDateString()}</h2>
                <button className="pd-modal-close" onClick={() => setSelectedPastRecord(null)}>✕</button>
              </div>
              
              <div className="pd-modal-body" style={{ padding: '0 0 32px 0' }}>
                <div className="summary-grid">
                  <Widget title="Diagnosis" icon="🩺" value={selectedPastRecord.diagnosis} color="#0284c7" bg="#f0f9ff" />
                  <Widget title="Prescription" icon="💊" value={selectedPastRecord.prescription} color="#10b981" bg="#f0fdf4" />
                  <Widget title="Treatment Plan" icon="📋" value={selectedPastRecord.treatment_plan} color="#d97706" bg="#fffbeb" />
                  <Widget title="Follow-Up" icon="📅" value={selectedPastRecord.follow_up_plan} color="#8b5cf6" bg="#faf5ff" />
                  
                  <div style={{ gridColumn: '1 / -1' }}>
                    <Widget title="Consultation Notes" icon="📝" value={selectedPastRecord.notes} color="#475569" bg="#f8fafc" />
                  </div>
                  
                  <Widget title="Chief Complaint" icon="🗣" value={selectedPastRecord.chief_complaint} color="#475569" bg="#f8fafc" />
                  <Widget title="Symptoms" icon="🤒" value={selectedPastRecord.symptoms} color="#475569" bg="#f8fafc" />
                  
                  <div style={{ gridColumn: '1 / -1' }}>
                    <Widget title="Private Notes (Hidden from Patient)" icon="🔒" value={selectedPastRecord.doctor_private_notes} color="#dc2626" bg="#fef2f2" />
                  </div>
                </div>

                {/* Show Attachment if exists */}
                {selectedPastRecord.attachment_url && (
                  <div style={{ margin: "0 32px", padding: "20px", background: "var(--b50)", borderRadius: 16, border: "1px solid var(--b200)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div>
                      <p style={{ margin: 0, fontSize: 11, fontWeight: 800, color: "var(--b600)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Medical Attachment</p>
                      <p style={{ margin: "4px 0 0", fontSize: 15, fontWeight: 700, color: "var(--b950)" }}>{selectedPastRecord.attachment_name || "Document.pdf"}</p>
                    </div>
                    <a href={selectedPastRecord.attachment_url} target="_blank" rel="noreferrer" className="pd-btn-primary" style={{ width: 'auto', padding: '10px 20px', background: '#fff', color: 'var(--b800)', border: '1.5px solid var(--b200)', boxShadow: 'none' }}>
                      Download
                    </a>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ════ BOTTOM TOAST ════ */}
      <div className={`pd-bottom-toast${toastVisible ? " visible" : ""}`}>
        <div className="pd-bottom-toast-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        {toastMessage}
        <button className="pd-bottom-toast-close" onClick={() => setToastVisible(false)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>

    </div>
  );
}

// ── CUSTOM WIDGET FOR MEDICAL SUMMARY ──
function Widget({ title, value, icon, bg, color }) {
  return (
    <div className="summary-widget">
      <div className="summary-widget-head">
        <div className="summary-widget-icon" style={{ background: bg, color: color }}>{icon}</div>
        <h4 className="summary-widget-title">{title}</h4>
      </div>
      <div className="summary-widget-body">
        {value?.trim() ? value : <span className="summary-empty">Not recorded</span>}
      </div>
    </div>
  );
}