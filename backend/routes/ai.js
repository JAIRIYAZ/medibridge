import express from "express";
import Groq from "groq-sdk";
import Patient from "../models/Patient.js";
import { protect, requireRole } from "../middleware/auth.js";
import upload from "../middleware/upload.js";
import multer from "multer";

const router = express.Router();

// Memory storage for medicine image analysis (base64 conversion)
const memoryUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

let _groq = null;
const getGroq = () => {
    if (!_groq) _groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    return _groq;
};

// ─── POST /api/ai/analyze ──────────────────────────────────────────────────────
router.post("/analyze", protect, requireRole("doctor", "management"), async (req, res) => {
    try {
        const { patientId } = req.body;
        if (!patientId) return res.status(400).json({ error: "patientId is required." });

        const patient = await Patient.findOne({ id: patientId.toUpperCase() });
        if (!patient) return res.status(404).json({ error: `Patient ${patientId} not found.` });

        const hasMeds = patient.medications.length > 0;
        const hasReports = patient.reports.length > 0;
        const hasFiles = patient.uploadedFiles.length > 0;
        const hasLabs = patient.labs && patient.labs.length > 0;

        if (!hasMeds && !hasReports && !hasFiles && !hasLabs) {
            return res.status(400).json({
                error: "No clinical data yet. Please upload lab reports or add medications first."
            });
        }

        // ── Build sections ─────────────────────────────────────────────────────────
        const documentSection = hasFiles
            ? patient.uploadedFiles.map((f, i) => {
                let block = `--- Document ${i + 1}: "${f.name}" | Type: ${f.type} | Date: ${f.date}`;
                if (f.notes) block += ` | Notes: ${f.notes}`;
                block += " ---\n";
                block += (f.extractedText && f.extractedText.length > 10)
                    ? f.extractedText
                    : "(File uploaded but no text could be extracted — likely a scanned image without OCR data)";
                return block;
            }).join("\n\n")
            : "No documents uploaded.";

        const medSection = hasMeds
            ? patient.medications.map((m, i) =>
                `${i + 1}. ${m.name}${m.dose ? " " + m.dose : ""}${m.freq ? ", " + m.freq : ""}${m.notes ? " (" + m.notes + ")" : ""}`
            ).join("\n")
            : "None prescribed.";

        const reportSection = hasReports
            ? patient.reports.map((r, i) =>
                `${i + 1}. [${r.date}] ${r.type}: ${r.summary} — Dr. ${r.doctor}`
            ).join("\n")
            : "None.";

        const labSection = hasLabs
            ? patient.labs.map(l =>
                `${l.name}: ${l.value} ${l.unit} [Status: ${l.status}] (Reference: ${l.ref})`
            ).join("\n")
            : "None manually entered — refer to uploaded documents.";

        // ── Prompt ────────────────────────────────────────────────────────────────
        const systemPrompt = `You are a senior clinical analyst AI providing comprehensive medical analysis for physicians. Analyze the patient data and respond ONLY in valid JSON with this exact shape:
{
  "riskScore": <0-100>,
  "riskLevel": "LOW|MODERATE|HIGH",
  "requiresImmediateAttention": <true|false>,
  "confidence": <0-100>,
  "primaryDiagnosis": "<string>",
  "icd10Codes": ["<code> - <name>"],
  "differentialDiagnosis": ["<condition>: <reasoning>"],
  "abnormalFindings": [{ "finding": "<name>", "value": "<val>", "severity": "mild|moderate|severe", "note": "<clinical note>" }],
  "recommendedActions": ["<action>"],
  "trendInsights": "<patterns from history or null>",
  "detailedReportAnalysis": [
    {
      "reportName": "<document name>",
      "reportType": "<Lab Report|X-Ray|Allergy Test|etc>",
      "reportDate": "<date>",
      "keyFindings": ["<finding 1>", "<finding 2>"],
      "labValues": [
        {
          "test": "<test name>",
          "value": "<value with unit>",
          "referenceRange": "<normal range>",
          "status": "normal|abnormal|critical",
          "clinicalSignificance": "<what this means for the patient>"
        }
      ],
      "interpretation": "<detailed clinical interpretation of this specific report>",
      "concerns": ["<any concerns or red flags from this report>"]
    }
  ],
  "medicationReview": {
    "currentMedications": ["<medication analysis>"],
    "drugInteractions": ["<potential interactions>"],
    "prescriptionRecommendations": ["<suggestions for treatment>"]
  },
  "comprehensiveAnalysis": "<DETAILED multi-paragraph analysis covering: ||1. OVERVIEW: Patient presentation summary||2. INDIVIDUAL REPORT REVIEWS: Detailed analysis of each uploaded document with specific values and findings||3. LAB VALUE INTERPRETATION: Clinical significance of all test results||4. DIAGNOSTIC REASONING: Step-by-step diagnostic logic||5. RISK ASSESSMENT: Specific risk factors identified||6. CLINICAL RECOMMENDATIONS: Detailed next steps and monitoring plan||Use || as paragraph separator>"
}

CRITICAL INSTRUCTIONS:
1. THOROUGHLY ANALYZE EACH UPLOADED DOCUMENT INDIVIDUALLY - doctors need detailed review of every report
2. Extract and interpret ALL lab values with their clinical significance
3. Identify specific abnormal findings with exact values from the reports
4. Provide comprehensive diagnostic reasoning, not just conclusion
5. Include specific test results in your analysis (e.g., "HgB IgE: 180 IU/mL, elevated indicating allergic response")
6. Review medications for appropriateness and interactions
7. Give actionable, specific recommendations

THRESHOLDS — mark HIGH if any triggered:
Hb <8 or >18 | Glucose >300 or HbA1c >10% | Systolic BP >180 | Creatinine >5 | Platelets <50k or >1M | IgE >150 IU/mL (severe allergy)

RULES:
- If 2+ organ systems are abnormal, escalate risk by one tier
- If same value is worse across multiple visits, add TRENDING UP in the note
- Set requiresImmediateAttention to true for any HIGH finding or critical values
- Always output a confidence score based on how complete the data is
- Make comprehensiveAnalysis DETAILED (500+ words) with specific findings from each report
- No text before or after the JSON. JSON only.`;

        const prompt = `${systemPrompt}

## PATIENT DEMOGRAPHICS
Name: ${patient.name}
Age: ${patient.age} years | Gender: ${patient.gender} | Blood Group: ${patient.bloodType || "Unknown"}
Current Diagnosis on Record: ${patient.diagnosis}

## UPLOADED MEDICAL DOCUMENTS (Primary Data — read carefully)
${documentSection}

## CURRENT MEDICATIONS / PRESCRIPTION
${medSection}

## DOCTOR CLINICAL NOTES
${reportSection}

## MANUALLY ENTERED LAB VALUES
${labSection}`;

        const completion = await getGroq().chat.completions.create({
            model: "llama-3.3-70b-versatile",
            messages: [
                {
                    role: "system",
                    content: "You are an expert clinical AI assistant providing comprehensive analysis for physicians. Return ONLY a valid JSON object matching the exact shape specified. Provide detailed, thorough analysis of all reports and findings. No markdown, no code blocks, no extra text. JSON must be parseable by JSON.parse()."
                },
                { role: "user", content: prompt }
            ],
            temperature: 0.1,
            max_tokens: 4000,
            response_format: { type: "json_object" },
        });

        const raw = completion.choices[0]?.message?.content?.trim() || "{}";
        console.log("Groq raw (first 400 chars):", raw.slice(0, 400));

        // ── Three-layer JSON parsing ──────────────────────────────────────────────
        let parsed = null;

        // Layer 1: straight parse (json_object mode should always give this)
        try { parsed = JSON.parse(raw); } catch { /* fall through */ }

        // Layer 2: extract outermost {...} block
        if (!parsed) {
            try {
                const m = raw.match(/\{[\s\S]*\}/);
                if (m) parsed = JSON.parse(m[0]);
            } catch { /* fall through */ }
        }

        // Layer 3: regex field extraction
        if (!parsed || typeof parsed !== "object") {
            console.warn("All JSON parse layers failed — extracting via regex.");
            const numMatch = raw.match(/"riskScore"\s*:\s*(\d+)/);
            const lvlMatch = raw.match(/"riskLevel"\s*:\s*"(LOW|MODERATE|HIGH)"/i);
            const diagMatch = raw.match(/"diagnosis"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/);
            const anlyMatch = raw.match(/"analysis"\s*:\s*"([\s\S]+?)"\s*[,}]/);
            parsed = {
                riskScore: numMatch ? parseInt(numMatch[1]) : 30,
                riskLevel: lvlMatch ? lvlMatch[1].toUpperCase() : "LOW",
                diagnosis: diagMatch ? diagMatch[1] : patient.diagnosis,
                analysis: anlyMatch ? anlyMatch[1] : raw,
            };
        }

        const score = Math.min(100, Math.max(0, Number(parsed.riskScore) || 0));
        const level = ["LOW", "MODERATE", "HIGH"].includes(String(parsed.riskLevel || "").toUpperCase())
            ? String(parsed.riskLevel).toUpperCase() : "LOW";
        // Support both old "diagnosis" and new "primaryDiagnosis" field
        const diagnosis = String(parsed.primaryDiagnosis || parsed.diagnosis || patient.diagnosis).slice(0, 300);

        // Convert || separators → readable section breaks for comprehensiveAnalysis
        const analysis = String(parsed.comprehensiveAnalysis || parsed.analysis || "Analysis not available.")
            .replace(/\s*\|\|\s*/g, "\n\n")
            .replace(/\\n/g, "\n");

        // Save to MongoDB
        await Patient.findOneAndUpdate(
            { id: patient.id },
            { riskScore: score, riskLevel: level, diagnosis }
        );

        res.json({
            riskScore: score,
            riskLevel: level,
            diagnosis,
            analysis,
            // Pass through the richer fields from the new prompt shape
            requiresImmediateAttention: !!parsed.requiresImmediateAttention,
            confidence: Number(parsed.confidence) || null,
            icd10Codes: Array.isArray(parsed.icd10Codes) ? parsed.icd10Codes : [],
            differentialDiagnosis: Array.isArray(parsed.differentialDiagnosis) ? parsed.differentialDiagnosis : [],
            abnormalFindings: Array.isArray(parsed.abnormalFindings) ? parsed.abnormalFindings : [],
            recommendedActions: Array.isArray(parsed.recommendedActions) ? parsed.recommendedActions : [],
            trendInsights: parsed.trendInsights || null,
            // New detailed fields
            detailedReportAnalysis: Array.isArray(parsed.detailedReportAnalysis) ? parsed.detailedReportAnalysis : [],
            medicationReview: parsed.medicationReview || { currentMedications: [], drugInteractions: [], prescriptionRecommendations: [] },
            dataUsed: {
                documents: patient.uploadedFiles.length,
                ocrExtracted: patient.uploadedFiles.filter(f => f.ocrStatus === "done").length,
                medications: patient.medications.length,
                reports: patient.reports.length,
            },
            model: completion.model,
            tokens: completion.usage,
        });

    } catch (err) {
        console.error("Groq AI error:", err);
        res.status(500).json({ error: "AI analysis failed. " + (err.message || "") });
    }
});

