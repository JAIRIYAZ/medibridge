import { useState } from "react";
import {
  LineChart, Line, BarChart, Bar, RadialBarChart, RadialBar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend
} from "recharts";
import { PATIENTS } from "../data/mockData";
import { Card, Input, Button, Badge, NavBar, Tabs, riskBadge } from "./UI";

export default function DoctorPage({ onLogout }) {
  const [pid, setPid] = useState("");
  const [patient, setPatient] = useState(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  const load = () => {
    const p = PATIENTS[pid.toUpperCase().trim()];
    if (p) { setPatient(p); setError(""); setActiveTab("overview"); }
    else setError(`Patient "${pid}" not found. Try P001 or P002`);
  };

  const tabs = [
    { id: "overview", label: "Overview", icon: "📊" },
    { id: "labs", label: "Lab Results", icon: "🧪" },
    { id: "charts", label: "Trend Charts", icon: "📈" },
    { id: "prescription", label: "Prescription", icon: "💊" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "#f0fdfb" }}>
      <NavBar title="MediBridge" role="doctor" roleColor="#0f766e" roleLabel="Doctor Portal" onLogout={onLogout} icon="🩺" />

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 20px" }}>
        {/* Search */}
        <Card style={{ marginBottom: 24 }}>
          <h2 style={{ margin: "0 0 16px", color: "#134e4a", fontWeight: 800 }}>🔍 Patient Analysis</h2>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-end" }}>
            <div style={{ flex: 1 }}>
              <Input
                label="Enter Patient ID"
                value={pid}
                onChange={e => setPid(e.target.value)}
                placeholder="e.g. P001, P002"
                onKeyDown={e => e.key === "Enter" && load()}
                style={{ marginBottom: 0 }}
              />
            </div>
            <Button onClick={load} style={{ background: "#0f766e", marginBottom: 0 }}>
              Load Analysis →
            </Button>
          </div>
          {error && (
            <div style={{ marginTop: 12, background: "#fef2f2", borderRadius: 10, padding: "10px 14px", color: "#991b1b", fontSize: 13 }}>
              ⚠️ {error}
            </div>
          )}
          {!patient && (
            <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
              <span style={{ fontSize: 13, color: "#6b7280" }}>Quick load:</span>
              {["P001", "P002"].map(id => (
                <button key={id} onClick={() => { setPid(id); }} style={{
                  padding: "4px 12px", borderRadius: 8, background: "#ccfbf1", color: "#0f766e",
                  border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700, fontFamily: "inherit"
                }}>{id}</button>
              ))}
            </div>
          )}
        </Card>

        {patient && (
          <>
            {/* Patient Header */}
            <Card style={{ marginBottom: 24, background: "linear-gradient(135deg, #0f766e 0%, #134e4a 100%)", border: "none" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
                <div>
                  <div style={{ color: "#99f6e4", fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                    Patient ID: {patient.id} · {patient.bloodType} · Last Visit: {patient.lastVisit}
                  </div>
                  <h2 style={{ color: "white", margin: "0 0 4px", fontSize: 26, fontWeight: 800 }}>{patient.name}</h2>
                  <div style={{ color: "#ccfbf1", fontSize: 15 }}>
                    {patient.age} years · {patient.gender} · {patient.phone}
                  </div>
                  <div style={{ color: "#6ee7b7", fontSize: 14, marginTop: 6 }}>📋 {patient.diagnosis}</div>
                </div>
                <div>
                  <Badge label={`Risk Score: ${patient.riskScore} — ${patient.riskLevel}`} level={patient.riskLevel} />
                  <div style={{ color: "#99f6e4", fontSize: 13, marginTop: 10 }}>👨‍⚕️ {patient.doctor}</div>
                </div>
              </div>
            </Card>

            <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} accentColor="#0f766e" />

            {/* OVERVIEW */}
            {activeTab === "overview" && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 16 }}>
                {[
                  { label: "Risk Score", value: patient.riskScore, unit: "/100", level: patient.riskLevel, icon: "⚡" },
                  ...patient.labs.slice(0, 3).map(l => ({
                    label: l.name, value: l.value, unit: l.unit, level: l.status, icon: "🧪"
                  })),
                  { label: "Active Medications", value: patient.medications.length, unit: "drugs", level: "NORMAL", icon: "💊" },
                  { label: "Reports on File", value: patient.reports.length, unit: "reports", level: "NORMAL", icon: "📋" },
                ].map((m, i) => {
                  const { bg, text } = riskBadge(m.level || "NORMAL");
                  return (
                    <Card key={i} style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 28 }}>{m.icon}</div>
                      <div style={{ fontSize: 13, color: "#6b7280", fontWeight: 600, marginTop: 8 }}>{m.label}</div>
                      <div style={{ fontSize: 28, fontWeight: 800, color: "#134e4a", margin: "4px 0" }}>
                        {m.value}<span style={{ fontSize: 12, fontWeight: 500, color: "#9ca3af" }}> {m.unit}</span>
                      </div>
                      <span style={{ background: bg, color: text, padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700 }}>
                        {m.level}
                      </span>
                    </Card>
                  );
                })}
              </div>
            )}

            {/* LABS */}
            {activeTab === "labs" && (
              <Card>
                <h3 style={{ margin: "0 0 20px", color: "#134e4a", fontWeight: 800 }}>🧪 Laboratory Results</h3>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 600 }}>
                    <thead>
                      <tr style={{ background: "#f0fdfb" }}>
                        {["Test", "Result", "Unit", "Reference Range", "Date", "Status"].map(h => (
                          <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontSize: 13, fontWeight: 700, color: "#374151", borderBottom: "2px solid #ccfbf1" }}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {patient.labs.map((l, i) => {
                        const isNormal = l.status === "NORMAL";
                        return (
                          <tr key={i} style={{ borderBottom: "1px solid #f0fdfb" }}
                            onMouseEnter={e => e.currentTarget.style.background = "#f0fdfb"}
                            onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                          >
                            <td style={{ padding: "14px 16px", fontWeight: 700, color: "#134e4a" }}>{l.name}</td>
                            <td style={{ padding: "14px 16px", fontWeight: 800, fontSize: 18, color: isNormal ? "#10b981" : "#ef4444" }}>{l.value}</td>
                            <td style={{ padding: "14px 16px", color: "#6b7280", fontSize: 13 }}>{l.unit}</td>
                            <td style={{ padding: "14px 16px", color: "#6b7280", fontSize: 13 }}>{l.ref}</td>
                            <td style={{ padding: "14px 16px", color: "#6b7280", fontSize: 13 }}>{l.date}</td>
                            <td style={{ padding: "14px 16px" }}>
                              <span style={{
                                background: isNormal ? "#dcfce7" : l.status === "HIGH" ? "#fee2e2" : "#fef9c3",
                                color: isNormal ? "#166534" : l.status === "HIGH" ? "#991b1b" : "#854d0e",
                                padding: "4px 12px", borderRadius: 999, fontSize: 12, fontWeight: 700
                              }}>
                                {isNormal ? "✓ " : "⚠ "}{l.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {/* CHARTS */}
            {activeTab === "charts" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
                <Card>
                  <h3 style={{ margin: "0 0 16px", color: "#134e4a", fontSize: 15, fontWeight: 700 }}>🩸 Hemoglobin Trend</h3>
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={patient.trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ccfbf1" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis domain={[8, 16]} tick={{ fontSize: 12 }} />
                      <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #ccfbf1" }} />
                      <Line type="monotone" dataKey="hb" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 5, fill: "#ef4444" }} name="Hb (g/dL)" />
                    </LineChart>
                  </ResponsiveContainer>
                </Card>

                <Card>
                  <h3 style={{ margin: "0 0 16px", color: "#134e4a", fontSize: 15, fontWeight: 700 }}>🫀 Cholesterol Trend</h3>
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={patient.trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ccfbf1" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis domain={[150, 300]} tick={{ fontSize: 12 }} />
                      <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #ccfbf1" }} />
                      <Line type="monotone" dataKey="chol" stroke="#f97316" strokeWidth={2.5} dot={{ r: 5, fill: "#f97316" }} name="Cholesterol (mg/dL)" />
                    </LineChart>
                  </ResponsiveContainer>
                </Card>

                <Card>
                  <h3 style={{ margin: "0 0 16px", color: "#134e4a", fontSize: 15, fontWeight: 700 }}>🍬 Blood Glucose Trend</h3>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={patient.trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ccfbf1" />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #ccfbf1" }} />
                      <Bar dataKey="glucose" name="Glucose (mg/dL)" radius={[6, 6, 0, 0]}>
                        {patient.trendData.map((_, i) => (
                          <Cell key={i} fill={i === patient.trendData.length - 1 ? "#ef4444" : "#fca5a5"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </Card>

                <Card>
                  <h3 style={{ margin: "0 0 4px", color: "#134e4a", fontSize: 15, fontWeight: 700 }}>⚡ Risk Score Gauge</h3>
                  <p style={{ color: "#6b7280", fontSize: 13, margin: "0 0 8px" }}>Current Risk Assessment</p>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <ResponsiveContainer width={140} height={140}>
                      <RadialBarChart
                        innerRadius={38} outerRadius={62}
                        startAngle={90} endAngle={-270}
                        data={[{
                          name: "Risk", value: patient.riskScore,
                          fill: patient.riskLevel === "HIGH" ? "#ef4444" : patient.riskLevel === "MODERATE" ? "#eab308" : "#10b981"
                        }]}
                      >
                        <RadialBar dataKey="value" cornerRadius={8} background={{ fill: "#f1f5f9" }} />
                      </RadialBarChart>
                    </ResponsiveContainer>
                    <div>
                      <div style={{ fontSize: 40, fontWeight: 900, color: patient.riskLevel === "HIGH" ? "#ef4444" : patient.riskLevel === "MODERATE" ? "#eab308" : "#10b981", lineHeight: 1 }}>
                        {patient.riskScore}
                      </div>
                      <div style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>out of 100</div>
                      <div style={{
                        marginTop: 8, display: "inline-block", padding: "4px 12px", borderRadius: 20,
                        fontSize: 12, fontWeight: 800,
                        background: patient.riskLevel === "HIGH" ? "#fee2e2" : patient.riskLevel === "MODERATE" ? "#fef9c3" : "#dcfce7",
                        color: patient.riskLevel === "HIGH" ? "#991b1b" : patient.riskLevel === "MODERATE" ? "#854d0e" : "#166534"
                      }}>
                        {patient.riskLevel} RISK
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            )}

            {/* PRESCRIPTION */}
            {activeTab === "prescription" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
                <Card>
                  <h3 style={{ margin: "0 0 16px", color: "#134e4a", fontWeight: 800 }}>💊 Current Medications</h3>
                  {patient.medications.map((m, i) => (
                    <div key={i} style={{
                      padding: "16px", borderRadius: 12, border: "1px solid #ccfbf1",
                      marginBottom: 12, background: "#f0fdfb"
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div>
                          <div style={{ fontWeight: 800, color: "#134e4a", fontSize: 18 }}>💊 {m.name}</div>
                          <div style={{ fontSize: 15, color: "#374151", marginTop: 4 }}>
                            {m.dose} — {m.freq}
                          </div>
                          <div style={{ fontSize: 13, color: "#6b7280", marginTop: 4 }}>📝 {m.notes}</div>
                          {m.refills !== undefined && (
                            <div style={{ fontSize: 13, color: "#6b7280" }}>🔄 {m.refills} refills remaining</div>
                          )}
                        </div>
                        <span style={{
                          background: "#dcfce7", color: "#166534", padding: "4px 12px",
                          borderRadius: 999, fontSize: 12, fontWeight: 700
                        }}>Active</span>
                      </div>
                    </div>
                  ))}

                  {/* Add Medication */}
                  <div style={{
                    padding: "14px", borderRadius: 12, border: "2px dashed #99f6e4",
                    textAlign: "center", cursor: "pointer", color: "#0f766e", fontWeight: 700, fontSize: 14
                  }}>
                    + Add New Medication
                  </div>
                </Card>

                {/* Rx Preview */}
                <Card style={{ background: "linear-gradient(135deg, #f0fdfb 0%, #ecfdf5 100%)", border: "2px dashed #6ee7b7" }}>
                  <h3 style={{ margin: "0 0 4px", color: "#0f766e", fontWeight: 800 }}>📄 Digital Prescription</h3>
                  <p style={{ color: "#6b7280", fontSize: 13, margin: "0 0 16px" }}>PDF-ready format</p>

                  <div style={{ background: "white", borderRadius: 12, padding: 20, border: "1px solid #a7f3d0" }}>
                    <div style={{ borderBottom: "3px solid #0f766e", paddingBottom: 12, marginBottom: 16 }}>
                      <div style={{ fontWeight: 800, color: "#0f766e", fontSize: 18 }}>🏥 MediBridge Hospital</div>
                      <div style={{ fontSize: 12, color: "#6b7280" }}>Digital Prescription · Verified</div>
                    </div>

                    <div style={{ marginBottom: 16 }}>
                      {[
                        ["Patient", `${patient.name} (${patient.id})`],
                        ["Age/Gender", `${patient.age} / ${patient.gender}`],
                        ["Diagnosis", patient.diagnosis],
                        ["Physician", patient.doctor],
                        ["Date", new Date().toLocaleDateString()],
                      ].map(([k, v]) => (
                        <div key={k} style={{ fontSize: 13, marginBottom: 6, display: "flex", gap: 8 }}>
                          <strong style={{ color: "#374151", minWidth: 80 }}>{k}:</strong>
                          <span style={{ color: "#6b7280" }}>{v}</span>
                        </div>
                      ))}
                    </div>

                    <div style={{ borderTop: "1px dashed #d1fae5", paddingTop: 12 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#6b7280", marginBottom: 8, textTransform: "uppercase" }}>Rx:</div>
                      {patient.medications.map((m, i) => (
                        <div key={i} style={{ fontSize: 13, marginBottom: 8, padding: "8px", background: "#f0fdfb", borderRadius: 8 }}>
                          <strong>{i + 1}. {m.name} {m.dose}</strong>
                          <div style={{ color: "#6b7280" }}>Sig: {m.freq} — {m.notes}</div>
                        </div>
                      ))}
                    </div>

                    <div style={{ borderTop: "1px solid #d1fae5", paddingTop: 12, marginTop: 8 }}>
                      <div style={{ fontSize: 12, color: "#6b7280" }}>Physician Signature: _______________</div>
                      <div style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>License No.: MB-2024-001</div>
                    </div>
                  </div>

                  <Button style={{ width: "100%", marginTop: 16, background: "#0f766e", padding: 14 }}>
                    ⬇ Download Rx as PDF
                  </Button>
                </Card>
              </div>
            )}
          </>
        )}

        {!patient && (
          <Card style={{ textAlign: "center", padding: 60 }}>
            <div style={{ fontSize: 64, marginBottom: 16 }}>🩺</div>
            <h3 style={{ color: "#134e4a", margin: "0 0 8px" }}>Enter a Patient ID to begin</h3>
            <p style={{ color: "#6b7280", margin: 0 }}>Load patient data to view analysis, labs, charts, and prescriptions</p>
          </Card>
        )}
      </div>
    </div>
  );
}
