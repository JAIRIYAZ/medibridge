// ─── SHARED UI COMPONENTS ─────────────────────────────────────────────────────

export const riskBadge = (level) => {
  const map = { LOW: "🟢", MODERATE: "🟡", HIGH: "🔴", CRITICAL: "🔴", NORMAL: "🟢" };
  const bg = { LOW: "#dcfce7", MODERATE: "#fef9c3", HIGH: "#fee2e2", CRITICAL: "#fee2e2", NORMAL: "#dcfce7" };
  const text = { LOW: "#166534", MODERATE: "#854d0e", HIGH: "#991b1b", CRITICAL: "#991b1b", NORMAL: "#166534" };
  return { icon: map[level] || "⚪", bg: bg[level] || "#f3f4f6", text: text[level] || "#374151" };
};

export const Card = ({ children, style = {}, className = "" }) => (
  <div className={className} style={{
    background: "white",
    borderRadius: 16,
    border: "1px solid #e5e7eb",
    boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
    padding: 24,
    ...style
  }}>
    {children}
  </div>
);

export const Badge = ({ label, level }) => {
  const { icon, bg, text } = riskBadge(level);
  return (
    <span style={{
      background: bg, color: text, padding: "4px 12px", borderRadius: 999,
      fontSize: 13, fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4
    }}>
      {icon} {label}
    </span>
  );
};

export const Input = ({ label, style = {}, ...props }) => (
  <div style={{ marginBottom: 16 }}>
    {label && (
      <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>
        {label}
      </label>
    )}
    <input
      style={{
        width: "100%", padding: "10px 14px", border: "1.5px solid #d1d5db",
        borderRadius: 10, fontSize: 15, outline: "none", boxSizing: "border-box",
        fontFamily: "inherit", transition: "border-color .15s", ...style
      }}
      onFocus={e => e.target.style.borderColor = "#1e40af"}
      onBlur={e => e.target.style.borderColor = "#d1d5db"}
      {...props}
    />
  </div>
);

export const Button = ({ children, variant = "primary", style = {}, ...props }) => {
  const styles = {
    primary: { background: "#1e40af", color: "white", border: "none" },
    success: { background: "#10b981", color: "white", border: "none" },
    teal: { background: "#0f766e", color: "white", border: "none" },
    outline: { background: "white", color: "#1e40af", border: "1.5px solid #1e40af" },
    danger: { background: "#ef4444", color: "white", border: "none" },
    ghost: { background: "transparent", color: "#6b7280", border: "1.5px solid #e5e7eb" },
  };
  return (
    <button
      style={{
        padding: "10px 22px", borderRadius: 10, fontWeight: 700, fontSize: 14,
        cursor: "pointer", fontFamily: "inherit", transition: "opacity .15s",
        ...styles[variant], ...style
      }}
      onMouseEnter={e => e.currentTarget.style.opacity = ".85"}
      onMouseLeave={e => e.currentTarget.style.opacity = "1"}
      {...props}
    >
      {children}
    </button>
  );
};

export const Tabs = ({ tabs, active, onChange, accentColor = "#1e40af" }) => (
  <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
    {tabs.map(t => (
      <button
        key={t.id}
        onClick={() => onChange(t.id)}
        style={{
          padding: "8px 20px", borderRadius: 10, border: "none", cursor: "pointer",
          fontWeight: 700, fontSize: 13, fontFamily: "inherit", transition: "all .15s",
          background: active === t.id ? accentColor : "white",
          color: active === t.id ? "white" : "#374151",
          border: active === t.id ? "none" : "1.5px solid #e5e7eb",
        }}
      >
        {t.icon} {t.label}
      </button>
    ))}
  </div>
);

export const StatCard = ({ icon, label, value, unit, level, accentColor }) => {
  const { bg, text } = riskBadge(level || "NORMAL");
  return (
    <Card style={{ textAlign: "center" }}>
      <div style={{ fontSize: 28 }}>{icon}</div>
      <div style={{ fontSize: 13, color: "#6b7280", fontWeight: 600, marginTop: 8 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 800, color: accentColor || "#1e3a5f", margin: "4px 0" }}>
        {value}<span style={{ fontSize: 13, fontWeight: 500, color: "#6b7280" }}> {unit}</span>
      </div>
      {level && (
        <span style={{ background: bg, color: text, padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700 }}>
          {level}
        </span>
      )}
    </Card>
  );
};

export const NavBar = ({ title, role, roleColor, roleLabel, onLogout, icon }) => (
  <nav style={{
    background: roleColor, padding: "16px 32px",
    display: "flex", justifyContent: "space-between", alignItems: "center",
    boxShadow: "0 2px 12px rgba(0,0,0,0.12)"
  }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <span style={{ fontSize: 22 }}>{icon}</span>
      <span style={{ color: "white", fontWeight: 800, fontSize: 18 }}>{title}</span>
      <span style={{
        color: "rgba(255,255,255,.8)", fontSize: 13, marginLeft: 8,
        background: "rgba(255,255,255,.15)", padding: "3px 10px", borderRadius: 999
      }}>
        {roleLabel}
      </span>
    </div>
    <button
      onClick={onLogout}
      style={{
        padding: "8px 18px", borderRadius: 10, background: "rgba(255,255,255,.15)",
        color: "white", border: "1px solid rgba(255,255,255,.3)", cursor: "pointer",
        fontWeight: 700, fontSize: 13, fontFamily: "inherit"
      }}
    >
      Logout
    </button>
  </nav>
);
