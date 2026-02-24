import { useState, useEffect } from "react";
import { login } from "./api";
import LoginPage from "./components/LoginPage";
import ManagementPage from "./components/ManagementPage";
import DoctorPage from "./components/DoctorPage";
import PatientPage from "./components/PatientPage";
import BookingPage from "./components/BookingPage";

export default function App() {
    const [auth, setAuth] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showBooking, setShowBooking] = useState(false);

    // Restore session from localStorage on mount
    useEffect(() => {
        const token = localStorage.getItem("mb_token");
        const user = localStorage.getItem("mb_user");
        if (token && user) {
            try { setAuth(JSON.parse(user)); } catch { localStorage.clear(); }
        }
        setLoading(false);
    }, []);

    const handleLogin = async (username, password) => {
        const data = await login(username, password); // throws on failure
        localStorage.setItem("mb_token", data.token);
        localStorage.setItem("mb_user", JSON.stringify(data.user));
        setAuth(data.user);
    };

    const handleLogout = () => {
        localStorage.removeItem("mb_token");
        localStorage.removeItem("mb_user");
        setAuth(null);
    };

    if (loading) return (
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#eff6ff" }}>
            <div style={{ fontSize: 18, color: "#1e40af", fontWeight: 700 }}>⏳ Loading MediBridge...</div>
        </div>
    );

    // Public booking page — accessible without login
    if (showBooking) return <BookingPage onBack={() => setShowBooking(false)} />;

    if (!auth) return <LoginPage onLogin={handleLogin} onBookAppointment={() => setShowBooking(true)} />;
    if (auth.role === "management") return <ManagementPage onLogout={handleLogout} userName={auth.name} />;
    if (auth.role === "doctor") return <DoctorPage onLogout={handleLogout} userName={auth.name} />;
    if (auth.role === "patient") return <PatientPage onLogout={handleLogout} user={auth} />;

    return null;
}
