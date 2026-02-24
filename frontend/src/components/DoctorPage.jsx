import { useState, useRef, useEffect, useCallback } from "react";
import VoiceNoteInput from "./VoiceNoteInput";
import { RadialBarChart, RadialBar, ResponsiveContainer } from "recharts";
import {
    getPatient, getPatients, addMedication, deleteMedication,
    addReport, analyzePatient, getDoctorAppointments, updateAppointmentStatus,
    getMedicineOverrides, respondToOverride
} from "../api";
import { Card, Button, Badge, NavBar, Tabs, riskBadge, Spinner } from "./UI";

// ── Common drug database for autocomplete ─────────────────────────────────────
const DRUG_DB = [
    // Antibiotics
    "Amoxicillin", "Amoxicillin-Clavulanate", "Azithromycin", "Ciprofloxacin", "Doxycycline",
    "Metronidazole", "Cefuroxime", "Ceftriaxone", "Clindamycin", "Levofloxacin", "Trimethoprim",
    // Analgesics / NSAIDs
    "Paracetamol", "Ibuprofen", "Aspirin", "Diclofenac", "Naproxen", "Ketorolac", "Tramadol",
    "Morphine", "Codeine", "Celecoxib", "Meloxicam",
    // Cardiovascular
    "Amlodipine", "Atenolol", "Metoprolol", "Bisoprolol", "Carvedilol", "Ramipril", "Enalapril",
    "Lisinopril", "Losartan", "Valsartan", "Telmisartan", "Candesartan", "Hydrochlorothiazide",
    "Furosemide", "Spironolactone", "Digoxin", "Warfarin", "Apixaban", "Clopidogrel", "Aspirin",
    "Atorvastatin", "Rosuvastatin", "Simvastatin", "Fenofibrate", "Nitroglycerine",
    // Diabetes
    "Metformin", "Glibenclamide", "Glipizide", "Gliclazide", "Sitagliptin", "Vildagliptin",
    "Empagliflozin", "Dapagliflozin", "Insulin Glargine", "Insulin Aspart", "Insulin Regular",
    "Pioglitazone", "Liraglutide", "Semaglutide",
    // Respiratory
    "Salbutamol", "Salmeterol", "Budesonide", "Fluticasone", "Montelukast", "Ipratropium",
    "Tiotropium", "Theophylline", "Prednisolone", "Dexamethasone",
    // GI
    "Omeprazole", "Pantoprazole", "Ranitidine", "Domperidone", "Metoclopramide", "Ondansetron",
    "Loperamide", "Bisacodyl", "Lactulose", "Sucralfate", "Mesalazine",
    // Neurology / Psychiatry
    "Amlodipine", "Phenytoin", "Carbamazepine", "Levetiracetam", "Valproate", "Gabapentin",
    "Pregabalin", "Amitriptyline", "Sertraline", "Fluoxetine", "Escitalopram", "Duloxetine",
    "Alprazolam", "Diazepam", "Zolpidem", "Haloperidol", "Risperidone", "Olanzapine",
    // Thyroid
    "Levothyroxine", "Carbimazole", "Propylthiouracil",
    // Others
    "Folic Acid", "Iron Sucrose", "Ferrous Sulfate", "Vitamin B12", "Vitamin D3", "Calcium Carbonate",
    "Zinc Sulfate", "Magnesium", "Potassium Chloride", "Sodium Bicarbonate", "Heparin",
    "Enoxaparin", "Methylprednisolone", "Hydrocortisone", "Fexofenadine", "Cetirizine",
    "Chlorpheniramine", "Paracetamol + Codeine",
].sort();

