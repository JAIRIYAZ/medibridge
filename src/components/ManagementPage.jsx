import { useState, useRef } from "react";
import { PATIENTS } from "../data/mockData";
import { Card, Input, Button, Badge, NavBar, riskBadge } from "./UI";

export default function ManagementPage({ onLogout }) {
  const [patients, setPatients] = useState(Object.values(PATIENTS));
  const [form, setForm] = useState({ name: "", age: "", gender: "Male", phone: "", bloodType: "A+" });
  const [uploaded, setUploaded] = useState([]);
  const [saved, setSaved] = useState(null);
  const [copied, setCopied] = useState("");
  const [search, setSearch] = useState("");
  const [activeSection, setActiveSection] = useState("register");
  const fileRef = useRef();

  const nextId = () => {
    const nums = patients.map(p => parseInt(p.id.slice(1)));
    const max = Math.max(...nums, 2);
    return "P" + String(max + 1).padStart(3, "0");
  };

  const save = () => {
    if (!form.name || !form.age) return;
    const id = nextId();
    const riskLevels = ["LOW", "MODERATE", "HIGH"];
    const riskLevel = riskLevels[Math.floor(Math.random() * 3)];
    const riskScore = riskLevel === "LOW" ? Math.floor(Math.random() * 30 + 10)
      : riskLevel === "MODERATE" ? Math.floor(Math.random() * 30 + 40)
        : Math.floor(Math.random() * 20 + 70);

    const newP = {
      ...form, id, riskScore, riskLevel,
      labs: [], medications: [], reports: [], trendData: [],
      diagnosis: "Pending Assessment",
      lastVisit: new Date().toISOString().split("T")[0],
      doctor: "Unassigned",
    };
    setPatients(p => [newP, ...p]);
    setSaved({ id, name: form.name });
    setForm({ name: "", age: "", gender: "Male", phone: "", bloodType: "A+" });
    setUploaded([]);
    setActiveSection("registry");
  };

  const copyId = (id) => {
    navigator.clipboard?.writeText(id);
    setCopied(id);
    setTimeout(() => setCopied(""), 1500);
  };

  const filtered = patients.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.id.toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    total: patients.length,
    high: patients.filter(p => p.riskLevel === "HIGH").length,
    moderate: patients.filter(p => p.riskLevel === "MODERATE").length,
    low: patients.filter(p => p.riskLevel === "LOW").length,
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f1f5f9" }}>
      <NavBar title="MediBridge" role="management" roleColor="#1e40af" roleLabel="Management Portal" onLogout={onLogout} icon="🏥" />

      {/* Stats Bar */}
      <div style={{ background: "#1e3a5f", padding: "16px 32px" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", gap: 24, flexWrap: "wrap" }}>
          {[
            { label: "Total Patients", val: stats.total, color: "white" },
            { label: "High Risk", val: stats.high, color: "#fca5a5" },
            { label: "Moderate Risk", val: stats.moderate, color: "#fde68a" },
            { label: "Low Risk", val: stats.low, color: "#6ee7b7" },
          ].map(s => (
            <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 22, fontWeight: 800, color: s.color }}>{s.val}</span>
              <span style={{ fontSize: 13, color: "rgba(255,255,255,.6)" }}>{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 20px" }}>
        {/* Section Toggle */}
        <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
          {[
            { id: "register", label: "➕ Register Patient" },
            { id: "registry", label: "👥 Patient Registry" },
          ].map(s => (
            <button key={s.id} onClick={() => setActiveSection(s.id)} style={{
              padding: "10px 22px", borderRadius: 10, border: "none", cursor: "pointer",
              fontWeight: 700, fontSize: 14, fontFamily: "inherit",
              background: activeSection === s.id ? "#1e40af" : "white",
              color: activeSection === s.id ? "white" : "#374151",
              border: activeSection === s.id ? "none" : "1.5px solid #e5e7eb",
            }}>{s.label}</button>
          ))}
        </div>

        {activeSection === "register" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }}>
            <Card>
              <h2 style={{ margin: "0 0 20px", color: "#1e3a5f", fontWeight: 800, fontSize: 20 }}>Patient Registration</h2>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div style={{ gridColumn: "1 / -1" }}>
                  <Input label="Full Name *" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="John Doe" />
                </div>
                <Input label="Age *" type="number" value={form.age} onChange={e => setForm(f => ({ ...f, age: e.target.value }))} placeholder="45" />
                <div>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Gender</label>
                  <select value={form.gender} onChange={e => setForm(f => ({ ...f, gender: e.target.value }))}
                    style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 15, fontFamily: "inherit", marginBottom: 16 }}>
                    <option>Male</option><option>Female</option><option>Other</option>
                  </select>
                </div>
                <Input label="Phone" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+1-555-0000" />
                <div>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Blood Type</label>
                  <select value={form.bloodType} onChange={e => setForm(f => ({ ...f, bloodType: e.target.value }))}
                    style={{ width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db", borderRadius: 10, fontSize: 15, fontFamily: "inherit", marginBottom: 16 }}>
                    {["A+", "A−", "B+", "B−", "AB+", "AB−", "O+", "O−"].map(b => <option key={b}>{b}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Patient ID (Auto-generated)</label>
                <div style={{ padding: "10px 14px", background: "#eff6ff", borderRadius: 10, fontSize: 15, fontWeight: 800, color: "#1e40af", border: "1.5px solid #bfdbfe" }}>
                  {nextId()} <span style={{ fontSize: 12, fontWeight: 400, color: "#6b7280" }}>— will be assigned on save</span>
                </div>
              </div>

              {/* Upload Zone */}
              <div
                onClick={() => fileRef.current?.click()}
                style={{
                  border: "2px dashed #93c5fd", borderRadius: 12, padding: 24, textAlign: "center",
                  cursor: "pointer", marginBottom: 16, background: "#eff6ff",
                  transition: "background .15s"
                }}
                onMouseEnter={e => e.currentTarget.style.background = "#dbeafe"}
                onMouseLeave={e => e.currentTarget.style.background = "#eff6ff"}
              >
                <div style={{ fontSize: 32, marginBottom: 8 }}>📎</div>
                <p style={{ margin: 0, color: "#1e40af", fontWeight: 700, fontSize: 14 }}>Click to upload documents</p>
                <p style={{ margin: "4px 0 0", color: "#6b7280", fontSize: 12 }}>Lab reports, Prescriptions, X-Rays (any format)</p>
                <input ref={fileRef} type="file" multiple style={{ display: "none" }}
                  onChange={e => setUploaded(Array.from(e.target.files).map(f => f.name))} />
              </div>

              {uploaded.length > 0 && (
                <div style={{ marginBottom: 16, background: "#f0fdf4", borderRadius: 10, padding: 12 }}>
                  {uploaded.map(f => (
                    <div key={f} style={{ fontSize: 13, color: "#10b981", marginBottom: 4, display: "flex", alignItems: "center", gap: 6 }}>
                      <span>✓</span><span>{f}</span>
                    </div>
                  ))}
                </div>
              )}

              <Button onClick={save} style={{ width: "100%", padding: 14, fontSize: 15 }}>
                💾 Save Patient
              </Button>

              {saved && (
                <div style={{
                  marginTop: 12, background: "#dcfce7", border: "1px solid #86efac",
                  borderRadius: 10, padding: "14px", color: "#166534", fontWeight: 700, textAlign: "center"
                }}>
                  ✅ {saved.name} registered as {saved.id}!
                </div>
              )}
            </Card>

            {/* Preview Card */}
            <Card style={{ background: "linear-gradient(135deg, #eff6ff 0%, #f8fafc 100%)", border: "2px dashed #93c5fd" }}>
              <h3 style={{ margin: "0 0 16px", color: "#1e40af", fontWeight: 800 }}>📋 Registration Preview</h3>
              <div style={{ background: "white", borderRadius: 12, padding: 20 }}>
                <div style={{ borderBottom: "2px solid #1e40af", paddingBottom: 12, marginBottom: 16 }}>
                  <div style={{ fontWeight: 800, color: "#1e40af", fontSize: 18 }}>🏥 MediBridge Hospital</div>
                  <div style={{ fontSize: 12, color: "#6b7280" }}>Patient Registration Form</div>
                </div>
                {[
                  ["Patient ID", nextId()],
                  ["Full Name", form.name || "—"],
                  ["Age", form.age ? `${form.age} years` : "—"],
                  ["Gender", form.gender],
                  ["Blood Type", form.bloodType],
                  ["Phone", form.phone || "—"],
                  ["Registered", new Date().toLocaleDateString()],
                ].map(([label, value]) => (
                  <div key={label} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid #f1f5f9" }}>
                    <span style={{ fontSize: 13, color: "#6b7280" }}>{label}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: "#1e3a5f" }}>{value}</span>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 16, padding: "12px", background: "#fef9c3", borderRadius: 10, fontSize: 13, color: "#854d0e" }}>
                ⚠️ Initial risk assessment will be performed after first lab report upload.
              </div>
            </Card>
          </div>
        )}

        {activeSection === "registry" && (
          <Card>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
              <h2 style={{ margin: 0, color: "#1e3a5f", fontWeight: 800 }}>👥 Patient Registry ({filtered.length})</h2>
              <input
                placeholder="🔍 Search by name or ID..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{
                  padding: "9px 16px", border: "1.5px solid #d1d5db", borderRadius: 10,
                  fontSize: 14, fontFamily: "inherit", outline: "none", width: 260
                }}
              />
            </div>

            {filtered.map(p => {
              const { icon, bg, text } = riskBadge(p.riskLevel);
              return (
                <div key={p.id} style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "16px", borderRadius: 12, border: "1px solid #e5e7eb",
                  marginBottom: 10, background: "#fafafa", flexWrap: "wrap", gap: 12,
                  transition: "box-shadow .15s"
                }}
                  onMouseEnter={e => e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,.08)"}
                  onMouseLeave={e => e.currentTarget.style.boxShadow = "none"}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <div style={{
                      width: 44, height: 44, borderRadius: 12, background: "#1e40af",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      color: "white", fontWeight: 800, fontSize: 13
                    }}>{p.id}</div>
                    <div>
                      <div style={{ fontWeight: 700, color: "#1e3a5f", fontSize: 16 }}>{p.name}</div>
                      <div style={{ fontSize: 13, color: "#6b7280" }}>
                        Age {p.age} · {p.gender} · {p.bloodType || "—"}
                        {p.lastVisit && <span> · Last visit: {p.lastVisit}</span>}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ background: bg, color: text, padding: "4px 12px", borderRadius: 999, fontSize: 13, fontWeight: 700 }}>
                      {icon} {p.riskLevel}
                    </span>
                    <button onClick={() => copyId(p.id)} style={{
                      padding: "6px 14px", borderRadius: 8, background: "white", color: "#1e40af",
                      border: "1.5px solid #1e40af", cursor: "pointer", fontSize: 12, fontWeight: 700, fontFamily: "inherit"
                    }}>
                      {copied === p.id ? "✓ Copied!" : "📋 Copy ID"}
                    </button>
                  </div>
                </div>
              );
            })}

            {filtered.length === 0 && (
              <div style={{ textAlign: "center", padding: 40, color: "#9ca3af" }}>
                <div style={{ fontSize: 40, marginBottom: 8 }}>🔍</div>
                <div>No patients found matching "{search}"</div>
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
