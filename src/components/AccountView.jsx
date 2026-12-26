import { useState } from "react";
import { authService } from "../services/authService";
import PasswordInput from "./PasswordInput";
import { PageHead } from "./ui";

// AccountView — ganti password sendiri (user sudah login).
export default function AccountView({ user }) {
  const [form, setForm] = useState({ next: "", confirm: "" });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (form.next !== form.confirm) { setMsg({ type: "err", text: "Konfirmasi password tidak sama." }); return; }
    setBusy(true);
    const res = await authService.changePassword(form.next);
    setBusy(false);
    if (res.ok) { setMsg({ type: "ok", text: "Password berhasil diubah." }); setForm({ next: "", confirm: "" }); }
    else setMsg({ type: "err", text: res.error });
  };

  const legacy = user?.email?.endsWith("@pos.local");

  return (
    <div>
      <PageHead title="Akun saya">
        Masuk sebagai {legacy ? `@${user?.username}` : user?.email}.
      </PageHead>

      <form onSubmit={submit} className="panel panel-pad grid gap-3 max-w-md">
        <label className="field">Password baru
          <PasswordInput value={form.next} onChange={(e) => setForm((f) => ({ ...f, next: e.target.value }))} placeholder="Minimal 6 karakter" autoComplete="new-password" className="input" />
        </label>
        <label className="field">Ulangi password baru
          <PasswordInput value={form.confirm} onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))} placeholder="Ulangi password" autoComplete="new-password" className="input" />
        </label>
        {msg && <div role="status" className={`notice !mb-0 ${msg.type === "ok" ? "" : "notice-error"}`}>{msg.text}</div>}
        <button type="submit" className="btn btn-primary" disabled={busy || form.next.length < 6}>{busy ? "Menyimpan…" : "Simpan password"}</button>
      </form>
    </div>
  );
}
