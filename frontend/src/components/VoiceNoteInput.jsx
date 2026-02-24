import { useState, useRef, useEffect, useCallback } from "react";
import "./VoiceNoteInput.css";
import { cleanVoiceNote } from "../api";

const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

export default function VoiceNoteInput({ onTranscript }) {
    const [listening, setListening] = useState(false);
    const [transcript, setTranscript] = useState("");
    const [interimText, setInterimText] = useState("");
    const [cleaning, setCleaning] = useState(false);
    const [cleanError, setCleanError] = useState("");
    const [copied, setCopied] = useState(false);
    const [seconds, setSeconds] = useState(0);
    const recognitionRef = useRef(null);
    const timerRef = useRef(null);
    const transcriptRef = useRef(""); // always-current transcript for onresult

    if (!SpeechRecognition) {
        return (
            <div className="vni-unsupported">
                <span className="vni-unsupported-icon">🎤</span>
                <div>
                    <div className="vni-unsupported-title">Voice notes not supported</div>
                    <div className="vni-unsupported-sub">Please use Chrome or Edge to use this feature</div>
                </div>
            </div>
        );
    }

    /* ── Build recognition once ─────────────────────────────────────────────── */
    useEffect(() => {
        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = "en-US";
        rec.maxAlternatives = 1;

        rec.onresult = (event) => {
            let confirmed = "";
            let interim = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const r = event.results[i];
                if (r.isFinal) confirmed += r[0].transcript;
                else interim += r[0].transcript;
            }
            if (confirmed) {
                // space-separated append
                const updated = (transcriptRef.current + " " + confirmed).trimStart();
                transcriptRef.current = updated;
                setTranscript(updated);
            }
            setInterimText(interim);
        };

        rec.onend = () => {
            // Auto-restart if user didn't explicitly stop
            if (recognitionRef.current?._running) {
                try { rec.start(); } catch { /* ignore */ }
            } else {
                setListening(false);
                setInterimText("");
                stopTimer();
            }
        };

        rec.onerror = (e) => {
            if (e.error === "no-speech") return; // benign — just silence
            console.warn("Speech recognition error:", e.error);
            recognitionRef.current._running = false;
            setListening(false);
            setInterimText("");
            stopTimer();
        };

        recognitionRef.current = rec;
        return () => { rec.abort(); stopTimer(); };
    }, []);

    /* ── Timer helpers ──────────────────────────────────────────────────────── */
    const startTimer = () => {
        setSeconds(0);
        timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000);
    };
    const stopTimer = () => {
        clearInterval(timerRef.current);
    };

    const formatTime = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

    /* ── Controls ───────────────────────────────────────────────────────────── */
    const startRecording = useCallback(() => {
        setCleanError("");
        transcriptRef.current = transcript; // preserve existing text
        recognitionRef.current._running = true;
        recognitionRef.current.start();
        setListening(true);
        startTimer();
    }, [transcript]);

    const stopRecording = useCallback(() => {
        recognitionRef.current._running = false;
        recognitionRef.current.stop();
        setListening(false);
        setInterimText("");
        stopTimer();
    }, []);

    const handleSave = () => {
        const t = transcript.trim();
        if (!t) return;
        onTranscript(t);
        setTranscript(""); setInterimText("");
        transcriptRef.current = "";
        setCleanError(""); setSeconds(0);
    };

    const handleClear = () => {
        setTranscript(""); setInterimText("");
        transcriptRef.current = "";
        setCleanError(""); setSeconds(0);
    };

    const handleCleanUp = async () => {
        const t = transcript.trim();
        if (!t) return;
        setCleaning(true); setCleanError("");
        try {
            const res = await cleanVoiceNote(t);
            const cleaned = res.cleaned || t;
            setTranscript(cleaned);
            transcriptRef.current = cleaned;
        } catch {
            setCleanError("AI clean-up failed — try again.");
        } finally {
            setCleaning(false);
        }
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(transcript.trim()).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    const wordCount = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;
    const hasText = transcript.trim() || interimText.trim();

    return (
        <div className="vni-root">
            {/* ── Header row ── */}
            <div className="vni-header">
                <div className="vni-header-left">
                    <span className="vni-badge">AI Voice</span>
                    <span className="vni-hint">
                        {listening
                            ? "Listening — speak clearly…"
                            : transcript
                                ? "Review your note below"
                                : "Tap the mic to start dictating"}
                    </span>
                </div>
                {listening && (
                    <div className="vni-timer">{formatTime(seconds)}</div>
                )}
            </div>

            {/* ── Main mic button + waveform ── */}
            <div className="vni-controls">
                <button
                    type="button"
                    className={`vni-mic-btn${listening ? " active" : ""}`}
                    onClick={listening ? stopRecording : startRecording}
                    title={listening ? "Stop recording" : "Start recording"}
                >
                    <span className="vni-mic-icon">{listening ? "⏹" : "🎤"}</span>
                    <span className="vni-mic-label">{listening ? "Stop" : "Record"}</span>
                </button>

                {/* Waveform bars — only animate while listening */}
                <div className={`vni-waveform${listening ? " active" : ""}`}>
                    {Array.from({ length: 9 }).map((_, i) => (
                        <span key={i} className="vni-bar" style={{ animationDelay: `${i * 0.07}s` }} />
                    ))}
                </div>

                {/* Status text next to waveform when NOT listening */}
                {!listening && !hasText && (
                    <div className="vni-idle-text">No recording yet</div>
                )}
            </div>

            {/* ── Transcript box ── */}
            {hasText && (
                <div className={`vni-box${listening ? " vni-box--live" : ""}`}>
                    {/* Box header */}
                    <div className="vni-box-header">
                        <span className="vni-box-label">
                            {listening ? "🔴 Live transcript" : "📝 Draft note"}
                        </span>
                        {wordCount > 0 && (
                            <span className="vni-word-count">{wordCount} word{wordCount !== 1 ? "s" : ""}</span>
                        )}
                    </div>

                    {/* Text content */}
                    <div className="vni-text-content">
                        <span className="vni-confirmed">{transcript}</span>
                        {interimText && (
                            <span className="vni-interim">{interimText.trim() ? " " + interimText : ""}</span>
                        )}
                    </div>

                    {/* Actions — only after stopping */}
                    {!listening && transcript.trim() && (
                        <div className="vni-actions">
                            <button
                                type="button"
                                className="vni-action-btn vni-btn-clean"
                                onClick={handleCleanUp}
                                disabled={cleaning}
                                title="Let AI fix grammar and clean up"
                            >
                                {cleaning
                                    ? <><span className="vni-spinner" /> Cleaning…</>
                                    : "✨ AI Clean Up"}
                            </button>

                            <button
                                type="button"
                                className="vni-action-btn vni-btn-copy"
                                onClick={handleCopy}
                                title="Copy to clipboard"
                            >
                                {copied ? "✅ Copied!" : "📋 Copy"}
                            </button>

                            <div className="vni-actions-right">
                                <button
                                    type="button"
                                    className="vni-action-btn vni-btn-clear"
                                    onClick={handleClear}
                                    title="Discard note"
                                >
                                    🗑 Discard
                                </button>
                                <button
                                    type="button"
                                    className="vni-action-btn vni-btn-save"
                                    onClick={handleSave}
                                    title="Save to clinical notes"
                                >
                                    💾 Save Note
                                </button>
                            </div>
                        </div>
                    )}

                    {cleanError && <div className="vni-error">{cleanError}</div>}
                </div>
            )}
        </div>
    );
}