// ─── POST /api/ai/patient-summary ─────────────────────────────────────────────
// Returns a plain-English, patient-friendly summary of their health status.
// Explains: condition, medications, what reports show — in simple words.
router.post("/patient-summary", protect, async (req, res) => {
    try {
        const { patientId } = req.body;
        if (!patientId) return res.status(400).json({ error: "patientId required." });

        const patient = await Patient.findOne({ id: patientId.toUpperCase() });
        if (!patient) return res.status(404).json({ error: "Patient not found." });

        const docSection = patient.uploadedFiles.length > 0
            ? patient.uploadedFiles.map((f, i) => {
                let b = `Document ${i + 1}: ${f.name} (${f.type}, ${f.date})`;
                if (f.extractedText?.length > 10) b += `\n${f.extractedText}`;
                return b;
            }).join("\n\n")
            : "No documents uploaded yet.";

        const medSection = patient.medications.length > 0
            ? patient.medications.map(m => `${m.name} ${m.dose} — ${m.freq}${m.notes ? " (" + m.notes + ")" : ""}`).join("\n")
            : "No medications prescribed yet.";

        const systemPrompt = `You are a friendly health assistant explaining a patient's health directly to them.

RULES:
- Write at a 7th grade reading level
- No medical jargon. If you must use a medical term, explain it in simple words right after
- If riskLevel is LOW: be warm and reassuring
- If riskLevel is MODERATE: be calm and clear
- If riskLevel is HIGH: be direct and supportive, focus on next steps
- For each medication, explain what it does in one simple sentence

Respond ONLY in valid JSON:
{
  "headline": "<1 sentence capturing their overall health>",
  "overview": "<2-3 sentence plain English summary>",
  "whatIsGood": "<positive findings in simple words>",
  "whatToWatch": "<concerns to monitor in simple words>",
  "medications": [{ "name": "<drug name>", "plainExplanation": "<what it does simply, e.g. Metformin helps your body use sugar better>" }],
  "nextSteps": "<what the patient should do next>"
}

No text before or after the JSON. JSON only.`;

        const prompt = `${systemPrompt}

PATIENT NAME: ${patient.name}, Age: ${patient.age}, Gender: ${patient.gender}
DIAGNOSIS: ${patient.diagnosis}
RISK LEVEL: ${patient.riskLevel} (Score: ${patient.riskScore}/100)

MEDICAL DOCUMENTS:
${docSection}

CURRENT MEDICATIONS:
${medSection}`;

        const completion = await getGroq().chat.completions.create({
            model: "llama-3.3-70b-versatile",
            messages: [
                { role: "system", content: "You are a kind, empathetic health assistant. Return ONLY valid JSON matching the exact shape in the prompt. No markdown, no code fences, no extra text." },
                { role: "user", content: prompt },
            ],
            temperature: 0.4,
            max_tokens: 1200,
            response_format: { type: "json_object" },
        });

        const raw = completion.choices[0]?.message?.content?.trim() || "{}";
        let summaryData = null;
        try { summaryData = JSON.parse(raw); } catch { summaryData = null; }

        // Fallback: if JSON failed, wrap raw text in expected shape
        if (!summaryData || typeof summaryData !== "object") {
            summaryData = {
                headline: `${patient.name}'s current health status`,
                overview: raw,
                whatIsGood: "",
                whatToWatch: "",
                medications: [],
                nextSteps: "Please consult your doctor for further guidance.",
            };
        }

        res.json({ ...summaryData, diagnosis: patient.diagnosis, riskScore: patient.riskScore, riskLevel: patient.riskLevel });
    } catch (err) {
        console.error("Patient summary error:", err);
        res.status(500).json({ error: "Failed to generate summary. " + err.message });
    }
});

