import mongoose from "mongoose";

// ── Auto-generate appointment ID (APT001, APT002…) ───────────────────────────
async function generateAppointmentId() {
    const last = await Appointment.findOne({}, "appointmentId").sort({ createdAt: -1 });
    if (!last) return "APT001";
    const num = parseInt(last.appointmentId.replace("APT", "")) + 1;
    return "APT" + String(num).padStart(3, "0");
}

const appointmentSchema = new mongoose.Schema(
    {
        appointmentId: { type: String, unique: true },
        // For existing patients
        patientId: { type: String, default: null },
        // Always stored (copied from patient or entered fresh)
        patientName: { type: String, required: true },
        patientEmail: { type: String, required: true },
        patientPhone: { type: String, default: "" },
        patientAge: { type: Number, default: null },
        patientGender: { type: String, default: "" },

        doctorName: { type: String, required: true },
        department: { type: String, default: "General" },
        date: { type: String, required: true },   // "YYYY-MM-DD"
        timeSlot: { type: String, required: true },   // "10:00 AM"
        reason: { type: String, default: "" },
        status: {
            type: String,
            enum: ["booked", "completed", "cancelled"],
            default: "booked",
        },
        isNewPatient: { type: Boolean, default: false },
        notes: { type: String, default: "" },
    },
    { timestamps: true }
);

// Auto-assign appointmentId before first save
appointmentSchema.pre("save", async function (next) {
    if (!this.appointmentId) {
        this.appointmentId = await generateAppointmentId();
    }
    next();
});

const Appointment = mongoose.model("Appointment", appointmentSchema);
export default Appointment;
