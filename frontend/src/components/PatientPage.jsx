import { useState, useEffect, useRef } from "react";
import { getPatient, getPatientSummary, chatWithAI, getPatientAppointments, updateAppointmentStatus, scanMedicine, requestMedicineOverride, getMedicineOverrides } from "../api";
import { Card, NavBar, Badge, Spinner, riskBadge } from "./UI";
import { AppointmentWizard } from "./AppointmentWizard";
import api from "../api";

const TABS = [
    { id: "overview", label: "🏥 Overview" },
    { id: "voice-ta", label: "🎤 Voice AI" },
    { id: "ai-summary", label: "🤖 AI Summary" },
    { id: "chat", label: "💬 Ask MediBot" },
    { id: "appointments", label: "📅 Appointments" },
    { id: "rx", label: "💊 Prescriptions" },
    { id: "documents", label: "📁 Documents" },
];

// ── Markdown-lite renderer for AI text ───────────────────────────────────────
function AiSection({ text }) {
    return (
        <div>
            {text.split("\n\n").map((block, i) => {
                const colon = block.indexOf(":");
                const heading = colon > -1 && colon < 40 ? block.slice(0, colon) : null;
                const body = heading ? block.slice(colon + 1).trim() : block;
                return (
                    <div key={i} style={{ marginBottom: 20 }}>
                        {heading && (
                            <div style={{ fontWeight: 800, color: "#0f766e", fontSize: 13, textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 6 }}>
                                {heading}
                            </div>
                        )}
                        <div style={{ fontSize: 15, color: "#1e293b", lineHeight: 1.9 }}>{body}</div>
                    </div>
                );
            })}
        </div>
    );
}