// ─── POST /api/ai/chat ────────────────────────────────────────────────────────
// Conversational chatbot for the patient - supports Tamil and English
// Frontend sends { patientId, messages: [{role, content}, ...], language: "ta" | "en" }
// Full history is forwarded to Groq — this gives session-level memory.
router.post("/chat", protect, async (req, res) => {
    try {
        const { patientId, messages, language = "en" } = req.body;
        if (!patientId || !Array.isArray(messages)) {
            return res.status(400).json({ error: "patientId and messages array required." });
        }

        const patient = await Patient.findOne({ id: patientId.toUpperCase() });
        if (!patient) return res.status(404).json({ error: "Patient not found." });

        // Build patient context to include in system prompt
        const docTexts = patient.uploadedFiles
            .filter(f => f.extractedText?.length > 10)
            .map(f => `[${f.name} - ${f.type} - ${f.date}]:\n${f.extractedText}`)
            .join("\n\n");

        const meds = patient.medications.length > 0
            ? patient.medications.map(m => `${m.name} ${m.dose} ${m.freq}${m.notes ? " - " + m.notes : ""}`).join("; ")
            : "None";

        const notes = patient.reports.length > 0
            ? patient.reports.map(r => `${r.type}: ${r.summary}`).join(" | ")
            : "None";

        // Tamil-specific system prompt
        const tamilSystemPrompt = `நீங்கள் MediBot, ${patient.name} க்கான அன்பான மற்றும் உதவிகரமான சுகாதார AI உதவியாளர்.

உங்கள் பணி:
1. நோயாளியின் பதிவுகளை படித்து, அவர்களின் சுகாதார நிலையை எளிமையாக விளக்குங்கள்
2. Lab values, test results, medications பற்றி தெளிவான பதில்கள் கொடுங்கள்
3. நோயாளியின் diagnosis மற்றும் risk level அடிப்படையில் உதவிகரமான ஆலோசனைகள் கொடுங்கள்
4. ஆபத்தான அறிகுறிகள் இருந்தால் உடனடி மருத்துவ உதவி பெறச் சொல்லுங்கள்

விதிகள்:
- OCR lab reports-இல் இருந்து values எடுத்து விளக்கலாம்
- Diagnosis அடிப்படையில் general healthy lifestyle tips கொடுக்கலாம் (உணவு, உடற்பயிற்சி)
- புதிய நோய் diagnose செய்யாதீர்கள்
- எளிய தமிழில் பேசுங்கள், medical terms ஆங்கிலத்தில்

நோயாளி தகவல்கள்:
பெயர்: ${patient.name} | வயது: ${patient.age} | இரத்த வகை: ${patient.bloodType}
மருத்துவர்: ${patient.doctor || 'தகவல் இல்லை'}
நோய்: ${patient.diagnosis} | ரிஸ்க்: ${patient.riskLevel} (${patient.riskScore}/100)
மருந்துகள்: ${meds}
ஆய்வக முடிவுகள்:
${docTexts || 'இன்னும் lab reports upload ஆகவில்லை'}
மருத்துவர் குறிப்புகள்: ${notes}

உதாரணங்கள்:
- "என் doctor யாரு?" → "${patient.doctor || 'உங்கள் பதிவில் doctor தகவல் இல்லை'}"
- "என் glucose என்ன?" → OCR text-இல் glucose value தேடி, அது normal-ஆ என்று சொல்லுங்கள்
- "எந்த உணவு சாப்பிடலாம்?" → Diagnosis அடிப்படையில் healthy foods suggest செய்யுங்கள் (e.g., hypertension-க்கு low salt)
- "மருந்து explain பண்ணுங்க" → Medications list-இல் இருந்து ஒவ்வொன்றும் எதற்கு என்று சொல்லுங்கள்`;

        // English system prompt
        const englishSystemPrompt = `You are MediBot, a helpful and caring AI health assistant for ${patient.name}.

Your role:
1. Read the patient's records and explain their health status clearly
2. Answer questions about lab values, test results, and medications
3. Provide helpful advice based on their diagnosis and risk level
4. Alert them to seek immediate medical help if they mention dangerous symptoms

Guidelines:
- Extract and explain values from OCR lab reports
- Give general healthy lifestyle tips based on diagnosis (diet, exercise)
- Never diagnose new conditions
- Write in simple, clear language

PATIENT INFORMATION:
Name: ${patient.name} | Age: ${patient.age} | Blood Type: ${patient.bloodType}
Assigned Doctor: ${patient.doctor || 'Not assigned yet'}
Diagnosis: ${patient.diagnosis} | Risk: ${patient.riskLevel} (${patient.riskScore}/100)
Medications: ${meds}
Lab Results (from uploaded reports):
${docTexts || 'No lab reports uploaded yet'}
Doctor Notes: ${notes}

Examples:
- "Who is my doctor?" → "${patient.doctor || 'No doctor is assigned to you yet. Please contact hospital staff.'}"
- "What's my glucose level?" → Search OCR text for glucose value, explain if it's normal
- "What food should I eat?" → Suggest healthy foods based on diagnosis (e.g., low salt for hypertension)
- "Explain my medications" → List each medication from the medication list and explain what it treats

Be helpful, warm, and conversational. If information is truly missing, suggest uploading reports or asking their doctor.`;

        const systemPrompt = language === "ta" ? tamilSystemPrompt : englishSystemPrompt;

        const completion = await getGroq().chat.completions.create({
            model: "llama-3.3-70b-versatile",
            messages: [
                { role: "system", content: systemPrompt },
                ...messages,  // Full conversation history from frontend = session memory
            ],
            temperature: 0.5,
            max_tokens: 600,
        });

        const reply = completion.choices[0]?.message?.content?.trim() || 
            (language === "ta" ? "எனக்கு தெரியவில்லை. தயவுசெய்து உங்கள் மருத்துவரை கலந்தாலோசியுங்கள்." : "I'm not sure about that. Please consult your doctor.");
        
        res.json({ reply });

    } catch (err) {
        console.error("Chat error:", err);
        res.status(500).json({ error: "Chat failed. " + err.message });
    }
});

