export { Usaha } from "./usaha.js";
const KEAMANAN = {
  "content-security-policy": "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src data:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "cache-control": "no-cache",
};
export default {
  async fetch(req, env) {
    const u = new URL(req.url), usaha = env.USAHA.get(env.USAHA.idFromName("pallontara"));
    if (u.pathname.startsWith("/api/")) return usaha.fetch(req);
    if (u.pathname !== "/" && u.pathname !== "/crm") return env.ASSETS.fetch(req);
    const h = await env.ASSETS.fetch(new URL(u.pathname === "/crm" ? "/crm.html" : "/toko.html", u));
    let isi = await h.text();
    if (u.pathname === "/") {
      /* Toko selalu memakai data terbaru, tanpa menerbitkan ulang halaman */
      const t = await (await usaha.fetch(new URL("/api/toko", u))).json();
      if (t) isi = isi.replace(/(<script type="application\/json" id="toko-data">)[^]*?(<\/script>)/, (_, a, b) => a + JSON.stringify(t).replace(/</g, "\\u003c") + b);
    }
    return new Response(isi, { headers: { ...KEAMANAN, "content-type": "text/html; charset=utf-8", ...(u.pathname === "/crm" ? { "x-robots-tag": "noindex" } : {}) } });
  },
};
