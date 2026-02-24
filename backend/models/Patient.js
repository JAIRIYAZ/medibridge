import mongoose from "mongoose";

const labSchema = new mongoose.Schema({
    name: String,
    value: Number,
    unit: String,
    ref: String,
    status: { type: String, enum: ["NORMAL", "HIGH", "LOW", "CRITICAL"] },
    date: String,
});

const medicationSchema = new mongoose.Schema({
    name: String,
    dose: String,
    freq: String,
    notes: String,
    refills: Number,
    prescribed: String,
});

const reportSchema = new mongoose.Schema({
    date: String,
    type: String,
    summary: String,
    doctor: String,
});

const trendSchema = new mongoose.Schema({
    month: String,
    hb: Number,
    chol: Number,
    glucose: Number,
});

const uploadedFileSchema = new mongoose.Schema({
    name: String,
    type: String,
    date: String,
    size: String,
    notes: String,
    storedPath: String,
    extractedText: { type: String, default: "" },  // OCR / vision extracted content
    ocrStatus: { type: String, default: "pending" }, // pending | done | failed
});

const medicineOverrideSchema = new mongoose.Schema({
    medicine: {
        drug: String,
        dosage: String,
        frequency: String
    },
    riskAnalysis: {
        safe: Boolean,
        risk: Number,
        reason: String,
        alternative: String
    },
    requestDate: { type: Date, default: Date.now },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    doctorResponse: {
        message: String,
        canTake: Boolean,
        alternativeMedicine: String,
        respondedAt: Date
    }
});

const patientSchema = new mongoose.Schema(
    {
        id: { type: String, required: true, unique: true }, // e.g. P001
        name: { type: String, required: true },
        age: { type: Number, required: true },
        gender: { type: String, enum: ["Male", "Female", "Other"], default: "Male" },
        dob: String,
        bloodType: String,
        phone: String,
        email: String,
        address: String,
        diagnosis: { type: String, default: "Pending Assessment" },
        riskScore: { type: Number, default: 0 },
        riskLevel: { type: String, enum: ["LOW", "MODERATE", "HIGH", "CRITICAL"], default: "LOW" },
        lastVisit: String,
        nextAppointment: String,
        doctor: { type: String, default: "Unassigned" },
        labs: [labSchema],
        medications: [medicationSchema],
        reports: [reportSchema],
        trendData: [trendSchema],
        uploadedFiles: [uploadedFileSchema],
        medicineOverrides: [medicineOverrideSchema],
    },
    { timestamps: true }
);

export default mongoose.model("Patient", patientSchema);
