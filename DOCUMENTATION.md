# MediBridge — Complete Project Documentation

> **Version:** 4.0.0 | **Date:** February 2026 | **Status:** Active Development

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Tech Stack](#2-tech-stack)
3. [Architecture & Folder Structure](#3-architecture--folder-structure)
4. [Architecture Flow](#4-architecture-flow)
5. [User Roles & Portals](#5-user-roles--portals)
6. [Feature Deep-Dive](#6-feature-deep-dive)
7. [Database Schema](#7-database-schema)
8. [API Reference](#8-api-reference)
9. [AI & OCR Pipeline](#9-ai--ocr-pipeline)
10. [Security](#10-security)
11. [Current Known Issues](#11-current-known-issues)
12. [Future Enhancements](#12-future-enhancements)
13. [Environment Variables](#13-environment-variables)
14. [Running Locally](#14-running-locally)

---

## 1. Project Overview

**MediBridge** is a full-stack hospital management system that bridges the gap between patients, doctors, and hospital management using AI-powered clinical analysis and OCR document processing.

### Core Value Proposition

| Problem | MediBridge Solution |
|---|---|
| Patients can't understand their lab reports | AI generates plain-language health summaries |
| Doctors need fast risk assessment | Groq AI reads OCR-extracted documents and gives evidence-based risk scores |
| Management manually handles records | Auto-patient registration with login auto-creation |
| Lab reports sit on paper | OCR pipeline extracts text from PDFs/images for AI analysis |
| No 24/7 health assistant | MediBot chatbot with session memory answers patient questions |

---

## 2. Tech Stack

### Frontend
| Technology | Version | Purpose |
|---|---|---|
| **React** | 18 | UI framework |
| **Vite** | 5 | Build tool & dev server |
| **Recharts** | latest | Risk score radial chart |
| **Axios** | latest | HTTP client with JWT interceptor |
| Vanilla CSS (inline styles) | — | Styling (no framework) |

### Backend
| Technology | Version | Purpose |
|---|---|---|
| **Node.js** | 18+ | Runtime |
| **Express.js** | 4 | REST API framework |
| **MongoDB Atlas** | Cloud | Database |
| **Mongoose** | 7 | ODM (schema + validation) |
| **Groq SDK** | latest | LLaMA 3.3 70B — AI analysis, chatbot, OCR for images |
| **pdf-parse** | latest | Text extraction from PDF lab reports |
| **Multer** | latest | File upload handling (10MB limit) |
| **bcryptjs** | latest | Password hashing (10 rounds) |
| **jsonwebtoken** | latest | JWT auth tokens (8h expiry) |

### AI Models Used
| Model | Provider | Used For |
|---|---|---|
| `llama-3.3-70b-versatile` | Groq | Clinical risk analysis, patient summary, chatbot |
| `meta-llama/llama-4-scout-17b-16e-instruct` | Groq | Vision OCR — text extraction from image lab reports |

---

## 3. Architecture & Folder Structure

```
medibridge/
├── backend/
│   ├── server.js               # Express entry point, route mounting
│   ├── models/
│   │   ├── Patient.js          # Mongoose Patient schema
│   │   └── User.js             # Mongoose User schema (all 3 roles)
│   ├── routes/
│   │   ├── auth.js             # POST /api/auth/login
│   │   ├── patients.js         # CRUD + file upload + OCR
│   │   └── ai.js               # /analyze /patient-summary /chat
│   ├── middleware/
│   │   ├── auth.js             # JWT protect + requireRole
│   │   └── upload.js           # Multer config (disk, 10MB)
│   └── uploads/                # Uploaded files stored here
│
└── frontend/
    └── src/
        ├── App.jsx             # Auth routing, session restore
        ├── api.js              # Axios instance + all API calls
        └── components/
            ├── LoginPage.jsx   # Login UI (all 3 roles)
            ├── ManagementPage.jsx  # Management portal
            ├── DoctorPage.jsx      # Doctor portal + Rx pad
            ├── PatientPage.jsx     # Patient portal + AI + chatbot
            └── UI.jsx              # Shared: Card, Button, NavBar, Tabs, Badge, Spinner
```

---

## 4. Architecture Flow

```
┌─────────────────────────────────────────────────────────────┐
│                        FRONTEND (React)                      │
│  LoginPage → App.jsx (role-based routing) → Portal          │
│                                                             │
│  api.js ← Axios interceptor adds JWT to every request       │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS REST API
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                   BACKEND (Express + Node)                   │
│                                                             │
│  /api/auth/login                                            │
│  /api/patients  ──── Multer ──► OCR (pdf-parse / Groq)     │
│  /api/ai/analyze ──────────────────────────────────┐        │
│  /api/ai/patient-summary ──────────────────────────┤        │
│  /api/ai/chat ─────────────────────────────────────┘        │
│                           │                                  │
│         JWT middleware (protect + requireRole)               │
└──────────────┬────────────┴────────────────────────────────┘
               │                         │
               ▼                         ▼
    ┌──────────────────┐      ┌──────────────────────┐
    │   MongoDB Atlas  │      │     Groq Cloud API    │
    │  Patient docs    │      │  LLaMA 3.3 70B        │
    │  User accounts   │      │  LLaMA 4 Scout (OCR)  │
    └──────────────────┘      └──────────────────────┘
```

### Request Lifecycle

1. **User logs in** → `POST /api/auth/login` → validates password (bcrypt) → returns JWT
2. **Frontend stores JWT** in `localStorage` → Axios interceptor attaches it to every request
3. **Protected routes** → `protect` middleware decodes JWT → `requireRole` checks permission
4. **Patient data** lives in MongoDB as a single document with nested arrays (medications, reports, uploadedFiles)
5. **File upload** → Multer saves to `backend/uploads/` → OCR pipeline runs → `extractedText` stored to patient document
6. **AI analysis** → Groq reads all OCR text + medications + notes → returns JSON → saved to patient.riskScore/riskLevel/diagnosis

---

## 5. User Roles & Portals

### 🏥 Management Portal
- Register new patients → auto-assigns Patient ID (P001, P002…) → auto-creates patient login account
- Shows generated credentials (username + password) — **shown once only**
- Upload lab report documents → OCR runs automatically
- Patient Registry → click any patient → full detail view (demographics, credentials, prescriptions from doctor, uploaded docs, clinical notes)

### 🩺 Doctor Portal
- Load patient by ID → view all data
- **Rx Pad**: write prescriptions with live drug autocomplete (100+ drug database) → saved directly to patient record → visible in Management immediately
- Add clinical notes (6 note types)
- View OCR-processed lab reports
- Run AI analysis → Groq computes risk score, diagnosis, structured analysis → saved to MongoDB

### 👤 Patient Portal
- Auto-login using credentials given by Management
- **Overview**: diagnosis, risk score gauge, appointment, workflow status
- **AI Summary**: plain-English explanation of health: condition, medications, test results
- **MediBot Chatbot**: conversational AI grounded in their actual reports — with session memory
- **Prescriptions**: Rx pad view of doctor-prescribed medications
- **Documents**: list of uploaded lab reports

---

## 6. Feature Deep-Dive

### Auto-Account Creation
When Management registers a patient:
1. Patient document created in MongoDB with auto-incremented ID
2. `User` document created with `role: patient`, `username: P004`, `password: Jai@P004` (hashed with bcrypt)
3. Credentials returned **once** to Management to hand to patient
4. Password formula: `FirstThreeLetters@PatientID`

### OCR Pipeline
```
Upload file → Multer (disk) →
  If PDF  → pdf-parse → extractedText
  If JPG/PNG → Groq Vision (LLaMA 4 Scout) → extractedText
  If TXT → fs.readFileSync → extractedText
→ Store extractedText + ocrStatus in patient.uploadedFiles[]
```

### AI Risk Scoring (Evidence-Based Thresholds)
The AI is given explicit clinical cutoffs in the prompt:

| Finding | Risk Level Trigger |
|---|---|
| Hb < 8 g/dL or > 18 g/dL | HIGH |
| Fasting Glucose > 300 or HbA1c > 10% | HIGH |
| Systolic BP > 180 mmHg | HIGH |
| Creatinine > 5 mg/dL | HIGH |
| Platelets < 50,000 or > 1,000,000 | HIGH |
| Multiple concurrent abnormals | Escalate |
| Well-controlled chronic disease + normal labs | LOW |

Score range: 0–100. Levels: LOW (0–39), MODERATE (40–69), HIGH (70–100).

### Three-Layer JSON Parsing (AI responses)
Groq is asked to use `response_format: { type: "json_object" }` (JSON mode) and `||` pipe separators in analysis text instead of `\n`. Three fallback layers:
1. Direct `JSON.parse`
2. Regex-extract outermost `{...}` block, then parse
3. Regex-extract individual fields manually

### MediBot Chatbot Memory
- Frontend holds `messages[]` array in React state
- Every message sends the **full conversation history** to Groq
- Groq system prompt includes patient's complete medical context (OCR text, medications, doctor notes)
- This gives reliable session-level memory without any database storage for chat history

### Drug Autocomplete (Rx Pad)
- 100+ common drugs in a client-side array (antibiotics, cardiovascular, diabetes, GI, neurology, etc.)
- Filters from first 2 characters typed, shows top 8 matches
- Dropdown closes on outside click
- Selected drug auto-fills the name field

---

## 7. Database Schema

### Patient Document
```javascript
{
  id: "P001",               // auto-assigned
  name, age, gender, phone, email, address,
  bloodType, doctor, nextAppointment, lastVisit,
  diagnosis, riskScore, riskLevel,

  labs: [{
    name, value, unit, status, ref, date
  }],

  medications: [{           // written by doctor
    name, dose, freq, notes, refills, prescribed
  }],

  reports: [{               // doctor clinical notes
    date, type, summary, doctor
  }],

  uploadedFiles: [{         // uploaded by management
    name, type, date, size,
    storedPath,             // filename in /uploads
    extractedText,          // OCR output
    ocrStatus,              // "done" | "failed"
    notes
  }],

  trendData: []             // for future charts
}
```

### User Document
```javascript
{
  username,   // lowercase, unique (e.g. "p001")
  password,   // bcrypt hashed
  role,       // "management" | "doctor" | "patient"
  name,
  patientId,  // null for management/doctor, "P001" for patients
}
```

---

## 8. API Reference

### Auth
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/login` | None | Returns JWT + user object |

### Patients
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/patients` | mgmt, doctor | List all patients |
| GET | `/api/patients/:id` | all | Get patient (patients see own only) |
| POST | `/api/patients` | mgmt | Register patient + auto-create login |
| POST | `/api/patients/:id/medications` | doctor, mgmt | Add prescription |
| DELETE | `/api/patients/:id/medications/:idx` | doctor, mgmt | Remove prescription |
| POST | `/api/patients/:id/reports` | doctor, mgmt | Add clinical note |
| POST | `/api/patients/:id/files` | doctor, mgmt | Upload file + trigger OCR |
| DELETE | `/api/patients/:id/files/:idx` | doctor, mgmt | Remove file |

### AI
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/ai/analyze` | doctor, mgmt | Clinical risk analysis → saved to patient |
| POST | `/api/ai/patient-summary` | all | Plain-English summary for patient |
| POST | `/api/ai/chat` | all | MediBot chatbot (stateless, history in body) |

---

## 9. AI & OCR Pipeline

### Why Groq?
- Fastest LLM inference API (sub-second for chat)
- Supports LLaMA 3.3 70B (high clinical reasoning quality)
- Supports LLaMA 4 Scout with vision for medical image OCR
- `response_format: json_object` forces valid JSON output — eliminates parse errors

### Prompt Design Principles
1. **Doctor analysis**: Evidence-based thresholds in prompt, `||` separators to avoid JSON escape issues, low temperature (0.1) for consistency
2. **Patient summary**: Higher temperature (0.4) for warmth, explicit instruction to avoid jargon, structured with `||` separators
3. **Chatbot**: Full patient context in system prompt, conversation history in messages array, moderate temperature (0.5)

---

## 10. Security

| Feature | Implementation |
|---|---|
| Password hashing | bcryptjs, 10 salt rounds |
| Authentication | JWT, 8h expiry, stored in localStorage |
| Authorization | `protect` middleware (JWT verify) + `requireRole` (role check) |
| Role isolation | Patients can only access own record |
| File upload limit | 10MB, specific MIME types only |
| Credentials exposure | Patient password shown **once only** at registration; never stored in plaintext after |

---

## 11. Current Known Issues

| Issue | Status | Workaround |
|---|---|---|
| Seed patients (P001–P003) have `patientId: null` in User record | Fixed | Use `username` as fallback patientId |
| AI responses sometimes include extra prose before JSON | Fixed | 3-layer parsing + JSON mode |
| `pdf-parse` is CommonJS in an ESM project | Fixed | `createRequire` wrapper |
| Image OCR limited to Groq vision model quality | Known | Works well for printed reports, not handwritten |
| Chat history lost on page refresh | By design | Session memory only; persistent chat is a future feature |

---

## 12. Future Enhancements

### Short-Term
- [ ] **Persistent chat history** — store MediBot conversations in MongoDB per patient
- [ ] **Password reset** — Management can reset patient password and get new credentials
- [ ] **Notification system** — Email/SMS when AI analysis is complete or new document uploaded
- [ ] **Print Rx** — Print-formatted prescription PDF from the Rx pad

### Medium-Term
- [ ] **Appointment booking** — Patient books appointments from the portal
- [ ] **Vitals trend charts** — Over-time graphs for BP, glucose, HbA1c
- [ ] **Doctor-patient messaging** — Async secure messaging inside the platform
- [ ] **Multi-hospital support** — Tenant-based architecture for hospital networks

### Long-Term
- [ ] **Mobile app** (React Native) — Patient portal on iOS/Android
- [ ] **Wearable integration** — Auto-ingest vitals from smartwatch APIs
- [ ] **Differential diagnosis** — AI suggests possible diagnoses from lab patterns
- [ ] **Drug interaction checker** — AI flags dangerous combinations in Rx pad
- [ ] **Predictive analytics** — Risk trend forecasting over multiple visits

---

## 13. Environment Variables

Create `backend/.env`:

```env
MONGO_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/medibridge
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxx
JWT_SECRET=your_secure_random_secret_here
PORT=5000
```

---

## 14. Running Locally

### Prerequisites
- Node.js 18+
- MongoDB Atlas account (free tier works)
- Groq API key (free at console.groq.com)

### Setup

```bash
# 1. Backend
cd medibridge/backend
npm install
# Create .env with variables above
npm run dev    # runs on http://localhost:5000

# 2. Frontend (new terminal)
cd medibridge/frontend
npm install
npm run dev    # runs on http://localhost:5173
```

### Default Login Accounts (Seeded)
| Role | Username | Password |
|---|---|---|
| Management | `admin` | `admin123` |
| Doctor | `doctor1` | `doctor123` |
| Patient | `p001` | *(set at registration)* |

### Register a New Patient (End-to-End)
1. Log in as **Management** → Register Patient → copy credentials
2. Switch to **Management** → Upload Documents → upload a PDF/image lab report (OCR runs automatically)
3. Log in as **Doctor** → Load patient → Prescriptions tab → Write Rx
4. Log in as **Doctor** → AI Analysis tab → Run AI Analysis
5. Log in as **Patient** (using generated credentials) → View AI Summary + chat with MediBot

---

*MediBridge — Bridging healthcare with AI* 🏥
