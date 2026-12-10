import { GITHUB_API, manifestFromRelease } from "./release.js";

// Worker hanya melayani /api/* (lihat assets.run_worker_first). Path lain
// langsung dilayani aset statis SPA.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (url.pathname === "/api/releases/latest.json") return latest(request, env);
    return json({ error: "Rute tidak dikenal." }, 404);
  },
};

function json(body, status = 200, cache = "no-store") {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": cache },
  });
}

async function latest(request, env) {
  const repo = String(env.RELEASE_REPO || "").trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return json({ error: "RELEASE_REPO belum diatur." }, 500);

  const upstream = await fetch(`${GITHUB_API}/repos/${repo}/releases/latest`, {
    headers: {
      accept: "application/vnd.github+json",
      "user-agent": "denpos-monitoring",
      ...(env.GITHUB_TOKEN ? { authorization: `Bearer ${env.GITHUB_TOKEN}` } : {}),
    },
  });
  if (upstream.status === 404) return json({ error: "Belum ada rilis." }, 404);
  if (!upstream.ok) return json({ error: `GitHub membalas HTTP ${upstream.status}.` }, 502);

  const manifest = manifestFromRelease(await upstream.json());
  if (!manifest) return json({ error: "Rilis terbaru bukan rilis publik yang bisa diumumkan." }, 404);

  // Rilis berubah jarang; cache singkat mengurangi panggilan API GitHub tanpa
  // membuat pengguna menunggu terlalu lama untuk versi baru.
  return json(manifest, 200, "public, max-age=300");
}