// ─── POST /api/ai/clean-note ──────────────────────────────────────────────────
// Cleans up raw voice-to-text doctor notes via Groq.
router.post("/clean-note", protect, async (req, res) => {
    try {
        const { rawTranscript } = req.body;
        if (!rawTranscript || !rawTranscript.trim()) {
            return res.status(400).json({ error: "rawTranscript is required" });
        }

        const completion = await getGroq().chat.completions.create({
            model: "llama-3.3-70b-versatile",
            messages: [
                {
                    role: "system",
                    content: `You are a medical transcription editor. Your job is to clean up voice-to-text doctor notes.
Rules:
1. Fix grammar, punctuation, and spelling mistakes
2. Expand obvious medical abbreviations (bp → blood pressure, hr → heart rate, etc.)
3. Format numbers correctly (140 milligrams per deciliter → 140 mg/dL)
4. Remove filler words (um, uh, like, you know)
5. NEVER change, add, or remove any medical facts, values, or clinical decisions
6. Keep the same meaning and all patient details exactly as stated
7. Return ONLY the cleaned note text — no explanations, no commentary, no quotes`,
                },
                { role: "user", content: rawTranscript.trim() },
            ],
            temperature: 0.1,
            max_tokens: 600,
        });

        const cleaned = completion.choices[0]?.message?.content?.trim() || rawTranscript;
        res.json({ cleaned });
    } catch (err) {
        console.error("Clean note error:", err);
        res.status(500).json({ error: "Failed to clean note" });
    }
});

