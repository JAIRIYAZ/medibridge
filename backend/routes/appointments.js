import express from "express";
import Appointment from "../models/Appointment.js";
import Patient from "../models/Patient.js";
import User from "../models/User.js";
import { protect, requireRole } from "../middleware/auth.js";
import { sendConfirmationEmail, sendCancellationEmail } from "../utils/email.js";
import { sendAppointmentMail } from "../utils/sendMail.js";

const router = express.Router();

// ── Hospital slot configuration ───────────────────────────────────────────────
const SLOT_CONFIG = [
    { startH: 10, startM: 0, endH: 13, endM: 0 },   // Morning 10:00–13:00
    { startH: 17, startM: 0, endH: 21, endM: 0 },   // Evening 17:00–21:00
];
const SLOT_DURATION = 15; // minutes

function generateAllSlots() {
    const slots = [];
    for (const { startH, startM, endH, endM } of SLOT_CONFIG) {
        let h = startH, m = startM;
        while (h * 60 + m < endH * 60 + endM) {
            const period = h < 12 ? "AM" : "PM";
            const display12 = h > 12 ? h - 12 : h === 0 ? 12 : h;
            slots.push(`${String(display12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`);
            m += SLOT_DURATION;
            if (m >= 60) { h++; m -= 60; }
        }
    }
    return slots;
}

// Tuesday = 2 in JS (0=Sun, 1=Mon, 2=Tue…)
function isTuesday(dateStr) {
    const [y, mo, d] = dateStr.split("-").map(Number);
    return new Date(y, mo - 1, d).getDay() === 2;
}

// ── GET /api/appointments/slots?doctorName=&date= ─────────────────────────────
// Returns all slots with availability flag. No auth required for new patients.
router.get("/slots", async (req, res) => {
    try {
        const { doctorName, date } = req.query;
        if (!doctorName || !date) return res.status(400).json({ error: "doctorName and date are required." });

        if (isTuesday(date)) {
            return res.json({ slots: [], closedTuesday: true, message: "Hospital is closed every Tuesday." });
        }

        const allSlots = generateAllSlots();

        // Find already booked slots for this doctor + date
        const booked = await Appointment.find({
            doctorName, date,
            status: { $in: ["booked", "completed"] },
        }).select("timeSlot");

        const bookedSet = new Set(booked.map(a => a.timeSlot));

        const slots = allSlots.map(slot => ({
            time: slot,
            available: !bookedSet.has(slot),
        }));

        res.json({ slots, closedTuesday: false });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to get slots." });
    }
});

