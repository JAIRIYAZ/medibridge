import { useState, useEffect, useRef } from "react";
import { getPatients, registerPatient, uploadFile, deleteFile, addReport, getAllDoctors, createDoctor, toggleDoctor, deleteDoctor, getDoctorAppointments, deletePatient, getSlots, bookAppointment } from "../api";
import { Card, Input, Button, NavBar, riskBadge, Spinner } from "./UI";

export default function ManagementPage({ onLogout, userName }) {
    const [patients, setPatients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({ name: "", age: "", gender: "Male", phone: "", bloodType: "A+", email: "", address: "", doctor: "", nextAppointment: "" });
    // Inline registration file queue
    const [regFiles, setRegFiles] = useState([]);          // [{ file, type, id }]
    const [regUploading, setRegUploading] = useState(false);
    const [regUploadResults, setRegUploadResults] = useState([]); // [{ name, status, error }]
    const regFileRef = useRef();
    // Inline appointment slot booking
    const [apptDate, setApptDate] = useState("");
    const [apptSlots, setApptSlots] = useState([]);       // [{ time, available }]
    const [apptSlotsLoading, setApptSlotsLoading] = useState(false);
    const [apptSlotsClosed, setApptSlotsClosed] = useState(false);
    const [selectedSlot, setSelectedSlot] = useState("");
    const [apptReason, setApptReason] = useState("");
    const [apptBooked, setApptBooked] = useState(null);   // booked appointment info
    const [saved, setSaved] = useState(null);
    const [creds, setCreds] = useState(null);   // { username, password }
    const [copied, setCopied] = useState("");
    const [search, setSearch] = useState("");
    const [section, setSection] = useState("register");
    const [error, setError] = useState("");
    const [selectedPatient, setSelectedPatient] = useState(null); // patient detail view

    // Upload state
    const [upPatientId, setUpPatientId] = useState("");
    const [upType, setUpType] = useState("Lab Report");
    const [upNotes, setUpNotes] = useState("");
    const [upLoading, setUpLoading] = useState(false);
    const [upResult, setUpResult] = useState(null);
    const [upError, setUpError] = useState("");
    const fileRef = useRef();

    // ── Doctor management state ──────────────────────────────────────────────
    const [doctors, setDoctors] = useState([]);
    const [docLoading, setDocLoading] = useState(false);
    const [docSaving, setDocSaving] = useState(false);
    const [docError, setDocError] = useState("");
    const [docSuccess, setDocSuccess] = useState("");
    const [docCreds, setDocCreds] = useState(null);  // { username, password }
    const [docCredsCopied, setDocCredsCopied] = useState("");
    const [docForm, setDocForm] = useState({
        name: "", department: "", specialization: "", qualification: "",
        experience: "", email: "", phone: "", bio: "",
    });

    // Doctor appointments detail view
    const [selectedDoctor, setSelectedDoctor] = useState(null);
    const [docAppts, setDocAppts] = useState([]);
    const [docApptLoading, setDocApptLoading] = useState(false);
    const [docApptLoaded, setDocApptLoaded] = useState(false);
    const [docApptDate, setDocApptDate] = useState("");
    const [credExpandedId, setCredExpandedId] = useState(null);  // tracks which card shows credentials
    const [credCopyKey, setCredCopyKey] = useState("");

    const DEPARTMENTS = [
        "Cardiology", "General Medicine", "Orthopaedics", "Gynaecology",
        "Neurology", "Paediatrics", "Dermatology", "ENT", "Ophthalmology",
        "Psychiatry", "Radiology", "Urology", "Oncology", "Gastroenterology",
        "Pulmonology", "Endocrinology", "Nephrology", "Surgery", "Emergency", "Other",
    ];

    const fetchDoctors = async () => {
        setDocLoading(true);
        try { setDoctors(await getAllDoctors()); }
        catch { setDocError("Failed to load doctors."); }
        finally { setDocLoading(false); }
    };

    const saveDoctor = async () => {
        if (!docForm.name.trim() || !docForm.department) { setDocError("Name and department are required."); return; }
        setDocSaving(true); setDocError(""); setDocSuccess(""); setDocCreds(null);
        try {
            const res = await createDoctor(docForm);
            const doc = res.doctor || res;
            const creds = res.credentials || null;
            setDoctors(prev => [doc, ...prev]);
            setDocForm({ name: "", department: "", specialization: "", qualification: "", experience: "", email: "", phone: "", bio: "" });
            setDocSuccess(`✅ ${doc.name} added successfully!`);
            setDocCreds(creds);
            setTimeout(() => setDocSuccess(""), 6000);
        } catch (err) {
            setDocError(err?.response?.data?.error || "Failed to add doctor.");
        } finally { setDocSaving(false); }
    };

    const handleToggleDoctor = async (id) => {
        try {
            const updated = await toggleDoctor(id);
            setDoctors(prev => prev.map(d => d._id === id ? updated : d));
        } catch { setDocError("Failed to update doctor status."); }
    };

    const handleDeleteDoctor = async (id, name) => {
        if (!window.confirm(`Permanently delete ${name}?`)) return;
        try {
            await deleteDoctor(id);
            setDoctors(prev => prev.filter(d => d._id !== id));
        } catch { setDocError("Failed to delete doctor."); }
    };

    const handleDeletePatient = async (id, name) => {
        if (!window.confirm(`Permanently delete patient ${name} (${id})? This will also remove their login account.`)) return;
        try {
            await deletePatient(id);
            setPatients(prev => prev.filter(p => p.id !== id));
            if (selectedPatient?.id === id) setSelectedPatient(null);
        } catch (err) {
            setError(err?.response?.data?.error || "Failed to delete patient.");
        }
    };

    const handleDeleteFile = async (patientId, fileIndex, fileName) => {
        if (!window.confirm(`Delete "${fileName}"?`)) return;
        try {
            const updated = await deleteFile(patientId, fileIndex);
            setPatients(prev => prev.map(p => p.id === patientId ? updated : p));
            if (selectedPatient?.id === patientId) setSelectedPatient(updated);
        } catch (err) {
            setError(err?.response?.data?.error || "Failed to delete file.");
        }
    };

    const fetchDocAppts = async (doctorName, date) => {
        setDocApptLoading(true); setDocApptLoaded(false);
        try { setDocAppts(await getDoctorAppointments(doctorName, date || "")); }
        catch { setDocAppts([]); }
        finally { setDocApptLoading(false); setDocApptLoaded(true); }
    };

    const openDoctorDetail = (doc) => {
        setSelectedDoctor(doc);
        setDocAppts([]);
        setDocApptLoaded(false);
        setDocApptDate("");
        fetchDocAppts(doc.name, "");
    };

    useEffect(() => { fetchPatients(); fetchDoctors(); }, []);


    const fetchPatients = async () => {
        setLoading(true);
        try { setPatients(await getPatients()); }
        catch { setError("Failed to load patients."); }
        finally { setLoading(false); }
    };

    const [credCopied, setCredCopied] = useState("");

    const copyField = (val, key) => {
        navigator.clipboard?.writeText(val);
        setCredCopied(key); setTimeout(() => setCredCopied(""), 1800);
    };

    // Fetch available slots whenever doctor + date are both set
    const fetchSlots = async (doctorName, date) => {
        if (!doctorName || !date) { setApptSlots([]); setApptSlotsClosed(false); return; }
        setApptSlotsLoading(true); setSelectedSlot("");
        try {
            const res = await getSlots(doctorName, date);
            setApptSlots(res.slots || []);
            setApptSlotsClosed(!!res.closedTuesday);
        } catch { setApptSlots([]); }
        finally { setApptSlotsLoading(false); }
    };

    const save = async () => {
        if (!form.name || !form.age) { setError("Name and age are required."); return; }
        setSaving(true); setError(""); setCreds(null); setRegUploadResults([]); setApptBooked(null);
        try {
            const res = await registerPatient(form);
            // Backend now returns { patient, credentials }
            const newP = res.patient || res;
            const newCreds = res.credentials || null;
            setPatients(prev => [newP, ...prev]);
            setSaved({ id: newP.id, name: newP.name });
            setCreds(newCreds);
            setForm({ name: "", age: "", gender: "Male", phone: "", bloodType: "A+", email: "", address: "", doctor: "", nextAppointment: "" });
            setUpPatientId(newP.id);

            // Auto-book appointment if a slot was selected
            if (selectedSlot && apptDate && form.doctor) {
                try {
                    const selectedDoc = doctors.find(d => d.name === form.doctor);
                    await bookAppointment({
                        patientId: newP.id,
                        patientName: newP.name,
                        patientEmail: form.email || newP.email || "",
                        patientPhone: form.phone || "",
                        patientAge: form.age || "",
                        patientGender: form.gender || "Male",
                        doctorName: form.doctor,
                        department: selectedDoc?.department || "General",
                        date: apptDate,
                        timeSlot: selectedSlot,
                        reason: apptReason || "Initial consultation",
                        isNewPatient: false,
                    });
                    setApptBooked({ slot: selectedSlot, date: apptDate, doctor: form.doctor });
                } catch (apptErr) {
                    // Appointment booking failed — non-blocking, patient still registered
                    console.warn("Appointment booking failed:", apptErr?.response?.data?.error);
                }
                setSelectedSlot(""); setApptDate(""); setApptSlots([]); setApptReason("");
            }

            // Auto-upload any queued files
            if (regFiles.length > 0) {
                setRegUploading(true);
                const results = [];
                for (const item of regFiles) {
                    try {
                        const fd = new FormData();
                        fd.append("file", item.file);
                        fd.append("type", item.type);
                        fd.append("notes", "");
                        await uploadFile(newP.id, fd);
                        results.push({ name: item.file.name, status: "ok" });
                    } catch {
                        results.push({ name: item.file.name, status: "error" });
                    }
                }
                setRegUploadResults(results);
                setRegFiles([]);
                setRegUploading(false);
                fetchPatients();
            }
        } catch (err) {
            setError(err?.response?.data?.error || "Failed to register patient.");
        } finally { setSaving(false); }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!upPatientId.trim()) { setUpError("Please select a patient."); return; }
        setUpLoading(true); setUpResult(null); setUpError("");
        try {
            const fd = new FormData();
            fd.append("file", file);
            fd.append("type", upType);
            fd.append("notes", upNotes);
            const res = await uploadFile(upPatientId.trim().toUpperCase(), fd);
            setUpResult({
                fileName: file.name,
                ocrStatus: res.ocrStatus,
                ocrChars: res.ocrCharacters,
                patientName: res.patient?.name || upPatientId,
            });
            setUpNotes("");
            if (fileRef.current) fileRef.current.value = "";
            // Refresh patient list to reflect updated file count
            fetchPatients();
        } catch (err) {
            setUpError(err?.response?.data?.error || "Upload failed. Make sure the patient ID is correct.");
        } finally { setUpLoading(false); }
    };

    const copyId = (id) => {
        navigator.clipboard?.writeText(id);
        setCopied(id); setTimeout(() => setCopied(""), 1500);
    };

    const filtered = patients.filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.id.toLowerCase().includes(search.toLowerCase())
    );

    const stats = {
        total: patients.length,
        high: patients.filter(p => p.riskLevel === "HIGH").length,
        moderate: patients.filter(p => p.riskLevel === "MODERATE").length,
        low: patients.filter(p => p.riskLevel === "LOW").length,
    };

    const nextId = () => {
        if (!patients.length) return "P001";
        return "P" + String(Math.max(...patients.map(p => parseInt(p.id.slice(1)))) + 1).padStart(3, "0");
    };

    const docTypes = ["Lab Report", "X-Ray", "MRI / CT Scan", "Blood Test", "Urine Test", "ECG", "Prescription", "Discharge Summary", "Referral Letter", "Other"];

    const SelectField = ({ label, value, onChange, options }) => (
        <div style={{ marginBottom: 12 }}>
            <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>{label}</label>
            <select value={value} onChange={onChange} style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit" }}>
                {options.map(o => <option key={o}>{o}</option>)}
            </select>
        </div>
    );

    return (
        <div style={{ minHeight: "100vh", background: "#f1f5f9" }}>
            <NavBar title="MediBridge" roleColor="#1e40af" roleLabel="Management Portal"
                onLogout={onLogout} icon="🏥" userName={userName} />

            {/* Stats bar */}
            <div style={{ background: "#1e3a5f", padding: "14px 32px" }}>
                <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", gap: 28, flexWrap: "wrap" }}>
                    {[
                        { label: "Total Patients", val: stats.total, color: "white" },
                        { label: "High Risk", val: stats.high, color: "#fca5a5" },
                        { label: "Moderate Risk", val: stats.moderate, color: "#fde68a" },
                        { label: "Low Risk", val: stats.low, color: "#6ee7b7" },
                    ].map(s => (
                        <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ fontSize: 22, fontWeight: 800, color: s.color }}>{s.val}</span>
                            <span style={{ fontSize: 13, color: "rgba(255,255,255,.6)" }}>{s.label}</span>
                        </div>
                    ))}
                </div>
            </div>

            <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 20px" }}>
                {error && (
                    <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 14px", color: "#991b1b", fontSize: 13, marginBottom: 16 }}>
                        ⚠️ {error}
                    </div>
                )}

                {/* ── Section nav ── */}
                <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
                    {[
                        { id: "register", label: "➕ Register Patient" },
                        { id: "upload", label: "📤 Upload Documents" },
                        { id: "registry", label: "👥 Patient Registry" },
                        { id: "doctors", label: "👨‍⚕️ Manage Doctors" },
                    ].map(s => (
                        <button type="button" key={s.id} onClick={() => { setSection(s.id); if ((s.id === "doctors" || s.id === "register") && doctors.length === 0) fetchDoctors(); }} style={{
                            padding: "10px 22px", borderRadius: 10, cursor: "pointer",
                            fontWeight: 700, fontSize: 14, fontFamily: "inherit",
                            background: section === s.id ? "#1e40af" : "white",
                            color: section === s.id ? "white" : "#374151",
                            border: section === s.id ? "none" : "1.5px solid #e5e7eb",
                        }}>{s.label}</button>
                    ))}
                </div>

                {/* ── REGISTER ── */}
                {section === "register" && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }}>
                        <Card>
                            <h2 style={{ margin: "0 0 20px", color: "#1e3a5f", fontWeight: 800, fontSize: 20 }}>Patient Registration</h2>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                                <div style={{ gridColumn: "1 / -1" }}>
                                    <Input label="Full Name *" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="John Doe" />
                                </div>
                                <Input label="Age *" type="number" value={form.age} onChange={e => setForm(f => ({ ...f, age: e.target.value }))} placeholder="45" />
                                <div>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Gender</label>
                                    <select value={form.gender} onChange={e => setForm(f => ({ ...f, gender: e.target.value }))}
                                        style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", marginBottom: 16 }}>
                                        <option>Male</option><option>Female</option><option>Other</option>
                                    </select>
                                </div>
                                <Input label="Phone" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+1-555-0000" />
                                <div>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Blood Type</label>
                                    <select value={form.bloodType} onChange={e => setForm(f => ({ ...f, bloodType: e.target.value }))}
                                        style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", marginBottom: 16 }}>
                                        {["A+", "A−", "B+", "B−", "AB+", "AB−", "O+", "O−"].map(b => <option key={b}>{b}</option>)}
                                    </select>
                                </div>
                                <Input label="Email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="patient@email.com" />
                                <div>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Assigned Doctor</label>
                                    <select
                                        value={form.doctor}
                                        onChange={e => setForm(f => ({ ...f, doctor: e.target.value }))}
                                        style={{ width: "100%", padding: "10px 14px", border: `1.5px solid ${form.doctor ? "#3b82f6" : "#d1d5db"}`, borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none", background: "white", color: form.doctor ? "#1e3a5f" : "#9ca3af", marginBottom: 16, cursor: "pointer" }}
                                    >
                                        <option value="">{docLoading ? "Loading doctors…" : doctors.filter(d => d.isActive).length === 0 ? "No active doctors available" : "— Select Doctor —"}</option>
                                        {doctors.filter(d => d.isActive).map(d => (
                                            <option key={d._id} value={d.name}>{d.name}{d.department ? ` — ${d.department}` : ""}</option>
                                        ))}
                                    </select>
                                </div>
                                <div style={{ gridColumn: "1 / -1" }}>
                                    <Input label="Address" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="123 Main St, City" />
                                </div>
                                <div style={{ gridColumn: "1 / -1" }}>
                                    <Input label="Next Appointment (optional)" type="date" value={form.nextAppointment} onChange={e => setForm(f => ({ ...f, nextAppointment: e.target.value }))} />
                                </div>

                                {/* ── Inline appointment slot picker ── */}
                                {form.doctor && (
                                    <div style={{ gridColumn: "1 / -1", border: "1.5px dashed #6ee7b7", borderRadius: 12, padding: 14, background: "#f0fdfb", marginBottom: 4 }}>
                                        <div style={{ fontSize: 13, fontWeight: 700, color: "#0f766e", marginBottom: 8 }}>
                                            📅 Book Appointment with {form.doctor} <span style={{ fontWeight: 400, color: "#9ca3af", fontSize: 12 }}>(optional)</span>
                                        </div>

                                        {/* Date picker */}
                                        <div style={{ marginBottom: 10 }}>
                                            <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>Appointment Date</label>
                                            <input
                                                type="date"
                                                value={apptDate}
                                                min={new Date().toISOString().split("T")[0]}
                                                onChange={e => { setApptDate(e.target.value); fetchSlots(form.doctor, e.target.value); }}
                                                style={{ padding: "8px 12px", border: "1.5px solid #d1d5db", borderRadius: 8, fontSize: 13, fontFamily: "inherit", outline: "none" }}
                                            />
                                        </div>

                                        {/* Closed Tuesday */}
                                        {apptSlotsClosed && (
                                            <div style={{ padding: "8px 12px", background: "#fef9c3", borderRadius: 8, fontSize: 12, color: "#854d0e", marginBottom: 8 }}>
                                                🚫 Hospital is closed on Tuesdays. Please pick another date.
                                            </div>
                                        )}

                                        {/* Loading */}
                                        {apptSlotsLoading && (
                                            <div style={{ fontSize: 12, color: "#6b7280", padding: "6px 0" }}>⏳ Loading slots…</div>
                                        )}

                                        {/* Slot grid */}
                                        {!apptSlotsLoading && apptSlots.length > 0 && (
                                            <>
                                                <div style={{ fontSize: 12, color: "#374151", fontWeight: 600, marginBottom: 6 }}>
                                                    Available Slots — <span style={{ color: "#0f766e" }}>{apptSlots.filter(s => s.available).length} open</span>
                                                </div>
                                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))", gap: 6, marginBottom: 10 }}>
                                                    {apptSlots.map(slot => (
                                                        <button
                                                            key={slot.time}
                                                            type="button"
                                                            disabled={!slot.available}
                                                            onClick={() => setSelectedSlot(prev => prev === slot.time ? "" : slot.time)}
                                                            style={{
                                                                padding: "6px 4px",
                                                                borderRadius: 8,
                                                                fontSize: 11,
                                                                fontWeight: 700,
                                                                fontFamily: "inherit",
                                                                cursor: slot.available ? "pointer" : "not-allowed",
                                                                border: selectedSlot === slot.time ? "2px solid #0f766e" : "1.5px solid #d1d5db",
                                                                background: selectedSlot === slot.time
                                                                    ? "#ccfbf1"
                                                                    : slot.available ? "white" : "#f3f4f6",
                                                                color: selectedSlot === slot.time
                                                                    ? "#134e4a"
                                                                    : slot.available ? "#374151" : "#9ca3af",
                                                                textDecoration: !slot.available ? "line-through" : "none",
                                                                transition: "all .1s",
                                                            }}
                                                        >
                                                            {slot.time}
                                                        </button>
                                                    ))}
                                                </div>
                                                {selectedSlot && (
                                                    <div style={{ marginTop: 4 }}>
                                                        <div style={{ fontSize: 12, fontWeight: 600, color: "#0f766e", marginBottom: 6 }}>
                                                            ✅ Selected: <strong>{selectedSlot}</strong> on {apptDate} — will be booked after registration
                                                        </div>
                                                        <input
                                                            value={apptReason}
                                                            onChange={e => setApptReason(e.target.value)}
                                                            placeholder="Reason / chief complaint (optional)"
                                                            style={{ width: "100%", padding: "7px 10px", border: "1px solid #99f6e4", borderRadius: 8, fontSize: 12, fontFamily: "inherit", outline: "none", boxSizing: "border-box", background: "white" }}
                                                        />
                                                    </div>
                                                )}
                                            </>
                                        )}

                                        {!apptSlotsLoading && apptDate && !apptSlotsClosed && apptSlots.length === 0 && (
                                            <div style={{ fontSize: 12, color: "#9ca3af" }}>No slots found for this date.</div>
                                        )}
                                        {!apptDate && (
                                            <div style={{ fontSize: 12, color: "#9ca3af" }}>👆 Pick a date above to see available time slots</div>
                                        )}
                                    </div>
                                )}
                            </div>


                            {/* ── Inline optional file upload ── */}
                            <div style={{ marginBottom: 16, border: "1.5px dashed #93c5fd", borderRadius: 12, padding: 14, background: "#f8fbff" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                                    <div>
                                        <div style={{ fontSize: 13, fontWeight: 700, color: "#1e3a5f" }}>📎 Attach Documents <span style={{ fontWeight: 400, color: "#9ca3af", fontSize: 12 }}>(optional)</span></div>
                                        <div style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>Lab reports, X-rays, prescriptions — uploaded automatically after registration</div>
                                    </div>
                                    <button type="button"
                                        onClick={() => regFileRef.current?.click()}
                                        style={{ padding: "6px 14px", borderRadius: 8, background: "#1e40af", color: "white", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit", whiteSpace: "nowrap" }}>
                                        + Add File
                                    </button>
                                    <input
                                        ref={regFileRef}
                                        type="file"
                                        multiple
                                        accept=".pdf,.jpg,.jpeg,.png,.webp,.txt"
                                        style={{ display: "none" }}
                                        onChange={e => {
                                            const picked = Array.from(e.target.files || []);
                                            setRegFiles(prev => [
                                                ...prev,
                                                ...picked.map(f => ({ file: f, type: "Lab Report", id: Math.random().toString(36).slice(2) }))
                                            ]);
                                            e.target.value = "";
                                        }}
                                    />
                                </div>

                                {regFiles.length === 0 ? (
                                    <div
                                        onClick={() => regFileRef.current?.click()}
                                        style={{ textAlign: "center", padding: "18px 12px", background: "white", borderRadius: 10, border: "1.5px dashed #d1d5db", cursor: "pointer", color: "#9ca3af", fontSize: 13 }}>
                                        📂 Click to add files (PDF, JPG, PNG) — supports multiple files
                                    </div>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                        {regFiles.map(item => (
                                            <div key={item.id} style={{ display: "flex", alignItems: "center", gap: 8, background: "white", border: "1px solid #e5e7eb", borderRadius: 8, padding: "6px 10px" }}>
                                                <span style={{ fontSize: 16 }}>📄</span>
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <div style={{ fontSize: 12, fontWeight: 700, color: "#1e3a5f", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.file.name}</div>
                                                    <div style={{ fontSize: 11, color: "#6b7280" }}>{(item.file.size / 1024).toFixed(0)} KB</div>
                                                </div>
                                                <select
                                                    value={item.type}
                                                    onChange={e => setRegFiles(prev => prev.map(r => r.id === item.id ? { ...r, type: e.target.value } : r))}
                                                    style={{ fontSize: 11, padding: "4px 8px", border: "1px solid #d1d5db", borderRadius: 6, fontFamily: "inherit", background: "#f9fafb", cursor: "pointer", maxWidth: 130 }}>
                                                    {["Lab Report", "X-Ray", "MRI / CT Scan", "Blood Test", "Urine Test", "ECG", "Prescription", "Discharge Summary", "Referral Letter", "Other"].map(t => <option key={t}>{t}</option>)}
                                                </select>
                                                <button type="button" onClick={() => setRegFiles(prev => prev.filter(r => r.id !== item.id))}
                                                    style={{ padding: "3px 8px", borderRadius: 6, background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>✕</button>
                                            </div>
                                        ))}
                                        <button type="button" onClick={() => regFileRef.current?.click()}
                                            style={{ alignSelf: "flex-start", padding: "4px 12px", borderRadius: 7, background: "#eff6ff", color: "#1e40af", border: "1px solid #bfdbfe", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit", marginTop: 2 }}>
                                            + Add More
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div style={{ marginBottom: 16, padding: "10px 14px", background: "#eff6ff", borderRadius: 10, fontSize: 14, fontWeight: 800, color: "#1e40af", border: "1.5px solid #bfdbfe" }}>
                                Next ID: {nextId()} <span style={{ fontSize: 12, fontWeight: 400, color: "#6b7280" }}>— auto-assigned on save</span>
                            </div>

                            <Button onClick={save} disabled={saving || regUploading} style={{ width: "100%", padding: 14, fontSize: 15 }}>
                                {saving ? "Registering…" : regUploading ? `⏳ Uploading ${regFiles.length} file(s)…` : regFiles.length > 0 ? `💾 Register & Upload ${regFiles.length} File(s)` : "💾 Register Patient"}
                            </Button>

                            {saved && creds && (
                                <div style={{ marginTop: 16, background: "#f0fdf4", border: "2px solid #22c55e", borderRadius: 14, overflow: "hidden" }}>
                                    <div style={{ background: "#16a34a", padding: "12px 16px", display: "flex", alignItems: "center", gap: 8 }}>
                                        <span style={{ fontSize: 20 }}>🎉</span>
                                        <div>
                                            <div style={{ color: "white", fontWeight: 800, fontSize: 15 }}>{saved.name} registered as {saved.id}</div>
                                            <div style={{ color: "#bbf7d0", fontSize: 12 }}>Login credentials auto-generated — share with patient</div>
                                        </div>
                                    </div>
                                    <div style={{ padding: 16 }}>
                                        <div style={{ fontSize: 12, fontWeight: 700, color: "#166534", marginBottom: 10, textTransform: "uppercase", letterSpacing: ".5px" }}>Patient Login Credentials</div>
                                        {[{ label: "Username (Patient ID)", val: creds.username, key: "u" }, { label: "Password", val: creds.password, key: "p" }].map(row => (
                                            <div key={row.key} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "white", border: "1px solid #bbf7d0", borderRadius: 10, padding: "10px 14px", marginBottom: 8 }}>
                                                <div>
                                                    <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600 }}>{row.label}</div>
                                                    <div style={{ fontWeight: 800, fontSize: 17, color: "#134e4a", fontFamily: "monospace", letterSpacing: 1 }}>{row.val}</div>
                                                </div>
                                                <button type="button" onClick={() => copyField(row.val, row.key)} style={{ padding: "6px 14px", borderRadius: 8, background: credCopied === row.key ? "#16a34a" : "#1e40af", color: "white", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>
                                                    {credCopied === row.key ? "✓ Copied!" : "Copy"}
                                                </button>
                                            </div>
                                        ))}
                                        <div style={{ fontSize: 12, color: "#854d0e", marginTop: 8, padding: "8px 12px", background: "#fef9c3", borderRadius: 8, border: "1px solid #fde68a" }}>
                                            ⚠️ Save these credentials now — the password cannot be retrieved later.
                                        </div>
                                        {/* Upload results summary */}
                                        {regUploadResults.length > 0 && (
                                            <div style={{ marginTop: 12, padding: "10px 14px", background: "#f0fdf4", border: "1px solid #86efac", borderRadius: 10 }}>
                                                <div style={{ fontSize: 12, fontWeight: 700, color: "#166534", marginBottom: 6 }}>📁 Document Upload Results</div>
                                                {regUploadResults.map((r, i) => (
                                                    <div key={i} style={{ fontSize: 12, color: r.status === "ok" ? "#166534" : "#991b1b", display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                                                        {r.status === "ok" ? "✅" : "❌"} {r.name}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        {/* Appointment booked confirmation */}
                                        {apptBooked && (
                                            <div style={{ marginTop: 12, padding: "10px 14px", background: "#f0fdfb", border: "1.5px solid #6ee7b7", borderRadius: 10 }}>
                                                <div style={{ fontSize: 12, fontWeight: 700, color: "#0f766e", marginBottom: 4 }}>📅 Appointment Booked!</div>
                                                <div style={{ fontSize: 12, color: "#134e4a" }}>
                                                    <strong>{apptBooked.slot}</strong> on <strong>{apptBooked.date}</strong> with <strong>{apptBooked.doctor}</strong>
                                                </div>
                                                <div style={{ fontSize: 11, color: "#6b7280", marginTop: 3 }}>Confirmation sent to the patient's email.</div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </Card>

                        {/* Preview */}
                        <Card style={{ background: "linear-gradient(135deg, #eff6ff, #f8fafc)", border: "2px dashed #93c5fd" }}>
                            <h3 style={{ margin: "0 0 16px", color: "#1e40af", fontWeight: 800 }}>📋 Preview</h3>
                            <div style={{ background: "white", borderRadius: 12, padding: 20 }}>
                                <div style={{ borderBottom: "2px solid #1e40af", paddingBottom: 12, marginBottom: 16 }}>
                                    <div style={{ fontWeight: 800, color: "#1e40af", fontSize: 18 }}>🏥 MediBridge</div>
                                    <div style={{ fontSize: 12, color: "#6b7280" }}>Patient Registration</div>
                                </div>
                                {[["ID", nextId()], ["Name", form.name || "—"], ["Age", form.age ? `${form.age} yrs` : "—"], ["Gender", form.gender], ["Blood Type", form.bloodType], ["Doctor", form.doctor || "—"], ["Date", new Date().toLocaleDateString()]]
                                    .map(([k, v]) => (
                                        <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", borderBottom: "1px solid #f1f5f9" }}>
                                            <span style={{ fontSize: 13, color: "#6b7280" }}>{k}</span>
                                            <span style={{ fontSize: 13, fontWeight: 600, color: "#1e3a5f" }}>{v}</span>
                                        </div>
                                    ))}
                            </div>
                            <div style={{ marginTop: 14, padding: 12, background: "#fef9c3", borderRadius: 10, fontSize: 13, color: "#854d0e" }}>
                                ⚠️ Risk score starts at 0 — Doctor runs AI Analysis after uploading lab reports.
                            </div>
                        </Card>
                    </div>
                )}

                {/* ── UPLOAD DOCUMENTS ── */}
                {section === "upload" && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }}>

                        {/* Upload Form */}
                        <Card>
                            <h2 style={{ margin: "0 0 6px", color: "#1e3a5f", fontWeight: 800, fontSize: 20 }}>📤 Upload Patient Documents</h2>
                            <p style={{ margin: "0 0 20px", color: "#6b7280", fontSize: 13 }}>
                                Upload lab reports, prescriptions, X-rays and other medical documents. OCR will automatically extract text for AI analysis.
                            </p>

                            {/* Patient selector */}
                            <div style={{ marginBottom: 16 }}>
                                <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Patient *</label>
                                <div style={{ display: "flex", gap: 8 }}>
                                    <select
                                        value={upPatientId}
                                        onChange={e => setUpPatientId(e.target.value)}
                                        style={{ flex: 1, padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", background: "white" }}>
                                        <option value="">— Select Patient —</option>
                                        {patients.map(p => (
                                            <option key={p.id} value={p.id}>{p.id} — {p.name}</option>
                                        ))}
                                    </select>
                                </div>
                                {upPatientId && (
                                    <div style={{ marginTop: 8, padding: "8px 12px", background: "#eff6ff", borderRadius: 8, fontSize: 13, color: "#1e40af", fontWeight: 600 }}>
                                        ✓ Selected: {patients.find(p => p.id === upPatientId)?.name || upPatientId}
                                    </div>
                                )}
                            </div>

                            <SelectField label="Document Type" value={upType} onChange={e => setUpType(e.target.value)} options={docTypes} />

                            <div style={{ marginBottom: 16 }}>
                                <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Notes (optional)</label>
                                <textarea value={upNotes} onChange={e => setUpNotes(e.target.value)}
                                    placeholder="Brief description of this document, e.g. 'CBC done on 20 Feb 2025 at City Lab'"
                                    rows={3}
                                    style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none", resize: "vertical", boxSizing: "border-box" }} />
                            </div>

                            {/* Drop zone */}
                            <div
                                onClick={() => upPatientId && fileRef.current?.click()}
                                style={{
                                    border: `2px dashed ${upPatientId ? "#3b82f6" : "#d1d5db"}`,
                                    borderRadius: 14, padding: "36px 24px", textAlign: "center",
                                    cursor: upPatientId ? "pointer" : "not-allowed",
                                    background: upPatientId ? "#eff6ff" : "#f9fafb",
                                    transition: "all .15s", marginBottom: 12,
                                }}
                                onMouseEnter={e => { if (upPatientId) e.currentTarget.style.background = "#dbeafe"; }}
                                onMouseLeave={e => { if (upPatientId) e.currentTarget.style.background = "#eff6ff"; }}>
                                <div style={{ fontSize: 44, marginBottom: 10 }}>
                                    {upLoading ? "⏳" : "📎"}
                                </div>
                                <div style={{ fontWeight: 700, color: upPatientId ? "#1e40af" : "#9ca3af", fontSize: 16 }}>
                                    {upLoading ? "Uploading & extracting text…" : upPatientId ? "Click to choose file" : "Select a patient first"}
                                </div>
                                <div style={{ color: "#6b7280", fontSize: 13, marginTop: 4 }}>
                                    Supports PDF, JPG, PNG, JPEG · Max 10 MB
                                </div>
                                <div style={{ color: "#3b82f6", fontSize: 12, marginTop: 6, fontWeight: 600 }}>
                                    🔍 OCR runs automatically on upload
                                </div>
                                <input
                                    ref={fileRef} type="file"
                                    accept=".pdf,.jpg,.jpeg,.png,.webp,.txt"
                                    style={{ display: "none" }}
                                    onChange={handleFileUpload}
                                />
                            </div>

                            {upError && (
                                <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 14px", color: "#991b1b", fontSize: 13, marginBottom: 12 }}>
                                    ⚠️ {upError}
                                </div>
                            )}

                            {upResult && (
                                <div style={{ background: "#dcfce7", border: "1px solid #86efac", borderRadius: 12, padding: 16, color: "#166534" }}>
                                    <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 6 }}>✅ Upload Successful!</div>
                                    <div style={{ fontSize: 13 }}>📄 {upResult.fileName}</div>
                                    <div style={{ fontSize: 13, marginTop: 4 }}>
                                        Patient: <strong>{upResult.patientName}</strong>
                                    </div>
                                    <div style={{ fontSize: 13, marginTop: 4 }}>
                                        OCR: {upResult.ocrStatus === "done"
                                            ? <span style={{ color: "#166534", fontWeight: 700 }}>✓ Text extracted ({upResult.ocrChars} chars) — ready for AI analysis</span>
                                            : <span style={{ color: "#854d0e" }}>⚠ Could not extract text (non-searchable file)</span>}
                                    </div>
                                    <button type="button" onClick={() => setUpResult(null)} style={{ marginTop: 10, padding: "6px 14px", borderRadius: 8, background: "#166534", color: "white", border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: "inherit" }}>
                                        Upload Another →
                                    </button>
                                </div>
                            )}
                        </Card>

                        {/* How it works */}
                        <div>
                            <Card style={{ marginBottom: 16, background: "linear-gradient(135deg, #eff6ff, #f0f9ff)", border: "1.5px dashed #93c5fd" }}>
                                <h3 style={{ margin: "0 0 16px", color: "#1e40af", fontWeight: 800 }}>📋 How It Works</h3>
                                {[
                                    { icon: "1️⃣", title: "Select Patient", desc: "Choose the patient from the dropdown" },
                                    { icon: "2️⃣", title: "Choose Document Type", desc: "Lab Report, X-Ray, Prescription, etc." },
                                    { icon: "3️⃣", title: "Upload File", desc: "PDF or image — OCR extracts all text automatically" },
                                    { icon: "4️⃣", title: "Doctor Runs AI", desc: "Doctor logs in, loads patient, clicks 'Run AI Analysis' — Groq reads all documents and computes risk score" },
                                ].map(s => (
                                    <div key={s.icon} style={{ display: "flex", gap: 12, marginBottom: 14, alignItems: "flex-start" }}>
                                        <span style={{ fontSize: 20, flexShrink: 0 }}>{s.icon}</span>
                                        <div>
                                            <div style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 14 }}>{s.title}</div>
                                            <div style={{ fontSize: 13, color: "#6b7280" }}>{s.desc}</div>
                                        </div>
                                    </div>
                                ))}
                            </Card>

                            {/* Recent uploads per-patient quick view */}
                            <Card>
                                <h3 style={{ margin: "0 0 14px", color: "#1e3a5f", fontWeight: 700, fontSize: 15 }}>📁 Documents by Patient</h3>
                                {patients.filter(p => p.uploadedFiles?.length > 0).length === 0 ? (
                                    <div style={{ textAlign: "center", padding: 24, color: "#9ca3af", fontSize: 14 }}>No documents uploaded yet</div>
                                ) : (
                                    patients.filter(p => p.uploadedFiles?.length > 0).map(p => (
                                        <div key={p.id} style={{ padding: "10px 14px", borderRadius: 10, border: "1px solid #e5e7eb", marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
                                            onClick={() => { setUpPatientId(p.id); }}>
                                            <div>
                                                <div style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 14 }}>{p.id} — {p.name}</div>
                                                <div style={{ fontSize: 12, color: "#6b7280" }}>{p.uploadedFiles.length} document(s) · {p.uploadedFiles.filter(f => f.ocrStatus === "done").length} OCR done</div>
                                            </div>
                                            <span style={{ fontSize: 20 }}>📁</span>
                                        </div>
                                    ))
                                )}
                            </Card>
                        </div>
                    </div>
                )}

                {/* ── PATIENT REGISTRY ── */}
                {section === "registry" && !selectedPatient && (
                    <Card>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
                            <h2 style={{ margin: 0, color: "#1e3a5f", fontWeight: 800 }}>👥 Patient Registry ({filtered.length})</h2>
                            <input placeholder="🔍 Search by name or ID…" value={search} onChange={e => setSearch(e.target.value)}
                                style={{ padding: "9px 16px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none", width: 260 }} />
                        </div>

                        {loading ? <Spinner color="#1e40af" /> : (
                            <>
                                {filtered.map(p => {
                                    const { icon, bg, text } = riskBadge(p.riskLevel);
                                    return (
                                        <div key={p.id}
                                            onClick={() => setSelectedPatient(p)}
                                            style={{
                                                padding: 16, borderRadius: 12, border: "1px solid #e5e7eb",
                                                marginBottom: 10, background: "#fafafa", cursor: "pointer", transition: "all .15s"
                                            }}
                                            onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,.08)"; e.currentTarget.style.borderColor = "#1e40af"; }}
                                            onMouseLeave={e => { e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.borderColor = "#e5e7eb"; }}>
                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                                                    <div style={{ width: 44, height: 44, borderRadius: 12, background: "#1e40af", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 800, fontSize: 13 }}>{p.id}</div>
                                                    <div>
                                                        <div style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 16 }}>{p.name}</div>
                                                        <div style={{ fontSize: 13, color: "#6b7280" }}>Age {p.age} · {p.gender} · {p.bloodType || "—"}{p.doctor ? ` · ${p.doctor}` : ""}</div>
                                                        <div style={{ fontSize: 12, color: "#9ca3af" }}>{p.diagnosis} · 📁 {p.uploadedFiles?.length || 0} docs · 💊 {p.medications?.length || 0} meds</div>
                                                    </div>
                                                </div>
                                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                                    <span style={{ background: bg, color: text, padding: "4px 12px", borderRadius: 999, fontSize: 13, fontWeight: 700 }}>
                                                        {icon} {p.riskLevel} ({p.riskScore})
                                                    </span>
                                                    <span style={{ fontSize: 12, color: "#1e40af", fontWeight: 600 }}>View Details →</span>
                                                    <button type="button"
                                                        onClick={e => { e.stopPropagation(); handleDeletePatient(p.id, p.name); }}
                                                        style={{ padding: "4px 10px", borderRadius: 7, background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>
                                                        🗑 Delete
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                                {filtered.length === 0 && (
                                    <div style={{ textAlign: "center", padding: 40, color: "#9ca3af" }}>
                                        <div style={{ fontSize: 40, marginBottom: 8 }}>🔍</div>
                                        <div>No patients found matching "{search}"</div>
                                    </div>
                                )}
                            </>
                        )}
                    </Card>
                )}

                {/* ── PATIENT DETAIL VIEW ── */}
                {section === "registry" && selectedPatient && (
                    <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                            <button type="button" onClick={() => setSelectedPatient(null)}
                                style={{ padding: "8px 18px", borderRadius: 10, background: "white", color: "#1e40af", border: "1.5px solid #1e40af", cursor: "pointer", fontWeight: 700, fontSize: 14, fontFamily: "inherit" }}>
                                ← Back to Registry
                            </button>
                            <button type="button" onClick={() => handleDeletePatient(selectedPatient.id, selectedPatient.name)}
                                style={{ padding: "8px 18px", borderRadius: 10, background: "#fef2f2", color: "#991b1b", border: "1.5px solid #fecaca", cursor: "pointer", fontWeight: 700, fontSize: 14, fontFamily: "inherit" }}>
                                🗑 Delete Patient
                            </button>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>

                            {/* Demographics */}
                            <Card>
                                <h3 style={{ margin: "0 0 16px", color: "#1e3a5f", fontWeight: 800 }}>👤 Patient Profile</h3>
                                <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "8px 16px", fontSize: 14 }}>
                                    {[["ID", selectedPatient.id], ["Name", selectedPatient.name], ["Age", selectedPatient.age + " yrs"], ["Gender", selectedPatient.gender], ["Blood Type", selectedPatient.bloodType || "—"], ["Phone", selectedPatient.phone || "—"], ["Email", selectedPatient.email || "—"], ["Doctor", selectedPatient.doctor || "Unassigned"], ["Last Visit", selectedPatient.lastVisit || "—"], ["Next Appt", selectedPatient.nextAppointment || "—"], ["Diagnosis", selectedPatient.diagnosis], ["Risk", `${selectedPatient.riskLevel} (${selectedPatient.riskScore})`]].map(([k, v], ki) => (
                                        <>
                                            <span key={ki + "k"} style={{ fontWeight: 700, color: "#6b7280", whiteSpace: "nowrap" }}>{k}:</span>
                                            <span key={ki + "v"} style={{ color: "#1e3a5f" }}>{v}</span>
                                        </>
                                    ))}
                                </div>
                            </Card>

                            {/* Credentials */}
                            <Card style={{ background: "linear-gradient(135deg, #f0fdf4, #ecfdf5)", border: "1.5px solid #86efac" }}>
                                <h3 style={{ margin: "0 0 16px", color: "#166534", fontWeight: 800 }}>🔐 Patient Login Credentials</h3>
                                {[{ label: "Username (Patient ID)", val: selectedPatient.id }, { label: "Password format", val: `${selectedPatient.name.split(" ")[0].slice(0, 3)}@${selectedPatient.id}` }].map((row, i) => (
                                    <div key={i} style={{ background: "white", border: "1px solid #bbf7d0", borderRadius: 10, padding: "12px 14px", marginBottom: 10 }}>
                                        <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, marginBottom: 4 }}>{row.label}</div>
                                        <div style={{ fontWeight: 800, fontSize: 18, color: "#134e4a", fontFamily: "monospace", letterSpacing: 1 }}>{row.val}</div>
                                    </div>
                                ))}
                                <div style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>Patient logs in at the Patient Portal using these credentials.</div>
                                <button type="button" onClick={() => { setUpPatientId(selectedPatient.id); setSection("upload"); setSelectedPatient(null); }}
                                    style={{ marginTop: 12, width: "100%", padding: 10, borderRadius: 10, background: "#1e40af", color: "white", border: "none", cursor: "pointer", fontWeight: 700, fontSize: 14, fontFamily: "inherit" }}>
                                    📤 Upload Documents for {selectedPatient.id}
                                </button>
                            </Card>

                            {/* Doctor Prescriptions */}
                            <Card>
                                <h3 style={{ margin: "0 0 16px", color: "#1e3a5f", fontWeight: 800 }}>💊 Prescriptions (from Doctor)</h3>
                                {!selectedPatient.medications || selectedPatient.medications.length === 0 ? (
                                    <div style={{ textAlign: "center", padding: 24, color: "#9ca3af" }}>
                                        <div style={{ fontSize: 32, marginBottom: 6 }}>💊</div>
                                        No prescriptions yet — doctor will add after consultation
                                    </div>
                                ) : selectedPatient.medications.map((m, i) => (
                                    <div key={i} style={{ padding: "10px 14px", borderRadius: 10, border: "1px solid #e5e7eb", marginBottom: 8, background: "#f8fafc" }}>
                                        <div style={{ fontWeight: 700, color: "#1e3a5f" }}>{m.name} {m.dose && `— ${m.dose}`}</div>
                                        <div style={{ fontSize: 13, color: "#6b7280" }}>{m.freq}{m.notes ? ` · ${m.notes}` : ""}</div>
                                        <div style={{ fontSize: 12, color: "#9ca3af" }}>Prescribed: {m.prescribed}</div>
                                    </div>
                                ))}
                            </Card>

                            {/* Uploaded Documents */}
                            <Card>
                                <h3 style={{ margin: "0 0 16px", color: "#1e3a5f", fontWeight: 800 }}>📁 Uploaded Documents</h3>
                                {!selectedPatient.uploadedFiles || selectedPatient.uploadedFiles.length === 0 ? (
                                    <div style={{ textAlign: "center", padding: 24, color: "#9ca3af" }}>
                                        <div style={{ fontSize: 32, marginBottom: 6 }}>📁</div>
                                        No documents uploaded yet
                                    </div>
                                ) : selectedPatient.uploadedFiles.map((f, i) => (
                                    <div key={i} style={{ padding: "10px 14px", borderRadius: 10, border: "1px solid #e5e7eb", marginBottom: 8, background: "#f8fafc" }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                            <span style={{ fontSize: 20 }}>📄</span>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 14 }}>{f.name}</div>
                                                <div style={{ fontSize: 12, color: "#6b7280" }}>{f.type} · {f.date} · {f.size}</div>
                                            </div>
                                            <span style={{ padding: "3px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700, background: f.ocrStatus === "done" ? "#dcfce7" : "#f3f4f6", color: f.ocrStatus === "done" ? "#166534" : "#6b7280" }}>
                                                {f.ocrStatus === "done" ? "✓ OCR" : "Uploaded"}
                                            </span>
                                            <button
                                                onClick={() => window.open(`http://localhost:5000/uploads/${f.storedPath}`, '_blank')}
                                                style={{ padding: "4px 12px", borderRadius: 6, background: "#3b82f6", color: "white", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit" }}
                                                title="View document"
                                            >
                                                👁️ View
                                            </button>
                                            <button
                                                onClick={() => handleDeleteFile(selectedPatient.id, i, f.name)}
                                                style={{ padding: "4px 12px", borderRadius: 6, background: "#ef4444", color: "white", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit" }}
                                                title="Delete document"
                                            >
                                                🗑️ Delete
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </Card>

                            {/* Doctor Notes */}
                            {selectedPatient.reports?.length > 0 && (
                                <Card style={{ gridColumn: "1 / -1" }}>
                                    <h3 style={{ margin: "0 0 16px", color: "#1e3a5f", fontWeight: 800 }}>📋 Doctor Clinical Notes</h3>
                                    {selectedPatient.reports.map((r, i) => (
                                        <div key={i} style={{ padding: "12px 14px", borderRadius: 10, border: "1px solid #e5e7eb", marginBottom: 8, background: "#f8fafc" }}>
                                            <div style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 14 }}>{r.type}</div>
                                            <div style={{ fontSize: 14, color: "#374151", marginTop: 4, lineHeight: 1.6 }}>{r.summary}</div>
                                            <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 4 }}>Dr. {r.doctor} · {r.date}</div>
                                        </div>
                                    ))}
                                </Card>
                            )}
                        </div>
                    </div>
                )}

                {/* ── DOCTORS ── */}
                {section === "doctors" && !selectedDoctor && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }}>

                        {/* Add Doctor form */}
                        <Card>
                            <h2 style={{ margin: "0 0 20px", color: "#1e3a5f", fontWeight: 800, fontSize: 20 }}>👨‍⚕️ Add New Doctor</h2>

                            {docError && <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, padding: "8px 12px", color: "#991b1b", fontSize: 13, marginBottom: 12 }}>⚠️ {docError}</div>}
                            {docSuccess && <div style={{ background: "#dcfce7", border: "1px solid #86efac", borderRadius: 8, padding: "8px 12px", color: "#166534", fontSize: 13, marginBottom: 12 }}>{docSuccess}</div>}

                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>

                                <div style={{ gridColumn: "1/-1" }}>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Full Name * <span style={{ color: "#9ca3af", fontWeight: 400 }}>("Dr." auto-added)</span></label>
                                    <input value={docForm.name} onChange={e => setDocForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Arjun Mehta"
                                        style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
                                </div>

                                <div style={{ gridColumn: "1/-1" }}>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Department *</label>
                                    <select value={docForm.department} onChange={e => setDocForm(f => ({ ...f, department: e.target.value }))}
                                        style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit" }}>
                                        <option value="">-- Select Department --</option>
                                        {DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
                                    </select>
                                </div>

                                <div>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Specialization</label>
                                    <input value={docForm.specialization} onChange={e => setDocForm(f => ({ ...f, specialization: e.target.value }))} placeholder="e.g. Interventional Cardiology"
                                        style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
                                </div>

                                <div>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Qualification</label>
                                    <input value={docForm.qualification} onChange={e => setDocForm(f => ({ ...f, qualification: e.target.value }))} placeholder="e.g. MBBS, MD, DM"
                                        style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
                                </div>

                                <div>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Experience (years)</label>
                                    <input type="number" value={docForm.experience} onChange={e => setDocForm(f => ({ ...f, experience: e.target.value }))} placeholder="e.g. 12"
                                        style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
                                </div>

                                <div>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Email</label>
                                    <input type="email" value={docForm.email} onChange={e => setDocForm(f => ({ ...f, email: e.target.value }))} placeholder="doctor@hospital.com"
                                        style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
                                </div>

                                <div>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Phone</label>
                                    <input value={docForm.phone} onChange={e => setDocForm(f => ({ ...f, phone: e.target.value }))} placeholder="+91 98765 43210"
                                        style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
                                </div>

                                <div style={{ gridColumn: "1/-1" }}>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Bio / About</label>
                                    <textarea value={docForm.bio} onChange={e => setDocForm(f => ({ ...f, bio: e.target.value }))} rows={3} placeholder="Brief background, areas of expertise…"
                                        style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none", resize: "vertical", boxSizing: "border-box" }} />
                                </div>
                            </div>

                            <button type="button" onClick={saveDoctor} disabled={docSaving || !docForm.name.trim() || !docForm.department}
                                style={{ marginTop: 16, width: "100%", padding: 14, borderRadius: 12, background: docSaving || !docForm.name.trim() || !docForm.department ? "#9ca3af" : "#1e40af", color: "white", border: "none", cursor: docSaving || !docForm.name.trim() || !docForm.department ? "default" : "pointer", fontSize: 15, fontWeight: 700, fontFamily: "inherit" }}>
                                {docSaving ? "⏳ Adding Doctor…" : "👨‍⚕️ Add Doctor"}
                            </button>

                            {/* ── Credentials card — shown right after doctor is created ── */}
                            {docCreds && (
                                <div style={{ marginTop: 20, background: "#f0fdfb", border: "2px solid #0f766e", borderRadius: 14, padding: 18 }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                                        <div style={{ fontWeight: 800, color: "#134e4a", fontSize: 15 }}>🔑 Login Credentials</div>
                                        <button type="button" onClick={() => setDocCreds(null)} style={{ border: "none", background: "none", cursor: "pointer", color: "#6b7280", fontSize: 18, lineHeight: 1 }}>✕</button>
                                    </div>
                                    <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 12 }}>Share these with the doctor. Password is set — they can log in immediately.</div>
                                    {[["Username", docCreds.username, "doc_user"], ["Password", docCreds.password, "doc_pass"]].map(([label, val, key]) => (
                                        <div key={key} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                                            <div style={{ width: 80, fontSize: 12, fontWeight: 700, color: "#374151", flexShrink: 0 }}>{label}</div>
                                            <div style={{ flex: 1, fontFamily: "monospace", fontSize: 14, fontWeight: 700, background: "white", border: "1.5px solid #99f6e4", borderRadius: 8, padding: "8px 12px", color: "#134e4a", wordBreak: "break-all" }}>{val}</div>
                                            <button type="button" onClick={() => { navigator.clipboard?.writeText(val); setDocCredsCopied(key); setTimeout(() => setDocCredsCopied(""), 2000); }}
                                                style={{ padding: "7px 12px", borderRadius: 8, background: docCredsCopied === key ? "#dcfce7" : "#eff6ff", color: docCredsCopied === key ? "#166534" : "#1e40af", border: `1px solid ${docCredsCopied === key ? "#86efac" : "#bfdbfe"}`, cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit", flexShrink: 0 }}>
                                                {docCredsCopied === key ? "✓ Copied" : "Copy"}
                                            </button>
                                        </div>
                                    ))}
                                    <div style={{ fontSize: 12, color: "#0f766e", fontWeight: 600, marginTop: 4 }}>⚠️ Note: Password won't be shown again. Save it now.</div>
                                </div>
                            )}
                        </Card>

                        {/* Doctors list */}
                        <Card>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                                <h2 style={{ margin: 0, color: "#1e3a5f", fontWeight: 800, fontSize: 20 }}>📋 Doctor Directory</h2>
                                <button type="button" onClick={fetchDoctors} style={{ padding: "6px 14px", borderRadius: 8, background: "#eff6ff", color: "#1e40af", border: "1px solid #bfdbfe", cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: "inherit" }}>🔄 Refresh</button>
                            </div>

                            {docLoading && <div style={{ textAlign: "center", padding: 24 }}><Spinner color="#1e40af" /></div>}

                            {!docLoading && doctors.length === 0 && (
                                <div style={{ textAlign: "center", padding: "40px 20px" }}>
                                    <div style={{ fontSize: 48, marginBottom: 12 }}>👨‍⚕️</div>
                                    <div style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 16 }}>No doctors added yet</div>
                                    <div style={{ color: "#6b7280", fontSize: 13, marginTop: 6 }}>Add your first doctor using the form on the left</div>
                                </div>
                            )}

                            {!docLoading && doctors.map(doc => (
                                <div key={doc._id} style={{ padding: 14, borderRadius: 12, border: `1.5px solid ${doc.isActive ? "#bfdbfe" : "#e5e7eb"}`, marginBottom: 10, background: doc.isActive ? "#eff6ff" : "#f9fafb", opacity: doc.isActive ? 1 : 0.7 }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                                        <div style={{ flex: 1, cursor: "pointer" }} onClick={() => openDoctorDetail(doc)}>
                                            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }}>
                                                <div style={{ fontWeight: 800, color: "#1e3a5f", fontSize: 15 }}>{doc.name}</div>
                                                <span style={{ padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 700, background: doc.isActive ? "#dcfce7" : "#fee2e2", color: doc.isActive ? "#166534" : "#991b1b" }}>
                                                    {doc.isActive ? "ACTIVE" : "INACTIVE"}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: 13, color: "#1e40af", fontWeight: 600 }}>{doc.department}</div>
                                            {doc.specialization && <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>{doc.specialization}</div>}
                                            <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 4, display: "flex", gap: 12 }}>
                                                {doc.qualification && <span>🎓 {doc.qualification}</span>}
                                                {doc.experience > 0 && <span>⏱ {doc.experience} yrs</span>}
                                                {doc.email && <span>📧 {doc.email}</span>}
                                            </div>
                                            <div style={{ marginTop: 6, fontSize: 12, color: "#1e40af", fontWeight: 700 }}>📅 View Appointments →</div>
                                        </div>
                                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                            <button type="button" onClick={() => handleToggleDoctor(doc._id)}
                                                style={{ padding: "5px 12px", borderRadius: 8, background: doc.isActive ? "#fef9c3" : "#dcfce7", color: doc.isActive ? "#854d0e" : "#166534", border: `1px solid ${doc.isActive ? "#fde68a" : "#86efac"}`, cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit", whiteSpace: "nowrap" }}>
                                                {doc.isActive ? "⏸ Deactivate" : "▶ Activate"}
                                            </button>
                                            <button type="button" onClick={() => handleDeleteDoctor(doc._id, doc.name)}
                                                style={{ padding: "5px 12px", borderRadius: 8, background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>
                                                🗑 Delete
                                            </button>
                                        </div>
                                    </div>
                                    {doc.bio && <div style={{ marginTop: 8, fontSize: 12, color: "#6b7280", fontStyle: "italic", borderTop: "1px solid #e5e7eb", paddingTop: 6 }}>{doc.bio}</div>}

                                    {/* ── Credentials toggle ── */}
                                    {(() => {
                                        const username = `dr.${doc.name.replace(/^Dr\.\s*/i, "").split(" ")[0].toLowerCase()}`;
                                        const password = `Doc@${doc.doctorId}`;
                                        const isOpen = credExpandedId === doc._id;
                                        return (
                                            <div style={{ borderTop: "1px solid #e5e7eb", marginTop: 8, paddingTop: 8 }}>
                                                <button type="button"
                                                    onClick={() => setCredExpandedId(isOpen ? null : doc._id)}
                                                    style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", cursor: "pointer", fontSize: 12, fontWeight: 700, color: isOpen ? "#991b1b" : "#1e40af", fontFamily: "inherit", padding: 0 }}>
                                                    {isOpen ? "🔒 Hide Credentials" : "🔑 View ID & Password"}
                                                </button>
                                                {isOpen && (
                                                    <div style={{ marginTop: 10, background: "#f0fdf4", border: "1.5px solid #86efac", borderRadius: 12, padding: 14 }}>
                                                        <div style={{ fontSize: 11, fontWeight: 800, color: "#166534", marginBottom: 10, textTransform: "uppercase", letterSpacing: ".4px" }}>Doctor Login Credentials</div>
                                                        {[["Username", username, doc._id + "u"], ["Password", password, doc._id + "p"]].map(([label, val, copyKey]) => (
                                                            <div key={copyKey} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                                                                <div style={{ width: 70, fontSize: 11, fontWeight: 700, color: "#6b7280", flexShrink: 0 }}>{label}</div>
                                                                <div style={{ flex: 1, fontFamily: "monospace", fontSize: 13, fontWeight: 800, background: "white", border: "1px solid #bbf7d0", borderRadius: 8, padding: "7px 10px", color: "#134e4a", wordBreak: "break-all" }}>{val}</div>
                                                                <button type="button"
                                                                    onClick={() => { navigator.clipboard?.writeText(val); setCredCopyKey(copyKey); setTimeout(() => setCredCopyKey(""), 1800); }}
                                                                    style={{ padding: "5px 10px", borderRadius: 7, background: credCopyKey === copyKey ? "#dcfce7" : "#eff6ff", color: credCopyKey === copyKey ? "#166534" : "#1e40af", border: `1px solid ${credCopyKey === copyKey ? "#86efac" : "#bfdbfe"}`, cursor: "pointer", fontSize: 11, fontWeight: 700, fontFamily: "inherit", flexShrink: 0 }}>
                                                                    {credCopyKey === copyKey ? "✓" : "Copy"}
                                                                </button>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })()}
                                </div>
                            ))}
                        </Card>
                    </div>
                )}

                {/* ── DOCTOR DETAIL / APPOINTMENTS VIEW ── */}
                {section === "doctors" && selectedDoctor && (
                    <div>
                        <button type="button" onClick={() => setSelectedDoctor(null)}
                            style={{ marginBottom: 16, padding: "8px 18px", borderRadius: 10, background: "white", color: "#1e40af", border: "1.5px solid #1e40af", cursor: "pointer", fontWeight: 700, fontSize: 14, fontFamily: "inherit" }}>
                            ← Back to Doctors
                        </button>

                        {/* Doctor header card */}
                        <Card style={{ marginBottom: 20, background: "linear-gradient(135deg, #1e3a5f 0%, #1e40af 100%)", border: "none" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
                                <div>
                                    <div style={{ color: "#93c5fd", fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                                        {selectedDoctor.department}{selectedDoctor.specialization ? ` · ${selectedDoctor.specialization}` : ""}
                                    </div>
                                    <h2 style={{ color: "white", margin: "0 0 4px", fontSize: 24, fontWeight: 800 }}>{selectedDoctor.name}</h2>
                                    <div style={{ color: "#bfdbfe", fontSize: 14 }}>
                                        {selectedDoctor.qualification && `${selectedDoctor.qualification}`}
                                        {selectedDoctor.experience > 0 && ` · ${selectedDoctor.experience} yrs experience`}
                                    </div>
                                    {selectedDoctor.email && <div style={{ color: "#93c5fd", fontSize: 13, marginTop: 4 }}>📧 {selectedDoctor.email}</div>}
                                </div>
                                <span style={{ padding: "6px 18px", borderRadius: 999, fontSize: 13, fontWeight: 700, background: selectedDoctor.isActive ? "#dcfce7" : "#fee2e2", color: selectedDoctor.isActive ? "#166534" : "#991b1b" }}>
                                    {selectedDoctor.isActive ? "✓ ACTIVE" : "✕ INACTIVE"}
                                </span>
                            </div>
                        </Card>

                        {/* Appointments card */}
                        <Card>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
                                <div>
                                    <h3 style={{ margin: "0 0 4px", color: "#1e3a5f", fontWeight: 800, fontSize: 20 }}>📅 Appointments for {selectedDoctor.name}</h3>
                                    <p style={{ margin: 0, color: "#6b7280", fontSize: 13 }}>Filter by date or view all. Each patient's ID, name, date and time is shown.</p>
                                </div>
                                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                                    <input type="date" value={docApptDate} onChange={e => setDocApptDate(e.target.value)}
                                        style={{ padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none" }} />
                                    <button type="button" onClick={() => fetchDocAppts(selectedDoctor.name, docApptDate)}
                                        style={{ padding: "10px 18px", borderRadius: 10, background: "#1e40af", color: "white", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>
                                        Filter →
                                    </button>
                                    <button type="button" onClick={() => { setDocApptDate(""); fetchDocAppts(selectedDoctor.name, ""); }}
                                        style={{ padding: "10px 14px", borderRadius: 10, background: "#eff6ff", color: "#1e40af", border: "1.5px solid #bfdbfe", cursor: "pointer", fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>
                                        All
                                    </button>
                                </div>
                            </div>

                            {docApptLoading && <div style={{ textAlign: "center", padding: 28 }}><Spinner color="#1e40af" /></div>}

                            {!docApptLoading && docApptLoaded && docAppts.length === 0 && (
                                <div style={{ textAlign: "center", padding: 40, background: "#f8fafc", borderRadius: 14 }}>
                                    <div style={{ fontSize: 36, marginBottom: 8 }}>✅</div>
                                    <div style={{ color: "#6b7280" }}>No appointments found for the selected period.</div>
                                </div>
                            )}

                            {!docApptLoading && docApptLoaded && docAppts.length > 0 && (
                                <div>
                                    {/* Summary badges */}
                                    <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
                                        {[
                                            { label: "Total", val: docAppts.length, bg: "#eff6ff", color: "#1e40af" },
                                            { label: "Pending", val: docAppts.filter(a => a.status === "booked").length, bg: "#dbeafe", color: "#1e40af" },
                                            { label: "Completed", val: docAppts.filter(a => a.status === "completed").length, bg: "#dcfce7", color: "#166534" },
                                            { label: "Cancelled", val: docAppts.filter(a => a.status === "cancelled").length, bg: "#fee2e2", color: "#991b1b" },
                                        ].map(s => (
                                            <span key={s.label} style={{ padding: "4px 14px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: s.bg, color: s.color }}>
                                                {s.label}: {s.val}
                                            </span>
                                        ))}
                                    </div>

                                    {/* Table header */}
                                    <div style={{ display: "grid", gridTemplateColumns: "100px 1fr 110px 110px 90px", gap: 8, padding: "8px 14px", background: "#eff6ff", borderRadius: 10, marginBottom: 6, fontSize: 11, fontWeight: 800, color: "#6b7280", textTransform: "uppercase", letterSpacing: ".4px" }}>
                                        <div>Time</div>
                                        <div>Patient Name</div>
                                        <div>Patient ID</div>
                                        <div>Date</div>
                                        <div>Status</div>
                                    </div>

                                    {docAppts.map(appt => {
                                        const sc = {
                                            booked: { bg: "#dbeafe", color: "#1e40af" },
                                            completed: { bg: "#dcfce7", color: "#166534" },
                                            cancelled: { bg: "#fee2e2", color: "#991b1b" },
                                        }[appt.status] || { bg: "#f3f4f6", color: "#6b7280" };
                                        return (
                                            <div key={appt._id} style={{
                                                display: "grid", gridTemplateColumns: "100px 1fr 110px 110px 90px",
                                                gap: 8, padding: "12px 14px", borderRadius: 12,
                                                border: "1px solid #e5e7eb",
                                                background: appt.status === "cancelled" ? "#fafafa" : "white",
                                                marginBottom: 6, alignItems: "center",
                                                opacity: appt.status === "cancelled" ? 0.6 : 1,
                                            }}>
                                                {/* Time */}
                                                <div style={{ fontWeight: 800, fontSize: 13, color: appt.status === "booked" ? "#1e40af" : "#6b7280" }}>
                                                    {appt.timeSlot}
                                                </div>
                                                {/* Name + reason */}
                                                <div>
                                                    <div style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 14 }}>{appt.patientName}</div>
                                                    {appt.reason && <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 1 }}>📋 {appt.reason}</div>}
                                                    <div style={{ fontSize: 10, color: "#d1d5db", marginTop: 1 }}>{appt.appointmentId}</div>
                                                </div>
                                                {/* Patient ID */}
                                                <div style={{ fontFamily: "monospace", fontWeight: 800, fontSize: 13, color: appt.patientId ? "#1e40af" : "#9ca3af" }}>
                                                    {appt.patientId || "—"}
                                                </div>
                                                {/* Date */}
                                                <div style={{ fontSize: 13, color: "#374151" }}>{appt.date}</div>
                                                {/* Status badge */}
                                                <span style={{ padding: "3px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700, background: sc.bg, color: sc.color, justifySelf: "start" }}>
                                                    {appt.status.toUpperCase()}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </Card>
                    </div>
                )}

            </div>
        </div>
    );
}
