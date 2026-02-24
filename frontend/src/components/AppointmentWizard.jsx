import { useState, useEffect } from "react";
import { getSlots, bookAppointment, getDoctors } from "../api";

// ── Reusable booking wizard ────────────────────────────────────────────────────
// Props:
//   prefill   — { name, email, phone, age, gender } for existing patients
//   patientId — existing patient ID (or null for new)
//   onSuccess(result) — called after successful booking
//   onCancel() — back button handler
export function AppointmentWizard({ prefill = {}, patientId = null, onSuccess, onCancel }) {
    const [step, setStep] = useState(1); // 1=details, 2=doctor+date, 3=slot, 4=confirm

    // Step 1 — patient details
    const [name, setName] = useState(prefill.name || "");
    const [email, setEmail] = useState(prefill.email || "");
    const [phone, setPhone] = useState(prefill.phone || "");
    const [age, setAge] = useState(prefill.age || "");
    const [gender, setGender] = useState(prefill.gender || "Male");
    const [reason, setReason] = useState("");

    // Step 2 — doctor + date
    const [doctors, setDoctors] = useState([]);
    const [doctorsLoading, setDoctorsLoading] = useState(false);
    const [doctor, setDoctor] = useState(null);
    const [date, setDate] = useState("");

    // Step 3 — slot
    const [slots, setSlots] = useState([]);
    const [slotsLoading, setSlotsLoading] = useState(false);
    const [closedTue, setClosedTue] = useState(false);
    const [selectedSlot, setSelectedSlot] = useState("");

    // Step 4
    const [booking, setBooking] = useState(false);
    const [error, setError] = useState("");

    // Load doctors from DB once (on step 2)
    useEffect(() => {
        if (step !== 2 || doctors.length > 0) return;
        setDoctorsLoading(true);
        getDoctors()
            .then(list => { setDoctors(list); if (list.length > 0) setDoctor(list[0]); })
            .catch(() => setError("Failed to load doctors. Please try again."))
            .finally(() => setDoctorsLoading(false));
    }, [step]);

    // Load slots when doctor/date changes (on step 3)
    useEffect(() => {
        if (step !== 3 || !doctor || !date) return;
        setSlotsLoading(true); setSlots([]); setSelectedSlot(""); setClosedTue(false); setError("");
        getSlots(doctor.name, date)
            .then(d => {
                if (d.closedTuesday) { setClosedTue(true); return; }
                setSlots(d.slots || []);
            })
            .catch(() => setError("Could not load slots. Please try again."))
            .finally(() => setSlotsLoading(false));
    }, [step, doctor, date]);

    const todayStr = new Date().toISOString().split("T")[0];
    const inputStyle = { width: "100%", padding: "11px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 14, outline: "none", fontFamily: "inherit", boxSizing: "border-box" };
    const labelStyle = { fontSize: 12, fontWeight: 700, color: "#374151", display: "block", marginBottom: 4 };

    const morningSlots = slots.filter(s => s.time.endsWith("AM") || s.time.startsWith("12:"));
    const eveningSlots = slots.filter(s => s.time.endsWith("PM") && !s.time.startsWith("12:"));

    const handleBook = async () => {
        setBooking(true); setError("");
        try {
            const result = await bookAppointment({
                patientId: patientId || undefined,
                patientName: name, patientEmail: email,
                patientPhone: phone, patientAge: age, patientGender: gender,
                doctorName: doctor.name, department: doctor.department,
                date, timeSlot: selectedSlot, reason,
                isNewPatient: !patientId,
            });
            onSuccess(result);
        } catch (err) {
            setError(err?.response?.data?.error || "Booking failed. Please try again.");
        } finally { setBooking(false); }
    };

    // Group doctors by department for display
    const byDept = doctors.reduce((acc, d) => {
        if (!acc[d.department]) acc[d.department] = [];
        acc[d.department].push(d);
        return acc;
    }, {});

    return (
        <div>
            {/* Progress bar */}
            <div style={{ display: "flex", gap: 0, marginBottom: 28 }}>
                {["Your Details", "Doctor & Date", "Time Slot", "Confirm"].map((label, i) => (
                    <div key={i} style={{ flex: 1, textAlign: "center" }}>
                        <div style={{ height: 4, background: step >= i + 1 ? "#0f766e" : "#e5e7eb", borderRadius: i === 0 ? "4px 0 0 4px" : i === 3 ? "0 4px 4px 0" : 0 }} />
                        <div style={{ fontSize: 11, marginTop: 6, fontWeight: step === i + 1 ? 800 : 500, color: step === i + 1 ? "#0f766e" : "#9ca3af" }}>{label}</div>
                    </div>
                ))}
            </div>

            {error && <div style={{ background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: 10, padding: "10px 14px", color: "#991b1b", fontSize: 13, marginBottom: 16 }}>⚠️ {error}</div>}

            {/* ── STEP 1: Details ── */}
            {step === 1 && (
                <div>
                    <h3 style={{ margin: "0 0 20px", color: "#134e4a", fontWeight: 800 }}>👤 Your Details</h3>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                        <div style={{ gridColumn: "1/-1" }}>
                            <label style={labelStyle}>Full Name *</label>
                            <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Rahul Sharma" style={inputStyle} disabled={!!prefill.name} />
                        </div>
                        <div>
                            <label style={labelStyle}>Email *</label>
                            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" style={inputStyle} />
                        </div>
                        <div>
                            <label style={labelStyle}>Phone</label>
                            <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91 98765 43210" style={inputStyle} />
                        </div>
                        <div>
                            <label style={labelStyle}>Age *</label>
                            <input type="number" value={age} onChange={e => setAge(e.target.value)} placeholder="e.g. 32" style={inputStyle} disabled={!!prefill.age} />
                        </div>
                        <div>
                            <label style={labelStyle}>Gender</label>
                            <select value={gender} onChange={e => setGender(e.target.value)} style={inputStyle}>
                                {["Male", "Female", "Other"].map(g => <option key={g}>{g}</option>)}
                            </select>
                        </div>
                        <div style={{ gridColumn: "1/-1" }}>
                            <label style={labelStyle}>Reason for Visit / Symptoms</label>
                            <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} placeholder="Describe your symptoms or reason…" style={{ ...inputStyle, resize: "vertical" }} />
                        </div>
                    </div>
                    <button type="button" disabled={!name || !email || !age} onClick={() => { setError(""); setStep(2); }}
                        style={{ marginTop: 20, width: "100%", padding: 14, borderRadius: 12, background: !name || !email || !age ? "#e5e7eb" : "#0f766e", color: !name || !email || !age ? "#9ca3af" : "white", border: "none", cursor: !name || !email || !age ? "default" : "pointer", fontSize: 15, fontWeight: 700, fontFamily: "inherit" }}>
                        Next: Choose Doctor & Date →
                    </button>
                </div>
            )}

            {/* ── STEP 2: Doctor + Date ── */}
            {step === 2 && (
                <div>
                    <h3 style={{ margin: "0 0 20px", color: "#134e4a", fontWeight: 800 }}>🏥 Select Doctor & Date</h3>

                    {doctorsLoading && <div style={{ textAlign: "center", padding: 32, color: "#6b7280" }}>⏳ Loading available doctors…</div>}

                    {!doctorsLoading && doctors.length === 0 && (
                        <div style={{ textAlign: "center", padding: 32, background: "#fef9c3", borderRadius: 14, border: "1px solid #fde68a" }}>
                            <div style={{ fontSize: 36, marginBottom: 8 }}>⚠️</div>
                            <div style={{ fontWeight: 700, color: "#854d0e" }}>No doctors available for booking</div>
                            <div style={{ fontSize: 13, color: "#92400e", marginTop: 4 }}>The hospital management team will add doctors soon. Please try again later or call reception.</div>
                        </div>
                    )}

                    {!doctorsLoading && doctors.length > 0 && (
                        <>
                            <label style={labelStyle}>Choose a Doctor</label>
                            {Object.entries(byDept).map(([dept, deptDoctors]) => (
                                <div key={dept} style={{ marginBottom: 16 }}>
                                    <div style={{ fontSize: 11, fontWeight: 800, color: "#0f766e", textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 8 }}>{dept}</div>
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                        {deptDoctors.map(d => (
                                            <div key={d._id} onClick={() => setDoctor(d)}
                                                style={{ padding: "12px 14px", borderRadius: 12, border: `2px solid ${doctor?._id === d._id ? "#0f766e" : "#e5e7eb"}`, cursor: "pointer", background: doctor?._id === d._id ? "#f0fdfb" : "white", transition: "all .15s" }}>
                                                <div style={{ fontWeight: 700, fontSize: 14, color: "#134e4a" }}>{d.name}</div>
                                                <div style={{ fontSize: 12, color: "#6b7280", marginTop: 2 }}>{d.specialization || d.department}</div>
                                                {d.experience > 0 && <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 1 }}>{d.experience} yrs exp.</div>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}

                            <label style={{ ...labelStyle, marginTop: 16 }}>Appointment Date <span style={{ color: "#9ca3af", fontWeight: 500 }}>(Tuesdays closed)</span></label>
                            <input type="date" value={date} min={todayStr} onChange={e => setDate(e.target.value)} style={{ ...inputStyle, marginBottom: 20 }} />
                        </>
                    )}

                    <div style={{ display: "flex", gap: 10 }}>
                        <button type="button" onClick={() => setStep(1)} style={{ flex: 1, padding: 14, borderRadius: 12, background: "white", color: "#0f766e", border: "1.5px solid #0f766e", cursor: "pointer", fontSize: 15, fontWeight: 700, fontFamily: "inherit" }}>← Back</button>
                        <button type="button" disabled={!doctor || !date} onClick={() => { setError(""); setStep(3); }}
                            style={{ flex: 2, padding: 14, borderRadius: 12, background: !doctor || !date ? "#e5e7eb" : "#0f766e", color: !doctor || !date ? "#9ca3af" : "white", border: "none", cursor: !doctor || !date ? "default" : "pointer", fontSize: 15, fontWeight: 700, fontFamily: "inherit" }}>
                            Next: Choose Time Slot →
                        </button>
                    </div>
                </div>
            )}

            {/* ── STEP 3: Time Slot ── */}
            {step === 3 && (
                <div>
                    <h3 style={{ margin: "0 0 8px", color: "#134e4a", fontWeight: 800 }}>⏰ Available Time Slots</h3>
                    <p style={{ margin: "0 0 16px", color: "#6b7280", fontSize: 13 }}>{doctor?.name} · {new Date(date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>

                    {closedTue && (
                        <div style={{ textAlign: "center", padding: 32, background: "#fef2f2", borderRadius: 16, border: "2px solid #fca5a5" }}>
                            <div style={{ fontSize: 40, marginBottom: 8 }}>🚫</div>
                            <div style={{ fontWeight: 800, color: "#991b1b", fontSize: 17 }}>Hospital Closed on Tuesdays</div>
                            <div style={{ color: "#ef4444", fontSize: 13, marginTop: 4 }}>Please go back and pick another date.</div>
                        </div>
                    )}

                    {slotsLoading && <div style={{ textAlign: "center", padding: 32, color: "#6b7280" }}>⏳ Loading available slots…</div>}

                    {!slotsLoading && !closedTue && slots.length > 0 && (
                        <>
                            <div style={{ display: "flex", gap: 12, marginBottom: 12, fontSize: 12, fontWeight: 700 }}>
                                <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 12, height: 12, background: "#f0fdfb", border: "1.5px solid #0f766e", borderRadius: 3 }} />Available</span>
                                <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 12, height: 12, background: "#f3f4f6", border: "1.5px solid #e5e7eb", borderRadius: 3 }} />Booked</span>
                                <span style={{ display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 12, height: 12, background: "#f0fdfb", border: "2px solid #0f766e", borderRadius: 3 }} />Selected</span>
                            </div>
                            {[{ label: "🌅 Morning  (10:00 AM – 1:00 PM)", list: morningSlots }, { label: "🌆 Evening  (5:00 PM – 9:00 PM)", list: eveningSlots }].map(group => group.list.length > 0 && (
                                <div key={group.label} style={{ marginBottom: 20 }}>
                                    <div style={{ fontSize: 13, fontWeight: 800, color: "#0f766e", marginBottom: 10 }}>{group.label}</div>
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
                                        {group.list.map(s => (
                                            <button type="button" key={s.time} disabled={!s.available} onClick={() => setSelectedSlot(s.time)} title={!s.available ? "Already booked" : ""}
                                                style={{
                                                    padding: "10px 4px", borderRadius: 10, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: s.available ? "pointer" : "not-allowed",
                                                    border: selectedSlot === s.time ? "2px solid #0f766e" : !s.available ? "1.5px solid #e5e7eb" : "1.5px solid #ccfbf1",
                                                    background: !s.available ? "#f3f4f6" : selectedSlot === s.time ? "#f0fdfb" : "white",
                                                    color: !s.available ? "#d1d5db" : selectedSlot === s.time ? "#0f766e" : "#374151",
                                                    textDecoration: !s.available ? "line-through" : "none",
                                                    position: "relative",
                                                }}>
                                                {s.time}
                                                {!s.available && <div style={{ fontSize: 9, color: "#9ca3af", fontWeight: 600, position: "absolute", bottom: 2, left: 0, right: 0, textAlign: "center", textDecoration: "none" }}>BOOKED</div>}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </>
                    )}

                    <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
                        <button type="button" onClick={() => setStep(2)} style={{ flex: 1, padding: 14, borderRadius: 12, background: "white", color: "#0f766e", border: "1.5px solid #0f766e", cursor: "pointer", fontSize: 15, fontWeight: 700, fontFamily: "inherit" }}>← Back</button>
                        <button type="button" disabled={!selectedSlot} onClick={() => { setError(""); setStep(4); }}
                            style={{ flex: 2, padding: 14, borderRadius: 12, background: !selectedSlot ? "#e5e7eb" : "#0f766e", color: !selectedSlot ? "#9ca3af" : "white", border: "none", cursor: !selectedSlot ? "default" : "pointer", fontSize: 15, fontWeight: 700, fontFamily: "inherit" }}>
                            Review & Confirm →
                        </button>
                    </div>
                </div>
            )}

            {/* ── STEP 4: Confirm ── */}
            {step === 4 && (
                <div>
                    <h3 style={{ margin: "0 0 20px", color: "#134e4a", fontWeight: 800 }}>✅ Review & Confirm</h3>
                    <div style={{ background: "#f0fdfb", border: "1.5px solid #99f6e4", borderRadius: 14, padding: 20, marginBottom: 20 }}>
                        {[["Patient", name], ["Email", email], ["Doctor", doctor?.name], ["Department", doctor?.department], ["Date", new Date(date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })], ["Time", selectedSlot], ["Reason", reason || "General Consultation"]].map(([k, v]) => (
                            <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #ccfbf1", fontSize: 14 }}>
                                <span style={{ color: "#6b7280", fontWeight: 600 }}>{k}</span>
                                <span style={{ color: "#134e4a", fontWeight: 700 }}>{v}</span>
                            </div>
                        ))}
                    </div>
                    <div style={{ background: "#fef9c3", border: "1px solid #fde68a", borderRadius: 10, padding: "10px 14px", fontSize: 13, color: "#854d0e", marginBottom: 20 }}>
                        ⚠️ Please arrive <strong>15 minutes before</strong> your appointment. Confirmation will be sent to <strong>{email}</strong>.
                    </div>
                    <div style={{ display: "flex", gap: 10 }}>
                        <button type="button" onClick={() => setStep(3)} style={{ flex: 1, padding: 14, borderRadius: 12, background: "white", color: "#0f766e", border: "1.5px solid #0f766e", cursor: "pointer", fontSize: 15, fontWeight: 700, fontFamily: "inherit" }}>← Back</button>
                        <button type="button" onClick={handleBook} disabled={booking}
                            style={{ flex: 2, padding: 14, borderRadius: 12, background: booking ? "#9ca3af" : "#0f766e", color: "white", border: "none", cursor: booking ? "default" : "pointer", fontSize: 15, fontWeight: 700, fontFamily: "inherit" }}>
                            {booking ? "⏳ Booking…" : "🎉 Confirm Appointment"}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
