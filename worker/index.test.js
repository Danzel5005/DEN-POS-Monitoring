import { beforeEach, describe, expect, it } from "vitest";
import worker from "./index.js";
import { EXE_KEY } from "./release.js";

// R2 in-memory + Supabase palsu. Yang diuji perilaku akses: siapa boleh baca
// manifest, siapa boleh unduh/unggah .exe, dan validasi versi.
function makeBucket() {
  const objects = new Map();
  const toHead = (key) => {
    const obj = objects.get(key);
    if (!obj) return null;
    return { key, size: obj.body.length, customMetadata: obj.customMetadata, uploaded: obj.uploaded };
  };
  return {
    objects,
    async put(key, body, opts = {}) {
      const bytes = new Uint8Array(await new Response(body).arrayBuffer());
      objects.set(key, { body: bytes, customMetadata: opts.customMetadata || {}, uploaded: new Date("2026-12-10T00:00:00Z") });
      return { size: bytes.length };
    },
    async head(key) { return toHead(key); },
    async get(key) {
      const obj = objects.get(key);
      if (!obj) return null;
      return { size: obj.body.length, body: new Blob([obj.body]), customMetadata: obj.customMetadata };
    },
  };
}

function env() {
  return {
    RELEASES: makeBucket(),
    ASSETS: { fetch: async () => new Response("asset") },
    SUPABASE_URL: "https://sb.test",
    SUPABASE_ANON_KEY: "anon",
  };
}

const origin = "https://den-pos-monitoring.example";
const url = (path) => `${origin}${path}`;

beforeEach(() => {
  globalThis.fetch = async (input) => {
    const target = String(input);
    if (target.endsWith("/auth/v1/user")) {
      return new Response(JSON.stringify({ id: "user-1" }), { status: 200 });
    }
    if (target.includes("/rest/v1/store_users")) {
      const rows = envAdmin ? [{ user_id: "user-1" }] : [];
      return new Response(JSON.stringify(rows), { status: 200 });
    }
    return new Response("{}", { status: 404 });
  };
  globalThis.envAdmin = true;
});

const put = (e, { version = "1.5.2", notes = "", body = "exe-bytes", auth = "Bearer good" } = {}) =>
  worker.fetch(
    new Request(url(`/api/releases/exe?version=${encodeURIComponent(version)}&notes=${encodeURIComponent(notes)}`), {
      method: "PUT",
      headers: auth ? { authorization: auth, "content-type": "application/octet-stream" } : {},
      body,
    }),
    e,
  );

describe("manifest rilis", () => {
  it("404 saat belum ada rilis", async () => {
    const res = await worker.fetch(new Request(url("/api/releases/latest.json")), env());
    expect(res.status).toBe(404);
  });

  it("publik setelah ada rilis, dan mengarah ke halaman rilis", async () => {
    const e = env();
    await put(e);
    const res = await worker.fetch(new Request(url("/api/releases/latest.json")), e);
    await expect(res.json()).resolves.toMatchObject({
      version: "1.5.2",
      url: `${origin}/rilis`,
    });
  });
});

describe("unggah installer", () => {
  it("menolak tanpa token login", async () => {
    const res = await put(env(), { auth: "" });
    expect(res.status).toBe(403);
  });

  it("menolak non-admin", async () => {
    globalThis.envAdmin = false;
    const res = await put(env());
    expect(res.status).toBe(403);
  });

  it("menolak versi tidak valid sebelum menyimpan", async () => {
    const e = env();
    const res = await put(e, { version: "v1.5" });
    expect(res.status).toBe(400);
    expect(e.RELEASES.objects.has(EXE_KEY)).toBe(false);
  });

  it("menyimpan .exe beserta metadata versi", async () => {
    const e = env();
    const res = await put(e, { notes: "fix printer" });
    expect(res.status).toBe(200);
    expect(e.RELEASES.objects.get(EXE_KEY).customMetadata).toEqual({ version: "1.5.2", notes: "fix printer" });
  });
});

describe("unduh installer", () => {
  it("menolak tanpa token login", async () => {
    const e = env();
    await put(e);
    const res = await worker.fetch(new Request(url("/api/releases/exe")), e);
    expect(res.status).toBe(403);
  });

  it("mengirim file sebagai attachment dengan nama dari versi", async () => {
    const e = env();
    await put(e);
    const res = await worker.fetch(new Request(url("/api/releases/exe"), { headers: { authorization: "Bearer good" } }), e);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="DENPOS-Setup-1.5.2.exe"');
    expect(await res.text()).toBe("exe-bytes");
  });
});

describe("rute lain", () => {
  it("menyerahkan aset non-API ke ASSETS", async () => {
    const res = await worker.fetch(new Request(url("/laporan")), env());
    expect(await res.text()).toBe("asset");
  });

  it("404 untuk rute API tidak dikenal", async () => {
    const res = await worker.fetch(new Request(url("/api/lain")), env());
    expect(res.status).toBe(404);
  });
});
