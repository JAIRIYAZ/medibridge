import axios from "axios";

const api = axios.create({
    baseURL: "/api",
    headers: { "Content-Type": "application/json" },
});

// Attach JWT token automatically
api.interceptors.request.use((config) => {
    const token = localStorage.getItem("mb_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const login = (username, password) =>
    api.post("/auth/login", { username, password }).then(r => r.data);

// ─── Patients ─────────────────────────────────────────────────────────────────
export const getPatients = () => api.get("/patients").then(r => r.data);
export const getPatient = (id) => api.get(`/patients/${id}`).then(r => r.data);
export const registerPatient = (data) => api.post("/patients", data).then(r => r.data);
export const deletePatient = (id) => api.delete(`/patients/${id}`).then(r => r.data);

// ─── Patient Sub-data ─────────────────────────────────────────────────────────
export const addLab = (id, data) => api.post(`/patients/${id}/labs`, data).then(r => r.data);
export const deleteLab = (id, idx) => api.delete(`/patients/${id}/labs/${idx}`).then(r => r.data);

export const addMedication = (id, data) => api.post(`/patients/${id}/medications`, data).then(r => r.data);
export const deleteMedication = (id, idx) => api.delete(`/patients/${id}/medications/${idx}`).then(r => r.data);

export const addReport = (id, data) => api.post(`/patients/${id}/reports`, data).then(r => r.data);

export const uploadFile = (id, formData) =>
    api.post(`/patients/${id}/files`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
    }).then(r => r.data);

export const deleteFile = (id, idx) => api.delete(`/patients/${id}/files/${idx}`).then(r => r.data);

// Medicine override requests
export const requestMedicineOverride = (patientId, medicine, riskAnalysis) =>
    api.post(`/patients/${patientId}/medicine-override`, { medicine, riskAnalysis }).then(r => r.data);

export const getMedicineOverrides = (patientId) =>
    api.get(`/patients/${patientId}/medicine-overrides`).then(r => r.data);

export const respondToOverride = (patientId, overrideId, canTake, message, alternativeMedicine = '') =>
    api.post(`/patients/${patientId}/medicine-override/${overrideId}/respond`, { canTake, message, alternativeMedicine }).then(r => r.data);

// ─── AI Analysis ──────────────────────────────────────────────────────────────
export const analyzePatient = (patientId) =>
    api.post("/ai/analyze", { patientId }).then(r => r.data);

// Patient-friendly plain-English health summary
export const getPatientSummary = (patientId) =>
    api.post("/ai/patient-summary", { patientId }).then(r => r.data);

// Chatbot — send full conversation history + patientId each turn (supports Tamil and English)
export const chatWithAI = (patientId, messages, language = "en") =>
    api.post("/ai/chat", { patientId, messages, language }).then(r => r.data);

// Clean up raw voice-to-text doctor note via Groq
export const cleanVoiceNote = (rawTranscript) =>
    api.post("/ai/clean-note", { rawTranscript }).then(r => r.data);

// Medicine scanner - analyze medicine safety for patient
export const scanMedicine = (patientId, formData) =>
    api.post("/ai/medicine-scan", formData, {
        headers: { "Content-Type": "multipart/form-data" }
    }).then(r => r.data);

// ─── Appointments ─────────────────────────────────────────────────────────────
export const getSlots = (doctorName, date) =>
    api.get(`/appointments/slots?doctorName=${encodeURIComponent(doctorName)}&date=${date}`).then(r => r.data);

export const bookAppointment = (data) =>
    api.post("/appointments", data).then(r => r.data);

export const getPatientAppointments = (patientId) =>
    api.get(`/appointments/patient/${patientId}`).then(r => r.data);

export const getDoctorAppointments = (doctorName, date) =>
    api.get(`/appointments/doctor/${encodeURIComponent(doctorName)}${date ? "?date=" + date : ""}`).then(r => r.data);

export const updateAppointmentStatus = (id, status) =>
    api.patch(`/appointments/${id}/status`, { status }).then(r => r.data);

// ─── Doctors ──────────────────────────────────────────────────────────────────
export const getDoctors = () => api.get("/doctors").then(r => r.data);                          // public — active only
export const getAllDoctors = () => api.get("/doctors/all").then(r => r.data);                   // management — all
export const createDoctor = (data) => api.post("/doctors", data).then(r => r.data);
export const updateDoctor = (id, data) => api.put(`/doctors/${id}`, data).then(r => r.data);
export const toggleDoctor = (id) => api.patch(`/doctors/${id}/toggle`).then(r => r.data);
export const deleteDoctor = (id) => api.delete(`/doctors/${id}`).then(r => r.data);

export default api;

