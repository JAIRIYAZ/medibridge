import { useState } from "react";
import { USERS } from "../data/mockData";
import { Card, Input, Button } from "./UI";

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const tryLogin = () => {
    const u = USERS[username.toLowerCase()];
    if (u && u.password === password) {
      setError("");
      onLogin(username.toLowerCase(), u.role, u.name);
    } else {
      setError("Invalid credentials. Use the demo buttons below.");
    }
  };

  const demoAccounts = [
    { username: "management", password: "demo", color: "#1e40af", label: "Management", icon: "🏥" },
    { username: "doctor", password: "demo", color: "#0f766e", label: "Doctor", icon: "🩺" },
    { username: "patient", password: "demo123", color: "#10b981", label: "Patient", icon: "💚" },
  ];

  return (
    <div style={{
      minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
      background: "linear-gradient(135deg, #eff6ff 0%, #ecfdf5 50%, #f0f9ff 100%)",
      padding: 20
    }}>
      <div style={{ width: "100%", maxWidth: 440 }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{
            width: 72, height: 72, borderRadius: 20, background: "#1e40af",
            display: "inline-flex", alignItems: "center", justifyContent: "center",
            fontSize: 32, marginBottom: 16, boxShadow: "0 8px 24px rgba(30,64,175,.3)"
          }}>🏥</div>
          <h1 style={{ fontSize: 30, fontWeight: 800, color: "#1e3a5f", margin: "0 0 4px" }}>MediBridge</h1>
          <p style={{ color: "#6b7280", margin: 0, fontSize: 15 }}>Hospital Management System v4.0</p>
        </div>

        <Card>
          <h2 style={{ margin: "0 0 24px", fontSize: 18, fontWeight: 800, color: "#1e3a5f" }}>Sign In to Continue</h2>

          <Input
            label="Username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="management / doctor / patient"
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Enter password"
            onKeyDown={e => e.key === "Enter" && tryLogin()}
          />

          {error && (
            <div style={{
              background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10,
              padding: "10px 14px", color: "#991b1b", fontSize: 13, marginBottom: 16
            }}>
              ⚠️ {error}
            </div>
          )}

          <Button onClick={tryLogin} style={{ width: "100%", padding: "12px", fontSize: 15 }}>
            Sign In →
          </Button>

          {/* Demo Accounts */}
          <div style={{ marginTop: 24, background: "#f8fafc", borderRadius: 12, padding: 16 }}>
            <p style={{
              margin: "0 0 12px", fontSize: 12, fontWeight: 700, color: "#6b7280",
              textTransform: "uppercase", letterSpacing: "0.05em"
            }}>Quick Demo Login</p>

            {demoAccounts.map(acc => (
              <div key={acc.username} style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "8px 0", borderBottom: "1px solid #e5e7eb"
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span>{acc.icon}</span>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: acc.color }}>{acc.label}</div>
                    <div style={{ fontSize: 12, color: "#9ca3af" }}>{acc.username} / {acc.password}</div>
                  </div>
                </div>
                <button
                  onClick={() => { setUsername(acc.username); setPassword(acc.password); }}
                  style={{
                    padding: "5px 12px", borderRadius: 8, background: "white", color: acc.color,
                    border: `1.5px solid ${acc.color}`, cursor: "pointer", fontSize: 12,
                    fontWeight: 700, fontFamily: "inherit"
                  }}
                >
                  Use
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
