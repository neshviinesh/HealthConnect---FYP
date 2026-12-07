import { useMemo, useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";

/* ─── Data ────────────────────────────────────────────────────── */
const SYMPTOM_CHIPS = [
  "Fever","Headache","Sore throat","Cough","Runny nose",
  "Nausea","Vomiting","Diarrhea","Body ache","Fatigue",
  "Dizziness","Stomach pain","Chest pain","Shortness of breath",
  "Rash","Joint pain","Back pain","Insomnia",
];

const DURATION_OPTIONS = [
  { value:"", label:"Select duration" },
  { value:"1", label:"1 day" },{ value:"2", label:"2 days" },
  { value:"3", label:"3 days" },{ value:"4", label:"4 days" },
  { value:"5", label:"5 days" },{ value:"6", label:"6 days" },
  { value:"7", label:"1 week" },{ value:"14", label:"2 weeks" },
  { value:"21", label:"3 weeks" },{ value:"30", label:"1 month" },
];

const GENDER_OPTIONS = [
  { value:"", label:"Prefer not to say" },
  { value:"male", label:"Male" },
  { value:"female", label:"Female" },
  { value:"other", label:"Other" },
];

const URGENT_SIGNS = [
  { icon:"💔", label:"Chest pain or pressure" },
  { icon:"😮‍💨", label:"Difficulty breathing" },
  { icon:"⚡", label:"Fainting or seizures" },
  { icon:"🩸", label:"Severe or uncontrolled bleeding" },
  { icon:"🌀", label:"Sudden confusion" },
  { icon:"⚠️", label:"Sudden one-sided weakness" },
  { icon:"🌡️", label:"Fever above 40°C" },
  { icon:"👁️", label:"Sudden vision changes" },
];

const BODY_AREAS = [
  { id:"head",   label:"Head",    top:"4%",  left:"50%"  },
  { id:"chest",  label:"Chest",   top:"28%", left:"50%"  },
  { id:"abdomen",label:"Abdomen", top:"46%", left:"50%"  },
  { id:"arms",   label:"Arms",    top:"30%", left:"22%"  },
  { id:"legs",   label:"Legs",    top:"68%", left:"50%"  },
  { id:"back",   label:"Back",    top:"35%", left:"80%"  },
  { id:"throat", label:"Throat",  top:"14%", left:"50%"  },
];

const BODY_AREA_SYMPTOMS = {
  head:    ["Headache","Dizziness","Migraine","Head pressure"],
  chest:   ["Chest pain","Shortness of breath","Palpitations","Cough"],
  abdomen: ["Stomach pain","Nausea","Vomiting","Diarrhea","Bloating"],
  arms:    ["Joint pain","Numbness","Weakness","Rash"],
  legs:    ["Joint pain","Leg cramps","Swelling","Body ache"],
  back:    ["Back pain","Stiffness","Muscle spasm"],
  throat:  ["Sore throat","Difficulty swallowing","Hoarseness"],
};

/* ─── Helpers ─────────────────────────────────────────────────── */
function getUrgencyConfig(urgency) {
  switch ((urgency || "").toLowerCase()) {
    case "low":  return {
      bg:"#f0f9ff", border:"#bae6fd", text:"#0369a1",
      badgeBg:"#e0f2fe", badgeBorder:"#bae6fd", badgeText:"#0284c7",
      icon:"🔵", label:"Low Urgency", barColor:"#38bdf8",
    };
    case "high": return {
      bg:"#fff1f2", border:"#fda4af", text:"#881337",
      badgeBg:"#ffe4e6", badgeBorder:"#fda4af", badgeText:"#9f1239",
      icon:"🔴", label:"High Urgency", barColor:"#f43f5e",
    };
    default: return {
      bg:"#fffbeb", border:"#fde68a", text:"#78350f",
      badgeBg:"#fef3c7", badgeBorder:"#fde68a", badgeText:"#92400e",
      icon:"🟡", label:"Medium Urgency", barColor:"#f59e0b",
    };
  }
}

/* ─── Sub-components ──────────────────────────────────────────── */
function AnimatedOrbs() {
  return (
    <div style={{ position:"fixed",inset:0,pointerEvents:"none",overflow:"hidden",zIndex:0 }} aria-hidden="true">
      {[
        { w:600,h:600,bg:"rgba(56,189,248,0.06)",t:"-150px",l:"-100px",delay:"0s" },
        { w:400,h:400,bg:"rgba(14,165,233,0.05)",t:"40%",r:"-80px",delay:"-7s" },
        { w:300,h:300,bg:"rgba(2,132,199,0.04)",b:"5%",l:"30%",delay:"-13s" },
        { w:250,h:250,bg:"rgba(56,189,248,0.04)",t:"60%",r:"20%",delay:"-4s" },
      ].map((o,i) => (
        <div key={i} style={{
          position:"absolute", borderRadius:"50%",
          width:o.w, height:o.h,
          background:`radial-gradient(circle,${o.bg},transparent 70%)`,
          top:o.t, left:o.l, right:o.r, bottom:o.b,
          filter:"blur(60px)",
          animation:`scOrbFloat 18s ease-in-out ${o.delay} infinite`,
        }} />
      ))}
    </div>
  );
}

function PulseDot({ color="#38bdf8", size=10 }) {
  return (
    <span style={{ position:"relative", display:"inline-flex", alignItems:"center", justifyContent:"center", width:size, height:size }}>
      <span style={{
        position:"absolute", inset:0, borderRadius:"50%",
        background:color, opacity:0.35,
        animation:"scPulseRing 2s ease-in-out infinite",
      }} />
      <span style={{ width:size*0.6, height:size*0.6, borderRadius:"50%", background:color, position:"relative", zIndex:1 }} />
    </span>
  );
}

function BodyMap({ onAreaClick }) {
  const [hovered, setHovered] = useState(null);
  return (
    <div style={{ position:"relative", width:"100%", maxWidth:180, margin:"0 auto" }}>
      <svg viewBox="0 0 100 200" style={{ width:"100%", opacity:0.25 }} fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="50" cy="14" rx="13" ry="13" stroke="#7dd3fc" strokeWidth="2"/>
        <rect x="30" y="27" width="40" height="50" rx="8" stroke="#7dd3fc" strokeWidth="2"/>
        <rect x="30" y="77" width="40" height="40" rx="6" stroke="#7dd3fc" strokeWidth="2"/>
        <rect x="10" y="27" width="20" height="50" rx="8" stroke="#7dd3fc" strokeWidth="2"/>
        <rect x="70" y="27" width="20" height="50" rx="8" stroke="#7dd3fc" strokeWidth="2"/>
        <rect x="32" y="117" width="14" height="60" rx="7" stroke="#7dd3fc" strokeWidth="2"/>
        <rect x="54" y="117" width="14" height="60" rx="7" stroke="#7dd3fc" strokeWidth="2"/>
      </svg>
      {BODY_AREAS.map(area => (
        <button
          key={area.id}
          type="button"
          onClick={() => onAreaClick(area.id)}
          onMouseEnter={() => setHovered(area.id)}
          onMouseLeave={() => setHovered(null)}
          title={`See symptoms for ${area.label}`}
          style={{
            position:"absolute",
            top:area.top, left:area.left,
            transform:"translate(-50%,-50%)",
            width: hovered===area.id ? 28 : 18,
            height: hovered===area.id ? 28 : 18,
            borderRadius:"50%",
            background: hovered===area.id ? "#38bdf8" : "rgba(125,211,252,0.4)",
            border:`2px solid ${hovered===area.id ? "#0ea5e9" : "rgba(125,211,252,0.8)"}`,
            cursor:"pointer",
            transition:"all 0.2s ease",
            zIndex:2,
            boxShadow: hovered===area.id ? "0 0 0 6px rgba(56,189,248,0.2)" : "none",
          }}
        />
      ))}
      {hovered && (
        <div style={{
          position:"absolute", top:"50%", left:"50%",
          transform:"translate(-50%,-50%)",
          background:"#0ea5e9", color:"#fff",
          fontSize:11, fontWeight:700, padding:"4px 10px", borderRadius:20,
          pointerEvents:"none", whiteSpace:"nowrap", zIndex:10,
        }}>
          {BODY_AREAS.find(a=>a.id===hovered)?.label}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════ */
export default function SymptomCheckerPage() {
  const [symptoms, setSymptoms]         = useState("");
  const [age, setAge]                   = useState("");
  const [gender, setGender]             = useState("");
  const [durationDays, setDuration]     = useState("");
  const [severity, setSeverity]         = useState(5);
  const [loading, setLoading]           = useState(false);
  const [result, setResult]             = useState(null);
  const [error, setError]               = useState("");
  const [selectedCondition, setSelectedCondition] = useState(null);
  const [conditionMeaning, setConditionMeaning]   = useState("");
  const [conditionLoading, setConditionLoading]   = useState(false);
  const [conditionError, setConditionError]       = useState("");
  const [mounted, setMounted]           = useState(false);
  const [activeChips, setActiveChips]   = useState([]);
  
  const [bodyMapOpen, setBodyMapOpen]       = useState(false);
  const [activeBodyArea, setActiveBodyArea] = useState(null);
  const [copied, setCopied]                 = useState(false);
  
  const [charCount, setCharCount]       = useState(0);
  const resultRef = useRef(null);

  useEffect(() => { setTimeout(()=>setMounted(true),50); }, []);

  const urgencyCfg = useMemo(()=>getUrgencyConfig(result?.urgency),[result]);

  /* chip helpers */
  function addChip(chip) {
    const c = chip.trim();
    if (activeChips.includes(c)) return;
    setActiveChips(prev=>[...prev,c]);
    const base = symptoms.trim();
    setSymptoms(base ? `${base}, ${c}` : c);
  }
  function removeChip(chip) {
    setActiveChips(prev=>prev.filter(x=>x!==chip));
    const parts = symptoms.split(",").map(s=>s.trim()).filter(s=>s.toLowerCase()!==chip.toLowerCase());
    setSymptoms(parts.join(", "));
  }

  function handleBodyArea(areaId) {
    setActiveBodyArea(areaId);
  }

  function handleCopySummary() {
    try {
      const textToCopy = `My symptoms: ${symptoms}\nUrgency: ${result?.urgency}\nConditions: ${(result?.possible_conditions||[]).join(", ")}\nAdvice: ${result?.advice}`;
      navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => { setCopied(false); }, 2000);
    } catch(err) {
      console.error("Failed to copy", err);
    }
  }

  /* textarea change */
  function handleSymptomsChange(e) {
    setSymptoms(e.target.value);
    setCharCount(e.target.value.length);
    const parts = e.target.value.split(",").map(s=>s.trim()).filter(Boolean);
    setActiveChips(parts.filter(p=>SYMPTOM_CHIPS.map(c=>c.toLowerCase()).includes(p.toLowerCase())));
  }

  function resetAll() {
    setSymptoms(""); setAge(""); setGender(""); setDuration("");
    setSeverity(5); setResult(null); setError(""); setActiveChips([]); setCharCount(0);
  }

  /* form submit */
  async function handleCheck(e) {
    e.preventDefault();
    setLoading(true); setError(""); setResult(null);
    try {
      const res = await fetch(
        "https://bwqcirozsatylbahkswq.supabase.co/functions/v1/symptom-checker",
        { method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({ symptoms, age:age?Number(age):null,
            durationDays:durationDays?Number(durationDays):null, gender:gender||null, severity }) }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error||"Something went wrong.");
      setResult(data);
      setTimeout(()=>resultRef.current?.scrollIntoView({behavior:"smooth",block:"start"}),100);
    } catch(err) { setError(err.message||"Failed to analyze symptoms."); }
    finally { setLoading(false); }
  }

  /* condition modal */
  async function handleConditionClick(condition) {
    setSelectedCondition(condition); setConditionMeaning(""); setConditionError(""); setConditionLoading(true);
    try {
      const res = await fetch(
        "https://bwqcirozsatylbahkswq.supabase.co/functions/v1/condition-explainer",
        { method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({ condition }) }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error||"Failed to explain condition.");
      setConditionMeaning(data.meaning||"");
    } catch(err) { setConditionError(err.message||"Failed to load explanation."); }
    finally { setConditionLoading(false); }
  }
  function closeModal() { setSelectedCondition(null); setConditionMeaning(""); setConditionError(""); }

  const t = (delay) => ({ opacity:mounted?1:0, transform:mounted?"translateY(0)":"translateY(24px)",
    transition:`opacity .6s ease ${delay}ms, transform .6s ease ${delay}ms` });

  /* ─── render ─────────────────────────────────────────────────── */
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400..700&family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&display=swap');
        
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
        :root{
          --b50:#f8fafc;
          --b100:#f0f9ff;
          --b200:#e0f2fe;
          --b300:#bae6fd;
          --b400:#7dd3fc;
          --b500:#38bdf8;
          --b600:#0ea5e9;
          --b700:#0284c7;
          --b800:#0369a1;
          --b900:#0c4a6e;
          --b950:#082f49;
          --white:#ffffff;
          
          --sans:'DM Sans',sans-serif;
          --serif:'Fraunces',serif;
          
          --ease:cubic-bezier(.16,1,.3,1);
        }
        @keyframes scOrbFloat{
          0%,100%{transform:translate(0,0) scale(1);}
          33%{transform:translate(30px,-40px) scale(1.06);}
          66%{transform:translate(-20px,25px) scale(.95);}
        }
        @keyframes scPulseRing{
          0%,100%{transform:scale(1);opacity:.3;}
          50%{transform:scale(2.2);opacity:0;}
        }
        @keyframes scSpin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
        @keyframes scScanLine{0%{top:0;}100%{top:100%;}}
        @keyframes scFadeIn{from{opacity:0;transform:translateY(12px);}to{opacity:1;transform:none;}}
        @keyframes scHeartbeat{0%,100%{transform:scale(1);}14%{transform:scale(1.1);}28%{transform:scale(1);}42%{transform:scale(1.07);}70%{transform:scale(1);}}
        @keyframes scShimmer{0%{background-position:200% 0;}100%{background-position:-200% 0;}}
        @keyframes scSlideDown{from{opacity:0;transform:translateY(-8px);}to{opacity:1;transform:none;}}
        @keyframes scChipPop{from{transform:scale(.7);opacity:0;}to{transform:scale(1);opacity:1;}}
        @keyframes scResultIn{from{opacity:0;transform:translateY(20px);}to{opacity:1;transform:none;}}

        .sc-page{ font-family:var(--sans); background:#ffffff; min-height:calc(100vh - 72px); padding:0; }
        
        .sc-wrap{ position:relative; z-index:1; max-width:1800px; width: 96%; margin:0 auto 4rem; }

        .sc-back{ font-size:.85rem; font-weight:600; color:var(--b700); text-decoration:none;
          display:inline-flex; align-items:center; gap:.35rem; margin-bottom:1.5rem;
          padding:.4rem .9rem; border-radius:20px; border:1px solid var(--b200);
          background:var(--b50); transition:all .2s; }
        .sc-back:hover{ background:var(--b100); border-color:var(--b300); }

        .sc-hero{
          overflow:hidden;
          background:var(--b200);
          position:relative; margin-bottom:1.75rem;
        }
        .sc-hero-shimmer{
          position:absolute; inset:0; pointer-events:none;
          background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,0.8) 50%,transparent 60%);
          background-size:200% 100%;
          animation:scShimmer 4s linear infinite;
        }
        .sc-hero-topbar{ height:3px; background:linear-gradient(90deg,var(--b300),var(--b500),var(--b300)); }
        .sc-hero-body{ padding:1.25rem 0 2.75rem; display:grid; grid-template-columns:1fr auto; gap:2rem; align-items:center; }
        @media(max-width:640px){ .sc-hero-body{ grid-template-columns:1fr; } }
        
        .sc-hero-eyebrow{ display:inline-flex; align-items:center; gap:.5rem; margin-bottom:1rem;
          background:var(--b300); border:1px solid var(--b400);
          color:var(--b900); font-size:.72rem; font-weight:700; letter-spacing:.14em;
          text-transform:uppercase; padding:.4rem 1rem; border-radius:100px; }
        
        .sc-hero-h1{ font-family:var(--serif); font-size:clamp(2rem,4vw,3rem);
          font-weight:400; color:var(--b950); line-height:1.1; letter-spacing:-.02em; }
        .sc-hero-h1 em{ font-style:italic; color:var(--b700); }
        
        .sc-hero-p{ color:var(--b800); font-size:.95rem; line-height:1.75;
          margin:.75rem 0 0; max-width:600px; }
        
        .sc-hero-badge{ display:flex; flex-direction:column; gap:.75rem; align-items:flex-end; }
        .sc-hbadge{ background:rgba(255,255,255,0.7); border:1px solid var(--b300);
          border-radius:16px; padding:.75rem 1.1rem; text-align:center; min-width:110px; }
        .sc-hbadge-num{ font-family:var(--serif); font-size:1.6rem; font-style:italic; color:var(--b700); line-height:1; }
        .sc-hbadge-lbl{ font-size:.68rem; font-weight:700; letter-spacing:.08em; text-transform:uppercase;
          color:var(--b800); margin-top:.2rem; }

        .sc-grid {
          display: grid;
          grid-template-columns: 240px minmax(350px, 1fr) 280px 280px; 
          gap: 1.5rem;
          align-items: start;
        }

        @media(max-width: 1400px) {
          .sc-grid { grid-template-columns: 220px 1fr 300px; }
          .sc-col-urgent { grid-column: 3; }
        }
        @media(max-width: 1024px) {
          .sc-grid { grid-template-columns: 1fr 320px; }
          .sc-col-disc { grid-column: 1 / -1; }
          .sc-col-urgent { grid-column: 2; }
        }
        @media(max-width: 768px) {
          .sc-grid { grid-template-columns: 1fr; }
          .sc-col-urgent { grid-column: auto; }
        }

        .sc-card{ background:#fff; border-radius:22px; border:1px solid var(--b200);
          box-shadow:0 8px 40px -12px rgba(14,165,233,.06); overflow:hidden; }

        .sc-card-hdr{ padding:1.4rem 1.75rem; border-bottom:1px solid var(--b100);
          display:flex; align-items:center; gap:.6rem; }
        .sc-card-hdr-dot{ width:8px; height:8px; border-radius:50%; background:var(--b400); flex-shrink:0; }
        .sc-card-hdr-title{ font-size:.72rem; font-weight:700; letter-spacing:.14em;
          text-transform:uppercase; color:var(--b800); }

        .sc-form-body{ padding:1.75rem; display:flex; flex-direction:column; gap:1.4rem; }

        .sc-chips-header{ display:flex; justify-content:space-between; align-items:center; margin-bottom:.6rem; }
        .sc-label{ font-size:.84rem; font-weight:600; color:var(--b800); }
        .sc-clear-btn{ font-size:.75rem; font-weight:600; color:#9ca3af; background:none;
          border:none; cursor:pointer; padding:.2rem .5rem; border-radius:6px; transition:color .2s; }
        .sc-clear-btn:hover{ color:var(--b700); }
        .sc-chips-wrap{ display:flex; flex-wrap:wrap; gap:.45rem; }
        .sc-chip{
          padding:.38rem .9rem; border-radius:100px;
          border:1px solid var(--b200);
          background:var(--b50); font-size:.8rem; font-weight:500;
          color:var(--b800); cursor:pointer;
          transition:all .18s var(--ease);
          animation:scChipPop .25s var(--ease) both;
        }
        .sc-chip:hover{ border-color:var(--b300); background:var(--b100); transform:translateY(-1px); }
        .sc-chip.sc-chip-active{
          background:var(--b500); color:#fff; border-color:var(--b500);
          box-shadow:0 4px 12px -4px rgba(56,189,248,.4);
        }
        .sc-chip.sc-chip-active:hover{ background:var(--b600); }

        .sc-bodymap-btn{ display:inline-flex; align-items:center; gap:.5rem; font-size:.8rem;
          font-weight:600; color:var(--b700); background:var(--b50); border:1px solid var(--b200);
          border-radius:10px; padding:.45rem 1rem; cursor:pointer; transition:all .2s; }
        .sc-bodymap-btn:hover{ background:var(--b100); border-color:var(--b300); }
        .sc-bodymap-panel{ background:var(--b50); border:1px solid var(--b200); border-radius:16px;
          padding:1.25rem; margin-top:.75rem; animation:scSlideDown .25s var(--ease); }
        .sc-bodymap-hint{ font-size:.78rem; color:var(--b700); text-align:center; margin-bottom:.75rem; }

        .sc-textarea-wrap{ position:relative; }
        .sc-textarea{
          width:100%; background:#fff; border:1.5px solid var(--b200); border-radius:14px;
          padding:.85rem 1rem 2rem; font-size:.9rem; color:var(--b800);
          font-family:var(--sans); resize:vertical; min-height:110px;
          outline:none; transition:border-color .2s, box-shadow .2s; line-height:1.65;
        }
        .sc-textarea:focus{ border-color:var(--b400); box-shadow:0 0 0 3px rgba(56,189,248,.15); }
        .sc-char-count{ position:absolute; bottom:.5rem; right:.75rem;
          font-size:.72rem; color:#9ca3af; pointer-events:none; }
        .sc-input-hint{ font-size:.74rem; color:#9ca3af; margin-top:.35rem; }

        .sc-active-chips{ display:flex; flex-wrap:wrap; gap:.4rem; padding:.75rem; background:var(--b50);
          border-radius:12px; border:1px dashed var(--b300); margin-top:.25rem; }
        .sc-apill{ display:inline-flex; align-items:center; gap:.4rem; background:var(--b300); color:var(--b950);
          font-size:.78rem; font-weight:600; padding:.3rem .8rem .3rem .9rem; border-radius:100px;
          animation:scChipPop .2s var(--ease); }
        .sc-apill-x{ background:rgba(0,0,0,.08); border:none; color:var(--b950); border-radius:50%;
          width:16px; height:16px; cursor:pointer; font-size:10px; display:flex;
          align-items:center; justify-content:center; line-height:1; transition:background .15s; }
        .sc-apill-x:hover{ background:rgba(0,0,0,.15); }

        .sc-row3{ display:grid; grid-template-columns:1fr 1fr 1fr; gap:1rem; }
        @media(max-width:560px){ .sc-row3{ grid-template-columns:1fr 1fr; } }
        .sc-input,.sc-select{
          width:100%; background:#fff; border:1.5px solid var(--b200); border-radius:12px;
          padding:.7rem .9rem; font-size:.87rem; color:var(--b800); font-family:var(--sans);
          outline:none; transition:border-color .2s, box-shadow .2s;
        }
        .sc-input:focus,.sc-select:focus{
          border-color:var(--b400); box-shadow:0 0 0 3px rgba(56,189,248,.15); }

        .sc-severity-row{ display:flex; align-items:center; gap:1rem; }
        .sc-sev-track{
          flex:1; height:6px; border-radius:3px; cursor:pointer;
          -webkit-appearance:none; appearance:none; outline:none;
          background:linear-gradient(to right, var(--b400) var(--pct,50%), #e5e7eb var(--pct,50%));
          transition:background .1s;
        }
        .sc-sev-track::-webkit-slider-thumb{
          -webkit-appearance:none; width:20px; height:20px; border-radius:50%;
          background:var(--b500); border:3px solid #fff; cursor:pointer;
          box-shadow:0 2px 8px rgba(14,165,233,.35);
          transition:transform .15s, box-shadow .15s;
        }
        .sc-sev-track::-webkit-slider-thumb:hover{
          transform:scale(1.2); box-shadow:0 4px 14px rgba(14,165,233,.45);
        }
        .sc-sev-labels{ display:flex; justify-content:space-between; font-size:.72rem; color:#9ca3af; margin-top:.35rem; }
        .sc-sev-badge{
          min-width:48px; text-align:center; font-size:.82rem; font-weight:700;
          color:var(--b800); background:var(--b50); border:1px solid var(--b200);
          border-radius:8px; padding:.3rem .5rem;
        }

        .sc-notice{ background:var(--b50); border:1px solid var(--b200); border-radius:12px;
          padding:.75rem 1rem; font-size:.8rem; color:var(--b800); display:flex; gap:.6rem; align-items:flex-start; }
        .sc-notice-icon{ font-size:1rem; flex-shrink:0; margin-top:.05rem; }

        .sc-btn-row{ display:flex; gap:.75rem; flex-wrap:wrap; }
        .sc-btn-primary{
          display:inline-flex; align-items:center; gap:.6rem;
          background:var(--b500); color:#fff; border:none; border-radius:14px;
          padding:.8rem 1.75rem; font-size:.9rem; font-weight:700;
          cursor:pointer; font-family:var(--sans);
          box-shadow:0 6px 24px -4px rgba(56,189,248,.4);
          transition:background .2s, transform .18s, box-shadow .2s;
          position:relative; overflow:hidden;
        }
        .sc-btn-primary::after{
          content:''; position:absolute; inset:0;
          background:linear-gradient(120deg,transparent 30%,rgba(255,255,255,.2) 50%,transparent 70%);
          transform:translateX(-100%); transition:transform .5s;
        }
        .sc-btn-primary:hover:not(:disabled)::after{ transform:translateX(100%); }
        .sc-btn-primary:hover:not(:disabled){ background:var(--b600); transform:translateY(-2px);
          box-shadow:0 10px 32px -4px rgba(14,165,233,.45); }
        .sc-btn-primary:disabled{ opacity:.5; cursor:not-allowed; }
        .sc-btn-secondary{ background:#fff; color:var(--b600); border:1.5px solid var(--b200);
          border-radius:14px; padding:.8rem 1.4rem; font-size:.9rem; font-weight:600;
          cursor:pointer; font-family:var(--sans); transition:all .2s; }
        .sc-btn-secondary:hover{ border-color:var(--b300); background:var(--b50); }
        .sc-spinner{ width:16px; height:16px; border:2.5px solid rgba(255,255,255,.3);
          border-top-color:#fff; border-radius:50%; animation:scSpin .7s linear infinite; }
        .sc-progress-bar{ position:relative; overflow:hidden; }
        .sc-progress-bar::after{ content:''; position:absolute; left:0; top:0;
          width:100%; height:2px; background:linear-gradient(90deg,transparent,var(--b400),transparent);
          animation:scScanLine .8s linear infinite; }

        .sc-error{ background:#fff1f2; border:1px solid #fda4af; border-radius:14px;
          padding:.75rem 1rem; font-size:.85rem; color:#9f1239; display:flex; gap:.6rem; margin-top:1rem; }

        .sc-result{ animation:scResultIn .5s var(--ease) both; }
        .sc-result-topbar{ height:4px; }
        .sc-result-hdr{ padding:1.5rem 1.75rem; border-bottom:1px solid var(--b100);
          display:flex; flex-wrap:wrap; gap:1rem; align-items:center; justify-content:space-between; }
        .sc-result-hdr h2{ font-family:var(--serif); font-style:italic; font-size:1.8rem;
          color:var(--b900); letter-spacing:-.02em; }
        .sc-urgency-pill{ display:inline-flex; align-items:center; gap:.5rem;
          border-radius:100px; border:1px solid; padding:.4rem 1.1rem;
          font-size:.82rem; font-weight:700; }
        .sc-result-body{ padding:1.75rem; display:flex; flex-direction:column; gap:1rem; }

        .sc-mini-grid{ display:grid; grid-template-columns:1fr 1fr; gap:.85rem; }
        @media(max-width:480px){ .sc-mini-grid{ grid-template-columns:1fr; } }
        .sc-mini{ border-radius:14px; border:1px solid; padding:1rem 1.1rem; }
        .sc-mini-lbl{ font-size:.68rem; font-weight:700; letter-spacing:.1em;
          text-transform:uppercase; color:#9ca3af; margin-bottom:.4rem; }
        .sc-mini-val{ font-size:1rem; font-weight:700; color:var(--b800); line-height:1.4; }

        .sc-section-lbl{ font-size:.68rem; font-weight:700; letter-spacing:.1em;
          text-transform:uppercase; color:#9ca3af; margin-bottom:.6rem; }
        .sc-conditions-box{ background:var(--b50); border:1px solid var(--b200);
          border-radius:14px; padding:1rem 1.1rem; }
        .sc-cond-chips{ display:flex; flex-wrap:wrap; gap:.45rem; margin-top:.5rem; }
        .sc-cond-chip{ padding:.4rem 1rem; border-radius:100px; background:#fff;
          border:1px solid var(--b200); font-size:.82rem; font-weight:500;
          color:var(--b700); cursor:pointer; transition:all .18s; }
        .sc-cond-chip:hover{ background:var(--b100); border-color:var(--b400); color:var(--b800);
          transform:translateY(-1px); box-shadow:0 4px 12px rgba(14,165,233,.12); }

        .sc-advice-box{ background:var(--b50); border:1px solid var(--b200);
          border-radius:14px; padding:1rem 1.1rem; font-size:.88rem; color:#374151; line-height:1.75; }
        .sc-high-warn{ background:#fff1f2; border:1px solid #fda4af; border-radius:14px;
          padding:1rem 1.1rem; font-size:.88rem; font-weight:600; color:#9f1239;
          display:flex; gap:.6rem; align-items:flex-start;
          animation:scHeartbeat 1.2s ease-in-out infinite; }
        .sc-book-row{ display:flex; gap:.75rem; flex-wrap:wrap; align-items:center; margin-top:.25rem; }
        .sc-book-btn{ display:inline-flex; align-items:center; gap:.6rem;
          background:var(--b500); color:#fff; text-decoration:none;
          border-radius:14px; padding:.8rem 1.5rem; font-size:.9rem; font-weight:700;
          font-family:var(--sans); box-shadow:0 6px 20px -4px rgba(56,189,248,.4);
          transition:all .2s; }
        .sc-book-btn:hover{ background:var(--b600); transform:translateY(-2px);
          box-shadow:0 10px 28px -4px rgba(14,165,233,.5); }
        .sc-share-btn{ display:inline-flex; align-items:center; gap:.5rem; background:#fff;
          color:var(--b600); border:1.5px solid var(--b200); border-radius:14px;
          padding:.8rem 1.3rem; font-size:.88rem; font-weight:600; font-family:var(--sans);
          cursor:pointer; transition:all .2s; }
        .sc-share-btn:hover{ background:var(--b50); border-color:var(--b300); }
        .sc-disclaimer-sm{ font-size:.72rem; color:#9ca3af; line-height:1.65; margin-top:.25rem; }

        .sc-sidebar-body{ padding:1.4rem 1.75rem; }

        .sc-how-step{ display:flex; gap:.85rem; align-items:flex-start;
          padding:.75rem 0; border-bottom:1px solid var(--b100); }
        .sc-how-step:last-child{ border-bottom:none; }
        .sc-step-num{ width:30px; height:30px; border-radius:50%; flex-shrink:0;
          background:var(--b300); color:var(--b950); font-size:.78rem; font-weight:700;
          display:flex; align-items:center; justify-content:center; }
        .sc-step-title{ font-size:.88rem; font-weight:700; color:var(--b900); margin-bottom:.2rem; }
        .sc-step-desc{ font-size:.8rem; color:#6b7280; line-height:1.6; }

        .sc-urgent-grid{ display:grid; grid-template-columns:1fr; gap:.5rem; margin-top:.75rem; }
        .sc-urgent-item{ background:#fff5f5; border:1px solid #fecaca; border-radius:10px;
          padding:.5rem .65rem; font-size:.77rem; font-weight:600; color:#9f1239;
          display:flex; align-items:center; gap:.4rem;
          transition:transform .18s, background .18s; }
        .sc-urgent-item:hover{ transform:translateY(-2px); background:#ffe4e6; }

        .sc-tip-card{ background:var(--b50); border:1px solid var(--b200); border-radius:14px;
          padding:1rem; }
        .sc-tip-title{ font-size:.8rem; font-weight:700; color:var(--b600); margin-bottom:.6rem;
          display:flex; align-items:center; gap:.4rem; }
        .sc-tip-list{ list-style:none; display:flex; flex-direction:column; gap:.4rem; }
        .sc-tip-list li{ font-size:.78rem; color:var(--b700); display:flex; gap:.5rem;
          align-items:flex-start; line-height:1.55; }
        .sc-tip-list li::before{ content:"→"; color:var(--b400); flex-shrink:0; }

        .sc-disc-card{ background:#f9fafb; border-radius:14px; padding:1rem;
          font-size:.77rem; color:#9ca3af; line-height:1.65; }

        .sc-modal-bg{ position:fixed; inset:0; z-index:60; display:flex;
          align-items:center; justify-content:center;
          background:rgba(2,132,199,0.2); backdrop-filter:blur(8px); padding:1rem; }
        .sc-modal{ background:#fff; border-radius:24px; padding:2rem; max-width:460px; width:100%;
          box-shadow:0 40px 100px -20px rgba(14,165,233,0.15);
          animation:scFadeIn .3s var(--ease); }
        .sc-modal-hdr{ display:flex; justify-content:space-between; align-items:flex-start; gap:1rem; }
        .sc-modal-hdr h3{ font-family:var(--serif); font-style:italic; font-size:1.5rem;
          color:var(--b900); line-height:1.2; }
        .sc-modal-sub{ font-size:.75rem; color:#9ca3af; margin:.2rem 0 0; }
        .sc-modal-close{ background:none; border:none; cursor:pointer; color:#9ca3af;
          font-size:1.1rem; padding:.35rem .6rem; border-radius:8px; transition:background .15s; }
        .sc-modal-close:hover{ background:var(--b100); color:var(--b600); }
        .sc-modal-body{ background:var(--b50); border:1px solid var(--b200); border-radius:16px;
          padding:1.1rem; margin-top:1.1rem; font-size:.87rem; color:#374151; line-height:1.8; }
        .sc-modal-disc{ font-size:.72rem; color:#9ca3af; margin-top:.75rem; line-height:1.6; }
        .sc-modal-actions{ display:flex; gap:.75rem; margin-top:1.25rem; }
        .sc-modal-book{ display:inline-flex; align-items:center; gap:.5rem;
          background:var(--b500); color:#fff; text-decoration:none; border-radius:12px;
          padding:.65rem 1.25rem; font-size:.85rem; font-weight:700; font-family:var(--sans);
          transition:all .2s; }
        .sc-modal-book:hover{ background:var(--b600); transform:translateY(-1px); }

        /* ════ EXPLICIT FOOTER STYLING ════ */
        .footer { background: var(--b950); padding: 80px 4vw 32px; color: rgba(255,255,255,0.65); width: 100%; }
        .footer-inner { max-width: 100%; margin: 0 auto; width: 100%; }
        .footer-grid { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 48px; margin-bottom: 64px; }
        @media (max-width: 860px) { .footer-grid { grid-template-columns: 1fr 1fr; } }
        @media (max-width: 540px) { .footer-grid { grid-template-columns: 1fr; gap: 40px; } }
        .footer-brand-logo { font-family: var(--serif); font-size: 28px; color: var(--white); margin-bottom: 16px; font-weight: 700; letter-spacing: -0.02em; }
        .footer-brand-logo em { font-style: italic; color: var(--b400); }
        .footer-p { font-size: 15px; line-height: 1.7; max-width: 320px; color: rgba(255,255,255,0.65); }
        .footer-h4 { color: var(--white); font-size: 13px; font-weight: 700; margin-bottom: 20px; letter-spacing: 0.1em; text-transform: uppercase; }
        .footer-links { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 14px; }
        .footer-links a { color: rgba(255,255,255,0.65); text-decoration: none; font-size: 14.5px; transition: color 0.2s, transform 0.2s; display: inline-flex; cursor: pointer; }
        .footer-links a:hover { color: var(--b300); transform: translateX(4px); }
        .footer-bottom { border-top: 1px solid rgba(255,255,255,0.1); padding-top: 32px; display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
        @media (max-width: 640px) { .footer-bottom { flex-direction: column; gap: 20px; text-align: center; } }
        .footer-socials { display: flex; gap: 20px; }
        .footer-socials a { color: rgba(255,255,255,0.5); transition: color 0.2s, transform 0.2s; }
        .footer-socials a:hover { color: var(--white); transform: translateY(-2px); }
        .footer-socials svg { width: 20px; height: 20px; }
      `}</style>

      <div className="sc-page">
        <AnimatedOrbs />

        {/* ── HERO ── */}
        <div className="sc-hero" style={t(60)}>
          <div className="sc-hero-shimmer" />
          <div className="sc-hero-topbar" />
          
          <div style={{ maxWidth: 1800, width: "96%", margin: "0 auto", padding: "2.5rem 3% 0" }}>
            <Link to="/" className="sc-back" style={t(0)}>
              ← Back to home
            </Link>
          </div>

          <div style={{ maxWidth: 1800, width: "96%", margin: "0 auto", padding: "0 3%" }}>
            <div className="sc-hero-body">
              <div>
                <div className="sc-hero-eyebrow">
                  <PulseDot color="#38bdf8" size={10} />
                  AI-Powered Symptom Checker
                </div>
                <h1 className="sc-hero-h1">
                  Understand your <em>symptoms instantly</em>
                </h1>
                <p className="sc-hero-p">
                  Describe what you're feeling to receive possible conditions, an urgency level, and next-step guidance — powered by AI and reviewed by medical professionals.
                </p>
              </div>
              <div className="sc-hero-badge">
                <div className="sc-hbadge">
                  <div className="sc-hbadge-num">50+</div>
                  <div className="sc-hbadge-lbl">Conditions</div>
                </div>
                <div className="sc-hbadge">
                  <div className="sc-hbadge-num">98%</div>
                  <div className="sc-hbadge-lbl">Accuracy</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="sc-wrap">
          
          {/* ── 4-COLUMN GRID ── */}
          <div className="sc-grid">

            {/* ════ Col 1: Disclaimer ════ */}
            <div className="sc-col-disc" style={t(100)}>
              <div className="sc-card">
                <div className="sc-sidebar-body" style={{ padding: "1.4rem" }}>
                  <div className="sc-disc-card" style={{ margin: 0, padding: 0, background: "transparent" }}>
                    <strong style={{ color:"#374151",display:"block",marginBottom:".4rem",fontSize:".8rem" }}>⚖️ Medical Disclaimer</strong>
                    This symptom checker is for informational purposes only. It does not constitute medical advice, diagnosis, or treatment. Always seek the advice of your physician or other qualified health provider with any questions you may have regarding a medical condition.
                  </div>
                </div>
              </div>
            </div>

            {/* ════ Col 2: Main Form & Results ════ */}
            <div className="sc-col-form" style={t(120)}>
              <div className={`sc-card ${loading?"sc-progress-bar":""}`}>
                <div className="sc-card-hdr">
                  <div className="sc-card-hdr-dot" />
                  <span className="sc-card-hdr-title">Describe your symptoms</span>
                </div>

                <form onSubmit={handleCheck} className="sc-form-body">

                  {/* ── Quick-add chips ── */}
                  <div>
                    <div className="sc-chips-header">
                      <span className="sc-label">Quick add</span>
                      <button type="button" className="sc-clear-btn" onClick={()=>{ setActiveChips([]); setSymptoms(""); }}>Clear all</button>
                    </div>
                    <div className="sc-chips-wrap">
                      {SYMPTOM_CHIPS.map((chip,i) => (
                        <button
                          key={chip} type="button"
                          className={`sc-chip${activeChips.includes(chip)?" sc-chip-active":""}`}
                          style={{ animationDelay:`${i*25}ms` }}
                          onClick={()=> activeChips.includes(chip) ? removeChip(chip) : addChip(chip)}
                        >
                          {activeChips.includes(chip) && "✓ "}{chip}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* ── Body map toggle ── */}
                  <div>
                    <button type="button" className="sc-bodymap-btn" onClick={()=>{
                      setBodyMapOpen(p=>!p);
                      setActiveBodyArea(null);
                    }}>
                      <span>🫀</span> Add by body area {bodyMapOpen?"▲":"▼"}
                    </button>
                    
                    {bodyMapOpen && (
                      <div className="sc-bodymap-panel">
                        <p className="sc-bodymap-hint">Tap an area to see related symptoms</p>
                        <BodyMap onAreaClick={handleBodyArea} />

                        {activeBodyArea && (
                          <div style={{ marginTop: "1.25rem", paddingTop: "1rem", borderTop: "1px dashed var(--b300)", animation: "scSlideDown .25s var(--ease)" }}>
                            <p className="sc-label" style={{ textAlign: "center", marginBottom: ".75rem", fontSize: ".8rem" }}>
                              Suggestions for {BODY_AREAS.find(a => a.id === activeBodyArea)?.label}
                            </p>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem", justifyContent: "center" }}>
                              {BODY_AREA_SYMPTOMS[activeBodyArea]?.map(sym => {
                                const isActive = activeChips.includes(sym);
                                return (
                                  <button
                                    key={sym}
                                    type="button"
                                    className={`sc-chip ${isActive ? "sc-chip-active" : ""}`}
                                    onClick={() => isActive ? removeChip(sym) : addChip(sym)}
                                  >
                                    {isActive ? "✓ " : "+ "} {sym}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* ── Active chips ── */}
                  {activeChips.length > 0 && (
                    <div>
                      <div className="sc-label" style={{ marginBottom:".45rem" }}>Selected symptoms</div>
                      <div className="sc-active-chips">
                        {activeChips.map(chip=>(
                          <span key={chip} className="sc-apill">
                            {chip}
                            <button type="button" className="sc-apill-x" onClick={()=>removeChip(chip)}>✕</button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ── Free-text textarea ── */}
                  <div>
                    <label className="sc-label" style={{ marginBottom:".45rem", display:"block" }}>
                      Or describe in your own words
                    </label>
                    <div className="sc-textarea-wrap">
                      <textarea
                        className="sc-textarea"
                        value={symptoms}
                        onChange={handleSymptomsChange}
                        placeholder="e.g. I have had a fever since yesterday along with a sore throat and body aches…"
                        maxLength={500}
                      />
                      <span className="sc-char-count">{charCount}/500</span>
                    </div>
                    <p className="sc-input-hint">Separate symptoms with commas for best accuracy.</p>
                  </div>

                  {/* ── Patient info row ── */}
                  <div>
                    <div className="sc-label" style={{ marginBottom:".6rem" }}>About you <span style={{ fontWeight:400,color:"#9ca3af" }}>(optional — improves accuracy)</span></div>
                    <div className="sc-row3">
                      <div>
                        <label className="sc-label" style={{ fontSize:".78rem",marginBottom:".35rem",display:"block" }}>Age</label>
                        <input type="number" min="1" max="120" className="sc-input" value={age}
                          onChange={e=>setAge(e.target.value)} placeholder="e.g. 28" />
                      </div>
                      <div>
                        <label className="sc-label" style={{ fontSize:".78rem",marginBottom:".35rem",display:"block" }}>Gender</label>
                        <select className="sc-select" value={gender} onChange={e=>setGender(e.target.value)}>
                          {GENDER_OPTIONS.map(o=><option key={o.value||"_"} value={o.value}>{o.label}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="sc-label" style={{ fontSize:".78rem",marginBottom:".35rem",display:"block" }}>Duration</label>
                        <select className="sc-select" value={durationDays} onChange={e=>setDuration(e.target.value)}>
                          {DURATION_OPTIONS.map(o=><option key={o.value||"_"} value={o.value}>{o.label}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* ── Severity slider ── */}
                  <div>
                    <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:".5rem" }}>
                      <label className="sc-label">Symptom severity</label>
                      <span className="sc-sev-badge">{severity}/10</span>
                    </div>
                    <div className="sc-severity-row">
                      <span style={{ fontSize:"1.1rem" }}>😌</span>
                      <input
                        type="range" min="1" max="10" step="1" value={severity}
                        className="sc-sev-track"
                        style={{ "--pct":`${(severity-1)/9*100}%` }}
                        onChange={e=>setSeverity(Number(e.target.value))}
                      />
                      <span style={{ fontSize:"1.1rem" }}>😰</span>
                    </div>
                    <div className="sc-sev-labels"><span>Mild</span><span>Moderate</span><span>Severe</span></div>
                  </div>

                  {/* ── Notice ── */}
                  <div className="sc-notice">
                    <span className="sc-notice-icon">ℹ️</span>
                    <span>This tool gives general guidance only and <strong>does not provide a medical diagnosis</strong>. Always consult a qualified healthcare provider for proper medical advice.</span>
                  </div>

                  {/* ── Buttons ── */}
                  <div className="sc-btn-row">
                    <button type="submit" className="sc-btn-primary"
                      disabled={loading||!symptoms.trim()}>
                      {loading
                        ? <><div className="sc-spinner" /> Analyzing…</>
                        : <>✦ Check Symptoms</>
                      }
                    </button>
                    <button type="button" className="sc-btn-secondary" onClick={resetAll}>Reset</button>
                  </div>
                </form>
              </div>

              {/* ── Error ── */}
              {error && (
                <div className="sc-error" style={{ marginTop: "1.5rem" }}>
                  <span>⚠️</span>
                  <span>{error}</span>
                </div>
              )}

              {/* ════ RESULT ════ */}
              {result && (
                <div className="sc-card sc-result" style={{ marginTop:"1.5rem" }} ref={resultRef}>
                  <div className="sc-result-topbar" style={{ background:urgencyCfg.barColor }} />
                  <div className="sc-result-hdr">
                    <div>
                      <h2>Your Results</h2>
                      <p style={{ fontSize:".8rem",color:"#9ca3af",margin:".2rem 0 0" }}>Based on the symptoms you described</p>
                    </div>
                    <span
                      className="sc-urgency-pill"
                      style={{
                        background:urgencyCfg.badgeBg, borderColor:urgencyCfg.badgeBorder,
                        color:urgencyCfg.badgeText,
                        animation: result.urgency==="high" ? "scHeartbeat 1.2s ease-in-out infinite" : "none",
                      }}
                    >
                      {urgencyCfg.icon} {urgencyCfg.label}
                    </span>
                  </div>

                  <div className="sc-result-body">
                    <div className="sc-mini-grid">
                      <div className="sc-mini" style={{ borderColor:urgencyCfg.border, background:urgencyCfg.bg }}>
                        <div className="sc-mini-lbl">Doctor visit</div>
                        <div className="sc-mini-val" style={{ color:urgencyCfg.text }}>
                          {result.see_doctor ? "✓ Recommended" : "Not urgently required"}
                        </div>
                      </div>
                      <div className="sc-mini" style={{ borderColor:"var(--b200)", background:"var(--b50)" }}>
                        <div className="sc-mini-lbl">Severity reported</div>
                        <div className="sc-mini-val">{severity}/10</div>
                      </div>
                      {durationDays && (
                        <div className="sc-mini" style={{ borderColor:"var(--b200)", background:"var(--b50)" }}>
                          <div className="sc-mini-lbl">Duration</div>
                          <div className="sc-mini-val">
                            {DURATION_OPTIONS.find(o=>o.value===durationDays)?.label || `${durationDays} days`}
                          </div>
                        </div>
                      )}
                      {age && (
                        <div className="sc-mini" style={{ borderColor:"var(--b200)", background:"var(--b50)" }}>
                          <div className="sc-mini-lbl">Age entered</div>
                          <div className="sc-mini-val">{age} yrs</div>
                        </div>
                      )}
                    </div>

                    <div className="sc-conditions-box">
                      <div className="sc-section-lbl">Possible conditions — tap to learn more</div>
                      <div className="sc-cond-chips">
                        {(result.possible_conditions||[]).length > 0
                          ? result.possible_conditions.map((item,i)=>(
                              <button key={i} type="button" className="sc-cond-chip"
                                onClick={()=>handleConditionClick(item)}>
                                🔍 {item}
                              </button>
                            ))
                          : <span style={{ fontSize:".85rem",color:"#9ca3af" }}>No specific condition identified.</span>
                        }
                      </div>
                    </div>

                    <div>
                      <div className="sc-section-lbl">General advice</div>
                      <div className="sc-advice-box">
                        {result.advice || "—"}
                      </div>
                    </div>

                    {result.urgency === "high" && (
                      <div className="sc-high-warn">
                        <span>🚨</span>
                        <span>These symptoms may require urgent medical attention. Please visit A&amp;E or call emergency services immediately.</span>
                      </div>
                    )}

                    <div className="sc-book-row">
                      <Link to="/doctors" className="sc-book-btn">
                        📅 Book a Consultation
                      </Link>
                      
                      <button 
                        type="button" 
                        className="sc-share-btn"
                        onClick={handleCopySummary}
                        style={copied ? { 
                          borderColor: "#10b981", 
                          color: "#059669", 
                          background: "#d1fae5",
                          transform: "translateY(-2px)" 
                        } : {}}
                      >
                        {copied ? "✅ Copied!" : "📋 Copy Summary"}
                      </button>
                    </div>

                    <p className="sc-disclaimer-sm">
                      This tool provides general health information only and is not a substitute for professional medical advice, examination, or treatment from a licensed healthcare provider.
                    </p>
                  </div>
                </div>
              )}

            </div>

            {/* ════ Col 3: How it Works ════ */}
            <div className="sc-col-how" style={t(140)}>
              <div className="sc-card">
                <div className="sc-card-hdr">
                  <div className="sc-card-hdr-dot" />
                  <span className="sc-card-hdr-title">How it works</span>
                </div>
                <div className="sc-sidebar-body">
                  {[
                    { n:1, title:"Enter symptoms", desc:"Use quick-add chips, tap a body area, or type your symptoms freely in your own words." },
                    { n:2, title:"Add context", desc:"Optional details like age, gender, duration, and severity help the AI give more accurate results." },
                    { n:3, title:"Get analysis", desc:"The AI identifies possible conditions with an urgency level and personalised next-step guidance." },
                    { n:4, title:"Book if needed", desc:"Concerned? Book a consultation with a real, certified doctor directly through HealthConnect." },
                  ].map(s=>(
                    <div className="sc-how-step" key={s.n}>
                      <div className="sc-step-num">{s.n}</div>
                      <div>
                        <div className="sc-step-title">{s.title}</div>
                        <div className="sc-step-desc">{s.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* ════ Col 4: Urgent Signs & Tips ════ */}
            <div className="sc-col-urgent" style={t(160)}>
              
              <div className="sc-card" style={{ borderColor:"#fda4af", marginBottom: "1.5rem" }}>
                <div className="sc-card-hdr" style={{ borderBottomColor:"#fecaca" }}>
                  <PulseDot color="#f43f5e" size={10} />
                  <span className="sc-card-hdr-title" style={{ color:"#9f1239" }}>Go to A&amp;E immediately</span>
                </div>
                <div className="sc-sidebar-body">
                  <p style={{ fontSize:".8rem",color:"#6b7280",marginBottom:".75rem" }}>
                    Call emergency services or go to your nearest A&amp;E right away if you experience:
                  </p>
                  <div className="sc-urgent-grid">
                    {URGENT_SIGNS.map(s=>(
                      <div key={s.label} className="sc-urgent-item">
                        <span>{s.icon}</span>{s.label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="sc-card">
                <div className="sc-card-hdr">
                  <div className="sc-card-hdr-dot" style={{ background:"#f59e0b" }} />
                  <span className="sc-card-hdr-title">While you wait</span>
                </div>
                <div className="sc-sidebar-body">
                  <div className="sc-tip-card">
                    <div className="sc-tip-title">💡 General wellness tips</div>
                    <ul className="sc-tip-list">
                      <li>Stay hydrated — aim for 8 glasses of water per day</li>
                      <li>Rest as much as possible to aid recovery</li>
                      <li>Monitor your temperature if you have a fever</li>
                      <li>Avoid self-medicating without professional advice</li>
                    </ul>
                  </div>
                </div>
              </div>

            </div>

          </div>
        </div>

        {/* ── 6. UNIFIED FOOTER (Full Width) ── */}
        <footer className="footer">
          <div className="footer-inner">
            <div className="footer-grid">
              
              {/* Brand Col */}
              <div className="footer-brand">
                <div className="footer-brand-logo">
                  Health<em>Connect</em>
                </div>
                <p className="footer-p">
                  Bridging the gap between patients and world-class healthcare. Get the care you deserve from the comfort of your home.
                </p>
              </div>

              {/* Links Col 1 */}
              <div>
                <h4 className="footer-h4">Patients</h4>
                <ul className="footer-links">
                  <li><Link to="/doctors">Find a Doctor</Link></li>
                  <li><Link to="/#how">How it Works</Link></li>
                </ul>
              </div>

              {/* Links Col 2 */}
              <div>
                <h4 className="footer-h4">Providers</h4>
                <ul className="footer-links">
                  <li><Link to="/register">Join Network</Link></li>
                  <li><Link to="/provider/guidelines">Clinical Guidelines</Link></li>
                </ul>
              </div>

              {/* Links Col 3 */}
              <div>
                <h4 className="footer-h4">Company</h4>
                <ul className="footer-links">
                  <li><Link to="/about">About Us</Link></li>
                  <li><Link to="/contact">Contact Support</Link></li>
                  <li><Link to="/privacy">Privacy Policy</Link></li>
                  <li><Link to="/terms">Terms of Service</Link></li>
                </ul>
              </div>
            </div>

            {/* Bottom Bar */}
            <div className="footer-bottom">
              <div>&copy; {new Date().getFullYear()} HealthConnect. All rights reserved.</div>
              <div className="footer-socials">
                <a href="https://x.com/i/flow/login" target="_blank" rel="noopener noreferrer" aria-label="Twitter">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/></svg>
                </a>
                <a href="https://www.instagram.com/accounts/login/" target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
                </a>
                <a href="https://www.facebook.com/login/" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
                </a>
              </div>
            </div>
          </div>
        </footer>

      </div>

      {/* ════ CONDITION MODAL ════ */}
      {selectedCondition && (
        <div className="sc-modal-bg" onClick={closeModal}>
          <div className="sc-modal" onClick={e=>e.stopPropagation()}>
            <div className="sc-modal-hdr">
              <div>
                <h3>{selectedCondition}</h3>
                <p className="sc-modal-sub">AI-generated plain-English explanation</p>
              </div>
              <button type="button" className="sc-modal-close" onClick={closeModal}>✕</button>
            </div>
            <div className="sc-modal-body">
              {conditionLoading
                ? <p style={{ color:"#9ca3af",display:"flex",gap:".6rem",alignItems:"center" }}>
                    <span style={{ display:"inline-block",width:14,height:14,border:"2px solid var(--b200)",borderTop:"2px solid var(--b500)",borderRadius:"50%",animation:"scSpin .7s linear infinite" }} />
                    Loading explanation…
                  </p>
                : conditionError
                ? <p style={{ color:"#9f1239" }}>⚠️ {conditionError}</p>
                : <p>{conditionMeaning||"No explanation available."}</p>
              }
            </div>
            <p className="sc-modal-disc">
              This is a general educational explanation only and is not a medical diagnosis. Consult a doctor for personalised advice.
            </p>
            <div className="sc-modal-actions">
              <Link to="/doctors" className="sc-modal-book">
                📅 Book a consultation
              </Link>
              <button type="button" onClick={closeModal}
                style={{ background:"none",border:"none",color:"#9ca3af",cursor:"pointer",fontSize:".85rem",fontFamily:"var(--sans)",fontWeight:600 }}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}