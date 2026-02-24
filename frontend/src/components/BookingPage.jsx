import { useState } from "react";
import { AppointmentWizard } from "./AppointmentWizard";

// ── Public booking page — no login required ────────────────────────────────────
export default function BookingPage({ onBack }) {
    const [done, setDone] = useState(null);

    if (done) {
        return (
            <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#f0fdfb 0%,#ecfdf5 100%)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
                <div style={{ maxWidth: 480, width: "100%", textAlign: "center" }}>
                    {/* Success icon */}
                    <div style={{ width: 90, height: 90, borderRadius: "50%", background: "linear-gradient(135deg,#0f766e,#10b981)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 24px", fontSize: 44 }}>✅</div>
                    <h2 style={{ color: "#134e4a", fontWeight: 900, fontSize: 26, margin: "0 0 8px" }}>Appointment Confirmed! 🎉</h2>
                    <p style={{ color: "#6b7280", fontSize: 15, margin: "0 0 24px" }}>
                        Your appointment <strong style={{ color: "#0f766e" }}>{done.appointment.appointmentId}</strong> has been booked.<br />
                        A confirmation email has been sent to <strong>{done.appointment.patientEmail}</strong>.
                    </p>

                    {/* Appointment details */}
                    <div style={{ background: "#f0fdfb", border: "1.5px solid #99f6e4", borderRadius: 14, padding: 20, textAlign: "left", marginBottom: 20 }}>
                        {[
                            ["👨‍⚕️ Doctor", done.appointment.doctorName],
                            ["🏥 Department", done.appointment.department],
                            ["📅 Date", new Date(done.appointment.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })],
                            ["⏰ Time", done.appointment.timeSlot],
                            ["🔖 Ref No.", done.appointment.appointmentId],
                        ].map(([k, v]) => (
                            <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #ccfbf1", fontSize: 14 }}>
                                <span style={{ color: "#6b7280", fontWeight: 600 }}>{k}</span>
                                <span style={{ color: "#134e4a", fontWeight: 700 }}>{v}</span>
                            </div>
                        ))}
                    </div>

                    {/* Important notice */}
                    <div style={{ background: "#fef9c3", border: "1px solid #fde68a", borderRadius: 10, padding: "12px 16px", fontSize: 13, color: "#854d0e", marginBottom: 20 }}>
                        ⚠️ Please arrive <strong>15 minutes before</strong> your appointment.<br />
                        Bring a valid ID and any previous medical reports.
                    </div>

                    {/* Info for new patients — NO credentials here */}
                    {done.newPatientId && (
                        <div style={{ background: "#eff6ff", border: "2px solid #bfdbfe", borderRadius: 14, padding: 16, marginBottom: 20, textAlign: "left" }}>
                            <div style={{ fontWeight: 800, color: "#1e40af", fontSize: 15, marginBottom: 8 }}>ℹ️ First-Time Patient?</div>
                            <p style={{ margin: 0, color: "#374151", fontSize: 13, lineHeight: 1.7 }}>
                                A patient account has been created for you. Your <strong>login ID and password</strong> will be provided to you by the hospital reception or your doctor at the time of your appointment.
                            </p>
                            <p style={{ margin: "8px 0 0", color: "#6b7280", fontSize: 12 }}>
                                Your Patient ID: <strong style={{ color: "#1e40af", fontFamily: "monospace" }}>{done.newPatientId}</strong> (share this with reception to retrieve your credentials)
                            </p>
                        </div>
                    )}

                    <button onClick={onBack} style={{ width: "100%", padding: 14, borderRadius: 12, background: "#0f766e", color: "white", border: "none", cursor: "pointer", fontSize: 15, fontWeight: 700, fontFamily: "inherit" }}>
                        ← Back to Home
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div style={{ minHeight: "100vh", background: "linear-gradient(135deg,#f0fdfb 0%,#ecfdf5 100%)" }}>
            {/* Header */}
            <div style={{ background: "linear-gradient(135deg,#0f766e,#134e4a)", padding: "20px 24px", display: "flex", alignItems: "center", gap: 16 }}>
                <button type="button" onClick={onBack} style={{ padding: "8px 16px", borderRadius: 10, background: "rgba(255,255,255,.15)", color: "white", border: "1px solid rgba(255,255,255,.3)", cursor: "pointer", fontWeight: 700, fontSize: 14, fontFamily: "inherit" }}>← Back</button>
                <div>
                    <div style={{ color: "white", fontWeight: 900, fontSize: 20 }}>🏥 Book an Appointment</div>
                    <div style={{ color: "#99f6e4", fontSize: 13 }}>MediBridge Hospital · No login required</div>
                </div>
            </div>

            <div style={{ maxWidth: 680, margin: "0 auto", padding: "32px 20px" }}>
                {/* Info bar */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 28 }}>
                    {[{ icon: "⏰", label: "Working Hours", val: "10AM–1PM · 5–9PM" }, { icon: "🕐", label: "Slot Duration", val: "15 Minutes" }, { icon: "🚫", label: "Hospital Closed", val: "Every Tuesday" }].map(b => (
                        <div key={b.label} style={{ padding: "12px 14px", background: "white", borderRadius: 12, border: "1px solid #ccfbf1", textAlign: "center" }}>
                            <div style={{ fontSize: 20 }}>{b.icon}</div>
                            <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, marginTop: 4 }}>{b.label}</div>
                            <div style={{ fontSize: 13, color: "#134e4a", fontWeight: 800 }}>{b.val}</div>
                        </div>
                    ))}
                </div>

                <div style={{ background: "white", borderRadius: 20, padding: 28, boxShadow: "0 4px 24px rgba(0,0,0,.06)" }}>
                    <AppointmentWizard patientId={null} onSuccess={result => setDone(result)} onCancel={onBack} />
                </div>
            </div>
        </div>
    );
}
