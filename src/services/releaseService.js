import { supabase } from "./supabaseClient";

const BASE = "/api/releases";

async function authHeader() {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sesi berakhir. Silakan login ulang.");
  return { authorization: `Bearer ${token}` };
}

async function errorMessage(res) {
  const body = await res.json().catch(() => null);
  return body?.error || `Permintaan gagal (HTTP ${res.status}).`;
}

export const releaseService = {
  /** Rilis terbaru, atau null bila belum ada unggahan. */
  async latest() {
    const res = await fetch(`${BASE}/latest.json`, { cache: "no-store" });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(await errorMessage(res));
    return res.json();
  },

  async upload(file, version, notes) {
    const headers = await authHeader();
    const query = new URLSearchParams({ version, notes: notes || "" });
    const res = await fetch(`${BASE}/exe?${query}`, {
      method: "PUT",
      headers: { ...headers, "content-type": "application/octet-stream" },
      body: file,
    });
    if (!res.ok) throw new Error(await errorMessage(res));
    return res.json();
  },

  /** Unduh .exe sebagai blob; link langsung tidak membawa token login. */
  async download() {
    const res = await fetch(`${BASE}/exe`, { headers: await authHeader() });
    if (!res.ok) throw new Error(await errorMessage(res));
    const blob = await res.blob();
    const disposition = res.headers.get("content-disposition") || "";
    const name = /filename="([^"]+)"/.exec(disposition)?.[1] || "DENPOS-Setup.exe";
    return { blob, name };
  },
};
