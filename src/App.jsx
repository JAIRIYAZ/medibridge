import { useState } from "react";
import { USERS } from "./data/mockData";
import LoginPage from "./components/LoginPage";
import ManagementPage from "./components/ManagementPage";
import DoctorPage from "./components/DoctorPage";
import PatientPage from "./components/PatientPage";

export default function App() {
  const [auth, setAuth] = useState(null);

  const login = (username, role, name) => setAuth({ username, role, name });
  const logout = () => setAuth(null);

  if (!auth) return <LoginPage onLogin={login} />;
  if (auth.role === "management") return <ManagementPage onLogout={logout} userName={auth.name} />;
  if (auth.role === "doctor") return <DoctorPage onLogout={logout} userName={auth.name} />;
  if (auth.role === "patient") return <PatientPage onLogout={logout} userName={auth.name} />;

  return null;
}
