import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { createNotification } from "../lib/notifications";
import { motion, AnimatePresence } from "framer-motion";

// 🚨 FEATURE FLAG: Change to false to instantly use your old database signaling
const USE_FAST_WEBSOCKETS = true;

export default function ConsultationCall() {
  const { appointmentId } = useParams();
  const { user, profile } = useAuth();

  const [rtcConfig, setRtcConfig] = useState({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  });
  const [appointment, setAppointment] = useState(null);
  const [loading, setLoading] = useState(true);

  const [callStarting, setCallStarting] = useState(false);
  const [callJoining, setCallJoining] = useState(false);
  const [inCall, setInCall] = useState(false);

  const [remoteMicOn, setRemoteMicOn] = useState(true);
  const [remoteCamOn, setRemoteCamOn] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);

  const [callSeconds, setCallSeconds] = useState(0);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [hasJoinedOnce, setHasJoinedOnce] = useState(false);
  const [remoteLeft, setRemoteLeft] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [recordId, setRecordId] = useState(null);
  const [notes, setNotes] = useState("");
  const [prescription, setPrescription] = useState("");
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [treatmentPlan, setTreatmentPlan] = useState("");
  const [medicationResponse, setMedicationResponse] = useState("");
  const [followUpPlan, setFollowUpPlan] = useState("");
  const [doctorPrivateNotes, setDoctorPrivateNotes] = useState("");
  const [isFinalized, setIsFinalized] = useState(false);

  // ── Dynamic Prescribed Medications State (Updated with MOH Fields) ──
  const [prescribedMeds, setPrescribedMeds] = useState([]);

  const [consultationFee, setConsultationFee] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("unpaid");

  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [attachmentName, setAttachmentName] = useState("");
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [savingRecord, setSavingRecord] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [previousRecords, setPreviousRecords] = useState([]);
  const [expandedRecordId, setExpandedRecordId] = useState(null);
  
  const [activeDocTab, setActiveDocTab] = useState("notes"); 

  const [showEndModal, setShowEndModal] = useState(false);
  const [endingConsultation, setEndingConsultation] = useState(false);

  const joinIntentRef = useRef(false);
  const joinTimeRef = useRef(0);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const peerConnectionRef = useRef(null);

  const handledSignalIdsRef = useRef(new Set());
  const pendingIceCandidatesRef = useRef([]);
  const processedTrackIdsRef = useRef(new Set());

  const isDoctor = profile?.role === "doctor";
  const otherParticipantName = isDoctor
    ? appointment?.patient_name || "Patient"
    : `Dr. ${appointment?.doctor_name || "Doctor"}`;

  useEffect(() => {
    async function loadAppointment() {
      if (!user || !appointmentId) return;

      setLoading(true);
      setErrorMsg("");
      setSuccessMsg("");

      const { data: appointmentData, error } = await supabase
        .from("appointments")
        .select("*")
        .eq("id", appointmentId)
        .single();

      if (error || !appointmentData) {
        setErrorMsg("Consultation call not found.");
        setLoading(false);
        return;
      }

      const isParticipant =
        appointmentData.patient_id === user.id ||
        appointmentData.doctor_id === user.id;

      if (!isParticipant) {
        setErrorMsg("You are not allowed to access this call.");
        setLoading(false);
        return;
      }

      const { data: doctorData } = await supabase
        .from("profiles")
        .select("full_name, specialization")
        .eq("id", appointmentData.doctor_id)
        .maybeSingle();

      const { data: patientData } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", appointmentData.patient_id)
        .maybeSingle();

      setAppointment({
        ...appointmentData,
        consultation_status: appointmentData.consultation_status || "waiting",
        doctor_name: doctorData?.full_name || "Doctor",
        doctor_specialization: doctorData?.specialization || "-",
        patient_name: patientData?.full_name || "Patient",
      });

      const { data: recordData, error: recordError } = await supabase
        .from("consultation_records")
        .select("*")
        .eq("appointment_id", appointmentId)
        .maybeSingle();

      if (!recordError && recordData) {
        setRecordId(recordData.id);
        setNotes(recordData.notes || "");
        setPrescription(recordData.prescription || "");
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
        setConsultationFee(recordData.consultation_fee?.toString() || "");
        setPaymentStatus(recordData.payment_status || "unpaid");
      }

      // ── UPDATED: Fetch existing medications with all MOH fields ──
      const { data: medsData } = await supabase
        .from("patient_medications")
        .select("*")
        .eq("appointment_id", appointmentId);
      
      if (medsData && medsData.length > 0) {
        setPrescribedMeds(medsData.map(m => ({ 
          name: m.name || "", 
          dosage: m.dosage || "",
          route: m.route || "Oral",
          frequency: m.frequency || "",
          duration: m.duration || ""
        })));
      }

      if (profile?.role === "doctor") {
        const { data: previousRecordData, error: previousRecordError } =
          await supabase
            .from("consultation_records")
            .select("*")
            .eq("patient_id", appointmentData.patient_id)
            .neq("appointment_id", appointmentId)
            .order("consultation_date", { ascending: false });

        if (!previousRecordError) {
          setPreviousRecords(previousRecordData || []);
        }
      }

      try {
        const { data: { session } } = await supabase.auth.getSession();
        const { data: turnData, error: turnError } = await supabase.functions.invoke('get-turn-credentials', {
          headers: { Authorization: `Bearer ${session?.access_token}` }
        });
        if (!turnError && turnData?.iceServers) {
          setRtcConfig({ iceServers: turnData.iceServers });
        }
      } catch (err) {
        console.warn("Could not load TURN servers, falling back to STUN only.", err);
      }
      setLoading(false);
    }

    loadAppointment();
  }, [appointmentId, user, profile]);

  useEffect(() => {
    if (remoteConnected && inCall) {
      setSuccessMsg((prev) => {
        if (prev && prev.includes("Waiting")) return "";
        return prev;
      });
      setRemoteMicOn(true);
      setRemoteCamOn(true);
    }
  }, [remoteConnected, inCall]);

  useEffect(() => {
    if (!appointmentId) return;

    const appointmentChannel = supabase
      .channel(`consultation-call-appointment-${appointmentId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "appointments", filter: `id=eq.${appointmentId}` },
        (payload) => {
          setAppointment((prev) => prev ? { ...prev, ...payload.new, consultation_status: payload.new.consultation_status || prev.consultation_status } : prev);
          if (payload.new?.consultation_status === "completed") {
            leaveAndStopMedia(false);
            setSuccessMsg("Consultation has ended.");
            supabase
              .from("consultation_records")
              .select("*")
              .eq("appointment_id", appointmentId)
              .maybeSingle()
              .then(({ data }) => {
                if (data) {
                  setConsultationFee(data.consultation_fee?.toString() || "0");
                  setPaymentStatus(data.payment_status || "unpaid");
                  setIsFinalized(data.is_finalized || false);
                  setNotes(data.notes || "");
                  setPrescription(data.prescription || "");
                  setDiagnosis(data.diagnosis || "");
                }
              });
          }
        }
      )
      .subscribe();

    const recordChannel = supabase
      .channel(`consultation-call-record-${appointmentId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "consultation_records", filter: `appointment_id=eq.${appointmentId}` },
        (payload) => {
          if (payload.new) {
            setRecordId(payload.new.id);
            setConsultationFee(payload.new.consultation_fee?.toString() || "0");
            setPaymentStatus(payload.new.payment_status || "unpaid");
            setIsFinalized(payload.new.is_finalized || false);
            setNotes(payload.new.notes || "");
            setPrescription(payload.new.prescription || "");
            setDiagnosis(payload.new.diagnosis || "");
          }
        }
      ).subscribe();

    return () => {
      supabase.removeChannel(appointmentChannel);
      supabase.removeChannel(recordChannel);
    };
  }, [appointmentId]);

  function getPeerId() {
    if (!appointment || !user) return null;
    return user.id === appointment.doctor_id
      ? appointment.patient_id
      : appointment.doctor_id;
  }

  async function updateAppointmentConsultationStatus(status, extraFields = {}) {
    if (!appointment?.id) return;
    const { error } = await supabase
      .from("appointments")
      .update({ consultation_status: status, ...extraFields })
      .eq("id", appointment.id);
    if (error) {
      console.error(`Failed to update appointment to ${status}:`, error.message);
    } else {
      setAppointment((prev) => prev ? { ...prev, consultation_status: status, ...extraFields } : prev);
    }
  }

  async function sendSignal(signalType, payload, receiverId) {
    if (USE_FAST_WEBSOCKETS) {
      // ⚡ NEW RISK-FREE METHOD (Direct WebSocket Broadcast)
      const channel = supabase.channel(`webrtc-room-${appointment.id}`);
      await channel.send({
        type: 'broadcast',
        event: 'webrtc-signal',
        payload: {
          signal_type: signalType,
          payload: payload,
          sender_id: user.id,
          receiver_id: receiverId,
          created_at: new Date().toISOString()
        }
      });
    } else {
      // 🛡️ YOUR ORIGINAL WORKING CODE (Postgres Database Fallback)
      const { error } = await supabase.from("webrtc_signals").insert({
        appointment_id: appointment.id,
        sender_id: user.id,
        receiver_id: receiverId,
        signal_type: signalType,
        payload,
      });
      if (error) console.error(`Send ${signalType} error:`, error.message);
    }
  }

  async function loadPendingSignals() {
    if (!appointment || !user) return;
    const { data, error } = await supabase
      .from("webrtc_signals")
      .select("*")
      .eq("appointment_id", appointment.id)
      .eq("receiver_id", user.id)
      .order("created_at", { ascending: true });
    if (error) return;
    for (const signal of data || []) {
      if (handledSignalIdsRef.current.has(signal.id)) continue;
      handledSignalIdsRef.current.add(signal.id);
      try { await handleIncomingSignal(signal); } catch (e) { console.error("Pending signal error:", e); }
    }
  }

  // ✅ PASTE THIS NEW BLOCK IN ITS PLACE:
  useEffect(() => {
    if (!appointment || !user) return;
    let activeChannel = null;

    if (USE_FAST_WEBSOCKETS) {
      // ⚡ LISTEN VIA BROADCAST
      activeChannel = supabase
        .channel(`webrtc-room-${appointment.id}`)
        .on("broadcast", { event: "webrtc-signal" }, async ({ payload: signal }) => {
          if (signal.receiver_id !== user.id) return;
          try { await handleIncomingSignal(signal); } catch (e) { console.error(e); }
        });
    } else {
      // 🛡️ LISTEN VIA YOUR ORIGINAL DB TRIGGERS
      activeChannel = supabase
        .channel(`db-signals-${appointment.id}`)
        .on("postgres_changes", {
          event: "INSERT",
          schema: "public",
          table: "webrtc_signals",
          filter: `appointment_id=eq.${appointment.id}`
        }, async (payload) => {
          const signal = payload.new;
          if (signal.receiver_id !== user.id) return;
          try { await handleIncomingSignal(signal); } catch (e) { console.error(e); }
        });
    }

    activeChannel.subscribe();

    return () => {
      if (activeChannel) supabase.removeChannel(activeChannel);
    };
  }, [appointment, user]);

  useEffect(() => {
    return () => { leaveAndStopMedia(false); };
  }, []);

  useEffect(() => {
    let interval;
    if (inCall) {
      interval = setInterval(() => { setCallSeconds((prev) => prev + 1); }, 1000);
    }
    return () => { if (interval) clearInterval(interval); };
  }, [inCall]);

  function teardownWebRTC() {
    pendingIceCandidatesRef.current = [];
    processedTrackIdsRef.current = new Set();
    if (peerConnectionRef.current) {
      peerConnectionRef.current.ontrack = null;
      peerConnectionRef.current.onicecandidate = null;
      peerConnectionRef.current.onconnectionstatechange = null;
      peerConnectionRef.current.oniceconnectionstatechange = null;
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach((track) => track.stop());
      remoteStreamRef.current = null;
    }
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setInCall(false);
    setRemoteConnected(false);
  }

  function leaveAndStopMedia(resetMessages = true) {
    teardownWebRTC();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    setCallSeconds(0);
    if (resetMessages) {
      setSuccessMsg("You left the call.");
      setErrorMsg("");
    }
  }

  async function ensureLocalStream() {
    if (localStreamRef.current) return localStreamRef.current;
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    localStreamRef.current = stream;
    setMicEnabled(true);
    setCameraEnabled(true);
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
      localVideoRef.current.muted = true;
      localVideoRef.current.playsInline = true;
      localVideoRef.current.autoplay = true;
    }
    return stream;
  }

  function createPeerConnection() {
    if (peerConnectionRef.current) return peerConnectionRef.current;
    const pc = new RTCPeerConnection(rtcConfig);
    remoteStreamRef.current = new MediaStream();
    processedTrackIdsRef.current = new Set();
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
      remoteVideoRef.current.playsInline = true;
      remoteVideoRef.current.autoplay = true;
    }
    pc.ontrack = (event) => {
      const inboundStream = event.streams?.[0];
      if (inboundStream) {
        remoteStreamRef.current = inboundStream;
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = inboundStream;
          remoteVideoRef.current.playsInline = true;
          remoteVideoRef.current.autoplay = true;
        }
        setRemoteConnected(true);
        setRemoteLeft(false);
        setInCall(true);
        return;
      }
      if (event.track && !processedTrackIdsRef.current.has(event.track.id)) {
        processedTrackIdsRef.current.add(event.track.id);
        remoteStreamRef.current.addTrack(event.track);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStreamRef.current;
          remoteVideoRef.current.playsInline = true;
          remoteVideoRef.current.autoplay = true;
        }
        setRemoteConnected(true);
        setRemoteLeft(false);
        setInCall(true);
      }
    };
    pc.onicecandidate = async (event) => {
      if (!event.candidate) return;
      const peerId = getPeerId();
      if (!peerId) return;
      try { await sendSignal("ice-candidate", event.candidate.toJSON(), peerId); } catch (e) {}
    };
    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      if (state === "disconnected" || state === "failed" || state === "closed") {
        setInCall(false);
        setRemoteConnected(false);
      }
      if (state === "connected" || state === "completed") setInCall(true);
    };
    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      if (state === "disconnected" || state === "failed" || state === "closed") {
        setInCall(false);
        setRemoteConnected(false);
      }
      if (state === "connected") setInCall(true);
    };
    peerConnectionRef.current = pc;
    return pc;
  }

  async function attachLocalTracks() {
    const stream = await ensureLocalStream();
    const pc = createPeerConnection();
    const existingTrackIds = pc.getSenders().map((sender) => sender.track?.id).filter(Boolean);
    stream.getTracks().forEach((track) => {
      if (!existingTrackIds.includes(track.id)) pc.addTrack(track, stream);
    });
  }

  async function flushPendingIceCandidates(pc) {
    if (!pendingIceCandidatesRef.current.length) return;
    for (const candidate of pendingIceCandidatesRef.current) {
      try { await pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch (e) {}
    }
    pendingIceCandidatesRef.current = [];
  }

  async function handleIncomingSignal(signal) {
    if (!appointment) return;
    const signalTime = new Date(signal.created_at).getTime();
    if (signalTime && signalTime < joinTimeRef.current - 2000) return;

    if (signal.signal_type === "leave") {
      setSuccessMsg(`${otherParticipantName} has left the call.`);
      setRemoteConnected(false);
      setRemoteLeft(true);
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
      return;
    }

    if (signal.signal_type === "call-ended") {
      leaveAndStopMedia(false);
      setSuccessMsg("The doctor has ended the consultation.");
      supabase
        .from("consultation_records")
        .select("*")
        .eq("appointment_id", appointment.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data) {
            setConsultationFee(data.consultation_fee?.toString() || "0");
            setPaymentStatus(data.payment_status || "unpaid");
            setIsFinalized(data.is_finalized || false);
            setNotes(data.notes || "");
            setPrescription(data.prescription || "");
            setDiagnosis(data.diagnosis || "");
          }
          setAppointment(prev => ({ ...prev, consultation_status: "completed", status: "completed" }));
        });
      return;
    }

    if (signal.signal_type === "media-state") {
      if (signal.payload.type === "mic") setRemoteMicOn(signal.payload.enabled);
      else if (signal.payload.type === "camera") setRemoteCamOn(signal.payload.enabled);
      return;
    }

    if (!joinIntentRef.current) return;

    if (signal.signal_type === "request-offer") {
      if (isDoctor) {
        if (Date.now() - joinTimeRef.current < 3000) return;
        await handleStartCall();
      }
      return;
    }

    const pc = createPeerConnection();
    if (!peerConnectionRef.current || pc !== peerConnectionRef.current) return;
    await attachLocalTracks();

    if (signal.signal_type === "offer") {
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.payload));
        await flushPendingIceCandidates(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await sendSignal("answer", answer, signal.sender_id);
        setHasJoinedOnce(true);
      } catch (err) {}
      return;
    }

    if (signal.signal_type === "answer") {
      try {
        if (pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription(new RTCSessionDescription(signal.payload));
          await flushPendingIceCandidates(pc);
          setHasJoinedOnce(true);
        }
      } catch (err) {}
      return;
    }

    if (signal.signal_type === "ice-candidate") {
      try {
        if (pc.remoteDescription && pc.remoteDescription.type) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.payload));
        } else {
          pendingIceCandidatesRef.current.push(signal.payload);
        }
      } catch (e) {}
    }
  }

  async function handleStartCall() {
    if (!appointment || !isDoctor) return;
    await supabase.from("webrtc_signals").delete().eq("appointment_id", appointment.id);
    joinIntentRef.current = true;
    joinTimeRef.current = Date.now();
    setCallStarting(true);
    setErrorMsg("");
    setSuccessMsg("");
    setRemoteLeft(false);
    try {
      teardownWebRTC();
      pendingIceCandidatesRef.current = [];
      await attachLocalTracks();
      const pc = createPeerConnection();
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      await sendSignal("offer", offer, appointment.patient_id);
      await updateAppointmentConsultationStatus("active", { started_at: new Date().toISOString() });
      setHasJoinedOnce(true);
      setSuccessMsg("Call started. Waiting for patient...");
    } catch (e) {
      setErrorMsg(e.message || "Failed to start call.");
    } finally {
      setCallStarting(false);
    }
  }

  async function handleJoinCall() {
    if (!appointment || isDoctor) return;
    joinIntentRef.current = true;
    joinTimeRef.current = Date.now();
    setCallJoining(true);
    setErrorMsg("");
    setSuccessMsg("");
    setRemoteLeft(false);
    try {
      teardownWebRTC();
      pendingIceCandidatesRef.current = [];
      await attachLocalTracks();
      setHasJoinedOnce(true);
      await sendSignal("request-offer", { timestamp: Date.now() }, appointment.doctor_id);
      setSuccessMsg("Joined. Connecting to Doctor...");
    } catch (e) {
      setErrorMsg(e.message || "Failed to join call.");
    } finally {
      setCallJoining(false);
    }
  }

  async function handleLeaveCall() {
    const peerId = getPeerId();
    if (peerId) {
      try { await sendSignal("leave", { timestamp: Date.now() }, peerId); } catch (e) {}
    }
    joinIntentRef.current = false;
    leaveAndStopMedia(true);
  }

  function toggleMic() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !micEnabled;
    stream.getAudioTracks().forEach((track) => { track.enabled = next; });
    setMicEnabled(next);
    const peerId = getPeerId();
    if (peerId) sendSignal("media-state", { type: "mic", enabled: next }, peerId).catch(console.error);
  }

  function toggleCamera() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !cameraEnabled;
    stream.getVideoTracks().forEach((track) => { track.enabled = next; });
    setCameraEnabled(next);
    const peerId = getPeerId();
    if (peerId) sendSignal("media-state", { type: "camera", enabled: next }, peerId).catch(console.error);
  }

  async function uploadAttachment() {
    if (!attachmentFile || !appointment || !user) return { url: attachmentUrl, name: attachmentName };
    setUploadingFile(true);
    const safeName = attachmentFile.name.replace(/\s+/g, "_");
    const filePath = `${appointment.id}/${Date.now()}_${safeName}`;
    const { error: uploadError } = await supabase.storage.from("consultation-files").upload(filePath, attachmentFile, { upsert: true });
    setUploadingFile(false);
    if (uploadError) { setErrorMsg(uploadError.message); return null; }
    const { data } = supabase.storage.from("consultation-files").getPublicUrl(filePath);
    return { url: data.publicUrl, name: attachmentFile.name };
  }

  // ── UPDATED: Handle Dynamic Medication Array ──
  const handleAddMed = () => setPrescribedMeds([...prescribedMeds, { name: "", dosage: "", route: "Oral", frequency: "", duration: "" }]);
  const handleRemoveMed = (index) => setPrescribedMeds(prescribedMeds.filter((_, i) => i !== index));
  const handleMedChange = (index, field, value) => {
    const updated = [...prescribedMeds];
    updated[index][field] = value;
    setPrescribedMeds(updated);
  };

  // ── UPDATED: Helper function to sync medications accurately with all fields ──
  async function syncMedications() {
    if (!appointment) return;
    
    const validMeds = prescribedMeds.filter(m => m.name.trim() !== "");
    
    // Delete existing records for this appointment so we don't duplicate on multiple saves
    await supabase.from("patient_medications").delete().eq("appointment_id", appointment.id);
    
    // Insert updated list
    if (validMeds.length > 0) {
      const medsToInsert = validMeds.map(m => ({
        appointment_id: appointment.id,
        patient_id: appointment.patient_id,
        name: m.name.trim(),
        dosage: m.dosage?.trim() || "",
        route: m.route?.trim() || "Oral",
        frequency: m.frequency?.trim() || "",
        duration: m.duration?.trim() || "",
        status: "active"
      }));
      
      const { error } = await supabase.from("patient_medications").insert(medsToInsert);
      if (error) console.error("Error saving medications:", error);
    }
  }

  async function handleSaveRecord() {
    if (!appointment || !isDoctor) return;
    setSavingRecord(true);
    setErrorMsg("");
    setSuccessMsg("");
    let uploadedFileData = null;
    if (attachmentFile) {
      uploadedFileData = await uploadAttachment();
      if (!uploadedFileData) { setSavingRecord(false); return; }
    }
    const finalAttachmentUrl = uploadedFileData?.url || attachmentUrl || null;
    const finalAttachmentName = uploadedFileData?.name || attachmentName || null;

    if (recordId) {
      const { error } = await supabase
        .from("consultation_records")
        .update({
          notes, prescription, chief_complaint: chiefComplaint, symptoms, diagnosis,
          treatment_plan: treatmentPlan, medication_response: medicationResponse,
          follow_up_plan: followUpPlan, doctor_private_notes: doctorPrivateNotes,
          is_finalized: isFinalized, consultation_fee: parseFloat(consultationFee) || 0,
          attachment_url: finalAttachmentUrl, attachment_name: finalAttachmentName,
          updated_at: new Date().toISOString(),
        })
        .eq("id", recordId)
        .eq("doctor_id", user.id);
      
      // Sync dynamic medications
      await syncMedications();
      
      setSavingRecord(false);
      if (error) { setErrorMsg(error.message); return; }
      setAttachmentUrl(finalAttachmentUrl || "");
      setAttachmentName(finalAttachmentName || "");
      setAttachmentFile(null);
      setSuccessMsg("Consultation record and medications updated successfully.");
      return;
    }

    const { data, error } = await supabase
      .from("consultation_records")
      .insert({
        appointment_id: appointment.id, patient_id: appointment.patient_id, doctor_id: user.id,
        consultation_date: appointment.appointment_time || new Date().toISOString(),
        consultation_mode: appointment.mode || "online",
        doctor_name_snapshot: appointment.doctor_name || "",
        doctor_specialization_snapshot: appointment.doctor_specialization || "",
        notes, prescription, chief_complaint: chiefComplaint, symptoms, diagnosis,
        treatment_plan: treatmentPlan, medication_response: medicationResponse,
        follow_up_plan: followUpPlan, doctor_private_notes: doctorPrivateNotes,
        is_finalized: isFinalized, consultation_fee: parseFloat(consultationFee) || 0,
        attachment_url: finalAttachmentUrl, attachment_name: finalAttachmentName,
      })
      .select()
      .single();
    
    // Sync dynamic medications
    await syncMedications();

    setSavingRecord(false);
    if (error) { setErrorMsg(error.message); return; }
    setRecordId(data.id);
    setAttachmentUrl(finalAttachmentUrl || "");
    setAttachmentName(finalAttachmentName || "");
    setAttachmentFile(null);
    setSuccessMsg("Consultation record and medications saved successfully.");
  }

  async function handleEndConsultation() {
    if (!appointment || !isDoctor) return;
    try {
      setEndingConsultation(true);
      setErrorMsg("");
      setSuccessMsg("");

      const recordPayload = {
        appointment_id: appointment.id, patient_id: appointment.patient_id, doctor_id: user.id,
        consultation_date: appointment.appointment_time || new Date().toISOString(),
        consultation_mode: appointment.mode || "online",
        doctor_name_snapshot: appointment.doctor_name || "",
        doctor_specialization_snapshot: appointment.doctor_specialization || "",
        notes, prescription, chief_complaint: chiefComplaint, symptoms, diagnosis,
        treatment_plan: treatmentPlan, medication_response: medicationResponse,
        follow_up_plan: followUpPlan, doctor_private_notes: doctorPrivateNotes,
        is_finalized: true, consultation_fee: parseFloat(consultationFee) || 0,
      };
      if (recordId) {
        await supabase.from("consultation_records").update(recordPayload).eq("id", recordId);
      } else {
        const { data } = await supabase.from("consultation_records").insert(recordPayload).select().single();
        if (data) setRecordId(data.id);
      }

      // Sync dynamic medications
      await syncMedications();

      const { error: updateError } = await supabase
        .from("appointments")
        .update({ consultation_status: "completed", status: "completed", ended_at: new Date().toISOString() })
        .eq("id", appointment.id)
        .eq("doctor_id", user.id);
      if (updateError) throw updateError;
      
      try {
        const docName = appointment.doctor_name || profile?.full_name || "your doctor";
        await createNotification({ userId: appointment.patient_id, title: "Consultation Completed", message: `Your consultation with Dr. ${docName} has been completed.`, type: "consultation_completed", relatedAppointmentId: appointment.id });
        await createNotification({ userId: appointment.patient_id, title: "Rate Your Experience", message: `Please take a moment to rate your consultation with Dr. ${docName}.`, type: "review_request", relatedAppointmentId: appointment.id });
        if (typeof consultationFee !== 'undefined' && parseFloat(consultationFee) > 0) {
          const isUnpaid = typeof paymentStatus !== 'undefined' ? paymentStatus === "unpaid" : true;
          if (isUnpaid) {
            await createNotification({ userId: appointment.patient_id, title: "Payment Required", message: `Please complete the payment of RM ${Number(consultationFee).toFixed(2)} to unlock your diagnosis and prescription from Dr. ${docName}.`, type: "payment_required", relatedAppointmentId: appointment.id });
          }
        }
      } catch (notifError) { console.error("Notification Error on Call Page:", notifError); }
      
      setAppointment(prev => ({ ...prev, consultation_status: "completed", status: "completed" }));
      const peerId = getPeerId();
      if (peerId) sendSignal("call-ended", { timestamp: Date.now() }, peerId).catch(console.error);
      setIsFinalized(true);
      leaveAndStopMedia(false);
      setShowEndModal(false);
      setSuccessMsg("Consultation ended and prescriptions issued successfully.");
    } catch (error) {
      console.error("End consultation error:", error);
      setErrorMsg(error.message || "Failed to end consultation.");
    } finally {
      setEndingConsultation(false);
    }
  }

  function formatCallDuration(totalSeconds) {
    const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
    const seconds = String(totalSeconds % 60).padStart(2, "0");
    return hours === "00" ? `${minutes}:${seconds}` : `${hours}:${minutes}:${seconds}`;
  }

  const localVideoActive = useMemo(() => {
    return localStreamRef.current?.getVideoTracks()?.some((track) => track.enabled);
  }, [cameraEnabled, inCall, remoteConnected, successMsg, errorMsg]);

  function getCallStatusText() {
    if (appointment?.consultation_status === "completed") return "Consultation completed";
    if (remoteLeft) return "Participant left the call";
    if (inCall && remoteConnected) return "Connected";
    if (callStarting) return "Starting call...";
    if (callJoining) return "Joining call...";
    if (localStreamRef.current && !remoteConnected) return "Waiting for other participant";
    if (appointment?.consultation_status === "active") return hasJoinedOnce ? "Ready to reconnect" : "Ready to join";
    return "Waiting for consultation to start";
  }

  function getConsultationStageLabel() {
    const status = appointment?.consultation_status;
    if (status === "completed") return "Completed";
    if (status === "active") return "Active";
    return "Waiting";
  }

  function getInitials(name) {
    if (!name) return "?";
    return name.split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  }

  const helperText = useMemo(() => {
    if (appointment?.consultation_status === "completed") return "This consultation has already ended.";
    if (inCall && remoteConnected) return "Call is connected. You can continue the consultation.";
    if (localStreamRef.current && !remoteConnected) return "Your camera is ready. Waiting for the other participant to connect.";
    if (isDoctor && appointment?.consultation_status === "active") return hasJoinedOnce ? "You can restart the call if needed." : "Start the call when you are ready.";
    if (!isDoctor && appointment?.consultation_status === "active") return hasJoinedOnce ? "You can rejoin the call." : "Join the call when ready.";
    return "Please wait until the consultation is started.";
  }, [appointment, inCall, remoteConnected, isDoctor, hasJoinedOnce]);

  const doctorCanStart = isDoctor && appointment?.consultation_status === "active" && !inCall;
  const patientCanJoin = !isDoctor && appointment?.consultation_status === "active" && !inCall;

  const statusInfo = {
    active: { bg: "#f0fdf4", border: "#bbf7d0", text: "#16a34a", dot: "#22c55e", label: "Active" },
    completed: { bg: "#f0f9ff", border: "#bae6fd", text: "#0284c7", dot: "#0ea5e9", label: "Completed" },
    waiting: { bg: "#fffbeb", border: "#fde68a", text: "#d97706", dot: "#f59e0b", label: "Waiting" },
  }[appointment?.consultation_status || "waiting"] || { bg: "#f8fafc", border: "#e2e8f0", text: "#64748b", dot: "#94a3b8", label: appointment?.consultation_status };

  if (loading) {
    return (
      <div className="pd-layout" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--b600)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 1s linear infinite', marginRight: 12 }}><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/></svg>
        <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
        <span style={{ color: "var(--b600)", fontWeight: 600, fontFamily: "var(--sans)" }}>Loading consultation call...</span>
      </div>
    );
  }

  if (errorMsg && !appointment) {
    return (
      <div className="pd-layout" style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
        <p style={{ fontWeight: 700, fontSize: 20, color: 'var(--b950)', fontFamily: "var(--sans)" }}>{errorMsg}</p>
        <Link to={`/consultation/${appointmentId}`} style={{ marginTop: 16, color: 'var(--b600)', textDecoration: 'none', fontWeight: 600, fontFamily: "var(--sans)" }}>← Back to Consultation Room</Link>
      </div>
    );
  }

  if (appointment?.consultation_status === "completed") {
    return (
      <CompletedConsultationView
        isDoctor={isDoctor}
        appointment={appointment}
        isFinalized={isFinalized}
        notes={notes}
        diagnosis={diagnosis}
        prescription={prescription}
        paymentStatus={paymentStatus}
        consultationFee={parseFloat(consultationFee) || 0}
      />
    );
  }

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
        }

        .pd-layout { display: flex; min-height: 100vh; font-family: var(--sans); background: #f8fafc; color: var(--b950); }
        .pd-main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
        .pd-content { padding: 32px 24px; flex: 1; max-width: 1600px; margin: 0 auto; width: 100%; animation: fadeUp 0.4s var(--ease) both; }

        @keyframes fadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }

        /* ── HERO HEADER ── */
        .pd-hero { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 20px; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid #e2e8f0; }
        .pd-hero-title { font-family: var(--serif); font-size: 36px; color: var(--b950); font-weight: 400; line-height: 1.1; margin: 0; letter-spacing: -0.02em;}
        .pd-hero-title em { font-style: italic; color: var(--b600); }
        .pd-hero-sub { font-size: 14.5px; color: #64748b; margin-top: 6px; font-weight: 500; }
        
        .pd-status-badge { display: inline-flex; align-items: center; gap: 8px; border-radius: 50px; padding: 6px 16px; font-size: 13px; font-weight: 700; border: 1.5px solid; white-space: nowrap; }
        .pd-status-dot { width: 8px; height: 8px; border-radius: 50%; }
        .pulse-dot { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; display: inline-block; animation: pulse 2s infinite; }
        @keyframes pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:0.5; transform:scale(0.85); } }

        /* ── ALERTS ── */
        .pd-alert { display: flex; align-items: center; gap: 10px; border-radius: 12px; padding: 14px 20px; font-size: 14px; font-weight: 600; margin-bottom: 24px; border: 1px solid; animation: fadeUp .3s ease both; }
        .pd-alert-error { background: #fef2f2; border-color: #fecaca; color: #dc2626; }
        .pd-alert-success { background: #f0fdf4; border-color: #bbf7d0; color: #16a34a; }

        /* ── BUTTONS ── */
        .pd-btn-primary { display: inline-flex; align-items: center; justify-content: center; background: var(--b800); color: #fff; border-radius: 50px; padding: 10px 20px; font-size: 14px; font-weight: 700; font-family: var(--sans); cursor: pointer; border: none; transition: all 0.2s; box-shadow: 0 4px 12px rgba(7,89,133,0.25); white-space: nowrap; }
        .pd-btn-primary:hover:not(:disabled) { background: var(--b900); transform: translateY(-2px); }
        .pd-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; transform: none; box-shadow: none; }

        .pd-btn-success { background: #10b981; color: #fff; border: none; border-radius: 50px; padding: 10px 20px; font-size: 14px; font-weight: 700; cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 12px rgba(16,185,129,0.25); }
        .pd-btn-success:hover:not(:disabled) { background: #059669; transform: translateY(-2px); }
        .pd-btn-success:disabled { opacity: 0.6; cursor: not-allowed; transform: none; box-shadow: none; }

        .pd-btn-ghost { background: #f8fafc; color: var(--b800); border: 1.5px solid #cbd5e1; border-radius: 50px; padding: 9px 18px; font-size: 14px; font-weight: 700; cursor: pointer; transition: all 0.2s; }
        .pd-btn-ghost:hover:not(:disabled) { background: var(--b50); border-color: var(--b400); color: var(--b900); }
        .pd-btn-ghost:disabled { opacity: 0.5; cursor: not-allowed; }

        .pd-btn-danger-ghost { background: #fef2f2; color: #dc2626; border: 1.5px solid #fecaca; border-radius: 50px; padding: 9px 18px; font-size: 14px; font-weight: 700; cursor: pointer; transition: all 0.2s; }
        .pd-btn-danger-ghost:hover:not(:disabled) { background: #fee2e2; border-color: #fca5a5; }
        .pd-btn-danger-ghost:disabled { opacity: 0.5; cursor: not-allowed; }

        /* ── GRID & LAYOUT ── */
        .pd-call-grid { display: grid; grid-template-columns: 1fr 440px; gap: 24px; align-items: start; }
        .pd-video-column { display: flex; flex-direction: column; gap: 20px; }
        .pd-video-wrap { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }

        /* ── DOCTOR TABBED PANEL ── */
        .doc-panel-card { background: #fff; border-radius: 20px; border: 1px solid #e2e8f0; box-shadow: 0 8px 32px rgba(8,47,73,0.06); display: flex; flex-direction: column; height: fit-content; max-height: calc(100vh - 120px); position: sticky; top: 20px; overflow: hidden; }
        .doc-panel-header { padding: 16px 20px; border-bottom: 1px solid #f1f5f9; background: #f8fafc; }
        .doc-panel-title { font-size: 16px; font-weight: 700; color: var(--b950); margin: 0; }
        
        .doc-tabs { display: flex; gap: 4px; padding: 12px 20px 0; background: #f8fafc; border-bottom: 1px solid #e2e8f0; overflow-x: auto; scrollbar-width: none; }
        .doc-tabs::-webkit-scrollbar { display: none; }
        .doc-tab-btn { padding: 10px 14px; font-size: 13.5px; font-weight: 600; color: #64748b; background: transparent; border: none; border-bottom: 2.5px solid transparent; cursor: pointer; white-space: nowrap; transition: color 0.2s; }
        .doc-tab-btn:hover { color: var(--b700); }
        .doc-tab-btn.active { color: var(--b800); border-bottom-color: var(--b600); }
        
        .doc-tab-content { padding: 24px 20px; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 20px; }
        .doc-tab-content::-webkit-scrollbar { width: 6px; }
        .doc-tab-content::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 6px; }

        /* ── FORMS ── */
        .pd-form-field { display: flex; flex-direction: column; gap: 6px; }
        .pd-label { font-size: 13px; font-weight: 700; color: #475569; }
        .pd-input, .pd-select { background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 10px 14px; font-size: 14px; font-family: var(--sans); color: var(--b950); outline: none; transition: all 0.2s; width: 100%; resize: vertical; }
        .pd-input:focus, .pd-select:focus { border-color: var(--b600); box-shadow: 0 0 0 4px var(--b100); background: #fff; }
        
        input[type=number].pd-input { -moz-appearance: textfield; }
        input[type=number].pd-input::-webkit-outer-spin-button, input[type=number].pd-input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        input[type=file].pd-input { padding: 7px 12px; }

        /* ── MODAL ── */
        .pd-modal-overlay { position: fixed; inset: 0; z-index: 100; display: flex; align-items: center; justify-content: center; background: rgba(8,47,73,0.4); backdrop-filter: blur(8px); padding: 20px; }
        .pd-modal { background: #fff; border-radius: 24px; max-width: 480px; width: 100%; box-shadow: 0 24px 48px rgba(8,47,73,0.2); overflow: hidden; animation: fadeUp 0.3s var(--ease) both; }

        @media (max-width: 1200px) {
          .pd-call-grid { grid-template-columns: 1fr 360px; }
          .pd-video-wrap { grid-template-columns: 1fr; } /* Stack videos if screen gets too tight */
        }
        @media (max-width: 900px) { 
          .pd-call-grid { grid-template-columns: 1fr; } 
          .pd-video-wrap { grid-template-columns: 1fr 1fr; }
          .doc-panel-card { height: 600px; position: relative; top: 0; }
        }
        @media (max-width: 768px) {
          .pd-content { padding: 20px; }
          .pd-hero { flex-direction: column; align-items: flex-start; gap: 16px; }
          .pd-hero-title { font-size: 28px; }
          .pd-video-wrap { grid-template-columns: 1fr; }
        }
      `}</style>

      <main className="pd-main">
        <div className="pd-content">
          <Link to={`/consultation/${appointment.id}`} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "13.5px", fontWeight: 700, color: "var(--b600)", textDecoration: "none", marginBottom: "20px" }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            Back to Consultation Room
          </Link>

          {/* ── HERO HEADER ── */}
          <header className="pd-hero">
            <div>
              <h1 className="pd-hero-title">Consultation <em>Call</em></h1>
              <p className="pd-hero-sub">Live teleconsultation · {isDoctor ? "Doctor View" : "Patient View"}</p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
              <span className="pd-status-badge" style={{ background: statusInfo.bg, borderColor: statusInfo.border, color: statusInfo.text }}>
                <span className="pd-status-dot" style={{ background: statusInfo.dot }} />
                {getConsultationStageLabel()}
              </span>
              <span className="pd-status-badge" style={{ background: remoteConnected ? "#f0fdf4" : "#f8fafc", borderColor: remoteConnected ? "#bbf7d0" : "#e2e8f0", color: remoteConnected ? "#16a34a" : "#64748b" }}>
                {remoteConnected ? <><span className="pulse-dot" style={{marginRight: 6}} />Connected</> : getCallStatusText()}
              </span>
              <span className="pd-status-badge" style={{ background: "var(--b950)", borderColor: "var(--b950)", color: "#fff", fontFamily: "monospace", letterSpacing: "0.05em" }}>
                {inCall ? formatCallDuration(callSeconds) : "—:——"}
              </span>
              {isDoctor && isFinalized && (
                <span className="pd-status-badge" style={{ background: "#f0fdf4", borderColor: "#bbf7d0", color: "#16a34a" }}>
                  ✓ Finalized
                </span>
              )}
            </div>
          </header>

          {/* ── ALERTS ── */}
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

          {/* ── PATIENT VIEW ── */}
          {!isDoctor ? (
            <div>
              <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 20, padding: "16px 24px", marginBottom: 24, display: "flex", alignItems: "center", gap: 12 }}>
                <svg width="20" height="20" fill="none" stroke="var(--b600)" strokeWidth="2.5" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                <p style={{ color: "var(--b950)", fontSize: 14.5, margin: 0, fontWeight: 600 }}>{helperText}</p>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 24, marginBottom: 24 }}>
                <VideoCard title="You" subtitle="Patient" videoRef={localVideoRef} fallbackInitials={getInitials(appointment.patient_name)} showCameraOff={!localVideoActive} overlayText={!localVideoActive ? "Camera is off" : ""} muted isMicOn={micEnabled} isCamOn={cameraEnabled} />
                <VideoCard title={otherParticipantName} subtitle="Doctor" videoRef={remoteVideoRef} fallbackInitials={getInitials(otherParticipantName)} showCameraOff={!remoteConnected || !remoteCamOn} overlayText={remoteLeft ? "Doctor left the call" : !remoteConnected ? "Waiting for doctor to connect" : !remoteCamOn ? "Doctor turned off camera" : ""} isMicOn={remoteMicOn} isCamOn={remoteCamOn} />
              </div>

              <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 20, padding: 24 }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                  {patientCanJoin && (
                    <button className="pd-btn-success" onClick={handleJoinCall} disabled={callJoining}>
                      {callJoining ? "Joining…" : hasJoinedOnce ? "↩ Rejoin Call" : "▶ Join Call"}
                    </button>
                  )}
                  {joinIntentRef.current && (
                    <>
                      <button className="pd-btn-ghost" onClick={toggleMic} disabled={!localStreamRef.current || appointment.consultation_status !== "active"}>
                        {micEnabled ? "🎙 Mute" : "🔇 Unmute"}
                      </button>
                      <button className="pd-btn-ghost" onClick={toggleCamera} disabled={!localStreamRef.current || appointment.consultation_status !== "active"}>
                        {cameraEnabled ? "📷 Camera Off" : "📷 Camera On"}
                      </button>
                      <button className="pd-btn-danger-ghost" onClick={handleLeaveCall} disabled={!localStreamRef.current && !peerConnectionRef.current}>
                        Leave Call
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* ── DOCTOR VIEW (GRID LAYOUT) ── */
            <div className="pd-call-grid">

              {/* LEFT: Video & Controls */}
              <div className="pd-video-column">
                
                {/* Status bar */}
                <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "16px 20px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "var(--b950)" }}>{appointment?.patient_name || "Patient"}</h2>
                    <p style={{ margin: "2px 0 0", fontSize: 13, color: "#64748b", fontWeight: 500 }}>{helperText}</p>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: remoteConnected ? "#166534" : "#b45309", background: remoteConnected ? "#f0fdf4" : "#fffbeb", border: `1px solid ${remoteConnected ? "#bbf7d0" : "#fde68a"}`, borderRadius: 50, padding: "4px 12px" }}>
                      {remoteConnected ? <><span className="pulse-dot" />Patient In Call</> : remoteLeft ? "Patient Left" : "Awaiting Patient"}
                    </span>
                  </div>
                </div>

                {/* Videos */}
                <div className="pd-video-wrap">
                  <VideoCard title="You" subtitle="Doctor" videoRef={localVideoRef} fallbackInitials={getInitials(appointment.doctor_name)} showCameraOff={!localVideoActive} overlayText={!localVideoActive ? "Camera is off" : ""} muted isMicOn={micEnabled} isCamOn={cameraEnabled} />
                  <VideoCard title={otherParticipantName} subtitle="Patient" videoRef={remoteVideoRef} fallbackInitials={getInitials(otherParticipantName)} showCameraOff={!remoteConnected || !remoteCamOn} overlayText={remoteLeft ? "Patient left the call" : !remoteConnected ? "Waiting for patient" : !remoteCamOn ? "Patient camera off" : ""} isMicOn={remoteMicOn} isCamOn={remoteCamOn} />
                </div>

                {/* Controls */}
                <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: 20 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                    {doctorCanStart && (
                      <button className="pd-btn-success" onClick={handleStartCall} disabled={callStarting}>
                        {callStarting ? "Starting…" : hasJoinedOnce ? "↩ Restart Call" : "▶ Start Call"}
                      </button>
                    )}
                    {joinIntentRef.current && (
                      <>
                        <button className="pd-btn-ghost" onClick={toggleMic} disabled={!localStreamRef.current || appointment.consultation_status !== "active"}>
                          {micEnabled ? "🎙 Mute" : "🔇 Unmute"}
                        </button>
                        <button className="pd-btn-ghost" onClick={toggleCamera} disabled={!localStreamRef.current || appointment.consultation_status !== "active"}>
                          {cameraEnabled ? "📷 Cam Off" : "📷 Cam On"}
                        </button>
                        <button className="pd-btn-danger-ghost" onClick={handleLeaveCall} disabled={!localStreamRef.current && !peerConnectionRef.current}>
                          Leave Call
                        </button>
                      </>
                    )}
                    <button className="pd-btn-primary" onClick={() => setShowEndModal(true)} disabled={appointment.consultation_status === "completed" || endingConsultation} style={{ marginLeft: "auto", background: "#dc2626" }}>
                      {endingConsultation ? "Ending…" : "End Consultation"}
                    </button>
                  </div>
                </div>

              </div>

              {/* RIGHT: Tabbed Note Panel */}
              <div className="doc-panel-card">
                <div className="doc-panel-header">
                  <h3 className="doc-panel-title">Clinical Notes</h3>
                </div>
                
                {/* Tabs */}
                <div className="doc-tabs">
                  <button className={`doc-tab-btn ${activeDocTab === 'notes' ? 'active' : ''}`} onClick={() => setActiveDocTab('notes')}>Notes</button>
                  <button className={`doc-tab-btn ${activeDocTab === 'rx' ? 'active' : ''}`} onClick={() => setActiveDocTab('rx')}>Plan & Rx</button>
                  <button className={`doc-tab-btn ${activeDocTab === 'save' ? 'active' : ''}`} onClick={() => setActiveDocTab('save')}>Billing & Save</button>
                  <button className={`doc-tab-btn ${activeDocTab === 'history' ? 'active' : ''}`} onClick={() => setActiveDocTab('history')}>History</button>
                </div>

                {/* Tab Content */}
                <div className="doc-tab-content">
                  
                  {/* TAB 1: NOTES (Simplified) */}
                  {activeDocTab === 'notes' && (
                    <AnimatePresence mode="wait">
                      <motion.div initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} exit={{opacity:0}} style={{display:"flex", flexDirection:"column", gap: 16}}>
                        
                        <div className="pd-form-field">
                          <label className="pd-label">Symptoms & Chief Complaint</label>
                          <textarea rows={4} value={symptoms} onChange={(e) => setSymptoms(e.target.value)} className="pd-input" placeholder="Document patient's main issues, symptoms, and findings..." />
                        </div>
                        
                        <div className="pd-form-field">
                          <label className="pd-label">Assessment / Diagnosis</label>
                          <textarea rows={2} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className="pd-input" placeholder="Provisional diagnosis..." />
                        </div>

                        <div className="pd-form-field">
                          <label className="pd-label" style={{color: "#dc2626"}}>Private Notes 🔒</label>
                          <textarea rows={2} value={doctorPrivateNotes} onChange={(e) => setDoctorPrivateNotes(e.target.value)} className="pd-input" placeholder="Internal notes (hidden from patient)..." style={{borderColor: "#fecaca", background: "#fef2f2"}} />
                        </div>

                      </motion.div>
                    </AnimatePresence>
                  )}

                  {/* TAB 2: RX & PLAN (Prescription field RESTORED) */}
                  {activeDocTab === 'rx' && (
                    <AnimatePresence mode="wait">
                      <motion.div initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} exit={{opacity:0}} style={{display:"flex", flexDirection:"column", gap: 16}}>
                        
                        <div style={{ background: "var(--b50)", padding: 16, borderRadius: 12, border: "1px solid var(--b200)" }}>
                          <label className="pd-label" style={{ display: "flex", alignItems: "center", justifyItems: "space-between", gap: 6, marginBottom: 12 }}>
                            💊 Digital Prescriptions (E-Script)
                          </label>
                          
                          {prescribedMeds.map((med, i) => (
                            <div key={i} style={{ background: "#fff", border: "1px solid #cbd5e1", borderRadius: "10px", padding: "16px", marginBottom: "12px", position: "relative", boxShadow: "0 2px 8px rgba(8,47,73,0.03)" }}>
                              
                              <button type="button" onClick={() => handleRemoveMed(i)} title="Remove Medication" style={{ position: "absolute", top: "12px", right: "12px", background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca", borderRadius: "6px", width: "24px", height: "24px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontWeight: "bold" }}>
                                ✕
                              </button>

                              <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "12px" }}>
                                <div className="pd-form-field">
                                  <label className="pd-label" style={{fontSize: "11.5px", color: "#64748b", textTransform: "uppercase"}}>Medication Name</label>
                                  <input className="pd-input" style={{ padding: "8px 12px" }} placeholder="e.g. Paracetamol" value={med.name} onChange={(e) => handleMedChange(i, 'name', e.target.value)} />
                                </div>
                                
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                                  <div className="pd-form-field">
                                    <label className="pd-label" style={{fontSize: "11.5px", color: "#64748b", textTransform: "uppercase"}}>Dosage</label>
                                    <input className="pd-input" style={{ padding: "8px 12px" }} placeholder="e.g. 500mg" value={med.dosage} onChange={(e) => handleMedChange(i, 'dosage', e.target.value)} />
                                  </div>
                                  <div className="pd-form-field">
                                    <label className="pd-label" style={{fontSize: "11.5px", color: "#64748b", textTransform: "uppercase"}}>Route</label>
                                    <select className="pd-select" style={{ padding: "8px 12px" }} value={med.route} onChange={(e) => handleMedChange(i, 'route', e.target.value)}>
                                      <option value="Oral">Oral (Mouth)</option>
                                      <option value="Topical">Topical (Skin)</option>
                                      <option value="Inhalation">Inhalation</option>
                                      <option value="Sublingual">Sublingual</option>
                                      <option value="Ophthalmic">Ophthalmic (Eye)</option>
                                      <option value="Otic">Otic (Ear)</option>
                                    </select>
                                  </div>
                                </div>

                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                                  <div className="pd-form-field">
                                    <label className="pd-label" style={{fontSize: "11.5px", color: "#64748b", textTransform: "uppercase"}}>Frequency</label>
                                    <input className="pd-input" style={{ padding: "8px 12px" }} placeholder="e.g. TDS (3x Daily)" value={med.frequency} onChange={(e) => handleMedChange(i, 'frequency', e.target.value)} />
                                  </div>
                                  <div className="pd-form-field">
                                    <label className="pd-label" style={{fontSize: "11.5px", color: "#64748b", textTransform: "uppercase"}}>Duration</label>
                                    <input className="pd-input" style={{ padding: "8px 12px" }} placeholder="e.g. 1 Week" value={med.duration} onChange={(e) => handleMedChange(i, 'duration', e.target.value)} />
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                          
                          <button type="button" onClick={handleAddMed} className="pd-btn-ghost" style={{ fontSize: 13, padding: "8px 16px", background: "#fff", width: "100%", border: "1px dashed var(--b400)", color: "var(--b700)" }}>
                            + Add Another Medication
                          </button>
                        </div>

                        {/* RESTORED: General Rx Notes */}
                        <div className="pd-form-field">
                          <label className="pd-label">General Rx Notes</label>
                          <textarea rows={2} value={prescription} onChange={(e) => setPrescription(e.target.value)} className="pd-input" placeholder="Overall instructions…" />
                        </div>

                        {/* Combined Treatment Plan & Follow up into one clean box */}
                        <div className="pd-form-field">
                          <label className="pd-label">Overall Treatment & Follow-Up Plan</label>
                          <textarea rows={3} value={treatmentPlan} onChange={(e) => setTreatmentPlan(e.target.value)} className="pd-input" placeholder="General recommendations, lifestyle advice, and follow-up timeline..." />
                        </div>

                      </motion.div>
                    </AnimatePresence>
                  )}

                  {/* TAB 3: SAVE & BILLING (Cleaned up) */}
                  {activeDocTab === 'save' && (
                    <AnimatePresence mode="wait">
                      <motion.div initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} exit={{opacity:0}} style={{display:"flex", flexDirection:"column", gap: 20}}>
                        
                        <div className="pd-form-field">
                          <label className="pd-label">Patient Summary Notes (Visible to Patient)</label>
                          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="pd-input" placeholder="A friendly summary visible on the patient's dashboard..." />
                        </div>

                        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: "16px" }}>
                          <label style={{ color: "var(--b950)", fontSize: 13, fontWeight: 700 }}>Consultation Fee (RM)</label>
                          <div style={{ position: "relative", marginTop: 8 }}>
                            <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--b600)", fontWeight: 700, fontSize: 14 }}>RM</span>
                            <input type="number" step="0.01" min="0" className="pd-input" style={{ paddingLeft: 46, fontSize: 16, fontWeight: 700 }} placeholder="0.00" value={consultationFee} onChange={(e) => setConsultationFee(e.target.value)} />
                          </div>
                        </div>

                        <div className="pd-form-field">
                          <label className="pd-label">Upload Medical Document</label>
                          <input type="file" className="pd-input" onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)} />
                          {attachmentName && <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--b600)", fontWeight: 600 }}>Attached: {attachmentName}</p>}
                        </div>

                        <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", background: "var(--b50)", borderRadius: 12, padding: "12px 16px", border: "1px solid var(--b200)" }}>
                          <input type="checkbox" checked={isFinalized} onChange={(e) => setIsFinalized(e.target.checked)} style={{ width: 16, height: 16, accentColor: "var(--b800)" }} />
                          <span style={{ fontSize: 13, color: "var(--b950)", fontWeight: 700 }}>Mark record as Finalized</span>
                        </label>

                        <button className="pd-btn-primary" onClick={handleSaveRecord} disabled={savingRecord || uploadingFile} style={{ width: "100%", padding: "14px" }}>
                          {savingRecord || uploadingFile ? "Saving…" : "💾 Save Record"}
                        </button>
                      </motion.div>
                    </AnimatePresence>
                  )}

                  {/* TAB 4: HISTORY */}
                  {activeDocTab === 'history' && (
                    <AnimatePresence mode="wait">
                      <motion.div initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} exit={{opacity:0}} style={{display:"flex", flexDirection:"column", gap: 12}}>
                        {previousRecords.length === 0 ? (
                          <div style={{ background: "#f8fafc", borderRadius: 12, padding: "20px", textAlign: "center", color: "#64748b", fontSize: 13.5, border: "1px dashed #cbd5e1" }}>No previous records found.</div>
                        ) : (
                          previousRecords.map((record) => {
                            const isExpanded = expandedRecordId === record.id;
                            return (
                              <div key={record.id} style={{ border: "1px solid #e2e8f0", borderRadius: 12, overflow: "hidden" }}>
                                <div style={{ background: "#f8fafc", padding: "12px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                                  <div>
                                    <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "var(--b950)" }}>{record.diagnosis?.trim() ? record.diagnosis : "No diagnosis"}</p>
                                    <p style={{ margin: "2px 0 0", fontSize: 11, color: "#64748b" }}>{new Date(record.consultation_date).toLocaleDateString()}</p>
                                  </div>
                                  <button type="button" onClick={() => setExpandedRecordId(isExpanded ? null : record.id)} className="pd-btn-ghost" style={{ fontSize: 11, padding: "6px 12px" }}>
                                    {isExpanded ? "Hide" : "View"}
                                  </button>
                                </div>
                                {isExpanded && (
                                  <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: 10, borderTop: "1px solid #e2e8f0" }}>
                                    <RecordField label="Notes" value={record.notes} />
                                    <RecordField label="Plan" value={record.treatment_plan} />
                                    <RecordField label="Rx" value={record.prescription} />
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </motion.div>
                    </AnimatePresence>
                  )}

                </div>
              </div>

            </div>
          )}
        </div>
      </main>

      {/* ── END CONSULTATION MODAL ── */}
      {showEndModal && (
        <div className="pd-modal-overlay">
          <div className="pd-modal">
            <div style={{ height: 6, background: "linear-gradient(90deg, var(--b800), var(--b600))" }} />
            <div style={{ padding: "32px 36px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
                <div style={{ width: 48, height: 48, borderRadius: "50%", background: "#fef2f2", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <svg width="24" height="24" fill="none" stroke="#dc2626" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                </div>
                <h2 style={{ margin: 0, fontSize: 24, fontWeight: 400, color: "var(--b950)", fontFamily: "var(--serif)" }}>End Consultation?</h2>
              </div>
              <p style={{ color: "#475569", fontSize: 14.5, marginBottom: 24, lineHeight: 1.6, fontWeight: 500 }}>
                This will mark the appointment as <strong>completed</strong> and end the call for both parties. Make sure you've saved your record first.
              </p>
              
              {prescribedMeds.filter(m => m.name.trim() !== "").length > 0 && (
                <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534", padding: "12px", borderRadius: "12px", marginBottom: "20px", fontSize: "13px", fontWeight: 600 }}>
                  ✓ {prescribedMeds.filter(m => m.name.trim() !== "").length} digital prescriptions will be issued to the patient's portal.
                </div>
              )}

              <div style={{ background: "#f8fafc", borderRadius: 16, padding: "20px", marginBottom: 28, border: "1px solid #e2e8f0" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <div>
                    <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Patient</p>
                    <p style={{ margin: "4px 0 0", fontSize: 14.5, fontWeight: 700, color: "var(--b950)" }}>{appointment?.patient_name || "Patient"}</p>
                  </div>
                  <div>
                    <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Status</p>
                    <p style={{ margin: "4px 0 0", fontSize: 14.5, fontWeight: 700, color: "var(--b950)" }}>{getConsultationStageLabel()}</p>
                  </div>
                  {parseFloat(consultationFee) > 0 && (
                    <div style={{ gridColumn: "1/-1", borderTop: "1px solid #e2e8f0", paddingTop: 16, marginTop: 4 }}>
                      <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Consultation Fee</p>
                      <p style={{ margin: "4px 0 0", fontSize: 18, fontWeight: 700, color: "var(--b800)" }}>RM {parseFloat(consultationFee).toFixed(2)}</p>
                    </div>
                  )}
                </div>
              </div>
              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowEndModal(false)} disabled={endingConsultation} className="pd-btn-ghost">Cancel</button>
                <button type="button" onClick={handleEndConsultation} disabled={endingConsultation} className="pd-btn-primary" style={{ background: "#dc2626" }}>
                  {endingConsultation ? "Ending…" : "Yes, End Consultation"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── COMPLETED CONSULTATION VIEW ──
function CompletedConsultationView({ isDoctor, appointment, isFinalized, notes, diagnosis, prescription, paymentStatus, consultationFee }) {
  const endedAt = appointment?.ended_at ? new Date(appointment.ended_at).toLocaleString() : "Not available";
  const isLocked = !isDoctor && paymentStatus === "unpaid" && consultationFee > 0;
  const [isRedirecting, setIsRedirecting] = useState(false);

  const handlePayment = async () => {
    try {
      setIsRedirecting(true);
      const returnUrl = window.location.origin + window.location.pathname;
      const { data, error } = await supabase.functions.invoke('create-checkout', {
        body: { appointmentId: appointment.id, fee: consultationFee, returnUrl }
      });
      if (error) throw error;
      if (data?.url) window.location.href = data.url;
      else throw new Error("No checkout URL returned from Stripe.");
    } catch (err) {
      console.error("Payment redirect error:", err);
      alert("Could not start payment. Please check console for details.");
      setIsRedirecting(false);
    }
  };

  return (
    <div className="pd-layout" style={{ justifyContent: 'center' }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');`}</style>
      <div style={{ maxWidth: 860, margin: "0 auto", padding: "60px 24px", width: "100%", animation: "fadeUp 0.4s var(--ease) both" }}>

        {/* Hero Card */}
        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 32, boxShadow: "0 24px 64px -12px rgba(8,47,73,0.08)", overflow: "hidden", marginBottom: 32 }}>
          <div style={{ height: 6, background: "linear-gradient(90deg, var(--b800), var(--b600))" }} />
          <div style={{ padding: "48px 40px 32px", textAlign: "center" }}>
            <div style={{ width: 80, height: 80, borderRadius: "50%", background: "var(--b50)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px", border: "2px solid var(--b200)", color: "var(--b700)" }}>
              <svg width="36" height="36" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            </div>
            <h1 style={{ margin: "0 0 12px", fontSize: 36, fontWeight: 400, color: "var(--b950)", fontFamily: "var(--serif)" }}>
              Consultation Complete
            </h1>
            <p style={{ color: "#64748b", fontSize: 16, margin: 0, fontWeight: 500 }}>
              {isDoctor ? "The session has ended successfully." : "Your consultation has concluded. Thank you for your visit."}
            </p>
          </div>

          {/* Meta grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 1, background: "#e2e8f0", borderTop: "1px solid #e2e8f0", borderBottom: "1px solid #e2e8f0" }}>
            {[
              ["Patient", appointment?.patient_name || "Patient"],
              ["Doctor", `Dr. ${appointment?.doctor_name || "Doctor"}`],
              ["Specialization", appointment?.doctor_specialization || "—"],
              ["Ended At", endedAt],
              ["Record Finalized", isFinalized ? "Yes ✓" : "Pending"],
              ["Status", "Completed"],
            ].map(([k, v]) => (
              <div key={k} style={{ background: "#f8fafc", padding: "20px 24px" }}>
                <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em" }}>{k}</p>
                <p style={{ margin: "6px 0 0", fontSize: 14.5, fontWeight: 700, color: "var(--b950)" }}>{v}</p>
              </div>
            ))}
          </div>

          {/* Medical Notes Section */}
          <div style={{ padding: "40px" }}>
            {isLocked ? (
              <div style={{ border: "2px dashed #bae6fd", borderRadius: 24, padding: "48px 32px", textAlign: "center", background: "#f0f9ff" }}>
                <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#e0f2fe", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px", color: "var(--b600)" }}>
                  <svg width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                </div>
                <h2 style={{ margin: "0 0 12px", fontSize: 24, fontWeight: 400, color: "var(--b950)", fontFamily: "var(--serif)" }}>Medical Records Locked</h2>
                <p style={{ color: "#64748b", fontSize: 15, maxWidth: 460, margin: "0 auto 24px", lineHeight: 1.6, fontWeight: 500 }}>
                  Your diagnosis and prescription are ready. Complete the payment to unlock your full medical records.
                </p>
                <div style={{ display: "inline-block", background: "#fff", border: "1.5px solid #bae6fd", borderRadius: 16, padding: "16px 32px", margin: "0 0 24px", color: "var(--b950)" }}>
                  <span style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.02em" }}>RM {consultationFee.toFixed(2)}</span>
                  <span style={{ fontSize: 14.5, color: "#64748b", marginLeft: 10, fontWeight: 600 }}>due now</span>
                </div>
                <br />
                <button
                  onClick={handlePayment}
                  disabled={isRedirecting}
                  className="pd-btn-primary"
                  style={{ width: "auto", padding: "16px 36px", fontSize: 16 }}
                >
                  {isRedirecting ? "Connecting to Checkout…" : `Pay RM ${consultationFee.toFixed(2)} Securely`}
                </button>
                <p style={{ margin: "16px 0 0", fontSize: 12.5, color: "#94a3b8", fontWeight: 500 }}>Secured by Stripe · 256-bit encryption</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                {consultationFee > 0 && (
                  <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 16, padding: "20px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: 14.5, fontWeight: 700, color: "#166534" }}>Consultation Fee</span>
                    <span style={{ fontSize: 20, fontWeight: 700, color: "#14532d" }}>RM {consultationFee.toFixed(2)} <span style={{ fontSize: 13, fontWeight: 600, color: "#16a34a", textTransform: "capitalize" }}>({paymentStatus})</span></span>
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 20 }}>
                  <CompletedDetailCard label="Diagnosis / Assessment" value={diagnosis} accent="var(--b600)" />
                  <CompletedDetailCard label="Consultation Notes" value={notes} accent="var(--b800)" />
                  <CompletedDetailCard label="Prescription / Instructions" value={prescription} accent="#dc2626" />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Back button */}
        <div style={{ textAlign: "center" }}>
          <Link
            to={isDoctor ? "/dashboard/doctor" : "/dashboard/patient"}
            className="pd-btn-primary"
          >
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{marginRight: 8}}><path d="M3 9l9-7 9 7v11a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-5a2 2 0 0 1 2-2h2"/></svg>
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

function CompletedDetailCard({ label, value, accent = "var(--b600)" }) {
  return (
    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 20, overflow: "hidden" }}>
      <div style={{ padding: "16px 20px", background: "#f8fafc", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 4, height: 16, borderRadius: 2, background: accent }} />
        <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</p>
      </div>
      <div style={{ padding: "20px" }}>
        <p style={{ margin: 0, fontSize: 14.5, color: "var(--b950)", lineHeight: 1.6, whiteSpace: "pre-wrap", fontWeight: 500 }}>{value?.trim() ? value : <span style={{ color: "#94a3b8", fontStyle: "italic", fontWeight: 400 }}>No information recorded</span>}</p>
      </div>
    </div>
  );
}

// ── SHARED SUB-COMPONENTS ──

function VideoCard({ title, subtitle, videoRef, fallbackInitials, showCameraOff, overlayText, muted = false, isMicOn = true, isCamOn = true }) {
  return (
    <div style={{ borderRadius: 20, overflow: "hidden", border: "1px solid var(--b900)", background: "#0f172a", position: "relative", boxShadow: "0 8px 24px rgba(8,47,73,0.15)", width: "100%", aspectRatio: "16/9" }}>
      <video ref={videoRef} autoPlay playsInline muted={muted} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      
      {/* Icons */}
      <div style={{ position: "absolute", top: 12, right: 12, display: "flex", gap: 6 }}>
        <div style={{ width: 32, height: 32, borderRadius: "50%", background: isCamOn ? "rgba(15,23,42,0.6)" : "#dc2626", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(8px)" }}>
          {isCamOn
            ? <svg width="16" height="16" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
            : <svg width="16" height="16" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
          }
        </div>
        <div style={{ width: 32, height: 32, borderRadius: "50%", background: isMicOn ? "rgba(15,23,42,0.6)" : "#dc2626", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(8px)" }}>
          {isMicOn
            ? <svg width="16" height="16" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
            : <svg width="16" height="16" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
          }
        </div>
      </div>

      {/* Label */}
      <div style={{ position: "absolute", bottom: 12, left: 12, background: "rgba(15,23,42,0.7)", borderRadius: 10, padding: "6px 12px", backdropFilter: "blur(8px)" }}>
        <p style={{ margin: 0, fontSize: 10, color: "rgba(255,255,255,0.7)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>{subtitle}</p>
        <p style={{ margin: "2px 0 0", fontSize: 13.5, fontWeight: 700, color: "#fff" }}>{title}</p>
      </div>

      {/* Fallback overlay */}
      {showCameraOff && (
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, #0f172a, #1e293b)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(14,165,233,0.1)", border: "2px solid rgba(14,165,233,0.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: 700, color: "var(--b400)", fontFamily: "var(--sans)" }}>
            {fallbackInitials}
          </div>
          {overlayText && <p style={{ margin: "12px 0 0", fontSize: 13, color: "#cbd5e1", fontWeight: 500, fontFamily: "var(--sans)" }}>{overlayText}</p>}
        </div>
      )}
    </div>
  );
}

function RecordField({ label, value }) {
  return (
    <div style={{ background: "#f1f5f9", borderRadius: 12, padding: "12px" }}>
      <p style={{ margin: 0, fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</p>
      <p style={{ margin: "2px 0 0", fontSize: 13.5, color: "var(--b950)", whiteSpace: "pre-wrap", lineHeight: 1.5, fontWeight: 500 }}>{value?.trim() ? value : <span style={{ color: "#94a3b8", fontStyle: "italic" }}>—</span>}</p>
    </div>
  );
}