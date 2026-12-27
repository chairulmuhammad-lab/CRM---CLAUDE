/* Berkas .xlsx kecil tanpa pustaka. Nomor WhatsApp tetap teks, nominal tetap angka, tanggal tetap tanggal.
   lajur: [judul, lebar, jenis] dengan jenis "" teks, "t" tanggal, "r" rupiah */
const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n >>> 0;
});
function zip(isi) {
  const E = new TextEncoder(),
    B = [],
    P = [];
  let at = 0;
  const kepala = (sig, L) => {
    const v = new DataView(new ArrayBuffer(4 + L.reduce((a, [, w]) => a + w, 0)));
    v.setUint32(0, sig, true);
    let i = 4;
    for (const [x, w] of L) {
      if (w === 2) v.setUint16(i, x, true);
      else v.setUint32(i, x, true);
      i += w;
    }
    return new Uint8Array(v.buffer);
  };
  for (const [nama, teks] of isi) {
    const n = E.encode(nama),
      d = E.encode(teks);
    let c = 0xffffffff;
    for (const x of d) c = CRC[(c ^ x) & 255] ^ (c >>> 8);
    const sama = [
        [20, 2],
        [0x0800, 2],
        [0, 2],
        [0, 2],
        [33, 2],
        [(c ^ 0xffffffff) >>> 0, 4],
        [d.length, 4],
        [d.length, 4],
        [n.length, 2],
        [0, 2],
      ],
      k = kepala(0x04034b50, sama);
    B.push(k, n, d);
    P.push(kepala(0x02014b50, [[20, 2], ...sama, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]), n);
    at += k.length + n.length + d.length;
  }
  const pj = P.reduce((a, x) => a + x.length, 0);
  P.push(
    kepala(0x06054b50, [
      [0, 2],
      [0, 2],
      [isi.length, 2],
      [isi.length, 2],
      [pj, 4],
      [at, 4],
      [0, 2],
    ]),
  );
  const R = new Uint8Array(at + P.reduce((a, x) => a + x.length, 0));
  let i = 0;
  for (const x of [...B, ...P]) {
    R.set(x, i);
    i += x.length;
  }
  return R;
}
function xlsx(lembar, lajur, baris, lain = []) {
  const LB = [[lembar, lajur, baris], ...lain];
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    NS = "http://schemas.openxmlformats.org/",
    M = `xmlns="${NS}spreadsheetml/2006/main"`,
    R = `${NS}officeDocument/2006/relationships`,
    aman = (x) => esc(String(x ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")),
    kol = (i) => String.fromCharCode(65 + i),
    teks = (x, a, s) =>
      `<c r="${a}" t="inlineStr" s="${s}"><is><t xml:space="preserve">${aman(x)}</t></is></c>`,
    hari = (t) => {
      const d = new Date(t);
      return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) + 25569;
    },
    sel = (x, j, a) =>
      x === "" || x == null
        ? ""
        : j === "t"
          ? `<c r="${a}" s="2"><v>${hari(x)}</v></c>`
          : j === "r"
            ? `<c r="${a}" s="3"><v>${+x || 0}</v></c>`
            : teks(x, a, 0);
  return zip([
    [
      "[Content_Types].xml",
      `${X}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${LB.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    ],
    [
      "_rels/.rels",
      `${X}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
    [
      "xl/workbook.xml",
      `${X}<workbook ${M} xmlns:r="${R}"><sheets>${LB.map(([n], i) => `<sheet name="${aman(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    ],
    [
      "xl/_rels/workbook.xml.rels",
      `${X}<Relationships xmlns="${NS}package/2006/relationships">${LB.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${LB.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    ],
    [
      "xl/styles.xml",
      `${X}<styleSheet ${M}><numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="165" formatCode="#,##0"/></numFmts><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    ],
    ...LB.map(([, lajur, baris], no) => [
      `xl/worksheets/sheet${no + 1}.xml`,
      `${X}<worksheet ${M}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${lajur.map(([, w], i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData><row r="1">${lajur.map(([n], i) => teks(n, kol(i) + 1, 1)).join("")}</row>${baris.map((b, y) => `<row r="${y + 2}">${b.map((x, i) => sel(x, lajur[i][2], kol(i) + (y + 2))).join("")}</row>`).join("")}</sheetData><autoFilter ref="A1:${kol(lajur.length - 1)}${baris.length + 1}"/></worksheet>`,
    ]),
  ]);
}
/* Google Drive milik orang yang menekan tombol. Susunan foldernya: Pallontara CRM / bagian (01 Invoices, 02 Cashier, dan seterusnya) / 2026 / 202612 Desember */
const DRIVE = "Google Drive",
  FOLDER = "application/vnd.google-apps.folder",
  dIngat = {};
const dIsi = (r) => {
  const p = r?.payload,
    x = typeof p === "string" ? JSON.parse(p) : p;
  return x?.file || x || {};
};
/* Folder yang sudah ada dipakai lagi. Folder yang baru dibuat diingat sebentar karena pencarian Drive bisa terlambat */
async function dFolder(mcp, nama, induk) {
  const k = (induk || "") + "/" + nama,
    m = dIngat[k];
  if (m && Date.now() - m.t < 3e5) return m.id;
  const q = nama.replace(/[\\']/g, "\\$&"),
    c = dIsi(
      await mcp.callTool(DRIVE, "search_files", {
        query: `title = '${q}' and mimeType = '${FOLDER}' and trashed = false and ${induk ? `parentId = '${induk}'` : "owner = 'me'"}`,
        excludeContentSnippets: true,
        pageSize: 10,
      }),
    );
  let id = (c.files || []).find((f) => f.title === nama)?.id;
  if (!id)
    id = dIsi(
      await mcp.callTool(DRIVE, "create_file", {
        title: nama,
        contentMimeType: FOLDER,
        ...(induk ? { parentId: induk } : {}),
      }),
    ).id;
  if (!id) throw { code: "folder" };
  dIngat[k] = { id, t: Date.now() };
  return id;
}
const galatDrive = (c, kirim) =>
  /server_not|needs_reauth|selection_required/.test(c)
    ? "Google Drive belum tersambung. Sambungkan di Settings, Connectors di claude.ai, lalu coba lagi."
    : /not_|consent|approval|blocked|capability/.test(c)
      ? "Akses Google Drive belum diizinkan. Buka halaman ini di claude.ai, lalu pilih izinkan."
      : kirim
        ? "Belum ada kepastian dari Google Drive. Periksa foldernya sebelum mengekspor lagi."
        : "Belum tersimpan ke Google Drive. Coba lagi.";
let dSibuk = false;
async function eksporInvoice(b) {
  if (dSibuk) return;
  dSibuk = true;
  const teks = "Ekspor ke Spreadsheet",
    tulis = (x, mati) =>
      [b, $("[data-drive]")].forEach((t) => {
        if (!t) return;
        t.disabled = mati;
        t.textContent = x;
      });
  tulis("Menyimpan ke Drive…", true);
  muatBuka("Menyimpan ke Drive…");
  let kirim = false;
  try {
    const mcp = await window.claude.use("mcp");
    if (!mcp) throw { code: "not_granted" };
    const w = new Date(),
      dua = (x) => String(x).padStart(2, "0"),
      data = xlsx(
        "Invoices",
        [
          ["Nomor", 18, ""],
          ["Terbit", 12, "t"],
          ["Pelanggan", 26, ""],
          ["WhatsApp", 18, ""],
          ["Pekerjaan", 38, ""],
          ["Total", 14, "r"],
          ["Diterima", 14, "r"],
          ["Kurang", 14, "r"],
          ["Lebih", 14, "r"],
          ["Status", 18, ""],
          ["Catatan", 32, ""],
        ],
        orders()
          .sort((x, y) => x.made - y.made)
          .map((i) => [
            i.no,
            i.made,
            i.c,
            i.tel,
            i.job,
            i.total,
            paid(i),
            left(i),
            over(i),
            status(i),
            i.catatan,
          ]),
      );
    const induk = await dBulan(mcp, w);
    let biner = "";
    for (let i = 0; i < data.length; i += 8192) biner += String.fromCharCode(...data.subarray(i, i + 8192));
    kirim = true;
    const f = dIsi(
      await mcp.callTool(DRIVE, "create_file", {
        title: `${kodeTgl(w)} Invoices ${dua(w.getHours())}.${dua(w.getMinutes())}`,
        parentId: induk,
        contentMimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        base64Content: btoa(biner),
      }),
    );
    toast("Tersimpan di Google Drive");
    if (/^https:\/\//.test(f.viewUrl || "")) {
      const a = document.createElement("a");
      a.href = f.viewUrl;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "Buka spreadsheet";
      $("#toast").insertBefore(a, $("#toast").lastElementChild);
      clearTimeout(tm);
      tm = setTimeout(() => ($("#toast").hidden = true), 20000);
    }
  } catch (e) {
    const c = e?.code || "";
    for (const k in dIngat) delete dIngat[k];
    toast(galatDrive(c, kirim));
  }
  dSibuk = false;
  muatTutup();
  tulis(teks, false);
}