// ── Drug autocomplete input component ────────────────────────────────────────
function DrugInput({ value, onChange, placeholder = "Type drug name…" }) {
    const [suggestions, setSuggestions] = useState([]);
    const [open, setOpen] = useState(false);
    const ref = useRef();

    const handleChange = (e) => {
        const v = e.target.value;
        onChange(v);
        if (v.length >= 2) {
            const filtered = DRUG_DB.filter(d =>
                d.toLowerCase().startsWith(v.toLowerCase())
            ).slice(0, 8);
            setSuggestions(filtered);
            setOpen(filtered.length > 0);
        } else {
            setOpen(false);
        }
    };

    const pick = (drug) => {
        onChange(drug);
        setOpen(false);
    };

    // Close on outside click
    useEffect(() => {
        const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    return (
        <div ref={ref} style={{ position: "relative" }}>
            <input
                value={value}
                onChange={handleChange}
                placeholder={placeholder}
                autoComplete="off"
                style={{
                    width: "100%", padding: "9px 12px", border: "1.5px solid #d1d5db",
                    borderRadius: 8, fontSize: 14, fontFamily: "inherit", outline: "none",
                    boxSizing: "border-box",
                    ...(open ? { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderBottom: "none" } : {})
                }}
                onFocus={() => { if (suggestions.length > 0) setOpen(true); }}
            />
            {open && (
                <div style={{
                    position: "absolute", top: "100%", left: 0, right: 0, zIndex: 999,
                    background: "white", border: "1.5px solid #d1d5db", borderTop: "none",
                    borderBottomLeftRadius: 8, borderBottomRightRadius: 8,
                    boxShadow: "0 8px 24px rgba(0,0,0,.12)", maxHeight: 240, overflowY: "auto"
                }}>
                    {suggestions.map((drug, i) => (
                        <div key={i}
                            onMouseDown={() => pick(drug)}
                            style={{
                                padding: "10px 14px", cursor: "pointer", fontSize: 14, color: "#134e4a",
                                borderBottom: i < suggestions.length - 1 ? "1px solid #f0fdfb" : "none",
                                display: "flex", alignItems: "center", gap: 8,
                            }}
                            onMouseEnter={e => e.currentTarget.style.background = "#f0fdfb"}
                            onMouseLeave={e => e.currentTarget.style.background = "white"}>
                            <span style={{ fontSize: 16 }}>💊</span> {drug}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// ── Small Field helper ────────────────────────────────────────────────────────
const Field = ({ label, value, onChange, type = "text", options, placeholder }) => (
    <div style={{ marginBottom: 8 }}>
        {label && <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 3 }}>{label}</label>}
        {options ? (
            <select value={value} onChange={onChange}
                style={{ width: "100%", padding: "8px 10px", border: "1.5px solid #d1d5db", borderRadius: 8, fontSize: 13, fontFamily: "inherit" }}>
                {options.map(o => <option key={o}>{o}</option>)}
            </select>
        ) : (
            <input type={type} value={value} onChange={onChange} placeholder={placeholder}
                style={{ width: "100%", padding: "8px 10px", border: "1.5px solid #d1d5db", borderRadius: 8, fontSize: 13, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
        )}
    </div>
);

export default function DoctorPage({ onLogout, userName }) {
    const [pid, setPid] = useState("");
    const [patient, setPatient] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [activeTab, setActiveTab] = useState("overview");

    // AI
    const [aiResult, setAiResult] = useState(null);
    const [aiLoading, setAiLoading] = useState(false);
    const [aiError, setAiError] = useState("");

    // Prescription (Rx pad)
    const [rxName, setRxName] = useState("");
    const [rxDose, setRxDose] = useState("");
    const [rxFreq, setRxFreq] = useState("OD");
    const [rxDays, setRxDays] = useState("7");
    const [rxNotes, setRxNotes] = useState("");
    const [rxRefills, setRxRefills] = useState("0");
    const [rxSaving, setRxSaving] = useState(false);

    // Doctor Notes
    const [repType, setRepType] = useState("Clinical Note");
    const [repText, setRepText] = useState("");
    const [repSaving, setRepSaving] = useState(false);

    // Appointments
    const todayStr = new Date().toISOString().split("T")[0];
    const [apptDate, setApptDate] = useState(todayStr);
    const [apptList, setApptList] = useState([]);
    const [apptLoading, setApptLoading] = useState(false);
    const [apptLoaded, setApptLoaded] = useState(false);

    // Assigned Patients
    const [assignedPatients, setAssignedPatients] = useState([]);
    const [patientsLoading, setPatientsLoading] = useState(false);

    // Medicine Overrides
    const [medicineOverrides, setMedicineOverrides] = useState([]);
    const [overridesLoading, setOverridesLoading] = useState(false);
    const [respondingTo, setRespondingTo] = useState(null); // overrideId being responded to
    const [responseMessage, setResponseMessage] = useState("");
    const [responseAlternative, setResponseAlternative] = useState("");
    const [responseApprove, setResponseApprove] = useState(true);

    const load = async (id) => {
        const target = (id || pid).trim().toUpperCase();
        if (!target) return;
        setLoading(true); setError(""); setPatient(null); setAiResult(null); setAiError("");
        try {
            setPatient(await getPatient(target));
            setActiveTab("overview");
        } catch (err) {
            setError(err?.response?.data?.error || `Patient "${target}" not found.`);
        } finally { setLoading(false); }
    };

    const reload = async () => {
        if (!patient) return;
        try { setPatient(await getPatient(patient.id)); } catch {/**/ }
    };

    const addRx = async () => {
        if (!rxName.trim()) return;
        setRxSaving(true);
        try {
            setPatient(await addMedication(patient.id, {
                name: rxName, dose: rxDose, freq: rxFreq,
                notes: rxNotes + (rxDays ? ` · ${rxDays} days` : ""),
                refills: Number(rxRefills),
            }));
            setRxName(""); setRxDose(""); setRxFreq("OD"); setRxDays("7"); setRxNotes(""); setRxRefills("0");
        } catch (err) { alert(err?.response?.data?.error || "Failed."); }
        finally { setRxSaving(false); }
    };

    const removeRx = async (idx) => {
        try { setPatient(await deleteMedication(patient.id, idx)); }
        catch { alert("Failed."); }
    };

    // ── Voice note handler ────────────────────────────────────────────────────
    const handleVoiceNote = async (transcribedText) => {
        if (!transcribedText || !patient) return;
        setRepSaving(true);
        try {
            const timestamp = new Date().toLocaleString('en-IN', {
                dateStyle: 'medium', timeStyle: 'short'
            });
            const noteText = `[Voice Note — ${timestamp}]\n${transcribedText}`;
            const updated = await addReport(patient.id, {
                type: repType || "Clinical Note",
                summary: noteText,
                doctor: userName,
            });
            setPatient(updated);
        } catch (err) {
            console.error("Voice note save failed:", err);
        } finally {
            setRepSaving(false);
        }
    };

    const addNote = async () => {
        if (!repText.trim()) return;
        setRepSaving(true);
        try {
            setPatient(await addReport(patient.id, { type: repType, summary: repText, doctor: userName }));
            setRepText("");
        } catch (err) { alert(err?.response?.data?.error || "Failed."); }
        finally { setRepSaving(false); }
    };

    const runAI = async () => {
        setAiLoading(true); setAiError(""); setAiResult(null);
        try {
            const data = await analyzePatient(patient.id);
            setAiResult(data);
            await reload();
        } catch (err) {
            setAiError(err?.response?.data?.error || "AI analysis failed. Please try again.");
        } finally { setAiLoading(false); }
    };

    const loadMedicineOverrides = async () => {
        if (!patient) return;
        setOverridesLoading(true);
        try {
            const overrides = await getMedicineOverrides(patient.id);
            setMedicineOverrides(overrides.filter(o => o.status === 'pending'));
        } catch (err) {
            console.error('Failed to load overrides:', err);
        } finally {
            setOverridesLoading(false);
        }
    };

    const handleRespond = async (overrideId) => {
        if (!responseMessage.trim()) {
            alert('Please enter a message for the patient');
            return;
        }
        
        setOverridesLoading(true);
        try {
            await respondToOverride(
                patient.id, 
                overrideId, 
                responseApprove, 
                responseMessage,
                responseAlternative
            );
            
            // Clear form and reload
            setRespondingTo(null);
            setResponseMessage("");
            setResponseAlternative("");
            setResponseApprove(true);
            await loadMedicineOverrides();
            alert(`✅ Response sent to patient!`);
        } catch (err) {
            alert('Failed to send response: ' + (err.response?.data?.error || err.message));
        } finally {
            setOverridesLoading(false);
        }
    };

    // Load overrides when patient changes or overrides tab is opened
    useEffect(() => {
        if (patient && activeTab === 'overrides') {
            loadMedicineOverrides();
        }
    }, [patient, activeTab]);

    const tabs = [
        { id: "overview", label: "Overview", icon: "📊" },
        { id: "documents", label: "Lab Reports", icon: "📁" },
        { id: "rx", label: "Prescription", icon: "💊" },
        { id: "notes", label: "Doctor Notes", icon: "📋" },
        { id: "ai", label: "AI Analysis", icon: "🤖" },
        { id: "overrides", label: "Medicine Requests", icon: "🩺" },
    ];

    const loadAppts = useCallback(async (date) => {
        setApptLoading(true); setApptLoaded(false);
        try { setApptList(await getDoctorAppointments(userName, date || "")); }
        catch { setApptList([]); }
        finally { setApptLoading(false); setApptLoaded(true); }
    }, [userName]);

    // Auto-load ALL upcoming appointments on page mount
    useEffect(() => {
        if (userName) loadAppts("");
    }, [userName, loadAppts]);

    // Load assigned patients on page mount
    useEffect(() => {
        const loadAssignedPatients = async () => {
            if (!userName) return;
            setPatientsLoading(true);
            try {
                const allPatients = await getPatients();
                const myPatients = allPatients.filter(p => p.doctor === userName);
                setAssignedPatients(myPatients);
            } catch (err) {
                console.error("Failed to load assigned patients:", err);
            } finally {
                setPatientsLoading(false);
            }
        };
        loadAssignedPatients();
    }, [userName]);

    const markComplete = async (appt) => {
        await updateAppointmentStatus(appt._id, "completed");
        setApptList(prev => prev.map(a => a._id === appt._id ? { ...a, status: "completed" } : a));
    };

    const today = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });

    return (
        <div style={{ minHeight: "100vh", background: "#f0fdfb" }}>
            <NavBar title="MediBridge" roleColor="#0f766e" roleLabel="Doctor Portal"
                onLogout={onLogout} icon="🩺" userName={userName} />

            <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 20px" }}>

                {!patient && (<>

                    {/* Search */}
                    <Card style={{ marginBottom: 24 }}>
                        <h2 style={{ margin: "0 0 16px", color: "#134e4a", fontWeight: 800 }}>🔍 Patient Lookup</h2>
                        <div style={{ display: "flex", gap: 12, alignItems: "flex-end" }}>
                            <div style={{ flex: 1, marginBottom: 0 }}>
                                <label style={{ fontSize: 13, fontWeight: 600, color: "#374151", display: "block", marginBottom: 6 }}>Patient ID</label>
                                <input value={pid} onChange={e => setPid(e.target.value)} placeholder="e.g. P001"
                                    onKeyDown={e => e.key === "Enter" && load()}
                                    style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 15, outline: "none", fontFamily: "inherit", boxSizing: "border-box" }} />
                            </div>
                            <Button onClick={() => load()} disabled={loading} style={{ background: "#0f766e" }}>
                                {loading ? "Loading…" : "Load →"}
                            </Button>
                        </div>
                        {error && <div style={{ marginTop: 10, background: "#fef2f2", borderRadius: 8, padding: "8px 12px", color: "#991b1b", fontSize: 13 }}>⚠️ {error}</div>}
                        {!patient && !loading && (
                            <div style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center" }}>
                                <span style={{ fontSize: 13, color: "#6b7280" }}>Quick load:</span>
                                {["P001", "P002", "P003"].map(id => (
                                    <button type="button" key={id} onClick={() => { setPid(id); load(id); }} style={{
                                        padding: "4px 12px", borderRadius: 8, background: "#ccfbf1", color: "#0f766e",
                                        border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: "inherit"
                                    }}>{id}</button>
                                ))}
                            </div>
                        )}
                    </Card>

                    {loading && <Spinner color="#0f766e" />}

                    {/* ── MY ASSIGNED PATIENTS ── */}
                    <Card style={{ marginBottom: 24 }}>  
                        <h3 style={{ margin: "0 0 16px", color: "#134e4a", fontWeight: 800, fontSize: 20 }}>👥 My Assigned Patients</h3>
                        {patientsLoading ? (
                            <div style={{ textAlign: "center", padding: 28 }}><Spinner color="#0f766e" /></div>
                        ) : assignedPatients.length === 0 ? (
                            <div style={{ textAlign: "center", padding: 36, background: "#f0fdfb", borderRadius: 14 }}>  
                                <div style={{ fontSize: 36, marginBottom: 8 }}>👥</div>
                                <div style={{ color: "#6b7280" }}>No patients assigned to you yet.</div>
                            </div>
                        ) : (
                            <div style={{ display: "grid", gap: 12 }}>
                                {assignedPatients.map(p => {
                                    const myAppts = apptList.filter(a => a.patientId === p.id);
                                    const pendingAppts = myAppts.filter(a => a.status === "booked").length;
                                    return (
                                        <div key={p.id} style={{ 
                                            padding: 14, 
                                            borderRadius: 12, 
                                            border: "1px solid #ccfbf1", 
                                            background: "#f0fdfb",
                                            display: "flex",
                                            alignItems: "center",
                                            gap: 12,
                                            transition: "all 0.2s",
                                            cursor: "pointer"
                                        }}
                                        onMouseEnter={e => e.currentTarget.style.background = "#ccfbf1"}
                                        onMouseLeave={e => e.currentTarget.style.background = "#f0fdfb"}
                                        onClick={() => { setPid(p.id); load(p.id); }}>
                                            <div style={{ 
                                                width: 50, 
                                                height: 50, 
                                                borderRadius: 12, 
                                                background: "linear-gradient(135deg, #0f766e, #134e4a)", 
                                                display: "flex", 
                                                alignItems: "center", 
                                                justifyContent: "center",
                                                color: "white",
                                                fontWeight: 800,
                                                fontSize: 16
                                            }}>
                                                {p.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontWeight: 700, color: "#134e4a", fontSize: 15 }}>{p.name}</div>
                                                <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
                                                    {p.id} · {p.age} yrs · {p.gender} · {p.bloodType}
                                                </div>
                                                <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 4 }}>
                                                    {p.diagnosis}
                                                </div>
                                            </div>
                                            <div style={{ textAlign: "right" }}>
                                                <div style={{ 
                                                    padding: "6px 16px", 
                                                    borderRadius: 999, 
                                                    fontSize: 11, 
                                                    fontWeight: 700,
                                                    background: p.riskLevel === "HIGH" ? "#fee2e2" : p.riskLevel === "MODERATE" ? "#fef9c3" : "#dcfce7",
                                                    color: p.riskLevel === "HIGH" ? "#991b1b" : p.riskLevel === "MODERATE" ? "#854d0e" : "#166534",
                                                    marginBottom: 6
                                                }}>
                                                    {p.riskLevel} {p.riskScore > 0 ? `(${p.riskScore})` : ""}
                                                </div>
                                                <div style={{ fontSize: 11, color: "#6b7280" }}>
                                                    {p.uploadedFiles?.length || 0} reports · {p.medications?.length || 0} meds
                                                </div>
                                            </div>
                                            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                                <button
                                                    onClick={(e) => { 
                                                        e.stopPropagation();
                                                        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
                                                    }}
                                                    style={{ 
                                                        padding: "8px 16px", 
                                                        borderRadius: 8, 
                                                        background: pendingAppts > 0 ? "#1e40af" : "#94a3b8",
                                                        color: "white", 
                                                        border: "none", 
                                                        cursor: "pointer", 
                                                        fontSize: 13, 
                                                        fontWeight: 700, 
                                                        fontFamily: "inherit",
                                                        position: "relative"
                                                    }}
                                                    title="View appointments"
                                                >
                                                    📅 Appointments
                                                    {pendingAppts > 0 && (
                                                        <span style={{ 
                                                            position: "absolute",
                                                            top: -6,
                                                            right: -6,
                                                            background: "#ef4444",
                                                            color: "white",
                                                            borderRadius: 999,
                                                            padding: "2px 6px",
                                                            fontSize: 10,
                                                            fontWeight: 800
                                                        }}>
                                                            {pendingAppts}
                                                        </span>
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </Card>

                    {/* ── STANDALONE APPOINTMENTS SECTION ── */}
                    <Card style={{ marginBottom: 24 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
                            <div>
                                <h3 style={{ margin: "0 0 4px", color: "#134e4a", fontWeight: 800, fontSize: 20 }}>📅 My Appointments</h3>
                                <p style={{ margin: 0, color: "#6b7280", fontSize: 13 }}>Only your allocated patients are shown. Filter by date or view all upcoming.</p>
                            </div>
                            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                                <input type="date" value={apptDate} onChange={e => setApptDate(e.target.value)}
                                    style={{ padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none" }} />
                                <button type="button" onClick={() => loadAppts(apptDate)}
                                    style={{ padding: "10px 18px", borderRadius: 10, background: "#0f766e", color: "white", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>
                                    Filter →
                                </button>
                                <button type="button" onClick={() => { setApptDate(""); loadAppts(""); }}
                                    style={{ padding: "10px 14px", borderRadius: 10, background: "#f0fdfb", color: "#0f766e", border: "1.5px solid #99f6e4", cursor: "pointer", fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>
                                    All
                                </button>
                            </div>
                        </div>

                        {apptLoading && <div style={{ textAlign: "center", padding: 28 }}><Spinner color="#0f766e" /></div>}

                        {!apptLoading && apptLoaded && apptList.length === 0 && (
                            <div style={{ textAlign: "center", padding: 36, background: "#f0fdfb", borderRadius: 14 }}>
                                <div style={{ fontSize: 36, marginBottom: 8 }}>✅</div>
                                <div style={{ color: "#6b7280" }}>No appointments found for the selected period.</div>
                            </div>
                        )}

                        {!apptLoading && apptLoaded && apptList.length > 0 && (
                            <div>
                                {/* Summary badges */}
                                <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                                    {[
                                        { label: "Total", val: apptList.length, bg: "#f0fdfb", color: "#0f766e" },
                                        { label: "Pending", val: apptList.filter(a => a.status === "booked").length, bg: "#dbeafe", color: "#1e40af" },
                                        { label: "Completed", val: apptList.filter(a => a.status === "completed").length, bg: "#dcfce7", color: "#166534" },
                                        { label: "Cancelled", val: apptList.filter(a => a.status === "cancelled").length, bg: "#fee2e2", color: "#991b1b" },
                                    ].map(s => (
                                        <span key={s.label} style={{ padding: "4px 14px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: s.bg, color: s.color }}>
                                            {s.label}: {s.val}
                                        </span>
                                    ))}
                                </div>

                                {/* Table header */}
                                <div style={{ display: "grid", gridTemplateColumns: "90px 1fr 110px 100px 90px 1fr", gap: 8, padding: "8px 14px", background: "#f0fdfb", borderRadius: 10, marginBottom: 6, fontSize: 11, fontWeight: 800, color: "#6b7280", textTransform: "uppercase", letterSpacing: ".4px" }}>
                                    <div>Time</div>
                                    <div>Patient Name</div>
                                    <div>Patient ID</div>
                                    <div>Date</div>
                                    <div>Status</div>
                                    <div>Actions</div>
                                </div>

                                {apptList.map(appt => {
                                    const sc = {
                                        booked: { bg: "#dbeafe", color: "#1e40af" },
                                        completed: { bg: "#dcfce7", color: "#166534" },
                                        cancelled: { bg: "#fee2e2", color: "#991b1b" },
                                    }[appt.status] || { bg: "#f3f4f6", color: "#6b7280" };
                                    return (
                                        <div key={appt._id} style={{
                                            display: "grid", gridTemplateColumns: "90px 1fr 110px 100px 90px 1fr",
                                            gap: 8, padding: "12px 14px", borderRadius: 12,
                                            border: "1px solid #e5e7eb",
                                            background: appt.status === "cancelled" ? "#fafafa" : "white",
                                            marginBottom: 6, alignItems: "center",
                                            opacity: appt.status === "cancelled" ? 0.6 : 1,
                                        }}>
                                            {/* Time */}
                                            <div style={{ fontWeight: 800, fontSize: 13, color: appt.status === "booked" ? "#0f766e" : "#6b7280" }}>
                                                {appt.timeSlot}
                                            </div>
                                            {/* Name */}
                                            <div>
                                                <div style={{ fontWeight: 700, color: "#134e4a", fontSize: 14 }}>{appt.patientName}</div>
                                                {appt.reason && <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 1 }}>📋 {appt.reason}</div>}
                                                <div style={{ fontSize: 10, color: "#d1d5db", marginTop: 1 }}>{appt.appointmentId}</div>
                                            </div>
                                            {/* Patient ID */}
                                            <div style={{ fontFamily: "monospace", fontWeight: 800, fontSize: 13, color: appt.patientId ? "#0f766e" : "#9ca3af" }}>
                                                {appt.patientId || "—"}
                                            </div>
                                            {/* Date */}
                                            <div style={{ fontSize: 13, color: "#374151" }}>{appt.date}</div>
                                            {/* Status badge */}
                                            <span style={{ padding: "3px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700, background: sc.bg, color: sc.color, justifySelf: "start" }}>
                                                {appt.status.toUpperCase()}
                                            </span>
                                            {/* Actions */}
                                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                                {appt.status === "booked" && appt.patientId && (
                                                    <button type="button" onClick={() => { setPid(appt.patientId); load(appt.patientId); }}
                                                        style={{ padding: "5px 12px", borderRadius: 8, background: "#f0fdfb", color: "#0f766e", border: "1px solid #99f6e4", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>
                                                        Load Patient →
                                                    </button>
                                                )}
                                                {appt.status === "booked" && (
                                                    <button type="button" onClick={() => markComplete(appt)}
                                                        style={{ padding: "5px 12px", borderRadius: 8, background: "#dcfce7", color: "#166534", border: "1px solid #86efac", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>
                                                        ✓ Done
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </Card>

                </>)}

                {patient && (
                    <>
                        {/* Back to appointments button */}
                        <button
                            type="button"
                            onClick={() => { setPatient(null); setPid(""); setAiResult(null); setAiError(""); setActiveTab("overview"); }}
                            style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 20, padding: "10px 22px", borderRadius: 10, background: "white", color: "#0f766e", border: "1.5px solid #99f6e4", cursor: "pointer", fontSize: 14, fontWeight: 700, fontFamily: "inherit", boxShadow: "0 2px 8px rgba(0,0,0,.06)" }}
                        >
                            ← Back to Appointments
                        </button>

                        {/* Patient header */}
                        <Card style={{ marginBottom: 24, background: "linear-gradient(135deg, #0f766e 0%, #134e4a 100%)", border: "none" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
                                <div>
                                    <div style={{ color: "#99f6e4", fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                                        {patient.id} · {patient.bloodType || "—"} · Last Visit: {patient.lastVisit || "—"}
                                    </div>
                                    <h2 style={{ color: "white", margin: "0 0 4px", fontSize: 26, fontWeight: 800 }}>{patient.name}</h2>
                                    <div style={{ color: "#ccfbf1", fontSize: 15 }}>{patient.age} yrs · {patient.gender} · {patient.phone || "—"}</div>
                                    <div style={{ color: "#6ee7b7", fontSize: 13, marginTop: 6 }}>📋 {patient.diagnosis}</div>
                                </div>
                                <div style={{ textAlign: "right" }}>
                                    <Badge label={`Risk: ${patient.riskScore} — ${patient.riskLevel}`} level={patient.riskLevel} />
                                    <div style={{ color: "#99f6e4", fontSize: 13, marginTop: 10 }}>👨‍⚕️ {patient.doctor || userName}</div>
                                    {patient.nextAppointment && <div style={{ color: "#99f6e4", fontSize: 13 }}>📅 {patient.nextAppointment}</div>}
                                </div>
                            </div>
                        </Card>

                        <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} accentColor="#0f766e" />

                        {/* ── OVERVIEW ── */}
                        {activeTab === "overview" && (
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
                                <Card>
                                    <h3 style={{ margin: "0 0 8px", color: "#134e4a", fontWeight: 800 }}>⚡ Risk Score</h3>
                                    {patient.riskScore > 0 ? (
                                        <>
                                            <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "8px 0" }}>
                                                {/* Donut gauge — no SVG text inside */}
                                                <div style={{ position: "relative", width: 140, height: 140, flexShrink: 0 }}>
                                                    <ResponsiveContainer width={140} height={140}>
                                                        <RadialBarChart
                                                            innerRadius={48} outerRadius={68}
                                                            startAngle={90} endAngle={-270}
                                                            data={[{ value: patient.riskScore, fill: patient.riskLevel === "HIGH" ? "#ef4444" : patient.riskLevel === "MODERATE" ? "#eab308" : "#10b981" }]}
                                                        >
                                                            <RadialBar dataKey="value" cornerRadius={10} background={{ fill: "#f1f5f9" }} />
                                                        </RadialBarChart>
                                                    </ResponsiveContainer>
                                                    {/* Centred text overlay using absolute position — no SVG overlap */}
                                                    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
                                                        <div style={{ fontSize: 30, fontWeight: 900, color: "#134e4a", lineHeight: 1 }}>{patient.riskScore}</div>
                                                        <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 1 }}>/100</div>
                                                    </div>
                                                </div>
                                                {/* Score details beside the chart */}
                                                <div>
                                                    <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 6 }}>Risk Assessment</div>
                                                    <Badge label={`${patient.riskLevel} RISK`} level={patient.riskLevel} />
                                                    <div style={{ marginTop: 10, fontSize: 13, color: "#374151", lineHeight: 1.6 }}>
                                                        {patient.riskLevel === "HIGH"
                                                            ? "⚠️ Requires immediate attention"
                                                            : patient.riskLevel === "MODERATE"
                                                                ? "🟡 Monitor closely"
                                                                : "✅ Within normal range"}
                                                    </div>
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        <div style={{ textAlign: "center", padding: 24, color: "#9ca3af" }}>
                                            <div style={{ fontSize: 36 }}>🤖</div>
                                            <div style={{ fontSize: 13, marginTop: 6 }}>Run AI Analysis to compute</div>
                                        </div>
                                    )}
                                </Card>

                                <Card style={{ background: "linear-gradient(135deg, #f0fdfb, #ecfdf5)", border: "1.5px dashed #6ee7b7" }}>
                                    <h3 style={{ margin: "0 0 14px", color: "#0f766e", fontWeight: 800 }}>📋 Workflow</h3>
                                    {[
                                        { n: 1, icon: "💊", label: "Write Prescription", done: patient.medications.length > 0 },
                                        { n: 2, icon: "📋", label: "Add Clinical Notes", done: patient.reports.length > 0 },
                                        { n: 3, icon: "📁", label: "Lab Reports Uploaded (by Mgmt)", done: patient.uploadedFiles.length > 0 },
                                        { n: 4, icon: "🤖", label: "Run AI Analysis", done: patient.riskScore > 0 },
                                    ].map(s => (
                                        <div key={s.n} style={{ display: "flex", gap: 10, marginBottom: 12, alignItems: "center" }}>
                                            <div style={{ width: 26, height: 26, borderRadius: "50%", background: s.done ? "#10b981" : "#e5e7eb", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 12, color: s.done ? "white" : "#9ca3af", flexShrink: 0 }}>
                                                {s.done ? "✓" : s.n}
                                            </div>
                                            <div style={{ fontSize: 13, fontWeight: 600, color: s.done ? "#134e4a" : "#9ca3af" }}>{s.icon} {s.label}</div>
                                        </div>
                                    ))}
                                    <Button onClick={() => setActiveTab("ai")} style={{ width: "100%", background: "#0f766e" }}>🤖 Go to AI Analysis →</Button>
                                </Card>

                                <Card style={{ gridColumn: "1 / -1" }}>
                                    <h3 style={{ margin: "0 0 12px", color: "#134e4a", fontWeight: 800 }}>📊 Summary</h3>
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12 }}>
                                        {[
                                            { icon: "📁", label: "Documents", val: patient.uploadedFiles.length },
                                            { icon: "🔍", label: "OCR Done", val: patient.uploadedFiles.filter(f => f.ocrStatus === "done").length },
                                            { icon: "💊", label: "Medications", val: patient.medications.length },
                                            { icon: "📋", label: "Notes", val: patient.reports.length },
                                        ].map(s => (
                                            <div key={s.label} style={{ textAlign: "center", padding: 14, background: "#f0fdfb", borderRadius: 12, border: "1px solid #ccfbf1" }}>
                                                <div style={{ fontSize: 22 }}>{s.icon}</div>
                                                <div style={{ fontSize: 22, fontWeight: 800, color: "#134e4a" }}>{s.val}</div>
                                                <div style={{ fontSize: 12, color: "#6b7280" }}>{s.label}</div>
                                            </div>
                                        ))}
                                    </div>
                                </Card>
                            </div>
                        )}

                        {/* ── LAB REPORTS (read-only) ── */}
                        {activeTab === "documents" && (
                            <Card>
                                <h3 style={{ margin: "0 0 6px", color: "#134e4a", fontWeight: 800 }}>📁 Uploaded Lab Reports</h3>
                                <p style={{ margin: "0 0 16px", fontSize: 13, color: "#6b7280" }}>Uploaded by Management. OCR extracts text automatically for AI analysis.</p>
                                {patient.uploadedFiles.length === 0 ? (
                                    <div style={{ textAlign: "center", padding: 40, color: "#9ca3af" }}>
                                        <div style={{ fontSize: 40, marginBottom: 8 }}>📁</div>
                                        <div>No documents uploaded yet — ask Management to upload the patient's lab reports</div>
                                    </div>
                                ) : patient.uploadedFiles.map((f, i) => (
                                    <div key={i} style={{ padding: 16, borderRadius: 12, border: "1px solid #ccfbf1", marginBottom: 10, background: "#f0fdfb" }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: f.extractedText && f.extractedText.length > 10 ? 8 : 0 }}>
                                            <div style={{ width: 40, height: 40, borderRadius: 10, background: "#0f766e", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>📄</div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontWeight: 700, color: "#134e4a" }}>{f.name}</div>
                                                <div style={{ fontSize: 13, color: "#6b7280" }}>{f.type} · {f.date} · {f.size}</div>
                                                {f.notes && <div style={{ fontSize: 12, color: "#9ca3af" }}>📝 {f.notes}</div>}
                                            </div>
                                            <span style={{ padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: f.ocrStatus === "done" ? "#dcfce7" : "#fee2e2", color: f.ocrStatus === "done" ? "#166534" : "#991b1b" }}>
                                                {f.ocrStatus === "done" ? "✓ OCR Ready" : "No Text"}
                                            </span>
                                            <button
                                                onClick={() => window.open(`http://localhost:5000/uploads/${f.storedPath}`, '_blank')}
                                                style={{ padding: "6px 16px", borderRadius: 8, background: "#0f766e", color: "white", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: "inherit" }}
                                                title="View original document"
                                            >
                                                👁️ View Report
                                            </button>
                                        </div>
                                        {f.extractedText && f.extractedText.length > 10 && (
                                            <details style={{ marginTop: 8 }}>
                                                <summary style={{ cursor: "pointer", fontSize: 12, color: "#0f766e", fontWeight: 700 }}>🔍 View extracted text ({f.extractedText.length} chars)</summary>
                                                <div style={{ marginTop: 6, padding: 10, background: "#ecfdf5", borderRadius: 8, fontSize: 12, whiteSpace: "pre-wrap", maxHeight: 180, overflowY: "auto", fontFamily: "monospace", lineHeight: 1.5 }}>
                                                    {f.extractedText}
                                                </div>
                                            </details>
                                        )}
                                    </div>
                                ))}
                            </Card>
                        )}

                        {/* ── PRESCRIPTION PAD ── */}
                        {activeTab === "rx" && (
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }}>

                                {/* Input form */}
                                <Card>
                                    <h3 style={{ margin: "0 0 4px", color: "#134e4a", fontWeight: 800 }}>💊 Add Medication</h3>
                                    <p style={{ margin: "0 0 16px", fontSize: 13, color: "#6b7280" }}>Type to search from 100+ common drugs</p>

                                    <div style={{ marginBottom: 10 }}>
                                        <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>Drug Name * <span style={{ color: "#9ca3af", fontSize: 11 }}>— starts typing to autocomplete</span></label>
                                        <DrugInput value={rxName} onChange={setRxName} placeholder="e.g. Metformin, Amlodipine…" />
                                    </div>

                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                                        <Field label="Dose" value={rxDose} onChange={e => setRxDose(e.target.value)} placeholder="500mg, 10mg…" />
                                        <Field label="Frequency" value={rxFreq} onChange={e => setRxFreq(e.target.value)}
                                            options={["OD (Once Daily)", "BD (Twice Daily)", "TDS (Thrice Daily)", "QID (4x Daily)", "PRN (As Needed)", "HS (At Bedtime)", "AC (Before Meals)", "PC (After Meals)"]} />
                                        <Field label="Duration (days)" type="number" value={rxDays} onChange={e => setRxDays(e.target.value)} placeholder="7" />
                                        <Field label="Refills" type="number" value={rxRefills} onChange={e => setRxRefills(e.target.value)} placeholder="0" />
                                    </div>
                                    <Field label="Special Instructions" value={rxNotes} onChange={e => setRxNotes(e.target.value)} placeholder="e.g. Take after meals, avoid grapefruit…" />

                                    <Button onClick={addRx} disabled={rxSaving || !rxName.trim()} style={{ width: "100%", background: "#0f766e", marginTop: 4 }}>
                                        {rxSaving ? "Adding…" : "➕ Add to Prescription"}
                                    </Button>
                                </Card>

                                {/* Prescription pad preview */}
                                <div>
                                    <div style={{
                                        background: "white", borderRadius: 16, overflow: "hidden",
                                        boxShadow: "0 4px 24px rgba(0,0,0,.12)", border: "1px solid #e5e7eb"
                                    }}>
                                        {/* Header strip */}
                                        <div style={{ background: "linear-gradient(135deg, #0f766e 0%, #134e4a 100%)", padding: "20px 24px" }}>
                                            <div style={{ color: "white", fontWeight: 900, fontSize: 20 }}>
                                                Dr. <span style={{ fontWeight: 400 }}>{userName || "—"}</span>
                                            </div>
                                            <div style={{ color: "#99f6e4", fontSize: 12, marginTop: 2 }}>MBBS, MD · MediBridge Hospital</div>
                                            <div style={{ color: "#6ee7b7", fontSize: 11, marginTop: 1 }}>Reg. No. MH-12345 · 📞 +1-800-MEDI</div>
                                        </div>

                                        {/* Patient info */}
                                        <div style={{ padding: "14px 24px", borderBottom: "1px solid #f1f5f9", background: "#fafafa" }}>
                                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 13 }}>
                                                <div><span style={{ color: "#6b7280" }}>Patient: </span><strong>{patient.name}</strong></div>
                                                <div><span style={{ color: "#6b7280" }}>Date: </span><strong>{today}</strong></div>
                                                <div><span style={{ color: "#6b7280" }}>Age/Sex: </span><strong>{patient.age} yrs / {patient.gender}</strong></div>
                                                <div><span style={{ color: "#6b7280" }}>Blood Gp: </span><strong>{patient.bloodType || "—"}</strong></div>
                                            </div>
                                            <div style={{ fontSize: 13, marginTop: 6 }}>
                                                <span style={{ color: "#6b7280" }}>Diagnosis: </span>
                                                <strong style={{ color: "#134e4a" }}>{patient.diagnosis}</strong>
                                            </div>
                                        </div>

                                        {/* Rx body */}
                                        <div style={{ padding: "20px 24px 10px" }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                                                <span style={{ fontSize: 36, fontWeight: 900, color: "#0f766e", fontFamily: "serif" }}>Rₓ</span>
                                                <div style={{ flex: 1, height: 2, background: "linear-gradient(to right, #0f766e, #ccfbf1)" }} />
                                            </div>

                                            {patient.medications.length === 0 ? (
                                                <div style={{ textAlign: "center", padding: "20px 0", color: "#d1d5db", fontSize: 14 }}>
                                                    No medications added yet
                                                </div>
                                            ) : patient.medications.map((m, i) => (
                                                <div key={i} style={{
                                                    display: "flex", justifyContent: "space-between", alignItems: "flex-start",
                                                    padding: "10px 0", borderBottom: "1px dashed #e5e7eb"
                                                }}>
                                                    <div style={{ flex: 1 }}>
                                                        <div style={{ fontWeight: 800, color: "#134e4a", fontSize: 15 }}>
                                                            {i + 1}. {m.name}
                                                            {m.dose && <span style={{ fontWeight: 500, color: "#374151" }}> — {m.dose}</span>}
                                                        </div>
                                                        <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
                                                            Sig: {m.freq}
                                                            {m.notes && ` · ${m.notes}`}
                                                            {m.refills ? ` · Refills: ${m.refills}` : ""}
                                                        </div>
                                                    </div>
                                                    <button type="button" onClick={() => removeRx(i)}
                                                        style={{ color: "#ef4444", border: "none", background: "none", cursor: "pointer", fontSize: 16, flexShrink: 0, marginLeft: 8 }}>🗑</button>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Signature */}
                                        <div style={{ padding: "16px 24px 20px", marginTop: 4 }}>
                                            <div style={{ display: "flex", justifyContent: "flex-end" }}>
                                                <div style={{ textAlign: "center" }}>
                                                    <div style={{ width: 140, borderBottom: "1.5px solid #134e4a", marginBottom: 4 }}></div>
                                                    <div style={{ fontSize: 12, color: "#6b7280" }}>Dr. {userName || "—"}</div>
                                                    <div style={{ fontSize: 11, color: "#9ca3af" }}>Signature & Stamp</div>
                                                </div>
                                            </div>
                                            <div style={{ marginTop: 12, padding: "8px 12px", background: "#f0fdfb", borderRadius: 8, fontSize: 11, color: "#6b7280", display: "flex", justifyContent: "space-between" }}>
                                                <span>🏥 MediBridge Hospital</span>
                                                <span>📅 {today}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ── DOCTOR NOTES ── */}
                        {activeTab === "notes" && (
                            <Card>
                                <h3 style={{ margin: "0 0 16px", color: "#134e4a", fontWeight: 800 }}>📋 Clinical Notes</h3>
                                {patient.reports.length === 0 && (
                                    <div style={{ textAlign: "center", padding: 24, color: "#9ca3af", marginBottom: 12 }}>No notes yet.</div>
                                )}
                                {patient.reports.map((r, i) => (
                                    <div key={i} style={{ padding: 14, borderRadius: 12, border: "1px solid #ccfbf1", marginBottom: 10, background: "#f0fdfb" }}>
                                        <div style={{ fontWeight: 700, color: "#134e4a", fontSize: 14 }}>{r.type}</div>
                                        <div style={{ fontSize: 14, color: "#374151", marginTop: 4, lineHeight: 1.6 }}>{r.summary}</div>
                                        <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 4 }}>Dr. {r.doctor} · {r.date}</div>
                                    </div>
                                ))}
                                <div style={{ background: "#f0fdfb", borderRadius: 12, padding: 16, border: "1.5px dashed #99f6e4" }}>
                                    <div style={{ fontWeight: 700, color: "#0f766e", marginBottom: 10, fontSize: 14 }}>➕ Add Clinical Note</div>
                                    <Field label="Type" value={repType} onChange={e => setRepType(e.target.value)}
                                        options={["Clinical Note", "Examination Findings", "Referral", "Diagnosis Update", "Follow-up", "Discharge Summary"]} />
                                    {/* ── Voice note input ── */}
                                    <div style={{ marginBottom: 10 }}>
                                        <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 6 }}>🎤 Dictate a note, or type below:</div>
                                        <VoiceNoteInput onTranscript={handleVoiceNote} />
                                    </div>
                                    <div>
                                        <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>Findings *</label>
                                        <textarea value={repText} onChange={e => setRepText(e.target.value)}
                                            placeholder="Examination findings, clinical observations…" rows={4}
                                            style={{ width: "100%", padding: "10px 12px", border: "1.5px solid #d1d5db", borderRadius: 8, fontSize: 14, fontFamily: "inherit", outline: "none", resize: "vertical", boxSizing: "border-box" }} />
                                    </div>
                                    <Button onClick={addNote} disabled={repSaving || !repText.trim()} style={{ background: "#0f766e", marginTop: 8 }}>
                                        {repSaving ? "Saving…" : "Add Note"}
                                    </Button>
                                </div>
                            </Card>
                        )}

                        {/* ── AI ANALYSIS ── */}
                        {activeTab === "ai" && (
                            <Card>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
                                    <div>
                                        <h3 style={{ margin: "0 0 4px", color: "#134e4a", fontWeight: 800, fontSize: 20 }}>🤖 Groq AI Clinical Analysis</h3>
                                        <p style={{ margin: 0, color: "#6b7280", fontSize: 13 }}>LLaMA 3.3 · 70B · Evidence-based scoring · Reads all OCR documents</p>
                                    </div>
                                    <Button onClick={runAI} disabled={aiLoading} style={{ background: "#0f766e", padding: "12px 28px", fontSize: 15 }}>
                                        {aiLoading ? "⏳ Analyzing…" : "✨ Run AI Analysis"}
                                    </Button>
                                </div>

                                {/* Data summary */}
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 16 }}>
                                    {[
                                        { icon: "📁", label: "Lab Reports (OCR)", val: patient.uploadedFiles.length, sub: `${patient.uploadedFiles.filter(f => f.ocrStatus === "done").length} processed` },
                                        { icon: "💊", label: "Medications", val: patient.medications.length, sub: "prescriptions" },
                                        { icon: "📋", label: "Doctor Notes", val: patient.reports.length, sub: "observations" },
                                    ].map(s => (
                                        <div key={s.label} style={{ padding: 12, background: "#f0fdfb", borderRadius: 10, border: "1px solid #ccfbf1", textAlign: "center" }}>
                                            <div style={{ fontSize: 20 }}>{s.icon}</div>
                                            <div style={{ fontSize: 20, fontWeight: 800, color: s.val > 0 ? "#0f766e" : "#9ca3af" }}>{s.val}</div>
                                            <div style={{ fontSize: 11, fontWeight: 700, color: "#374151" }}>{s.label}</div>
                                            <div style={{ fontSize: 10, color: "#9ca3af" }}>{s.sub}</div>
                                        </div>
                                    ))}
                                </div>

                                {!aiResult && !aiLoading && !aiError && (
                                    <div style={{ textAlign: "center", padding: 40, background: "#f0fdfb", borderRadius: 16, border: "2px dashed #99f6e4" }}>
                                        <div style={{ fontSize: 44, marginBottom: 10 }}>🤖</div>
                                        <div style={{ fontWeight: 700, color: "#134e4a", fontSize: 16 }}>
                                            {patient.uploadedFiles.length === 0 && patient.medications.length === 0
                                                ? "No data to analyze yet" : `Ready to analyze ${patient.name}`}
                                        </div>
                                        <div style={{ color: "#6b7280", fontSize: 13, marginTop: 4 }}>
                                            {patient.uploadedFiles.length === 0 && patient.medications.length === 0
                                                ? "Upload lab reports via Management or add prescriptions first."
                                                : "Click Run AI Analysis — Groq reads all documents & computes evidence-based risk score."}
                                        </div>
                                    </div>
                                )}

                                {aiLoading && (
                                    <div style={{ textAlign: "center", padding: 40 }}>
                                        <Spinner color="#0f766e" />
                                        <div style={{ color: "#6b7280", fontSize: 14, marginTop: 10 }}>Analyzing documents with Groq AI…</div>
                                    </div>
                                )}

                                {aiError && (
                                    <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, padding: 14, color: "#991b1b", fontSize: 14 }}>⚠️ {aiError}</div>
                                )}

                                {aiResult && (
                                    <>
                                        <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 16, marginBottom: 20 }}>
                                            <div style={{ textAlign: "center", padding: "20px 28px", borderRadius: 16, background: aiResult.riskLevel === "HIGH" ? "#fef2f2" : aiResult.riskLevel === "MODERATE" ? "#fef9c3" : "#dcfce7" }}>
                                                <div style={{ fontSize: 52, fontWeight: 900, color: aiResult.riskLevel === "HIGH" ? "#ef4444" : aiResult.riskLevel === "MODERATE" ? "#d97706" : "#10b981" }}>
                                                    {aiResult.riskScore}
                                                </div>
                                                <div style={{ fontSize: 12, color: "#374151", fontWeight: 600 }}>/ 100</div>
                                                <div style={{ fontWeight: 800, fontSize: 16, marginTop: 4, color: aiResult.riskLevel === "HIGH" ? "#991b1b" : aiResult.riskLevel === "MODERATE" ? "#854d0e" : "#166534" }}>
                                                    {aiResult.riskLevel} RISK
                                                </div>
                                                {aiResult.requiresImmediateAttention && (
                                                    <div style={{ marginTop: 8, fontSize: 11, fontWeight: 700, color: "#dc2626", background: "#fee", padding: "4px 8px", borderRadius: 6 }}>
                                                        ⚠️ URGENT
                                                    </div>
                                                )}
                                            </div>
                                            <div style={{ padding: 16, background: "#f0fdfb", borderRadius: 16, border: "1px solid #99f6e4" }}>
                                                <div style={{ fontSize: 11, fontWeight: 700, color: "#6b7280", marginBottom: 4 }}>AI DIAGNOSIS</div>
                                                <div style={{ fontWeight: 700, color: "#134e4a", fontSize: 16, lineHeight: 1.4 }}>{aiResult.diagnosis}</div>
                                                {aiResult.icd10Codes && aiResult.icd10Codes.length > 0 && (
                                                    <div style={{ marginTop: 8, fontSize: 12, color: "#0f766e", fontFamily: "monospace" }}>
                                                        📋 ICD-10: {aiResult.icd10Codes.join(", ")}
                                                    </div>
                                                )}
                                                {aiResult.confidence && (
                                                    <div style={{ marginTop: 8, fontSize: 12, color: "#6b7280" }}>
                                                        Confidence: {aiResult.confidence}%
                                                    </div>
                                                )}
                                                <div style={{ marginTop: 10, fontSize: 12, color: "#6b7280" }}>
                                                    Analyzed: {aiResult.dataUsed?.documents || 0} documents ({aiResult.dataUsed?.ocrExtracted || 0} OCR) ·{" "}
                                                    {aiResult.dataUsed?.medications || 0} meds · {aiResult.dataUsed?.reports || 0} notes
                                                </div>
                                                <div style={{ fontSize: 12, color: "#10b981", fontWeight: 600, marginTop: 4 }}>✅ Saved to patient record</div>
                                            </div>
                                        </div>

                                        {/* Detailed Report Analysis */}
                                        {aiResult.detailedReportAnalysis && aiResult.detailedReportAnalysis.length > 0 && (
                                            <div style={{ marginBottom: 20 }}>
                                                <h4 style={{ margin: "0 0 12px", color: "#0f766e", fontWeight: 800, fontSize: 15 }}>📋 DETAILED REPORT ANALYSIS</h4>
                                                {aiResult.detailedReportAnalysis.map((report, idx) => (
                                                    <div key={idx} style={{ marginBottom: 16, background: "#f0fdfb", borderRadius: 12, padding: 16, border: "1px solid #99f6e4" }}>
                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 10 }}>
                                                            <div>
                                                                <div style={{ fontWeight: 800, color: "#134e4a", fontSize: 14 }}>📄 {report.reportName}</div>
                                                                <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>
                                                                    {report.reportType} · {report.reportDate}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        
                                                        {report.keyFindings && report.keyFindings.length > 0 && (
                                                            <div style={{ marginTop: 10 }}>
                                                                <div style={{ fontSize: 11, fontWeight: 700, color: "#6b7280", marginBottom: 6 }}>KEY FINDINGS:</div>
                                                                <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: "#1e293b", lineHeight: 1.6 }}>
                                                                    {report.keyFindings.map((finding, i) => <li key={i}>{finding}</li>)}
                                                                </ul>
                                                            </div>
                                                        )}

                                                        {report.labValues && report.labValues.length > 0 && (
                                                            <div style={{ marginTop: 10 }}>
                                                                <div style={{ fontSize: 11, fontWeight: 700, color: "#6b7280", marginBottom: 6 }}>LAB VALUES:</div>
                                                                <div style={{ display: "grid", gap: 8 }}>
                                                                    {report.labValues.map((lab, i) => (
                                                                        <div key={i} style={{ 
                                                                            padding: 10, 
                                                                            background: lab.status === "critical" ? "#fef2f2" : lab.status === "abnormal" ? "#fef9c3" : "#f0fdf4",
                                                                            borderRadius: 8,
                                                                            border: `1px solid ${lab.status === "critical" ? "#fecaca" : lab.status === "abnormal" ? "#fef08a" : "#bbf7d0"}`
                                                                        }}>
                                                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                                                <div style={{ fontWeight: 700, fontSize: 13, color: "#0f172a" }}>{lab.test}</div>
                                                                                <div style={{ 
                                                                                    fontSize: 13, 
                                                                                    fontWeight: 700,
                                                                                    color: lab.status === "critical" ? "#dc2626" : lab.status === "abnormal" ? "#d97706" : "#16a34a"
                                                                                }}>
                                                                                    {lab.value}
                                                                                    {lab.status === "critical" && " ⚠️"}
                                                                                    {lab.status === "abnormal" && " ⚡"}
                                                                                </div>
                                                                            </div>
                                                                            {lab.referenceRange && (
                                                                                <div style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>
                                                                                    Reference: {lab.referenceRange}
                                                                                </div>
                                                                            )}
                                                                            {lab.clinicalSignificance && (
                                                                                <div style={{ fontSize: 12, color: "#1e293b", marginTop: 4, fontStyle: "italic" }}>
                                                                                    → {lab.clinicalSignificance}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}

                                                        {report.interpretation && (
                                                            <div style={{ marginTop: 10, padding: 10, background: "#f8fffe", borderRadius: 8, borderLeft: "3px solid #0f766e" }}>
                                                                <div style={{ fontSize: 11, fontWeight: 700, color: "#0f766e", marginBottom: 4 }}>INTERPRETATION:</div>
                                                                <div style={{ fontSize: 13, color: "#1e293b", lineHeight: 1.6 }}>{report.interpretation}</div>
                                                            </div>
                                                        )}

                                                        {report.concerns && report.concerns.length > 0 && (
                                                            <div style={{ marginTop: 10, padding: 10, background: "#fef2f2", borderRadius: 8, border: "1px solid #fecaca" }}>
                                                                <div style={{ fontSize: 11, fontWeight: 700, color: "#dc2626", marginBottom: 4 }}>⚠️ CONCERNS:</div>
                                                                <ul style={{ margin: 0, paddingLeft: 20, fontSize: 12, color: "#991b1b" }}>
                                                                    {report.concerns.map((concern, i) => <li key={i}>{concern}</li>)}
                                                                </ul>
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Abnormal Findings */}
                                        {aiResult.abnormalFindings && aiResult.abnormalFindings.length > 0 && (
                                            <div style={{ marginBottom: 20, background: "#fef9c3", borderRadius: 12, padding: 16, border: "1px solid #fef08a" }}>
                                                <h4 style={{ margin: "0 0 12px", color: "#854d0e", fontWeight: 800, fontSize: 15 }}>⚡ ABNORMAL FINDINGS</h4>
                                                <div style={{ display: "grid", gap: 10 }}>
                                                    {aiResult.abnormalFindings.map((finding, i) => (
                                                        <div key={i} style={{ padding: 10, background: "#fffbeb", borderRadius: 8, border: "1px solid #fed7aa" }}>
                                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                                                <span style={{ fontWeight: 700, fontSize: 13, color: "#0f172a" }}>{finding.finding}</span>
                                                                <span style={{ 
                                                                    fontSize: 11, 
                                                                    fontWeight: 700, 
                                                                    padding: "2px 8px", 
                                                                    borderRadius: 6,
                                                                    background: finding.severity === "severe" ? "#fee2e2" : finding.severity === "moderate" ? "#fed7aa" : "#fef9c3",
                                                                    color: finding.severity === "severe" ? "#991b1b" : finding.severity === "moderate" ? "#9a3412" : "#854d0e"
                                                                }}>
                                                                    {finding.severity?.toUpperCase()}
                                                                </span>
                                                            </div>
                                                            <div style={{ fontSize: 13, color: "#1e293b", marginTop: 4 }}>
                                                                Value: {finding.value}
                                                            </div>
                                                            {finding.note && (
                                                                <div style={{ fontSize: 12, color: "#6b7280", marginTop: 4, fontStyle: "italic" }}>
                                                                    {finding.note}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Differential Diagnosis */}
                                        {aiResult.differentialDiagnosis && aiResult.differentialDiagnosis.length > 0 && (
                                            <div style={{ marginBottom: 20, background: "#f0f9ff", borderRadius: 12, padding: 16, border: "1px solid #bae6fd" }}>
                                                <h4 style={{ margin: "0 0 12px", color: "#0369a1", fontWeight: 800, fontSize: 15 }}>🔍 DIFFERENTIAL DIAGNOSIS</h4>
                                                <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: "#1e293b", lineHeight: 1.6 }}>
                                                    {aiResult.differentialDiagnosis.map((diff, i) => <li key={i}>{diff}</li>)}
                                                </ul>
                                            </div>
                                        )}

                                        {/* Medication Review */}
                                        {aiResult.medicationReview && (aiResult.medicationReview.currentMedications?.length > 0 || aiResult.medicationReview.drugInteractions?.length > 0 || aiResult.medicationReview.prescriptionRecommendations?.length > 0) && (
                                            <div style={{ marginBottom: 20, background: "#faf5ff", borderRadius: 12, padding: 16, border: "1px solid #e9d5ff" }}>
                                                <h4 style={{ margin: "0 0 12px", color: "#7c3aed", fontWeight: 800, fontSize: 15 }}>💊 MEDICATION REVIEW</h4>
                                                
                                                {aiResult.medicationReview.currentMedications && aiResult.medicationReview.currentMedications.length > 0 && (
                                                    <div style={{ marginBottom: 12 }}>
                                                        <div style={{ fontSize: 11, fontWeight: 700, color: "#6b7280", marginBottom: 6 }}>CURRENT MEDICATIONS ANALYSIS:</div>
                                                        <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: "#1e293b", lineHeight: 1.6 }}>
                                                            {aiResult.medicationReview.currentMedications.map((med, i) => <li key={i}>{med}</li>)}
                                                        </ul>
                                                    </div>
                                                )}

                                                {aiResult.medicationReview.drugInteractions && aiResult.medicationReview.drugInteractions.length > 0 && (
                                                    <div style={{ marginBottom: 12, padding: 10, background: "#fef2f2", borderRadius: 8, border: "1px solid #fecaca" }}>
                                                        <div style={{ fontSize: 11, fontWeight: 700, color: "#dc2626", marginBottom: 6 }}>⚠️ POTENTIAL DRUG INTERACTIONS:</div>
                                                        <ul style={{ margin: 0, paddingLeft: 20, fontSize: 12, color: "#991b1b" }}>
                                                            {aiResult.medicationReview.drugInteractions.map((interaction, i) => <li key={i}>{interaction}</li>)}
                                                        </ul>
                                                    </div>
                                                )}

                                                {aiResult.medicationReview.prescriptionRecommendations && aiResult.medicationReview.prescriptionRecommendations.length > 0 && (
                                                    <div>
                                                        <div style={{ fontSize: 11, fontWeight: 700, color: "#6b7280", marginBottom: 6 }}>PRESCRIPTION RECOMMENDATIONS:</div>
                                                        <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: "#1e293b", lineHeight: 1.6 }}>
                                                            {aiResult.medicationReview.prescriptionRecommendations.map((rec, i) => <li key={i}>{rec}</li>)}
                                                        </ul>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Recommended Actions */}
                                        {aiResult.recommendedActions && aiResult.recommendedActions.length > 0 && (
                                            <div style={{ marginBottom: 20, background: "#ecfdf5", borderRadius: 12, padding: 16, border: "1px solid #a7f3d0" }}>
                                                <h4 style={{ margin: "0 0 12px", color: "#047857", fontWeight: 800, fontSize: 15 }}>✅ RECOMMENDED ACTIONS</h4>
                                                <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: "#1e293b", lineHeight: 1.8 }}>
                                                    {aiResult.recommendedActions.map((action, i) => <li key={i}>{action}</li>)}
                                                </ul>
                                            </div>
                                        )}

                                        {/* Comprehensive Analysis */}
                                        <div style={{ background: "#f8fffe", borderRadius: 16, padding: 24, border: "1px solid #99f6e4" }}>
                                            <h4 style={{ margin: "0 0 12px", color: "#0f766e", fontWeight: 800, fontSize: 15 }}>📊 COMPREHENSIVE ANALYSIS</h4>
                                            {aiResult.analysis.split("\n\n").map((section, i) => {
                                                const colonIdx = section.indexOf(":");
                                                const heading = colonIdx > -1 ? section.slice(0, colonIdx) : null;
                                                const body = colonIdx > -1 ? section.slice(colonIdx + 1).trim() : section;
                                                return (
                                                    <div key={i} style={{ marginBottom: 16 }}>
                                                        {heading && (
                                                            <div style={{ fontWeight: 800, color: "#0f766e", fontSize: 13, marginBottom: 4, textTransform: "uppercase", letterSpacing: ".5px" }}>
                                                                {heading}
                                                            </div>
                                                        )}
                                                        <div style={{ fontSize: 14, color: "#1e293b", lineHeight: 1.8 }}>{body}</div>
                                                    </div>
                                                );
                                            })}

                                            {aiResult.trendInsights && (
                                                <div style={{ marginTop: 16, padding: 12, background: "#eff6ff", borderRadius: 8, border: "1px solid #bfdbfe" }}>
                                                    <div style={{ fontSize: 11, fontWeight: 700, color: "#1e40af", marginBottom: 4 }}>📈 TREND INSIGHTS:</div>
                                                    <div style={{ fontSize: 13, color: "#1e293b", lineHeight: 1.6 }}>{aiResult.trendInsights}</div>
                                                </div>
                                            )}

                                            <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid #ccfbf1", fontSize: 11, color: "#9ca3af" }}>
                                                ⚠️ AI is a decision-support tool only. Clinical judgement of the treating physician takes precedence.
                                                Model: {aiResult.model} · Tokens used: {aiResult.tokens?.total_tokens || "—"}
                                            </div>
                                        </div>
                                    </>
                                )}
                            </Card>
                        )}

                        {/* ── MEDICINE OVERRIDES TAB ── */}
                        {activeTab === "overrides" && (
                            <Card>
                                <h3 style={{ margin: "0 0 16px", color: "#0f766e", fontWeight: 800 }}>🩺 Medicine Override Requests</h3>
                                
                                {overridesLoading ? (
                                    <div style={{ textAlign: "center", padding: 40 }}>
                                        <Spinner color="#0f766e" />
                                        <div style={{ marginTop: 12, color: "#6b7280", fontSize: 14 }}>Loading requests...</div>
                                    </div>
                                ) : medicineOverrides.length === 0 ? (
                                    <div style={{ textAlign: "center", padding: 48, background: "#f0fdfb", borderRadius: 16, border: "2px dashed #99f6e4" }}>
                                        <div style={{ fontSize: 52, marginBottom: 12 }}>✅</div>
                                        <div style={{ fontWeight: 700, color: "#134e4a", fontSize: 17 }}>No Pending Requests</div>
                                        <div style={{ color: "#6b7280", fontSize: 13, marginTop: 6 }}>
                                            Medicine override requests from patients will appear here
                                        </div>
                                    </div>
                                ) : (
                                    <div style={{ display: "grid", gap: 20 }}>
                                        {medicineOverrides.map((override) => (
                                            <div key={override._id} style={{
                                                padding: 20,
                                                background: "#fff",
                                                borderRadius: 16,
                                                border: "2px solid #F44336",
                                                boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
                                            }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 16 }}>
                                                    <div>
                                                        <div style={{ fontSize: 20, fontWeight: 800, color: "#1976D2", marginBottom: 4 }}>
                                                            💊 {override.medicine.drug} {override.medicine.dosage}
                                                        </div>
                                                        <div style={{ fontSize: 14, color: "#666" }}>
                                                            Frequency: <strong>{override.medicine.frequency}</strong>
                                                        </div>
                                                        <div style={{ fontSize: 12, color: "#999", marginTop: 4 }}>
                                                            Requested: {new Date(override.requestDate).toLocaleString()}
                                                        </div>
                                                    </div>
                                                    <Badge color="#F44336">PENDING</Badge>
                                                </div>

                                                {/* Risk Analysis */}
                                                <div style={{
                                                    padding: 16,
                                                    background: override.riskAnalysis.safe ? '#E8F5E8' : '#FFEBEE',
                                                    borderRadius: 12,
                                                    border: `2px solid ${override.riskAnalysis.safe ? '#4CAF50' : '#F44336'}`,
                                                    marginBottom: 16
                                                }}>
                                                    <div style={{ fontSize: 16, fontWeight: 700, color: override.riskAnalysis.safe ? '#2E7D32' : '#D32F2F', marginBottom: 8 }}>
                                                        {override.riskAnalysis.safe ? '✅ AI: Safe' : '⚠️ AI: Risk Detected'}
                                                    </div>
                                                    <div style={{ fontSize: 14, marginBottom: 6 }}>
                                                        <strong>Risk Level:</strong> {override.riskAnalysis.risk}%
                                                    </div>
                                                    <div style={{ fontSize: 14, fontStyle: 'italic', color: '#555', marginBottom: 8 }}>
                                                        {override.riskAnalysis.reason}
                                                    </div>
                                                    {override.riskAnalysis.alternative && (
                                                        <div style={{ fontSize: 14, color: '#1976D2', fontWeight: 600 }}>
                                                            💡 AI Suggested: {override.riskAnalysis.alternative}
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Response Form */}
                                                {respondingTo === override._id ? (
                                                    <div style={{ padding: 16, background: '#F0F4FF', borderRadius: 12, border: '1px solid #BFDBFE' }}>
                                                        <h4 style={{ margin: '0 0 12px', color: '#0f766e', fontWeight: 700 }}>Your Response:</h4>
                                                        
                                                        <div style={{ marginBottom: 12 }}>
                                                            <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
                                                                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                                                                    <input 
                                                                        type="radio" 
                                                                        checked={responseApprove} 
                                                                        onChange={() => setResponseApprove(true)}
                                                                    />
                                                                    <span style={{ color: '#2E7D32', fontWeight: 600 }}>✅ Approve - Patient can take it</span>
                                                                </label>
                                                                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                                                                    <input 
                                                                        type="radio" 
                                                                        checked={!responseApprove} 
                                                                        onChange={() => setResponseApprove(false)}
                                                                    />
                                                                    <span style={{ color: '#D32F2F', fontWeight: 600 }}>❌ Reject - Do not take</span>
                                                                </label>
                                                            </div>
                                                        </div>

                                                        <textarea
                                                            value={responseMessage}
                                                            onChange={(e) => setResponseMessage(e.target.value)}
                                                            placeholder="Enter your medical advice for the patient..."
                                                            rows={4}
                                                            style={{
                                                                width: '100%',
                                                                padding: 12,
                                                                borderRadius: 8,
                                                                border: '1px solid #cbd5e1',
                                                                fontSize: 14,
                                                                marginBottom: 12,
                                                                fontFamily: 'inherit'
                                                            }}
                                                        />

                                                        <input
                                                            type="text"
                                                            value={responseAlternative}
                                                            onChange={(e) => setResponseAlternative(e.target.value)}
                                                            placeholder="Alternative medicine (optional)"
                                                            style={{
                                                                width: '100%',
                                                                padding: 12,
                                                                borderRadius: 8,
                                                                border: '1px solid #cbd5e1',
                                                                fontSize: 14,
                                                                marginBottom: 12,
                                                                fontFamily: 'inherit'
                                                            }}
                                                        />

                                                        <div style={{ display: 'flex', gap: 12 }}>
                                                            <Button onClick={() => handleRespond(override._id)} style={{ background: '#0f766e', flex: 1 }}>
                                                                📤 Send Response to Patient
                                                            </Button>
                                                            <Button 
                                                                onClick={() => {
                                                                    setRespondingTo(null);
                                                                    setResponseMessage("");
                                                                    setResponseAlternative("");
                                                                    setResponseApprove(true);
                                                                }} 
                                                                style={{ background: '#94a3b8' }}
                                                            >
                                                                Cancel
                                                            </Button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <Button 
                                                        onClick={() => setRespondingTo(override._id)} 
                                                        style={{ width: '100%', background: '#0f766e', fontSize: 16, fontWeight: 700 }}
                                                    >
                                                        👨‍⚕️ Respond to Patient
                                                    </Button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </Card>
                        )}
                    </>
                )}


            </div>
        </div >
    );
}
