/* ===== Khusus server bersama. Berada di dalam kode CRM, jadi bisa memakai isinya ===== */
{
  const P = window.pallontara;
  if (P) {
    P.pesan = (x) => { toast(x); clearTimeout(tm); };
    P.terbit = (d) => { if (!aJalan) Object.assign(TERBIT, clone(d)); setTimeout(sched); };
    /* Data toko mengikuti server, siapa pun yang memperbaruinya */
    db_toko();
    function db_toko() { window.claude.use("db").then((d) => d.doc("toko").onSnapshot((s) => { if (s.exists && s.data().t !== TERBIT.t && !aJalan) { Object.assign(TERBIT, clone(s.data())); ready && sched(); } })); }
    const beri = ({ kode }, n) => show(`<h2 id="dT">Kode masuk ${esc(n)}</h2><p style="margin:12px 0;font-size:28px;font-weight:600;letter-spacing:.04em;user-select:all">${esc(kode)}</p><p style="margin:0 0 18px">Kirim kode ini ke orangnya, lalu minta ia membuka <strong>${esc(location.host)}/crm</strong>. Berlaku 24 jam dan hanya sekali pakai.</p><div class="act"><button class="o" type="button" data-x>Tutup</button><button type="button" id="aw-salin">Salin kode</button></div>`);
    document.addEventListener("submit", async (e) => {
      if (e.target.id !== "aw-undang") return; e.preventDefault();
      const n = $("#aw-n").value.trim(), b = e.target.querySelector("button"); if (!n) return toast("Tulis namanya dulu.");
      b.disabled = true; try { beri(await P.undang({ n, peran: $("#aw-p").value }), n); } catch (g) { toast(g instanceof TypeError ? "Perlu internet untuk mengundang." : g.message); } b.disabled = false;
    });
    document.addEventListener("click", async (e) => {
      const b = e.target.closest?.("[data-awkode],#aw-salin"); if (!b) return;
      if (b.id === "aw-salin") return navigator.clipboard.writeText(b.closest("dialog").querySelector("p").textContent).then(() => toast("Kode disalin"));
      try { beri(await P.undang({ id: b.dataset.awkode }), b.dataset.awn); } catch (g) { toast(g instanceof TypeError ? "Perlu internet untuk membuat kode." : g.message); }
    });
  }
}
