import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath, URL } from "url";
import { createRequire } from "module";
import Groq from "groq-sdk";

// pdf-parse is CommonJS — must use require() in an ESM project
const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");
import Patient from "../models/Patient.js";
import { protect, requireRole } from "../middleware/auth.js";
import upload from "../middleware/upload.js";

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Lazy Groq init for vision
let _groq = null;
const getGroq = () => {
    if (!_groq) _groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    return _groq;
};

// ─── OCR helper — extract text from uploaded file ─────────────────────────────
async function extractText(filePath, originalName) {
    const ext = path.extname(originalName).toLowerCase();
    try {
        // PDF
        if (ext === ".pdf") {
            const buf = fs.readFileSync(filePath);
            const data = await pdfParse(buf);
            return data.text?.trim() || "";
        }
        // Images — use Groq vision (llama-3.2-11b-vision-preview)
        if ([".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext)) {
            const imageBuffer = fs.readFileSync(filePath);
            const base64 = imageBuffer.toString("base64");
            const mimeType = ext === ".png" ? "image/png" : ext === ".gif" ? "image/gif" : "image/jpeg";

            const completion = await getGroq().chat.completions.create({
                model: "meta-llama/llama-4-scout-17b-16e-instruct",
                messages: [
                    {
                        role: "user",
                        content: [
                            {
                                type: "image_url",
                                image_url: { url: `data:${mimeType};base64,${base64}` },
                            },
                            {
                                type: "text",
                                text: `Extract ALL text from this medical lab report image.\n\nRULES:\n1. Preserve all numbers exactly as they appear. Never round or change values.\n2. If a value is cut off or unclear, write [PARTIAL] next to it.\n3. If you cannot read something, write [ILLEGIBLE] — never guess.\n4. Never add information that is not visible in the image.\nOutput in this format:\n- Patient Name: ...\n- Date: ...\n- Lab Values: [test name] | [value] | [unit] | [reference range] | [normal/abnormal]\n- Doctor Notes: ...\n- Other Text: ...`,
                            },
                        ],
                    },
                ],
                max_tokens: 2000,
                temperature: 0.1,
            });
            return completion.choices[0]?.message?.content?.trim() || "";
        }
        // Plain text / other
        if ([".txt", ".csv"].includes(ext)) {
            return fs.readFileSync(filePath, "utf8").trim();
        }
        return "";
    } catch (err) {
        console.error("OCR extraction error:", err.message);
        return "";
    }
}

// ─── Helper: find patient ─────────────────────────────────────────────────────
async function findPatient(id) {
    const p = await Patient.findOne({ id: id.toUpperCase() });
    if (!p) throw Object.assign(new Error(`Patient ${id.toUpperCase()} not found.`), { status: 404 });
    return p;
}

// ─── GET /api/patients ────────────────────────────────────────────────────────
router.get("/", protect, requireRole("management", "doctor"), async (req, res) => {
    try {
        res.json(await Patient.find().sort({ createdAt: -1 }));
    } catch { res.status(500).json({ error: "Failed to fetch patients." }); }
});

// ─── GET /api/patients/:id ────────────────────────────────────────────────────
router.get("/:id", protect, async (req, res) => {
    try {
        const { id } = req.params;
        if (req.user.role === "patient" && req.user.patientId !== id.toUpperCase())
            return res.status(403).json({ error: "Access denied." });
        res.json(await findPatient(id));
    } catch (err) {
        res.status(err.status || 500).json({ error: err.message });
    }
});

// ─── POST /api/patients — register ────────────────────────────────────────────
router.post("/", protect, requireRole("management"), async (req, res) => {
    try {
        const { name, age, gender, phone, bloodType, email, address, doctor, nextAppointment } = req.body;
        if (!name || !age) return res.status(400).json({ error: "Name and age are required." });

        const all = await Patient.find({}, "id").sort({ id: 1 });
        const nums = all.map(p => parseInt(p.id.slice(1)));
        const newId = "P" + String((nums.length > 0 ? Math.max(...nums) : 0) + 1).padStart(3, "0");

        // Generate a simple memorable password: first 3 letters of first name + patientId
        // e.g. name="Jai Riyaz", id="P004" → password = "Jai@P004"
        const firstName = name.trim().split(" ")[0];
        const rawPassword = firstName.slice(0, 3) + "@" + newId;   // e.g. Jai@P004

        const patient = await Patient.create({
            id: newId, name, age: Number(age),
            gender: gender || "Male", bloodType: bloodType || "A+",
            phone: phone || "", email: email || "", address: address || "",
            doctor: doctor || "Unassigned",
            nextAppointment: nextAppointment || "",
            lastVisit: new Date().toISOString().split("T")[0],
            diagnosis: "Pending Assessment", riskScore: 0, riskLevel: "LOW",
            labs: [], medications: [], reports: [], trendData: [], uploadedFiles: [],
        });

        // Auto-create login account for the patient
        // Import User lazily to avoid circular deps
        const { default: User } = await import("../models/User.js");

        // Delete any stale account with the same username (re-registration safety)
        await User.deleteMany({ username: newId });

        const userDoc = new User({
            username: newId,          // e.g. "P004"
            password: rawPassword,    // will be hashed by pre-save hook
            role: "patient",
            patientId: newId,
            name: name,
        });
        await userDoc.save();

        console.log(`✅ Patient ${newId} registered + login account created (username: ${newId})`);

        res.status(201).json({
            patient,
            credentials: {
                username: newId,
                password: rawPassword,   // plain-text returned ONCE for management to note
                note: "Share these credentials with the patient. Password cannot be retrieved later.",
            }
        });
    } catch (err) {
        console.error("Register error:", err);
        res.status(500).json({ error: "Failed to register patient. " + err.message });
    }
});

// ─── POST /api/patients/:id/medications ───────────────────────────────────────
router.post("/:id/medications", protect, requireRole("doctor", "management"), async (req, res) => {
    try {
        const patient = await findPatient(req.params.id);
        const { name, dose, freq, notes, refills } = req.body;
        if (!name) return res.status(400).json({ error: "Medication name is required." });
        patient.medications.push({
            name, dose: dose || "", freq: freq || "",
            notes: notes || "", refills: refills !== undefined ? Number(refills) : 0,
            prescribed: new Date().toISOString().split("T")[0],
        });
        await patient.save();
        res.status(201).json(patient);
    } catch (err) { res.status(err.status || 500).json({ error: err.message }); }
});

// ─── DELETE /api/patients/:id/medications/:index ──────────────────────────────
router.delete("/:id/medications/:index", protect, requireRole("doctor", "management"), async (req, res) => {
    try {
        const patient = await findPatient(req.params.id);
        patient.medications.splice(Number(req.params.index), 1);
        await patient.save();
        res.json(patient);
    } catch (err) { res.status(err.status || 500).json({ error: err.message }); }
});

// ─── POST /api/patients/:id/reports ──────────────────────────────────────────
router.post("/:id/reports", protect, requireRole("doctor", "management"), async (req, res) => {
    try {
        const patient = await findPatient(req.params.id);
        const { type, summary, doctor } = req.body;
        if (!type || !summary) return res.status(400).json({ error: "Report type and summary are required." });
        patient.reports.push({
            date: new Date().toISOString().split("T")[0],
            type, summary,
            doctor: doctor || req.user.name || "Unknown",
        });
        await patient.save();
        res.status(201).json(patient);
    } catch (err) { res.status(err.status || 500).json({ error: err.message }); }
});

// ─── POST /api/patients/:id/files — upload + OCR ─────────────────────────────
// Accepts any file from management or doctor.
// Automatically extracts text (OCR for images, pdf-parse for PDFs).
router.post(
    "/:id/files",
    protect,
    requireRole("doctor", "management"),
    upload.single("file"),
    async (req, res) => {
        try {
            const patient = await findPatient(req.params.id);
            const { type, notes } = req.body;

            if (!req.file) return res.status(400).json({ error: "No file uploaded." });

            const fileName = req.file.originalname;
            const fileSize = req.file.size > 1024 * 1024
                ? `${(req.file.size / (1024 * 1024)).toFixed(1)} MB`
                : `${Math.round(req.file.size / 1024)} KB`;

            // Run OCR / text extraction
            console.log(`🔍 Extracting text from: ${fileName}`);
            const extractedText = await extractText(req.file.path, fileName);
            console.log(`✅ Extracted ${extractedText.length} characters from ${fileName}`);

            patient.uploadedFiles.push({
                name: fileName,
                type: type || "Document",
                date: new Date().toISOString().split("T")[0],
                size: fileSize,
                notes: notes || "",
                storedPath: req.file.filename,
                extractedText: extractedText,
                ocrStatus: extractedText.length > 0 ? "done" : "failed",
            });
            patient.lastVisit = new Date().toISOString().split("T")[0];
            await patient.save();

            res.status(201).json({
                patient,
                ocrCharacters: extractedText.length,
                ocrStatus: extractedText.length > 0 ? "done" : "failed",
            });
        } catch (err) {
            console.error("File upload error:", err);
            res.status(err.status || 500).json({ error: err.message });
        }
    }
);

// ─── DELETE /api/patients/:id/files/:index ────────────────────────────────────
router.delete("/:id/files/:index", protect, requireRole("doctor", "management"), async (req, res) => {
    try {
        const patient = await findPatient(req.params.id);
        patient.uploadedFiles.splice(Number(req.params.index), 1);
        await patient.save();
        res.json(patient);
    } catch (err) { res.status(err.status || 500).json({ error: err.message }); }
});

// ─── DELETE /api/patients/:id — hard delete (management only) ────────────────
router.delete("/:id", protect, requireRole("management"), async (req, res) => {
    try {
        const patientId = req.params.id.toUpperCase();
        const patient = await Patient.findOne({ id: patientId });
        if (!patient) return res.status(404).json({ error: `Patient ${patientId} not found.` });

        // Delete the patient record
        await Patient.deleteOne({ id: patientId });

        // Also delete their login account
        const { default: User } = await import("../models/User.js");
        await User.deleteMany({ patientId });

        console.log(`🗑 Patient ${patientId} deleted by management`);
        res.json({ message: `Patient ${patientId} deleted successfully.` });
    } catch (err) {
        console.error("Delete patient error:", err);
        res.status(500).json({ error: "Failed to delete patient. " + err.message });
    }
});

// ─── POST /api/patients/:id/medicine-override — Request doctor override ──────
router.post("/:id/medicine-override", protect, async (req, res) => {
    try {
        const patientId = req.params.id.toUpperCase();
        const { medicine, riskAnalysis } = req.body;
        
        const patient = await Patient.findOne({ id: patientId });
        if (!patient) return res.status(404).json({ error: `Patient ${patientId} not found.` });

        patient.medicineOverrides.push({
            medicine,
            riskAnalysis,
            status: 'pending'
        });

        await patient.save();
        console.log(`🩺 Medicine override requested for ${patientId}: ${medicine.drug}`);
        res.json({ message: "Override request sent to doctor", patient });
    } catch (err) {
        console.error("Medicine override request error:", err);
        res.status(500).json({ error: "Failed to request override. " + err.message });
    }
});

// ─── GET /api/patients/:id/medicine-overrides — Get override requests ────────
router.get("/:id/medicine-overrides", protect, async (req, res) => {
    try {
        const patientId = req.params.id.toUpperCase();
        const patient = await Patient.findOne({ id: patientId });
        
        if (!patient) return res.status(404).json({ error: `Patient ${patientId} not found.` });

        res.json(patient.medicineOverrides || []);
    } catch (err) {
        console.error("Get medicine overrides error:", err);
        res.status(500).json({ error: "Failed to get overrides. " + err.message });
    }
});

// ─── POST /api/patients/:id/medicine-override/:overrideId/respond — Doctor response ──
router.post("/:id/medicine-override/:overrideId/respond", protect, requireRole("doctor"), async (req, res) => {
    try {
        const patientId = req.params.id.toUpperCase();
        const { overrideId } = req.params;
        const { canTake, message, alternativeMedicine } = req.body;
        
        const patient = await Patient.findOne({ id: patientId });
        if (!patient) return res.status(404).json({ error: `Patient ${patientId} not found.` });

        const override = patient.medicineOverrides.id(overrideId);
        if (!override) return res.status(404).json({ error: "Override request not found." });

        override.status = canTake ? 'approved' : 'rejected';
        override.doctorResponse = {
            message,
            canTake,
            alternativeMedicine: alternativeMedicine || '',
            respondedAt: new Date()
        };

        await patient.save();
        console.log(`👨‍⚕️ Doctor responded to medicine override for ${patientId}`);
        res.json({ message: "Response sent to patient", patient });
    } catch (err) {
        console.error("Medicine override response error:", err);
        res.status(500).json({ error: "Failed to respond. " + err.message });
    }
});

export default router;
