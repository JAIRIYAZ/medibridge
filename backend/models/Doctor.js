import mongoose from "mongoose";

async function generateDoctorId() {
    const last = await Doctor.findOne({}, "doctorId").sort({ createdAt: -1 });
    if (!last) return "DOC001";
    const num = parseInt(last.doctorId.replace("DOC", "")) + 1;
    return "DOC" + String(num).padStart(3, "0");
}

const doctorSchema = new mongoose.Schema(
    {
        doctorId: { type: String, unique: true },
        name: { type: String, required: true },   // stored as "Dr. Arjun Mehta"
        department: { type: String, required: true },
        specialization: { type: String, default: "" },
        qualification: { type: String, default: "" },      // "MBBS, MD"
        experience: { type: Number, default: 0 },       // years
        email: { type: String, default: "" },
        phone: { type: String, default: "" },
        bio: { type: String, default: "" },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

doctorSchema.pre("save", async function (next) {
    if (!this.doctorId) this.doctorId = await generateDoctorId();
    next();
});

const Doctor = mongoose.model("Doctor", doctorSchema);
export default Doctor;
