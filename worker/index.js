import { EXE_KEY, MAX_UPLOAD_BYTES, validVersion, downloadFilename, manifest, metadataOf } from "./release.js";

// Worker ini hanya melayani /api/releases/* (lihat assets.run_worker_first di
// wrangler.jsonc). Path lain langsung dilayani aset statis SPA.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (url.pathname === "/api/releases/latest.json") return latest(env, url);
    if (url.pathname === "/api/releases/exe") {
      if (request.method === "PUT") return upload(request, env, url);
      if (request.method === "GET" || request.method === "HEAD") return download(request, env);
    }
    return json({ error: "Rute tidak dikenal." }, 404);
  },
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function latest(env, url) {
  const head = await env.RELEASES.head(EXE_KEY);
  const meta = metadataOf(head);
  if (!meta) return json({ error: "Belum ada rilis." }, 404);
  // size/uploadedAt hanya dipakai halaman rilis; update-check.cjs mengabaikannya.
  return json({
    ...manifest({ version: meta.version, notes: meta.notes, origin: url.origin }),
    size: meta.size,
    uploadedAt: meta.uploadedAt,
  });
}

// Hanya admin toko (web_role = admin di store_users) yang boleh membaca atau
// mengganti file .exe. Token diverifikasi Supabase, bukan oleh Worker.
async function isAdmin(request, env) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  const headers = { apikey: env.SUPABASE_ANON_KEY, authorization: `Bearer ${token}`, accept: "application/json" };
  const userRes = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers });
  if (!userRes.ok) return false;
  const { id } = await userRes.json();
  if (!id) return false;
  const roleRes = await fetch(
    `${env.SUPABASE_URL}/rest/v1/store_users?select=user_id&user_id=eq.${id}&membership_status=eq.active&web_role=eq.admin&limit=1`,
    { headers },
  );
  if (!roleRes.ok) return false;
  const rows = await roleRes.json();
  return Array.isArray(rows) && rows.length > 0;
}

async function upload(request, env, url) {
  if (!(await isAdmin(request, env))) return json({ error: "Hanya admin yang boleh mengunggah." }, 403);

  const version = String(url.searchParams.get("version") || "").trim();
  const notes = String(url.searchParams.get("notes") || "").slice(0, 500).trim();
  if (!validVersion(version)) return json({ error: "Versi harus berformat x.y.z." }, 400);
  if (!request.body) return json({ error: "File kosong." }, 400);
  if (Number(request.headers.get("content-length") || 0) > MAX_UPLOAD_BYTES) {
    return json({ error: "Ukuran maksimal 100 MB." }, 413);
  }

  const stored = await env.RELEASES.put(EXE_KEY, request.body, {
    httpMetadata: { contentType: "application/octet-stream" },
    customMetadata: { version, notes },
  });
  return json({ ok: true, version, size: stored.size });
}

async function download(request, env) {
  if (!(await isAdmin(request, env))) return json({ error: "Hanya admin yang boleh mengunduh." }, 403);
  const head = await env.RELEASES.head(EXE_KEY);
  const meta = metadataOf(head);
  if (!meta) return json({ error: "Belum ada rilis." }, 404);

  const headers = {
    "content-type": "application/octet-stream",
    "content-disposition": `attachment; filename="${downloadFilename(meta.version)}"`,
    "content-length": String(head.size),
    "cache-control": "no-store",
  };
  if (request.method === "HEAD") return new Response(null, { headers });
  const obj = await env.RELEASES.get(EXE_KEY);
  if (!obj) return json({ error: "File rilis tidak ditemukan." }, 404);
  return new Response(obj.body, { headers });
}
