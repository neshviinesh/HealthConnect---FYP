import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";

export default function CompleteConsultation() {
  const { appointmentId } = useParams(); // Gets the appointment ID from the URL
  const navigate = useNavigate();
  const { user } = useAuth();

  // Patient & Appointment Data
  const [appointment, setAppointment] = useState(null);
  const [patientName, setPatientName] = useState("Loading...");

  // Form Fields based on your consultation_records table
  const [diagnosis, setDiagnosis] = useState("");
  const [prescription, setPrescription] = useState("");
  const [treatmentPlan, setTreatmentPlan] = useState("");
  const [consultationFee, setConsultationFee] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // 1. Load the appointment details when the page opens
  useEffect(() => {
    async function loadAppointment() {
      if (!user) return;
      
      const { data: apptData, error: apptError } = await supabase
        .from("appointments")
        .select("*")
        .eq("id", appointmentId)
        .single();

      if (apptError) {
        setErrorMsg("Could not load appointment.");
        setLoading(false);
        return;
      }

      setAppointment(apptData);

      // Get patient name
      const { data: patientData } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", apptData.patient_id)
        .single();

      if (patientData) {
        setPatientName(patientData.full_name);
      }

      setLoading(false);
    }

    loadAppointment();
  }, [appointmentId, user]);

  // 2. Save the consultation record
  async function handleComplete(e) {
    e.preventDefault();
    if (!diagnosis || !consultationFee) {
      setErrorMsg("Diagnosis and Consultation Fee are required.");
      return;
    }

    setSaving(true);
    setErrorMsg("");

    // A. Insert into consultation_records
    const { error: recordError } = await supabase
      .from("consultation_records")
      .upsert({
        appointment_id: appointmentId,
        doctor_id: user.id,
        patient_id: appointment.patient_id,
        diagnosis: diagnosis.trim(),
        prescription: prescription.trim(),
        treatment_plan: treatmentPlan.trim(),
        consultation_fee: parseFloat(consultationFee),
        is_finalized: true, 
        // payment_status automatically defaults to 'unpaid' based on your SQL!
      }, { onConflict: "appointment_id" });

    if (recordError) {
      setErrorMsg(recordError.message);
      setSaving(false);
      return;
    }

    // B. Mark the original appointment as 'completed'
    const { error: apptError } = await supabase
      .from("appointments")
      .update({ status: "completed" })
      .eq("id", appointmentId);

    if (apptError) {
      setErrorMsg(apptError.message);
      setSaving(false);
      return;
    }

    // Done! Send them back to the dashboard
    navigate("/dashboard");
  }

  if (loading) return <div className="p-10 text-center">Loading appointment...</div>;

  return (
    <div className="min-h-[calc(100vh-72px)] bg-gray-50 py-10">
      <div className="mx-auto max-w-3xl px-6">
        
        <div className="mb-6">
          <Link to="/dashboard" className="text-sm font-semibold text-blue-600 hover:underline">
            &larr; Back to Dashboard
          </Link>
        </div>

        <div className="rounded-2xl border bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-gray-900">Complete Consultation</h1>
          <p className="mt-1 text-gray-600">
            Patient: <span className="font-semibold text-gray-900">{patientName}</span>
          </p>

          {errorMsg && (
            <div className="mt-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleComplete} className="mt-8 space-y-6">
            
            {/* Medical Notes */}
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-gray-900 border-b pb-2">Medical Notes</h2>
              
              <div>
                <label className="block text-sm font-medium text-gray-700">Diagnosis *</label>
                <textarea
                  rows="3"
                  className="mt-1 w-full rounded-xl border border-gray-300 px-4 py-3 focus:border-blue-500 focus:outline-none"
                  placeholder="e.g. Acute viral pharyngitis"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Prescription</label>
                <textarea
                  rows="3"
                  className="mt-1 w-full rounded-xl border border-gray-300 px-4 py-3 focus:border-blue-500 focus:outline-none"
                  placeholder="e.g. Paracetamol 500mg, twice a day after meals"
                  value={prescription}
                  onChange={(e) => setPrescription(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Treatment / Follow-up Plan</label>
                <textarea
                  rows="2"
                  className="mt-1 w-full rounded-xl border border-gray-300 px-4 py-3 focus:border-blue-500 focus:outline-none"
                  placeholder="e.g. Drink plenty of water. Return if fever persists after 3 days."
                  value={treatmentPlan}
                  onChange={(e) => setTreatmentPlan(e.target.value)}
                />
              </div>
            </div>

            {/* Billing */}
            <div className="space-y-4 pt-4">
              <h2 className="text-lg font-semibold text-gray-900 border-b pb-2">Billing</h2>
              
              <div>
                <label className="block text-sm font-medium text-gray-700">Consultation Fee (RM) *</label>
                <div className="relative mt-1">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                    <span className="text-gray-500 sm:text-sm">RM</span>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="w-full rounded-xl border border-gray-300 pl-12 pr-4 py-3 focus:border-blue-500 focus:outline-none"
                    placeholder="50.00"
                    value={consultationFee}
                    onChange={(e) => setConsultationFee(e.target.value)}
                    required
                  />
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  The patient will be required to pay this amount to unlock their prescription and diagnosis.
                </p>
              </div>
            </div>

            <div className="pt-6">
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-blue-600 px-5 py-3.5 font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {saving ? "Saving & Finalizing..." : "Complete Consultation & Lock Notes"}
              </button>
            </div>
          </form>
        </div>

      </div>
    </div>
  );
}