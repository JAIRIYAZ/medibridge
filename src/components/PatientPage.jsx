import { useState } from "react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { PATIENTS } from "../data/mockData";
import { Card, Input, Button, Badge, NavBar, Tabs, riskBadge } from "./UI";

export default function PatientPage({ onLogout }) {
  const [pid, setPid] = useState("");
  const [patient, setPatient] = useState(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  const load = () => {
    const p = PATIENTS[pid.toUpperCase().trim()];
    if (p) { setPatient(p); setError(""); setActiveTab("overview"); }
    else setError(`Patient ID "${pid}" not found. Try P001 or P002`);
  };

  const tabs = [
    { id: "overview", label: "Overview", icon: "🏠" },
    { id: "reports", label: "Reports", icon: "📋" },
    { id: "prescriptions", label: "Prescriptions", icon: "💊" },
    { id: "charts", label: "Charts", icon: "📈" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "#f0fdf4" }}>
      <NavBar title="MediBridge" role="patient" roleColor="#10b981" roleLabel="Patient Portal" onLogout={onLogout} icon="💚" />

      <div style={{ maxWidth: 960, margin: "0 auto", padding: "24px 20px" }}>
        {/* Search */}
        <Card style={{ marginBottom: 24, border: "2px solid #d1fae5" }}>
          <h2 style={{ margin: "0 0 16px", color: "#064e3b", fontWeight: 800 }}>View Your Health Records</h2>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-end" }}>
            <div style={{ flex: 1 }}>
              <Input
                label="Your Patient ID"
                value={pid}
                onChange={e => setPid(e.target.value)}
                placeholder="Enter your Patient ID (e.g. P001)"
                onKeyDown={e => e.key === "Enter" && load()}
                style={{ marginBottom: 0 }}
              />
            </div>
            <Button onClick={load} style={{ background: "#10b981", marginBottom: 0 }}>
              View Health Dashboard →
            </Button>
          </div>
          {error && (
            <div style={{ marginTop: 12, background: "#fef2f2", borderRadius: 10, padding: "10px 14px", color: "#991b1b", fontSize: 13 }}>
              ⚠️ {error}
            </div>
          )}
          {!patient && (
            <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ fontSize: 13, color: "#6b7280" }}>Quick access:</span>
              {["P001", "P002"].map(id => (
                <button key={id} onClick={() => { setPid(id); }} style={{
                  padding: "4px 12px", borderRadius: 8, background: "#dcfce7", color: "#166534",
                  border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: "inherit"
                }}>{id}</button>
              ))}
            </div>
          )}
        </Card>

        {patient && (
          <>
            {/* Welcome Hero */}
            <Card style={{
              marginBottom: 24, background: "linear-gradient(135deg, #10b981 0%, #047857 100%)",
              border: "none"
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
                <div>
                  <div style={{ color: "#a7f3d0", fontSize: 14, marginBottom: 4 }}>Welcome back 👋</div>
                  <h2 style={{ color: "white", margin: "0 0 4px", fontSize: 26, fontWeight: 800 }}>{patient.name}</h2>
                  <div style={{ color: "#6ee7b7", fontSize: 14 }}>ID: {patient.id} · Age {patient.age} · {patient.bloodType}</div>
                  <div style={{ color: "#a7f3d0", fontSize: 13, marginTop: 6 }}>👨‍⚕️ {patient.doctor}</div>
                </div>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  {[
                    { icon: "⚡", val: `${patient.riskScore}`, label: "Risk Score" },
                    { icon: "📋", val: patient.reports.length, label: "Reports" },
                    { icon: "💊", val: patient.medications.length, label: "Medications" },
                  ].map(s => (
                    <div key={s.label} style={{
                      textAlign: "center", background: "rgba(255,255,255,.15)",
                      borderRadius: 14, padding: "14px 20px"
                    }}>
                      <div style={{ fontSize: 24 }}>{s.icon}</div>
                      <div style={{ color: "white", fontWeight: 800, fontSize: 22 }}>{s.val}</div>
                      <div style={{ color: "#a7f3d0", fontSize: 12 }}>{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Appointment Banner */}

             {/* {patient.nextAppointment && (
                <div style={{
                  marginTop: 16, background: "rgba(255,255,255,.15)", borderRadius: 12,
                  padding: "12px 16px", display: "flex", alignItems: "center", gap: 10
                }}>
                  <span style={{ fontSize: 20 }}>📅</span>
                  <div>
                    <div style={{ color: "white", fontWeight: 700, fontSize: 14 }}>Next Appointment</div>
                    <div style={{ color: "#a7f3d0", fontSize: 13 }}>{patient.nextAppointment} with {patient.doctor}</div>
                  </div>
                </div>
              )}*/}
            </Card>

            <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} accentColor="#10b981" />

            {/* OVERVIEW */}
            {activeTab === "overview" && (
              <div>
                {/* Risk Alert */}
                {(patient.riskLevel === "HIGH" || patient.riskLevel === "MODERATE") && (
                  <div style={{
                    background: patient.riskLevel === "HIGH" ? "#fef2f2" : "#fef9c3",
                    border: `1px solid ${patient.riskLevel === "HIGH" ? "#fecaca" : "#fde68a"}`,
                    borderRadius: 12, padding: "14px 18px", marginBottom: 16,
                    display: "flex", alignItems: "center", gap: 12
                  }}>
                    <span style={{ fontSize: 24 }}>{patient.riskLevel === "HIGH" ? "🚨" : "⚠️"}</span>
                    <div>
                      <div style={{ fontWeight: 700, color: patient.riskLevel === "HIGH" ? "#991b1b" : "#854d0e" }}>
                        {patient.riskLevel} Risk Level Detected
                      </div>
                      <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
                        Please follow your doctor's advice and attend your next appointment.
                      </div>
                    </div>
                  </div>
                )}

                <Card style={{ marginBottom: 16 }}>
                  <h3 style={{ margin: "0 0 14px", color: "#064e3b", fontWeight: 800 }}>Your Health Summary</h3>
                  <div style={{ padding: "12px 16px", background: "#f0fdf4", borderRadius: 10, marginBottom: 12, border: "1px solid #bbf7d0" }}>
                    <div style={{ fontWeight: 700, color: "#064e3b", fontSize: 13 }}>DIAGNOSIS</div>
                    <div style={{ color: "#374151", marginTop: 4, fontWeight: 600 }}>{patient.diagnosis}</div>
                  </div>
                  <Badge label={`Risk: ${patient.riskScore} — ${patient.riskLevel}`} level={patient.riskLevel} />
                </Card>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                  {patient.labs.slice(0, 4).map(l => {
                    const isNormal = l.status === "NORMAL";
                    return (
                      <Card key={l.name} style={{ borderLeft: `4px solid ${isNormal ? "#10b981" : l.status === "HIGH" ? "#ef4444" : "#eab308"}` }}>
                        <div style={{ fontSize: 13, color: "#6b7280", fontWeight: 600 }}>{l.name}</div>
                        <div style={{
                          fontSize: 26, fontWeight: 800, margin: "4px 0",
                          color: isNormal ? "#10b981" : "#ef4444"
                        }}>
                          {l.value}
                          <span style={{ fontSize: 12, fontWeight: 500, color: "#9ca3af" }}> {l.unit}</span>
                        </div>
                        <div style={{ fontSize: 12, color: "#9ca3af" }}>Normal: {l.ref}</div>
                        <span style={{
                          fontSize: 12, fontWeight: 700,
                          color: isNormal ? "#166534" : l.status === "HIGH" ? "#991b1b" : "#854d0e"
                        }}>
                          {isNormal ? "✓ Normal" : `⚠ ${l.status}`}
                        </span>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {/* REPORTS */}
            {activeTab === "reports" && (
              <Card>
                <h3 style={{ margin: "0 0 20px", color: "#064e3b", fontWeight: 800 }}>📋 Your Medical Reports</h3>
                {patient.reports.map((r, i) => (
                  <div key={i} style={{
                    padding: "16px", borderRadius: 12, border: "1px solid #d1fae5",
                    marginBottom: 12, background: "#f0fdf4",
                    display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap"
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{
                        width: 42, height: 42, borderRadius: 10, background: "#10b981",
                        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18
                      }}>📄</div>
                      <div>
                        <div style={{ fontWeight: 700, color: "#064e3b", fontSize: 15 }}>{r.type}</div>
                        <div style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>{r.summary}</div>
                        <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 2 }}>By {r.doctor}</div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 6 }}>{r.date}</div>
                      <Button variant="outline" style={{ fontSize: 12, padding: "5px 14px", color: "#10b981", borderColor: "#10b981" }}>
                        View Report
                      </Button>
                    </div>
                  </div>
                ))}
              </Card>
            )}

            {/* PRESCRIPTIONS */}
            {activeTab === "prescriptions" && (
              <div>
                <Card style={{ marginBottom: 16 }}>
                  <h3 style={{ margin: "0 0 16px", color: "#064e3b", fontWeight: 800 }}>💊 Your Active Medications</h3>
                  {patient.medications.map((m, i) => (
                    <div key={i} style={{
                      padding: "18px", borderRadius: 12, border: "1px solid #d1fae5",
                      marginBottom: 12, background: "#f0fdf4"
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div>
                          <div style={{ fontWeight: 800, color: "#064e3b", fontSize: 18 }}>💊 {m.name}</div>
                          <div style={{ fontSize: 15, color: "#374151", marginTop: 4 }}>
                            Dosage: <strong>{m.dose}</strong> · Frequency: <strong>{m.freq}</strong>
                          </div>
                          <div style={{ fontSize: 13, color: "#6b7280", marginTop: 4 }}>📝 {m.notes}</div>
                          {m.refills !== undefined && (
                            <div style={{ fontSize: 13, color: "#059669", marginTop: 4, fontWeight: 600 }}>
                              🔄 {m.refills} refills remaining
                            </div>
                          )}
                        </div>
                        <span style={{
                          background: "#dcfce7", color: "#166534", padding: "5px 14px",
                          borderRadius: 999, fontSize: 13, fontWeight: 700
                        }}>✓ Active</span>
                      </div>
                    </div>
                  ))}
                </Card>
                <Button style={{ width: "100%", background: "#10b981", padding: 14, fontSize: 15 }}>
                  ⬇ Download Prescription PDF
                </Button>
              </div>
            )}

            {/* CHARTS */}
            {activeTab === "charts" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
                <Card>
                  <h3 style={{ margin: "0 0 16px", color: "#064e3b", fontSize: 15, fontWeight: 700 }}>🩸 Hemoglobin</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={patient.trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#d1fae5" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis domain={[8, 16]} tick={{ fontSize: 12 }} />
                      <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #d1fae5" }} />
                      <Line type="monotone" dataKey="hb" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4, fill: "#10b981" }} name="Hb (g/dL)" />
                    </LineChart>
                  </ResponsiveContainer>
                </Card>

                <Card>
                  <h3 style={{ margin: "0 0 16px", color: "#064e3b", fontSize: 15, fontWeight: 700 }}>🍬 Blood Glucose</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={patient.trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#d1fae5" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #d1fae5" }} />
                      <Line type="monotone" dataKey="glucose" stroke="#f97316" strokeWidth={2.5} dot={{ r: 4, fill: "#f97316" }} name="Glucose (mg/dL)" />
                    </LineChart>
                  </ResponsiveContainer>
                </Card>

                <Card style={{ gridColumn: "1 / -1" }}>
                  <h3 style={{ margin: "0 0 16px", color: "#064e3b", fontSize: 15, fontWeight: 700 }}>🫀 Cholesterol Over Time</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={patient.trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#d1fae5" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #d1fae5" }} />
                      <Bar dataKey="chol" name="Cholesterol (mg/dL)" radius={[6, 6, 0, 0]}>
                        {patient.trendData.map((_, i) => (
                          <Cell key={i} fill={i === patient.trendData.length - 1 ? "#f97316" : "#fed7aa"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </Card>
              </div>
            )}
          </>
        )}

        {!patient && (
          <Card style={{ textAlign: "center", padding: 60 }}>
            <div style={{ fontSize: 64, marginBottom: 16 }}>💚</div>
            <h3 style={{ color: "#064e3b", margin: "0 0 8px" }}>Your health, at a glance</h3>
            <p style={{ color: "#6b7280", margin: 0 }}>Enter your Patient ID above to view your health dashboard</p>
          </Card>
        )}
      </div>
    </div>
  );
}
