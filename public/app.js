const $ = (s) => document.querySelector(s);
const input = $("#urlInput");
const result = $("#result");
const button = $("#processBtn");
$("#year").textContent = new Date().getFullYear();

function show(message, error = false, html = false) {
  result.hidden = false;
  result.className = "result" + (error ? " error" : "");
  if (html) result.innerHTML = message;
  else result.textContent = message;
}
$("#pasteBtn").addEventListener("click", async () => {
  try { input.value = await navigator.clipboard.readText(); input.focus(); }
  catch { show("Clipboard tidak tersedia. Tempel URL secara manual.", true); }
});
$("#processBtn").addEventListener("click", async () => {
  const url = input.value.trim();
  if (!url) return show("Tempel URL terlebih dahulu.", true);
  button.disabled = true;
  button.querySelector("span").textContent = "CHECKING SOURCE...";
  result.hidden = true;
  try {
    const check = await fetch("/api/inspect", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url })
    });
    const data = await check.json();
    if (!data.ok) return show(data.message || "Sumber belum didukung.", true);
    const selected = document.querySelector('input[name="variant"]:checked').value;
    const note = selected === "watermark"
      ? "Preferensi: pertahankan watermark/atribusi asli."
      : "Preferensi: file original tanpa watermark tambahan; watermark yang sudah ada tidak dihapus.";
    show(`${data.message} ${note} Klik tombol di bawah untuk mengunduh file yang diizinkan.`, false);
    const download = document.createElement("button");
    download.className = "primary-btn";
    download.style.marginTop = "10px";
    download.textContent = "DOWNLOAD AUTHORIZED FILE ↓";
    download.addEventListener("click", async () => {
      download.disabled = true;
      download.textContent = "PREPARING FILE...";
      try {
        const response = await fetch("/api/download", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url })
        });
        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          throw new Error(err.message || "Unduhan gagal.");
        }
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = objectUrl; a.download = "panz-video.mp4";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
        download.textContent = "DOWNLOAD STARTED ✓";
      } catch (err) {
        download.disabled = false; download.textContent = "RETRY DOWNLOAD ↓";
        show(err.message, true);
      }
    });
    result.appendChild(document.createElement("br"));
    result.appendChild(download);
  } catch {
    show("Tidak dapat terhubung ke backend. Pastikan server berjalan.", true);
  } finally {
    button.disabled = false;
    button.querySelector("span").textContent = "CHECK URL";
  }
});
input.addEventListener("keydown", e => { if (e.key === "Enter") button.click(); });