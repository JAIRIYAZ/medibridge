// ─── MOCK PATIENT DATA ────────────────────────────────────────────────────────

export const PATIENTS = {
  P001: {
    id: "P001",
    name: "John Doe",
    age: 45,
    gender: "Male",
    dob: "1979-03-15",
    bloodType: "B+",
    phone: "+1-555-0101",
    email: "john.doe@email.com",
    address: "123 Main St, Springfield, IL",
    diagnosis: "Type 2 Diabetes Mellitus + Dyslipidemia",
    riskScore: 72,
    riskLevel: "MODERATE",
    lastVisit: "2025-02-10",
    nextAppointment: "2025-03-15",
    doctor: "Dr. Emily Carter",
    labs: [
      { name: "Hemoglobin", value: 10.2, unit: "g/dL", ref: "13.5–17.5", status: "LOW", date: "2025-01-10" },
      { name: "Cholesterol", value: 245, unit: "mg/dL", ref: "<200", status: "HIGH", date: "2025-01-10" },
      { name: "TSH", value: 6.2, unit: "mIU/L", ref: "0.4–4.0", status: "HIGH", date: "2025-01-10" },
      { name: "Blood Glucose (Fasting)", value: 178, unit: "mg/dL", ref: "70–100", status: "HIGH", date: "2025-01-10" },
      { name: "HbA1c", value: 7.8, unit: "%", ref: "<7.0", status: "HIGH", date: "2025-01-10" },
      { name: "Creatinine", value: 1.1, unit: "mg/dL", ref: "0.7–1.3", status: "NORMAL", date: "2025-01-10" },
      { name: "ALT", value: 32, unit: "U/L", ref: "7–56", status: "NORMAL", date: "2025-01-10" },
    ],
    medications: [
      { name: "Metformin", dose: "500mg", freq: "BD", notes: "With meals", refills: 3, prescribed: "2024-12-01" },
      { name: "Atorvastatin", dose: "20mg", freq: "OD", notes: "Bedtime", refills: 2, prescribed: "2024-12-01" },
    ],
    reports: [
      { date: "2025-01-10", type: "Lab Report", summary: "CBC, Lipid Panel, Thyroid Function — Multiple abnormals", doctor: "Dr. Emily Carter" },
      { date: "2025-01-22", type: "Radiology", summary: "Chest X-Ray — Normal, no active disease", doctor: "Dr. Mark Singh" },
      { date: "2025-02-05", type: "Cardiology", summary: "ECG — Sinus rhythm, no abnormalities detected", doctor: "Dr. Priya Nair" },
    ],
    trendData: [
      { month: "Sep", hb: 9.8, chol: 268, glucose: 195 },
      { month: "Oct", hb: 10.0, chol: 255, glucose: 185 },
      { month: "Nov", hb: 10.1, chol: 250, glucose: 182 },
      { month: "Dec", hb: 10.2, chol: 248, glucose: 180 },
      { month: "Jan", hb: 10.2, chol: 245, glucose: 178 },
    ],
    uploadedFiles: [
      { name: "lab_report_jan2025.pdf", type: "Lab Report", date: "2025-01-10", size: "245 KB" },
      { name: "chest_xray_jan2025.jpg", type: "Radiology", date: "2025-01-22", size: "1.2 MB" },
    ],
  },

  P002: {
    id: "P002",
    name: "Sarah Chen",
    age: 34,
    gender: "Female",
    dob: "1990-07-22",
    bloodType: "O+",
    phone: "+1-555-0202",
    email: "sarah.chen@email.com",
    address: "456 Oak Ave, Chicago, IL",
    diagnosis: "Hypertension + Anxiety Disorder",
    riskScore: 41,
    riskLevel: "LOW",
    lastVisit: "2025-01-30",
    nextAppointment: "2025-03-28",
    doctor: "Dr. James Okafor",
    labs: [
      { name: "Hemoglobin", value: 12.8, unit: "g/dL", ref: "12–16", status: "NORMAL", date: "2025-01-30" },
      { name: "Cholesterol", value: 188, unit: "mg/dL", ref: "<200", status: "NORMAL", date: "2025-01-30" },
      { name: "TSH", value: 2.1, unit: "mIU/L", ref: "0.4–4.0", status: "NORMAL", date: "2025-01-30" },
      { name: "Blood Glucose (Fasting)", value: 91, unit: "mg/dL", ref: "70–100", status: "NORMAL", date: "2025-01-30" },
      { name: "Blood Pressure", value: 142, unit: "mmHg", ref: "<120", status: "HIGH", date: "2025-01-30" },
    ],
    medications: [
      { name: "Amlodipine", dose: "5mg", freq: "OD", notes: "Morning with water", refills: 5, prescribed: "2025-01-30" },
    ],
    reports: [
      { date: "2025-01-30", type: "Lab Report", summary: "CBC, Metabolic Panel — Within normal limits", doctor: "Dr. James Okafor" },
      { date: "2025-02-14", type: "Psychiatry", summary: "GAD assessment — Moderate anxiety, therapy recommended", doctor: "Dr. Lisa Park" },
    ],
    trendData: [
      { month: "Sep", hb: 12.5, chol: 195, glucose: 95 },
      { month: "Oct", hb: 12.6, chol: 192, glucose: 94 },
      { month: "Nov", hb: 12.7, chol: 190, glucose: 93 },
      { month: "Dec", hb: 12.8, chol: 189, glucose: 92 },
      { month: "Jan", hb: 12.8, chol: 188, glucose: 91 },
    ],
    uploadedFiles: [
      { name: "metabolic_panel_jan2025.pdf", type: "Lab Report", date: "2025-01-30", size: "180 KB" },
    ],
  },
};

// ─── USERS / AUTH ─────────────────────────────────────────────────────────────
export const USERS = {
  management: { password: "demo", role: "management", name: "Admin User" },
  doctor: { password: "demo", role: "doctor", name: "Dr. Emily Carter" },
  patient: { password: "demo123", role: "patient", name: "Patient" },
};