// ── MEDICINE SCANNER COMPONENT ──────────────────────────────────────────────
function MedicineScanner({ patientId }) {
    const [scanning, setScanning] = useState(false);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [countdown, setCountdown] = useState(5);
    const [overrideRequested, setOverrideRequested] = useState(false);
    const [overrideStatus, setOverrideStatus] = useState(null); // null | 'pending' | 'approved' | 'rejected'
    const [doctorResponse, setDoctorResponse] = useState(null);
    const [currentOverrideId, setCurrentOverrideId] = useState(null);
    const videoRef = useRef();
    const canvasRef = useRef();
    const streamRef = useRef(null);
    const intervalRef = useRef(null);
    const timeoutRef = useRef(null);

    const handleProceed = () => {
        alert('✅ Medicine approved! You can proceed to take this medication as prescribed.');
        setResult(null);
        setOverrideRequested(false);
        setOverrideStatus(null);
        setDoctorResponse(null);
        setCurrentOverrideId(null);
    };

    const checkDoctorResponse = async () => {
        console.log('=== Checking Doctor Response ===');
        console.log('Patient ID:', patientId);
        console.log('Current medicine:', result?.medicine);
        
        setLoading(true);
        try {
            const overrides = await getMedicineOverrides(patientId);
            console.log('📋 All overrides received:', overrides);
            console.log('📋 Total overrides:', overrides.length);
            
            // Find the override that matches the current medicine
            const matchingOverride = overrides.find(o => {
                console.log('Checking override:', o);
                console.log('  - Medicine:', o.medicine);
                console.log('  - Status:', o.status);
                console.log('  - Has doctorResponse:', !!o.doctorResponse);
                
                return o.medicine.drug === result.medicine.drug && 
                       o.medicine.dosage === result.medicine.dosage;
            });
            
            console.log('✅ Matching override found:', matchingOverride);
            
            if (matchingOverride) {
                if (matchingOverride.status !== 'pending' && matchingOverride.doctorResponse) {
                    console.log('🎉 Doctor has responded!');
                    console.log('Response:', matchingOverride.doctorResponse);
                    
                    setOverrideStatus(matchingOverride.status);
                    setDoctorResponse(matchingOverride.doctorResponse);
                    setCurrentOverrideId(matchingOverride._id);
                    alert('✅ Doctor has responded! Check the response below.');
                } else if (matchingOverride.status === 'pending') {
                    console.log('⏳ Still pending - no doctor response yet');
                    alert('⏳ Doctor has not yet responded. Please wait and try again in a moment.');
                } else {
                    console.log('❓ Override found but no doctor response');
                    alert('⚠️ Request found but no doctor response. Status: ' + matchingOverride.status);
                }
            } else {
                console.log('❌ No matching override found');
                console.log('Looking for:', result.medicine);
                console.log('Available overrides:');
                overrides.forEach((o, i) => {
                    console.log(`  ${i + 1}. ${o.medicine.drug} ${o.medicine.dosage} - ${o.status}`);
                });
                alert('⚠️ No override request found for this medicine. Please try sending the request again.');
            }
        } catch (error) {
            console.error('❌ Error checking override status:', error);
            alert('Failed to check status: ' + (error.response?.data?.error || error.message));
        }
        setLoading(false);
    };

    const handleDoctorOverride = async () => {
        console.log('=== Sending Doctor Override Request ===');
        console.log('Patient ID:', patientId);
        console.log('Medicine:', result.medicine);
        console.log('Risk Analysis:', result.analysis);
        
        setLoading(true);
        try {
            const response = await requestMedicineOverride(patientId, result.medicine, result.analysis);
            console.log('✅ Override request sent successfully:', response);
            
            setOverrideRequested(true);
            setOverrideStatus('pending');
            
            alert('✅ Request sent to your doctor!\n\nClick the "Check Doctor Response" button below to see if the doctor has replied.\n\nThe system will also auto-check every 3 seconds.');
        } catch (error) {
            console.error('❌ Failed to send override request:', error);
            alert('Failed to send override request: ' + (error.response?.data?.error || error.message));
        }
        setLoading(false);
    };

    // Auto-check for doctor responses periodically when pending
    useEffect(() => {
        if (!overrideRequested || overrideStatus !== 'pending' || !result) {
            console.log('Auto-check skipped:', { overrideRequested, overrideStatus, hasResult: !!result });
            return;
        }

        console.log('🔄 Starting auto-check interval (every 3 seconds)');

        const checkInterval = setInterval(async () => {
            console.log('⏰ Auto-checking for doctor response...');
            try {
                const overrides = await getMedicineOverrides(patientId);
                console.log('  📋 Overrides retrieved:', overrides.length);
                
                const matchingOverride = overrides.find(o => 
                    o.medicine.drug === result.medicine.drug && 
                    o.medicine.dosage === result.medicine.dosage
                );
                
                console.log('  🔍 Matching override:', matchingOverride ? 'Found' : 'Not found');
                
                if (matchingOverride) {
                    console.log('  📌 Status:', matchingOverride.status);
                    console.log('  📌 Has response:', !!matchingOverride.doctorResponse);
                }
                
                if (matchingOverride && matchingOverride.status !== 'pending' && matchingOverride.doctorResponse) {
                    console.log('  🎉 Doctor response AUTO-DETECTED!');
                    console.log('  Response details:', matchingOverride.doctorResponse);
                    
                    setOverrideStatus(matchingOverride.status);
                    setDoctorResponse(matchingOverride.doctorResponse);
                    setCurrentOverrideId(matchingOverride._id);
                    clearInterval(checkInterval);
                    
                    // Show browser notification if available
                    if (window.Notification && Notification.permission === 'granted') {
                        new Notification('Doctor Response Received', {
                            body: 'Your doctor has responded to your medicine query!',
                            icon: '💊'
                        });
                    }
                }
            } catch (error) {
                console.error('  ❌ Auto-check error:', error);
            }
        }, 3000); // Check every 3 seconds

        return () => {
            console.log('🛑 Stopping auto-check interval');
            clearInterval(checkInterval);
        };
    }, [overrideRequested, overrideStatus, patientId, result]);

    const cancelScan = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
        }
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
        }
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
        }
        setScanning(false);
        setLoading(false);
        setCountdown(5);
    };

    const scanMedicine = async () => {
        setScanning(true);
        setCountdown(5);
        
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { facingMode: 'environment', width: 640, height: 480 } 
            });
            
            streamRef.current = stream;
            videoRef.current.srcObject = stream;
            videoRef.current.play();

            // COUNTDOWN TIMER
            intervalRef.current = setInterval(() => {
                setCountdown(prev => {
                    if (prev <= 1) {
                        clearInterval(intervalRef.current);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);

            // AUTO SNAPSHOT after 5s
            timeoutRef.current = setTimeout(async () => {
                canvasRef.current.width = 640;
                canvasRef.current.height = 480;
                canvasRef.current.getContext('2d').drawImage(videoRef.current, 0, 0);
                
                canvasRef.current.toBlob(async (blob) => {
                    const formData = new FormData();
                    formData.append('medicineImage', blob, 'medicine.jpg');
                    formData.append('patientId', patientId);
                    
                    setLoading(true);
                    try {
                        const response = await api.post('/ai/medicine-scan', formData, {
                            headers: { 'Content-Type': 'multipart/form-data' }
                        });
                        
                        // Check if medicine was detected
                        if (response.data.medicine.drug === "Unknown Medicine" || response.data.medicine.drug === "Unknown") {
                            alert('⚠️ No medicine detected! Please:\n\n1. Hold the medicine strip/packet close to camera\n2. Ensure good lighting\n3. Medicine text should be clearly visible\n4. Try again!');
                            setResult(null);
                        } else {
                            setResult(response.data);
                        }
                    } catch (e) {
                        alert('Analysis failed: ' + (e.response?.data?.error || e.message));
                    }
                    setLoading(false);
                    
                    if (streamRef.current) {
                        streamRef.current.getTracks().forEach(track => track.stop());
                    }
                    setScanning(false);
                }, 'image/jpeg', 0.8);
            }, 5000);
        } catch (e) {
            alert('Camera access denied: ' + e.message);
            setScanning(false);
        }
    };

    return (
        <div style={{
            padding: '24px', margin: '20px 0', border: '3px solid #2196F3',
            borderRadius: '20px', background: 'linear-gradient(135deg, #e3f2fd 0%, #f3e5f5 100%)',
            textAlign: 'center', boxShadow: '0 10px 40px rgba(33,150,243,0.3)'
        }}>
            <h3 style={{ color: '#1976D2', margin: '0 0 20px 0', fontSize: 22, fontWeight: 800 }}>📸 Medicine Safety Scanner</h3>
            
            {!scanning && !result && (
                <div>
                    <p style={{ color: '#666', fontSize: '15px', marginBottom: '16px', lineHeight: 1.6 }}>
                        ✅ Point your <strong>back camera</strong> at medicine strip<br/>
                        ✅ Make sure text is <strong>clearly visible</strong><br/>
                        ✅ Hold steady for <strong>5 seconds</strong>
                    </p>
                    <button onClick={scanMedicine} style={{
                        padding: '20px 40px', fontSize: '20px', fontWeight: 'bold',
                        background: '#2196F3', color: 'white', border: 'none',
                        borderRadius: '50px', cursor: 'pointer',
                        boxShadow: '0 8px 30px rgba(33,150,243,0.4)'
                    }}>
                        🎥 Start Medicine Scanner
                    </button>
                </div>
            )}

            {scanning && (
                <div>
                    <video ref={videoRef} style={{ 
                        width: '100%', maxWidth: '500px', 
                        borderRadius: '16px', border: '4px solid #4CAF50' 
                    }} autoPlay />
                    <canvas ref={canvasRef} style={{ display: 'none' }} />
                    
                    {countdown > 0 && (
                        <div style={{
                            marginTop: 20,
                            fontSize: 48,
                            fontWeight: 900,
                            color: '#FF5722',
                            animation: 'pulse 1s infinite'
                        }}>
                            {countdown}
                        </div>
                    )}
                    
                    <p style={{ color: '#4CAF50', fontSize: '18px', fontWeight: 'bold', marginTop: 16 }}>
                        📷 {countdown > 0 ? `Hold medicine strip steady - Capturing in ${countdown}s` : 'Capturing...'}
                    </p>
                    
                    <button onClick={cancelScan} style={{
                        marginTop: '16px', padding: '12px 28px',
                        background: '#F44336', color: 'white', border: 'none',
                        borderRadius: '8px', cursor: 'pointer', fontWeight: 600,
                        fontSize: '16px'
                    }}>
                        ❌ Cancel
                    </button>
                </div>
            )}

            {loading && <p style={{ color: '#FF9800', fontSize: '22px', fontWeight: 700 }}>🔍 AI Pharmacist Analyzing...</p>}

            {result && (
                <div>
                    <h4 style={{ color: '#1976D2', fontSize: '24px', marginBottom: 20 }}>
                        ✅ Detected: <strong>{result.medicine.drug} {result.medicine.dosage}</strong>
                    </h4>
                    
                    <div style={{
                        padding: '24px', borderRadius: '16px', margin: '20px 0',
                        background: result.analysis.safe ? '#E8F5E8' : '#FFEBEE',
                        borderLeft: `8px solid ${result.analysis.safe ? '#4CAF50' : '#F44336'}`,
                        boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
                        textAlign: 'left'
                    }}>
                        <h3 style={{ 
                            margin: '0 0 16px 0', 
                            color: result.analysis.safe ? '#2E7D32' : '#D32F2F',
                            fontSize: '28px',
                            textAlign: 'center'
                        }}>
                            {result.analysis.safe ? '✅ SAFE TO TAKE' : '⚠️ RISK DETECTED'}
                        </h3>
                        <p style={{ fontSize: 16, marginBottom: 8 }}><strong>Risk Level:</strong> {result.analysis.risk}%</p>
                        <p style={{ fontSize: '16px', fontStyle: 'italic', color: '#555' }}>
                            {result.analysis.reason}
                        </p>
                        {result.analysis.alternative && (
                            <p style={{ fontSize: '18px', color: '#1976D2', fontWeight: 'bold', marginTop: 12 }}>
                                💊 Safer Alternative: {result.analysis.alternative}
                            </p>
                        )}
                    </div>

                    {!overrideRequested && (
                        <div style={{ display: 'flex', gap: '20px', justifyContent: 'center', marginTop: 20 }}>
                            <button onClick={handleProceed} style={{
                                padding: '16px 32px', background: '#4CAF50',
                                color: 'white', border: 'none', borderRadius: '12px',
                                fontSize: '18px', fontWeight: 'bold', cursor: 'pointer'
                            }}>
                                ✅ Safe - Proceed
                            </button>
                            <button onClick={handleDoctorOverride} disabled={loading} style={{
                                padding: '16px 32px', 
                                background: loading ? '#999' : '#F44336',
                                color: 'white', border: 'none', borderRadius: '12px',
                                fontSize: '18px', fontWeight: 'bold', 
                                cursor: loading ? 'not-allowed' : 'pointer'
                            }}>
                                👨‍⚕️ {loading ? 'Sending...' : 'Ask Doctor'}
                            </button>
                        </div>
                    )}

                    {overrideRequested && overrideStatus === 'pending' && !doctorResponse && (
                        <div style={{
                            padding: '24px',
                            background: 'linear-gradient(135deg, #FFF3E0 0%, #FFE0B2 100%)',
                            borderRadius: '16px',
                            border: '3px solid #FF9800',
                            marginTop: 20,
                            textAlign: 'center',
                            boxShadow: '0 4px 12px rgba(255, 152, 0, 0.2)'
                        }}>
                            <div style={{ fontSize: '48px', marginBottom: 12, animation: 'pulse 2s infinite' }}>⏳</div>
                            <div style={{ fontSize: '22px', fontWeight: 'bold', color: '#E65100', marginBottom: 10 }}>
                                Waiting for Doctor Response
                            </div>
                            <div style={{ fontSize: '14px', color: '#666', marginBottom: 8 }}>
                                Your request has been sent to the doctor
                            </div>
                            <div style={{ 
                                fontSize: '12px', 
                                color: '#888', 
                                marginBottom: 20,
                                padding: '8px 12px',
                                background: 'rgba(255,255,255,0.6)',
                                borderRadius: '8px',
                                display: 'inline-block'
                            }}>
                                🔄 Auto-checking every 3 seconds... (Check browser console for logs)
                            </div>
                            
                            <button 
                                onClick={checkDoctorResponse} 
                                disabled={loading}
                                style={{
                                    padding: '16px 40px',
                                    background: loading ? '#999' : 'linear-gradient(135deg, #0f766e 0%, #134e4a 100%)',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '12px',
                                    fontSize: '18px',
                                    fontWeight: 'bold',
                                    cursor: loading ? 'not-allowed' : 'pointer',
                                    boxShadow: loading ? 'none' : '0 4px 12px rgba(15, 118, 110, 0.3)',
                                    transition: 'all 0.3s'
                                }}
                                onMouseEnter={e => {
                                    if (!loading) {
                                        e.currentTarget.style.transform = 'scale(1.05)';
                                        e.currentTarget.style.boxShadow = '0 6px 16px rgba(15, 118, 110, 0.4)';
                                    }
                                }}
                                onMouseLeave={e => {
                                    e.currentTarget.style.transform = 'scale(1)';
                                    e.currentTarget.style.boxShadow = loading ? 'none' : '0 4px 12px rgba(15, 118, 110, 0.3)';
                                }}
                            >
                                {loading ? '🔄 Checking...' : '🔍 Check Doctor Response Now'}
                            </button>
                            
                            <div style={{ 
                                marginTop: 16, 
                                fontSize: '13px', 
                                color: '#666',
                                fontStyle: 'italic'
                            }}>
                                💡 Tip: Open browser console (F12) to see realtime update logs
                            </div>
                        </div>
                    )}

                    {doctorResponse && (
                        <div style={{
                            padding: '24px',
                            background: doctorResponse.canTake ? '#E8F5E8' : '#FFEBEE',
                            borderRadius: '12px',
                            border: `3px solid ${doctorResponse.canTake ? '#4CAF50' : '#F44336'}`,
                            marginTop: 20,
                            textAlign: 'left'
                        }}>
                            <div style={{ fontSize: '22px', fontWeight: 'bold', color: doctorResponse.canTake ? '#2E7D32' : '#D32F2F', marginBottom: 12 }}>
                                {doctorResponse.canTake ? '✅ Doctor Approved' : '❌ Doctor Does Not Recommend'}
                            </div>
                            <div style={{ fontSize: '16px', color: '#333', marginBottom: 12, lineHeight: 1.6 }}>
                                <strong>Doctor's Message:</strong><br/>
                                {doctorResponse.message}
                            </div>
                            {doctorResponse.alternativeMedicine && (
                                <div style={{ fontSize: '16px', color: '#1976D2', fontWeight: 'bold', marginTop: 12 }}>
                                    💊 Recommended Alternative: {doctorResponse.alternativeMedicine}
                                </div>
                            )}
                            <div style={{ fontSize: '12px', color: '#666', marginTop: 12 }}>
                                Responded: {new Date(doctorResponse.respondedAt).toLocaleString()}
                            </div>
                        </div>
                    )}
                    
                    <button onClick={() => {
                        setResult(null);
                        setOverrideRequested(false);
                        setOverrideStatus(null);
                        setDoctorResponse(null);
                        setCurrentOverrideId(null);
                    }} style={{
                        marginTop: '20px', padding: '12px 24px',
                        background: '#757575', color: 'white', border: 'none',
                        borderRadius: '8px', cursor: 'pointer', fontWeight: 600
                    }}>
                        🔄 Scan Another Medicine
                    </button>
                </div>
            )}
        </div>
    );
}

export default function PatientPage({ user, onLogout }) {
    const [patient, setPatient] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [tab, setTab] = useState("overview");

    // Add CSS animations for voice assistant
    useEffect(() => {
        const style = document.createElement('style');
        style.textContent = `
            @keyframes pulse {
                0%, 100% { transform: scale(1); opacity: 1; }
                50% { transform: scale(1.1); opacity: 0.8; }
            }
            @keyframes glow {
                0%, 100% { box-shadow: 0 8px 24px rgba(16, 185, 129, 0.3); }
                50% { box-shadow: 0 8px 32px rgba(16, 185, 129, 0.6), 0 0 20px rgba(16, 185, 129, 0.4); }
            }
        `;
        document.head.appendChild(style);
        return () => document.head.removeChild(style);
    }, []);

    // AI Summary
    const [summary, setSummary] = useState(null);
    const [sumLoading, setSumLoading] = useState(false);
    const [sumError, setSumError] = useState("");

    // Chatbot
    const [messages, setMessages] = useState([]);   // [{ role:"user"|"assistant", content }]
    const [input, setInput] = useState("");
    const [chatLoading, setChatLoading] = useState(false);
    const bottomRef = useRef(null);

    // Appointments
    const [appointments, setAppointments] = useState([]);
    const [apptLoading, setApptLoading] = useState(false);
    const [showBookWizard, setShowBookWizard] = useState(false);

    // Voice Assistant (English)
    const [voiceStatus, setVoiceStatus] = useState("Ready");
    const [voiceTranscript, setVoiceTranscript] = useState("");
    const [voiceResponse, setVoiceResponse] = useState("");
    const [isListening, setIsListening] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [voiceConversation, setVoiceConversation] = useState([]); // Conversation history for memory
    const recognitionRef = useRef(null);

    useEffect(() => {
        // patientId is set for new accounts; for old seed accounts fall back to username (which equals the patient ID)
        const pid = user?.patientId || user?.username;
        if (!pid) { setError("No patient ID linked to this account. Please contact hospital staff."); setLoading(false); return; }
        getPatient(pid.toUpperCase())
            .then(p => { setPatient(p); loadAppointments(p.id); })
            .catch(() => setError("Failed to load your health record. Please try again or contact staff."))
            .finally(() => setLoading(false));
    }, [user]);


    // Auto-scroll chat
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const loadSummary = async () => {
        if (!patient) return;
        setSumLoading(true); setSumError(""); setSummary(null);
        try { setSummary(await getPatientSummary(patient.id)); }
        catch (err) { setSumError(err?.response?.data?.error || "Failed to generate summary."); }
        finally { setSumLoading(false); }
    };

    const loadAppointments = async (pid) => {
        setApptLoading(true);
        try { setAppointments(await getPatientAppointments(pid)); }
        catch { setAppointments([]); }
        finally { setApptLoading(false); }
    };

    const cancelAppt = async (appt) => {
        if (!window.confirm(`Cancel appointment ${appt.appointmentId}?`)) return;
        await updateAppointmentStatus(appt._id, "cancelled");
        setAppointments(prev => prev.map(a => a._id === appt._id ? { ...a, status: "cancelled" } : a));
    };

    // Initialize voice recognition on mount
    useEffect(() => {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            console.warn('Speech recognition not supported');
            return;
        }
        
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        
        recognition.onstart = () => {
            console.log('✅ Speech recognition started');
            setIsListening(true);
            setVoiceStatus("🎤 Listening... speak now!");
            setVoiceTranscript("");
            setVoiceResponse("");
            
            // Play beep sound when listening starts
            playBeep();
        };
        
        recognition.onspeechstart = () => {
            console.log('✅ Speech detected!');
            setVoiceStatus("✓ Speech detected... continue");
        };
        
        recognition.onresult = (event) => {
            console.log('✅ Got speech result:', event.results);
            const transcript = event.results[0][0].transcript;
            console.log('Transcript:', transcript);
            
            setVoiceTranscript(transcript);
            setVoiceStatus("Processing...");
            handleVoiceQuery(transcript, "en");
        };
        
        recognition.onerror = (event) => {
            console.error('❌ Speech error:', event.error, event);
            setIsListening(false);
            
            switch(event.error) {
                case 'no-speech':
                    setVoiceStatus("⚠️ No speech detected. Try again (speak immediately after beep)");
                    break;
                case 'audio-capture':
                    setVoiceStatus("❌ Microphone இல்லை அல்லது வேலை செய்யவில்லை");
                    break;
                case 'not-allowed':
                    setVoiceStatus("❌ Microphone permission இல்லை! Browser settings-ல அனுமதி கொடுக்கவும்");
                    break;
                case 'network':
                    setVoiceStatus("❌ Internet connection தேவை");
                    break;
                case 'aborted':
                    setVoiceStatus("நிறுத்தப்பட்டது");
                    break;
                default:
                    setVoiceStatus("❌ தவறு: " + event.error);
            }
        };
        
        recognition.onspeechend = () => {
            console.log('Speech ended, stopping...');
        };
        
        recognition.onend = () => {
            console.log('Recognition ended');
            setIsListening(false);
            if (!voiceTranscript && voiceStatus.includes("கேட்கிறேன்")) {
                // If ended without capturing anything, reset status
                setTimeout(() => setVoiceStatus("தயாராக இருக்கிறது"), 500);
            }
        };
        
        recognitionRef.current = recognition;
    }, [voiceTranscript, voiceStatus]);

    // Function to play beep sound using Web Audio API
    const playBeep = () => {
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            // Configure beep sound
            oscillator.frequency.value = 800; // Hz - higher pitch
            oscillator.type = 'sine';
            
            // Volume envelope
            gainNode.gain.setValueAtTime(0, audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.01);
            gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.15);
            
            // Play beep
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.15);
        } catch (err) {
            console.log('Could not play beep:', err);
        }
    };

    const startVoiceAssistant = () => {
        if (!recognitionRef.current || !patient) return;
        
        console.log('🎤 Starting voice assistant...');
        
        // Check for microphone permission
        if (navigator.permissions) {
            navigator.permissions.query({ name: 'microphone' }).then(permissionStatus => {
                console.log('Microphone permission:', permissionStatus.state);
                if (permissionStatus.state === 'denied') {
                    setVoiceStatus("❌ Microphone permission இல்லை. Browser settings-ல அனுமதி கொடுக்கவும்.");
                    return;
                }
            }).catch(() => {
                // Permission API not supported, continue anyway
                console.log('Permission API not supported');
            });
        }
        
        setVoiceTranscript("");
        setVoiceResponse("");
        setVoiceStatus("ஆரம்பிக்கிறேன்...");
        
        try {
            recognitionRef.current.start();
            console.log('Recognition.start() called successfully');
        } catch (err) {
            console.error('Failed to start recognition:', err);
            setVoiceStatus("❌ தவறு: " + err.message);
            setIsListening(false);
        }
    };

    const handleVoiceQuery = async (transcript, lang) => {
        try {
            // Add to conversation history for memory
            const newConvo = [...voiceConversation, { role: "user", content: transcript }];
            setVoiceConversation(newConvo);
            
            // Send full conversation history for context
            const res = await chatWithAI(patient.id, newConvo, lang);
            
            // Add assistant response to conversation history
            setVoiceConversation([...newConvo, { role: "assistant", content: res.reply }]);
            setVoiceResponse(res.reply);
            speakResponse(res.reply, lang);
        } catch (err) {
            console.error('Voice query error:', err);
            const errorMsg = "Sorry, please try again.";
            setVoiceResponse(errorMsg);
            speakResponse(errorMsg, lang);
        }
    };

    const speakResponse = (text, lang) => {
        if (!('speechSynthesis' in window)) {
            console.warn('Speech synthesis not supported');
            setVoiceStatus("Ready");
            return;
        }
        
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US';
        utterance.rate = 0.9;
        utterance.pitch = 1.0;
        
        utterance.onstart = () => {
            setIsSpeaking(true);
            setVoiceStatus("Speaking...");
        };
        
        utterance.onend = () => {
            setIsSpeaking(false);
            setVoiceStatus("Ready");
        };
        
        utterance.onerror = () => {
            setIsSpeaking(false);
            setVoiceStatus("Ready");
        };
        
        window.speechSynthesis.speak(utterance);
    };

    const sendMessage = async () => {
        const text = input.trim();
        if (!text || chatLoading || !patient) return;
        
        const newMsgs = [...messages, { role: "user", content: text }];
        setMessages(newMsgs);
        setInput("");
        setChatLoading(true);
        try {
            // Send full conversation history (English only)
            const res = await chatWithAI(patient.id, newMsgs, "en");
            setMessages([...newMsgs, { role: "assistant", content: res.reply }]);
        } catch (err) {
            const errorMsg = "Sorry, I couldn't process that. Please try again.";
            setMessages([...newMsgs, { role: "assistant", content: errorMsg }]);
        } finally { setChatLoading(false); }
    };

    const downloadPrescriptionPDF = () => {
        if (!patient || patient.medications.length === 0) return;
        
        // Create a printable HTML version
        const printContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Prescription - ${patient.name}</title>
    <style>
        @page { size: A4; margin: 20mm; }
        body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
        .header { text-align: center; border-bottom: 3px solid #0f766e; padding-bottom: 15px; margin-bottom: 20px; }
        .header h1 { color: #0f766e; margin: 0; font-size: 28px; }
        .header p { color: #666; margin: 5px 0; }
        .rx-symbol { font-size: 48px; font-weight: bold; color: #0f766e; font-family: serif; margin: 20px 0; }
        .patient-info { background: #f0fdfb; padding: 15px; border-radius: 8px; margin-bottom: 20px; }
        .patient-info div { margin: 5px 0; }
        .medication { border: 2px solid #ccfbf1; padding: 15px; margin: 15px 0; border-radius: 8px; background: white; }
        .medication h3 { color: #0f766e; margin: 0 0 10px 0; font-size: 18px; }
        .medication p { margin: 5px 0; color: #333; }
        .warning { background: #fef9c3; border: 1px solid #fde68a; padding: 10px; border-radius: 6px; margin-top: 20px; color: #854d0e; }
        .footer { margin-top: 30px; padding-top: 15px; border-top: 2px solid #ccc; text-align: center; color: #666; font-size: 12px; }
        @media print {
            button { display: none; }
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>🏥 MediBridge Hospital</h1>
        <p>Prescription</p>
        <p>Date: ${new Date().toLocaleDateString()}</p>
    </div>
    
    <div class="patient-info">
        <div><strong>Patient Name:</strong> ${patient.name}</div>
        <div><strong>Patient ID:</strong> ${patient.id}</div>
        <div><strong>Age:</strong> ${patient.age} years</div>
        <div><strong>Blood Type:</strong> ${patient.bloodType}</div>
        <div><strong>Diagnosis:</strong> ${patient.diagnosis}</div>
        <div><strong>Prescribed by:</strong> Dr. ${patient.doctor || 'Not assigned'}</div>
    </div>
    
    <div class="rx-symbol">Rₓ</div>
    
    ${patient.medications.map((m, i) => `
        <div class="medication">
            <h3>${i + 1}. ${m.name} ${m.dose ? '- ' + m.dose : ''}</h3>
            <p><strong>Frequency:</strong> ${m.freq}</p>
            ${m.notes ? `<p><strong>Instructions:</strong> ${m.notes}</p>` : ''}
            <p><strong>Prescribed:</strong> ${m.prescribed}</p>
            ${m.refills > 0 ? `<p><strong>Refills:</strong> ${m.refills}</p>` : ''}
        </div>
    `).join('')}
    
    <div class="warning">
        ⚠️ <strong>Important:</strong> Take medications exactly as prescribed. Do not stop or change doses without consulting your doctor.
    </div>
    
    <div class="footer">
        <p>MediBridge Hospital - Digital Health Platform</p>
        <p>This is an electronically generated prescription</p>
    </div>
</body>
</html>
        `;
        
        // Create blob and download
        const blob = new Blob([printContent], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Prescription_${patient.name}_${new Date().toISOString().split('T')[0]}.html`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        // Also open print dialog
        const printWindow = window.open('', '_blank');
        printWindow.document.write(printContent);
        printWindow.document.close();
        setTimeout(() => printWindow.print(), 500);
    };

    const riskColors = { HIGH: "#ef4444", MODERATE: "#f59e0b", LOW: "#10b981" };

    if (loading) return (
        <div style={{ minHeight: "100vh", background: "#f0fdfb", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Spinner color="#0f766e" />
        </div>
    );

    if (error) return (
        <div style={{ minHeight: "100vh", background: "#f0fdfb", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ textAlign: "center", color: "#991b1b" }}>{error}</div>
        </div>
    );

    if (!patient) return null;

    const riskColor = riskColors[patient.riskLevel] || "#10b981";

    return (
        <div style={{ minHeight: "100vh", background: "#f0fdfb" }}>
            <NavBar title="MediBridge" roleColor="#0f766e" roleLabel="Patient Portal"
                onLogout={onLogout} icon="🏥" userName={patient.name} />

            {/* Hero */}
            <div style={{ background: "linear-gradient(135deg, #0f766e 0%, #134e4a 100%)", padding: "28px 24px 0" }}>
                <div style={{ maxWidth: 900, margin: "0 auto" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 16, marginBottom: 24 }}>
                        <div>
                            <div style={{ color: "#99f6e4", fontSize: 14, marginBottom: 4 }}>Welcome back 👋</div>
                            <h1 style={{ color: "white", margin: "0 0 6px", fontSize: 30, fontWeight: 900 }}>{patient.name}</h1>
                            <div style={{ color: "#ccfbf1", fontSize: 14 }}>ID: {patient.id} · Age {patient.age} · {patient.bloodType || "—"}</div>
                            <div style={{ color: "#6ee7b7", fontSize: 13, marginTop: 4 }}>👨‍⚕️ {patient.doctor || "Unassigned"}</div>
                        </div>
                        <div style={{ display: "flex", gap: 12 }}>
                            {[
                                { icon: "⚡", val: patient.riskScore || "—", label: "Risk Score", color: riskColor },
                                { icon: "📋", val: patient.reports.length, label: "Reports" },
                                { icon: "💊", val: patient.medications.length, label: "Medications" },
                                { icon: "📁", val: patient.uploadedFiles.length, label: "Documents" },
                            ].map(s => (
                                <div key={s.label} style={{ textAlign: "center", padding: "14px 16px", background: "rgba(255,255,255,.12)", borderRadius: 14, minWidth: 72 }}>
                                    <div style={{ fontSize: 22 }}>{s.icon}</div>
                                    <div style={{ fontWeight: 900, fontSize: 20, color: s.color || "white" }}>{s.val}</div>
                                    <div style={{ fontSize: 11, color: "#99f6e4" }}>{s.label}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Tab bar */}
                    <div style={{ display: "flex", gap: 4, overflowX: "auto" }}>
                        {TABS.map(t => (
                            <button type="button" key={t.id} onClick={() => { setTab(t.id); if (t.id === "ai-summary" && !summary) loadSummary(); }}
                                style={{
                                    padding: "10px 18px", border: "none", cursor: "pointer", fontWeight: 700,
                                    fontSize: 13, fontFamily: "inherit", whiteSpace: "nowrap", borderRadius: "10px 10px 0 0",
                                    background: tab === t.id ? "#f0fdfb" : "transparent",
                                    color: tab === t.id ? "#0f766e" : "rgba(255,255,255,.75)",
                                }}>{t.label}</button>
                        ))}
                    </div>
                </div>
            </div>

            <div style={{ maxWidth: 900, margin: "0 auto", padding: "24px 20px" }}>

                {/* ── OVERVIEW ── */}
                {tab === "overview" && (
                    <div>
                        <Card style={{ marginBottom: 20 }}>
                            <h3 style={{ margin: "0 0 16px", color: "#134e4a", fontWeight: 800 }}>Your Health Summary</h3>
                            <div style={{ padding: 16, background: "#f0fdfb", borderRadius: 12, border: "1px solid #ccfbf1", marginBottom: 12 }}>
                                <div style={{ fontSize: 11, fontWeight: 700, color: "#6b7280", marginBottom: 4 }}>DIAGNOSIS</div>
                                <div style={{ fontWeight: 700, color: "#134e4a", fontSize: 17 }}>{patient.diagnosis}</div>
                            </div>
                            {patient.riskScore > 0 ? (
                                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                                    <div style={{
                                        width: 70, height: 70, borderRadius: "50%",
                                        background: `conic-gradient(${riskColor} ${patient.riskScore * 3.6}deg, #e5e7eb 0deg)`,
                                        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                                    }}>
                                        <div style={{ width: 50, height: 50, borderRadius: "50%", background: "white", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: riskColor, fontSize: 16 }}>
                                            {patient.riskScore}
                                        </div>
                                    </div>
                                    <div>
                                        <div style={{ fontWeight: 800, color: riskColor, fontSize: 18 }}>{patient.riskLevel} RISK</div>
                                        <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
                                            {patient.riskLevel === "LOW" ? "Your health markers look good. Keep it up!" :
                                                patient.riskLevel === "MODERATE" ? "Some areas need attention. Follow your doctor's advice." :
                                                    "Please follow up with your doctor urgently."}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div style={{ fontSize: 13, color: "#9ca3af" }}>⏳ Risk score not yet calculated — awaiting doctor assessment.</div>
                            )}
                            <button type="button" onClick={() => { setTab("ai-summary"); if (!summary) loadSummary(); }}
                                style={{ marginTop: 16, width: "100%", padding: "12px", borderRadius: 10, background: "#0f766e", color: "white", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>
                                🤖 Get AI-Powered Health Explanation →
                            </button>
                        </Card>

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                            {/* Next appointment */}
                            <Card>
                                <h3 style={{ margin: "0 0 12px", color: "#134e4a", fontWeight: 800, fontSize: 15 }}>📅 Next Appointment</h3>
                                {patient.nextAppointment ? (
                                    <div style={{ fontWeight: 700, color: "#0f766e", fontSize: 18 }}>{patient.nextAppointment}</div>
                                ) : (
                                    <div style={{ color: "#9ca3af", fontSize: 14 }}>No appointment scheduled</div>
                                )}
                            </Card>

                            {/* Quick chatbot */}
                            <Card style={{ background: "linear-gradient(135deg, #f0fdfb, #ecfdf5)", border: "1.5px dashed #6ee7b7", cursor: "pointer" }}
                                onClick={() => setTab("chat")}>
                                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                                    <div style={{ fontSize: 40 }}>💬</div>
                                    <div>
                                        <div style={{ fontWeight: 800, color: "#134e4a", fontSize: 15 }}>Ask MediBot</div>
                                        <div style={{ fontSize: 13, color: "#6b7280" }}>Ask questions about your test results, medications, or health concerns</div>
                                    </div>
                                </div>
                            </Card>
                        </div>

                        {/* Medicine Scanner */}
                        <MedicineScanner patientId={patient.id} />
                    </div>
                )}

                {/* ── VOICE ASSISTANT ── */}
                {tab === "voice-ta" && (
                    <Card>
                        <div style={{ textAlign: "center", marginBottom: 24 }}>
                            <h3 style={{ margin: "0 0 8px", color: "#134e4a", fontWeight: 800, fontSize: 24 }}>🎤 Voice AI Assistant</h3>
                            <p style={{ margin: 0, color: "#6b7280", fontSize: 14 }}>Ask about your health using your voice</p>
                        </div>

                        {/* Voice Button */}
                        <div style={{ 
                            textAlign: "center", 
                            padding: "48px 24px", 
                            background: "linear-gradient(135deg, #f0fdfb 0%, #ccfbf1 100%)", 
                            borderRadius: 20, 
                            border: "2px solid #99f6e4",
                            marginBottom: 24
                        }}>
                            <div style={{ 
                                fontSize: 80, 
                                marginBottom: 16,
                                animation: isListening ? 'pulse 1.5s ease-in-out infinite' : 'none'
                            }}>
                                {isListening ? "🎙️" : isSpeaking ? "🔊" : "🎤"}
                            </div>
                            
                            <button
                                onClick={startVoiceAssistant}
                                disabled={isListening || isSpeaking || !patient}
                                style={{
                                    padding: "20px 60px",
                                    borderRadius: 16,
                                    background: isListening || isSpeaking 
                                        ? "#94a3b8" 
                                        : "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                                    color: "white",
                                    border: "none",
                                    cursor: isListening || isSpeaking ? "not-allowed" : "pointer",
                                    fontSize: 22,
                                    fontWeight: 800,
                                    fontFamily: "inherit",
                                    boxShadow: isListening || isSpeaking 
                                        ? "none" 
                                        : "0 8px 24px rgba(16, 185, 129, 0.3)",
                                    transition: "all 0.3s",
                                    animation: isListening ? 'glow 1.5s ease-in-out infinite' : 'none',
                                    minWidth: 250
                                }}
                                onMouseEnter={e => {
                                    if (!isListening && !isSpeaking) {
                                        e.currentTarget.style.transform = 'scale(1.05)';
                                        e.currentTarget.style.boxShadow = '0 12px 32px rgba(16, 185, 129, 0.4)';
                                    }
                                }}
                                onMouseLeave={e => {
                                    e.currentTarget.style.transform = 'scale(1)';
                                    e.currentTarget.style.boxShadow = isListening || isSpeaking 
                                        ? 'none' 
                                        : '0 8px 24px rgba(16, 185, 129, 0.3)';
                                }}
                            >
                                {isListening ? "🎤 Listening..." : "🎤 Start Voice AI"}
                            </button>

                            <div style={{ 
                                marginTop: 20, 
                                fontSize: 15, 
                                color: isListening ? "#059669" : "#6b7280",
                                fontWeight: isListening ? 700 : 500
                            }}>
                                {voiceStatus}
                            </div>
                            
                            {/* Instructions when listening */}
                            {isListening && (
                                <div style={{
                                    marginTop: 12,
                                    padding: "12px 20px",
                                    background: "#dcfce7",
                                    borderRadius: 12,
                                    border: "1px solid #86efac",
                                    fontSize: 14,
                                    color: "#166534",
                                    fontWeight: 600
                                }}>
                                    🔴 REC - Speak loudly now! (Microphone working...)
                                </div>
                            )}
                            
                            {/* Help text when ready */}
                            {!isListening && !isSpeaking && (
                                <div style={{
                                    marginTop: 12,
                                    fontSize: 13,
                                    color: "#6b7280",
                                    maxWidth: 500,
                                    margin: "12px auto 0"
                                }}>
                                    💡 Important: Speak loudly within 1 second after hearing the beep!
                                </div>
                            )}
                        </div>

                        {/* Example Questions */}
                        <div style={{ 
                            padding: 20, 
                            background: "#fffbeb", 
                            borderRadius: 12, 
                            border: "1px solid #fef08a",
                            marginBottom: 24
                        }}>
                            <div style={{ fontWeight: 700, color: "#92400e", fontSize: 14, marginBottom: 12 }}>
                                💡 Example Questions:
                            </div>
                            <div style={{ display: "grid", gap: 8 }}>
                                {[
                                    "What is my Hb level?",
                                    "Is my glucose normal?",
                                    "What medications should I take?",
                                    "How is my risk score?",
                                    "When is my doctor appointment?"
                                ].map((q, i) => (
                                    <div key={i} style={{ 
                                        padding: "8px 12px", 
                                        background: "white", 
                                        borderRadius: 8,
                                        fontSize: 13,
                                        color: "#374151",
                                        border: "1px solid #fef08a"
                                    }}>
                                        "{q}"
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Conversation Display */}
                        {(voiceTranscript || voiceResponse) && (
                            <div>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                                    <div style={{ fontSize: 13, fontWeight: 600, color: "#64748b" }}>
                                        Conversation:
                                    </div>
                                    <button
                                        onClick={() => {
                                            setVoiceTranscript("");
                                            setVoiceResponse("");
                                            setVoiceConversation([]);
                                        }}
                                        style={{
                                            padding: "4px 12px",
                                            fontSize: 11,
                                            background: "#fee2e2",
                                            color: "#991b1b",
                                            border: "1px solid #fecaca",
                                            borderRadius: 6,
                                            cursor: "pointer",
                                            fontWeight: 600
                                        }}
                                    >
                                        🗑️ Clear
                                    </button>
                                </div>
                                <div style={{ display: "grid", gap: 16 }}>
                                    {voiceTranscript && (
                                        <div style={{ 
                                            padding: 16, 
                                            background: "#dbeafe", 
                                            borderRadius: 12,
                                            borderLeft: "4px solid #3b82f6"
                                        }}>
                                            <div style={{ fontSize: 11, fontWeight: 700, color: "#1e40af", marginBottom: 6 }}>
                                                You asked:
                                            </div>
                                            <div style={{ fontSize: 16, color: "#1e3a8a", fontWeight: 600 }}>
                                                "{voiceTranscript}"
                                            </div>
                                        </div>
                                    )}
                                    {voiceResponse && (
                                        <div style={{ 
                                            padding: 16, 
                                            background: "#dcfce7", 
                                            borderRadius: 12,
                                            borderLeft: "4px solid #10b981"
                                        }}>
                                            <div style={{ fontSize: 11, fontWeight: 700, color: "#047857", marginBottom: 6 }}>
                                                MediBot replied:
                                            </div>
                                            <div style={{ fontSize: 16, color: "#065f46", lineHeight: 1.8 }}>
                                                {voiceResponse}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Browser Support Info */}
                        <div style={{ marginTop: 24 }}>
                            <div style={{ 
                                padding: 16, 
                                background: "#f0f9ff", 
                                borderRadius: 12, 
                                fontSize: 13, 
                                color: "#0369a1",
                                border: "1px solid #bae6fd"
                            }}>
                                <div style={{ fontWeight: 700, marginBottom: 8, color: "#0c4a6e" }}>
                                    📌 Voice Assistant Instructions:
                                </div>
                                <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
                                    <li><strong>Browser:</strong> Chrome or Edge (recommended)</li>
                                    <li><strong>Microphone:</strong> Grant microphone permission in browser</li>
                                    <li><strong>Usage:</strong> Click button → hear beep → speak loudly immediately</li>
                                    <li><strong>Example:</strong> "What is my glucose level?" → AI answers from your records</li>
                                    <li><strong>Memory:</strong> Remembers previous questions in conversation</li>
                                    <li><strong>Tips:</strong> Speak very loudly, clearly, close to microphone</li>
                                </ul>
                            </div>
                            
                            {/* Quick Test */}
                            <div style={{ 
                                marginTop: 12,
                                padding: 12, 
                                background: "#fef9c3", 
                                borderRadius: 8, 
                                fontSize: 12, 
                                color: "#854d0e",
                                textAlign: "center",
                                border: "1px solid #fef08a"
                            }}>
                                💡 First time? Try asking: "What is my name?"
                            </div>
                        </div>
                    </Card>
                )}

                {/* ── AI SUMMARY ── */}
                {tab === "ai-summary" && (
                    <Card>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
                            <div>
                                <h3 style={{ margin: "0 0 4px", color: "#134e4a", fontWeight: 800, fontSize: 20 }}>🤖 Your Health Explained</h3>
                                <p style={{ margin: 0, color: "#6b7280", fontSize: 13 }}>AI-generated summary in plain language — based on your reports and medications</p>
                            </div>
                            <button type="button" onClick={loadSummary} disabled={sumLoading}
                                style={{ padding: "10px 22px", borderRadius: 10, background: "#0f766e", color: "white", border: "none", cursor: sumLoading ? "default" : "pointer", fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>
                                {sumLoading ? "⏳ Generating…" : summary ? "🔄 Refresh" : "✨ Generate Summary"}
                            </button>
                        </div>

                        {!summary && !sumLoading && !sumError && (
                            <div style={{ textAlign: "center", padding: 48, background: "#f0fdfb", borderRadius: 16, border: "2px dashed #99f6e4" }}>
                                <div style={{ fontSize: 52, marginBottom: 12 }}>🤖</div>
                                <div style={{ fontWeight: 700, color: "#134e4a", fontSize: 17 }}>Get your health summary in plain language</div>
                                <div style={{ color: "#6b7280", fontSize: 13, marginTop: 6, maxWidth: 400, margin: "8px auto 0" }}>
                                    MediBot will read your lab reports, test results, and prescriptions — then explain what it all means in simple, easy-to-understand words.
                                </div>
                                <button type="button" onClick={loadSummary}
                                    style={{ marginTop: 20, padding: "12px 28px", borderRadius: 12, background: "#0f766e", color: "white", border: "none", cursor: "pointer", fontSize: 15, fontWeight: 700, fontFamily: "inherit" }}>
                                    ✨ Generate My Health Summary
                                </button>
                            </div>
                        )}

                        {sumLoading && (
                            <div style={{ textAlign: "center", padding: 40 }}>
                                <Spinner color="#0f766e" />
                                <div style={{ marginTop: 12, color: "#6b7280", fontSize: 14 }}>Reading your reports and generating a personalised summary…</div>
                            </div>
                        )}

                        {sumError && (
                            <div style={{ background: "#fef2f2", borderRadius: 12, padding: 14, color: "#991b1b" }}>⚠️ {sumError}</div>
                        )}

                        {summary && (
                            <div>
                                {/* Risk badge */}
                                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20, padding: 16, background: "#f0fdfb", borderRadius: 12, border: "1px solid #99f6e4" }}>
                                    <div style={{ width: 56, height: 56, borderRadius: "50%", background: riskColor, display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 900, fontSize: 18, flexShrink: 0 }}>
                                        {patient.riskScore}
                                    </div>
                                    <div>
                                        <div style={{ fontWeight: 800, color: riskColor, fontSize: 16 }}>{patient.riskLevel} RISK</div>
                                        <div style={{ fontSize: 13, color: "#134e4a", fontWeight: 600 }}>{patient.diagnosis}</div>
                                    </div>
                                </div>

                                {/* Headline */}
                                {summary.headline && (
                                    <div style={{ fontSize: 17, fontWeight: 700, color: "#134e4a", marginBottom: 16, padding: "14px 18px", background: "linear-gradient(135deg, #f0fdfb, #ecfdf5)", borderRadius: 12, border: "1px solid #6ee7b7", lineHeight: 1.5 }}>
                                        💬 {summary.headline}
                                    </div>
                                )}

                                {/* Overview */}
                                {summary.overview && (
                                    <div style={{ marginBottom: 14, padding: "14px 16px", background: "#f8faff", borderRadius: 12, border: "1px solid #e0f2fe" }}>
                                        <div style={{ fontSize: 11, fontWeight: 800, color: "#0369a1", textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 6 }}>📋 Overview</div>
                                        <div style={{ fontSize: 14, color: "#1e293b", lineHeight: 1.8 }}>{summary.overview}</div>
                                    </div>
                                )}

                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
                                    {/* What's good */}
                                    {summary.whatIsGood && (
                                        <div style={{ padding: "14px 16px", background: "#f0fdf4", borderRadius: 12, border: "1px solid #86efac" }}>
                                            <div style={{ fontSize: 11, fontWeight: 800, color: "#166534", textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 6 }}>✅ What's Good</div>
                                            <div style={{ fontSize: 13, color: "#1e293b", lineHeight: 1.7 }}>{summary.whatIsGood}</div>
                                        </div>
                                    )}
                                    {/* What to watch */}
                                    {summary.whatToWatch && (
                                        <div style={{ padding: "14px 16px", background: "#fff7ed", borderRadius: 12, border: "1px solid #fed7aa" }}>
                                            <div style={{ fontSize: 11, fontWeight: 800, color: "#9a3412", textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 6 }}>⚠️ Watch Out For</div>
                                            <div style={{ fontSize: 13, color: "#1e293b", lineHeight: 1.7 }}>{summary.whatToWatch}</div>
                                        </div>
                                    )}
                                </div>

                                {/* Medications */}
                                {Array.isArray(summary.medications) && summary.medications.length > 0 && (
                                    <div style={{ marginBottom: 14, padding: "14px 16px", background: "#faf5ff", borderRadius: 12, border: "1px solid #d8b4fe" }}>
                                        <div style={{ fontSize: 11, fontWeight: 800, color: "#7c3aed", textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 10 }}>💊 Your Medicines Explained</div>
                                        {summary.medications.map((med, i) => (
                                            <div key={i} style={{ display: "flex", gap: 10, padding: "8px 0", borderBottom: i < summary.medications.length - 1 ? "1px solid #ede9fe" : "none" }}>
                                                <span style={{ fontSize: 16, flexShrink: 0 }}>💊</span>
                                                <div>
                                                    <span style={{ fontWeight: 700, color: "#4c1d95", fontSize: 13 }}>{med.name}</span>
                                                    {med.plainExplanation && <span style={{ color: "#6b7280", fontSize: 13 }}> — {med.plainExplanation}</span>}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Next steps */}
                                {summary.nextSteps && (
                                    <div style={{ marginBottom: 14, padding: "14px 16px", background: "#f0fdfb", borderRadius: 12, border: "1.5px solid #6ee7b7" }}>
                                        <div style={{ fontSize: 11, fontWeight: 800, color: "#0f766e", textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 6 }}>🗂️ Next Steps</div>
                                        <div style={{ fontSize: 14, color: "#134e4a", lineHeight: 1.8 }}>{summary.nextSteps}</div>
                                    </div>
                                )}

                                <div style={{ marginTop: 4, padding: "10px 14px", background: "#fef9c3", borderRadius: 10, fontSize: 12, color: "#854d0e", border: "1px solid #fde68a" }}>
                                    ⚕️ This is an AI-generated explanation for informational purposes. Always consult your doctor for medical advice.
                                </div>
                            </div>
                        )}
                    </Card>
                )}

                {/* ── CHATBOT ── */}
                {tab === "chat" && (
                    <Card style={{ padding: 0, overflow: "hidden" }}>
                        {/* Chat header */}
                        <div style={{ background: "linear-gradient(135deg, #0f766e, #134e4a)", padding: "18px 20px", display: "flex", alignItems: "center", gap: 12 }}>
                            <div style={{ width: 44, height: 44, borderRadius: "50%", background: "rgba(255,255,255,.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>🤖</div>
                            <div>
                                <div style={{ color: "white", fontWeight: 800, fontSize: 17 }}>MediBot</div>
                                <div style={{ color: "#99f6e4", fontSize: 12 }}>AI health assistant · knows your reports & medications · session memory</div>
                            </div>
                            {messages.length > 0 && (
                                <button type="button" onClick={() => setMessages([])}
                                    style={{ marginLeft: "auto", padding: "6px 12px", borderRadius: 8, background: "rgba(255,255,255,.15)", color: "white", border: "1px solid rgba(255,255,255,.3)", cursor: "pointer", fontSize: 12, fontWeight: 600, fontFamily: "inherit" }}>
                                    🗑 Clear
                                </button>
                            )}
                        </div>

                        {/* Messages */}
                        <div style={{ height: 420, overflowY: "auto", padding: "20px 20px 8px", background: "#f8faff" }}>
                            {messages.length === 0 && (
                                <div style={{ textAlign: "center", padding: "40px 20px" }}>
                                    <div style={{ fontSize: 48, marginBottom: 12 }}>👋</div>
                                    <div style={{ fontWeight: 700, color: "#134e4a", fontSize: 16, marginBottom: 8 }}>Hi {patient.name.split(" ")[0]}! I'm MediBot.</div>
                                    <div style={{ color: "#6b7280", fontSize: 14, maxWidth: 380, margin: "0 auto 20px" }}>
                                        I've read your medical records and can help explain your test results, medications, or answer health questions.
                                    </div>
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
                                        {[
                                            "What does my diagnosis mean?",
                                            "Explain my medications",
                                            "What do my test results show?",
                                            "What warning signs should I watch for?",
                                        ].map(q => (
                                            <button type="button" key={q} onClick={() => { setInput(q); }}
                                                style={{ padding: "8px 14px", borderRadius: 20, background: "#e0f2fe", color: "#0369a1", border: "1px solid #7dd3fc", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>
                                                {q}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {messages.map((m, i) => (
                                <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", marginBottom: 14 }}>
                                    {m.role === "assistant" && (
                                        <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#0f766e", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, marginRight: 8, flexShrink: 0, alignSelf: "flex-end" }}>🤖</div>
                                    )}
                                    <div style={{
                                        maxWidth: "75%", padding: "12px 16px", borderRadius: m.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                                        background: m.role === "user" ? "#0f766e" : "white",
                                        color: m.role === "user" ? "white" : "#1e293b",
                                        fontSize: 14, lineHeight: 1.7,
                                        boxShadow: "0 2px 8px rgba(0,0,0,.08)",
                                        border: m.role === "assistant" ? "1px solid #e5e7eb" : "none",
                                        whiteSpace: "pre-wrap",
                                    }}>
                                        {m.content}
                                    </div>
                                    {m.role === "user" && (
                                        <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#ccfbf1", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, marginLeft: 8, flexShrink: 0, alignSelf: "flex-end", fontWeight: 800, color: "#0f766e" }}>
                                            {patient.name[0]}
                                        </div>
                                    )}
                                </div>
                            ))}

                            {chatLoading && (
                                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 14 }}>
                                    <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#0f766e", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🤖</div>
                                    <div style={{ padding: "12px 16px", background: "white", borderRadius: "18px 18px 18px 4px", border: "1px solid #e5e7eb" }}>
                                        <div style={{ display: "flex", gap: 4 }}>
                                            {[0, 1, 2].map(d => (
                                                <div key={d} style={{ width: 8, height: 8, borderRadius: "50%", background: "#0f766e", animation: "pulse 1.2s infinite", animationDelay: `${d * 0.2}s`, opacity: 0.6 }} />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                            <div ref={bottomRef} />
                        </div>

                        {/* Input */}
                        <div style={{ padding: "12px 16px", borderTop: "1px solid #e5e7eb", background: "white", display: "flex", gap: 10 }}>
                            <input value={input} onChange={e => setInput(e.target.value)}
                                onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage()}
                                placeholder="Ask about your health, test results, medications…"
                                style={{ flex: 1, padding: "12px 16px", border: "1.5px solid #d1d5db", borderRadius: 24, fontSize: 14, outline: "none", fontFamily: "inherit" }} />
                            <button type="button" onClick={sendMessage} disabled={!input.trim() || chatLoading}
                                style={{
                                    width: 46, height: 46, borderRadius: "50%",
                                    background: input.trim() && !chatLoading ? "#0f766e" : "#e5e7eb",
                                    color: input.trim() && !chatLoading ? "white" : "#9ca3af",
                                    border: "none", cursor: input.trim() && !chatLoading ? "pointer" : "default",
                                    fontSize: 20, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                                }}>➤</button>
                        </div>
                    </Card>
                )}

                {/* ── APPOINTMENTS ── */}
                {tab === "appointments" && (
                    <div>
                        {showBookWizard ? (
                            <Card>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                                    <h3 style={{ margin: 0, color: "#134e4a", fontWeight: 800 }}>📅 Book New Appointment</h3>
                                    <button type="button" onClick={() => setShowBookWizard(false)}
                                        style={{ padding: "6px 14px", borderRadius: 8, background: "white", color: "#6b7280", border: "1px solid #e5e7eb", cursor: "pointer", fontWeight: 700, fontFamily: "inherit" }}>✕ Cancel</button>
                                </div>
                                <AppointmentWizard
                                    prefill={{ name: patient.name, email: patient.email, phone: patient.phone, age: patient.age, gender: patient.gender }}
                                    patientId={patient.id}
                                    onSuccess={(result) => {
                                        setShowBookWizard(false);
                                        setAppointments(prev => [...prev, result.appointment]);
                                    }}
                                    onCancel={() => setShowBookWizard(false)}
                                />
                            </Card>
                        ) : (
                            <Card>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
                                    <div>
                                        <h3 style={{ margin: "0 0 4px", color: "#134e4a", fontWeight: 800, fontSize: 20 }}>📅 My Appointments</h3>
                                        <p style={{ margin: 0, color: "#6b7280", fontSize: 13 }}>{appointments.filter(a => a.status === "booked").length} upcoming</p>
                                    </div>
                                    <button type="button" onClick={() => setShowBookWizard(true)}
                                        style={{ padding: "12px 22px", borderRadius: 12, background: "#0f766e", color: "white", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>
                                        + Book New Appointment
                                    </button>
                                </div>

                                {apptLoading && <div style={{ textAlign: "center", padding: 32 }}><Spinner color="#0f766e" /></div>}

                                {!apptLoading && appointments.length === 0 && (
                                    <div style={{ textAlign: "center", padding: "40px 20px" }}>
                                        <div style={{ fontSize: 52, marginBottom: 12 }}>📅</div>
                                        <div style={{ fontWeight: 700, color: "#134e4a", fontSize: 16 }}>No appointments yet</div>
                                        <div style={{ color: "#6b7280", fontSize: 14, marginTop: 6 }}>Book your first appointment with a doctor</div>
                                        <button type="button" onClick={() => setShowBookWizard(true)}
                                            style={{ marginTop: 20, padding: "12px 24px", borderRadius: 12, background: "#0f766e", color: "white", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>
                                            📅 Book an Appointment
                                        </button>
                                    </div>
                                )}

                                {!apptLoading && appointments.length > 0 && (
                                    <div>
                                        {/* Upcoming */}
                                        {appointments.filter(a => a.status === "booked").length > 0 && (
                                            <div style={{ marginBottom: 24 }}>
                                                <div style={{ fontSize: 12, fontWeight: 800, color: "#0f766e", textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 12 }}>Upcoming</div>
                                                {appointments.filter(a => a.status === "booked").map(appt => (
                                                    <div key={appt._id} style={{ padding: 16, borderRadius: 14, border: "2px solid #99f6e4", background: "#f0fdfb", marginBottom: 10 }}>
                                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
                                                            <div style={{ display: "flex", gap: 12 }}>
                                                                <div style={{ width: 44, height: 44, borderRadius: 12, background: "#0f766e", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>📅</div>
                                                                <div>
                                                                    <div style={{ fontWeight: 800, color: "#134e4a", fontSize: 15 }}>{appt.doctorName}</div>
                                                                    <div style={{ fontSize: 13, color: "#6b7280" }}>{appt.department}</div>
                                                                    <div style={{ fontSize: 14, color: "#374151", marginTop: 4 }}>
                                                                        {new Date(appt.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                                                                        &nbsp;·&nbsp;⏰ {appt.timeSlot}
                                                                    </div>
                                                                    {appt.reason && <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 3 }}>📋 {appt.reason}</div>}
                                                                </div>
                                                            </div>
                                                            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                                                                <span style={{ padding: "4px 12px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: "#dbeafe", color: "#1e40af" }}>BOOKED</span>
                                                                <div style={{ fontSize: 11, color: "#9ca3af" }}>{appt.appointmentId}</div>
                                                                <button type="button" onClick={() => cancelAppt(appt)} style={{ padding: "4px 12px", borderRadius: 8, background: "white", color: "#ef4444", border: "1px solid #fca5a5", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit" }}>Cancel</button>
                                                            </div>
                                                        </div>
                                                        <div style={{ marginTop: 10, padding: "8px 12px", background: "#fef9c3", borderRadius: 8, fontSize: 12, color: "#854d0e" }}>
                                                            ⚠️ Please arrive 15 minutes early. Bring your reports and ID.
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Past */}
                                        {appointments.filter(a => a.status !== "booked").length > 0 && (
                                            <div>
                                                <div style={{ fontSize: 12, fontWeight: 800, color: "#6b7280", textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 12 }}>Past Appointments</div>
                                                {appointments.filter(a => a.status !== "booked").map(appt => {
                                                    const colors = { completed: { bg: "#dcfce7", text: "#166534" }, cancelled: { bg: "#fee2e2", text: "#991b1b" } };
                                                    const c = colors[appt.status] || { bg: "#f3f4f6", text: "#6b7280" };
                                                    return (
                                                        <div key={appt._id} style={{ padding: 14, borderRadius: 12, border: "1px solid #e5e7eb", background: "#fafafa", marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                                                            <div>
                                                                <div style={{ fontWeight: 700, color: "#374151" }}>{appt.doctorName} · {appt.timeSlot}</div>
                                                                <div style={{ fontSize: 13, color: "#9ca3af" }}>{new Date(appt.date + "T00:00:00").toLocaleDateString("en-IN")} · {appt.appointmentId}</div>
                                                            </div>
                                                            <span style={{ padding: "4px 12px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: c.bg, color: c.text }}>{appt.status.toUpperCase()}</span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </Card>
                        )}
                    </div>
                )}

                {/* ── PRESCRIPTIONS ── */}
                {tab === "rx" && (
                    <Card>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
                            <h3 style={{ margin: 0, color: "#134e4a", fontWeight: 800 }}>💊 Your Medications</h3>
                            {patient.medications.length > 0 && (
                                <button
                                    onClick={downloadPrescriptionPDF}
                                    style={{
                                        padding: "10px 20px",
                                        borderRadius: 10,
                                        background: "#0f766e",
                                        color: "white",
                                        border: "none",
                                        cursor: "pointer",
                                        fontSize: 14,
                                        fontWeight: 700,
                                        fontFamily: "inherit",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 8
                                    }}
                                >
                                    📄 Download Prescription PDF
                                </button>
                            )}
                        </div>
                        {patient.medications.length === 0 ? (
                            <div style={{ textAlign: "center", padding: 40, color: "#9ca3af" }}>
                                <div style={{ fontSize: 40, marginBottom: 8 }}>💊</div>
                                <div>No medications prescribed yet</div>
                                <div style={{ fontSize: 13, marginTop: 4 }}>Your doctor will add your prescriptions here after your visit</div>
                            </div>
                        ) : (
                            <>
                                {/* Rx pad header */}
                                <div style={{ background: "linear-gradient(135deg, #0f766e, #134e4a)", borderRadius: 12, padding: "16px 20px", marginBottom: 16 }}>
                                    <div style={{ color: "white", fontWeight: 800, fontSize: 16 }}>Dr. {patient.doctor || "Your Doctor"}</div>
                                    <div style={{ color: "#99f6e4", fontSize: 12 }}>MediBridge Hospital · Prescribed for {patient.name}</div>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                                    <span style={{ fontSize: 30, fontWeight: 900, color: "#0f766e", fontFamily: "serif" }}>Rₓ</span>
                                    <div style={{ flex: 1, height: 2, background: "linear-gradient(to right, #0f766e, #ccfbf1)" }} />
                                </div>
                                {patient.medications.map((m, i) => (
                                    <div key={i} style={{ padding: 16, borderRadius: 12, border: "1px solid #ccfbf1", marginBottom: 10, background: "#f0fdfb" }}>
                                        <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                                            <div style={{ width: 36, height: 36, borderRadius: 10, background: "#0f766e", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>💊</div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontWeight: 800, color: "#134e4a", fontSize: 16 }}>{m.name} {m.dose && `— ${m.dose}`}</div>
                                                <div style={{ color: "#374151", fontSize: 14, marginTop: 2 }}>Take: <strong>{m.freq}</strong></div>
                                                {m.notes && <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>📝 {m.notes}</div>}
                                                <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 4 }}>Prescribed: {m.prescribed}</div>
                                            </div>
                                            {m.refills > 0 && (
                                                <span style={{ padding: "4px 10px", borderRadius: 999, background: "#dcfce7", color: "#166534", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>{m.refills} refill{m.refills > 1 ? "s" : ""}</span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                                <div style={{ marginTop: 12, padding: "10px 14px", background: "#fef9c3", borderRadius: 10, fontSize: 13, color: "#854d0e", border: "1px solid #fde68a" }}>
                                    ⚠️ Take medications exactly as prescribed. Do not stop or change doses without talking to your doctor.
                                </div>
                            </>
                        )}
                    </Card>
                )}

                {/* ── DOCUMENTS ── */}
                {tab === "documents" && (
                    <Card>
                        <h3 style={{ margin: "0 0 16px", color: "#134e4a", fontWeight: 800 }}>📁 Your Medical Documents</h3>
                        {patient.uploadedFiles.length === 0 ? (
                            <div style={{ textAlign: "center", padding: 40, color: "#9ca3af" }}>
                                <div style={{ fontSize: 40, marginBottom: 8 }}>📁</div>
                                <div>No documents uploaded yet</div>
                                <div style={{ fontSize: 13, marginTop: 4 }}>After your tests, bring or send reports to the hospital — they'll be uploaded here</div>
                            </div>
                        ) : patient.uploadedFiles.map((f, i) => (
                            <div key={i} style={{ padding: 16, borderRadius: 12, border: "1px solid #ccfbf1", marginBottom: 10, background: "#f0fdfb" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                    <div style={{ width: 42, height: 42, borderRadius: 10, background: "#0f766e", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>📄</div>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ fontWeight: 700, color: "#134e4a" }}>{f.name}</div>
                                        <div style={{ fontSize: 13, color: "#6b7280" }}>{f.type} · {f.date} · {f.size}</div>
                                        {f.notes && <div style={{ fontSize: 12, color: "#9ca3af" }}>📝 {f.notes}</div>}
                                    </div>
                                    <span style={{ padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: f.ocrStatus === "done" ? "#dcfce7" : "#f3f4f6", color: f.ocrStatus === "done" ? "#166534" : "#6b7280" }}>
                                        {f.ocrStatus === "done" ? "✓ Processed" : "Uploaded"}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </Card>
                )}

            </div>
        </div>
    );
}
