import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { createNotification } from "../lib/notifications";

function formatTime(time24) {
  const [hourStr, minute] = time24.split(":");
  let hour = parseInt(hourStr, 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${hour}:${minute} ${ampm}`;
}

export default function BookAppointment() {
  const { doctorId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [doctorName, setDoctorName] = useState("Doctor");
  const [selectedDate, setSelectedDate] = useState("");
  const [mode, setMode] = useState("online");
  const [reason, setReason] = useState("");

  const [availability, setAvailability] = useState(null);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState("");

  const [loadingDoctor, setLoadingDoctor] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [loadingSubmit, setLoadingSubmit] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function loadDoctor() {
      setLoadingDoctor(true);
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", doctorId)
        .single();
      if (!error && data?.role === "doctor") {
        setDoctorName(data.full_name || "Doctor");
      }
      setLoadingDoctor(false);
    }
    loadDoctor();
  }, [doctorId]);

  useEffect(() => {
    async function loadAvailabilityAndBookedSlots() {
      setErrorMsg("");
      setSelectedSlot("");
      setAvailability(null);
      setBookedSlots([]);

      if (!selectedDate) return;

      setLoadingSlots(true);

      const chosen = new Date(selectedDate + "T00:00:00");
      const dayOfWeek = chosen.getDay();

      // FIX: use .limit(1) before .maybeSingle() to prevent
      // "multiple rows" error if duplicates exist in the table
      const { data: availabilityData, error: availabilityError } = await supabase
        .from("doctor_availability")
        .select("*")
        .eq("doctor_id", doctorId)
        .eq("day_of_week", dayOfWeek)
        .eq("is_available", true)
        .limit(1)
        .maybeSingle();

      if (availabilityError) {
        console.error("Availability error:", availabilityError.message);
        setErrorMsg("Failed to load doctor availability.");
        setLoadingSlots(false);
        return;
      }

      if (!availabilityData) {
        setAvailability(null);
        setLoadingSlots(false);
        return;
      }

      setAvailability(availabilityData);

      const startOfDay = new Date(selectedDate + "T00:00:00");
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(selectedDate + "T00:00:00");
      endOfDay.setHours(23, 59, 59, 999);

      const { data: bookedData, error: bookedError } = await supabase.rpc(
        "get_booked_slots",
        {
          p_doctor_id: doctorId,
          p_start: startOfDay.toISOString(),
          p_end: endOfDay.toISOString(),
        }
      );

      if (bookedError) {
        console.error("Booked slots error:", bookedError.message);
        setErrorMsg("Failed to load booked slots.");
        setLoadingSlots(false);
        return;
      }

      const bookedTimes = (bookedData || []).map((item) => {
        const dt = new Date(item.appointment_time);
        return dt.toTimeString().slice(0, 5);
      });

      setBookedSlots(bookedTimes);
      setLoadingSlots(false);
    }

    loadAvailabilityAndBookedSlots();
  }, [selectedDate, doctorId]);

  const generatedSlots = useMemo(() => {
    if (!availability?.start_time || !availability?.end_time || !selectedDate) return [];

    const slots = [];
    const duration = availability.slot_duration_minutes || 30;

    const [startHour, startMinute] = availability.start_time.slice(0, 5).split(":").map(Number);
    const [endHour, endMinute] = availability.end_time.slice(0, 5).split(":").map(Number);

    const start = new Date(`${selectedDate}T00:00:00`);
    start.setHours(startHour, startMinute, 0, 0);

    const end = new Date(`${selectedDate}T00:00:00`);
    end.setHours(endHour, endMinute, 0, 0);

    const current = new Date(start);
    const now = new Date();
    const isToday = selectedDate === new Date().toISOString().split("T")[0];

    while (current < end) {
      const hh = String(current.getHours()).padStart(2, "0");
      const mm = String(current.getMinutes()).padStart(2, "0");
      const timeStr = `${hh}:${mm}`;
      const isPastToday = isToday && current <= now;
      if (!bookedSlots.includes(timeStr) && !isPastToday) slots.push(timeStr);
      current.setMinutes(current.getMinutes() + duration);
    }

    return slots;
  }, [availability, bookedSlots, selectedDate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");

    if (!user) { navigate("/login"); return; }
    if (!selectedDate) { setErrorMsg("Please choose a date."); return; }
    if (!selectedSlot) { setErrorMsg("Please choose an available time slot."); return; }

    setLoadingSubmit(true);

    const appointmentDateTime = new Date(`${selectedDate}T${selectedSlot}:00`);

    const { data, error } = await supabase
      .from("appointments")
      .insert({
        patient_id: user.id,
        doctor_id: doctorId,
        appointment_time: appointmentDateTime.toISOString(),
        mode,
        reason,
        status: "pending",
      })
      .select()
      .single();

    if (error) {
      setLoadingSubmit(false);
      if (error.message?.toLowerCase().includes("duplicate") || error.message?.toLowerCase().includes("unique")) {
        setErrorMsg("Sorry, this slot was just taken. Please choose another time.");
      } else {
        setErrorMsg(error.message);
      }
      return;
    }

    await createNotification({
      userId: doctorId,
      title: "New Appointment Request",
      message: `A patient booked an appointment with you on ${appointmentDateTime.toLocaleDateString()} at ${formatTime(selectedSlot)}.`,
      type: "appointment_booked",
      relatedAppointmentId: data.id,
    });

    setLoadingSubmit(false);
    navigate("/appointments/patient");
  }

  // Derived info for the summary card
  const selectedDayName = selectedDate
    ? new Date(selectedDate + "T00:00:00").toLocaleDateString("en-MY", { weekday: "long", month: "long", day: "numeric" })
    : null;

  const hasSlots = generatedSlots.length > 0;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --b950: #082f49; --b900: #0c4a6e; --b800: #075985; --b700: #0369a1;
          --b600: #0284c7; --b500: #0ea5e9; --b400: #38bdf8; --b300: #7dd3fc;
          --b200: #bae6fd; --b100: #e0f2fe; --b50:  #f0f9ff; --white: #ffffff;
          --sans: 'DM Sans', sans-serif; --serif: 'Fraunces', serif;
          --ease: cubic-bezier(0.16, 1, 0.3, 1);
        }

        .pd-layout { display: flex; min-height: 100vh; font-family: var(--sans); background: #f8fafc; color: var(--b950); }
        .pd-main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
        .pd-content { padding: 40px 24px; flex: 1; overflow-y: auto; max-width: 720px; margin: 0 auto; width: 100%; animation: fadeUp 0.4s var(--ease) both; }

        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }

        .pd-back-link { display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 700; color: var(--b600); text-decoration: none; margin-bottom: 24px; transition: color 0.2s; }
        .pd-back-link:hover { color: var(--b800); }

        .pd-hero { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 20px; margin-bottom: 24px; }
        .pd-hero-title { font-family: var(--serif); font-size: 44px; color: var(--b950); font-weight: 400; line-height: 1.1; margin: 0; letter-spacing: -0.02em;}
        .pd-hero-title em { font-style: italic; color: var(--b600); }
        .pd-hero-sub { font-size: 14.5px; color: #64748b; margin-top: 8px; font-weight: 500; }

        .pd-doctor-tag { display: inline-flex; align-items: center; gap: 10px; background: #fff; border: 1.5px solid var(--b200); border-radius: 50px; padding: 6px 16px 6px 6px; font-size: 14.5px; font-weight: 700; color: var(--b950); box-shadow: 0 4px 12px rgba(8,47,73,0.04); }
        .pd-doctor-avatar { width: 32px; height: 32px; border-radius: 50%; background: linear-gradient(135deg, var(--b800), var(--b600)); color: #fff; display: flex; align-items: center; justify-content: center; font-family: var(--serif); font-size: 16px; flex-shrink: 0; }

        .pd-surface { background: #fff; border-radius: 24px; padding: 32px; box-shadow: 0 4px 24px rgba(8,47,73,0.04); display: flex; flex-direction: column; gap: 24px; border: 1px solid #e2e8f0; }

        .pd-alert { display: flex; align-items: center; gap: 10px; border-radius: 16px; padding: 16px 20px; font-size: 14.5px; font-weight: 500; border: 1px solid; animation: fadeUp .3s ease both; }
        .pd-alert-error { background: #fef2f2; border-color: #fecaca; color: #dc2626; }

        .pd-form-field { display: flex; flex-direction: column; gap: 8px; }
        .pd-label { font-size: 13.5px; font-weight: 700; color: #475569; display: flex; align-items: center; justify-content: space-between; }
        .pd-input { background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 14px; padding: 14px 16px; font-size: 14.5px; font-family: var(--sans); color: var(--b950); outline: none; transition: all 0.2s; width: 100%; resize: vertical; }
        .pd-input:focus { border-color: var(--b600); box-shadow: 0 0 0 4px var(--b100); background: #fff; }

        .pd-mode-group { display: flex; gap: 12px; }
        .pd-mode-btn { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 14px 16px; border-radius: 14px; border: 1.5px solid #cbd5e1; background: #f8fafc; font-size: 14.5px; font-weight: 600; font-family: var(--sans); color: #475569; cursor: pointer; transition: all 0.2s; }
        .pd-mode-btn:hover:not(.active) { background: var(--b50); border-color: var(--b400); color: var(--b900); }
        .pd-mode-btn.active { border-color: var(--b800); background: var(--b50); color: var(--b900); box-shadow: 0 0 0 3px var(--b100); }

        .pd-slot-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 10px; }
        .pd-slot { background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 14px; padding: 12px 8px; font-size: 14px; font-weight: 600; color: #475569; font-family: var(--sans); cursor: pointer; transition: all 0.2s; text-align: center; }
        .pd-slot:hover { border-color: var(--b400); background: var(--b50); color: var(--b800); transform: translateY(-1px); }
        .pd-slot.active { background: var(--b800); border-color: var(--b800); color: #fff; box-shadow: 0 4px 12px rgba(7,89,133,0.3); }
        
        .pd-slot-empty { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 24px 16px; background: #f8fafc; border: 1.5px dashed #cbd5e1; border-radius: 16px; color: #64748b; font-size: 14.5px; text-align: center; font-weight: 500; }
        .pd-slot-empty.error { border-color: #fca5a5; background: #fff5f5; color: #dc2626; }

        .pd-slots-info { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
        .pd-slots-date { font-size: 14px; font-weight: 700; color: var(--b950); display: flex; align-items: center; gap: 8px; }
        .pd-slots-count { font-size: 12px; font-weight: 700; color: var(--b600); background: var(--b50); padding: 4px 10px; border-radius: 50px; border: 1px solid var(--b200); }

        .pd-selected-strip { display: flex; align-items: center; gap: 10px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 14px; padding: 14px 16px; font-size: 14.5px; font-weight: 600; color: #166534; animation: fadeUp 0.3s ease both; margin-top: 8px; }

        .pd-btn-primary { display: flex; align-items: center; justify-content: center; width: 100%; background: var(--b800); color: #fff; border-radius: 14px; padding: 16px 24px; font-size: 15px; font-weight: 700; font-family: var(--sans); cursor: pointer; border: none; transition: all 0.2s; box-shadow: 0 6px 16px rgba(7,89,133,0.25); margin-top: 8px; }
        .pd-btn-primary:hover:not(:disabled) { background: var(--b900); transform: translateY(-2px); }
        .pd-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; transform: none; box-shadow: none; }

        .pd-spinner { width: 18px; height: 18px; border-radius: 50%; border: 2.5px solid rgba(255,255,255,0.3); border-top-color: #fff; animation: spin 0.8s linear infinite; margin-right: 8px; }

        @media (max-width: 600px) {
          .pd-hero { flex-direction: column; align-items: flex-start; gap: 16px; }
          .pd-mode-group { flex-direction: column; }
          .pd-surface { padding: 24px; }
        }
      `}</style>

      <div className="pd-layout">
        <main className="pd-main">
          <div className="pd-content">
            <button onClick={() => navigate(-1)} className="pd-back-link" style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              Back
            </button>

            {/* ── HERO HEADER ── */}
            <header className="pd-hero">
              <div>
                <h1 className="pd-hero-title">Book an <em>Appointment</em></h1>
                <p className="pd-hero-sub">Fill in your preferred date, mode, and time.</p>
              </div>
              <div className="pd-doctor-tag">
                <div className="pd-doctor-avatar">
                  {loadingDoctor ? "…" : doctorName.charAt(0).toUpperCase()}
                </div>
                {loadingDoctor ? "Loading doctor…" : `Dr. ${doctorName}`}
              </div>
            </header>

            <section className="pd-surface">
              {errorMsg && (
                <div className="pd-alert pd-alert-error">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  {errorMsg}
                </div>
              )}

              {/* Date */}
              <div className="pd-form-field">
                <label className="pd-label">Select Date</label>
                <input
                  type="date"
                  className="pd-input"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  min={new Date().toISOString().split("T")[0]}
                  required
                />
              </div>

              {/* Mode */}
              <div className="pd-form-field">
                <label className="pd-label">Consultation Mode</label>
                <div className="pd-mode-group">
                  <button
                    type="button"
                    className={`pd-mode-btn ${mode === "online" ? "active" : ""}`}
                    onClick={() => setMode("online")}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>
                    </svg>
                    Online
                  </button>
                  <button
                    type="button"
                    className={`pd-mode-btn ${mode === "f2f" ? "active" : ""}`}
                    onClick={() => setMode("f2f")}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>
                      <path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>
                    </svg>
                    Face-to-face
                  </button>
                </div>
              </div>

              {/* Reason */}
              <div className="pd-form-field">
                <label className="pd-label">
                  Reason <span style={{ fontWeight: 500, color: "#94a3b8" }}>(optional)</span>
                </label>
                <textarea
                  className="pd-input"
                  rows="3"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Fever, skin rash, chest pain..."
                />
              </div>

              {/* Time Slots */}
              <div className="pd-form-field" style={{ marginTop: "8px" }}>
                <label className="pd-label" style={{ marginBottom: "12px", borderBottom: "1px solid #e2e8f0", paddingBottom: "12px" }}>Available Time Slots</label>

                {!selectedDate ? (
                  <div className="pd-slot-empty">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/>
                      <line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                    Select a date to see available slots
                  </div>
                ) : loadingSlots ? (
                  <div className="pd-slot-empty" style={{ borderStyle: "solid", borderColor: "transparent", background: "transparent" }}>
                    <span className="pd-spinner" style={{ borderColor: "rgba(100,116,139,0.2)", borderTopColor: "#64748b" }} />
                    Loading available slots…
                  </div>
                ) : !availability ? (
                  <div className="pd-slot-empty error">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
                    </svg>
                    Doctor is not available on this day
                  </div>
                ) : !hasSlots ? (
                  <div className="pd-slot-empty error">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    No slots available for this day
                  </div>
                ) : (
                  <>
                    <div className="pd-slots-info">
                      <span className="pd-slots-date">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/>
                        </svg>
                        {selectedDayName}
                      </span>
                      <span className="pd-slots-count">{generatedSlots.length} slots</span>
                    </div>
                    <div className="pd-slot-grid">
                      {generatedSlots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSelectedSlot(slot)}
                          className={`pd-slot ${selectedSlot === slot ? "active" : ""}`}
                        >
                          {formatTime(slot)}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Selected summary */}
              {selectedSlot && (
                <div className="pd-selected-strip">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                  Slot selected: {selectedDayName} at {formatTime(selectedSlot)}
                </div>
              )}

              {/* Submit */}
              <button
                type="button"
                onClick={handleSubmit}
                disabled={loadingSubmit || !selectedSlot}
                className="pd-btn-primary"
              >
                {loadingSubmit ? (
                  <><span className="pd-spinner" /> Booking…</>
                ) : (
                  <>
                    Confirm Booking
                  </>
                )}
              </button>

            </section>
          </div>
        </main>
      </div>
    </>
  );
}