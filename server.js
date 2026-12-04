import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { URL } from "node:url";

const app = express();
const PORT = Number(process.env.PORT || 3000);
const MAX_MB = Math.max(1, Number(process.env.MAX_DOWNLOAD_MB || 100));
const ALLOWED_HOSTS = (process.env.MEDIA_HOST_ALLOWLIST || "")
  .split(",").map(s => s.trim().toLowerCase()).filter(Boolean);

app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json({ limit: "10kb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false }));
app.use(express.static("public"));

const platformHosts = [
  "youtube.com", "youtu.be", "tiktok.com", "instagram.com",
  "facebook.com", "fb.watch", "x.com", "twitter.com", "pinterest.com"
];

function parseSafeUrl(raw) {
  let parsed;
  try { parsed = new URL(raw); } catch { throw new Error("Masukkan URL yang valid."); }
  if (parsed.protocol !== "https:") throw new Error("Hanya URL HTTPS yang diizinkan.");
  if (parsed.username || parsed.password) throw new Error("URL dengan kredensial tidak diizinkan.");
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      /^[0-9.]+$/.test(host) || host.includes(":")) {
    throw new Error("Alamat host ini tidak diizinkan.");
  }
  return parsed;
}

function isPlatformHost(host) {
  return platformHosts.some(domain => host === domain || host.endsWith("." + domain));
}
function isAllowedMediaHost(host) {
  return ALLOWED_HOSTS.some(domain => host === domain || host.endsWith("." + domain));
}

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "Tools URL By Panz API" }));

app.post("/api/inspect", (req, res) => {
  try {
    const parsed = parseSafeUrl(String(req.body?.url || ""));
    if (isPlatformHost(parsed.hostname)) {
      return res.status(200).json({
        ok: false, type: "platform",
        message: "Link platform terdeteksi. Untuk melindungi hak kreator dan mematuhi ketentuan platform, unduhan langsung hanya tersedia melalui API/fitur resmi atau file yang memang Anda miliki dan berhak unduh."
      });
    }
    if (!isAllowedMediaHost(parsed.hostname)) {
      return res.status(403).json({
        ok: false, type: "unsupported",
        message: "Host belum diizinkan. Tambahkan domain media milik Anda atau yang memberi izin ke MEDIA_HOST_ALLOWLIST di backend."
      });
    }
    return res.json({ ok: true, type: "direct-media", host: parsed.hostname, message: "Host diizinkan. Tekan Download untuk memeriksa file media." });
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message });
  }
});

app.post("/api/download", async (req, res) => {
  let parsed;
  try {
    parsed = parseSafeUrl(String(req.body?.url || ""));
    if (!isAllowedMediaHost(parsed.hostname) || isPlatformHost(parsed.hostname)) {
      return res.status(403).json({ ok: false, message: "Unduhan hanya didukung dari domain media yang sudah diizinkan." });
    }

    // No redirects: prevents redirect-based access to internal or unapproved hosts.
    const upstream = await fetch(parsed, { redirect: "manual", signal: AbortSignal.timeout(15000) });
    if (upstream.status >= 300 && upstream.status < 400) {
      return res.status(400).json({ ok: false, message: "URL redirect tidak didukung. Gunakan URL media HTTPS final dari host yang diizinkan." });
    }
    if (!upstream.ok || !upstream.body) {
      return res.status(502).json({ ok: false, message: "File tidak dapat diambil dari sumber." });
    }

    const type = (upstream.headers.get("content-type") || "").toLowerCase();
    if (!type.startsWith("video/")) {
      await upstream.body.cancel();
      return res.status(415).json({ ok: false, message: "Sumber bukan file video." });
    }
    const length = Number(upstream.headers.get("content-length") || 0);
    if (length && length > MAX_MB * 1024 * 1024) {
      await upstream.body.cancel();
      return res.status(413).json({ ok: false, message: `Ukuran file melebihi batas ${MAX_MB} MB.` });
    }

    const safeName = (parsed.pathname.split("/").pop() || "panz-video.mp4")
      .replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
    res.setHeader("Content-Type", type);
    res.setHeader("Content-Disposition", `attachment; filename="${safeName.endsWith(".mp4") ? safeName : "panz-video.mp4"}"`);
    if (length) res.setHeader("Content-Length", String(length));
    const reader = upstream.body.getReader();
    let sent = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      sent += value.byteLength;
      if (sent > MAX_MB * 1024 * 1024) {
        await reader.cancel();
        if (!res.headersSent) res.status(413);
        res.end();
        return;
      }
      if (!res.write(Buffer.from(value))) await new Promise(resolve => res.once("drain", resolve));
    }
    res.end();
  } catch (err) {
    if (!res.headersSent) res.status(400).json({ ok: false, message: err.name === "TimeoutError" ? "Sumber terlalu lama merespons." : (err.message || "Terjadi kesalahan.") });
    else res.end();
  }
});

app.get("*", (_req, res) => res.sendFile(new URL("./public/index.html", import.meta.url).pathname));
app.listen(PORT, () => console.log(`Tools URL By Panz running on port ${PORT}`));
