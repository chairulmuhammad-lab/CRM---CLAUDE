/* Bukan pemilik atau editor: cukup tampilkan toko */
function pembeli() {
  demo = true;
  try {
    localStorage.removeItem("crm");
  } catch {}
  T = TERBIT;
  buka(idHash());
  mode("toko");
  tdraw();
  muatTutup();
  if (teksCatat()) toast("Tautan ini untuk admin. Masuk dengan akun pemilik untuk mencatat pesanan.");
}
async function boot() {
  const t = setTimeout(() => {
    if (!ready && !elMuat.hidden)
      $("#wait").textContent =
        "Data belum bisa dimuat. Periksa koneksi; halaman akan lanjut sendiri setelah tersambung.";
  }, 10000);
  let api = null;
  try {
    api = await window.claude?.use?.("db");
  } catch {}
  if (!api) return pembeli();
  db = api;
  const got = {};
  (async () => {
    /* Dicoba tiga kali. Kalau tetap tidak terbaca, CRM terkunci (lihat pagar) */
    for (let i = 0; i < 3 && !pemilik && !saya; i++) {
      if (i) await new Promise((r) => setTimeout(r, 700));
      try {
        const u = await window.claude.use("user");
        if (u) {
          pemilik = (await u.isOwner()) === true;
          saya = (await u.id()) || "";
        }
      } catch {}
    }
    got.user = 1;
    go();
  })();
  const go = () => {
    if (ready) return sched();
    if (
      got.config &&
      got.papers &&
      got.orders &&
      got.kasir &&
      got.keluar &&
      got.tutup &&
      got.opname &&
      got.gerak &&
      got.rutin &&
      got.calls &&
      got.catalog &&
      got.akses &&
      got.minta &&
      got.ongkir &&
      got.user
    ) {
      ready = true;
      sambungTim();
      sambungEror();
      kirimEror();
      if (diToko()) TD = idHash();
      clearTimeout(t);
      try {
        localStorage.setItem("crm", "1");
      } catch {}
      draw();
      muatTutup();
      pulihkan();
      lanjutTunda();
    }
  };
  const err = () => {
    if (!ready) {
      clearTimeout(t);
      pembeli();
    } else toast("Sambungan data terputus. Muat ulang halaman sebelum mengubah data.");
  };
  db.doc("crm/config").onSnapshot((s) => {
    if (demo) return;
    if (s.exists) {
      RAW.config = s.data();
      terima("config");
      got.config = 1;
      go();
    } else if (!s.metadata?.fromCache && !ready) {
      clearTimeout(t);
      pembeli();
    }
  }, err);
  for (const k of [
    "papers",
    "orders",
    "kasir",
    "keluar",
    "tutup",
    "opname",
    "gerak",
    "rutin",
    "calls",
    "catalog",
    "akses",
    "minta",
    "ongkir",
  ])
    db.collection("crm/data/" + k).onSnapshot((s) => {
      if (demo) return;
      RAW[k] = Object.fromEntries(s.docs.map((d) => [d.id, d.data()]));
      terima(k);
      if (!s.metadata?.fromCache) got[k] = 1;
      go();
    }, err);
  for (const k of ["contacts", "prices"])
    db.doc("crm/" + k).onSnapshot(
      (s) => {
        if (s.exists && !demo) {
          REF[k] = clone(s.data()).items;
          if (ready) sched();
        }
      },
      () => {},
    );
}
const start = (d) => {
  if (!d)
    try {
      const x = JSON.parse(sessionStorage.getItem("crm-layar") || "null");
      sessionStorage.removeItem("crm-layar");
      if (x && Date.now() - x.t < 60000) {
        Object.assign(F, x.F);
        Object.assign(U, x.U);
        if (x.KS) KS = x.KS;
        LAYAR = x;
        if (x.h && !location.hash) history.replaceState(null, "", x.h);
      }
    } catch {}
  if (d) {
    Object.assign(F, d.F);
    Object.assign(U, d.U);
  }
  let k = d;
  try {
    k = k || JSON.parse(localStorage.getItem("toko-keranjang") || "null");
  } catch {}
  if (k) {
    TQ = k.TQ || {};
    Object.assign(TB, k.TB);
    Object.assign(TP, k.TP);
    CO = !!k.CO && !!TP.ref;
    $("#tk-nm").value = TB.nama;
    $("#tk-tl").value = TB.tel;
    $("#tk-ct").value = TB.catatan;
    document.querySelectorAll("[data-al]").forEach((e) => (e.value = TB[e.dataset.al] || ""));
    $("#kr-ong").value = TP.ong || "";
  }
  let c = null;
  try {
    c = localStorage.getItem("crm");
  } catch {}
  if (c) mode("crm");
  else {
    buka(idHash());
    mode("toko");
    tdraw();
    muatTutup();
  }
  boot();
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ F, U, TQ, TB, TP, CO }));
hot?.ready ? hot.ready(start) : start(hot?.data);