// ── POST /api/appointments ────────────────────────────────────────────────────
// Public (no auth) for new patients, or protected for existing patients.
router.post("/", async (req, res) => {
    try {
        const {
            patientId, patientName, patientEmail, patientPhone, patientAge, patientGender,
            doctorName, department, date, timeSlot, reason, isNewPatient,
        } = req.body;

        if (!patientName || !patientEmail || !doctorName || !date || !timeSlot) {
            return res.status(400).json({ error: "patientName, patientEmail, doctorName, date, and timeSlot are required." });
        }

        // Block Tuesday
        if (isTuesday(date)) {
            return res.status(400).json({ error: "Hospital is closed every Tuesday. Please choose another date." });
        }

        // Prevent double booking
        const conflict = await Appointment.findOne({ doctorName, date, timeSlot, status: { $in: ["booked", "completed"] } });
        if (conflict) {
            return res.status(409).json({ error: "This time slot is already booked. Please choose another." });
        }

        // If new patient — auto-create patient record
        let resolvedPatientId = patientId || null;
        if (isNewPatient && !patientId) {
            const all = await Patient.find({}, "id").sort({ id: 1 });
            const nums = all.map(p => parseInt(p.id.slice(1)));
            const newId = "P" + String((nums.length > 0 ? Math.max(...nums) : 0) + 1).padStart(3, "0");

            const firstName = patientName.trim().split(" ")[0];
            const rawPassword = firstName.slice(0, 3) + "@" + newId;

            await Patient.create({
                id: newId, name: patientName,
                age: Number(patientAge) || 0, gender: patientGender || "Male",
                phone: patientPhone || "", email: patientEmail || "",
                bloodType: "Unknown", doctor: doctorName,
                lastVisit: date, diagnosis: "Pending Assessment",
                riskScore: 0, riskLevel: "LOW",
                labs: [], medications: [], reports: [], trendData: [], uploadedFiles: [],
            });

            await User.deleteMany({ username: newId.toLowerCase() });
            const userDoc = new User({
                username: newId.toLowerCase(), password: rawPassword,
                role: "patient", patientId: newId, name: patientName,
            });
            await userDoc.save();


            resolvedPatientId = newId;
            console.log(`✅ New patient ${newId} created from appointment booking.`);
        }

        // Create appointment
        const appt = await Appointment.create({
            patientId: resolvedPatientId,
            patientName, patientEmail,
            patientPhone: patientPhone || "",
            patientAge: patientAge ? Number(patientAge) : null,
            patientGender: patientGender || "",
            doctorName, department: department || "General",
            date, timeSlot,
            reason: reason || "",
            status: "booked",
            isNewPatient: !!isNewPatient,
        });

        // Send confirmation emails (non-blocking — appointment save is unaffected by email failures)
        sendConfirmationEmail({
            to: patientEmail,
            patientName, doctorName,
            department: department || "General",
            date, timeSlot,
            appointmentId: appt.appointmentId,
            reason,
        }).catch(e => console.error("[sendConfirmationEmail] error:", e.message));

        // Also send via sendAppointmentMail (sendMail.js) — exact spec signature
        sendAppointmentMail(patientEmail, patientName, doctorName, date, timeSlot)
            .catch(e => console.error("[sendAppointmentMail] error:", e.message));

        res.status(201).json({
            appointment: appt,
            newPatientId: isNewPatient ? resolvedPatientId : undefined,
            message: `Appointment booked successfully! Confirmation sent to ${patientEmail}.`,
        });
    } catch (err) {
        console.error("Book appointment error:", err);
        res.status(500).json({ error: "Failed to book appointment. " + err.message });
    }
});

// ── GET /api/appointments/patient/:patientId ──────────────────────────────────
router.get("/patient/:patientId", protect, async (req, res) => {
    try {
        const appts = await Appointment.find({ patientId: req.params.patientId.toUpperCase() })
            .sort({ date: 1, timeSlot: 1 });
        res.json(appts);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch appointments." });
    }
});

// ── GET /api/appointments/doctor/:doctorName?date= ────────────────────────────
router.get("/doctor/:doctorName", protect, requireRole("doctor", "management"), async (req, res) => {
    try {
        const filter = { doctorName: req.params.doctorName };
        if (req.query.date) filter.date = req.query.date;
        const appts = await Appointment.find(filter).sort({ date: 1, timeSlot: 1 });
        res.json(appts);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch appointments." });
    }
});

// ── GET /api/appointments (all) — management only ─────────────────────────────
router.get("/", protect, requireRole("management"), async (req, res) => {
    try {
        const filter = {};
        if (req.query.date) filter.date = req.query.date;
        if (req.query.doctorName) filter.doctorName = req.query.doctorName;
        const appts = await Appointment.find(filter).sort({ date: 1, timeSlot: 1 });
        res.json(appts);
    } catch (err) {
        res.status(500).json({ error: "Failed to fetch appointments." });
    }
});

// ── PATCH /api/appointments/:id/status ───────────────────────────────────────
router.patch("/:id/status", protect, async (req, res) => {
    try {
        const { status } = req.body;
        if (!["booked", "completed", "cancelled"].includes(status)) {
            return res.status(400).json({ error: "Invalid status." });
        }
        const appt = await Appointment.findByIdAndUpdate(req.params.id, { status }, { new: true });
        if (!appt) return res.status(404).json({ error: "Appointment not found." });

        if (status === "cancelled") {
            sendCancellationEmail({
                to: appt.patientEmail,
                patientName: appt.patientName,
                doctorName: appt.doctorName,
                date: appt.date,
                timeSlot: appt.timeSlot,
                appointmentId: appt.appointmentId,
            }).catch(() => { });
        }
        res.json(appt);
    } catch (err) {
        res.status(500).json({ error: "Failed to update status." });
    }
});

export default router;
