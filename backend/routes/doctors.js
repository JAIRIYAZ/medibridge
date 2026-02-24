import express from "express";
import Doctor from "../models/Doctor.js";
import User from "../models/User.js";
import { protect, requireRole } from "../middleware/auth.js";

const router = express.Router();

// ── GET /api/doctors — public (booking page lists active doctors) ─────────────
router.get("/", async (req, res) => {
    try {
        const doctors = await Doctor.find({ isActive: true }).sort({ department: 1, name: 1 });
        res.json(doctors);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch doctors." });
    }
});

// ── GET /api/doctors/all — management sees all (including inactive) ────────────
router.get("/all", protect, requireRole("management"), async (req, res) => {
    try {
        res.json(await Doctor.find().sort({ createdAt: -1 }));
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch doctors." });
    }
});

// ── POST /api/doctors — management creates a new doctor ───────────────────────
router.post("/", protect, requireRole("management"), async (req, res) => {
    try {
        const { name, department, specialization, qualification, experience, email, phone, bio } = req.body;
        if (!name || !department) return res.status(400).json({ error: "Name and department are required." });

        // Auto-prepend "Dr." if missing
        const fullName = name.trim().startsWith("Dr.") ? name.trim() : `Dr. ${name.trim()}`;

        // Create the doctor record first to get the auto-generated doctorId
        const doctor = await Doctor.create({
            name: fullName, department, specialization, qualification,
            experience: Number(experience) || 0, email, phone, bio,
        });

        // Generate login credentials
        // username: "dr." + first word of name, lowercase (e.g. "dr.arjun")
        // If taken, append doctorId digits
        const firstWord = name.trim().replace(/^Dr\.\s*/i, "").split(" ")[0].toLowerCase();
        let username = `dr.${firstWord}`;
        const existing = await User.findOne({ username });
        if (existing) username = `dr.${firstWord}.${doctor.doctorId.replace("DOC", "").toLowerCase()}`;

        const rawPassword = `Doc@${doctor.doctorId}`;   // e.g. Doc@DOC001

        // Create User account for the doctor
        await User.deleteMany({ username }); // clean any accidental duplicate
        const userDoc = new User({ username, password: rawPassword, role: "doctor", name: fullName });
        await userDoc.save();

        console.log(`✅ Doctor account created — username: ${username}`);

        res.status(201).json({
            doctor,
            credentials: { username, password: rawPassword },
        });
    } catch (err) {
        console.error("Create doctor error:", err);
        res.status(500).json({ error: "Failed to create doctor. " + err.message });
    }
});

// ── PUT /api/doctors/:id — management updates doctor profile ──────────────────
router.put("/:id", protect, requireRole("management"), async (req, res) => {
    try {
        const updates = { ...req.body };
        if (updates.name && !updates.name.trim().startsWith("Dr.")) updates.name = `Dr. ${updates.name.trim()}`;
        const doctor = await Doctor.findByIdAndUpdate(req.params.id, updates, { new: true });
        if (!doctor) return res.status(404).json({ error: "Doctor not found." });
        res.json(doctor);
    } catch (err) {
        res.status(500).json({ error: "Failed to update doctor." });
    }
});

// ── PATCH /api/doctors/:id/toggle — toggle active/inactive ───────────────────
router.patch("/:id/toggle", protect, requireRole("management"), async (req, res) => {
    try {
        const doctor = await Doctor.findById(req.params.id);
        if (!doctor) return res.status(404).json({ error: "Doctor not found." });
        doctor.isActive = !doctor.isActive;
        await doctor.save();
        res.json(doctor);
    } catch (err) {
        res.status(500).json({ error: "Failed to toggle status." });
    }
});

// ── DELETE /api/doctors/:id — hard delete ─────────────────────────────────────
router.delete("/:id", protect, requireRole("management"), async (req, res) => {
    try {
        await Doctor.findByIdAndDelete(req.params.id);
        res.json({ message: "Doctor deleted." });
    } catch (err) {
        res.status(500).json({ error: "Failed to delete doctor." });
    }
});

export default router;
