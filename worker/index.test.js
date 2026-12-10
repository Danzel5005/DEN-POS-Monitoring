import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "./index.js";

const env = { ASSETS: { fetch: async () => new Response("asset") }, RELEASE_REPO: "owner/repo" };
const call = (path, e = env) => worker.fetch(new Request(`https://denpos.test${path}`), e);

const release = {
  tag_name: "v1.5.2",
  name: "Rilis 1.5.2",
  draft: false,
  prerelease: false,
  html_url: "https://github.com/owner/repo/releases/tag/v1.5.2",
  assets: [{ name: "DEN POS Setup 1.5.2.exe", size: 1000, browser_download_url: "https://example.test/a.exe" }],
};

afterEach(() => { vi.unstubAllGlobals(); });

describe("GET /api/releases/latest.json", () => {
  it("meneruskan rilis GitHub sebagai manifest", async () => {
    vi.stubGlobal("fetch", async (url, init) => {
      expect(url).toBe("https://api.github.com/repos/owner/repo/releases/latest");
      expect(init.headers["user-agent"]).toBe("denpos-monitoring");
      return new Response(JSON.stringify(release), { status: 200 });
    });
    const res = await call("/api/releases/latest.json");
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ version: "1.5.2", url: release.html_url });
  });

  it("mengirim token GitHub bila disediakan (menghindari rate limit)", async () => {
    vi.stubGlobal("fetch", async (_url, init) => {
      expect(init.headers.authorization).toBe("Bearer ghp_test");
      return new Response(JSON.stringify(release), { status: 200 });
    });
    await call("/api/releases/latest.json", { ...env, GITHUB_TOKEN: "ghp_test" });
  });

  it("404 bila repo belum punya rilis", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 404 }));
    expect((await call("/api/releases/latest.json")).status).toBe(404);
  });

  it("502 bila GitHub gagal, tanpa membocorkan isi balasan", async () => {
    vi.stubGlobal("fetch", async () => new Response('{"message":"rate limited"}', { status: 403 }));
    const res = await call("/api/releases/latest.json");
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain("rate limited");
  });

  it("404 bila rilis terbaru adalah prerelease", async () => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ ...release, prerelease: true }), { status: 200 }));
    expect((await call("/api/releases/latest.json")).status).toBe(404);
  });

  it("500 bila RELEASE_REPO tidak diatur", async () => {
    expect((await call("/api/releases/latest.json", { ...env, RELEASE_REPO: "" })).status).toBe(500);
  });
});

describe("routing", () => {
  it("menyerahkan non-API ke aset", async () => {
    expect(await (await call("/laporan")).text()).toBe("asset");
  });

  it("404 untuk API tidak dikenal", async () => {
    expect((await call("/api/lain")).status).toBe(404);
  });
});
