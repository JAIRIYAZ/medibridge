/**
 * Seed Script — populates MongoDB with EMPTY demo patients and users.
 * Labs, medications, reports, trendData are intentionally empty.
 * Risk scores are calculated by Groq AI after real data is entered.
 *
 * Run: npm run seed
 */
import mongoose from "mongoose";
import dotenv from "dotenv";
import User from "./models/User.js";
import Patient from "./models/Patient.js";

dotenv.config();

const patients = [
    {
        id: "P001",
        name: "John Doe",
        age: 45,
        gender: "Male",
        dob: "1979-03-15",
        bloodType: "B+",
        phone: "+1-555-0101",
        email: "john.doe@email.com",
        address: "123 Main St, Springfield, IL",
        diagnosis: "Pending Assessment",
        riskScore: 0,
        riskLevel: "LOW",
        lastVisit: "",
        nextAppointment: "",
        doctor: "Dr. Emily Carter",
        labs: [],
        medications: [],
        reports: [],
        trendData: [],
        uploadedFiles: [],
    },
    {
        id: "P002",
        name: "Sarah Chen",
        age: 34,
        gender: "Female",
        dob: "1990-07-22",
        bloodType: "O+",
        phone: "+1-555-0202",
        email: "sarah.chen@email.com",
        address: "456 Oak Ave, Chicago, IL",
        diagnosis: "Pending Assessment",
        riskScore: 0,
        riskLevel: "LOW",
        lastVisit: "",
        nextAppointment: "",
        doctor: "Dr. James Okafor",
        labs: [],
        medications: [],
        reports: [],
        trendData: [],
        uploadedFiles: [],
    },
];

const users = [
    { username: "management", password: "demo", role: "management", name: "Admin User", patientId: null },
    { username: "doctor", password: "demo", role: "doctor", name: "Dr. Emily Carter", patientId: null },
    { username: "patient", password: "demo123", role: "patient", name: "John Doe", patientId: "P001" },
    { username: "patient2", password: "demo123", role: "patient", name: "Sarah Chen", patientId: "P002" },
];

async function seed() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log("✅ Connected to MongoDB Atlas");

        await Patient.deleteMany({});
        await User.deleteMany({});
        console.log("🗑️  Cleared old data");

        await Patient.insertMany(patients);
        console.log(`✅ Inserted ${patients.length} fresh patients (no predefined data)`);

        for (const u of users) await new User(u).save();
        console.log(`✅ Inserted ${users.length} users`);

        console.log("\n🎉 Seed complete! Patients start with zero data — use Doctor/Management portals to add real data.\n");
        console.log("Demo Accounts:");
        console.log("  management / demo    → Management Portal");
        console.log("  doctor     / demo    → Doctor Portal");
        console.log("  patient    / demo123 → Patient Portal (John Doe / P001)");
        console.log("  patient2   / demo123 → Patient Portal (Sarah Chen / P002)");
    } catch (err) {
        console.error("❌ Seed failed:", err);
    } finally {
        await mongoose.disconnect();
    }
}

seed();
