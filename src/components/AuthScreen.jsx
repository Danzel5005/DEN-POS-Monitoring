import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authService } from "../services/authService";
import PasswordInput from "./PasswordInput";

// AuthScreen — Login & Daftar akun (Supabase Auth, satu project milik pemilik
// aplikasi). Login menerima EMAIL baru maupun username akun lama.
export default function AuthScreen({ onLogin }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [form, setForm] = useState({ email: "", password: "", name: "", confirm: "" });
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setInfo("");
    if (!form.email || !form.password) { setError("Email dan password wajib diisi."); return; }

    setLoading(true);
    try {
      if (mode === "login") {
        const res = await authService.signIn({ email: form.email, password: form.password });
        if (!res.ok) { setError(res.error); return; }
        onLogin(res.user);
        navigate("/laporan", { replace: true });
      } else {
        if (form.password !== form.confirm) { setError("Konfirmasi password tidak sama."); return; }
        const res = await authService.signUp({ email: form.email, password: form.password, name: form.name });
        if (!res.ok) { setError(res.error); return; }
        if (res.needsEmailConfirmation) {
          setInfo("Akun dibuat. Cek email konfirmasi, lalu login.");
          setMode("login");
          return;
        }
        onLogin(res.user);
        navigate("/laporan", { replace: true });
      }
    } catch (err) {
      setError(err?.message || "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next) => { setMode(next); setError(""); setInfo(""); };

  return (
    <div className="auth">
      <div className="auth-card">
        <img src="/icons/android-chrome-192x192.png" alt="DEN POS" width="96" height="96" className="mx-auto" />
        <h1 className="text-xl font-extrabold text-center mb-5">{mode === "login" ? "Masuk ke monitoring" : "Buat akun baru"}</h1>

        {!authService.configured && (
          <div className="notice notice-warn">
            Supabase belum dikonfigurasi. Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di file <code>.env</code>.
          </div>
        )}

        <form onSubmit={submit} className="grid gap-4">
          {mode === "register" && (
            <label className="field">Nama
              <input type="text" value={form.name} onChange={set("name")} className="input" placeholder="Nama Anda (opsional)" autoComplete="name" />
            </label>
          )}
          <label className="field">Email
            <input type={mode === "login" ? "text" : "email"} inputMode="email" value={form.email} onChange={set("email")} className="input" placeholder="nama@email.com" autoComplete="username" />
            <span className="hint !mt-0">{mode === "login" ? "Akun lama bisa memakai username-nya." : "Gunakan email aktif untuk konfirmasi."}</span>
          </label>
          <label className="field">Password
            <PasswordInput value={form.password} onChange={set("password")} className="input" placeholder="Minimal 6 karakter" autoComplete={mode === "login" ? "current-password" : "new-password"} />
          </label>
          {mode === "register" && (
            <label className="field">Ulangi password
              <PasswordInput value={form.confirm} onChange={set("confirm")} className="input" placeholder="Ulangi password" autoComplete="new-password" />
            </label>
          )}

          {error && <div role="alert" className="notice notice-error !mb-0">{error}</div>}
          {info && <div role="status" className="notice !mb-0">{info}</div>}

          <button type="submit" disabled={loading} className="btn btn-primary">
            {loading ? "Memproses…" : mode === "login" ? "Masuk" : "Daftar"}
          </button>
        </form>

        <p className="muted text-sm text-center mt-5">
          {mode === "login" ? "Belum punya akun? " : "Sudah punya akun? "}
          <button type="button" className="link-btn" onClick={() => switchMode(mode === "login" ? "register" : "login")}>
            {mode === "login" ? "Daftar" : "Masuk"}
          </button>
        </p>
      </div>
    </div>
  );
}
