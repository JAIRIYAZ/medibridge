// ─── SHARED UI COMPONENTS — Clinical White Theme ──────────────────────────────

export const riskBadge = (level) => {
    const map = { LOW: "🟢", MODERATE: "🟡", HIGH: "🔴", CRITICAL: "🔴", NORMAL: "🟢" };
    const bg = { LOW: "#dcfce7", MODERATE: "#fef3c7", HIGH: "#fee2e2", CRITICAL: "#fee2e2", NORMAL: "#dcfce7" };
    const text = { LOW: "#15803d", MODERATE: "#b45309", HIGH: "#b91c1c", CRITICAL: "#b91c1c", NORMAL: "#15803d" };
    return { icon: map[level] || "⚪", bg: bg[level] || "#f1f5f9", text: text[level] || "#475569" };
};

export const Card = ({ children, style = {}, className = "", onClick }) => (
    <div className={className} onClick={onClick} style={{
        background: "white", borderRadius: 14, border: "1px solid #e8edf5",
        boxShadow: "0 1px 3px rgba(0,0,0,0.05)", padding: 24,
        cursor: onClick ? "pointer" : undefined, ...style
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
            <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#64748b", marginBottom: 6, textTransform: "uppercase", letterSpacing: ".4px" }}>
                {label}
            </label>
        )}
        <input
            style={{
                width: "100%", padding: "10px 14px", border: "1.5px solid #e2e8f0",
                borderRadius: 10, fontSize: 14, outline: "none", boxSizing: "border-box",
                fontFamily: "inherit", transition: "border-color .15s", background: "#fff",
                color: "#0f172a", ...style
            }}
            onFocus={e => e.target.style.borderColor = "#2563eb"}
            onBlur={e => e.target.style.borderColor = "#e2e8f0"}
            {...props}
        />
    </div>
);

export const Button = ({ children, variant = "primary", style = {}, disabled, ...props }) => {
    const styles = {
        primary: { background: "#2563eb", color: "white", border: "none" },
        success: { background: "#16a34a", color: "white", border: "none" },
        teal: { background: "#2563eb", color: "white", border: "none" },   // mapped to blue
        outline: { background: "white", color: "#2563eb", border: "1.5px solid #2563eb" },
        danger: { background: "#dc2626", color: "white", border: "none" },
        ghost: { background: "transparent", color: "#64748b", border: "1.5px solid #e2e8f0" },
    };
    return (
        <button
            type="button"
            disabled={disabled}
            style={{
                padding: "10px 22px", borderRadius: 10, fontWeight: 700, fontSize: 14,
                cursor: disabled ? "not-allowed" : "pointer", fontFamily: "inherit",
                transition: "opacity .15s", opacity: disabled ? 0.6 : 1,
                ...styles[variant], ...style
            }}
            onMouseEnter={e => { if (!disabled) e.currentTarget.style.opacity = ".85"; }}
            onMouseLeave={e => { if (!disabled) e.currentTarget.style.opacity = "1"; }}
            {...props}
        >
            {children}
        </button>
    );
};

export const Tabs = ({ tabs, active, onChange, accentColor = "#2563eb" }) => (
    <div style={{ display: "flex", gap: 6, marginBottom: 20, flexWrap: "wrap", background: "#f1f5f9", padding: "5px 6px", borderRadius: 12, width: "fit-content" }}>
        {tabs.map(t => (
            <button type="button" key={t.id} onClick={() => onChange(t.id)} style={{
                padding: "8px 18px", borderRadius: 9, cursor: "pointer",
                fontWeight: 700, fontSize: 13, fontFamily: "inherit", transition: "all .15s",
                background: active === t.id ? "white" : "transparent",
                color: active === t.id ? accentColor : "#64748b",
                border: "none",
                boxShadow: active === t.id ? "0 1px 3px rgba(0,0,0,.1)" : "none",
            }}>
                {t.icon} {t.label}
            </button>
        ))}
    </div>
);

// Clean white navbar with blue accent bottom border
export const NavBar = ({ title, roleColor, roleLabel, onLogout, icon, userName }) => (
    <nav style={{
        background: "white", borderBottom: "1px solid #e8edf5",
        padding: "0 32px", height: 60,
        display: "flex", justifyContent: "space-between", alignItems: "center",
        boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
        position: "sticky", top: 0, zIndex: 100,
    }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 22 }}>{icon}</span>
            <span style={{ color: "#0f172a", fontWeight: 800, fontSize: 17 }}>{title}</span>
            <span style={{
                color: "#2563eb", fontSize: 12, marginLeft: 6,
                background: "#eff6ff", padding: "3px 10px", borderRadius: 999,
                fontWeight: 700, border: "1px solid #dbeafe"
            }}>{roleLabel}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {userName && (
                <span style={{ color: "#64748b", fontSize: 13, fontWeight: 600 }}>
                    👤 {userName}
                </span>
            )}
            <button type="button" onClick={onLogout} style={{
                padding: "7px 16px", borderRadius: 8, background: "#f1f5f9",
                color: "#374151", border: "1px solid #e2e8f0", cursor: "pointer",
                fontWeight: 700, fontSize: 13, fontFamily: "inherit",
                transition: "background .15s"
            }}
                onMouseEnter={e => e.currentTarget.style.background = "#e2e8f0"}
                onMouseLeave={e => e.currentTarget.style.background = "#f1f5f9"}
            >Logout</button>
        </div>
    </nav>
);

export const Spinner = ({ color = "#2563eb" }) => (
    <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
        <div style={{
            width: 36, height: 36, border: `4px solid #e2e8f0`,
            borderTop: `4px solid ${color}`, borderRadius: "50%",
            animation: "spin 0.7s linear infinite"
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
);