// ─── POST /api/ai/medicine-scan ───────────────────────────────────────────────
router.post("/medicine-scan", protect, memoryUpload.single('medicineImage'), async (req, res) => {
    try {
        const patientId = req.body.patientId || req.user.patientId;
        const patient = await Patient.findOne({ id: patientId });
        
        if (!patient) return res.status(404).json({ error: 'Patient not found' });

        const groq = getGroq();

        // GROQ VISION OCR (extract medicine info from image)
        const visionResponse = await groq.chat.completions.create({
            model: 'meta-llama/llama-4-scout-17b-16e-instruct',
            messages: [{
                role: 'user',
                content: [
                    { 
                        type: 'text', 
                        text: 'You are a medical OCR system. Extract medicine name, dosage, and frequency from this medicine strip.\n\nRETURN ONLY VALID JSON IN THIS EXACT FORMAT (no explanation, no markdown):\n{"drug":"Medicine Name","dosage":"500mg","frequency":"TDS"}\n\nIf you cannot read the text clearly, use: {"drug":"Unknown","dosage":"Unknown","frequency":"Unknown"}' 
                    },
                    { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${req.file.buffer.toString('base64')}` } }
                ]
            }],
            temperature: 0,
            max_tokens: 150
        });

        // Clean and extract JSON from response
        const extractJSON = (str) => {
            let cleaned = str.trim();
            // Remove markdown code fences
            cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
            // Find JSON object
            const match = cleaned.match(/\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/);
            if (match) return match[0];
            return cleaned;
        };

        let medicine;
        try {
            medicine = JSON.parse(extractJSON(visionResponse.choices[0].message.content));
        } catch (e) {
            // Fallback if OCR fails
            medicine = { drug: "Unknown Medicine", dosage: "N/A", frequency: "As prescribed" };
        }

        // RISK ANALYSIS vs patient labs
        const riskPrompt = `You are a medical safety AI. Analyze if this medicine is safe for the patient.

PATIENT DATA:
- Lab Results: ${patient.uploadedFiles.map(f=>f.extractedText).slice(0, 3).join(' | ') || 'No lab data'}
- Risk Score: ${patient.riskScore || 'Unknown'}
- Diagnosis: ${patient.diagnosis || 'Not specified'}

NEW MEDICATION:
- Drug: ${medicine.drug}
- Dosage: ${medicine.dosage}
- Frequency: ${medicine.frequency}

RETURN ONLY VALID JSON (no explanation, no markdown):
{"safe":true,"risk":15,"reason":"No contraindications found","alternative":""}

OR if unsafe:
{"safe":false,"risk":65,"reason":"Drug interaction with existing condition","alternative":"Safer alternative name"}`;

        const riskResponse = await groq.chat.completions.create({
            model: 'llama-3.3-70b-versatile',
            messages: [{ role: 'user', content: riskPrompt }],
            temperature: 0.1,
            max_tokens: 200
        });

        let analysis;
        try {
            analysis = JSON.parse(extractJSON(riskResponse.choices[0].message.content));
        } catch (e) {
            // Fallback safety analysis
            analysis = { 
                safe: true, 
                risk: 10, 
                reason: "Unable to perform detailed analysis. Please consult your doctor.", 
                alternative: "" 
            };
        }
        res.json({ medicine, analysis, patientId });
        
    } catch (error) {
        console.error('Medicine scan error:', error);
        res.status(500).json({ error: error.message });
    }
});

export default router;


