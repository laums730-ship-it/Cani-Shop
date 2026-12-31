(async () => {
  // ---------- Fotos seguras: ninguna foto se queda sin cargar ----------
  // Si una foto falla (señal floja, muchas fotos a la vez, Safari que se "olvida" de las perezosas), se reintenta sola.
  (() => {
    const MAX = 4, ES = /^(data:|blob:)/;
    const base = u => u.replace(/([?&])_r=\d+&?/, "$1").replace(/[?&]$/, "");
    const reintentar = (im, forzar) => {
      const src = im.getAttribute("src") || "";
      if (!src || ES.test(src) || /\.svg(\?|$)/.test(src) && !/supabase|shopify/.test(src)) return;
      const n = +(im.dataset.rr || 0);
      if (n >= MAX && !forzar) return;
      im.dataset.rr = n + 1;
      im.loading = "eager";
      const b = base(src);
      setTimeout(() => { im.src = b + (b.includes("?") ? "&" : "?") + "_r=" + Date.now() % 1e6; }, Math.min(300 * Math.pow(2, n), 3000));
    };
    document.addEventListener("error", e => { const im = e.target; if (!im || im.tagName !== "IMG" || im.dataset.sinReint) return;
      const u = im.getAttribute("src") || ""; if (/\/storage\/v1\/render\/image\/public\//.test(u) && !im.dataset.orig) { im.dataset.orig = "1"; im.src = u.replace("/render/image/public/", "/object/public/").replace(/\?width=\d+&resize=contain&quality=\d+$/, ""); return; }
      reintentar(im); }, true);
    // Revisión de fotos JPG: si el archivo llega cortado (le falta el final), se pide de nuevo; si sigue mal, se muestra otra foto del producto o el logo
    const cola = [], vistos = new Set();
    const jpgOk = async u => { try { const r = await fetch(u, { cache: "reload" }); if (!r.ok) return null; const b = await r.blob(); if (b.size < 4) return null; const t = new Uint8Array(await b.slice(b.size - 2).arrayBuffer()); return t[0] === 0xFF && t[1] === 0xD9 ? b : false; } catch { return null; } };
    const verificar = async im => {
      const u = im.currentSrc || im.src; if (!/\.jpe?g(\?|$)/i.test(u) || im.dataset.v === "1") return;
      im.dataset.v = "1";
      let r = null;
      for (let k = 0; k < 3 && !r; k++) { r = await jpgOk(u); if (!r) await new Promise(z => setTimeout(z, 600 * (k + 1))); }
      if (r) { if (im.src === u || im.currentSrc === u) im.src = URL.createObjectURL(r); return; }
      if (r === false || r === null) { im.dataset.sinReint = "1"; im.src = im.dataset.fb || T.logo || "estrella-rosa.svg"; im.classList.add("foto-falla"); }
    };
    document.addEventListener("load", e => { const im = e.target; if (im && im.tagName === "IMG") { im.dataset.rr = 0; im.classList.remove("foto-falla"); if (!im.src.startsWith("blob:")) verificar(im); } }, true);
    const barrer = () => {
      const alto = innerHeight || 800;
      document.querySelectorAll("img").forEach(im => {
        const src = im.getAttribute("src") || "";
        if (!src || ES.test(src)) return;
        const r = im.getBoundingClientRect();
        if (!r.width && !r.height) { if (im.closest(".pdx-pista,.cj-grid")) {} else return; }
        const cerca = r.bottom > -alto && r.top < alto * 2.2;
        if (im.complete && im.naturalWidth === 0) { reintentar(im, true); return; }
        if (!im.complete && cerca && !im.classList.contains("f2")) {
          if (im.loading === "lazy") im.loading = "eager";
        }
      });
    };
    setInterval(barrer, 1500);
    ["online", "pageshow", "focus", "hashchange", "scroll"].forEach(ev => addEventListener(ev, () => { clearTimeout(barrer.t); barrer.t = setTimeout(barrer, ev === "scroll" ? 400 : 200); }, { passive: true }));
    document.addEventListener("visibilitychange", () => { if (!document.hidden) barrer(); });
  })();
  const T = window.TIENDA, SB = window.SUPABASE || {};
  let CATS = window.CATEGORIAS || [];
  let PRODS = window.PRODUCTOS || [];
  const $ = s => document.querySelector(s);
  // ---------- Sin emojis en toda la tienda ----------
  const RX_EMO = /(?![©®™♡])\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D\u20E3]/gu;
  const limpiarTxt = t => t.replace(RX_EMO, "").replace(/ {2,}/g, " ").replace(/ +([!?.,:;)])/g, "$1");
  const limpiarNodo = raiz => {
    if (raiz.nodeType === 3) { const v = limpiarTxt(raiz.nodeValue); if (v !== raiz.nodeValue) raiz.nodeValue = v; return; }
    if (raiz.nodeType !== 1 || raiz.closest("script,style,textarea")) return;
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { if (n.parentElement && n.parentElement.closest("script,style,textarea")) continue; const v = limpiarTxt(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
    raiz.querySelectorAll && raiz.querySelectorAll("[placeholder],[title],[aria-label]").forEach(el => ["placeholder", "title", "aria-label"].forEach(a => { const v = el.getAttribute(a); if (v) { const l = limpiarTxt(v); if (l !== v) el.setAttribute(a, l); } }));
  };
  limpiarNodo(document.body);
  new MutationObserver(ms => ms.forEach(m => { if (m.type === "characterData") limpiarNodo(m.target); else m.addedNodes.forEach(limpiarNodo); }))
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  const _ph = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "placeholder");
  if (_ph && _ph.set) Object.defineProperty(HTMLInputElement.prototype, "placeholder", { get: _ph.get, set(v) { _ph.set.call(this, limpiarTxt(String(v))); }, configurable: true });
  const app = $("#app");
  const bs = n => `${T.moneda} ${Number(n).toFixed(2).replace(".", ",")}`;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // stock puede ser número (cantidad) o true/false
  const disp = x => x === true || ((typeof x === "number" || (typeof x === "string" && x.trim() !== "")) && +x > 0);
  const tieneVar = p => Array.isArray(p.variantes) && p.variantes.length > 0;
  const hayStock = p => tieneVar(p) ? p.variantes.some(v => disp(v.stock)) : (p.stock === undefined || disp(p.stock));
  const sinEmoji = t => String(t ?? "").replace(/(?!♡)[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D\u20E3]/gu, "").replace(/[ \t]{2,}/g, " ").replace(/^[ \t]+|[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
  const foto = p => (p.imagenes && p.imagenes[0]) || T.logo;
  // Miniaturas livianas: las fotos de las listas se piden más chicas (Supabase las reduce); si falla, se usa la original
  // Antes las miniaturas se pedían a Supabase ("render/image"), pero cada foto distinta cuenta como
  // una transformación y el plan Pro solo incluye 100 al mes (lo demás se cobra). Las fotos ya son WebP
  // livianas, así que se usa la original y no se gasta ninguna transformación.
  const mini = u => String(u || "");
  // Precios especiales por paquete (ej. 3 por Bs 55): siempre se cobra la combinación más barata
  const paqDe = p => (Array.isArray(p.paquetes) ? p.paquetes : []).filter(t => !t.oculto).map(t => ({ cant: Math.floor(+t.cant), precio: +t.precio })).filter(t => t.cant >= 1 && t.precio > 0).sort((x, y) => x.cant - y.cant);
  const costoPaq = (p, q) => { const paq = paqDe(p), best = [0]; for (let i = 1; i <= q; i++) { let b = best[i - 1] + p.precio; paq.forEach(t => { if (t.cant <= i) b = Math.min(b, best[i - t.cant] + t.precio); }); best.push(b); } return best[q] || 0; };
  const esJuego = p => !!(p && Array.isArray(p.categorias) && p.categorias.includes("juegos-de-mesa"));
  // Combo de juegos de mesa: con 2 juegos el más barato tiene 10% menos; con 3 o más, 20% menos
  // Kit Vacaciones Creativas: libro para colorear + marcadores acrílicos juntos = Bs 11 menos por cada par
  // Kits: varios productos juntos a precio especial. El descuento va en la línea del producto "en"
  const KITS = [
    { id: "vacaciones", nombre: "Kit Vacaciones Creativas", sub: "Libro para colorear + 24 marcadores acrílicos", corto: "Kit libro + marcadores", items: ["libro-bobbie-goods-para-colorear", "marcadores-de-acrilico"], en: "marcadores-de-acrilico", dto: 11,
      etq: { "libro-bobbie-goods-para-colorear": "el color del libro" } },
    { id: "regalo2027", nombre: "Pack Regalo 2027", sub: "Agenda + mini calendario + lapicero borrable", extra: "y te lo llevas en presentación de regalo", corto: "Pack Regalo 2027", items: ["agenda-acolchada-2027-gatitos", "mini-calendario-gatitos", "borrables-gatito-colorido"], en: "agenda-acolchada-2027-gatitos", dto: 4,
      etq: { "agenda-acolchada-2027-gatitos": "la agenda", "mini-calendario-gatitos": "el calendario", "borrables-gatito-colorido": "el lapicero" } }
  ];
  const KIT = KITS[0];
  const kitsDe = p => p ? KITS.filter(k => k.items.includes(p.id)) : [];
  const enKit = p => kitsDe(p).length > 0;
  const kitProds = k => k.items.map(id => PRODS.find(x => x.id === id));
  const kitListo = k => kitProds(k).every(x => x && hayStock(x));
  const kitPrecio = k => kitProds(k).reduce((a, x) => a + (x ? x.precio : 0), 0) - k.dto;
  const kitN = (its, k) => Math.min(...k.items.map(id => its.filter(i => i.id === id).reduce((a, i) => a + i.cant, 0)));
  const kitPares = its => kitN(its, KIT);
  const comboDto = its => KITS.reduce((a, k) => a + kitN(its, k) * k.dto, 0);
  const kitsTxt = its => KITS.filter(k => kitN(its, k) > 0).map(k => `${k.nombre}${kitN(its, k) > 1 ? ` ×${kitN(its, k)}` : ""}`).join(" + ");
  // Lo que va en un kit se cobra a precio normal (sin el precio por paquete): así no se suman dos promociones
  const costoLinea = (p, q, its) => { const k = Math.min(q, kitsDe(p).reduce((a, kt) => a + kitN(its, kt), 0)); return costoPaq(p, q - k) + k * p.precio; };
  const kitAviso = p => kitsDe(p).filter(kitListo).map(k => { const ps = kitProds(k), antes = ps.reduce((a, x) => a + x.precio, 0);
    const cols = ps.filter(tieneVar).map(x => `<div class="kit-etq">Elige ${esc((k.etq || {})[x.id] || x.nombre)}</div><div class="kit-cols" data-kitp="${esc(x.id)}">${x.variantes.filter(v => disp(v.stock)).map(v => `<button type="button" class="kit-col" data-kitv="${esc(v.nombre)}">${v.imagen ? `<img src="${esc(mini(v.imagen, 120))}" alt="" loading="lazy">` : ""}<span>${esc(v.nombre)}</span></button>`).join("")}</div>`).join("");
    return `<div class="kit-box" data-kit="${esc(k.id)}"><div class="kit-txt"><small>${esc(k.nombre)}</small><b>${esc(k.sub)}</b><span><s>${bs(antes)}</s> <strong>${bs(antes - k.dto)}</strong> ${ps.length === 2 ? "los dos" : "todo"}</span><em class="kit-ah">Ahorras ${bs(k.dto)}${k.extra ? " " + k.extra : ""}</em></div>${cols}<button type="button" class="kit-add" data-kitadd>Agregar ${k.id === "vacaciones" ? "el kit" : "el pack"} · ${bs(antes - k.dto)}</button></div>`; }).join("");
  document.addEventListener("click", e => {
    const c = e.target.closest("[data-kitv]");
    if (c) { c.parentNode.querySelectorAll("[data-kitv]").forEach(x => x.classList.toggle("on", x === c)); if (!c.closest(".kit-box").querySelector(".kit-cols:not(:has(.on))")) c.closest(".kit-box").classList.remove("falta"); return; }
    const b = e.target.closest("[data-kitadd]"); if (!b) return;
    const box = b.closest(".kit-box"), k = KITS.find(x => x.id === box.dataset.kit); if (!k) return;
    const ps = kitProds(k); if (ps.some(x => !x)) return;
    const elegido = x => { const on = box.querySelector(`[data-kitp="${x.id}"] [data-kitv].on`); return on ? on.dataset.kitv : null; };
    const falta = ps.find(x => tieneVar(x) && !elegido(x));
    if (falta) { box.classList.add("falta"); return toast(`Elige ${(k.etq || {})[falta.id] || falta.nombre}`); }
    const enCar = (id, v) => carrito.filter(i => i.id === id && (i.variante || null) === v).reduce((a, i) => a + i.cant, 0);
    if (ps.some(x => enCar(x.id, elegido(x)) + 1 > maxDe(x, elegido(x)))) return toast("No hay más stock para este pack");
    ps.forEach(x => agregar(x.id, elegido(x), 1, true)); avisoAgregado(ps[0].id, elegido(ps[0]));
    const n = $("#ag-nom"), r = $("#ag-var"); if (n) n.textContent = k.nombre; if (r) r.textContent = ps.map(x => elegido(x) ? `${(k.etq || {})[x.id] ? (k.etq[x.id].replace(/^(el|la) (color del )?/, "").replace(/^./, c => c.toUpperCase())) : x.nombre} ${elegido(x)}` : x.nombre.split(" ").slice(0, 3).join(" ")).join(" + ");
  });
  const ahorroPaq = its => { const q = {}; its.forEach(i => { q[i.id] = (q[i.id] || 0) + i.cant; }); return Object.keys(q).reduce((a, id) => { const p = PRODS.find(x => x.id === id); return p ? a + p.precio * q[id] - costoLinea(p, q[id], its) : a; }, 0); };
  // Descuento por compra general: 2 unidades 10%, 3 unidades 15%, 4 o más 20% (se suma a lo demás)
  const juegosDe = its => its.filter(i => esJuego(PRODS.find(x => x.id === i.id)));
  const unidades = its => juegosDe(its).reduce((a, i) => a + i.cant, 0);
  const pctGral = n => (n >= 4 ? 20 : n === 3 ? 15 : n === 2 ? 10 : 0);
  const brutoProds = its => { const q = {}; its.forEach(i => { q[i.id] = (q[i.id] || 0) + i.cant; }); return Object.keys(q).reduce((a, id) => { const p = PRODS.find(x => x.id === id); return p ? a + costoLinea(p, q[id], its) : a; }, 0) - comboDto(its); };
  // El porcentaje solo se aplica a lo que cuestan los juegos de mesa
  const dtoGral = its => { const j = juegosDe(its), q = {}; j.forEach(i => { q[i.id] = (q[i.id] || 0) + i.cant; }); const base = Object.keys(q).reduce((a, id) => a + costoPaq(PRODS.find(x => x.id === id), q[id]), 0); return Math.round(base * pctGral(unidades(its))) / 100; };
  const avisoGral = its => { const n = unidades(its), p = pctGral(n); if (!n) return ""; if (n >= 4) return `Llevas ${n} juegos: tienes 20% de descuento en tus juegos`; return `${p ? `Llevas ${n} juegos: tienes ${p}% de descuento. ` : ""}Agrega 1 juego más y ahorras ${pctGral(n + 1)}%`; };
  const totalProds = its => brutoProds(its) - dtoGral(its);
  const ahorroProds = its => ahorroPaq(its) + comboDto(its) + dtoGral(its);
  const reglasDe = p => { const r = p && p.reglas; return r && typeof r === "object" && Array.isArray(r.pasos) ? r : null; };
  const pasosHtml = r => `<ol class="jm-pasos">${r.pasos.map((x, i) => `<li><span class="jm-n">${i + 1}</span><div><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div></li>`).join("")}</ol>${r.gana ? `<div class="jm-gana">${esc(r.gana)}</div>` : ""}`;
  const datosJuego = p => { const d = String(p.descripcion || ""), m = (re) => { const x = d.match(re); return x ? x[1].trim() : ""; };
    return [m(/(\d+\s*(?:a|-)\s*\d+\s*jugadores|\d+\s*jugadores?)/i), m(/(\+\s*\d+\s*años)/i), m(/(\d+\s*(?:minutos|min|segundos|seg))/i)].filter(Boolean); };
  const comboAviso = `<div class="jm-combo corto"><h3>Combos de juegos</h3><div class="jm-fila"><span>Lleva 2 <b>−10%</b></span><span>Lleva 3 <b>−15%</b></span><span>Lleva 4 o más <b>−20%</b></span></div><p class="jm-pie">Sobre el total de tus juegos. Se aplica automáticamente en tu carrito.</p></div>`;
  const comboMini = `<div class="jm-mini"><b>Combos de juegos</b><div><span><em>Lleva 2</em>10%</span><span><em>Lleva 3</em>15%</span><span><em>Lleva 4</em>20%</span></div><small>De descuento en tus juegos. Se aplica automáticamente en tu carrito.</small></div>`;
  const libroJuegos = lista => `${comboAviso}<div class="jm-libro">${lista.map(p => { const r = reglasDe(p), ds = datosJuego(p);
    return `<article class="jm-lib"><a class="jm-foto" href="#/producto/${esc(p.id)}"><img src="${esc(foto(p))}" alt="${esc(sinEmoji(p.nombre))}" loading="lazy"></a>
      <div class="jm-cont"><h2>${esc(sinEmoji(p.nombre))}</h2>${r && r.lema ? `<small>${esc(r.lema)}</small>` : ""}
      ${ds.length ? `<div class="jm-meta">${ds.map(x => `<span>${esc(x)}</span>`).join("")}</div>` : ""}
      <div class="jm-precio">${bs(p.precio)}</div>
      <div class="jm-bts"><button type="button" class="jm-b2" data-jr="${esc(p.id)}">Cómo se juega</button>${hayStock(p) ? (tieneVar(p) ? `<a class="jm-b1" href="#/producto/${esc(p.id)}">Elegir</a>` : `<button type="button" class="jm-b1" data-jadd="${esc(p.id)}">Agregar</button>`) : `<a class="jm-b1 off" href="#/producto/${esc(p.id)}">Agotado</a>`}</div></div></article>`; }).join("")}</div>`;
  // ---- Cómo se juega, visual: una cosa por pantalla, con dibujos ----
  const ESC = (() => {
    const C = "#783746", R = "#fd95c8", F = "#ee6fae", LI = "#cca1e8", W = "#fff";
    const sw = x => `stroke="${C}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" ${x || ""}`;
    const star = (x, y, r, f = R) => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .5 : r; p.push((x + rr * Math.cos(a)).toFixed(1) + "," + (y + rr * Math.sin(a)).toFixed(1)); } return `<polygon points="${p.join(" ")}" fill="${f}" ${sw('stroke-width="2"')}/>`; };
    const vaso = (f = R) => `<path d="M-12 -8h22v14a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z" fill="${f}" ${sw('stroke-width="2.5"')}/>`;
    const card = (x, y, rot = 0, face = null, k = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><rect x="-26" y="-36" width="52" height="72" rx="8" fill="${face ? W : R}" ${sw()}/>${face || star(0, 0, 13, W)}</g>`;
    const pile = (x, y, n = 3, k = 1, face = null) => Array.from({ length: n }, (_, i) => card(x + i * 2, y - i * 3, i * 2 - 2, i === n - 1 ? face : null, k)).join("");
    // globito de voz sin letras: solo un signo de exclamación dibujado
    const bub = (x, y, _t, w = 70) => `<g><rect x="${x - w / 2}" y="${y - 20}" width="${w}" height="40" rx="20" fill="${W}" ${sw()}/><path d="M${x} ${y - 10}v11" ${sw('stroke-width="4"')}/><circle cx="${x}" cy="${y + 10}" r="2.4" fill="${C}"/></g>`;
    const puntos = (x, y) => `<g><rect x="${x - 40}" y="${y - 18}" width="80" height="36" rx="18" fill="${W}" ${sw()}/><circle cx="${x - 18}" cy="${y}" r="4.5" fill="${C}"/><circle cx="${x}" cy="${y}" r="4.5" fill="${C}"/><circle cx="${x + 18}" cy="${y}" r="4.5" fill="${C}"/></g>`;
    const moneda = (x, y, r = 15) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="${LI}" ${sw()}/><circle cx="${x}" cy="${y}" r="${r * .55}" fill="none" ${sw('stroke-width="2"')}/></g>`;
    const arr = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" ${sw('fill="none" stroke-dasharray="2 8"')}/>`;
    const heart = (x, y, k = 1, f = F) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 8C-18-4-12-18 0-8C12-18 18-4 0 8Z" fill="${f}" ${sw('stroke-width="2.5"')}/>`;
    const chispas = (x, y) => `<g ${sw('stroke-width="3" fill="none"')}><path d="M${x} ${y - 14}v-12M${x + 16} ${y - 8}l9-8M${x - 16} ${y - 8}l-9-8"/></g>`;
    const check = (x, y) => `<circle cx="${x}" cy="${y}" r="17" fill="${R}" ${sw()}/><path d="M${x - 8} ${y}l6 6 11-13" fill="none" ${sw('stroke-width="4"')}/>`;
    const cruz = (x, y) => `<circle cx="${x}" cy="${y}" r="17" fill="${W}" ${sw()}/><path d="M${x - 7} ${y - 7}l14 14M${x + 7} ${y - 7}l-14 14" fill="none" ${sw('stroke-width="4"')}/>`;
    // Personita: cabeza redonda y cuerpo, sin cara. Pies en (x,y). aL / aR = adónde llega cada mano, relativo al hombro.
    const per = (x, y, k, col, aL, aR, _m = 0, delante = false) => { const sh = [[-15, -40], [15, -40]];
      const brazo = (h, a) => `<path d="M${h[0]} ${h[1]} l${a[0]} ${a[1]}" fill="none" ${sw('stroke-width="7"')}/><path d="M${h[0]} ${h[1]} l${a[0]} ${a[1]}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/><circle cx="${h[0] + a[0]}" cy="${h[1] + a[1]}" r="6" fill="${W}" ${sw('stroke-width="2.5"')}/>`;
      return `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-8 -12v12M8 -12v12" ${sw('stroke-width="6" fill="none"')}/>${delante ? "" : brazo(sh[0], aL) + brazo(sh[1], aR)}<rect x="-18" y="-50" width="36" height="40" rx="14" fill="${col}" ${sw()}/><circle cx="0" cy="-68" r="19" fill="${W}" ${sw()}/>${delante ? brazo(sh[0], aL) + brazo(sh[1], aR) : ""}</g>`; };
    const D = [-6, 22], ARR = [8, -30];
    const sc = b => `<svg viewBox="0 0 330 240" role="img" aria-hidden="true">${b}</svg>`;
    const sc2 = b => `<svg viewBox="0 0 200 150" role="img" aria-hidden="true">${b}</svg>`;
    const gana = sc(per(165, 232, 1.6, R, [-12, -36], [12, -36]) + puntos(165, 36) + per(50, 225, 1, LI, D, D) + pile(50, 160, 3, .5) + per(280, 225, 1, F, D, D) + pile(280, 160, 3, .5) + star(95, 80, 9, F) + star(235, 80, 9, LI));
    const festejo = sc(per(95, 225, 1.5, R, [-12, -34], [8, -34]) + per(235, 225, 1.5, LI, [-8, -34], [12, -34]) + star(165, 60, 16, F) + star(165, 130, 9, R) + card(150, 100, -20, null, .5) + card(185, 90, 18, null, .5) + chispas(165, 40));
    const ronda = sc(per(50, 205, 1.1, R, [4, 18], [10, 4]) + per(125, 215, 1.1, LI, [-10, 4], [4, 18]) + per(205, 215, 1.1, F, [-4, 18], [10, 4]) + per(280, 205, 1.1, R, [-10, 4], [-4, 18]) + card(90, 160, -8, null, .45) + card(165, 168, 4, null, .45) + card(245, 168, -4, null, .45) + star(165, 40, 14, F) + star(60, 60, 9, LI) + star(280, 70, 10, R));
    const taco = `<path d="M-15 10a15 15 0 0 1 30 0z" fill="${R}" ${sw('stroke-width="2.5"')}/><path d="M-9 4h18" ${sw('stroke-width="2"')}/>`;
    const palabras = ["Taco", "Gato", "Cabra", "Queso", "Pizza"];
    // Piles: prendas dibujadas sin letras (camiseta, calcetín, gorro y polera de manga larga como "trampa")
    const CR = "#fdf1e7";
    const camiseta = (f = R) => `<path d="M-17 -16L-8 -23Q0 -17 8 -23L17 -16L11 -6L7 -9L7 15L-7 15L-7 -9L-11 -6Z" fill="${f}" ${sw('stroke-width="2.5"')}/>`;
    const polera = (f = R) => `<path d="M-17 -16L-8 -23Q0 -17 8 -23L17 -16L22 8L15 10L11 -3L7 -3L7 15L-7 15L-7 -3L-11 -3L-15 10L-22 8Z" fill="${f}" ${sw('stroke-width="2.5"')}/>`;
    const calcetin = (f = R) => `<path d="M-7 -22H7V-2L16 7Q19 14 12 17H-1Q-7 17-7 10Z" fill="${f}" ${sw('stroke-width="2.5"')}/><path d="M-7 -14H7" ${sw('stroke-width="2.5" fill="none"')}/>`;
    const gorro = (f = R) => `<path d="M-15 6Q-15 -16 0 -16Q15 -16 15 6Z" fill="${f}" ${sw('stroke-width="2.5"')}/><rect x="-17" y="6" width="34" height="8" rx="3" fill="${W}" ${sw('stroke-width="2.5"')}/><circle cx="0" cy="-20" r="4.5" fill="${W}" ${sw('stroke-width="2.5"')}/>`;
    const sets = [R, F, LI, CR];
    const grupoCartas = (x, y, face, k = .6) => sets.map((c, i) => card(x + (i - 1.5) * 38 * k * 1.6, y, 0, face(c), k)).join("");
    const abanico = (x, y, caras, k = 1) => caras.map((f, i) => card(x + (i - (caras.length - 1) / 2) * 30 * k, y + Math.abs(i - (caras.length - 1) / 2) * 3, (i - (caras.length - 1) / 2) * 7, f, k)).join("");
    // Flip 7: cartas con número, bonus y de acción (los números sí llevan cifras, no palabras)
    const numT = (t, col = C, fs = 30) => `<text x="0" y="${(fs * .34).toFixed(1)}" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="600" font-size="${fs}" fill="${col}">${t}</text>`;
    const nCard = (x, y, t, rot = 0, k = 1, col = C) => card(x, y, rot, numT(t, col), k);
    const modCard = (x, y, t, rot = 0, k = 1) => card(x, y, rot, `<rect x="-20" y="-29" width="40" height="58" rx="6" fill="${LI}" ${sw('stroke-width="2"')}/>` + numT(t, W, 22), k);
    const pill = (x, y, t, w = 90, fs = 24) => `<g><rect x="${x - w / 2}" y="${y - 19}" width="${w}" height="38" rx="19" fill="${W}" ${sw()}/><text x="${x}" y="${y + fs * .34}" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="600" font-size="${fs}" fill="${C}">${t}</text></g>`;
    const copo = `<g ${sw('stroke-width="3.5" fill="none"')}><path d="M0 -20V20M-17 -10L17 10M-17 10L17 -10"/></g>`;
    const mas = (x, y) => `<circle cx="${x}" cy="${y}" r="17" fill="${R}" ${sw()}/><path d="M${x - 8} ${y}h16M${x} ${y - 8}v16" fill="none" ${sw('stroke-width="4"')}/>`;
    const pilesEsc = [
      ["Elige las cartas", "Cada prenda tiene 4 cartas. Mira cuántas prendas necesitas según los jugadores. Puedes sacar las que quieras, no importa cuáles, pero siempre completas, con sus 4 cartas.", sc(grupoCartas(165, 62, camiseta, .55) + `<path d="M118 100q47 14 94 0" fill="none" ${sw('stroke-width="2.5" stroke-dasharray="2 8"')}/>` + abanico(105, 175, [calcetin(R), gorro(F), camiseta(LI), calcetin(CR)], .85) + abanico(235, 180, [gorro(LI), camiseta(F), gorro(CR)], .85) + star(40, 40, 10, F) + star(290, 45, 9, LI)), `<div class="jm-chips mini">${[2, 3, 4, 5, 6, 7, 8].map(n => `<b>${n} jugadores: ${6 * n + 1}</b>`).join("")}</div>`],
      ["Mezcla y reparte", "Mezcla las cartas que sacaste. A cada jugador le tocan 24 cartas, en 6 montoncitos de 4, boca abajo. Las 4 cartas que sobran van al centro, boca abajo.", sc([45, 100, 155].map(x => pile(x, 78, 4, .5)).join("") + [45, 100, 155].map(x => pile(x, 160, 4, .5)).join("") + `<path d="M200 30v180" fill="none" ${sw('stroke-width="2.5" stroke-dasharray="2 8"')}/>` + [245, 285].map(x => card(x, 90, 0, null, .5)).join("") + [245, 285].map(x => card(x, 150, 0, null, .5)).join("") + star(100, 215, 9, F))],
      ["A la cuenta de 3", "Cuenten 3, 2, 1 y den vuelta las 4 cartas del centro. Desde ese momento todos juegan al mismo tiempo, sin turnos, y ya pueden mirar sus cartas.", sc(puntos(165, 36) + per(55, 225, 1.1, R, [-6, 14], [10, -12]) + per(165, 232, 1.1, LI, [-8, 14], ARR) + per(275, 225, 1.1, F, [-10, -12], [6, 14]) + card(120, 120, -6, camiseta(R), .6) + card(155, 118, 3, calcetin(F), .6) + card(190, 120, -3, gorro(LI), .6) + card(225, 118, 6, camiseta(CR), .6))],
      ["Deja una y toma otra", "Tu meta: que cada montoncito tenga 4 cartas de la misma prenda. Levanta un montoncito, deja en el centro una carta que no sirve (boca arriba) y toma otra que sí sirva. Siempre primero dejas, después tomas.", sc(abanico(82, 150, [camiseta(R), camiseta(F), camiseta(LI), calcetin(F)], .85) + card(165, 70, -6, calcetin(F), .7) + card(240, 160, 5, camiseta(CR), .85) + arr(105, 110, 140, 82) + arr(205, 150, 150, 168) + cruz(120, 70) + check(215, 108))],
      ["No se quitan cartas", "Solo cambias con el centro. Nunca tomas cartas de los montoncitos de otros jugadores.", sc(per(55, 225, 1.2, R, D, [24, -6]) + pile(55, 150, 3, .6) + per(275, 225, 1.2, F, [-24, -6], D) + pile(275, 150, 3, .6) + arr(100, 100, 230, 100) + cruz(165, 100) + pile(165, 205, 3, .7, camiseta(LI)) + check(215, 160))],
      ["Junta 4 iguales", "Cuando tus 4 cartas son la misma prenda, aunque sean de distinto color, ponlas boca arriba. Ojo con las parecidas.", sc(grupoCartas(165, 70, camiseta, .62) + check(30, 70) + sets.map((c, i) => card(165 + (i - 1.5) * 59, 170, 0, i === 3 ? polera(c) : camiseta(c), .62)).join("") + cruz(30, 170))],
      ["¡Piles!", "Con tus 6 grupos listos, grita ¡Piles! Todos revisan. Si hay un error, el juego sigue.", sc(per(165, 232, 1.6, R, [-12, -36], [12, -36]) + bub(165, 36, "", 80) + card(45, 165, -8, camiseta(F), .6) + card(80, 185, 4, gorro(LI), .6) + card(285, 165, 8, calcetin(R), .6) + card(250, 185, -4, camiseta(CR), .6) + star(60, 90, 10, F) + star(270, 90, 10, LI))],
      ["Gana", "Gana quien primero junta sus 6 grupos de 4 prendas iguales.", festejo]];
    const flipEsc = [
      ["Meta y mazo", "Gana quien llegue primero a 200 puntos. Mezcla bien todo el mazo y elige quién reparte.", sc(pill(165, 45, "200", 120, 28) + pile(165, 150, 4, 1.2) + per(55, 225, 1, R, D, D) + per(275, 225, 1, F, D, D) + star(100, 90, 10, F) + star(235, 95, 10, LI))],
      ["Reparte 1 carta", "El que reparte da 1 carta boca arriba a cada jugador, y también a él. Si sale una carta de acción, se juega antes de seguir repartiendo.", sc(pile(165, 62, 3, .6) + arr(150, 90, 75, 125) + arr(165, 92, 165, 125) + arr(180, 90, 255, 125) + per(55, 232, 1, R, D, D) + per(165, 238, 1, LI, D, D) + per(275, 232, 1, F, D, D) + nCard(90, 170, 4, -6, .6) + nCard(205, 176, 9, 4, .6) + nCard(290, 170, 7, 6, .6))],
      ["Pide o plántate", "En tu turno eliges: pedir otra carta del mazo, o plantarte. Si te plantas, guardas tus puntos y sales de esa ronda.", sc(mas(80, 40) + pile(50, 130, 4, .8) + arr(82, 130, 98, 130) + nCard(130, 132, 6, 6, .8) + `<path d="M165 25v190" fill="none" ${sw('stroke-width="2.5" stroke-dasharray="2 8"')}/>` + moneda(250, 50, 20) + per(250, 232, 1.2, F, [-8, -34], [8, 14]))],
      ["No repitas número", "Tus números van en una fila. Si sacas uno que ya tienes, te pasas: sales de la ronda y no sumas nada.", sc(nCard(85, 80, 5, -3, .8) + nCard(135, 80, 8, 2, .8) + nCard(185, 80, 3, -2, .8) + nCard(255, 170, 8, 6, .9) + arr(240, 135, 160, 112) + cruz(285, 120) + pill(75, 180, "0", 70, 26))],
      ["Cartas de acción", "Hay 3 cartas de acción. Cuando te sale una, se la das a un jugador que siga en la ronda. Puedes dársela a ti mismo.", sc(card(95, 62, -6, copo, .85) + card(165, 56, 0, numT("3", F), .85) + card(235, 62, 6, heart(0, 0, 2.2, R), .85) + arr(95, 105, 70, 150) + arr(165, 100, 165, 150) + arr(235, 105, 260, 150) + per(60, 232, 1, R, D, D) + per(165, 238, 1, LI, D, D) + per(270, 232, 1, F, D, D))],
      ["Freeze: congelar", "La persona que la recibe se queda quieta: guarda los puntos que lleva y sale de la ronda. Es como plantarse, pero obligada.", sc(card(165, 62, 0, copo, 1.1) + per(165, 232, 1.5, LI, D, D) + moneda(65, 165, 24) + moneda(265, 165, 24) + star(100, 70, 9, F) + star(230, 75, 9, LI) + arr(165, 108, 165, 130))],
      ["Flip Three: voltea tres", "La persona que la recibe saca 3 cartas seguidas, una por una, sin poder plantarse. Si repite un número, se pasa y sale sin puntos.", sc(card(165, 50, 0, numT("3", F), .8) + pile(48, 150, 4, .8) + arr(80, 150, 112, 150) + card(140, 150, -4, null, .8) + card(195, 150, 2, null, .8) + card(250, 150, 6, null, .8) + star(80, 215, 9, F) + star(280, 210, 9, LI))],
      ["Second Chance: segunda oportunidad", "Es como un escudo: guárdala. Si sacas un número repetido, no te pasas: se descartan el repetido y esta carta, y sigues jugando. Solo puedes tener una.", sc(card(55, 70, -4, heart(0, 0, 2.2, R), 1) + nCard(125, 165, 5, -3, .85) + nCard(180, 165, 8, 2, .85) + nCard(270, 70, 8, 8, .9) + arr(255, 105, 215, 135) + check(300, 150) + star(165, 60, 9, F))],
      ["Cartas de bonus", "Las +2, +4, +6, +8 y +10 suman puntos. La x2 duplica tus números. No son números, así que no te hacen pasar.", sc([2, 4, 6, 8, 10].map((n, i) => modCard(45 + i * 60, 66, "+" + n, (i - 2) * 3, .68)).join("") + modCard(165, 168, "x2", 0, 1.1) + star(70, 175, 10, F) + star(265, 170, 9, LI))],
      ["¡Flip 7!", "Si juntas 7 números distintos, la ronda termina al instante y ganas 15 puntos más. Las cartas de acción y de bonus no cuentan.", sc(pill(165, 40, "+15", 110, 26) + [1, 3, 5, 7, 9, 10, 12].map((n, i) => nCard(33 + i * 44, 120, n, (i - 3) * 2, .5)).join("") + check(165, 195) + star(50, 190, 9, F) + star(280, 190, 9, LI))],
      ["Cuenta tus puntos", "Suma tus números. Si tienes x2, duplica ese total. Luego suma los bonus, y 15 más si hiciste Flip 7. Si te pasaste, son 0.", sc(pill(165, 45, "8+6+3=17", 190, 22) + arr(165, 72, 165, 92) + pill(165, 118, "17 x 2 = 34", 190, 22) + arr(165, 145, 165, 165) + pill(165, 192, "34 + 4 = 38", 190, 22))],
      ["Nueva ronda", "La ronda termina cuando todos se plantaron o se pasaron, o cuando alguien hace Flip 7. Anoten los puntos: ahora reparte el de la izquierda.", ronda],
      ["Gana", "Cuando termina una ronda y alguien tiene 200 puntos o más, gana quien tenga más puntos.", sc(festejo.replace(/^<svg[^>]*>|<\/svg>$/g, "") + pill(165, 205, "200", 100, 26))]];
    // Sospechosos Inusuales: retratos distintos (el juego va de estereotipos), lupa, cartas Sí / No
    const cara = (c = R, i = 0) => { const k = i % 8, o = `<circle cx="0" cy="-8" r="11" fill="${W}" ${sw('stroke-width="2.5"')}/>`, cu = `<path d="M-16 24Q-16 7 0 7Q16 7 16 24Z" fill="${c}" ${sw('stroke-width="2.5"')}/>`;
      const gaf = `<circle cx="-5" cy="-8" r="4" fill="none" ${sw('stroke-width="2"')}/><circle cx="5" cy="-8" r="4" fill="none" ${sw('stroke-width="2"')}/><path d="M-1 -8h2" ${sw('stroke-width="2"')}/>`;
      const pelo = `<path d="M-14 8Q-16 -22 0 -22Q16 -22 14 8H9V-6H-9V8Z" fill="${C}" ${sw('stroke-width="2"')}/>`;
      const gorra = `<path d="M-11 -11Q-11 -23 0 -23Q11 -23 11 -11Z" fill="${F}" ${sw('stroke-width="2.5"')}/><path d="M2 -11H18" ${sw('stroke-width="3"')}/>`;
      const sombrero = `<path d="M-17 -14H17" ${sw('stroke-width="3"')}/><path d="M-9 -14V-27H9V-14Z" fill="${LI}" ${sw('stroke-width="2.5"')}/>`;
      const rulos = [-8, 0, 8].map((x, j) => `<circle cx="${x}" cy="${j === 1 ? -21 : -18}" r="5.5" fill="${C}" ${sw('stroke-width="1.5"')}/>`).join("");
      const bigote = `<circle cx="-4" cy="-11" r="1.6" fill="${C}"/><circle cx="4" cy="-11" r="1.6" fill="${C}"/><path d="M-8 -4Q-4 -9 0 -5Q4 -9 8 -4" fill="none" ${sw('stroke-width="3"')}/>`;
      const deco = [gaf, gorra, pelo + o + gaf, rulos + o, sombrero, pelo + `<circle cx="0" cy="-25" r="5.5" fill="${C}" ${sw('stroke-width="1.5"')}/>` + o, gorra + gaf, o + bigote];
      const delante = [0, 1, 4, 6].includes(k), antes = [2, 5].includes(k);
      return cu + (antes ? deco[k] : o + (k === 3 ? deco[k].replace(o, "") : delante ? deco[k] : k === 7 ? bigote : "")); };
    const lupa = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><circle r="15" fill="${W}" fill-opacity=".6" ${sw()}/><path d="M11 11l16 16" ${sw('stroke-width="6" fill="none"')}/></g>`;
    // rejilla de 12 sospechosos (3 filas x 4). volteadas: índices boca abajo. marca: índice con aro
    const rejilla = (x, y, volteadas = [], marca = -1, k = .5) => Array.from({ length: 12 }, (_, i) => { const cx = x + ((i % 4) - 1.5) * 76 * k * 1.12, cy = y + (Math.floor(i / 4) - 1) * 76 * k * 1.1; const vo = volteadas.includes(i); return card(cx, cy, 0, vo ? null : cara([R, F, LI, CR][(i * 3 + Math.floor(i / 4)) % 4], i), k) + (i === marca ? `<circle cx="${cx}" cy="${cy}" r="${40 * k * 1.15}" fill="none" ${sw('stroke-width="3.5"')}/>` : ""); }).join("");
    const siNo = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${check(0, 0)}</g>`;
    const noC = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${cruz(0, 0)}</g>`;
    // tocadiscos: el ejemplo del reglamento ("¿Tienen tocadiscos?")
    const toca = `<rect x="-19" y="-12" width="38" height="28" rx="5" fill="${LI}" ${sw('stroke-width="2.5"')}/><circle cx="-3" cy="2" r="10" fill="${C}"/><circle cx="-3" cy="2" r="3.5" fill="${R}"/><path d="M15 -8L7 6" ${sw('stroke-width="2.5"')}/>`;
    const preg = (x, y, rot = 0, k = 1) => card(x, y, rot, toca, k);
    const sospEsc = [
      ["Atrapa al culpable", "Se cometió un robo. Hay un testigo, pero no recuerda la cara: solo sabe cómo es el ladrón. Entre todos, descubran quién es. ¡Ganan o pierden juntos!", sc(rejilla(150, 125, [], 5, .55) + lupa(280, 70, 1.1) + star(300, 190, 9, F) + star(35, 35, 9, LI))],
      ["Arma la mesa", "Pon 12 sospechosos boca arriba, en 3 filas de 4. Mezcla las cartas de pregunta y las de culpable, y déjalas boca abajo. Tengan a mano la hoja de investigación.", sc(rejilla(115, 125, [], -1, .5) + pile(268, 85, 3, .55) + pile(268, 175, 3, .55, cara(LI, 0)) + arr(268, 115, 268, 140))],
      ["Elige al testigo", "Una persona es el testigo. Deja delante las cartas Sí y No, y saca en secreto una carta de culpable: ahí ve quién es. Los demás son detectives.", sc(per(165, 232, 1.5, F, [-14, -22], [14, -22]) + card(165, 58, 0, cara(LI, 2), .5) + siNo(60, 200, .9) + noC(270, 200, .9) + per(45, 120, .9, R, D, D) + per(285, 120, .9, LI, D, D) + lupa(45, 60, .8) + lupa(285, 60, .8))],
      ["Lee una pregunta", "Un detective da vuelta la primera carta de pregunta y la lee en voz alta. Por ejemplo: ¿Tiene tocadiscos? Todavía no hablen entre ustedes.", sc(per(90, 228, 1.4, R, [-10, -30], [14, -18]) + preg(170, 90, -4, 1.2) + bub(260, 70, "", 70) + per(265, 232, 1.1, F, D, D) + star(40, 60, 9, LI) + star(215, 175, 8, F))],
      ["El testigo responde", "El testigo mira a su culpable y piensa: por cómo se ve, ¿diría que sí o que no? Solo dice Sí o No y pone la carta de pregunta debajo. Nada de pistas, gestos ni caras.", sc(per(165, 232, 1.4, F, [-14, -20], [14, -20]) + siNo(70, 70, 1.1) + noC(260, 70, 1.1) + preg(262, 150, 8, .75) + arr(250, 118, 258, 100) + card(165, 60, 0, cara(LI, 2), .4) + puntos(80, 170))],
      ["Descarten sospechosos", "Ahora sí pueden hablar. Si la respuesta fue No, descartan a los que sí parecen tener tocadiscos. Descarten al menos 1, dándolos vuelta. Decidan entre todos, o por mayoría.", sc(rejilla(150, 125, [1, 6, 9], -1, .55) + preg(285, 65, 6, .55) + noC(285, 120, .9) + arr(262, 100, 215, 118))],
      ["Cuidado con el culpable", "Si descartan al culpable, el testigo lo dice al instante y todos pierden. Si descartan a alguien inocente, no pasa nada.", sc(rejilla(150, 125, [1, 6], 5, .55) + noC(280, 70, 1.2) + lupa(40, 190, 1) + star(300, 190, 8, LI))],
      ["Anota el tiempo", "Anoten en la hoja: número de ronda por sospechosos descartados. En la ronda 1 descartaron 3: 1 x 3 = 3 minutos. Menos tiempo total es mejor.", sc(pill(165, 60, "1 x 3 = 3", 190, 26) + preg(70, 165, -6, .8) + arr(100, 165, 130, 165) + noC(165, 165, .9) + arr(190, 165, 225, 165) + rejilla(270, 165, [1, 6, 9], -1, .3))],
      ["Hasta 11 rondas", "Repitan pregunta, respuesta y descarte. Cada ronda cuesta más tiempo que la anterior, así que descarten sin miedo cuando estén seguros.", sc(pile(60, 150, 3, .8) + preg(135, 140, -6, .7) + preg(185, 140, 4, .7) + preg(235, 140, -3, .7) + pill(165, 50, "1 a 11", 120, 24) + arr(95, 150, 105, 150) + star(290, 190, 9, F) + star(40, 60, 8, LI))],
      ["Gana", "Ganan si descartan a los 11 inocentes y solo queda el culpable. ¡Caso resuelto!", festejo],
      ["Por equipos", "Dos equipos, cada uno con su testigo y el mismo culpable. Cada sospechoso descartado vale 1 punto. Si descartan al culpable, pierden sus puntos y el otro equipo gana 3. Gana quien llegue primero a 10, 15 o 20 puntos.", sc(per(55, 225, 1.1, R, [-6, 14], [10, -12]) + per(105, 232, .9, LI, D, D) + per(275, 225, 1.1, F, [-10, -12], [6, 14]) + per(225, 232, .9, R, D, D) + pill(165, 60, "10", 90, 28) + rejilla(165, 150, [2, 7], -1, .32) + star(165, 215, 9, F))]];
    // Exploding Kittens / Zombie Kittens / Uno H2O: cartas dibujadas (sin amarillo ni azul)
    const gatoF = (f = W, ojos = "pt") => `<path d="M-14 -2L-12 -20L-3 -12Q0 -13 3 -12L12 -20L14 -2Q14 15 0 15Q-14 15-14 -2Z" fill="${f}" ${sw('stroke-width="2.5"')}/>` + (ojos === "x" ? `<path d="M-8 -3l5 5M-3 -3l-5 5M3 -3l5 5M8 -3l-5 5" ${sw('stroke-width="2"')}/>` : `<circle cx="-5" cy="1" r="1.9" fill="${C}"/><circle cx="5" cy="1" r="1.9" fill="${C}"/>`) + `<path d="M-3 8Q0 11 3 8" fill="none" ${sw('stroke-width="2"')}/>`;
    const fondo = (col, inner) => `<rect x="-20" y="-29" width="40" height="58" rx="6" fill="${col}" ${sw('stroke-width="2"')}/>` + inner;
    const fEK = fondo(C, `<g transform="translate(0 2) scale(.95)">${gatoF(W)}</g>${star(12, -18, 6, F)}`);
    const fDef = fondo(R, `<g transform="translate(0 0) scale(1.1)"><path d="M-9 0l6 6 12-13" fill="none" ${sw('stroke-width="4.5"')}/></g>`);
    const fZom = fondo(LI, `<g transform="translate(0 2) scale(.95)">${gatoF(W, "x")}</g>${star(12, -18, 6, F)}`);
    const fGato = (c = F) => fondo(c, `<g transform="translate(0 1) scale(.95)">${gatoF(W)}</g>`);
    const fAtq = fondo(F, numT("x2", W, 22));
    const fSalta = fondo(LI, `<circle r="12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M-9 9L9 -9" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`);
    const fFavor = fondo(R, heart(0, 0, 2.4, W));
    const fBaraja = fondo(LI, `<path d="M-14 -7Q-7 -15 0 -7T14 -7M-14 8Q-7 0 0 8T14 8" fill="none" ${sw('stroke="#fff" stroke-width="3.5"')}/>`);
    const fOjo = fondo(F, `<path d="M-15 0Q0 -14 15 0Q0 14 -15 0Z" fill="${W}" ${sw('stroke-width="2.5"')}/><circle r="5" fill="${C}"/>`);
    const fNope = fondo(C, `<path d="M-9 -9l18 18M9 -9l-18 18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);
    const fSuper = fondo(F, `<circle r="12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M-9 9L9 -9" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` + star(13, -20, 6, LI));
    const fMuertos = fondo(C, numT("x3", W, 22));
    const fClon = fondo(LI, `<rect x="-12" y="-14" width="16" height="22" rx="3" fill="${W}" ${sw('stroke-width="2"')}/><rect x="-3" y="-6" width="16" height="22" rx="3" fill="${R}" ${sw('stroke-width="2"')}/>`);
    const ek = (x, y, rot = 0, k = 1) => card(x, y, rot, fEK, k);
    const huella = `<circle cx="0" cy="7" r="7" fill="${C}"/>` + [[-9, -5], [0, -10], [9, -5]].map(a => `<circle cx="${a[0]}" cy="${a[1]}" r="3.6" fill="${C}"/>`).join("");
    const ekEsc = [
      ["Tu meta: no explotar", "Se roban cartas por turnos. Si sacas un gatito explosivo y no puedes desactivarlo, quedas fuera. Gana el último que queda en pie.", sc(pile(85, 150, 4, 1.1) + ek(215, 120, 6, 1.25) + chispas(215, 62) + star(40, 50, 9, F) + star(290, 190, 9, LI))],
      ["Prepara el mazo", "Aparta los 4 gatitos explosivos y las 6 cartas de desactivar. Da 1 desactivar a cada jugador, devuelve las que sobran al mazo y mézclalo. Reparte 7 cartas a cada uno: cada uno queda con 8.", sc(card(40, 150, -6, fDef, .85) + card(88, 150, -2, fSalta, .85) + card(136, 150, 2, fGato(F), .85) + card(184, 150, 6, fFavor, .85) + pill(110, 60, "7 + 1", 110, 26) + pile(285, 150, 4, .95) + arr(225, 150, 255, 150))],
      ["Mete los gatitos", "Pon en el mazo 1 gatito explosivo menos que jugadores. Con 4 jugadores, son 3. Mezcla bien y deja el mazo boca abajo.", sc(pill(165, 40, "4 - 1 = 3", 160, 24) + pile(165, 160, 5, 1.1) + ek(55, 100, -8, .8) + arr(85, 110, 128, 140) + ek(275, 100, 8, .8) + arr(245, 112, 202, 140))],
      ["Tu turno", "Juega las cartas que quieras, una por una, o ninguna. Para terminar tu turno, roba 1 carta del mazo. Sin límite de cartas en la mano.", sc(per(75, 228, 1.3, R, [-8, -30], [14, -18]) + card(165, 150, -4, fSalta, .85) + pile(270, 150, 4, .95) + arr(235, 160, 130, 195) + star(165, 50, 10, F) + star(300, 60, 8, LI))],
      ["¡Gatito explosivo!", "Si robas uno, muéstralo al instante. Si no tienes una carta de desactivar, explotas y quedas fuera del juego.", sc(ek(165, 100, -4, 1.5) + chispas(165, 30) + per(60, 228, 1.1, F, D, D) + cruz(60, 100) + per(275, 228, 1.1, LI, D, D) + star(40, 40, 8, LI))],
      ["Desactivar", "Es tu salvavidas. Juégala y no explotas: pon el gatito de nuevo dentro del mazo, en secreto, donde quieras.", sc(card(70, 100, -6, fDef, 1.3) + check(70, 190) + arr(115, 105, 190, 130) + pile(250, 155, 5, 1) + ek(205, 60, 12, .8) + arr(215, 95, 232, 130))],
      ["Ataque y Saltar", "Ataque: terminas tu turno sin robar y el siguiente juega 2 turnos seguidos. Saltar: terminas tu turno sin robar.", sc(card(75, 85, -6, fAtq, 1.2) + card(255, 85, 6, fSalta, 1.2) + per(75, 235, 1, F, D, D) + pill(75, 140, "2 turnos", 110, 20) + per(255, 235, 1, R, D, D) + pill(255, 140, "sin robar", 110, 20))],
      ["Favor y Barajar", "Favor: otro jugador te da una carta que él elija. Barajar: mezcla el mazo, y así cambia lo que viene.", sc(card(75, 85, -6, fFavor, 1.2) + per(75, 235, .9, F, D, D) + per(255, 235, .9, R, D, D) + arr(240, 175, 100, 175) + card(255, 85, 6, fBaraja, 1.2) + pile(170, 85, 3, .7))],
      ["Ver el futuro y Nope", "Ver el futuro: mira en secreto las 3 primeras cartas del mazo. Nope: cancela cualquier carta, menos gatito explosivo y desactivar. ¡Se puede responder otro Nope!", sc(card(55, 70, -8, fOjo, 1) + [115, 160, 205].map((x, i) => card(x, 160, (i - 1) * 6, null, .6)).join("") + arr(70, 110, 110, 135) + card(265, 85, 6, fNope, 1.2) + cruz(265, 175))],
      ["Cartas de gatos", "Solas no hacen nada. 2 iguales: robas una carta al azar de otro jugador. 3 iguales: dices el nombre de una carta y, si la tiene, te la da.", sc(card(60, 70, -6, fGato(F), .8) + card(105, 70, 4, fGato(F), .8) + arr(75, 108, 120, 150) + card(60, 175, 0, null, .6) + card(285, 60, 0, fGato(LI), .7) + card(250, 60, 0, fGato(LI), .7) + card(215, 60, 0, fGato(LI), .7) + pill(250, 125, "3 iguales", 120, 20) + arr(250, 145, 250, 175) + card(250, 205, 0, null, .5))],
      ["Gana", "Gana el último jugador que queda sin explotar.", festejo]];
    const zomEsc = [
      ["Si explotas, puedes volver", "Se juega como Exploding Kittens, pero aquí los jugadores que explotan pueden volver a la vida. Gana el último jugador vivo.", sc(ek(70, 100, -6, 1.1) + cruz(70, 175) + card(165, 100, 0, fZom, 1.2) + check(165, 175) + arr(205, 100, 240, 125) + per(285, 225, 1, LI, [-8, -30], [8, -30]) + star(285, 80, 10, F))],
      ["Cuántas cartas usar", "Si tus cartas tienen una huellita de patita en la esquina: con 2 jugadores, usa solo las que tienen huellita; con 3, solo las que no tienen; con 4 o 5, todas.", sc(card(55, 110, 0, fondo(LI, `<g transform="scale(1.2)">${huella}</g>`), 1) + pill(55, 195, "2", 60, 24) + card(165, 110, 0, fGato(F), 1) + pill(165, 195, "3", 60, 24) + card(275, 98, -5, fondo(LI, `<g transform="scale(1.2)">${huella}</g>`), .85) + card(285, 120, 6, fGato(F), .85) + pill(275, 195, "4 y 5", 80, 24))],
      ["Reparte", "Aparta los 4 gatitos explosivos. Da 1 gatito zombi a cada jugador y devuelve los que sobran al mazo. Reparte 7 cartas a cada uno. Pon 1 gatito explosivo menos que jugadores.", sc(per(55, 232, .9, R, D, D) + per(165, 238, .9, LI, D, D) + per(275, 232, .9, F, D, D) + card(55, 92, -5, fZom, .8) + card(165, 98, 0, fZom, .8) + card(275, 92, 5, fZom, .8) + pill(165, 28, "7 + 1", 110, 22) + star(60, 50, 8, F) + star(270, 50, 8, LI))],
      ["Tu turno", "Juega las cartas que quieras, una por una, o ninguna. Para terminar, roba 1 carta del mazo y reza para que no sea un gatito explosivo.", sc(per(75, 228, 1.3, R, [-8, -30], [14, -18]) + card(165, 150, -4, fSalta, .85) + pile(270, 150, 4, .95) + arr(235, 160, 130, 195) + star(165, 50, 10, F))],
      ["Estás muerto", "Si robas un gatito explosivo y no juegas un gatito zombi, mueres. Pon el gatito explosivo boca arriba delante de ti y guarda tus cartas.", sc(per(165, 232, 1.4, LI, D, D) + ek(165, 58, 0, .9) + cruz(60, 150) + cruz(270, 150) + star(40, 50, 8, F))],
      ["Gatito zombi", "Si robas un gatito explosivo, puedes jugar un gatito zombi: no mueres y revives a un jugador muerto, a tu elección. Los dos gatitos explosivos vuelven en secreto al mazo, en sitios distintos.", sc(card(65, 70, -6, fZom, 1.1) + per(60, 235, .8, R, D, D) + arr(100, 90, 135, 120) + per(165, 235, .9, LI, [-8, -30], [8, -30]) + star(165, 100, 9, F) + pile(270, 150, 5, .9) + ek(240, 60, 10, .7) + ek(300, 60, -8, .7) + arr(245, 100, 255, 125) + arr(298, 100, 285, 125))],
      ["Cuando estás muerto", "No juegas turnos, pero puedes jugar cartas Nope y las que sirven en cualquier momento. Nadie puede pedirte favores ni robarte cartas.", sc(per(80, 232, 1.2, LI, D, D) + cruz(80, 80) + card(200, 100, -4, fNope, 1.1) + card(260, 110, 6, fBaraja, .95) + arr(120, 150, 170, 130) + star(300, 50, 8, F))],
      ["Cartas de siempre", "Ataque, Saltar, Favor, Barajar, Ver el futuro y Nope funcionan igual que en Exploding Kittens. Los gatos iguales también sirven para robar cartas.", sc([fAtq, fSalta, fFavor, fBaraja, fOjo, fNope].map((f, i) => card(60 + (i % 3) * 105, 75 + Math.floor(i / 3) * 90, (i - 2.5) * 2, f, .95)).join(""))],
      ["Cartas nuevas", "Súper salto: termina todos tus turnos pendientes. Ataque de los muertos: el siguiente juega 3 turnos por cada jugador muerto. Clon: copia la carta de abajo.", sc(card(60, 100, -6, fSuper, 1.2) + card(165, 100, 0, fMuertos, 1.2) + card(270, 100, 6, fClon, 1.2) + pill(165, 195, "3 por muerto", 160, 20) + star(40, 190, 8, F) + star(290, 190, 8, LI))],
      ["Gana", "Gana el último jugador vivo.", festejo]];
    // Uno H2O: cartas de colores de la marca (sin amarillo ni azul)
    const U4 = [R, F, LI, CR];
    const uc = (x, y, ci, sym, rot = 0, k = 1) => card(x, y, rot, fondo(U4[ci], sym), k);
    const uN = (t, ci) => numT(t, ci === 3 ? C : W, 26);
    const uSalta = ci => `<circle r="12" fill="none" stroke="${ci === 3 ? C : "#fff"}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M-9 9L9 -9" stroke="${ci === 3 ? C : "#fff"}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
    const uRev = ci => `<path d="M-11 -5H8M3 -11L9 -5L3 1M11 6H-8M-3 0L-9 6L-3 12" fill="none" stroke="${ci === 3 ? C : "#fff"}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    const uComodin = `<rect x="-20" y="-29" width="40" height="58" rx="6" fill="${C}" ${sw('stroke-width="2"')}/><path d="M0 0L0 -13A13 13 0 0 1 13 0Z" fill="${R}"/><path d="M0 0L13 0A13 13 0 0 1 0 13Z" fill="${F}"/><path d="M0 0L0 13A13 13 0 0 1 -13 0Z" fill="${LI}"/><path d="M0 0L-13 0A13 13 0 0 1 0 -13Z" fill="${CR}"/><circle r="13" fill="none" stroke="#fff" stroke-width="2"/>`;
    const ucom = (x, y, rot = 0, k = 1) => card(x, y, rot, uComodin, k);
    const unoEsc = [
      ["Tu meta", "Sé el primero en quedarte sin cartas. Estas cartas son transparentes e impermeables: se pueden jugar en la piscina o en la playa.", sc(uc(70, 135, 0, uN(5, 0), -8, 1.1) + uc(135, 128, 1, uN(8, 1), -3, 1.1) + uc(200, 128, 2, uN(2, 2), 3, 1.1) + uc(265, 135, 3, uN(7, 3), 8, 1.1) + star(55, 55, 10, F) + star(285, 60, 9, LI) + chispas(165, 40))],
      ["Reparte", "Da 7 cartas a cada jugador. Pon el mazo boca abajo y da vuelta la primera carta: ese es el descarte. Empieza el jugador de la izquierda del que reparte.", sc(per(55, 232, .9, R, D, D) + per(275, 232, .9, F, D, D) + pill(165, 40, "7", 80, 26) + pile(120, 130, 4, .85) + uc(215, 130, 1, uN(4, 1), 5, .9) + arr(75, 150, 100, 150) + arr(255, 150, 240, 150))],
      ["Combina", "En tu turno, juega 1 carta que sea del mismo color, número o símbolo que la de arriba. Si no tienes, roba 1 del mazo.", sc(uc(70, 120, 0, uN(5, 0), -6, 1.2) + `<path d="M120 120H210" fill="none" ${sw('stroke-width="3" stroke-dasharray="2 8"')}/>` + uc(255, 70, 0, uN(9, 0), 6, 1) + uc(255, 170, 2, uN(5, 2), -4, 1) + check(205, 70) + check(205, 170))],
      ["Salta, Reversa y +2", "Salta: el siguiente pierde su turno. Reversa: cambia el sentido del juego. +2: el siguiente roba 2 cartas y pierde su turno.", sc(uc(55, 105, 0, uSalta(0), -6, 1.2) + uc(165, 105, 1, uRev(1), 0, 1.2) + uc(275, 105, 2, numT("+2", W, 22), 6, 1.2) + pill(55, 190, "pierde turno", 98, 13) + pill(165, 190, "cambia sentido", 104, 13) + pill(277, 190, "roba 2", 76, 13))],
      ["Comodines", "Cambia color: tú eliges el color que sigue. +4: el siguiente roba 4 y tú eliges el color, pero solo puedes jugarla si no tienes cartas del color actual.", sc(ucom(85, 100, -6, 1.3) + ucom(215, 100, 6, 1.3) + pill(215, 165, "+4", 70, 22) + star(165, 55, 10, F) + star(290, 190, 8, LI) + star(40, 190, 8, F))],
      ["¡UNO!", "Cuando te queda 1 sola carta, grita ¡UNO! Si otro jugador te descubre antes de que juegue el siguiente, robas 2 cartas.", sc(per(165, 232, 1.6, R, [-12, -36], [12, -36]) + bub(165, 36, "", 80) + uc(50, 160, 1, uN(7, 1), -8, .7) + star(60, 95, 10, F) + star(270, 95, 10, LI))],
      ["Gana", "Gana quien se queda sin cartas. Si quieren, jueguen varias rondas y sumen puntos, hasta llegar a 500.", festejo]];
    return {
      piles: pilesEsc,
      flip: flipEsc,
      sospechosos: sospEsc,
      ek: ekEsc,
      zombie: zomEsc,
      uno: unoEsc,
      salmon: [["Todos de pie", "Pónganse de pie. Cada uno toma su mazo de cartas y lo sostiene boca abajo.", ronda],
        ["Voltea y grita", "Todos al mismo tiempo: voltea tu carta de arriba, mírala y grita la acción que sale, por ejemplo “¡Choca esos cinco!”.", sc(per(165, 228, 1.7, R, [-12, 12], ARR) + bub(235, 40, "", 70) + per(48, 215, .9, LI, [-4, 20], [14, -20]) + bub(60, 70, "", 60) + per(290, 218, .8, F, [-8, 14], [8, 14]))],
        ["Busca a tu pareja", "Escucha a los demás y busca a quien gritó tu misma acción. Si no hay pareja, manda tu carta al fondo del mazo y sigue con la siguiente.", sc(per(55, 225, 1.3, R, [-6, 20], ARR) + bub(60, 38, "", 60) + per(275, 225, 1.3, F, [-8, -32], [6, 20]) + bub(270, 38, "", 60) + `<path d="M105 92 Q165 40 225 92" fill="none" ${sw('stroke-dasharray="2 8"')}/>` + star(165, 62, 11, LI) + per(165, 232, .8, LI, [-14, 2], [14, 2]) + bub(165, 124, "", 56))],
        ["Las 4 acciones que te pueden tocar", "Busca a quien tenga la misma que tú y háganla juntos.", [
          [sc2(per(55, 142, .95, R, D, [33, -20]) + per(145, 142, .95, LI, [-33, -20], D) + star(100, 52, 8, F)), "Choca esos cinco", "Choquen las palmas."],
          [sc2(per(55, 142, .95, R, D, [33, -4]) + per(145, 142, .95, LI, [-33, -4], D) + star(100, 52, 8, F)), "Choque de puños", "Choquen los puños."],
          [sc2(per(45, 142, .95, R, D, D) + per(155, 142, .95, LI, D, D) + `<path d="M55 48 Q100 8 145 48" fill="none" ${sw('stroke-width="2.5"')}/><path d="M137 38l10 11-14 3M63 38l-10 11 14 3" fill="none" ${sw('stroke-width="2.5"')}/>`), "Cambio de lugar", "Cambien de lugar, llevándose sus cartas."],
          [sc2(per(55, 142, .95, R, D, [30, -10]) + per(145, 142, .95, LI, [-30, -10], D) + `<g transform="translate(100 92) scale(.7)"><ellipse cx="0" cy="0" rx="22" ry="12" fill="${F}" ${sw('stroke-width="3"')}/><path d="M20 0l14-12v24z" fill="${F}" ${sw('stroke-width="3"')}/><circle cx="-11" cy="-2" r="2" fill="${C}"/></g>`), "Salmón feliz", "Choquen los antebrazos con palmadas suaves, 3 veces o más."]]],
        ["Descartan su carta", "Cuando hacen la acción juntos, los dos ponen su carta a un lado y voltean la siguiente. Y así una y otra vez.", sc(per(60, 232, 1.4, R, D, D) + per(270, 232, 1.4, LI, D, D) + card(110, 150, -10, heart(0, 0, 1.2), .6) + card(220, 150, 10, heart(0, 0, 1.2), .6) + pile(165, 195, 3, .55) + arr(135, 170, 150, 185) + arr(195, 170, 180, 185) + star(165, 60, 12, F))],
        ["¡Gana el primero sin cartas!", "Cada acción te quita una carta. Quien se queda primero sin cartas gana.", gana]],
      coffee: [["Prepara el juego", "Pon todas las cartas de ingredientes boca abajo en el centro, bien revueltas. Cada uno recibe 2 cartas de pedido y las deja boca arriba frente a sí. Las demás cartas de pedido se arman en 3 montones al lado.", sc(pile(105, 70, 3, .5, vaso()) + pile(165, 70, 3, .5, vaso(LI)) + pile(225, 70, 3, .5, vaso()) + card(120, 135, -14, null, .6) + card(210, 135, 14, null, .6) + card(150, 160, 8, null, .6) + card(185, 162, -6, null, .6) + card(50, 205, -4, vaso(R), .7) + card(85, 205, 4, vaso(LI), .7) + card(245, 205, -4, vaso(R), .7) + card(280, 205, 4, vaso(LI), .7))],
        ["A la cuenta de 3, ¡ya!", "Alguien cuenta 1, 2, 3. Desde ahí todos juegan al mismo tiempo. No hay turnos: nadie espera a nadie.", sc(per(60, 225, 1.2, R, [-8, -30], [8, 14]) + per(165, 232, 1.2, LI, [-8, 14], ARR) + per(270, 225, 1.2, F, [-8, -30], [8, 14]) + puntos(165, 40))],
        ["Voltea una carta del centro", "Con una sola mano, voltea 1 carta de ingredientes del centro y mira qué ingrediente es. Solo una carta a la vez.", sc(pile(240, 190, 4, 1) + card(100, 120, -6, `<ellipse cx="0" cy="0" rx="9" ry="14" fill="${R}" ${sw('stroke-width="2.5"')}/><path d="M-4 -8q6 8 0 16" fill="none" ${sw('stroke-width="2.5"')}/>`, 1.5) + per(285, 100, .8, LI, [-30, 24], D) + arr(150, 130, 215, 175) + star(70, 45, 11, F))],
        ["¿La necesitas o no?", "¿Ese ingrediente está en tu pedido? Ponlo boca arriba debajo de tu carta de pedido. ¿No lo necesitas? Devuélvelo boca abajo al centro y prueba con otra carta.", sc(card(55, 125, 0, `<ellipse cx="0" cy="0" rx="9" ry="14" fill="${R}" ${sw('stroke-width="2.5"')}/><path d="M-4 -8q6 8 0 16" fill="none" ${sw('stroke-width="2.5"')}/>`, 1.1) + arr(95, 105, 190, 70) + arr(95, 145, 190, 190) + card(240, 70, -4, vaso(R), .95) + card(250, 85, 2, null, .5) + check(150, 60) + pile(240, 200, 3, .8) + cruz(150, 205))],
        ["Pedido completo", "Cuando tu pedido tiene justo los ingredientes que pide (ni uno más ni uno menos), grita el nombre de la bebida. Aparta ese pedido y toma uno nuevo de cualquiera de los 3 montones. Siempre tienes 2 pedidos.", sc(card(75, 125, -4, vaso(F), 1.3) + card(110, 140, 4, null, .7) + card(138, 138, 8, null, .7) + check(75, 40) + bub(235, 45, "", 60) + arr(165, 125, 215, 125) + pile(255, 175, 3, .6, vaso(LI)) + star(190, 200, 9, F))],
        ["¡Cerrado!", "Cuando alguien completa 5 pedidos, grita ¡Cerrado! y todos paran de buscar al instante.", sc(per(165, 232, 1.5, R, [-12, -34], [12, -34]) + bub(165, 36, "", 80) + card(50, 175, -8, vaso(R), .7) + card(90, 190, 4, vaso(LI), .7) + card(240, 190, -4, vaso(R), .7) + card(280, 175, 8, vaso(LI), .7) + star(55, 100, 10, F) + star(275, 100, 10, LI))],
        ["Gana quien tiene más dinero", "Un pedido perfecto paga lo que dice su carta. Si tiene errores, ganas 0,50 por cada ingrediente correcto y pierdes 0,50 por cada incorrecto. Quien tenga más dinero, gana.", sc(moneda(120, 170, 26) + moneda(165, 150, 26) + moneda(210, 170, 26) + moneda(165, 185, 26) + star(165, 70, 14, F) + star(85, 95, 9) + star(250, 100, 9, LI))]],
      taco: [["Reparte las cartas", "Reparte todas las cartas en partes iguales. Cada uno hace su montón boca abajo frente a sí, sin mirarlo.", sc(per(60, 215, 1.1, R, D, D) + per(165, 225, 1.1, LI, D, D) + per(270, 215, 1.1, F, D, D) + pile(60, 168, 3, .5) + pile(165, 178, 3, .5) + pile(270, 168, 3, .5))],
        ["Empieza uno", "Empieza uno: baja la primera carta de su montón al centro, boca arriba, y dice “Taco”.", sc(per(70, 228, 1.5, R, [-8, 14], [30, -4]) + bub(70, 40, "", 60) + card(205, 150, 4, taco, 1.5)), `<div class="jm-chips"><b>Taco</b></div>`],
        ["El de al lado sigue", "El de al lado baja su carta encima del mismo montón del centro y dice la siguiente palabra. Así siguen todos en este orden. Después de Pizza, vuelve a “Taco”.", sc(per(60, 215, 1.1, R, D, [26, 0]) + per(165, 225, 1.1, LI, D, [26, 0]) + per(270, 215, 1.1, F, [-26, 0], D) + pile(165, 150, 3, .6, taco) + arr(85, 90, 140, 90) + arr(190, 90, 245, 90)), `<div class="jm-chips">${palabras.map((p, i) => `<b><i>${i + 1}</i>${p}</b>`).join("")}</div>`],
        ["¡Coincide! ¡Manotazo!", "Si la carta que bajas es justo lo que dijiste (bajas un taco y dices “taco”), ¡todos golpean el montón del centro lo más rápido que puedan!", sc(card(165, 150, 0, taco, 1.3) + bub(165, 40, "", 60) + per(50, 225, 1, R, D, [46, -2]) + per(280, 225, 1, F, [-46, -2], D) + chispas(165, 80))],
        ["El último pierde", "El último en golpear se lleva todas las cartas del centro y las pone debajo de su montón. Si golpeas mal, o te arrepientes a medias, también te las llevas. Esa persona empieza la nueva ronda diciendo “Taco”.", sc(pile(70, 130, 5, 1) + arr(120, 120, 190, 150) + per(265, 225, 1.3, LI, [-8, 14], [8, 14]) + pile(205, 205, 4, .7) + bub(265, 40, "", 56))],
        ["Cartas especiales", "Estas 3 cartas no llevan palabra. Cuando alguien baja una, todos hacen su gesto y justo después golpean el montón. El último en golpear se lleva las cartas.", [
          [sc2(per(100, 142, 1.1, R, [14, 8], [-14, 8], 0, true) + star(40, 50, 8, F) + star(165, 50, 8, LI)), "Gorila", "Todos se golpean el pecho con las dos manos."],
          [sc2(per(100, 142, 1.1, LI, [8, -56], [-8, -56], 0, true) + star(40, 50, 8, F) + star(165, 50, 8, R)), "Narval", "Todos juntan las manos sobre la cabeza, como un cuerno."],
          [sc2(per(100, 142, 1.1, F, [-6, 24], [6, 24]) + `<path d="M30 142h140" fill="none" ${sw('stroke-width="3"')}/>`), "Marmota", "Todos golpean la mesa con las dos manos."]]],
        ["Gana", "Quien se queda sin cartas y es el primero en golpear el montón cuando hay una coincidencia o una carta especial.", festejo]]
    };
  })();
  const escenaDe = p => { const n = String(p.nombre || "").toLowerCase(); return /salmon|salmón/.test(n) ? ESC.salmon : /coffee|caf[eé]/.test(n) ? ESC.coffee : /taco/.test(n) ? ESC.taco : /\bpiles\b/.test(n) ? ESC.piles : /flip\s*7/.test(n) ? ESC.flip : /sospechosos/.test(n) ? ESC.sospechosos : /zombie/.test(n) ? ESC.zombie : /exploding/.test(n) ? ESC.ek : /\buno\b/.test(n) ? ESC.uno : null; };
  const abrirReglas = id => { const p = PRODS.find(x => x.id === id); if (!p) return; const r = reglasDe(p), es = escenaDe(p);
    let h = $("#jm-hoja"); if (h) h.remove(); h = document.createElement("div"); h.id = "jm-hoja"; h.className = "jm-hoja";
    const slides = es ? es.map((x, i) => `<div class="jm-sl${x[0] === "Gana" ? " gana" : ""}${Array.isArray(x[2]) ? " con-grid" : ""}"><span class="jm-num">${i + 1}</span>${Array.isArray(x[2]) ? `<div class="jm-grid g${x[2].length}">${x[2].map(g => `<div class="jm-cel">${g[0]}<div class="jm-tx"><b>${esc(g[1])}</b><span>${esc(g[2])}</span></div></div>`).join("")}</div>` : x[2]}<h3>${esc(x[0])}</h3><p>${esc(x[1])}</p>${x[3] || ""}</div>`).join("")
      : (r ? r.pasos.map((x, i) => `<div class="jm-sl"><span class="jm-num">${i + 1}</span><h3>${esc(x[0])}</h3><p>${esc(x[1])}</p></div>`).join("") : `<div class="jm-sl"><h3>Pronto</h3><p>Pronto te contamos cómo se juega.</p></div>`);
    const n = es ? es.length : (r ? r.pasos.length : 1);
    h.innerHTML = `<div class="jm-hoja-in"><div class="jm-cab"><h2>${esc(sinEmoji(p.nombre))}</h2><button type="button" class="jm-x" data-jx aria-label="Cerrar">&times;</button></div>
      <div class="jm-pista" id="jm-pista">${slides}</div>
      <div class="jm-pie"><button type="button" class="jm-b2" id="jm-ant">Atrás</button><div class="jm-pts" id="jm-pts">${Array.from({ length: n }, (_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div><button type="button" class="jm-b1" id="jm-sig">Siguiente</button></div></div>`;
    document.body.appendChild(h); document.body.style.overflow = "hidden";
    const pista = h.querySelector("#jm-pista"), idx = () => Math.round(pista.scrollLeft / pista.clientWidth);
    pista.addEventListener("scroll", () => { const i = idx(); h.querySelectorAll("#jm-pts i").forEach((d, k) => d.classList.toggle("on", k === i)); h.querySelector("#jm-sig").textContent = i >= n - 1 ? "Listo" : "Siguiente"; });
    h.querySelector("#jm-sig").onclick = () => { if (idx() >= n - 1) return cerrarReglas(); pista.scrollTo({ left: (idx() + 1) * pista.clientWidth, behavior: "smooth" }); };
    h.querySelector("#jm-ant").onclick = () => pista.scrollTo({ left: (idx() - 1) * pista.clientWidth, behavior: "smooth" });
    h.addEventListener("click", e => { if (e.target === h || e.target.closest("[data-jx]")) cerrarReglas(); }); };
  const cerrarReglas = () => { const h = $("#jm-hoja"); if (h) h.remove(); document.body.style.overflow = ""; };
  document.addEventListener("click", e => { const r = e.target.closest("[data-jr]"); if (r) abrirReglas(r.dataset.jr); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") cerrarReglas(); });
  const maxDe = (p, vari) => { const s = tieneVar(p) ? (p.variantes.find(v => v.nombre === vari) || {}).stock : p.stock; return typeof s === "number" ? s : (typeof s === "string" && s.trim() !== "" && !isNaN(+s) ? +s : 99); };

  // Copia guardada en el teléfono: si Supabase no responde (límite, internet lento), se muestra lo último que se vio
  const copiaGuardar = (k, v) => { try { localStorage.setItem("cani-" + k, JSON.stringify(v)); } catch (e) {} };
  const copiaLeer = k => { try { return JSON.parse(localStorage.getItem("cani-" + k)); } catch (e) { return null; } };

  async function cargarProductos() {
    if (!SB.url || !SB.key) return;
    try {
      const r = await fetch(`${SB.url.replace(/\/$/, "")}/rest/v1/productos?select=*&activo=eq.true&order=orden.asc,creado.desc`,
        { headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}` } });
      if (!r.ok) throw new Error(r.status);
      const crudo = await r.json();
      PRODS = crudo.map(p => ({ ...p, precio: Number(p.precio), variantes: tieneVar(p) ? p.variantes : null }));
      copiaGuardar("productos", crudo);
    } catch (e) {
      console.warn("No se pudieron cargar los productos de Supabase", e);
      const viejo = copiaLeer("productos");
      if (Array.isArray(viejo) && viejo.length) PRODS = viejo.map(p => ({ ...p, precio: Number(p.precio), variantes: tieneVar(p) ? p.variantes : null }));
    }
  }

  // Ajustes que cambias desde el panel (avisos, banners, textos…)
  async function cargarAjustes() {
    if (!SB.url || !SB.key) return;
    try {
      const r = await fetch(`${SB.url.replace(/\/$/, "")}/rest/v1/ajustes?id=eq.tienda&select=datos`,
        { headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}` } });
      if (!r.ok) throw new Error(r.status);
      const [fila] = await r.json();
      if (fila && fila.datos) { copiaGuardar("ajustes", fila.datos); for (const [k, v] of Object.entries(fila.datos)) if (v !== null && v !== undefined) T[k] = v; }
    } catch (e) {
      console.warn("No se pudieron cargar los ajustes", e);
      const viejo = copiaLeer("ajustes");
      if (viejo) for (const [k, v] of Object.entries(viejo)) if (v !== null && v !== undefined) T[k] = v;
    }
  }

  // Arranque rápido: si ya visitó antes, se muestra al instante lo último guardado en el teléfono
  // y mientras tanto se pide lo nuevo a Supabase (si cambió algo, se actualiza la pantalla sola).
  const crudoCopia = () => { try { return (localStorage.getItem("cani-productos") || "") + (localStorage.getItem("cani-ajustes") || ""); } catch (e) { return ""; } };
  const vProd = copiaLeer("productos"), vAj = copiaLeer("ajustes"), antesCopia = crudoCopia();
  if (Array.isArray(vProd) && vProd.length) {
    PRODS = vProd.map(p => ({ ...p, precio: Number(p.precio), variantes: tieneVar(p) ? p.variantes : null }));
    if (vAj) for (const [k, v] of Object.entries(vAj)) if (v !== null && v !== undefined) T[k] = v;
    window.__refrescoDatos = Promise.all([cargarAjustes(), cargarProductos()]).then(() => {
      if (crudoCopia() === antesCopia) return;
      if (Array.isArray(T.categorias) && T.categorias.length) CATS = T.categorias;
      const sec = (location.hash.split("/")[1] || "");
      if (["", "catalogo", "novedades", "todo"].includes(sec) && window.scrollY < 80 && typeof window.__rutaRefrescar === "function") window.__rutaRefrescar();
    });
  } else {
    app.innerHTML = `<p class="vacio" style="padding:80px 16px">Cargando cositas kawaii…</p>`;
    await Promise.all([cargarAjustes(), cargarProductos()]);
  }
  if (Array.isArray(T.categorias) && T.categorias.length) CATS = T.categorias;
  const inicial = n => String(n || "?").replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?";
  const circ = c => c.imagen ? `<img src="${esc(c.imagen)}" alt="">` : `<span class="circ-emoji circ-letra">${esc(inicial(c.nombre))}</span>`;

  // ---------- Datos fijos ----------
  document.title = `${T.nombre} · Tienda kawaii en Santa Cruz, Bolivia`;
  $("#pie-nombre").textContent = $("#pie-nombre2").textContent = T.nombre;
  $("#anio").textContent = new Date().getFullYear();

  // Logo: si la imagen existe se muestra; si no, queda el nombre con letras rosadas
  if (T.logo === "logo.png") T.logo = "logo.webp";   // misma imagen, mucho más liviana
  const logo = $("#logo"), logoTxt = $("#logo-texto");
  logo.onerror = () => { logo.remove(); logoTxt.style.display = "flex"; };
  if (T.logo && logo.getAttribute("src") !== T.logo) logo.src = T.logo;
  logo.alt = T.nombre;
  document.querySelectorAll(".gato").forEach(g => g.remove());

  $("#wa-flotante").href = `https://wa.me/${T.whatsapp}`;
  { const pl = $("#pie-logo"); if (pl) { if (T.logo) { pl.src = T.logo; pl.alt = T.nombre; } else pl.remove(); } }
  { const pm = $(".pie-marca"); if (pm) {
    if (T.pieTexto && $("#pie-texto")) $("#pie-texto").textContent = T.pieTexto;
    if (T.ubicacion) pm.insertAdjacentHTML("beforeend", `<p class="pie-dato">${esc(T.ubicacion)}</p>`);
    if (T.whatsapp && !/^5917000000/.test(T.whatsapp)) pm.insertAdjacentHTML("beforeend", `<p class="pie-dato">WhatsApp: +${esc(T.whatsapp)}</p>`);
  } }
  // Formas de entrega en el carrito
  const ENT = (T.entregas || []).filter(Boolean);
  if (!$("#sel-entrega")) {} else if (ENT.length) $("#sel-entrega").innerHTML = `<option value="" disabled selected>¿Cómo quieres recibirlo?</option>` + ENT.map(x => `<option>${esc(x)}</option>`).join("");
  else $("#sel-entrega").remove();
  $("#pie-redes").insertAdjacentHTML("beforeend", [
    T.instagram && `<a href="${T.instagram}" target="_blank" rel="noopener">Instagram</a>`,
    T.tiktok && `<a href="${T.tiktok}" target="_blank" rel="noopener">TikTok</a>`,
    `<a href="https://wa.me/${T.whatsapp}" target="_blank" rel="noopener">WhatsApp</a>`
  ].filter(Boolean).join(""));

  // Barra de avisos con flechas
  const AV = (T.avisos || []).filter(Boolean); if (!AV.length) AV.push("");
  let ia = 0, reloj; const av = $("#aviso-texto");
  const mostrarAviso = d => {
    ia = (ia + d + AV.length) % AV.length;
    av.style.opacity = 0;
    setTimeout(() => { av.textContent = AV[ia]; av.style.opacity = 1; }, 200);
    clearInterval(reloj); reloj = setInterval(() => mostrarAviso(1), 4500);
  };
  av.textContent = AV[0];
  if (AV.length > 1) reloj = setInterval(() => mostrarAviso(1), 4500);
  else $("#aviso-prev").style.visibility = $("#aviso-sig").style.visibility = "hidden";
  $("#aviso-prev").onclick = () => mostrarAviso(-1);
  $("#aviso-sig").onclick = () => mostrarAviso(1);

  // Stickers dibujados
  const STK = {
    lapiz: `<svg viewBox="0 0 80 80"><g transform="rotate(-40 40 40)"><rect x="30" y="6" width="20" height="10" rx="4" fill="#f7a1bd"/><rect x="30" y="15" width="20" height="5" fill="#d9d4e8"/><rect x="30" y="20" width="20" height="38" fill="#ffc6d9"/><rect x="36" y="20" width="8" height="38" fill="#ffd9e6"/><circle cx="40" cy="30" r="3" fill="#fff"/><path d="M38 27c0-3 4-3 4 0-2 2-2 2-2 4 0-2 0-2-2-4z" fill="#f07aa3"/><circle cx="40" cy="44" r="2.5" fill="#ffe58a"/><path d="M30 58h20l-10 16z" fill="#ffe3c2"/><path d="M36.5 68.5h7L40 74z" fill="#7a5c63"/></g></svg>`,
    estrella: `<svg viewBox="0 0 64 64"><path d="M32 4l8.6 17.4 19.2 2.8-13.9 13.6 3.3 19.1L32 47.9 14.8 57l3.3-19.1L4.2 24.2l19.2-2.8z" fill="#fd95c8" stroke="#ee6fae" stroke-width="2.5" stroke-linejoin="round"/><path d="M22 22l5-1" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="26" cy="33" r="2" fill="#7a5c22"/><circle cx="38" cy="33" r="2" fill="#7a5c22"/><path d="M29 38c2 2 4 2 6 0" stroke="#7a5c22" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="22" cy="38" r="2.5" fill="#ffa5b9" opacity=".8"/><circle cx="42" cy="38" r="2.5" fill="#ffa5b9" opacity=".8"/></svg>`,
    corazon: `<svg viewBox="0 0 32 32"><path d="M16 28S3 20 3 11a6.5 6.5 0 0 1 13-1 6.5 6.5 0 0 1 13 1c0 9-13 17-13 17z" fill="#fd95c8"/><ellipse cx="10" cy="10" rx="2.5" ry="1.5" fill="#fff" opacity=".7"/></svg>`
  };
  const sticker = (tipo, clase, estilo = "") => `<span class="sticker ${clase}" style="${estilo}" aria-hidden="true">${STK[tipo]}</span>`;

  // ---------- Carrito ----------
  let carrito = [];
  try { carrito = JSON.parse(localStorage.getItem("carrito") || "[]"); } catch (e) {}
  const guardar = () => { try { localStorage.setItem("carrito", JSON.stringify(carrito)); } catch (e) {} pintarCarrito(); };
  // Packs de polaroids (complemento de Amigo secreto): se guardan aparte del carrito de productos
  let packsPol = [];
  try { packsPol = (JSON.parse(localStorage.getItem("cani-polaroids") || "[]") || []).filter(k => k && /^pack\/[a-z0-9]{8,32}$/.test(k.carpeta)); } catch (e) {}
  const guardarPol = () => { try { localStorage.setItem("cani-polaroids", JSON.stringify(packsPol)); } catch (e) {} pintarCarrito(); };
  const polPrecio = () => Number((T.polaroids || {}).precio) > 0 ? Number(T.polaroids.precio) : 15;
  const agregar = (id, variante, cant, mudo) => {
    const ex = carrito.find(i => i.id === id && i.variante === variante);
    ex ? ex.cant += cant : carrito.push({ id, variante, cant });
    guardar(); if (!mudo) avisoAgregado(id, variante);
  };
  // Ventanita "¡Agregado!" con la foto, y botones para ver el carrito o seguir comprando
  function avisoAgregado(id, variante) {
    const p = PRODS.find(x => x.id === id); if (!p) return toast("Agregado al carrito");
    let box = $("#agregado");
    if (!box) {
      document.body.insertAdjacentHTML("beforeend", `<div class="agregado" id="agregado" role="dialog" aria-live="polite" hidden><div class="ag-in">
        <div class="ag-cab"><span class="ag-ok"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><b>¡Agregado al carrito!</b><button type="button" class="ag-x" aria-label="Cerrar">✕</button></div>
        <div class="ag-prod"><img id="ag-img" alt=""><div><span id="ag-nom"></span><small id="ag-var"></small></div></div>
        <div class="ag-btns"><button type="button" class="btn btn-sec ag-seguir">Seguir comprando</button><button type="button" class="btn ag-ver">Ver carrito</button></div>
      </div></div>`);
      box = $("#agregado");
      const cerrar = () => { box.classList.remove("ver"); setTimeout(() => box.hidden = true, 250); };
      box.addEventListener("click", e => { if (e.target === box || e.target.closest(".ag-x,.ag-seguir")) cerrar(); if (e.target.closest(".ag-ver")) { cerrar(); abrir(true); } });
    }
    const v = (p.variantes || []).find(x => x.nombre === variante);
    $("#ag-img").src = (v && v.imagen) || foto(p); $("#ag-nom").textContent = sinEmoji(p.nombre); $("#ag-var").textContent = variante || "";
    box.hidden = false; requestAnimationFrame(() => box.classList.add("ver"));
    const b = $("#btn-carrito"); b.classList.remove("salta"); void b.offsetWidth; b.classList.add("salta");
  }
  function pintarCarrito() {
    const n = carrito.reduce((a, i) => a + i.cant, 0) + packsPol.length;
    const c = $("#contador"); c.textContent = n; c.dataset.v = n;
    const items = carrito.map((i, k) => ({ ...i, k, p: PRODS.find(p => p.id === i.id) })).filter(i => i.p);
    const htmlPol = packsPol.map((k, j) => `
      <div class="item item-pol">
        <span class="pol-mini">${k.thumb ? `<img src="${esc(k.thumb)}" alt="">` : ""}</span>
        <div>
          <h4>Pack 4 polaroids</h4>
          <small>${bs(polPrecio())}</small><br>
          <small>Con tus 4 fotos${(k.textos || []).some(Boolean) ? " y sus textos" : ""}</small>
        </div>
        <button class="quitar" data-quitar-pol="${j}">Quitar</button>
      </div>`).join("");
    $("#carrito-items").innerHTML = items.length || packsPol.length ? items.map(i => `
      <div class="item">
        <img src="${esc(((i.p.variantes || []).find(v => v.nombre === i.variante) || {}).imagen || foto(i.p))}" alt="">
        <div>
          <h4>${esc(sinEmoji(i.p.nombre))}</h4>
          ${i.variante ? `<small>${esc(i.variante)}</small><br>` : ""}
          <small>${bs(i.p.precio)}</small>
          <div class="cantidad"><button data-menos="${i.k}">−</button><span>${i.cant}</span><button data-mas="${i.k}">+</button></div>
        </div>
        <button class="quitar" data-quitar="${i.k}">Quitar</button>
      </div>`).join("") + htmlPol : `<div class="carrito-vacio"><div class="cv-cani" aria-hidden="true"></div><p>Hay tantas cositas lindas esperándote…</p><a class="btn cv-btn" href="#/catalogo" data-cerrar-carrito>Ver la tienda</a></div>`;
    $("#subtotal").textContent = bs(totalProds(items) + packsPol.length * polPrecio());
    { const ah = ahorroProds(items), cd = comboDto(items), dg = dtoGral(items); $("#carrito-items").insertAdjacentHTML("beforeend", (unidades(items) ? `<p class="item-ahorro item-gral">${avisoGral(items)}</p>` : "") + (ah > 0 ? `<p class="item-ahorro">${[ahorroPaq(items) > 0 ? "Precio especial" : "", cd > 0 ? kitsTxt(items) : "", dg > 0 ? `Descuento por llevar ${unidades(items)} juegos` : ""].filter(Boolean).join(" + ")} aplicado: ahorras ${bs(ah)}</p>` : "")); }
    $("#carrito-pie").style.display = items.length || packsPol.length ? "" : "none";
  }
  $("#carrito-items").addEventListener("click", e => {
    if (e.target.closest("[data-cerrar-carrito]")) { abrir(false); return; }
    const d = e.target.dataset;
    if (d.mas) { const it = carrito[d.mas], p = PRODS.find(x => x.id === it.id); if (p && it.cant >= maxDe(p, it.variante)) return toast("No hay más stock de este modelo"); it.cant++; }
    else if (d.menos) { carrito[d.menos].cant--; if (carrito[d.menos].cant < 1) carrito.splice(d.menos, 1); }
    else if (d.quitar) carrito.splice(d.quitar, 1);
    else if (d.quitarPol !== undefined) { packsPol.splice(+d.quitarPol, 1); guardarPol(); return; }
    else return;
    guardar();
  });
  // Recordar los datos del formulario del carrito (nombre, WhatsApp, etc.)
  { const fp = $("#form-pedido");
    if (fp) {
      fp.addEventListener("input", () => { try { const d = {}; for (const el of fp.elements) if (el.name && el.type !== "file" && el.name !== "nota") d[el.name] = el.value; localStorage.setItem("datos-pedido", JSON.stringify(d)); } catch (e) {} });
      const t = document.createElement("p"); t.className = "form-tit"; t.textContent = "Tus datos para el pedido"; fp.before(t);
    } }
  const abrir = v => { if (v && window.__asCarrito) window.__asCarrito(); $("#carrito").classList.toggle("abierto", v); $("#velo").classList.toggle("abierto", v); document.body.classList.toggle("carrito-abierto", v); if (v) $("#carrito").classList.remove("paso-datos"); };
  // Carrito en dos pasos: 1) tus productos  2) tus datos
  { const pie = $("#carrito-pie"), fp = $("#form-pedido");
    if (pie && fp) {
      fp.insertAdjacentHTML("beforebegin", `<button type="button" class="btn car-seguir" id="car-seguir">Continuar con mis datos <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
        <button type="button" class="car-volver" id="car-volver"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg> Volver a mis productos</button>`);
      $("#car-seguir").onclick = () => { $("#carrito").classList.add("paso-datos"); $("#carrito").scrollTop = 0; const sc = $("#carrito .carrito-pie"); if (sc) sc.scrollIntoView({ block: "start" }); };
      $("#car-volver").onclick = () => $("#carrito").classList.remove("paso-datos");
      { const t = $("#carrito .form-tit"); if (t) $("#car-volver").after(t); }
    } }
  $("#btn-carrito").onclick = () => abrir(true);
  $("#cerrar-carrito").onclick = $("#velo").onclick = () => abrir(false);

  // Amigo secreto: carta impresa y envoltorio sin costo
  { const fp = $("#form-pedido"), nota = fp && fp.querySelector("[name=nota]");
    if (nota) {
      nota.insertAdjacentHTML("beforebegin", `<div class="as-car" id="as-car" hidden>
        <label class="as-car-check"><input type="checkbox" name="as_es" id="as-es"><span><b>Es para amigo secreto</b><small>Incluye carta impresa y envoltorio, sin costo</small></span></label>
        <div class="as-car-campos" id="as-car-campos" hidden>
          <input name="as_para" maxlength="40" placeholder="¿Para quién es? (su nombre)">
          <textarea name="as_msg" rows="3" maxlength="280" placeholder="Mensaje de tu carta (ej: ¡Feliz Navidad! Espero que te guste mucho)"></textarea>
          <input name="as_firma" maxlength="40" placeholder="Firma (si lo dejas vacío: Tu amigo secreto)">
          <div class="as-prev-wrap">
            <p class="as-prev-tit">Así se verá tu carta</p>
            <div class="as-prev" id="as-prev"><img src="amigo-carta-fondo.webp" alt="" width="1536" height="1024" loading="lazy"><div class="as-prev-msg"></div><div class="as-prev-para"></div><div class="as-prev-de"></div></div>
            <button type="button" class="as-prev-ver" id="as-prev-ver">Ver más grande</button>
          </div>
          <p class="as-car-nota">La imprimimos y la ponemos con tu regalo.</p>
          <div class="pol-cart"><span class="pol-mini pol-mini-vacia"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></span><div><b>¿Le sumas 4 polaroids?</b><small id="pol-cart-precio"></small></div><button type="button" class="btn btn-sec pol-cart-btn" data-pol-add>Agregar</button></div>
        </div></div>`);
      const chk = $("#as-es"), campos = $("#as-car-campos");
      const PREV = { msg: "¡Feliz Navidad! Espero que este regalito te saque una sonrisa.", para: "ti", de: "Tu amigo secreto" };
      const pintarPrev = (root, vals) => {
        if (!root || !root.clientWidth) return;
        const f = fp, v = n => String(vals ? (vals[n] || "") : (f.elements[n] ? f.elements[n].value : "")).replace(/[|\n\r]+/g, " ").trim();
        const u = root.clientWidth / 150, set = (cls, txt, vacio) => { const el = root.querySelector(cls); el.textContent = txt || vacio; el.classList.toggle("fantasma", !txt); return el; };
        const m = set(".as-prev-msg", v("as_msg"), PREV.msg), p = set(".as-prev-para", v("as_para"), PREV.para), d = set(".as-prev-de", v("as_firma"), PREV.de);
        const RAYAS = [38.48, 46.09, 54.0, 61.77, 69.97];
        // letra más chica y firme, apoyada sobre las rayitas (cada renglón = una raya)
        let k = 1; m.style.fontSize = 7.3 * u + "px"; m.style.lineHeight = 7.9 * u + "px"; m.style.paddingTop = "0px";
        const ajusta = (lh) => { m.style.lineHeight = lh * u + "px"; m.style.paddingTop = Math.max(0, (RAYAS[0] - 2 - 30.9 - (lh / 2 + 2.2 * k))) * u + "px"; };
        ajusta(7.9);
        while (m.scrollHeight > m.clientHeight + 1 && k > .3) { k -= .05; m.style.fontSize = 7.3 * u * k + "px"; if (k < .8) ajusta(3.95); }
        [[p, 9.4], [d, 8.6]].forEach(([el, mm]) => { let q = 1; el.style.fontSize = mm * u + "px"; while (el.scrollWidth > el.clientWidth + 1 && q > .4) { q -= .05; el.style.fontSize = mm * u * q + "px"; } });
      };
      const prevHoy = () => pintarPrev($("#as-prev"));
      window.__pintarCarta = pintarPrev;
      if (!document.getElementById("fuente-carta")) { const l = document.createElement("link"); l.id = "fuente-carta"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Sue+Ellen+Francisco&display=swap"; document.head.appendChild(l); }
      ["as_para", "as_msg", "as_firma"].forEach(n => { const el = fp.elements[n]; if (el) el.addEventListener("input", prevHoy); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(prevHoy, 50));
      $("#as-prev-ver").onclick = () => {
        const velo = document.createElement("div"); velo.className = "as-prev-velo"; velo.setAttribute("role", "dialog"); velo.setAttribute("aria-label", "Tu carta");
        velo.innerHTML = `<div class="as-prev-gran"><button type="button" class="as-prev-x" aria-label="Cerrar">×</button>${$("#as-prev").outerHTML.replace('id="as-prev"', "")}</div>`;
        document.body.appendChild(velo); const cerrar = () => velo.remove();
        velo.onclick = e => { if (e.target === velo || e.target.closest(".as-prev-x")) cerrar(); };
        requestAnimationFrame(() => pintarPrev(velo.querySelector(".as-prev")));
      };
      const sync = () => { campos.hidden = !chk.checked; if (chk.checked) setTimeout(prevHoy, 30); try { localStorage.setItem("as-pedido", chk.checked ? "1" : ""); } catch (e) {} };
      chk.addEventListener("change", sync);
      window.__asCarrito = () => { const box = $("#as-car"); if (!box) return; { const pp = $("#pol-cart-precio"); if (pp) pp.textContent = bs(polPrecio()); } box.hidden = !(window.__asOn && window.__asOn()); let m = ""; try { m = localStorage.getItem("as-pedido"); } catch (e) {} if (m === "1" && !chk.checked) { chk.checked = true; } try { const g = JSON.parse(sessionStorage.getItem("as-carta") || "null"); if (g && (g.as_para || g.as_msg || g.as_firma)) { ["as_para", "as_msg", "as_firma"].forEach(n => { const el = fp.elements[n]; if (el && !el.value && g[n]) el.value = g[n]; }); if (!chk.checked) chk.checked = true; } } catch (e) {} sync(); };
    } }
  const lineaAS = f => {
    if (!f.get("as_es")) return null;
    const limpio = t => String(t || "").replace(/[|\n\r]+/g, " ").trim();
    return { para: limpio(f.get("as_para")), msg: limpio(f.get("as_msg")), firma: limpio(f.get("as_firma")) || "Tu amigo secreto" };
  };

  $("#form-pedido").addEventListener("submit", async e => {
    e.preventDefault();
    const f = new FormData(e.target), btn = e.target.querySelector("button[type=submit]");
    const items = carrito.filter(i => PRODS.some(p => p.id === i.id));
    if (!items.length && !packsPol.length) return;
    // Abrir la ventana de WhatsApp ya (si no, el navegador la bloquea)
    const ventana = window.open("", "_blank");
    btn.disabled = true;
    let numero = null; const envio = datosEnvio(f);
    if (SB.url && SB.key) {
      try {
        const r = await fetch(`${SB.url.replace(/\/$/, "")}/rest/v1/rpc/crear_pedido`, {
          method: "POST",
          headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ p: {
            cliente: f.get("nombre"), telefono: f.get("telefono"), ciudad: envio.ciudad,
            direccion: envio.direccion, entrega: f.get("entrega") || "", nota: [f.get("nota") || "", (() => { try { const sl = JSON.parse(sessionStorage.getItem("as-sala") || "null"); return sl ? `[Sala ${sl.codigo} | Para: ${String(sl.para || "").replace(/[|\[\]\n]/g, " ")}]` : ""; } catch (e) { return ""; } })(), (a => a ? `[Amigo secreto | Para: ${a.para} | Firma: ${a.firma} | Carta: ${a.msg}]` : "")(lineaAS(f))].filter(Boolean).join("\n"),
            items: items.map(i => ({ id: i.id, variante: i.variante || null, cant: i.cant })),
            polaroids: packsPol.map(k => ({ carpeta: k.carpeta, textos: k.textos || [] }))
          } })
        });
        if (r.ok) numero = await r.json();
      } catch (err) { console.warn("No se pudo guardar el pedido", err); }
    }
    const vale = await lineaVale(f.get("telefono"));
    const lineas = items.map(i => {
      const p = PRODS.find(x => x.id === i.id);
      return `• ${i.cant} x ${p.nombre}${i.variante ? ` (${i.variante})` : ""} — ${bs(p.precio * i.cant)}`;
    });
    { const ah = ahorroPaq(items), cd = comboDto(items); if (ah > 0) lineas.push(`• Precio especial por paquete: -${bs(ah)}`); KITS.forEach(k => { const n = kitN(items, k); if (n > 0) lineas.push(`• ${k.nombre} ×${n} (${bs(kitPrecio(k))} c/u): -${bs(n * k.dto)}`); }); const dg = dtoGral(items); if (dg > 0) lineas.push(`• Descuento por llevar ${unidades(items)} juegos (${pctGral(unidades(items))}%): -${bs(dg)}`); }
    packsPol.forEach(k => lineas.push(`• 1 x Pack 4 polaroids — ${bs(polPrecio())}`, `   📸 Pack 4 polaroids (fotos subidas en la web, código ${k.carpeta.slice(5)})`));
    const total = totalProds(items) + packsPol.length * polPrecio();
    const msg = [`🌸 *NUEVO PEDIDO · ${String(T.nombre).toUpperCase()}* 🌸`, numero ? `Pedido #${numero}` : null, "",
      "🛍️ *Mi pedido*", ...lineas, "",
      "👤 *Mis datos*", `Nombre: ${f.get("nombre")}`, `WhatsApp: ${f.get("telefono")}`, "",
      "🚚 *Entrega*", ...envio.lineas,
      f.get("nota") ? "" : null, f.get("nota") ? `📝 *Nota:* ${f.get("nota")}` : null,
      ...(() => { try { const sl = JSON.parse(sessionStorage.getItem("as-sala") || "null"); return sl ? ["", `👥 *Sala de amigo secreto:* ${sl.codigo}`] : []; } catch (e) { return []; } })(), ...(a => a ? ["", "🎁 *Amigo secreto* (carta impresa + envoltorio, sin costo)", a.para ? `Para: ${a.para}` : null, `Firma: ${a.firma}`, a.msg ? `Carta: "${a.msg}"` : null] : [])(lineaAS(f)), "",
      `💰 *TOTAL: ${bs(total)}*`, vale ? vale : null, "",
      "¿Me envían el QR para realizar el pago? ¡Gracias! 💕"
    ].filter(x => x !== null).join("\n");
    const url = waURL(msg);
    if (ventana && !ventana.closed) ventana.location.href = url; else location.href = url;
    btn.disabled = false;
    if (numero) {
      carrito = []; packsPol = []; guardarPol(); guardar(); if (e.target.elements.nota) e.target.elements.nota.value = "";
      ["as_para", "as_msg", "as_firma"].forEach(n => { if (e.target.elements[n]) e.target.elements[n].value = ""; }); if (e.target.elements.as_es) e.target.elements.as_es.checked = false; try { localStorage.removeItem("as-pedido"); ["as-sala", "as-sala-on", "as-paso", "as-caja", "as-sel", "as-extra"].forEach(k => sessionStorage.removeItem(k)); } catch (x) {}
      abrir(false);
      toast(`¡Pedido #${numero} enviado! 💕`);
    }
  });

  // ---------- WhatsApp y datos de envío ----------
  const waURL = msg => `https://api.whatsapp.com/send?phone=${T.whatsapp}&text=${encodeURIComponent(msg)}`;
  const esOtroDepto = v => /otra ciudad|otro departamento|departamento|interior|provincia/i.test(v || "");
  const esRecojo = v => /recojo|retiro|recoger/i.test(v || "");
  const DEPTOS = ["La Paz", "El Alto", "Cochabamba", "Oruro", "Potosí", "Sucre", "Tarija", "Trinidad (Beni)", "Cobija (Pando)", "Montero", "Warnes"];
  const envioHTML = () => `<div class="envio-datos" hidden>
      <p class="envio-tit">Datos para el envío a otro departamento</p>
      <input name="env_nombre" placeholder="Nombre de quien recibe" autocomplete="name">
      <input name="env_ci" placeholder="Carnet de Identidad" inputmode="numeric">
      <input name="env_cel" type="tel" inputmode="tel" placeholder="Celular de quien recibe">
      <input name="env_destino" list="deptos-bo" placeholder="Destino (ciudad o departamento)">
      <datalist id="deptos-bo">${DEPTOS.map(d => `<option value="${d}">`).join("")}</datalist>
    </div>`;
  function ajustarEntrega(form) {
    const v = (form.querySelector("[name=entrega]") || {}).value || "", otro = esOtroDepto(v), recojo = esRecojo(v);
    const box = form.querySelector(".envio-datos");
    if (box) { box.hidden = !otro; box.querySelectorAll("input").forEach(i => i.required = otro); }
    ["ciudad", "direccion"].forEach(n => { const i = form.querySelector(`[name=${n}]`); if (!i) return; const ver = !otro && !recojo; i.hidden = !ver; i.required = ver && (n === "ciudad" || i.dataset.req === "1"); if (!ver) i.value = ""; });
    const ubi = form.querySelector(".ubi"); if (ubi) { ubi.hidden = otro || recojo; if (ubi.hidden) ubi.querySelector("input").value = ""; }
  }
  function datosEnvio(f) {
    const ent = f.get("entrega") || "";
    if (esOtroDepto(ent)) {
      const d = { n: f.get("env_nombre"), ci: f.get("env_ci"), cel: f.get("env_cel"), des: f.get("env_destino") };
      return { ciudad: d.des, direccion: `Envío a ${d.des} · Recibe: ${d.n} · CI: ${d.ci} · Cel: ${d.cel}`,
        lineas: [ent, `Recibe: ${d.n}`, `Carnet de Identidad: ${d.ci}`, `Celular: ${d.cel}`, `Destino: ${d.des}`] };
    }
    if (esRecojo(ent)) return { ciudad: "Santa Cruz", direccion: "", lineas: [ent] };
    const dir = [f.get("direccion"), f.get("ciudad")].filter(x => x && x.trim()).join(", ");
    return { ciudad: f.get("ciudad") || "", direccion: f.get("direccion") || "", lineas: [ent, dir ? `Dirección: ${dir}` : null].filter(Boolean) };
  }
  { const fp = $("#form-pedido"), sel = $("#sel-entrega");
    if (fp && sel) {
      sel.insertAdjacentHTML("afterend", envioHTML()); sel.addEventListener("change", () => ajustarEntrega(fp));
      try { const d = JSON.parse(localStorage.getItem("datos-pedido") || "{}"); for (const [k, v] of Object.entries(d)) { const el = fp.elements[k]; if (el && v) el.value = v; } } catch (e) {}
      ajustarEntrega(fp);
    } }

  let tt; function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("ver"); clearTimeout(tt); tt = setTimeout(() => el.classList.remove("ver"), 1800); }

  // ---------- Vistas ----------
  let cardN = 0;
  const tarjeta = p => { const img2 = (p.imagenes || [])[1], per = personajeDe(p); return `
    <a class="tarjeta ${img2 ? "doble" : ""}" href="#/producto/${p.id}">
      <div class="foto"><img class="f1 ${(p.imagenes || []).length ? "" : "sin-foto"}" ${(cardN++ < 4) ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="400" height="400" src="${mini(foto(p), 400)}" alt="${esc(p.nombre)}">${img2 ? `<img class="f2" loading="lazy" decoding="async" width="400" height="400" src="${esc(mini(img2, 400))}" alt="">` : ""}
        ${!hayStock(p) ? `<span class="etiqueta agotado">Agotado</span>` : p.nuevo ? `<span class="etiqueta">Nuevo</span>` : ""}</div>
      <div class="info">${per ? `<span class="t-per">${esc(per.nombre)}</span>` : ""}<h3>${esc(sinEmoji(p.nombre))}</h3><div class="precio">${bs(p.precio)}</div>${kitsDe(p).filter(kitListo).map(k => `<span class="t-kit">${esc(k.corto)}: ${bs(kitPrecio(k))}</span>`).join("")}
        <span class="ver-mas">${hayStock(p) ? "Ver opciones →" : "Ver detalles →"}</span></div>
    </a>`; };
  const grilla = lista => lista.length ? `<div class="grilla">${lista.map(tarjeta).join("")}</div>` : `<p class="vacio">No encontramos productos 😿</p>`;

  const ESTRELLA_SVG = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.4 6.7L12 17.4l-6.1 3.4 1.4-6.7-5-4.6 6.8-.8z" fill="#fd95c8" stroke="#ee6fae" stroke-width="1.2" stroke-linejoin="round"/></svg>');
  let estrellaSrc = "estrella.webp";
  { const pre = new Image(); pre.onerror = () => { estrellaSrc = ESTRELLA_SVG; }; pre.src = estrellaSrc; }
  function estrellitas(el) {
    const r = el.getBoundingClientRect(), N = 16;
    const vis = Math.max(r.top, 0), visFin = Math.min(r.bottom, innerHeight);
    for (let i = 0; i < N; i++) {
      const st = document.createElement("img");
      st.src = estrellaSrc; st.alt = ""; st.className = "estrellita";
      const tam = Math.round(20 + Math.random() * 24);
      const x0 = r.left + scrollX + r.width * (.2 + Math.random() * .6) - tam / 2;
      const y0 = scrollY + vis + (visFin - vis) * (.3 + Math.random() * .4) - tam / 2;
      const ang = (i / N) * Math.PI * 2 + Math.random() * .4, dist = 90 + Math.random() * 120;
      Object.assign(st.style, { left: x0 + "px", top: y0 + "px", width: tam + "px", height: tam + "px" });
      document.body.appendChild(st);
      const dx = Math.round(Math.cos(ang) * dist), dy = Math.round(Math.sin(ang) * dist), rot = Math.round((Math.random() * 2 - 1) * 200);
      if (!st.animate) { st.remove(); continue; }
      const an = st.animate([
        { transform: "translate(0px,0px) scale(.2) rotate(0deg)", opacity: 0 },
        { transform: `translate(${Math.round(dx * .35)}px,${Math.round(dy * .35)}px) scale(1.15) rotate(${Math.round(rot * .3)}deg)`, opacity: 1, offset: .2 },
        { transform: `translate(${Math.round(dx * .85)}px,${Math.round(dy * .85 + 12)}px) scale(1) rotate(${Math.round(rot * .8)}deg)`, opacity: 1, offset: .7 },
        { transform: `translate(${dx}px,${dy + 40}px) scale(.6) rotate(${rot}deg)`, opacity: 0 }
      ], { duration: 1300 + Math.random() * 500, delay: Math.random() * 120, easing: "ease-out", fill: "forwards" });
      an.onfinish = () => st.remove();
      setTimeout(() => st.remove(), 2500);
    }
  }

  // Cani animado dentro de su caja (3 capas: caja, gatito, frente de la caja)
  const caniAnim = () => `<div class="cani-anim" role="img" aria-label="Cani, el gatito de Cani Shop, jugando en su caja">
      <img class="ca-caja" src="cani-caja.webp" alt=""><span class="ca-clip"><img class="ca-gato" src="cani-gato.webp" alt=""></span><img class="ca-frente" src="cani-frente.webp" alt=""></div>`;

  // Ícono de línea para cada categoría según su nombre (botones de Categorías del inicio)
  const ICON_CAT = {
    dado: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01"/>',
    estrella: '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
    libreta: '<rect x="5" y="3" width="13" height="18" rx="2"/><path d="M9 3v18M12 8h3M12 12h3"/>',
    lapiz: '<path d="M15.5 4.5l4 4L9 19l-5 1 1-5z"/><path d="M13.5 6.5l4 4"/>',
    labial: '<path d="M9 21h6V11H9z"/><path d="M10 11V6l4-3v8"/>',
    regalo: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M12 9v12M3 13h18"/><path d="M12 9c-2-4-6-4-6-1.5S12 9 12 9c2-4 6-4 6-1.5S12 9 12 9"/>',
    llavero: '<circle cx="12" cy="6" r="3"/><path d="M12 9v3"/><path d="M12 21s-5-3.2-5-6.5a2.8 2.8 0 0 1 5-1.7 2.8 2.8 0 0 1 5 1.7C17 17.8 12 21 12 21z"/>',
    peluche: '<circle cx="7" cy="6.5" r="2.5"/><circle cx="17" cy="6.5" r="2.5"/><circle cx="12" cy="13" r="7"/><circle cx="9.5" cy="12" r=".6" fill="currentColor"/><circle cx="14.5" cy="12" r=".6" fill="currentColor"/><path d="M10.5 15.5c1 .8 2 .8 3 0"/>',
    sticker: '<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4"/><circle cx="10" cy="12" r=".6" fill="currentColor"/><circle cx="14" cy="12" r=".6" fill="currentColor"/><path d="M10 15c1.2 1 2.8 1 4 0"/>',
    bolso: '<path d="M5 9h14l-1 11H6z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/>',
    taza: '<path d="M5 8h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2"/>',
    corazon: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'
  };
  const iconoCat = nombre => {
    const n = String(nombre).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const k = /mesa/.test(n) ? "dado" : /juego|kawaii|juguete/.test(n) ? "estrella" : /papel|libret|cuaderno|agenda/.test(n) ? "libreta" : /lapic|bolig|pluma|boli|resalt|marcador/.test(n) ? "lapiz"
      : /beauty|belleza|maquill|labial|skin/.test(n) ? "labial" : /happy|box|caja|regalo|scoop/.test(n) ? "regalo" : /accesor|llaver|aret|collar/.test(n) ? "llavero"
      : /peluch/.test(n) ? "peluche" : /sticker|pegat/.test(n) ? "sticker" : /bols|mochil|cartuch|estuche|billeter/.test(n) ? "bolso" : /taza|termo|vaso|botell/.test(n) ? "taza" : "corazon";
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON_CAT[k]}</svg>`;
  };
  // ---------- Videos de TikTok (círculos como historias) ----------
  const vidId = url => (String(url || "").match(/\/video\/(\d{8,})/) || [])[1] || "";
  document.addEventListener("timeupdate", e => { const v = e.target; if (v.classList && v.classList.contains("vid-prev") && v.currentTime > 4) v.currentTime = 0; }, true);
  const vidOk = v => !!(v && (v.video || vidId(v.url)));
  // Visor de videos a pantalla completa (barra de progreso, pausa, sonido, anterior/siguiente y tarjeta del producto)
  function abrirVideo(lista, i0, ctx = {}) {
    let i = i0;
    const ov = document.createElement("div"); ov.className = "vid-modal";
    const cerrar = () => { const vd = ov.querySelector("video"); if (vd) { vd.pause(); vd.removeAttribute("src"); vd.load(); } ov.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", tecla); };
    const ir = d => { if (!ctx.nav) return; const n = i + d; if (n < 0 || n >= lista.length) return; i = n; pintar(); };
    const tecla = e => { if (e.key === "Escape") cerrar(); else if (e.key === "ArrowDown") ir(1); else if (e.key === "ArrowUp") ir(-1); };
    const ICO = { play: `<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>`, pausa: `<svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>`,
      son: `<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
      mudo: `<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
      arr: `<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      aba: `<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>` };
    function pintar() {
      const v = lista[i], id = vidId(v.url), pr = ctx.prod ? ctx.prod(v) : null;
      const foto = pr && ((pr.imagenes || [])[0] || ((pr.variantes || []).find(x => x.imagen) || {}).imagen);
      const txt = ctx.texto ? (typeof ctx.texto === "function" ? ctx.texto(pr) : ctx.texto) : "Ver producto";
      ov.innerHTML = `<div class="vid-caja" role="dialog" aria-modal="true" aria-label="${esc(v.titulo || "Video")}">
        ${v.video ? `<video src="${esc(v.video)}" ${v.imagen ? `poster="${esc(v.imagen)}"` : ""} loop playsinline preload="auto"></video>` : `<iframe src="https://www.tiktok.com/embed/v2/${id}" allow="autoplay; fullscreen; encrypted-media" allowfullscreen title="${esc(v.titulo || "Video de Cani Shop")}"></iframe>`}
        ${v.video ? `<div class="vid-prog"><i></i></div><button type="button" class="vid-pp" aria-label="Pausar o reproducir"></button><button type="button" class="vid-mute" aria-label="Sonido"></button>` : ""}
        <button type="button" class="vid-x" aria-label="Cerrar">✕</button>
        ${ctx.nav && lista.length > 1 ? `<div class="vid-nav"><button type="button" data-n="-1" aria-label="Video anterior" ${i === 0 ? "disabled" : ""}>${ICO.arr}</button><button type="button" data-n="1" aria-label="Video siguiente" ${i === lista.length - 1 ? "disabled" : ""}>${ICO.aba}</button></div>` : ""}
        ${pr ? `<div class="vid-prod"><div class="vid-prod-in">${foto ? `<img src="${esc(foto)}" alt="">` : ""}<div><b>${esc(sinEmoji(pr.nombre))}</b><span>${bs(pr.precio)}</span></div></div><button type="button" class="vid-comprar">${esc(txt)}</button></div>` : ""}
        ${!v.video && v.url ? `<a class="vid-link" href="${esc(v.url)}" target="_blank" rel="noopener">Ver en TikTok</a>` : ""}</div>`;
      const vd = ov.querySelector("video"); if (!vd) return;
      const pp = ov.querySelector(".vid-pp"), mu = ov.querySelector(".vid-mute"), barra = ov.querySelector(".vid-prog i");
      const est = () => { pp.innerHTML = vd.paused ? ICO.play : ICO.pausa; pp.classList.toggle("quieto", !vd.paused); mu.innerHTML = vd.muted ? ICO.mudo : ICO.son; };
      vd.addEventListener("timeupdate", () => { barra.style.width = (vd.duration ? vd.currentTime / vd.duration * 100 : 0) + "%"; });
      vd.addEventListener("play", est); vd.addEventListener("pause", est); vd.addEventListener("volumechange", est);
      const alternar = () => { if (vd.paused) vd.play().catch(() => {}); else vd.pause(); };
      pp.onclick = alternar; vd.onclick = alternar;
      mu.onclick = () => { vd.muted = !vd.muted; };
      est();
      const p = vd.play(); if (p && p.catch) p.catch(() => { vd.muted = true; vd.play().catch(() => {}); });
    }
    ov.addEventListener("click", e => {
      if (e.target === ov || e.target.closest(".vid-x")) return cerrar();
      const n = e.target.closest("[data-n]"); if (n) return ir(+n.dataset.n);
      if (e.target.closest(".vid-comprar")) { const v = lista[i], pr = ctx.prod ? ctx.prod(v) : null; if (!pr) return; if (ctx.boton) ctx.boton(pr, cerrar); else { cerrar(); location.hash = `#/producto/${pr.id}`; } }
    });
    let y0 = null;
    ov.addEventListener("touchstart", e => { y0 = e.touches[0].clientY; }, { passive: true });
    ov.addEventListener("touchend", e => { if (y0 === null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null; if (Math.abs(dy) > 70 && !e.target.closest(".vid-prod")) ir(dy < 0 ? 1 : -1); });
    document.addEventListener("keydown", tecla);
    document.body.appendChild(ov); document.body.style.overflow = "hidden";
    pintar();
  }
  const circulosVideo = lista => lista.map((v, i) => `<button type="button" class="marca-item vid-item" data-vid="${i}" aria-label="Ver video: ${esc(v.titulo || "Cani Shop")}"><div class="circ">${v.video ? `<video class="vid-prev" src="${esc(v.video)}" ${v.imagen ? `poster="${esc(v.imagen)}"` : ""} muted loop autoplay playsinline preload="metadata" disablepictureinpicture></video>` : v.imagen ? `<img src="${esc(v.imagen)}" alt="" loading="lazy">` : `<span class="vid-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>`}</div><span class="marca-nom">${esc(v.titulo || "Video")}</span></button>`).join("");
  function activarVideos(lista, root = app, conClick = true) {
    root.querySelectorAll("[data-vid]").forEach(b => {
      const v = lista[+b.dataset.vid]; if (!v) return;
      if (conClick) b.addEventListener("click", () => abrirVideo(lista, +b.dataset.vid, { prod: x => PRODS.find(p => p.id === x.producto), texto: "Ver producto" }));
      if (!v.imagen && !v.video && v.url) {   // sin portada subida: intenta la de TikTok; si no se puede, queda el círculo rosa con ▶
        fetch("https://www.tiktok.com/oembed?url=" + encodeURIComponent(v.url)).then(r => r.ok ? r.json() : null).then(j => {
          if (j && j.thumbnail_url && b.isConnected) { const im = new Image(); im.alt = ""; im.src = j.thumbnail_url; im.onload = () => b.querySelector(".circ").prepend(im); }
        }).catch(() => {});
      }
    });
  }

  function inicio() {
    // Banners del inicio (ej. Combos Juegos de Cartas): APAGADOS este mes. Para volver a prenderlos: BANNERS_INICIO = true
    const BANNERS_INICIO = false;
    const bans = BANNERS_INICIO ? (T.banners || []).filter(b => b && b.imagen) : [];
    const pers = PERS(), categs = CATEG().length ? CATEG() : CATS;
    const DEST = (Array.isArray(T.destacadas) && T.destacadas.filter(d => d && d.cat).length ? T.destacadas.filter(d => d && d.cat)
      : [{ titulo: "Novedades", cat: "__nuevos" }]).filter(d => d.cat !== "sanrio").slice(0, 3);
    // Beneficios: "Título | texto" (desde Mi tienda). Si no tienen ese formato, se usan los de siempre.
    // Formato: "Título | texto | etiqueta" (la etiqueta es opcional)
    const VAL_DEF = ["Cositas kawaii | Papelería, peluches y regalos que alegran el día | +200 productos", "Envíos a toda Bolivia | De Santa Cruz a tu departamento | 9 departamentos", "Recojo en Santa Cruz | Coordinamos tu entrega por WhatsApp, sin complicaciones | Pago con QR"];
    const VAL_VIEJOS = ["Productos kawaii | Papelería, regalos y cositas adorables", "Envíos a toda Bolivia | Desde Santa Cruz hasta tu departamento", "Punto de entrega | Consulta por nuestro punto de entrega en Santa Cruz"];
    const valGuardados = (Array.isArray(T.valores) ? T.valores.filter(Boolean) : []).map((v, i) => v.trim() === VAL_VIEJOS[i] ? VAL_DEF[i] : v);
    const VAL = (valGuardados.some(v => v.includes("|")) ? valGuardados : VAL_DEF).slice(0, 3).map(v => { const [t, d = "", e = ""] = v.split("|").map(x => x.trim()); return { t, d, e }; });
    const VIDS = (Array.isArray(T.videos) ? T.videos : []).filter(vidOk);
    const HIST = T.historia || {};
    const histImgs = (HIST.imagenes || []).filter(Boolean).length ? HIST.imagenes.filter(Boolean) : ["historia.webp"];
    const OPS = (T.opiniones || []).filter(o => o && o.texto);
    const ICON_VAL = [
      `<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>`,
      `<svg viewBox="0 0 24 24"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.7"/><circle cx="17" cy="17.5" r="1.7"/></svg>`,
      `<svg viewBox="0 0 24 24"><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>`
    ];
    const ESTRELLAS = `<span class="op-estrellas">${Array(5).fill(`<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.6 7.1.7-5.4 4.8 1.6 7L12 17.4 5.8 21.1l1.6-7L2 9.3l7.1-.7z"/></svg>`).join("")}</span>`;
    const listaDe = d => {
      const l = d.cat === "__nuevos" ? PRODS.filter(p => p.nuevo).concat(PRODS.filter(p => !p.nuevo)) : PRODS.filter(p => (p.categorias || []).includes(d.cat));
      return l.filter(hayStock).concat(l.filter(p => !hayStock(p))).slice(0, d.cat === "__nuevos" ? 4 : 8);
    };
    const destacada = d => {
      const l = listaDe(d); if (!l.length) return "";
      const href = d.cat === "__nuevos" ? "#/novedades" : `#/catalogo/${d.cat}`;
      return `<section class="seccion dest ${d.cat === "__nuevos" ? "dest-nov" : ""} ${l.length <= 2 ? "dest-dos" : ""}"><div class="titulo"><h2>${esc(d.titulo || (CATS.find(c => c.id === d.cat) || {}).nombre || "Destacados")}</h2><a class="ver-todo" href="${href}">Ver todo</a></div>${grilla(l)}</section>`;
    };
    app.innerHTML = `
      ${bans.length ? `<section class="hero ${bans.every(b => b.imagenMovil) ? "movil-ok" : ""}"><div class="car-pista" id="car-pista">${bans.map(b => {
          const pic = `<picture>${b.imagenMovil ? `<source media="(max-width:820px)" srcset="${esc(b.imagenMovil)}">` : ""}<img src="${esc(b.imagen)}" alt=""></picture>`;
          return b.enlace
            ? `<a class="slide" href="${esc(b.enlace)}"${/^https?:/.test(b.enlace) ? ' target="_blank" rel="noopener"' : ""}>${pic}</a>`
            : `<div class="slide">${pic}</div>`; }).join("")}</div>
        ${bans.length > 1 ? `<div class="car-puntos" id="car-puntos">${bans.map((_, i) => `<button data-s="${i}" aria-label="Banner ${i + 1}" class="${i ? "" : "on"}"></button>`).join("")}</div>` : ""}
      </section>` : ""}

      <section class="seccion rc-sec"><div class="rc-cuad" aria-label="Regreso a clases">
        <div class="rc-anillas" aria-hidden="true">${"<i></i>".repeat(15)}</div>
        <div class="rc-hoja"><svg class="rc-dibujo rc-d1" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.7 7-6.3-3.8-6.3 3.8 1.7-7L2 9.2l7.1-.6z"/></svg><svg class="rc-dibujo rc-d2" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/></svg>
          <div class="rc-txt"><span class="rc-etq">TEMPORADA 2027</span>
            <h2 class="rc-tit">Regreso a <span>clases</span></h2>
            <p class="rc-sub">Un nuevo año, muchas cosas bonitas.</p>
            <a class="rc-btn" href="#/catalogo/papeleria">Ver colección <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div>
          <div class="rc-foto"><i class="rc-cinta" aria-hidden="true"></i>${(() => { const l = PRODS.filter(p => (p.categorias || []).includes("papeleria") && hayStock(p) && p.imagenes && p.imagenes[0]).slice(0, 12);
            if (l.length < 4) return ""; const it = l.map(p => `<a href="#/producto/${p.id}" tabindex="-1"><img src="${mini(foto(p), 300)}" alt="${esc(p.nombre)}" width="300" height="300" decoding="async"></a>`).join("");
            return `<div class="rc-ven"><div class="rc-pista">${it}${it}</div></div>`; })()}</div>
        </div></div>
        <div class="rc-grid">
          <a class="rc-acc" href="#/buscar/libreta"><i style="background:#fd95c8"></i><b>Libretas y cuadernos</b><span>Espirales, minis y con lapicero</span></a>
          <a class="rc-acc" href="#/buscar/lapicero"><i style="background:#cca1e8"></i><b>Lapiceros y bolígrafos</b><span>Borrables, multicolor y de gel</span></a>
          <a class="rc-acc" href="#/buscar/estuche"><i style="background:#ee6fae"></i><b>Estuches</b><span>Sanrio, Snoopy y peluditos</span></a>
          <a class="rc-acc" href="#/buscar/termo"><i style="background:#cca1e8"></i><b>Mochilas y termos</b><span>Para llevar todo el día</span></a>
          <a class="rc-acc" href="#/buscar/regla"><i style="background:#fd95c8"></i><b>Para organizarte</b><span>Post-it, reglas, tijeras, tajadores</span></a>
          <a class="rc-acc" href="#/buscar/sticker"><i style="background:#ee6fae"></i><b>Para decorar</b><span>Stickers, sellos y marcadores</span></a>
        </div>
      </section>

      ${pers.length ? `<section class="seccion pers-fila"><h2 class="fila-tit">Personajes</h2><div class="pers-nombres">${pers.map(c => `<a class="pers-pill" href="#/catalogo/${c.id}">${esc(c.nombre)}</a>`).join("")}</div></section>` : ""}

      ${VIDS.length ? `<section class="seccion pers-fila vid-fila"><h2 class="fila-tit">Videos</h2><div class="marcas-fila">${circulosVideo(VIDS)}</div></section>` : ""}

      <h2 class="fila-tit">Categorías</h2>
      <section class="seccion cat-pills">${categs.map((c, i) => `<a class="cat-pill cp${i % 3}" href="#/catalogo/${c.id}"><span class="cp-ico">${iconoCat(c.nombre)}</span>${esc(c.nombre)}</a>`).join("")}</section>

      ${destacada(DEST[0])}

      <section class="seccion ben"><div class="ben-in">${VAL.map((v, i) => `<div class="ben-c ben-c${i % 3}"><span class="ben-ico">${ICON_VAL[i] || ICON_VAL[0]}</span><div class="ben-tx"><h3>${esc(v.t)}</h3>${v.d ? `<p>${esc(v.d)}</p>` : ""}</div>${v.e ? `<span class="ben-tag">${esc(v.e)}</span>` : ""}</div>`).join("")}</div></section>

      ${SC ? `<section class="seccion"><a class="sc-promo" href="#/scoops">
        <div><span class="sc-tag">${esc(SC.titulo || "Arma tu Scoop")}</span>
          <h2>Lucky Scoops</h2><p>${esc(SC.intro || "Elige tus colores y personajes favoritos y armamos tu scoop.")}</p>
          <span class="btn">Armar mi scoop</span></div>
        <div class="lucky-garra" aria-hidden="true"><div class="gar-mov"><div class="gar-bal"><i class="gar-cable"></i><img class="gar-img" src="garra-scoops.webp" alt="" width="560" height="714" loading="lazy"></div></div></div>
      </a></section>` : ""}

      ${DEST.slice(1).map(destacada).join("")}

      ${OPS.length ? `<section class="seccion opiniones"><div class="titulo"><h2>Lo que dicen nuestros clientes</h2></div>
        <div class="op-fila">${OPS.map(o => `<figure class="op">${ESTRELLAS}<blockquote>${esc(o.texto)}</blockquote><figcaption>${esc(o.nombre || "")}</figcaption></figure>`).join("")}</div></section>` : ""}

      ${seccionTikTok()}`;
    activarVideos(VIDS);
    if (bans.length > 1) carrusel(bans.length);
    if (ttUser) cargarTikTok();
    // Lucky Scoops: explotan estrellitas al llegar (solo celular)
    { const promo = document.querySelector(".sc-promo");
      if (promo && matchMedia("(max-width:820px)").matches) {
        let hecho = false;
        const mirar = () => {
          if (hecho || !promo.isConnected) return window.removeEventListener("scroll", mirar);
          const r = promo.getBoundingClientRect();
          if (r.top < innerHeight * .7 && r.bottom > innerHeight * .2) { hecho = true; window.removeEventListener("scroll", mirar); estrellitas(promo); }
        };
        window.addEventListener("scroll", mirar, { passive: true }); setTimeout(mirar, 400);
      } }
  }

  let carReloj;
  function carrusel(n) {
    const pista = $("#car-pista"), puntos = [...document.querySelectorAll("#car-puntos button")];
    let i = 0;
    const ir = k => { i = (k + n) % n; pista.scrollTo({ left: i * pista.clientWidth, behavior: "smooth" }); };
    const auto = () => { clearInterval(carReloj); carReloj = setInterval(() => ir(i + 1), 5000); };
    pista.addEventListener("scroll", () => {
      const k = Math.round(pista.scrollLeft / pista.clientWidth);
      if (k !== i) { i = k; }
      puntos.forEach((p, j) => p.classList.toggle("on", j === k));
    }, { passive: true });
    // Toque al banner: se abre con un solo toque aunque el carrusel se esté moviendo.
    // (En celular, un toque mientras el carrusel se desliza a veces no cuenta como clic.)
    let ini = null, yaFue = 0;
    const pausa = () => { clearInterval(carReloj); clearTimeout(pista._t); pista._t = setTimeout(auto, 9000); };
    pista.addEventListener("pointerdown", e => { ini = { x: e.clientX, y: e.clientY, t: Date.now(), k: Math.round(pista.scrollLeft / pista.clientWidth) }; pausa(); });
    pista.addEventListener("pointerup", e => {
      if (!ini) return; const d = Math.hypot(e.clientX - ini.x, e.clientY - ini.y), r = ini; ini = null;
      if (d > 12 || Date.now() - r.t > 600) return;
      const a = pista.children[r.k]; const h = a && a.getAttribute("href");
      if (h && h.startsWith("#")) { yaFue = Date.now(); location.hash = h; }
    });
    pista.addEventListener("pointercancel", () => { ini = null; });
    pista.addEventListener("click", e => { if (Date.now() - yaFue < 800) e.preventDefault(); });
    puntos.forEach(p => p.onclick = () => { ir(+p.dataset.s); auto(); });
    document.addEventListener("visibilitychange", () => { document.hidden ? clearInterval(carReloj) : auto(); });
    auto();
  }

  let ORDEN = "destacados", SOLO_STOCK = false;
  // Catálogo con filtros combinables: personajes (uno o varios) + categorías (una o varias)
  // Dentro de un grupo suma opciones (Sanrio o Snoopy); entre grupos se combinan (Sanrio y Peluches).
  function catalogo(cat, q, modo) {
    const PS = PERS(), CS = CATEG().length ? CATEG() : CATS.filter(c => !PS.some(p => p.id === c.id));
    const selP = new Set(), selC = new Set();
    if (cat) (PS.some(p => p.id === cat) ? selP : selC).add(cat);
    // al volver desde un producto, se conservan los filtros que tenías (personaje / tipo)
    try { const st = JSON.parse(sessionStorage.getItem("cani-cat") || "null"); if (st && st.h === location.hash && /^#\/producto/.test(window.__hashPrev ? window.__hashPrev() : "")) { selP.clear(); selC.clear(); (st.p || []).forEach(x => selP.add(x)); (st.c || []).forEach(x => selC.add(x)); } } catch (e) {}
    let base = PRODS;
    if (modo === "nuevos") base = PRODS.filter(p => p.nuevo).concat(PRODS.filter(p => !p.nuevo));
    if (q) { const t = sinAcento(q).trim(); base = base.filter(p => sinAcento(p.nombre + " " + (p.descripcion || "") + " " + (p.variantes || []).map(v => v.nombre).join(" ")).includes(t)); }
    const pasa = (p, sel) => !sel.size || (p.categorias || []).some(c => sel.has(c));
    const filtrar = () => {
      let l = base.filter(p => pasa(p, selP) && pasa(p, selC));
      if (SOLO_STOCK) l = l.filter(hayStock);
      if (ORDEN === "menor") l.sort((a, b) => a.precio - b.precio);
      else if (ORDEN === "mayor") l.sort((a, b) => b.precio - a.precio);
      else if (ORDEN === "az") l.sort((a, b) => sinEmoji(a.nombre).localeCompare(sinEmoji(b.nombre)));
      else l = l.filter(hayStock).concat(l.filter(p => !hayStock(p)));
      return l;
    };
    // cuántos productos quedarían al tocar cada opción (para no llevar a resultados vacíos)
    const cuantos = (id, grupo) => { const sp = new Set(selP), sc = new Set(selC); const g = grupo === "p" ? sp : sc; g.has(id) ? g.delete(id) : g.add(id);
      return base.filter(p => pasa(p, sp) && pasa(p, sc) && (!SOLO_STOCK || hayStock(p))).length; };
    const nombre = id => (CATS.find(c => c.id === id) || {}).nombre || id;
    const titulo = () => {
      if (q) return `Resultados para “${esc(q)}”`;
      const ps = [...selP].map(nombre), cs = [...selC].map(nombre);
      if (!ps.length && !cs.length) return modo === "nuevos" ? "Novedades" : "Todos los productos";
      return esc([cs.join(" y "), ps.length ? (cs.length ? "de " : "") + ps.join(" y ") : ""].filter(Boolean).join(" "));
    };
    const chip = (c, g) => { const on = (g === "p" ? selP : selC).has(c.id), n = on ? null : cuantos(c.id, g);
      return `<button type="button" class="chip ${on ? "activo" : ""}" data-f="${g}" data-id="${esc(c.id)}" ${n === 0 ? "disabled" : ""} aria-pressed="${on}">${esc(c.nombre)}${on ? ' <span class="chip-x" aria-hidden="true">×</span>' : ""}</button>`; };
    app.innerHTML = `<section class="seccion cat-sec">
      <div class="cat-barra">
        <button type="button" class="cat-filtrar" id="cat-abrir" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>Personaje y tipo<b id="cat-n" hidden></b></button>
        <div class="cat-act" id="cat-act"></div>
        <select id="orden" aria-label="Ordenar"><option value="destacados">Destacados</option><option value="menor">Menor precio</option><option value="mayor">Mayor precio</option><option value="az">De la A a la Z</option></select>
      </div>
      <div class="cat-linea"><h1 class="cat-titulo" id="cat-titulo"></h1><span id="cuenta"></span></div>
      <div id="grilla-cat"></div>
      <div class="cat-velo" id="cat-velo" hidden><div class="cat-hoja" role="dialog" aria-label="Filtrar productos"><div class="cat-hoja-cab"><b>Filtrar</b><button type="button" class="cat-x" id="cat-cerrar" aria-label="Cerrar">×</button></div>
        <div id="cat-filtros"></div>
        <label class="solo-stock"><input type="checkbox" id="solo-stock" ${SOLO_STOCK ? "checked" : ""}> Solo disponibles</label>
        <div class="cat-hoja-pie"><button type="button" class="btn btn-sec" id="cat-limpiar2">Quitar filtros</button><button type="button" class="btn" id="cat-ver">Ver productos</button></div></div></div></section>`;
    const pintar = () => {
      const l = filtrar(), hay = selP.size || selC.size;
      try { sessionStorage.setItem("cani-cat", JSON.stringify({ h: location.hash, p: [...selP], c: [...selC] })); } catch (e) {}
      $("#cat-titulo").innerHTML = titulo();
      $("#cat-filtros").innerHTML = `
        ${PS.length ? `<div class="filtro-grupo"><span class="filtro-tit">Personaje</span><div class="filtros">${PS.map(c => chip(c, "p")).join("")}</div></div>` : ""}
        <div class="filtro-grupo"><span class="filtro-tit">Tipo de producto</span><div class="filtros">${CS.map(c => chip(c, "c")).join("")}</div></div>
        ${hay ? `<button type="button" class="filtro-limpiar" id="filtro-limpiar">Quitar filtros</button>` : ""}`;
      $("#cuenta").textContent = `${l.length} ${l.length === 1 ? "producto" : "productos"}`;
      { const act = [...selP.values()].map(id => ["p", id]).concat([...selC.values()].map(id => ["c", id])), nn = $("#cat-n");
        $("#cat-act").innerHTML = act.map(([g, id]) => `<button type="button" class="cat-tag" data-q="${g}" data-id="${esc(id)}">${esc(nombre(id))} <span aria-hidden="true">×</span></button>`).join("");
        nn.hidden = !act.length; nn.textContent = act.length; $("#cat-ver").textContent = `Ver ${l.length} ${l.length === 1 ? "producto" : "productos"}`; }
      const soloJuegos = selC.size === 1 && selC.has("juegos-de-mesa") && !selP.size;
      $("#grilla-cat").innerHTML = l.length ? (soloJuegos ? libroJuegos(l) : grilla(l)) : `<p class="vacio">No hay productos con esa combinación. Prueba quitando un filtro.</p>`;
    };
    pintar();
    $("#cat-filtros").addEventListener("click", e => {
      if (e.target.closest("#filtro-limpiar")) { selP.clear(); selC.clear(); return pintar(); }
      const b = e.target.closest(".chip[data-f]"); if (!b) return;
      const g = b.dataset.f === "p" ? selP : selC, id = b.dataset.id;
      g.has(id) ? g.delete(id) : g.add(id); pintar();
    });
    const velo = $("#cat-velo"), abrir = v => { velo.hidden = !v; document.body.classList.toggle("cat-abierta", v); };
    $("#cat-abrir").onclick = () => abrir(true); $("#cat-cerrar").onclick = () => abrir(false); $("#cat-ver").onclick = () => abrir(false);
    velo.addEventListener("click", e => { if (e.target === velo) abrir(false); });
    $("#cat-limpiar2").onclick = () => { selP.clear(); selC.clear(); pintar(); };
    $("#cat-act").addEventListener("click", e => { const b = e.target.closest("[data-q]"); if (!b) return; (b.dataset.q === "p" ? selP : selC).delete(b.dataset.id); pintar(); });
    document.addEventListener("keydown", function esc1(e) { if (!document.body.contains(velo)) return document.removeEventListener("keydown", esc1); if (e.key === "Escape") abrir(false); });
    $("#grilla-cat").addEventListener("click", e => { const ad = e.target.closest("[data-jadd]"); if (ad) return agregar(ad.dataset.jadd, null, 1); });
    $("#orden").value = ORDEN;
    $("#orden").onchange = e => { ORDEN = e.target.value; pintar(); };
    $("#solo-stock").onchange = e => { SOLO_STOCK = e.target.checked; pintar(); };
  }

  // Página de producto estilo Starface (opción 2: blanco con detalles rosa)
  function producto(id) {
    const p = PRODS.find(x => x.id === id);
    if (!p) return catalogo();
    let cant = 1, vari = null, abierto = false;
    let ult = null;
    const PK = tieneVar(p) && paqDe(p).length > 0, sel = {};   // PK: con precio por paquete se eligen varios modelos (mezclados o repetidos)
    const selTot = () => Object.values(sel).reduce((a, n) => a + n, 0);
    const maxCant = () => PK ? Math.min(99, p.variantes.reduce((a, v) => a + (disp(v.stock) ? maxDe(p, v.nombre) : 0), 0)) : maxDe(p, vari);
    const faltan = () => PK ? Math.max(0, cant - selTot()) : (tieneVar(p) && !vari ? 1 : 0);
    const textoBtn = () => faltan() ? (PK && cant > 1 ? `Elige ${faltan()} modelo${faltan() > 1 ? "s" : ""} más` : "Elige un modelo") : "Agregar al carrito";
    const textoVar = () => PK ? (cant > 1 ? `${selTot()} de ${cant} modelos` : (selTot() ? "Modelo elegido" : "Elige un modelo")) : (vari ? "Modelo: " + vari : (tieneVar(p) ? "Elige un modelo" : ""));
    const ponerEnCarrito = () => {
      if (PK) { const nombres = Object.keys(sel).filter(n => sel[n] > 0); nombres.forEach(n => agregar(p.id, n, sel[n], true)); avisoAgregado(p.id, nombres[0]); const r = $("#ag-var"); if (r) r.textContent = nombres.map(n => sel[n] > 1 ? `${n} ×${sel[n]}` : n).join(", "); for (const k in sel) delete sel[k]; pintarPan(); }
      else agregar(p.id, vari, cant);
    };
    // Con varios modelos disponibles NO se elige ninguno solo: la clienta tiene que escoger. Si hay uno solo, va elegido.
    if (tieneVar(p)) { const libres = p.variantes.filter(v => disp(v.stock)); if (libres.length === 1) vari = libres[0].nombre; }
    const base = (p.imagenes && p.imagenes.length ? p.imagenes : [foto(p)]).slice();
    (p.variantes || []).forEach(v => { if (v.imagen && !base.includes(v.imagen)) base.push(v.imagen); });
    const fotos = () => base;   // el orden de las fotos es siempre el que subiste: la primera se ve primero
    const lineas = sinEmoji(p.descripcion || "").split("\n").map(l => l.trim()).filter(Boolean);
    const frase = lineas[0] || "", resto = lineas.slice(1);
    const per = personajeDe(p);
    app.innerHTML = `<section class="pdx">
      <div class="pdx-fotos" id="pdx-fotos"></div>
      <aside class="pdx-pan" id="pdx-pan"></aside>
    </section>`;
    let visor = null;   // en compu: foto grande del modelo que tocó la clienta
    const compu = () => matchMedia("(min-width:821px)").matches;
    const pintarFotos = () => {
      const f = fotos();
      if (visor && compu()) { $("#pdx-fotos").innerHTML = `<div class="pdx-visor"><img src="${esc(visor)}" alt=""><button type="button" class="pdx-todas" data-todas="1">Ver todas las fotos</button></div>`; return; }
      document.querySelector(".pdx").classList.toggle("una-foto", f.length === 1);
      $("#pdx-fotos").innerHTML = `<div class="pdx-pista" id="pdx-pista">${f.map((u, k) => `<div class="pdx-ph"><img src="${esc(u)}" alt="${k ? "" : esc(sinEmoji(p.nombre))}" ${k > 1 ? 'loading="lazy"' : 'fetchpriority="high"'}></div>`).join("")}</div>
        ${f.length > 1 ? `<div class="pdx-puntos">${f.map((_, k) => `<i class="${k ? "" : "on"}"></i>`).join("")}</div>` : ""}`;
      const pista = $("#pdx-pista");
      pista.onscroll = () => { const k = Math.round(pista.scrollLeft / pista.clientWidth); document.querySelectorAll(".pdx-puntos i").forEach((d, n) => d.classList.toggle("on", n === k)); };
    };
    const PV = (Array.isArray(p.videos) ? p.videos : []).filter(vidOk);
    let falta = false;
    const CTXP = { prod: () => p, texto: () => hayStock(p) ? (faltan() ? "Elegir modelo" : "Agregar al carrito") : "Agotado",
      boton: (pr, cerrar) => { cerrar(); if (!hayStock(p)) return;
        if (faltan()) { falta = true; pintarPan(); const m = $("#pdx-mods"); if (m) m.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
        ponerEnCarrito(); } };
    const pocas = (p, v) => { const n = maxDe(p, v); return n > 0 && n <= 3 && (v || !tieneVar(p)) ? n : 0; };
    const pintarPan = () => {
      const dispo = hayStock(p), sinElegir = faltan() > 0;
      const max = maxCant(); if (cant > max) cant = Math.max(1, max);
      if (PK) { let ex = selTot() - cant; for (const k of Object.keys(sel)) { while (ex > 0 && sel[k] > 0) { sel[k]--; ex--; } if (!sel[k]) delete sel[k]; } }
      const pan = $("#pdx-pan"), yPan = pan.scrollTop, yPag = window.scrollY;
      pan.innerHTML = `
        <a class="pdx-volver" href="${(window.__hashPrev && window.__hashPrev().startsWith("#/amigo-secreto")) ? esc(window.__hashPrev()) : "#/catalogo"}">← Volver</a>
        ${per ? `<a class="pdx-per" href="#/catalogo/${per.id}">${esc(per.nombre)}</a>` : ""}
        <h1 class="pdx-tit">${esc(sinEmoji(p.nombre))}</h1>
        ${frase ? `<p class="pdx-frase">${esc(frase)}</p>` : ""}
        ${resto.length ? `<button type="button" class="pdx-mas" id="pdx-mas" aria-expanded="${abierto}">${abierto ? "Ocultar detalles" : "Ver detalles"}</button>
          <div class="pdx-det" ${abierto ? "" : "hidden"}>${resto.map(l => `<p>${esc(l)}</p>`).join("")}</div>` : ""}
        <div class="pdx-precio">${bs(p.precio)}</div>
        ${paqDe(p).length ? `<div class="pdx-paq"><div class="pdx-etq">Elige tu precio</div><div class="pdx-paq-fila">${[{ cant: 1, precio: p.precio }, ...paqDe(p)].map(t => `<button type="button" class="pdx-paqb ${cant === t.cant ? "on" : ""}" data-paq="${t.cant}"><b>${t.cant} ${t.cant === 1 ? "unidad" : "unid."}</b><span>${bs(t.precio)}</span>${t.cant > 1 && t.precio < p.precio * t.cant ? `<i>ahorras ${bs(p.precio * t.cant - t.precio)}</i>` : ""}</button>`).join("")}</div>
          <small class="pdx-paq-tot">Tu total: <b>${bs(costoPaq(p, cant))}</b>${cant > 1 ? ` por ${cant} unidades` : ""}.</small></div>` : ""}
        ${tieneVar(p) ? `<div class="pdx-etq">${PK ? `Tus modelos: <b>${selTot()} de ${cant}</b>${cant > 1 ? " · toca varias veces para repetir" : ""}` : `Modelo: <b>${esc(vari || "elige uno")}</b>`}</div>
          ${(() => { const nm = PK ? (sel[ult] ? ult : Object.keys(sel)[Object.keys(sel).length - 1]) : vari, vv = nm && p.variantes.find(x => x.nombre === nm); return vv ? `<div class="pdx-vista"><img src="${esc(vv.imagen || foto(p))}" alt=""><div><b>${esc(vv.nombre)}</b>${PK && sel[nm] > 1 ? `<small>×${sel[nm]}</small>` : ""}</div></div>` : ""; })()}
          <div class="pdx-mods ${falta ? "falta" : ""} ${p.variantes.length > 5 && p.variantes.some(v => v.imagen) ? "muchos" : ""}" id="pdx-mods">${p.variantes.map(v => { const q = PK ? (sel[v.nombre] || 0) : 0; return `<button type="button" class="pdx-mod ${PK ? (q ? "on" : "") : (v.nombre === vari ? "on" : "")}" data-var="${esc(v.nombre)}" ${disp(v.stock) ? "" : "disabled"}>${v.imagen ? `<img src="${esc(v.imagen)}" alt="">` : ""}${esc(v.nombre)}${q ? ` <em class="pdx-q">×${q}</em><span class="pdx-menos" data-menos="${esc(v.nombre)}" role="button" aria-label="Quitar uno">−</span>` : ""}</button>`; }).join("")}</div>` : ""}
        ${esJuego(p) ? comboMini : ""}${enKit(p) ? kitAviso(p) : ""}
        ${reglasDe(p) ? `<div class="jm-prod"><button type="button" class="jm-b2 jm-prod-b" data-jr="${esc(p.id)}">Cómo se juega, paso a paso</button></div>` : ""}
        ${dispo ? `<div class="pdx-fila">
            <div class="pdx-cant"><button type="button" data-c="-1" aria-label="Menos">−</button><span>${cant}</span><button type="button" data-c="1" aria-label="Más">+</button></div>
            <button type="button" class="pdx-btn ${sinElegir ? "pide" : ""}" id="agregar">${textoBtn()}</button></div>
        `
          : `<button type="button" class="pdx-btn" disabled>Agotado</button>`}
        <small class="pdx-nota">Envíos a toda Bolivia. El costo del envío y el pago con QR los coordinamos contigo por WhatsApp al finalizar tu pedido.</small>
        ${PV.length ? `<div class="pdx-vids marcas-fila">${circulosVideo(PV)}</div>` : ""}`;
      pan.classList.toggle("pk", PK); pan.scrollTop = yPan; if (window.scrollY !== yPag) window.scrollTo({ top: yPag, behavior: "instant" });
      const bb = $("#pdx-b-add"), bv = $("#pdx-b-var"); if (bb) bb.textContent = textoBtn(); if (bv) bv.textContent = textoVar();
    };
    pintarFotos(); pintarPan(); window.scrollTo(0, 0);
    if (PV.length) activarVideos(PV, $("#pdx-pan"), false);
    // Barra fija abajo (celular) con precio y "agregar": aparece cuando el botón grande no se ve
    {
      app.insertAdjacentHTML("beforeend", `<div class="pdx-barra" id="pdx-barra" aria-hidden="true"><div><small id="pdx-b-var"></small><b>${bs(p.precio)}</b></div><button type="button" class="pdx-btn" id="pdx-b-add">${textoBtn()}</button></div>`);
      const barra = $("#pdx-barra");
      const vigilar = () => { const a = $("#agregar"), r = a ? a.getBoundingClientRect() : null; const fuera = !r || r.bottom < 70 || r.top > innerHeight; barra.classList.toggle("ver", !!a && fuera && barra.isConnected); $("#pdx-b-var").textContent = textoVar(); };
      const ab = new AbortController();
      addEventListener("scroll", () => { if (!barra.isConnected) return ab.abort(); vigilar(); }, { passive: true, signal: ab.signal });
      setTimeout(vigilar, 300);
      barra.onclick = e => { if (e.target.closest("#pdx-b-add")) { const a = $("#agregar"); if (a) a.click(); } };
      if (!hayStock(p)) barra.remove();
    }
    // Franja de texto que se desliza bajo las fotos (frase propia del panel, o automática)
    {
      const cat = (p.categorias || []).map(c => CATS.find(x => x.id === c)).find(c => c && tipoDe(c) === "categoria");
      const pn = per ? per.nombre : "", cn = cat ? cat.nombre : "";
      const propia = String(p.frase || "").split(/[✦·|]/).map(x => x.trim()).filter(Boolean);
      const partes = (propia.length ? propia
        : p.nuevo ? ["Recién llegado", pn || cn, "Envíos a toda Bolivia"]
        : pn ? [pn, cn, "Envíos a toda Bolivia"]
        : cn ? [cn, "Cositas kawaii", "Envíos a toda Bolivia"] : ["Cositas kawaii", "Envíos a toda Bolivia"]).filter(Boolean).map(x => sinEmoji(x));
      const serie = Array(Math.max(3, Math.ceil(12 / partes.length))).fill(partes).flat().map(x => `<span>${esc(x)}</span><i aria-hidden="true">✦</i>`).join("");
      document.querySelector(".pdx").insertAdjacentHTML("beforeend", `<div class="pdx-cinta" aria-label="${esc(partes.join(", "))}"><div class="pdx-cinta-pista" aria-hidden="true"><div>${serie}</div><div>${serie}</div></div></div>`);
    }
    // Te puede gustar: mismos personaje/categorías primero, solo con stock
    {
      const mias = new Set(p.categorias || []), perId = per && per.id;
      const sem = x => [...String(x.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0) + id.length) % 997, 7);
      const rel = PRODS.filter(x => x.id !== p.id && hayStock(x))
        .map(x => { const cs = x.categorias || []; return { x, pts: (perId && cs.includes(perId) ? 3 : 0) + cs.filter(c => mias.has(c)).length, r: sem(x) }; })
        .filter(o => o.pts > 0).sort((a, b) => b.pts - a.pts || a.r - b.r).slice(0, 4).map(o => o.x);
      if (rel.length) app.insertAdjacentHTML("beforeend", `<section class="seccion pdx-rel"><h2>Te puede gustar</h2><div class="grilla">${rel.map(tarjeta).join("")}</div></section>`);
    }
    app.onclick = e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.vid !== undefined) { abrirVideo(PV, +b.dataset.vid, CTXP); return; }
      if (b.dataset.todas) { visor = null; pintarFotos(); return; }
      if (b.id === "pdx-mas") { abierto = !abierto; pintarPan(); }
      else if (b.dataset.var) {
        const nom = b.dataset.var, mas = e.target.closest("[data-menos]"); if (!mas) ult = nom;
        if (PK) {
          if (mas) { sel[nom] = (sel[nom] || 0) - 1; if (sel[nom] <= 0) delete sel[nom]; if (cant > 1 && selTot() < cant) cant = Math.max(1, selTot()); falta = false; pintarPan(); return; }
          if ((sel[nom] || 0) >= maxDe(p, nom)) return toast(`De este modelo solo hay ${maxDe(p, nom)}`);
          // cada modelo que tocas se suma solito a tu pack (y el precio por paquete se aplica)
          if (selTot() >= cant) { if (cant >= maxCant()) return toast(`Solo quedan ${maxCant()} en total`); cant++; }
          sel[nom] = (sel[nom] || 0) + 1;
        } else vari = nom;
        falta = false; pintarPan();
        // al elegir un modelo, la galería se desplaza (solo de lado) a la foto de ese modelo; la página no se mueve
        const v = (p.variantes || []).find(x => x.nombre === nom), k = v && v.imagen ? base.indexOf(v.imagen) : -1, pista = $("#pdx-pista"), ph = k >= 0 && pista ? pista.querySelectorAll(".pdx-ph")[k] : null;
        if (v && v.imagen && compu()) { visor = v.imagen; pintarFotos(); }
        else if (ph) pista.scrollTo({ left: ph.offsetLeft - pista.offsetLeft, behavior: "smooth" });
      }
      else if (b.dataset.paq) { const n = +b.dataset.paq, mx = maxCant(); if (n > mx) toast(`Solo quedan ${mx} en total`); cant = Math.max(1, Math.min(mx, n)); pintarPan(); }
      else if (b.dataset.c) { cant = Math.min(maxCant(), Math.max(1, cant + +b.dataset.c)); pintarPan(); }
      else if (b.id === "agregar") {
        if (faltan()) { falta = true; pintarPan(); const m = $("#pdx-mods"); if (m) m.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
        ponerEnCarrito();
      }
    };
  }

  // ---------- Arma tu Scoop ----------
  const SC = T.scoops && T.scoops.activo ? T.scoops : null;
  // Mostrar "Arma tu Scoop" en el menú (si el index.html viejo no tiene el enlace, lo agrega)
  if (SC) {
    let m = $("#menu-scoops");
    if (!m) { m = document.createElement("a"); m.id = "menu-scoops"; m.href = "#/scoops"; m.textContent = "Arma tu Scoop"; const cat = document.querySelector('.menu a[href="#/catalogo"]'); cat ? cat.after(m) : $("#menu").appendChild(m); }
    m.hidden = false;
  }
  // ---------- Personajes / categorías ----------
  const tipoDe = c => c.tipo || (c.marca ? "personaje" : "categoria");
  const PERS = () => CATS.filter(c => tipoDe(c) === "personaje");
  const CATEG = () => CATS.filter(c => tipoDe(c) === "categoria");
  const personajeDe = p => {
    const ps = (p.categorias || []).map(id => CATS.find(c => c.id === id)).filter(c => c && tipoDe(c) === "personaje");
    return ps.find(c => c.id !== "sanrio") || ps[0];
  };

  // Búsqueda sin importar tildes ni mayúsculas (Album = Álbum)
  const sinAcento = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  // ---------- Tipografía ----------
  const FUENTES = {
    clasica:  { t: "'Fredoka'", x: "'Comfortaa'", url: "family=Fredoka:wght@400;500;600;700&family=Comfortaa:wght@400;500;600;700" },
    burbuja:  { t: "'Baloo 2'", x: "'Quicksand'", url: "family=Baloo+2:wght@500;600;700;800&family=Quicksand:wght@400;500;600;700" },
    japonesa: { t: "'Mochiy Pop One'", x: "'M PLUS Rounded 1c'", url: "family=Mochiy+Pop+One&family=M+PLUS+Rounded+1c:wght@400;500;700;800" },
    dulce:    { t: "'DynaPuff'", x: "'Nunito'", url: "family=DynaPuff:wght@400;500;600;700&family=Nunito:wght@400;600;700;800" },
    chicle:   { t: "'Chewy'", x: "'Quicksand'", url: "family=Chewy&family=Quicksand:wght@400;500;600;700" },
    retro:    { t: "'Grandstander'", x: "'Nunito'", url: "family=Grandstander:wght@500;600;700;800&family=Nunito:wght@400;600;700;800" },
    moderna:  { t: "'Poppins'", x: "'Poppins'", url: "family=Poppins:wght@400;500;600;700" }
  };
  const FU = FUENTES[T.fuente] || FUENTES.clasica;
  if (T.fuente && FUENTES[T.fuente] && T.fuente !== "clasica") {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = `https://fonts.googleapis.com/css2?${FU.url}&display=swap`; document.head.appendChild(l);
  }
  document.documentElement.style.setProperty("--f-tit", `${FU.t}, Fredoka, Nunito, sans-serif`);
  document.documentElement.style.setProperty("--f-txt", `${FU.x}, Nunito, system-ui, sans-serif`);
  if (T.fuente === "moderna" || T.fuente === "japonesa") document.documentElement.classList.add("fuente-compacta");

  // ---------- Cursor de temporada ----------
  const CURSORES = {
    murcielago: `<svg xmlns='http://www.w3.org/2000/svg' width='34' height='26' viewBox='0 0 34 26'><path d='M17 7c1.3-3 2.4-4 3-6 .6 2 0 3.2.6 4.4 2.5-1.6 7-2 12.4-.4-3 1.5-4 4-3.6 7-2-1.2-4.4-1.2-6 .6-1.2-1.4-3-1.4-4 0-.8 2-1.4 4-2.4 6-1-2-1.6-4-2.4-6-1-1.4-2.8-1.4-4 0-1.6-1.8-4-1.8-6-.6.4-3-.6-5.5-3.6-7C6 3 10.5 3.4 13 5c.6-1.2 0-2.4.6-4.4.6 2 1.7 3 3 6z' fill='%23783746' stroke='%23fff' stroke-width='1.2'/><circle cx='15.4' cy='9' r='.9' fill='%23ff8fbf'/><circle cx='18.6' cy='9' r='.9' fill='%23ff8fbf'/></svg>`,
    fantasma: `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='32' viewBox='0 0 28 32'><path d='M14 2C7.4 2 3 7 3 13.5V29l3.6-2.6L10 29l4-2.6L18 29l3.4-2.6L25 29V13.5C25 7 20.6 2 14 2z' fill='%23fff' stroke='%23fd95c8' stroke-width='2'/><circle cx='10.5' cy='13' r='1.8' fill='%23783746'/><circle cx='17.5' cy='13' r='1.8' fill='%23783746'/><ellipse cx='8' cy='17' rx='2' ry='1.2' fill='%23ffb3cf'/><ellipse cx='20' cy='17' rx='2' ry='1.2' fill='%23ffb3cf'/></svg>`,
    corazon:  `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='26' viewBox='0 0 28 26'><path d='M14 24S2 16.5 2 8.5A6 6 0 0 1 14 6a6 6 0 0 1 12 2.5C26 16.5 14 24 14 24z' fill='%23f78db0' stroke='%23fff' stroke-width='2'/></svg>`,
    patita:   `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'><g fill='%23fd95c8' stroke='%23fff' stroke-width='1.4'><ellipse cx='14' cy='19' rx='7' ry='6'/><circle cx='6' cy='11' r='3'/><circle cx='11' cy='6' r='3'/><circle cx='17' cy='6' r='3'/><circle cx='22' cy='11' r='3'/></g></svg>`,
    estrella: `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'><path d='M14 2l3.6 7.4 8.1 1.2-5.9 5.7 1.4 8.1L14 20.6l-7.2 3.8 1.4-8.1-5.9-5.7 8.1-1.2z' fill='%23ffd84d' stroke='%23fd95c8' stroke-width='1.6' stroke-linejoin='round'/></svg>`
  };
  if (CURSORES[T.cursor] && matchMedia("(pointer:fine)").matches) {
    const u = `url("data:image/svg+xml,${CURSORES[T.cursor].replace(/"/g, "'").replace(/#/g, "%23").replace(/\n/g, "")}") 4 4`;
    const st = document.createElement("style");
    st.textContent = `html,body,*{cursor:${u}, auto} a,button,label,select,.tarjeta,.sc-op-in,.chip,.sc-chip{cursor:${u}, pointer}`;
    document.head.appendChild(st);
  }

  // ---------- Menú "Tienda" con personajes y categorías ----------
  (() => {
    const nav = $("#menu"), cat = nav && nav.querySelector('a[href="#/catalogo"]');
    if (!cat || nav.querySelector(".menu-drop")) return;
    const pers = PERS(), categ = CATEG();
    // Ícono dibujado para cada personaje / categoría (según su nombre)
    const IC = {
      dado: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01"/>',
      gato: `<path d="M5 10V4l4 3.2h6L19 4v6c0 3.9-3.1 7-7 7s-7-3.1-7-7z"/><path d="M9.5 11h.01M14.5 11h.01M11 14h2"/>`,
      perro: `<path d="M8 6h8c1 0 2 1 2 2v5a6 6 0 01-12 0V8c0-1 1-2 2-2z"/><path d="M8 6C5 6 4 9 4 12c0 1.5.5 2.5 1.5 2.5M16 6c3 0 4 3 4 6 0 1.5-.5 2.5-1.5 2.5"/><path d="M9.5 11h.01M14.5 11h.01M11 14.5h2"/>`,
      fantasma: `<path d="M5 20v-9a7 7 0 0114 0v9l-2.3-2-2.3 2-2.4-2-2.4 2-2.3-2z"/><path d="M9.5 11h.01M14.5 11h.01"/>`,
      musica: `<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="16" r="2"/>`,
      estrella: `<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3z"/>`,
      juego: `<rect x="3" y="8" width="18" height="10" rx="5"/><path d="M8 11v4M6 13h4M15.5 12h.01M18 14h.01"/>`,
      cuaderno: `<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v18M12 8h4"/>`,
      lapiz: `<path d="M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3"/>`,
      belleza: `<rect x="9" y="12" width="6" height="8" rx="1"/><path d="M10 12V8l4-4v8"/>`,
      regalo: `<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9c-2-4-6-4-6-1.5S9 9 12 9zm0 0c2-4 6-4 6-1.5S15 9 12 9z"/>`,
      lazo: `<path d="M12 12L5 7v10l7-5zm0 0l7-5v10l-7-5z"/><circle cx="12" cy="12" r="1.4"/>`,
      oso: `<circle cx="12" cy="13" r="6"/><circle cx="6.5" cy="7.5" r="2.2"/><circle cx="17.5" cy="7.5" r="2.2"/><path d="M10 13h.01M14 13h.01M11 15.5h2"/>`,
      corazon: `<path d="M12 20S4 15 4 9.5A4 4 0 0112 8a4 4 0 018 1.5C20 15 12 20 12 20z"/>`
    };
    const iconoMenu = nombre => {
      const n = String(nombre || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const k = /kitty|gatit|gato|cat/.test(n) ? "gato" : /snoopy|perr|dog/.test(n) ? "perro" : /obakenu|fantasma|ghost/.test(n) ? "fantasma"
        : /bts|music|kpop|k-pop/.test(n) ? "musica" : /sanrio|estrella|novedad/.test(n) ? "estrella" : /mesa/.test(n) ? "dado" : /juego|kawaii|game/.test(n) ? "juego"
        : /papel|cuaderno|libreta/.test(n) ? "cuaderno" : /lapic|boligraf|pluma/.test(n) ? "lapiz" : /beauty|belleza|maquill|labial/.test(n) ? "belleza"
        : /happy|box|regalo|sorpresa/.test(n) ? "regalo" : /accesor|lazo|mon|joya/.test(n) ? "lazo" : /peluch|oso|muñec/.test(n) ? "oso" : "corazon";
      return `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
    };
    const d = document.createElement("div"); d.className = "menu-drop";
    d.innerHTML = `<button type="button" class="menu-tienda" aria-expanded="false">Tienda <span>▾</span></button>
      <div class="mega${SC ? "" : " sin-promo"}">
        ${pers.length ? `<div class="mega-col"><h4>Por personaje</h4>${pers.map(c => `<a href="#/catalogo/${c.id}"><i>${iconoMenu(c.nombre)}</i>${esc(c.nombre)}</a>`).join("")}</div>` : ""}
        <div class="mega-col"><h4>Por categoría</h4>${(categ.length ? categ : CATS).map(c => `<a href="#/catalogo/${c.id}"><i>${iconoMenu(c.nombre)}</i>${esc(c.nombre)}</a>`).join("")}</div>
        <div class="mega-pie"><a href="#/novedades">Novedades →</a><a href="#/todo">Ver todo →</a></div>
        ${SC ? `<a class="mega-promo" href="#/scoops">${(SC.opciones || []).find(o => o.imagen) ? `<img src="${esc(SC.opciones.find(o => o.imagen).imagen)}" alt="">` : ""}<span>Arma tu Scoop</span><small>Armar ahora</small></a>` : ""}
      </div>`;
    cat.replaceWith(d);
    const b = d.querySelector(".menu-tienda");
    b.onclick = e => { e.stopPropagation(); const a = d.classList.toggle("abierto"); b.setAttribute("aria-expanded", a); };
    d.querySelector(".mega").addEventListener("click", e => { if (e.target.closest("a")) d.classList.remove("abierto"); });
    document.addEventListener("click", e => { if (!d.contains(e.target)) d.classList.remove("abierto"); });
  })();

  // ---------- Cintas de texto en movimiento ----------
  const CINTA = (Array.isArray(T.cinta) && T.cinta.filter(Boolean).length ? T.cinta : String(T.franja || "").split("·")).map(x => x.trim()).filter(Boolean);
  const cinta = (clase = "") => CINTA.length ? `<div class="cinta ${clase}" aria-label="${esc(CINTA.join(" · "))}"><div class="cinta-pista">${
    Array(2).fill(`<span class="cinta-grupo">${Array(3).fill(CINTA.map(x => `<span>${esc(x)}</span><i>✦</i>`).join("")).join("")}</span>`).join("")}</div></div>` : "";

  // ---------- TikTok ----------
  const ttUser = (T.tiktok || "").replace(/\/+$/, "").split("/").pop().replace(/^@/, "");
  const ttVideos = (T.tiktokVideos || []).map(u => (String(u).match(/video\/(\d+)/) || String(u).match(/^(\d{10,})$/) || [])[1]).filter(Boolean).slice(0, 6);
  const seccionTikTok = () => !ttUser ? "" : `<section class="seccion tiktok">
      <div class="tk-cab"><h2>¡Míranos en TikTok!</h2><p>Unboxings, scoops y novedades todas las semanas</p></div>
      ${ttVideos.length ? `<div class="tk-grid">${ttVideos.map((id, i) => `<a class="tk-card" data-id="${id}" href="https://www.tiktok.com/@${esc(ttUser)}/video/${id}" target="_blank" rel="noopener" aria-label="Ver video ${i + 1} en TikTok"><span class="tk-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span></a>`).join("")}</div>`
        : `<a class="tk-perfil-card" href="https://www.tiktok.com/@${esc(ttUser)}" target="_blank" rel="noopener"><img src="cani-charla.webp" alt=""><div><b>@${esc(ttUser)}</b><span>Mira cómo armamos los scoops y todas las novedades</span></div><span class="tk-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span></a>`}
      <div style="text-align:center;margin-top:20px"><a class="btn btn-tk" href="https://www.tiktok.com/@${esc(ttUser)}" target="_blank" rel="noopener">Seguir a @${esc(ttUser)} en TikTok</a></div>
    </section>`;
  { const bt = $("#btn-tiktok"); if (bt && ttUser) { bt.href = `https://www.tiktok.com/@${ttUser}`; bt.hidden = false; }
    const bi = $("#btn-insta"); if (bi && T.instagram) { bi.href = T.instagram; bi.hidden = false; }
    const ps = document.querySelector(".pie-scoops"); if (ps && SC) ps.hidden = false; }
  // Miniaturas de los videos (si TikTok no responde, queda la tarjeta rosa con el botón de play)
  const cargarTikTok = () => document.querySelectorAll(".tk-card[data-id]").forEach(a => {
    fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(a.href)}`).then(r => r.ok ? r.json() : null).then(d => { if (d && d.thumbnail_url) { a.style.backgroundImage = `url("${d.thumbnail_url}")`; a.classList.add("con-foto"); } }).catch(() => {});
  });

  // ---------- Quiz "¿Qué personaje eres?" ----------
  const QUIZ = {
    preguntas: [
      { p: "¿Cuál es tu plan ideal de fin de semana?", r: [["Pijamada con mis amigas 💕", "my-melody"], ["Algo misterioso y un poco rebelde 🖤", "kuromi"], ["Dormir hasta tarde y comer postrecitos 🍮", "pompompurin"], ["Salir a pasear y jugar al aire libre ⚽", "pochacco"], ["Un cafecito tranquilo mirando las nubes ☁️", "cinnamoroll"], ["Organizar una fiesta de té perfecta 🎀", "hello-kitty"]] },
      { p: "Elige un snack:", r: [["Pastel de fresa 🍓", "my-melody"], ["Chocolate amargo 🍫", "kuromi"], ["Flan con caramelo 🍮", "pompompurin"], ["Helado de banana 🍌", "pochacco"], ["Rollo de canela 🥐", "cinnamoroll"], ["Galletas de mantequilla 🍪", "hello-kitty"]] },
      { p: "¿Qué no puede faltar en tu mochila?", r: [["Un labial rosadito 💄", "my-melody"], ["Stickers de calaveritas 💀", "kuromi"], ["Una almohadita para siestas 😴", "pompompurin"], ["Mis audífonos para bailar 🎧", "pochacco"], ["Una libreta para soñar ✨", "cinnamoroll"], ["Mi agenda súper organizada 📒", "hello-kitty"]] }
    ],
    res: {
      "my-melody": ["My Melody", "🐰", "Dulce, amable y siempre con una sonrisa. Tus amigas saben que pueden contar contigo para todo. 💗"],
      "kuromi": ["Kuromi", "🖤", "Un poquito traviesa, súper auténtica y con un corazón enorme escondido bajo tu estilo único. 💜"],
      "pompompurin": ["Pompompurin", "🍮", "Relajada, tierna y amante de las cosas simples (y de los snacks). ¡La mejor compañía! 💛"],
      "pochacco": ["Pochacco", "⚽", "Llena de energía, curiosa y siempre lista para una aventura nueva. 🖤🤍"],
      "cinnamoroll": ["Cinnamoroll", "☁️", "Soñadora, tranquila y un poquito tímida, pero todos aman tu buena vibra. 💙"],
      "hello-kitty": ["Hello Kitty", "🎀", "Clásica, cariñosa y la amiga que siempre recuerda los cumpleaños. ¡Un ícono! ❤️"]
    }
  };
  function abrirQuiz(forzar) {
    if (!T.quiz || T.quiz.activo === false) { if (!forzar) return; }
    let paso = 0; const votos = {};
    const cap = document.createElement("div"); cap.className = "quiz-velo";
    const cerrar = () => { cap.classList.remove("ver"); setTimeout(() => cap.remove(), 250); try { localStorage.setItem("quiz-visto", "1"); } catch (e) {} };
    const pintar = () => {
      const caja = cap.querySelector(".quiz-caja");
      if (paso < 0) {
        caja.innerHTML = `<button class="quiz-x" aria-label="Cerrar">✕</button>
          <div class="quiz-emo">${T.logo ? `<img src="${esc(T.logo)}" alt="" style="height:70px;margin:0 auto">` : ""}</div><h2>${esc((T.quiz && T.quiz.titulo) || "¿Qué personaje kawaii eres?")}</h2>
          <p>Responde 3 preguntitas y descubre tu personaje… ¡y sus productos! ✨</p>
          <button class="btn quiz-go">¡Vamos! 👀</button><button class="quiz-no">Ahora no</button>`;
      } else if (paso < QUIZ.preguntas.length) {
        const q = QUIZ.preguntas[paso];
        caja.innerHTML = `<button class="quiz-x" aria-label="Cerrar">✕</button>
          <div class="quiz-prog">${QUIZ.preguntas.map((_, i) => `<i class="${i <= paso ? "on" : ""}"></i>`).join("")}</div>
          <h2>${esc(q.p)}</h2><div class="quiz-ops">${q.r.map(([t, k]) => `<button data-k="${k}">${esc(t)}</button>`).join("")}</div>`;
      } else {
        const gana = Object.entries(votos).sort((a, b) => b[1] - a[1])[0][0];
        const [nom, emo, txt] = QUIZ.res[gana], c = CATS.find(x => x.id === gana) || CATS.find(x => x.id === "sanrio");
        caja.innerHTML = `<button class="quiz-x" aria-label="Cerrar">✕</button>
          <div class="quiz-res">${c && c.imagen ? `<img src="${esc(c.imagen)}" alt="">` : `<span class="circ-letra">${esc(inicial(nom))}</span>`}</div>
          <p class="quiz-eres">Tu personaje es…</p><h2>¡${esc(nom)}! ${emo}</h2><p>${esc(txt)}</p>
          ${c ? `<a class="btn" href="#/catalogo/${c.id}" data-cerrar>Ver productos de ${esc(nom)}</a>` : `<a class="btn" href="#/catalogo" data-cerrar>Ver la tienda</a>`}
          <button class="quiz-no" data-otra>Hacerlo otra vez</button>`;
      }
    };
    cap.innerHTML = `<div class="quiz-caja" role="dialog" aria-modal="true"></div>`;
    document.body.appendChild(cap); paso = -1; pintar(); requestAnimationFrame(() => cap.classList.add("ver"));
    cap.addEventListener("click", e => {
      const b = e.target.closest("button,a");
      if (e.target === cap || (b && (b.classList.contains("quiz-x") || (b.classList.contains("quiz-no") && !b.dataset.otra)))) return cerrar();
      if (!b) return;
      if (b.classList.contains("quiz-go")) { paso = 0; pintar(); }
      else if (b.dataset.k) { votos[b.dataset.k] = (votos[b.dataset.k] || 0) + 1 + (paso === 0 ? 0.1 : 0); paso++; pintar(); }
      else if (b.dataset.otra) { paso = 0; for (const k in votos) delete votos[k]; pintar(); }
      else if (b.dataset.cerrar !== undefined) cerrar();
    });
  }
  window.abrirQuiz = abrirQuiz;

  const COLOR_HEX = { rosa: "#f7a1c4", lila: "#c9a7f0", celeste: "#9fd4f5", verde: "#9fe0b4", "verde menta": "#a8ecd0", amarillo: "#ffe27a",
    blanco: "#ffffff", negro: "#2b2b2b", naranja: "#ffb27a", rojo: "#f26b6b", morado: "#a77bdb", azul: "#7fa8f0",
    pastel: "linear-gradient(135deg,#f7a1c4,#c9a7f0,#9fd4f5)", multicolor: "linear-gradient(135deg,#f26b6b,#ffe27a,#9fe0b4,#9fd4f5,#c9a7f0)" };
  const hexDe = c => COLOR_HEX[(c || "").toLowerCase().trim()] || "#f9dbe4";
  // Fuentes "escritas a mano" para la carta impresa
  const FUENTES_CARTA = { "Caveat": 1.25, "Patrick Hand": 1, "Gochi Hand": 1, "Indie Flower": 1, "Mali": .88, "Dancing Script": 1.22 };
  function cargarFuenteCarta(f) {
    if (document.querySelector(`link[data-carta="${f}"]`)) return;
    const l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.carta = f;
    l.href = `https://fonts.googleapis.com/css2?family=${f.replace(/ /g, "+")}${/Caveat|Mali|Dancing/.test(f) ? ":wght@400;600" : ""}&display=swap`;
    document.head.appendChild(l);
  }
  const cartaHTML = (txt, f) => `<div class="carta-prev" style="--fc:'${f}';--fz:${FUENTES_CARTA[f] || 1}"><img src="carta-marco.webp" alt=""><div class="carta-txt">${esc(txt) || '<span class="carta-ph">Aquí aparecerá tu mensaje…</span>'}</div></div>`;

  // Comunicado de entregas (editable en Mi tienda → Entregas)
  const AVISO_ENT_DEF = "La entrega es de 2 a 3 días una vez confirmado el pago de tu pedido.\nLos miércoles y sábados realizamos envíos a otros departamentos y provincias.";
  // En el carrito (productos de la tienda) la entrega se coordina por WhatsApp; los 2-3 días son solo para Scoops
  const AVISO_CARRITO_DEF = "La entrega de tu pedido la coordinamos contigo por WhatsApp.\nLos miércoles y sábados realizamos envíos a otros departamentos y provincias.";
  const avisoEntrega = (txt) => { const t = String(txt || T.avisoEntrega || AVISO_ENT_DEF).trim(); return t ? `<div class="aviso-ent" role="note"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.7"/><circle cx="17" cy="17.5" r="1.7"/></svg><div><b>Importante</b>${t.split("\n").filter(x => x.trim()).map(x => `<p>${esc(x)}</p>`).join("")}</div></div>` : ""; };

  function scoops() {
    if (!SC) { app.innerHTML = `<section class="seccion"><h2>Scoops</h2><p class="texto">Muy pronto 💕</p></section>`; return; }
    const ops = (SC.opciones || []).filter(o => o.nombre && +o.precio > 0);
    const CAJAS = (Array.isArray(SC.cajas) && SC.cajas.filter(c => c && c.nombre).length ? SC.cajas.filter(c => c && c.nombre)
      : [{ nombre: "Caja blanca", precio: 0, detalle: "Sin costo adicional", imagen: "" }, { nombre: "Caja especial", precio: 5, detalle: "", imagen: "" }]);
    const st = { op: null, cant: 1, colores: [], personajes: [], video: false, archivo: null, caja: 0, carta: false, cartaT: { abrio: 0, primera: 0, ultima: 0 } };   // cartaT: para medir cuánto tardan en escribir su carta
    const minC = +SC.minColores || 2, minP = +SC.minPersonajes || 2, pv = +SC.precioVideo || 0;
    const pc = SC.precioCarta === undefined || SC.precioCarta === "" ? 4 : +SC.precioCarta || 0, cartaOn = SC.carta !== false;
    const fuenteCarta = FUENTES_CARTA[SC.fuenteCarta] ? SC.fuenteCarta : "Caveat";
    if (cartaOn) cargarFuenteCarta(fuenteCarta);
    const ENT = (T.entregas || []).filter(Boolean);
    app.innerHTML = `<div class="sc-wrap">
      <section class="sc-hero">
        <h1>${esc(SC.titulo || "Arma tu Scoop")}</h1>
        <p>${esc(SC.intro || "Elige tu scoop, tus colores y personajes favoritos, ¡y nosotras lo armamos para ti!")}</p>
      </section>
      <form id="sc-form" class="sc-form" novalidate>
        <section class="sc-paso scp-info-paso"><div class="sc-num">0</div><div class="sc-cont">
          <div class="scp-info scp-cuchara scp-garra">
            <div class="gar-tit"><span class="gar-t1">Cani Scoops</span><span class="gar-t2">¿de qué trata?</span></div>
            <div class="gar-mov"><div class="gar-bal"><i class="gar-cable" aria-hidden="true"></i><img class="gar-img" src="garra-scoops.webp" alt="Una garra de máquina de peluches sostiene un neceser kawaii" width="560" height="714" fetchpriority="high"></div></div>
            <p>Sacamos piedritas de nuestra taza al azar, y cada piedrita que sale es un producto sorpresa que va directo a tu caja.</p>
          </div>
        </div></section>

        <section class="sc-paso"><div class="sc-num">1</div><div class="sc-cont">
          <h2>Elige tu scoop</h2>
          <div class="maq-wrap">
            <div class="maq-esc"><img class="maq-img" src="maquina-chicles.webp" alt="Máquina de chicles rosa de Cani Shop" width="600" height="912"><i class="maq-cae bola"></i></div>
            <div class="maq-sombra"></div>
            <div class="maq-ops">${ops.map((o, i) => `<button type="button" class="maq-op" data-i="${i}"><span class="bola mb${i % 6}">${/^\d/.test(o.nombre) ? o.nombre.match(/^\d+/)[0] : "✦"}</span><span class="maq-tx"><b>${esc(o.nombre)}</b><em>${bs(+o.precio)}</em>${o.detalle ? `<small>${esc(o.detalle.replace(/\s*\(.*$/, ""))}</small>` : ""}</span></button>`).join("")}</div>
          </div>
          <div class="sc-ops" hidden>${ops.map((o, i) => `<label class="sc-op">
            <input type="radio" name="op" value="${i}">
            <span class="sc-op-in">${o.imagen ? `<img src="${esc(o.imagen)}" alt="">` : `<span class="sc-op-emoji circ-letra">${esc(inicial(o.nombre))}</span>`}
              <b>${esc(o.nombre)}</b><em>${bs(+o.precio)}</em>${o.detalle ? `<small>${esc(o.detalle)}</small>` : ""}</span></label>`).join("")}</div>
          <div id="sc-contenido"></div>
        </div></section>

        <section class="sc-paso"><div class="sc-num">2</div><div class="sc-cont">
          <h2>Colores de preferencia <small>(elige mínimo ${minC})</small></h2>
          <div class="sc-chips" data-grupo="colores">${(SC.colores || []).map(c => `<button type="button" class="sc-chip" data-v="${esc(c)}"><i style="background:${hexDe(c)}"></i>${esc(c)}</button>`).join("")}</div>
        </div></section>

        <section class="sc-paso"><div class="sc-num">3</div><div class="sc-cont">
          <h2>Personajes de preferencia <small>(elige mínimo ${minP})</small></h2>
          <div class="sc-chips" data-grupo="personajes">${(SC.personajes || []).map(c => `<button type="button" class="sc-chip" data-v="${esc(c)}">${esc(c)}</button>`).join("")}</div>
        </div></section>

        <section class="sc-paso"><div class="sc-num">4</div><div class="sc-cont">
          <h2>Escoge tu caja</h2>
          <div class="sc-cajas">${CAJAS.map((c, i) => `<label class="sc-caja">
            <input type="radio" name="caja" value="${i}" ${i === 0 ? "checked" : ""}>
            <span class="sc-caja-in">${c.imagen ? `<img src="${esc(c.imagen)}" alt="">` : `<span class="sc-caja-ph"><svg viewBox="0 0 48 48"><path d="M7 20h34v22H7z"/><path d="M5 13h38v7H5z"/><path d="M24 13v29"/></svg></span>`}
              <b>${esc(c.nombre)}</b><em>${+c.precio > 0 ? `+${bs(+c.precio)}` : "Sin costo adicional"}</em>${c.detalle && +c.precio > 0 ? `<small>${esc(c.detalle)}</small>` : ""}</span></label>`).join("")}</div>
        </div></section>

        <section class="sc-paso"><div class="sc-num">5</div><div class="sc-cont">
          <h2>Video de tu Scoop</h2>
          ${pv ? `<label class="sc-video"><input type="checkbox" id="sc-video"><span><b>¡Sí, quiero el video! +${bs(pv)}</b><small>Grabamos cómo armamos tu scoop y te etiquetamos en TikTok</small></span></label>` : ""}
          <div class="form"><input name="tiktok" placeholder="Tu usuario de TikTok (para etiquetarte) — ej: @tuusuario"></div>
        </div></section>

        ${cartaOn ? `<section class="sc-paso"><div class="sc-num">6</div><div class="sc-cont">
          <h2>Carta personalizada</h2>
          <label class="sc-video"><input type="checkbox" id="sc-carta"><span><b>¡Sí, quiero una carta! ${pc ? `+${bs(pc)}` : "Sin costo"}</b><small>Escribe tu mensaje y lo <b>imprimimos</b> en esta cartita para ponerlo dentro de tu Scoop</small></span></label>
          <div class="carta-box" id="carta-box" hidden>
            <div id="carta-vista">${cartaHTML("", fuenteCarta)}</div>
            <div class="form"><textarea name="carta" id="carta-txt" rows="4" maxlength="280" placeholder="Ej: Para Sofi: ¡Feliz cumple! Espero que te encante. Con cariño, Laura"></textarea></div>
            <p class="carta-nota"><span id="carta-cuenta">0</span>/280 · Así se verá tu carta <b>impresa</b>. Revisa bien lo que escribes: la imprimimos tal cual.</p>
          </div>
        </div></section>` : ""}

        <section class="sc-paso"><div class="sc-num">${cartaOn ? 7 : 6}</div><div class="sc-cont">
          <h2>Tus datos</h2>
          <div class="form sc-datos">
            <input name="nombre" placeholder="Tu nombre (quien hace el pedido)" required>
            <label class="sc-para"><input type="checkbox" id="sc-para-mi" checked> El scoop es para mí</label>
            <input name="recibe" placeholder="Nombre de quien recibe la caja" autocomplete="off" maxlength="80" hidden>
            <input name="telefono" type="tel" inputmode="tel" placeholder="Tu WhatsApp (ej: 71234567)" required>
            ${ENT.length ? `<select name="entrega" required><option value="" disabled selected>¿Cómo quieres recibirlo?</option>${ENT.map(x => `<option>${esc(x)}</option>`).join("")}</select>` : ""}
            ${envioHTML()}
            <input name="ciudad" placeholder="Ciudad" required>
            <input name="direccion" placeholder="Dirección de entrega" data-req="1" required>
            <div class="ubi">
              <button type="button" class="ubi-btn" id="sc-ubi-btn">📍 Usar mi ubicación actual</button>
              <input name="ubicacion" type="url" inputmode="url" placeholder="o pega el link de Google Maps (opcional)" autocomplete="off">
              <small class="ubi-msg" id="sc-ubi-msg">Así el repartidor llega directo a tu puerta.</small>
            </div>
          </div>
        </div></section>

        <section class="sc-paso"><div class="sc-num">${cartaOn ? 8 : 7}</div><div class="sc-cont">
          <h2>Pago por QR</h2>
          <div class="sc-pago">
            <div>
              <div class="sc-total"><span>Total a pagar</span><b id="sc-total">—</b></div>
              <p class="nota">Cuando envíes tu pedido se abre WhatsApp: pídenos ahí tu <b>QR de pago</b> y te lo mandamos al toque. Tu Scoop se arma una vez confirmado el pago.</p>
            </div>
          </div>
        </div></section>

        ${avisoEntrega()}
        <p class="sc-aviso">${esc(SC.nota || "Haremos todo lo posible para que tu Scoop incluya los colores y personajes que elegiste, siempre sujeto a disponibilidad.")}</p>
        <div class="sc-enviar"><div><small>Total</small><b id="sc-total2">—</b></div><button class="btn btn-wa" type="submit" id="sc-btn">Enviar mi pedido</button></div>
      </form></div>`;

    const F = $("#sc-form");
    const total = () => st.op === null ? 0 : (+ops[st.op].precio) + (st.video ? pv : 0) + (+(CAJAS[st.caja] || {}).precio || 0) + (st.carta ? pc : 0);
    const pintarTotal = () => { const t = st.op === null ? "—" : bs(total()); $("#sc-total").textContent = $("#sc-total2").textContent = t; };
    F.addEventListener("input", e => {
      if (e.target.id !== "carta-txt") return;
      const t = e.target.value;
      { const ahora = Date.now(); if (!st.cartaT.primera) st.cartaT.primera = ahora; st.cartaT.ultima = ahora; }
      $("#carta-cuenta").textContent = t.length;
      $("#carta-vista .carta-txt").innerHTML = esc(t) || '<span class="carta-ph">Aquí aparecerá tu mensaje…</span>';
      ajustarCarta();
    });
    const ajustarCarta = () => { const el = $("#carta-vista .carta-txt"); if (!el) return; el.style.setProperty("--k", 1); let k = 1; while (el.scrollHeight > el.clientHeight + 1 && k > .5) { k -= .05; el.style.setProperty("--k", k); } };
    F.addEventListener("change", e => {
      if (e.target.name === "op") {
        st.op = +e.target.value;
        const o = ops[st.op];
        $("#sc-contenido").innerHTML = o.contenido ? `<div class="sc-incluye"><b>Incluye:</b><ul>${o.contenido.split("\n").filter(Boolean).map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "";
      }
      if (e.target.name === "caja") st.caja = +e.target.value;
      if (e.target.id === "sc-video") st.video = e.target.checked;
      if (e.target.id === "sc-carta") { st.carta = e.target.checked; $("#carta-box").hidden = !st.carta; if (st.carta && !st.cartaT.abrio) st.cartaT.abrio = Date.now(); if (st.carta) setTimeout(() => $("#carta-txt").focus(), 50); }
      if (e.target.name === "entrega") ajustarEntrega(F);
      pintarTotal();
    });
    // Máquina de chicles: cada bolita elige una opción (por debajo se marca el mismo radio de siempre)
    let maqOcup = false;
    const pintaMaq = () => F.querySelectorAll(".maq-op").forEach(b => b.classList.toggle("on", +b.dataset.i === st.op));
    pintaMaq();
    F.addEventListener("click", e => {
      const b = e.target.closest(".maq-op"); if (!b || maqOcup) return;
      const i = +b.dataset.i; if (st.op === i) return;
      const radio = F.querySelector(`[name=op][value="${i}"]`); if (!radio) return;
      const quieto = matchMedia("(prefers-reduced-motion:reduce)").matches;
      radio.click();
      if (quieto) return pintaMaq();
      maqOcup = true;
      const m = F.querySelector(".maq-img"), c = F.querySelector(".maq-cae");
      F.querySelectorAll(".maq-op").forEach(x => x.classList.toggle("on", x === b));
      m.classList.remove("tiembla"); c.className = `maq-cae bola mb${i % 6}`; void m.offsetWidth; m.classList.add("tiembla");
      setTimeout(() => c.classList.add("va"), 350);
      setTimeout(() => { pintaMaq(); maqOcup = false; }, 1300);
    });
    F.addEventListener("click", e => {
      const b = e.target.closest(".sc-chip"); if (!b) return;
      const arr = st[b.parentElement.dataset.grupo], v = b.dataset.v, i = arr.indexOf(v);
      i >= 0 ? arr.splice(i, 1) : arr.push(v); b.classList.toggle("on", i < 0);
    });
    const ir = sel => F.querySelector(sel).scrollIntoView({ behavior: "smooth", block: "center" });
    F.addEventListener("click", e => {
      if (e.target.id !== "sc-ubi-btn") return;
      const msg = F.querySelector("#sc-ubi-msg"), inp = F.querySelector("[name=ubicacion]");
      if (!navigator.geolocation) { msg.textContent = "Tu celular no permite obtener la ubicación. Pega el link de Google Maps."; return; }
      msg.textContent = "Buscando tu ubicación… (acepta el permiso)";
      navigator.geolocation.getCurrentPosition(
        pos => { inp.value = `https://www.google.com/maps?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`; msg.textContent = "✔ Ubicación agregada. Revisa que la dirección de arriba esté bien."; },
        () => { msg.textContent = "No pude obtener tu ubicación. Abre Google Maps, comparte tu ubicación y pega el link aquí."; },
        { enableHighAccuracy: true, timeout: 12000 });
    });
    F.addEventListener("change", e => {
      if (e.target.id !== "sc-para-mi") return;
      const r = F.querySelector("[name=recibe]"); r.hidden = e.target.checked; r.required = !e.target.checked;
      if (e.target.checked) r.value = ""; else r.focus();
    });
    F.addEventListener("submit", async e => {
      e.preventDefault();
      if (st.op === null) { toast("Elige tu scoop"); return ir(".maq-wrap"); }
      if (st.colores.length < minC) { toast(`Elige mínimo ${minC} colores`); return ir("[data-grupo=colores]"); }
      if (st.personajes.length < minP) { toast(`Elige mínimo ${minP} personajes`); return ir("[data-grupo=personajes]"); }
      if (st.carta && !($("#carta-txt").value || "").trim()) { toast("Escribe el mensaje de tu carta"); return ir("#carta-txt"); }
      if (!F.reportValidity()) return;
      const f = new FormData(F), btn = $("#sc-btn"); btn.disabled = true; btn.textContent = "Enviando…";
      const recibe = F.querySelector("#sc-para-mi").checked ? "" : (f.get("recibe") || "").trim();
      const ubi = (f.get("ubicacion") || "").trim();
      const ventana = window.open("", "_blank");
      const base = SB.url ? SB.url.replace(/\/$/, "") : "", H = { apikey: SB.key, Authorization: `Bearer ${SB.key}` };
      let comp = null, numero = null; const envio = datosEnvio(f);
      try {
        if (base) {
          const r = await fetch(`${base}/rest/v1/rpc/crear_pedido`, { method: "POST", headers: { ...H, "Content-Type": "application/json" },
            body: JSON.stringify({ p: { cliente: f.get("nombre"), telefono: f.get("telefono"), ciudad: envio.ciudad, direccion: envio.direccion + (ubi ? ` · Mapa: ${ubi}` : ""),
              entrega: f.get("entrega") || "", comprobante: comp,
              scoop: { opcion: ops[st.op].nombre, cant: 1, caja: (CAJAS[st.caja] || {}).nombre || "", video: st.video, colores: st.colores, personajes: st.personajes, tiktok: f.get("tiktok") || "", recibe,
                carta: st.carta, carta_texto: st.carta ? (f.get("carta") || "").trim() : "" } } }) });
          if (r.ok) numero = await r.json();
          // Medir cuánto tardó en escribir la carta (segundos). No frena el pedido si falla.
          if (numero && st.carta && st.cartaT.primera && (f.get("carta") || "").trim()) {
            const T = st.cartaT, tot = Math.round((Date.now() - T.abrio) / 1000), esc2 = Math.round((T.ultima - T.primera) / 1000);
            fetch(`${base}/rest/v1/rpc/guardar_tiempo_carta`, { method: "POST", headers: { ...H, "Content-Type": "application/json" },
              body: JSON.stringify({ num: numero, seg_total: Math.min(Math.max(tot, 0), 7200), seg_escribir: Math.min(Math.max(esc2, 0), 7200) }) }).catch(() => {});
          }
        }
      } catch (err) { console.warn(err); }
      const vale = await lineaVale(f.get("telefono"));
      const o = ops[st.op];
      const caja = CAJAS[st.caja] || {}, tk = (f.get("tiktok") || "").trim();
      const msg = ["🌸 *NUEVO PEDIDO · LUCKY SCOOP* 🌸", numero ? `Pedido #${numero}` : null, "",
        "👤 *Mis datos*", `Nombre: ${f.get("nombre")}`, recibe ? `🎁 El scoop es para: ${recibe}` : null, `WhatsApp: ${f.get("telefono")}`, tk ? `TikTok: ${tk.startsWith("@") ? tk : "@" + tk}` : null, "",
        "🛍️ *Mi Scoop*", `• ${o.nombre} — ${bs(+o.precio)}`,
        `• ${caja.nombre || "Caja blanca"} — ${+caja.precio > 0 ? bs(+caja.precio) : "sin costo"}`,
        st.video ? `• Video del armado — ${bs(pv)}` : null,
        st.carta ? `• Carta personalizada impresa — ${pc ? bs(pc) : "sin costo"}` : null, "",
        st.carta ? "💌 *Mi carta*" : null, st.carta ? `"${(f.get("carta") || "").trim()}"` : null, st.carta ? "" : null,
        "🎨 *Mis preferencias*", `Colores: ${st.colores.join(", ")}`, `Personajes: ${st.personajes.join(", ")}`, "",
        "🚚 *Entrega*", ...envio.lineas, ubi ? `📍 Ubicación: ${ubi}` : null, "",
        `💰 *TOTAL: ${bs(total())}*`, vale ? vale : null, "",
        "¿Me envían el QR para realizar el pago? ¡Gracias! 💕"].filter(x => x !== null).join("\n");
      const url = waURL(msg);
      if (ventana && !ventana.closed) ventana.location.href = url; else location.href = url;
      btn.disabled = false; btn.textContent = "Enviar mi pedido";
      if (numero) { app.innerHTML = `<section class="seccion sc-gracias"><div class="banner">
          ${o.imagen ? `<img src="${esc(o.imagen)}" alt="" style="width:180px;margin:0 auto 10px">` : ""}
          <h2>¡Recibimos tu Scoop!</h2><p>Tu pedido es el <b>#${numero}</b>. Pídenos tu QR de pago por WhatsApp. Te escribimos pronto para coordinar la entrega.</p>
          <a class="btn" href="#/">Volver a la tienda</a></div></section>`; window.scrollTo(0, 0); }
    });
    pintarTotal();

    // ---- Paso a paso estilo app (inspirado en Duolingo): Cani habla, botones con relieve, ánimo al avanzar ----
    const pasos = [...F.querySelectorAll(".sc-paso")], N = pasos.length, extras = [...F.querySelectorAll(".aviso-ent, .sc-aviso")];
    let paso = 0, ocupado = false;
    const ESTRELLA = "estrella-rosa.svg";
    const ICO_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    const frase = p => p.querySelector(".scp-info") ? "¡Hola! Soy Cani. Así funciona un Lucky Scoop:"
      : p.querySelector("[name=op]") ? "¿Qué scoop quieres hoy?"
      : p.querySelector("[data-grupo=colores]") ? `¿Qué colores te gustan más? Elige al menos ${minC}.`
      : p.querySelector("[data-grupo=personajes]") ? `¡Ahora tus personajes favoritos! Elige al menos ${minP}.`
      : p.querySelector("[name=caja]") ? "¿En qué cajita te lo enviamos?"
      : p.querySelector("[name=tiktok]") ? "¿Grabamos cómo armamos tu Scoop? Te etiquetamos en TikTok."
      : p.querySelector("#sc-carta") ? "Escribe un mensajito y lo imprimimos sin costo."
      : p.querySelector("[name=nombre]") ? "¡Casi listo! ¿A quién se lo enviamos?"
      : "¡Tu Scoop está listo! Envíanos tu pedido y te pasamos el QR por WhatsApp.";
    const ANIMOS = [["¡Qué lindo!", "Cani aprueba tu elección"], ["¡Buena elección!", "Vas súper bien"], ["¡Me encanta!", "Tu Scoop va quedando precioso"], ["¡Perfecto!", "Sigamos"], ["¡Genial!", "Ya casi terminamos"], ["¡Listo!", "Solo un pasito más"]];
    // Avisos finales en una sola tarjeta ordenada (entrega + disponibilidad)
    {
      const ent = F.querySelector(".aviso-ent"), dis = F.querySelector(".sc-aviso");
      const pn = pasos[N - 1].querySelector(".sc-pago .nota"), pagoNota = pn ? pn.innerHTML : ""; pn && pn.remove();
      const lineas = ent ? [...ent.querySelectorAll("p")].map(x => x.textContent) : [], nota = dis ? dis.textContent.trim() : "";
      if (pagoNota || lineas.length || nota) pasos[N - 1].querySelector(".sc-cont").insertAdjacentHTML("beforeend", `<div class="scd-notas">
        <b class="scd-notas-tit">Antes de enviar</b>
        ${pagoNota ? `<div class="scd-nota"><span class="scd-nota-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/></svg></span><div><b>Pago</b><p>${pagoNota}</p></div></div>` : ""}
        ${lineas.length ? `<div class="scd-nota"><span class="scd-nota-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.7"/><circle cx="17" cy="17.5" r="1.7"/></svg></span><div><b>Entrega</b>${lineas.map(x => `<p>${esc(x)}</p>`).join("")}</div></div>` : ""}
        ${nota ? `<div class="scd-nota"><span class="scd-nota-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></span><div><b>Tu selección</b><p>${esc(nota)}</p></div></div>` : ""}
      </div>`);
      ent && ent.remove(); dis && dis.remove(); extras.length = 0;
    }
    // Video y carta: dos tarjetas para elegir (Sí / No) en vez de una casilla
    const elegido = {};
    const NO_TXT = { video: "Prefiero la sorpresa sin video", carta: "Prefiero que vaya sin carta" };
    const NO_ANIMO = { video: ["¡Está súper!", "Igual lo armamos con mucho amor"], carta: ["¡Está súper!", "Tu Scoop va igual de lindo"] };
    [["video", "#sc-video"], ["carta", "#sc-carta"]].forEach(([k, sel]) => {
      const cb = F.querySelector(sel); if (!cb) return;
      const lab = cb.closest("label"), si = (lab.querySelector("b") || {}).textContent || "Sí", det = lab.querySelector("small"), precio = (si.match(/\+Bs[\s\d.,]+/) || [""])[0].trim();
      lab.hidden = true;
      lab.insertAdjacentHTML("afterend", `<div class="scd-sino" data-k="${k}">
        <button type="button" class="scd-op" data-v="1"><span class="scd-op-tx"><b>${esc(si.replace(precio, "").trim())}</b>${det ? `<small>${det.innerHTML}</small>` : ""}</span>${precio ? `<em>${esc(precio)}</em>` : ""}<i class="scd-op-chk"></i></button>
        <button type="button" class="scd-op" data-v="0"><span class="scd-op-tx"><b>${NO_TXT[k]}</b></span><i class="scd-op-chk"></i></button></div>`);
      if (k === "video") { const tk = F.querySelector("[name=tiktok]"); if (tk) tk.closest(".form").hidden = true; }
    });
    F.addEventListener("click", e => {
      const b = e.target.closest(".scd-op"); if (!b) return;
      const g = b.parentElement, k = g.dataset.k, si = b.dataset.v === "1";
      elegido[k] = si;
      g.querySelectorAll(".scd-op").forEach(x => x.classList.toggle("sel", x === b));
      b.classList.remove("pum"); void b.offsetWidth; b.classList.add("pum");
      const cb = F.querySelector(k === "video" ? "#sc-video" : "#sc-carta");
      if (cb.checked !== si) { cb.checked = si; cb.dispatchEvent(new Event("change", { bubbles: true })); }
      if (k === "video") { const tk = F.querySelector("[name=tiktok]"); if (tk) tk.closest(".form").hidden = !si; }
      const globo = g.closest(".sc-paso").querySelector(".scd-globo");
      if (globo) globo.textContent = si ? (k === "video" ? "¡Genial! Grabaremos cómo armamos tu Scoop." : "¡Qué lindo! Escribe tu mensaje aquí abajo.") : "¡Está súper! Igual lo armamos con mucho amor.";
    });
    pasos.forEach((p, i) => {
      if (!p.querySelector(".scp-cuchara") && !p.querySelector(".maq-wrap")) p.querySelector("h2").insertAdjacentHTML("afterend", `<div class="scd-charla"><div class="scd-cani" aria-hidden="true"></div><p class="scd-globo">${esc(frase(p))}</p></div>`);
      const g = p.querySelector("[data-grupo]"); if (g) g.insertAdjacentHTML("beforebegin", `<p class="scd-cuenta" data-c="${g.dataset.grupo}"></p>`);
      if (i === N - 1) p.classList.add("scd-final");
    });
    F.parentElement.insertAdjacentHTML("afterbegin", `<div class="scd-top">
      <a class="scd-x" href="#/" aria-label="Salir"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></a>
      <div class="scd-barra"><i id="scd-fill"></i><img class="scd-chispa" id="scd-chispa" src="${ESTRELLA}" alt=""></div>
      <div class="scd-cont"><img src="${ESTRELLA}" alt=""><span id="scd-n">1</span>/${N}</div></div>`);
    const barra = F.querySelector(".sc-enviar");
    barra.innerHTML = `<div class="scd-pie">
      <div class="scd-fb"><span class="scd-fb-ico">${ICO_OK}</span><div><b id="scd-fb-t"></b><span id="scd-fb-s"></span></div></div>
      <div class="scd-fila">
        <button type="button" class="scd-atras" id="sc-atras" aria-label="Paso anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>
        <div class="scd-total"><small>Total</small><b id="sc-total2">—</b></div>
        <button type="button" class="scd-btn" id="sc-seguir"><span>Continuar</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
        <button type="submit" class="scd-btn scd-enviar" id="sc-btn">Enviar mi pedido</button>
      </div></div>`;
    pintarTotal();
    const valido = (k, callado) => {
      const p = pasos[k], no = t => { if (!callado) toast(t); return false; };
      if (p.querySelector("[name=op]") && st.op === null) return no("Elige tu scoop");
      if (p.querySelector("[data-grupo=colores]") && st.colores.length < minC) return no(`Elige mínimo ${minC} colores`);
      if (p.querySelector("[data-grupo=personajes]") && st.personajes.length < minP) return no(`Elige mínimo ${minP} personajes`);
      const sino = p.querySelector(".scd-sino"); if (sino && elegido[sino.dataset.k] === undefined) return no("Elige una opción");
      if (p.querySelector("#sc-carta") && st.carta && !($("#carta-txt").value || "").trim()) { if (!callado) $("#carta-txt").focus(); return no("Escribe el mensaje de tu carta"); }
      for (const el of p.querySelectorAll("input,select,textarea")) if (!el.hidden && !el.closest("[hidden]") && !el.checkValidity()) { if (!callado) el.reportValidity(); return false; }
      return true;
    };
    const estado = () => {
      const ok = valido(paso, true);
      $("#sc-seguir").classList.toggle("apagado", !ok); $("#sc-btn").classList.toggle("apagado", !ok);
      F.querySelectorAll(".scd-cuenta").forEach(c => { const n = st[c.dataset.c].length, m = c.dataset.c === "colores" ? minC : minP; c.innerHTML = `Elegiste <b>${n}</b> de mínimo ${m}`; });
    };
    const fill = $("#scd-fill"), chispa = $("#scd-chispa");
    const ancho = k => k >= N - 1 ? 100 : (k + .25) / N * 100;
    const lluvia = () => {
      const cx = innerWidth / 2, cy = Math.min(220, innerHeight / 3);
      for (let k = 0; k < 18; k++) {
        const e = document.createElement("img"), a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 140;
        e.src = ESTRELLA; e.className = "scd-estrella"; e.alt = "";
        e.style.cssText = `left:${cx - 13}px;top:${cy}px;--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;--r:${Math.random() * 360}deg`;
        document.body.appendChild(e); setTimeout(() => e.remove(), 1200);
      }
    };
    const mostrar = (k, dir = 1, anim = true) => {
      const viejo = pasos[paso]; paso = Math.max(0, Math.min(N - 1, k)); const nuevo = pasos[paso];
      const poner = () => {
        pasos.forEach((p, i) => { p.hidden = i !== paso; p.classList.remove("scd-in-der", "scd-in-izq", "scd-out-izq", "scd-out-der"); });
        extras.forEach(x => x.hidden = paso !== N - 1);
        if (anim) { void nuevo.offsetWidth; nuevo.classList.add(dir > 0 ? "scd-in-der" : "scd-in-izq"); }
        $("#scd-n").textContent = paso + 1;
        fill.style.width = ancho(paso) + "%";
        $("#sc-atras").style.visibility = paso ? "visible" : "hidden";
        { const t = F.querySelector(".scd-total"); if (t) t.style.visibility = paso ? "visible" : "hidden"; const sg = $("#sc-seguir span"); if (sg) sg.textContent = paso ? "Continuar" : "Empezar"; }
        $("#sc-seguir").hidden = paso === N - 1; $("#sc-btn").hidden = paso !== N - 1;
        window.scrollTo(0, 0);
        estado();
        if (anim && paso === N - 1 && dir > 0) lluvia();
      };
      if (anim && viejo !== nuevo) { viejo.classList.add(dir > 0 ? "scd-out-izq" : "scd-out-der"); setTimeout(poner, 200); } else poner();
    };
    const avanzar = () => {
      if (ocupado || paso >= N - 1) return;
      if (!valido(paso)) return;
      ocupado = true;
      const sn = pasos[paso].querySelector(".scd-sino");
      const [t, s] = sn && elegido[sn.dataset.k] === false ? NO_ANIMO[sn.dataset.k] : ANIMOS[paso % ANIMOS.length];
      $("#scd-fb-t").textContent = t; $("#scd-fb-s").textContent = s;
      barra.classList.add("scd-ok");
      const w = (paso + 1) / N * 100; fill.style.width = w + "%";
      chispa.style.left = w + "%"; chispa.classList.remove("pop"); void chispa.offsetWidth; chispa.classList.add("pop");
      try { navigator.vibrate && navigator.vibrate(15); } catch (e) {}
      setTimeout(() => { barra.classList.remove("scd-ok"); ocupado = false; mostrar(paso + 1, 1); }, 850);
    };
    $("#sc-seguir").onclick = avanzar;
    $("#sc-atras").onclick = () => { if (!ocupado) mostrar(paso - 1, -1); };
    F.addEventListener("click", e => { const b = e.target.closest(".sc-chip"); if (b) { b.classList.remove("pum"); void b.offsetWidth; if (b.classList.contains("on")) b.classList.add("pum"); } setTimeout(estado, 0); });
    F.addEventListener("input", estado);
    // ya no avanza solo: la persona confirma con el botón de flecha
    F.addEventListener("change", estado);
    mostrar(0, 1, false);
  }

  // Página Nosotros: el texto de Mi tienda se arma solo en secciones (una línea corta sin punto = título)
  const NOSOTROS_DEF = `Un poquito sobre Cani Shop ♡
¡Hola! Somos Cani Shop, una tienda boliviana nacida en Santa Cruz de la Sierra, donde creemos que las pequeñas cosas pueden alegrar un día entero.
Nos encantan los detalles bonitos, los colores pastel y esas cositas que no sabías que necesitabas, pero que te hacen sonreír al encontrarlas.
En nuestra tienda encontrarás papelería, accesorios, productos kawaii y personajes que tanto nos gustan, como Sanrio y Snoopy.
Conoce a Cani
Cani es nuestro pequeño gatito negro, curioso, juguetón y amante de las cajas. Le encanta descubrir cosas nuevas y encontrar sorpresas en los lugares más inesperados.
Él representa el espíritu de nuestra tienda: curiosidad, ternura y la emoción de descubrir algo especial.
Una cajita llena de sorpresas
Además de nuestros productos individuales, tenemos experiencias como los Lucky Scoops y las Happy Boxes, pensadas para quienes aman las sorpresas y los pequeños detalles.
De Santa Cruz para toda Bolivia
Estamos en Santa Cruz de la Sierra y realizamos envíos a todo el país, para que un pedacito del universo de Cani llegue hasta ti.
Gracias por ser parte de nuestro pequeño mundo. ♡`;
  const textoNosotros = () => { const t = String(T.nosotros || "").trim(); return t.split("\n").filter(x => x.trim()).length >= 3 ? t : NOSOTROS_DEF; };
  const esTitulo = l => { const x = l.replace(/[\s♡]+$/, ""); return x.length > 0 && x.length <= 45 && !/[.!?,:;]$/.test(x); };
  function seccionesNosotros() {
    const out = []; let cur = null;
    textoNosotros().split("\n").map(x => x.trim()).filter(Boolean).forEach(l => {
      if (esTitulo(l)) { cur = { titulo: l, ps: [] }; out.push(cur); }
      else { if (!cur) { cur = { titulo: "", ps: [] }; out.push(cur); } cur.ps.push(l); }
    });
    let cierre = "";
    const ult = out[out.length - 1];
    if (ult && ult.ps.length > 1 && /^gracias/i.test(ult.ps[ult.ps.length - 1])) cierre = ult.ps.pop();
    return { secs: out, cierre };
  }
  const resumenNosotros = () => { const { secs } = seccionesNosotros(); return (secs[0] && secs[0].ps[0]) || ""; };
  // Portada con Cani: título gigante por renglones + objetos flotando que siguen el mouse (inicio y Nosotros)
  const CANI_OBJ = [
    { src: "cani-sentado.webp", x: 50, y: 55, s: 62, z: .35, cls: "hc-cani" },
    { src: "estuche.webp", x: 20, y: 24, s: 30, z: 1.1, r: -16, d: 5.6 },
    { src: "llavero.webp", x: 82, y: 22, s: 22, z: 1.3, r: 12, d: 6.2, dl: -1 },
    { src: "estrella-rosa.svg", x: 50, y: 8, s: 10, z: 2, r: -10, d: 4.4 },
    { src: "estrella-rosa.svg", x: 88, y: 50, s: 8, z: 2.8, r: 14, d: 5, dl: -2.4 },
    { src: "estrella-rosa.svg", x: 9, y: 55, s: 9, z: 2.4, r: 8, d: 4.6, dl: -1.2 },
    { src: "estrella-rosa.svg", x: 18, y: 86, s: 7, z: 3, r: -6, d: 4.2, dl: -3 },
    { src: "estrella-rosa.svg", x: 84, y: 84, s: 8, z: 2.2, r: 18, d: 4.9, dl: -.8 }
  ];
  const heroCani = (tag, botones) => `<section class="hc">
    <div class="hc-txt">
      <${tag} class="hc-tit"><span class="l"><span>Somos una</span></span><span class="l"><span>tiendita <em>kawaii</em></span></span><span class="l"><span>nacida en</span></span><span class="l"><span>Santa Cruz <span class="hc-cora">♡</span></span></span></${tag}>
      <p class="hc-sub">Papelería, peluches y cositas que no sabías que necesitabas, de la mano de Cani, nuestro gatito curioso que ama las cajas.</p>
      <div class="hc-acc">${botones}</div>
    </div>
    <div class="hc-esc" aria-hidden="true">${CANI_OBJ.map(o => `<div class="hc-o ${o.cls || ""}" style="width:${o.s}%" data-x="${o.x}" data-y="${o.y}" data-z="${o.z}"><img src="${o.src}" alt="" style="--r:${o.r || 0}deg;--d:${o.d || 5}s;--dl:${o.dl || 0}s"></div>`).join("")}</div>
  </section>`;
  function animarCani(alVer) {
    const root = app.querySelector(".hc"); if (!root) return;
    const esc = root.querySelector(".hc-esc"), tit = root.querySelector(".hc-tit"), els = [...esc.querySelectorAll(".hc-o")];
    const fino = matchMedia("(pointer:fine)").matches, quieto = matchMedia("(prefers-reduced-motion:reduce)").matches;
    let mx = 0, my = 0, cx = 0, cy = 0, toco = false, t0 = performance.now();
    const ab = new AbortController();
    // la posición del mouse se mide en toda la pantalla, así todo reacciona aunque no estés encima de Cani
    const mover = (x, y) => { mx = (x / innerWidth - .5) * 2; my = (y / innerHeight - .5) * 2; toco = true; };
    addEventListener("pointermove", e => mover(e.clientX, e.clientY), { signal: ab.signal });
    addEventListener("touchmove", e => { const t = e.touches[0]; if (t) mover(t.clientX, t.clientY); }, { passive: true, signal: ab.signal });
    const paso = t => {
      if (!root.isConnected) { ab.abort(); return; }
      if (!fino && !toco) { const s = (t - t0) / 1000; mx = Math.sin(s * .9) * .8; my = Math.cos(s * .7) * .6; }
      cx += (mx - cx) * .12; cy += (my - cy) * .12;
      const w = esc.clientWidth, r = esc.getBoundingClientRect();
      const sc = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight)); // al bajar, cada objeto se desplaza distinto
      els.forEach(e => { const z = quieto ? 0 : +e.dataset.z;
        e.style.transform = `translate3d(${+e.dataset.x / 100 * w - e.offsetWidth / 2 + cx * z * 46}px,${+e.dataset.y / 100 * w - e.offsetHeight / 2 + cy * z * 46 + sc * z * 60}px,0) rotate(${cx * z * 7}deg)`; });
      requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
    if (alVer && "IntersectionObserver" in window) { const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { root.classList.add("ver"); io.disconnect(); } }, { threshold: .25 }); io.observe(root); }
    else requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("ver")));
  }
  function nosotros() {
    const { secs, cierre } = seccionesNosotros();
    const [intro, ...resto] = secs;
    const foto = ((T.historia || {}).imagenes || []).filter(Boolean)[0] || "historia.webp";
    const ICON = [
      `<svg viewBox="0 0 48 48"><path d="M10 40V18l6-8 4 7h8l4-7 6 8v22z"/><circle cx="19" cy="26" r="1.6"/><circle cx="29" cy="26" r="1.6"/><path d="M22 31c1.3 1 2.7 1 4 0"/></svg>`,
      `<svg viewBox="0 0 48 48"><path d="M7 20h34v22H7z"/><path d="M5 13h38v7H5z"/><path d="M24 13v29"/><path d="M24 13c-3-7-12-8-12-2s12 2 12 2c3-7 12-8 12-2s-12 2-12 2"/></svg>`,
      `<svg viewBox="0 0 48 48"><path d="M4 12h24v20H4z"/><path d="M28 18h9l7 7v7H28z"/><circle cx="12" cy="35" r="4"/><circle cx="36" cy="35" r="4"/></svg>`
    ];
    app.innerHTML = `${heroCani("h1", `<a class="btn" href="#/todo">Ver la tienda</a>${SC ? `<a class="btn btn-sec" href="#/scoops">Arma tu Lucky Scoop</a>` : ""}`)}
      <section class="seccion nos">
      <div class="nos-intro nos-intro-txt">
        <div class="nos-txt">
          <h2>${esc(intro ? intro.titulo || "Nosotros" : "Nosotros")}</h2>
          ${(intro ? intro.ps : []).map(p => `<p>${esc(p)}</p>`).join("")}
        </div>
      </div>
      ${resto.length ? `<div class="nos-cards">${resto.map((s, i) => `<article class="nos-card">
          <span class="nos-ico">${ICON[i % ICON.length]}</span>
          <h2>${esc(s.titulo)}</h2>${s.ps.map(p => `<p>${esc(p)}</p>`).join("")}</article>`).join("")}</div>` : ""}
      ${cierre ? `<p class="nos-cierre">${esc(cierre)}</p>` : ""}
      <div class="nos-acciones"><a class="btn" href="#/todo">Ver la tienda</a>${SC ? `<a class="btn btn-sec" href="#/scoops">Arma tu Lucky Scoop</a>` : ""}</div>
    </section>`;
    animarCani(false);
  }
  function contacto() {
    const SVG_WA = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.6a10.6 10.6 0 0 1-5.4-1.5l-.4-.2-3.9 1 1-3.8-.2-.4A10.6 10.6 0 1 1 16 26.6zm5.8-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5 1-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7 6.3 6.3 0 0 0 1.3 3.3 14.4 14.4 0 0 0 5.5 4.9c2 .9 2.9 1 3.9.8a3.3 3.3 0 0 0 2.2-1.5 2.7 2.7 0 0 0 .2-1.5c-.1-.2-.3-.3-.7-.5z"/></svg>`;
    const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
    const temas = [
      ["Hacer un pedido", "Hola Cani Shop, quiero hacer un pedido.", '<path d="M5 8h14l-1 12H6L5 8zM9 8V6a3 3 0 016 0v2"/>'],
      ["Preguntar por un producto", "Hola Cani Shop, tengo una pregunta sobre un producto.", '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'],
      ["Mi pedido", "Hola Cani Shop, quiero saber cómo va mi pedido.", '<path d="M3 7l9-4 9 4v10l-9 4-9-4V7zM3 7l9 4 9-4M12 11v10"/>'],
      ["Envíos y pagos", "Hola Cani Shop, quiero saber sobre envíos y formas de pago.", '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M3 10.5h18M7 15h3"/>'],
      ["Punto de retiro", "Hola Cani Shop, quisiera coordinar un retiro.", '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'],
      ["Otra consulta", "Hola Cani Shop, quisiera hacerles una consulta.", '<path d="M4 5h16v11H9l-5 4V5z"/><path d="M8.5 10h.01M12 10h.01M15.5 10h.01"/>']
    ];
    const sel = selOn();
    const bloques = [
      ["Pedidos", '<path d="M5 8h14l-1 12H6L5 8zM9 8V6a3 3 0 016 0v2"/>', [
        ["¿Cómo hago mi pedido?", T.pago || "Armas tu carrito y lo envías por WhatsApp. Te confirmamos stock y el costo de envío, y te pasamos el QR para pagar."],
        ["¿Qué es un Scoop?", 'Es una forma de comprar armando tu propio Scoop a tu gusto. <a href="#/scoops">Entra a Arma tu Scoop</a> y elige.']
      ]],
      ["Pagos", '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M3 10.5h18M7 15h3"/>', [
        ["¿Cómo pago?", "Pagas con QR. Te lo pasamos por WhatsApp cuando confirmamos tu pedido."],
        ["¿Cuándo pago?", "Después de que confirmamos el stock y el costo de envío por WhatsApp. Primero te escribimos, luego pagas."]
      ]],
      ["Envíos y retiro", '<path d="M3 7l9-4 9 4v10l-9 4-9-4V7zM3 7l9 4 9-4M12 11v10"/>', [
        ["¿Envían a todo el país?", "Sí, enviamos a toda Bolivia. El costo del envío te lo confirmamos por WhatsApp."],
        ["¿Tienen punto de retiro?", "Sí. Lo coordinamos contigo por WhatsApp para ponernos de acuerdo en el lugar y la hora."]
      ]],
      ...(sel ? [["Sellitos", '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3z"/>', [
        ["¿Qué son los sellitos?", `Cada compra de ${bsc(SEL.minimo)} o más te da un sellito. Con ${SEL.meta} sellitos ganas un vale de ${bsc(SEL.vale)}. <a href="#/sellitos">Ver mi tarjeta</a>`],
        ["¿Cuándo se suma mi sellito?", `Cuando confirmamos tu pago, si tu compra es de ${bsc(SEL.minimo)} o más sin contar el envío.`],
        ["¿Cómo uso mi vale?", "Se descuenta de tu próximo pedido hecho con el mismo número de WhatsApp. Nos avisa solito al enviarlo."]
      ]]] : [])
    ];
    const igUser = (T.instagram || "").replace(/\/+$/, "").split("/").pop().replace(/^@/, "");
    app.innerHTML = `<section class="ct-pag">
      <div class="ct-hero"><svg class="ct-sp a" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c.9 5.6 4.9 9.6 10.5 10.5-5.6.9-9.6 4.9-10.5 10.5C11.1 16.9 7.1 12.9 1.5 12 7.1 11.1 11.1 7.1 12 1.5z"/></svg><svg class="ct-sp b" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c.9 5.6 4.9 9.6 10.5 10.5-5.6.9-9.6 4.9-10.5 10.5C11.1 16.9 7.1 12.9 1.5 12 7.1 11.1 11.1 7.1 12 1.5z"/></svg><svg class="ct-sp c" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c.9 5.6 4.9 9.6 10.5 10.5-5.6.9-9.6 4.9-10.5 10.5C11.1 16.9 7.1 12.9 1.5 12 7.1 11.1 11.1 7.1 12 1.5z"/></svg><img src="cani-charla.webp" alt=""><div><h1>Ayuda</h1><p class="ct-globo">¿En qué te ayudo?</p></div></div>
      <div class="ct-hoja">
        <div class="ct-temas">${temas.map(([t, m, d], i) => `<a class="ct-tema c${i % 3}" href="${waURL(m)}" target="_blank" rel="noopener"><span class="ct-ico">${ic(d)}</span><b>${esc(t)}</b></a>`).join("")}</div>
        <p class="ct-aviso">Cada botón abre WhatsApp con el mensaje ya escrito. Solo das enviar.</p>
        <h2 class="ct-tit">Preguntas frecuentes</h2>
        <label class="ct-busca"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><input id="ct-q" type="search" placeholder="Busca tu duda, por ejemplo: pago" autocomplete="off"></label>
        <div id="ct-faq">${bloques.map(([nom, d, qs]) => `<div class="ct-bloque"><h3><span class="ct-ico">${ic(d)}</span>${esc(nom)}</h3><div class="ct-faq">${qs.map(([q, r]) => `<details><summary>${esc(q)}</summary><p>${r}</p></details>`).join("")}</div></div>`).join("")}</div>
        <p class="ct-nada" id="ct-nada" hidden>No encontré esa pregunta. Escríbenos y te ayudamos.</p>
        <div class="ct-cierre"><a class="btn btn-wa ct-wa" href="${waURL("Hola Cani Shop, quisiera hacerles una consulta.")}" target="_blank" rel="noopener">${SVG_WA}Escribir por WhatsApp</a>
          <div class="ct-redes">
            ${ttUser ? `<a href="https://www.tiktok.com/@${esc(ttUser)}" target="_blank" rel="noopener"><span class="ct-ico">${ic('<path d="M14 3v11.5a3.5 3.5 0 1 1-3-3.46"/><path d="M14 3c.4 2.6 2.2 4.4 5 4.6"/>')}</span><b>TikTok</b><small>@${esc(ttUser)}</small></a>` : ""}
            ${T.instagram ? `<a href="${esc(T.instagram)}" target="_blank" rel="noopener"><span class="ct-ico">${ic('<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".6" fill="currentColor"/>')}</span><b>Instagram</b><small>${igUser ? "@" + esc(igUser) : "Síguenos"}</small></a>` : ""}
          </div></div>
      </div>
    </section>`;
    const q = $("#ct-q");
    const norm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    q.oninput = () => {
      const t = norm(q.value).trim(); let hay = 0;
      document.querySelectorAll("#ct-faq details").forEach(d => { const ok = !t || norm(d.textContent).includes(t); d.hidden = !ok; if (ok) hay++; if (t && ok) d.open = true; if (!t) d.open = false; });
      document.querySelectorAll(".ct-bloque").forEach(b => { b.hidden = ![...b.querySelectorAll("details")].some(d => !d.hidden); });
      $("#ct-nada").hidden = hay > 0;
    };
  }


  // ---------- Tarjeta de sellitos ----------
  // Cada compra pagada (desde el mínimo) suma un sellito; con la meta, la clienta gana un vale.
  // La tienda solo recibe números (sellitos y vales), nunca datos de la clienta.
  const SEL = Object.assign({ activo: true, minimo: 50, meta: 5, vale: 25 }, T.sellitos || {});
  const bsc = n => Number(n) % 1 ? bs(n) : `${T.moneda} ${Number(n)}`;
  const selOn = () => SEL.activo !== false && !!(SB.url && SB.key);
  const telLimpio = t => { let d = String(t || "").replace(/\D/g, ""); if (/^[67]\d{7}$/.test(d)) d = "591" + d; return d; };
  const selCache = {};
  const pinSel = tn => { try { return localStorage.getItem("sellitos-pin-" + tn) || ""; } catch (e) { return ""; } };
  // Devuelve los datos, o { requiere: "crear" | "pin" } / { error } cuando falta el PIN, o null si no se pudo.
  async function consultarSellitos(tel, pin) {
    const tn = telLimpio(tel); if (tn.length < 8 || !selOn()) return null;
    pin = pin || pinSel(tn);
    if (selCache[tn] && !pin) return selCache[tn];
    try {
      const r = await fetch(`${SB.url.replace(/\/$/, "")}/rest/v1/rpc/mis_sellitos`, { method: "POST",
        headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}`, "Content-Type": "application/json" }, body: JSON.stringify({ tel: tn, pin: pin || null }) });
      if (!r.ok) return null;
      const d = await r.json(); if (!d || d.activo === false) return null;
      if (d.requiere || d.error) { if (d.requiere === "pin" || (d.error && /incorrecto/.test(d.error))) { try { localStorage.removeItem("sellitos-pin-" + tn); } catch (e) {} } return d; }
      if (pin) { try { localStorage.setItem("sellitos-pin-" + tn, pin); } catch (e) {} }
      return (selCache[tn] = d);
    } catch (e) { return null; }
  }
  // Línea para el mensaje de WhatsApp si la clienta tiene un vale
  const lineaVale = async tel => { const d = await Promise.race([consultarSellitos(tel), new Promise(r => setTimeout(() => r(null), 2500))]);
    return d && !d.requiere && !d.error && d.vales > 0 ? `🎁 Tengo ${d.vales > 1 ? d.vales + " vales" : "un vale"} de sellitos de ${bsc(d.vale)}${d.vales > 1 ? " c/u" : ""}` : null; };
  const SVG_REGALO = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="9" width="18" height="12" rx="2"/><path d="M3 13h18M12 9v12M12 9c-2-4-6-4-6-1.5S9 9 12 9zm0 0c2-4 6-4 6-1.5S15 9 12 9z"/></svg>`;
  const telGuardado = () => { try { return (JSON.parse(localStorage.getItem("datos-pedido") || "{}").telefono) || localStorage.getItem("sellitos-tel") || ""; } catch (e) { return ""; } };
  // Página "mis sellitos": arriba un anillo con el avance, abajo la hoja con sellitos, vale y formulario.
  // Antes de buscar el número se ve en cero, de muestra.
  function pintarSellitos(d, muestra) {
    const n = d.meta, llena = d.vales > 0, ll = llena ? n : d.sellos, falta = n - d.sellos;
    const msg = muestra ? "Escribe tu WhatsApp y te muestro tus sellitos"
      : llena ? `Te ganaste ${d.vales > 1 ? d.vales + " vales" : "un vale"} de ${bsc(d.vale)}`
      : d.sellos === 0 ? `Tu primera compra de ${bsc(d.minimo)} o más te da el primer sellito`
      : falta === 1 ? `Te falta 1 sellito para tu vale de ${bsc(d.vale)}`
      : `Te faltan ${falta} sellitos para tu vale de ${bsc(d.vale)}`;
    const C = 565.5;
    $("#sel-hero").classList.toggle("llena", llena);
    $("#sel-ring").innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true"><circle class="bg" cx="100" cy="100" r="90"/><circle class="fg" cx="100" cy="100" r="90" style="stroke-dashoffset:${C * (1 - ll / n)}"/></svg>
      <div class="sel-mid"><img src="${llena ? "cani-charla.webp" : "cani-sentado.webp"}" alt=""><b>${muestra ? "0" : ll} de ${n}</b><small>Sellitos</small></div>`;
    $("#sel-confeti").innerHTML = llena ? Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i * .13) % 2.6}s;background:${["#fff", "#cca1e8", "#fce3ee"][i % 3]}"></i>`).join("") : "";
    const puntos = Array.from({ length: n }, (_, i) => i < ll
      ? `<span class="sel-d ok" style="--i:${i}"><img src="estrella-rosa.svg" alt=""></span>`
      : i === n - 1 ? `<span class="sel-d v">${SVG_REGALO}</span>` : `<span class="sel-d">${i + 1}</span>`).join("");
    $("#sel-arriba").innerHTML = `<p class="sel-msg">${esc(msg)}</p>
      <div class="sel-dots">${puntos}</div>
      <div class="sel-tk ${llena ? "listo" : ""}"><div class="l">${esc(bsc(d.vale))}</div><div class="r"><b>${llena ? "Tu vale está listo" : "Tu vale"}</b>${llena ? "Se descuenta de tu próximo pedido hecho con este mismo WhatsApp. Al enviarlo, nos avisa solito." : "Se descuenta de tu próximo pedido cuando llenes la tarjeta."}</div></div>
      ${llena ? `<a class="btn sel-btn lila" href="#/catalogo">Elegir mis cositas</a>` : ""}
      ${d.extra > 0 ? `<p class="sel-nota">Y ya llevas ${d.extra} ${d.extra === 1 ? "sellito" : "sellitos"} para tu próxima tarjeta</p>` : ""}`;
  }
  function sellitos() {
    if (!selOn()) { app.innerHTML = `<p class="vacio" style="padding:80px 16px">La tarjeta de sellitos no está disponible por ahora.</p>`; return; }
    const tel0 = telGuardado();
    app.innerHTML = `<section class="sel-pag">
      <div class="sel-hero" id="sel-hero"><div class="sel-confeti" id="sel-confeti" aria-hidden="true"></div>
        <h1>Mis sellitos</h1><p>Cada compra de ${bsc(SEL.minimo)} o más te da un sellito.</p>
        <div class="sel-ring" id="sel-ring"></div></div>
      <div class="sel-hoja">
        <div id="sel-arriba"></div>
        <form class="sel-form" id="sel-form">
          <label for="sel-tel">Tu WhatsApp</label>
          <div class="sel-row">
            <input id="sel-tel" class="sel-campo" type="tel" inputmode="tel" placeholder="Ej: 71234567" value="${esc(tel0)}" required>
            <button class="btn sel-ver" type="submit">Ver</button>
          </div>
          <div class="sel-pinrow" id="sel-pin-row" hidden><label for="sel-pin" id="sel-pin-l">Tu PIN de 4 números</label>
            <input id="sel-pin" class="sel-campo" type="text" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" autocomplete="off" placeholder="1234"></div>
          <p class="sel-nota" id="sel-nota">Solo tu WhatsApp. La primera vez crearás un PIN de 4 números para que nadie más vea tus sellitos.</p>
        </form>
        <p class="sel-lab">Cómo funciona</p>
        <ol class="sel-pasos">
          <li><span>1</span><div><b>Compras</b>Desde ${bsc(SEL.minimo)}, sin contar el envío, con tu número de WhatsApp.</div></li>
          <li><span>2</span><div><b>Sumas un sellito</b>Se suma solito cuando confirmamos tu pago.</div></li>
          <li><span>3</span><div><b>Ganas tu vale</b>${bsc(SEL.vale)} de descuento con ${SEL.meta} sellitos.</div></li>
        </ol>
      </div>
    </section>`;
    pintarSellitos({ meta: SEL.meta, sellos: 0, vales: 0, vale: SEL.vale, minimo: SEL.minimo, extra: 0 }, true);
    const F = $("#sel-form");
    F.onsubmit = async e => {
      e.preventDefault();
      const tel = $("#sel-tel").value, tn = telLimpio(tel);
      if (tn.length < 8) { toast("Revisa tu número de WhatsApp"); return $("#sel-tel").focus(); }
      const b = F.querySelector("button"); b.disabled = true; b.textContent = "…";
      const pr = $("#sel-pin-row"), pin = $("#sel-pin").value.trim();
      if (!pr.hidden && !/^[0-9]{4}$/.test(pin)) { b.disabled = false; b.textContent = "Ver"; toast("El PIN son 4 números"); return $("#sel-pin").focus(); }
      const d = await consultarSellitos(tel, pin);
      b.disabled = false; b.textContent = "Ver";
      if (!d) return toast("No pudimos ver tu tarjeta, intenta otra vez");
      if (d.requiere) { pr.hidden = false; $("#sel-pin-l").textContent = d.requiere === "crear" ? "Crea tu PIN de 4 números" : "Tu PIN de 4 números"; $("#sel-nota").innerHTML = d.requiere === "crear" ? "Elige 4 números que recuerdes. Lo pedimos la próxima vez que mires tus sellitos." : `Si olvidaste tu PIN, <a href="https://wa.me/${T.whatsapp}" target="_blank" rel="noopener">escríbenos</a> y te ayudamos.`; $("#sel-pin").focus(); return; }
      if (d.error) { toast(d.error); if (!pr.hidden) $("#sel-pin").select(); return; }
      try { localStorage.setItem("sellitos-tel", tel); } catch (e) {}
      pintarSellitos(d, false);
      F.outerHTML = `<button class="sel-otro" id="sel-otro" type="button">Ver otro número</button>`;
      $("#sel-otro").onclick = sellitos;
    };
    if (tel0 && telLimpio(tel0).length >= 8) F.requestSubmit();
  }


  // En el carrito y en Arma tu Scoop: al escribir el WhatsApp, Cani le cuenta sus sellitos
  { let tSel;
    document.addEventListener("input", e => {
      const inp = e.target; if (inp.name !== "telefono" || !inp.closest("#form-pedido, #sc-form") || !selOn()) return;
      clearTimeout(tSel);
      tSel = setTimeout(async () => {
        let h = inp.parentElement.querySelector(".sel-aviso");
        const d = await consultarSellitos(inp.value);
        if (!d || d.requiere || d.error || (!d.sellos && !d.vales)) { if (h) h.remove(); return; }
        if (!h) { h = document.createElement("a"); h.className = "sel-aviso"; h.href = "#/sellitos"; inp.after(h); }
        h.innerHTML = `<img src="estrella-rosa.svg" alt=""><span>${d.vales > 0 ? `¡tienes un vale de ${bsc(d.vale)}! te lo descontamos en este pedido` : `llevas ${d.sellos} de ${d.meta} sellitos`}</span>`;
      }, 500);
    });
  }


  // ---------- Blog ----------
  // Las notas se escriben en el panel (Mi tienda → Blog). Formato del texto:
  // párrafos separados por una línea vacía, "## " para un subtítulo y "> " para lo que dice Cani.
  const BLOG_DEF = [{
    slug: "quien-es-obakenu",
    titulo: "¿Quién es Obakenu? El fantasmita japonés que conquista a todos",
    resumen: "Conoce su historia y a sus personajes más populares en menos de un minuto.",
    fecha: "2026-11-03", personaje: "gatitos", portada: "portada-obakenu.webp",
    texto: `Seguro ya lo viste en una libreta, un sticker o un llavero: un fantasmita redondito y de carita tierna. Se llama Obakenu y es uno de los personajes kawaii más queridos de Japón.

Fue creado en 2020 por CRUX, una marca japonesa de papelería, con una idea muy simple: los fantasmas no tienen por qué dar miedo; pueden ser amigos de todos.

[fotos]

## Más de 50 personajes
El universo Obakenu está organizado en familias, y cada personaje tiene su propia personalidad. Estos son algunos de los favoritos:
- Fantasmas: Obakenu, el clásico, adora asustar aunque en el fondo es bastante miedoso. Ochibinu es su versión bebé.
- Gatitos: Nyankonu es puro entusiasmo. Kuronekonu prefiere parecer misterioso.
- Animalitos: Usaginu, una conejita responsable que siempre organiza el picnic, y Pandinu, un panda con alma de líder.
- Del agua: Samenu, un tiburón que muerde… pero solo como muestra de cariño.
- Comiditas: Purinu, un flan suave y delicado, y Onigirinu, una bolita de arroz con un relleno distinto cada día.
- Fantasía: Tenshinu, un angelito amable, y Akumānu, un diablito travieso.

[fotos]

## ¿Con cuál te identificas?
¿Eres miedosa como Obakenu, misteriosa como Kuronekonu o siempre tienes antojo como Odebinu? Elige a tu favorito y llévalo contigo en tu escritorio, tu mochila o como regalo.

> Escríbenos por WhatsApp y cuéntanos cuál es tu Obakenu favorito. Nos encantará saberlo.`
  }];
  const BLOG = () => (Array.isArray(T.blog) && T.blog.filter(b => b && b.titulo).length ? T.blog.filter(b => b && b.titulo) : BLOG_DEF)
    .map(b => ({ ...b, slug: b.slug || String(b.titulo).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") }))
    .filter(b => b.visible !== false);
  const fechaBlog = f => { const d = new Date(String(f || "") + "T12:00:00"); return isNaN(d) ? "" : d.toLocaleDateString("es-BO", { day: "numeric", month: "long", year: "numeric" }); };
  const minLectura = t => Math.max(1, Math.round(String(t || "").split(/\s+/).length / 180));
  // Busca el nombre del personaje en tus productos y sus modelos (con o sin tildes) y usa esa foto
  const sinTilde = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ū/g, "u").replace(/ō/g, "o");
  const fotoPersonaje = nombre => {
    const n = sinTilde(nombre); if (n.length < 3) return null;
    for (const p of PRODS) {
      if (!hayStock(p)) continue;
      const v = (p.variantes || []).find(v => sinTilde(v.nombre).includes(n) && v.imagen);
      if (v) return { id: p.id, img: v.imagen };
      if (sinTilde(p.nombre).includes(n) && p.imagenes && p.imagenes[0]) return { id: p.id, img: p.imagenes[0] };
    }
    return null;
  };
  const fotosDe = b => { const c = b.personaje && CATS.find(x => x.id === b.personaje); return c ? PRODS.filter(p => (p.categorias || []).includes(c.id) && hayStock(p) && p.imagenes && p.imagenes[0]) : []; };
  const portadaBlog = b => { const f = b.portada || ((fotosDe(b)[0] || {}).imagenes || [])[0]; return f ? `<img class="${b.portada ? "" : "bl-img-prod"}" src="${esc(f)}" alt="">`
    : `<div class="bl-port-def"><img src="cani-charla.webp" alt=""><img class="bl-est e1" src="estrella-rosa.svg" alt=""><img class="bl-est e2" src="estrella-rosa.svg" alt=""></div>`; };
  const textoBlog = (t, fotos = []) => { let nf = 0; return String(t || "").replace(/\r/g, "").split("\n").map(l => l.trim()).reduce((out, l) => {
      const u = out[out.length - 1];
      if (!l) out.push(null);
      else if (l.startsWith("## ")) out.push({ h: l.slice(3) }, null);
      else if (l.startsWith("> ")) out.push({ c: l.slice(2) }, null);
      else if (/^\[fotos?\]$/i.test(l)) out.push({ f: true }, null);
      else if (/^[-•] /.test(l)) { if (u && u.li) u.li.push(l.slice(2)); else out.push({ li: [l.slice(2)] }); }
      else if (u && u.p !== undefined) u.p += " " + l; else out.push({ p: l });
      return out;
    }, []).filter(Boolean).map(x => x.h !== undefined ? `<h2>${esc(x.h)}</h2>`
      : x.c !== undefined ? `<div class="bl-cani"><img src="cani-sentado.webp" alt=""><p>${esc(x.c)}</p></div>`
      : x.li ? (() => {
          const items = x.li.map(i => { const k = i.indexOf(": "); if (k < 1 || k > 40) return { t: i }; const cab = i.slice(0, k), m = cab.match(/^(.*?)\s*\(([^)]+)\)$/); return { n: m ? m[1] : cab, fam: m ? m[2] : "", t: i.slice(k + 2) }; });
          if (!items.some(i => i.fam)) return `<ul class="bl-ul">${items.map(i => `<li>${i.n ? `<b>${esc(i.n)}</b> ` : ""}${esc(i.t)}</li>`).join("")}</ul>`;
          return `<div class="bl-pers">${items.map(i => { const f = fotoPersonaje(i.n || ""); return `<${f ? `a href="#/producto/${esc(f.id)}"` : "div"} class="bl-per">
              <div class="bl-per-img">${f ? `<img src="${esc(f.img)}" alt="" loading="lazy">` : `<img class="bl-per-def" src="estrella-rosa.svg" alt="">`}</div>
              <div class="bl-per-txt">${i.fam ? `<small>${esc(i.fam)}</small>` : ""}<b>${esc(i.n || "")}</b><p>${esc(i.t.replace(/^./, c => c.toUpperCase()))}</p></div></${f ? "a" : "div"}>`; }).join("")}</div>`;
        })()
      : x.f ? (() => { const l = fotos.slice(nf * 3, nf * 3 + 3); nf++; return l.length ? `<div class="bl-fotos">${l.map(p => `<a href="#/producto/${esc(p.id)}"><img src="${esc(foto(p))}" alt="${esc(sinEmoji(p.nombre))}" loading="lazy"><span>${esc(sinEmoji(p.nombre))}</span></a>`).join("")}</div>` : ""; })()
      : `<p>${esc(x.p)}</p>`).join(""); };
  function blog(slug) {
    const L = BLOG();
    if (slug) {
      const b = L.find(x => x.slug === slug);
      if (!b) { app.innerHTML = `<section class="seccion"><p class="vacio">No encontramos esa nota.</p><p style="text-align:center"><a class="btn" href="#/blog">Ver el blog</a></p></section>`; return; }
      const cat = b.personaje ? CATS.find(c => c.id === b.personaje) : null;
      const prods = fotosDe(b).slice(0, 4);
      const otras = L.filter(x => x !== b).slice(0, 2);
      document.title = `${sinEmoji(b.titulo)} · ${T.nombre}`;
      app.innerHTML = `<article class="seccion bl-nota">
        <a class="bl-volver" href="#/blog"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg> El blog de Cani</a>
        <h1>${esc(b.titulo)}</h1>
        <p class="bl-meta">${fechaBlog(b.fecha)}${b.fecha ? " · " : ""}${minLectura(b.texto)} min de lectura</p>
        <div class="bl-portada">${portadaBlog(b)}</div>
        <div class="bl-texto">${textoBlog(b.texto, fotosDe(b).slice(b.portada ? 0 : 1))}</div>
      </article>
      ${prods.length ? `<section class="seccion bl-prods"><div class="titulo"><h2>Cositas de ${esc(cat.nombre)}</h2><a class="ver-todo" href="#/catalogo/${esc(cat.id)}">Ver todo</a></div>${grilla(prods)}</section>` : ""}
      ${otras.length ? `<section class="seccion bl-mas"><h2>Más notas</h2><div class="bl-lista">${otras.map(tarjetaBlog).join("")}</div></section>` : ""}`;
      // Botones para saltar a cada parte, si la nota es larga
      const hs = [...app.querySelectorAll(".bl-texto h2")].filter(h => /^La familia /i.test(h.textContent));
      if (hs.length >= 4) {
        const ind = document.createElement("div"); ind.className = "bl-indice";
        ind.innerHTML = hs.map((h, i) => `<button type="button" data-h="${i}">${esc(h.textContent.replace(/^La familia (del |de )?/i, "").replace(/^./, c => c.toUpperCase()))}</button>`).join("");
        ind.onclick = e => { const b = e.target.closest("[data-h]"); if (b) hs[+b.dataset.h].scrollIntoView({ behavior: "smooth" }); };
        hs[0].before(ind);
      }
      return;
    }
    app.innerHTML = `<section class="seccion bl-pag">
      <div class="bl-cab"><img src="cani-charla.webp" alt=""><div><h1>El blog de Cani</h1><p>Historias de tus personajes favoritos, ideas para regalar y novedades de la tienda.</p></div></div>
      <div class="bl-lista">${L.map(tarjetaBlog).join("")}</div>
    </section>`;
  }
  const tarjetaBlog = b => `<a class="bl-card" href="#/blog/${esc(b.slug)}">
      <div class="bl-card-img">${portadaBlog(b)}</div>
      <div class="bl-card-txt"><small>${fechaBlog(b.fecha)}</small><h3>${esc(b.titulo)}</h3><p>${esc(b.resumen || "")}</p><span class="bl-leer">Leer nota <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></div>
    </a>`;

  // ---------- Amigo secreto por presupuesto ----------
  // Muestra regalos y combos que entran en el presupuesto del amigo secreto, con lo que hay en stock.
  const AS = Object.assign({ activo: false, desde: "11-20", hasta: "12-31", montos: [30, 50, 80, 100] }, T.amigoSecreto || {});
  window.__asOn = () => asOn();
  const asOn = () => { if (/[?&]prueba/.test(location.search)) return true; if (AS.activo === false) return false; const h = new Date(), md = String(h.getMonth() + 1).padStart(2, "0") + "-" + String(h.getDate()).padStart(2, "0"); return md >= AS.desde && md <= AS.hasta; };
  const bsAS = n => Number(n) % 1 ? bs(n) : `${T.moneda} ${Number(n)}`;
  const nomCorto = n => { const w = String(n || "").trim().split(/\s+/); return (w[0] && w[0].length > 2 ? w[0] : w.slice(0, 2).join(" ")) || ""; };
  const noAS = p => !/pegamento/i.test(p.nombre || "");
  const simpleAS = p => p && noAS(p) && hayStock(p) && +p.precio > 0 && (p.imagenes || []).length;
  const libresAS = p => tieneVar(p) ? p.variantes.filter(v => disp(v.stock)) : [];
  // Filtros de la página: personajes y categorías (se puede elegir más de uno de cada tipo)
  const filtroAS = { per: [], cat: [] };
  const leerFiltroAS = () => { try { const r = k => (sessionStorage.getItem(k) || "").split(",").filter(Boolean); filtroAS.per = r("as-per"); filtroAS.cat = r("as-cat"); } catch (e) {} };
  const guardarFiltroAS = () => { try { sessionStorage.setItem("as-per", filtroAS.per.join(",")); sessionStorage.setItem("as-cat", filtroAS.cat.join(",")); } catch (e) {} };
  const textoAS = p => sinAcento([p.nombre, ...libresAS(p).map(v => v.nombre)].join(" | "));
  const coincideVarAS = (v, t) => sinAcento(v.nombre).includes(sinAcento(t));
  const nomCatAS = id => ((CATS.find(c => c.id === id) || {}).nombre) || "";
  const coincideAS = p => {
    const ids = p.categorias || [];
    // Los gustos se suman (le gusta Sanrio O Peluches), no se exigen todos a la vez; así siempre salen combos
    if (filtroAS.per.length || filtroAS.cat.length) return filtroAS.per.some(id => ids.includes(id) || textoAS(p).includes(sinAcento(nomCatAS(id)))) || filtroAS.cat.some(id => ids.includes(id));
    if (filtroAS.per.length && !filtroAS.per.some(id => ids.includes(id) || textoAS(p).includes(sinAcento(nomCatAS(id))))) return false;
    if (filtroAS.cat.length && !filtroAS.cat.some(id => ids.includes(id))) return false;
    return true;
  };
  const catDe = p => (p.categorias || [])[0] || "";
  let asRonda = 0, asRondaMonto = 0, asIdx = 0, asMas = false, asPaso = "portada", asModo = "", asCajaOn = false, asSalaOn = false, asSalaCtx = null, asSel = {}, asExtra = 0;
  const semillaAS = n => () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
  function combosAS(monto, fmin = .7) {
    const L = PRODS.filter(simpleAS).filter(coincideAS).filter(p => +p.precio < monto);
    const min = monto * fmin, sale = [];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], t = +a.precio + +b.precio;
      if (t >= min && t <= monto) sale.push({ items: [a, b], total: t, mezcla: catDe(a) !== catDe(b) });
      for (let k = j + 1; k < L.length && monto >= 50; k++) { const c = L[k], t3 = t + +c.precio; if (t3 >= min && t3 <= monto) sale.push({ items: [a, b, c], total: t3, mezcla: true }); }
    }
    if (monto >= 60) { const L4 = L.filter(p => +p.precio <= monto * 0.45), M4 = L4.length > 45 ? L4.filter((_, i) => i % Math.ceil(L4.length / 45) === 0) : L4;
      for (let a = 0; a < M4.length; a++) for (let b = a + 1; b < M4.length; b++) for (let c = b + 1; c < M4.length; c++) for (let d = c + 1; d < M4.length; d++) { const t4 = +M4[a].precio + +M4[b].precio + +M4[c].precio + +M4[d].precio; if (t4 >= min && t4 <= monto) sale.push({ items: [M4[a], M4[b], M4[c], M4[d]], total: t4, mezcla: true }); } }
    // Primero los que más se acercan al monto y mezclan tipos de producto; sin repetir productos entre combos
    const dia = new Date().getDate();
    sale.sort((x, y) => (y.mezcla - x.mezcla) || (y.total - x.total) || ((x.items[0].id + dia) > (y.items[0].id + dia) ? 1 : -1));
    if (asRonda > 0) { const buenos = sale.slice(0, 300), rnd = semillaAS(asRonda * 7919 + Math.round(monto)); for (let i = buenos.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [buenos[i], buenos[j]] = [buenos[j], buenos[i]]; } sale.splice(0, buenos.length, ...buenos); }
    const usos = {}, elegidos = [];
    const cupo = { 2: 24, 3: 36, 4: 20 }, hay = { 2: 0, 3: 0, 4: 0 };
    for (const c of sale) { const n = c.items.length; if (hay[n] >= cupo[n] || c.items.some(p => (usos[p.id] || 0) >= 6)) continue; hay[n]++; elegidos.push(c); c.items.forEach(p => usos[p.id] = (usos[p.id] || 0) + 1); if (elegidos.length === 80) break; }
    if (asRonda === 0) { const rnd = semillaAS(Math.round(monto) + new Date().getDate() * 31); for (let i = elegidos.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [elegidos[i], elegidos[j]] = [elegidos[j], elegidos[i]]; } }
    if (elegidos.length < 20 && fmin > .35) { const mas = combosAS(monto, fmin - .2); if (mas.length > elegidos.length) return mas; }
    return elegidos;
  }
  const NOMBRES_COMBO = ["El combo dulzura", "El combo sorpresa", "El combo favorito", "El combo ternura", "El combo brillito", "El combo cositas lindas", "El combo kawaii", "El combo confeti", "El combo abrazo", "El combo chispa"];
  function amigoSecreto(montoTxt) {
    leerFiltroAS();
    filtroAS.per = filtroAS.per.filter(id => PERS().some(c => c.id === id)); filtroAS.cat = filtroAS.cat.filter(id => CATEG().some(c => c.id === id));
    if (!asOn()) { app.innerHTML = `<p class="vacio" style="padding:80px 16px">El amigo secreto vuelve pronto.</p>`; return; }
    const montos = (AS.montos || [30, 50, 80, 100]).map(Number).filter(n => n > 0);
    let monto = +montoTxt || 0; if (!monto) { try { monto = +sessionStorage.getItem("as-monto") || 0; } catch (e) {} }
    if (!monto) monto = montos[1] || montos[0];
    if (monto < 15) monto = 15;
    try { sessionStorage.setItem("as-monto", monto); } catch (e) {}
    try { const go = sessionStorage.getItem("as-sala-go"); if (go) { sessionStorage.removeItem("as-sala-go"); const sl = JSON.parse(sessionStorage.getItem("as-sala") || "null"); if (sl) { asSalaOn = true; asSalaCtx = sl; asModo = "uno"; asPaso = "gusto"; asCajaOn = false; asSel = {}; window.__asSalio = false; sessionStorage.setItem("as-sala-on", "1"); ["as-paso", "as-caja", "as-sel", "as-extra"].forEach(k => sessionStorage.removeItem(k));
      const nombres = String(sl.gustos || "").split(",").map(x => sinAcento(x.trim())).filter(Boolean); filtroAS.per = PERS().filter(c => nombres.includes(sinAcento(c.nombre))).map(c => c.id); filtroAS.cat = CATEG().filter(c => nombres.includes(sinAcento(c.nombre))).map(c => c.id); guardarFiltroAS();
      sessionStorage.setItem("as-carta", JSON.stringify({ as_para: sl.para || "", as_msg: "", as_firma: "" })); } } } catch (e) {}
    if (window.__asSalio) { try { ["as-sala-on", "as-paso", "as-caja", "as-sel", "as-extra"].forEach(k => sessionStorage.removeItem(k)); } catch (e) {} asPaso = "portada"; asModo = ""; asCajaOn = false; asSalaOn = false; asSalaCtx = null; asSel = {}; asExtra = 0; window.__asSalio = false; }
    if (asRondaMonto !== monto) { asRonda = 0; asIdx = 0; asMas = false; asRondaMonto = monto; asSel = {}; asCajaOn = false; asExtra = 0; }
    // Si el celular recargó la página (por ejemplo al ir a WhatsApp y volver), seguimos en la sala donde estábamos
    try { if (!asSalaOn && sessionStorage.getItem("as-sala-on")) { const sl = JSON.parse(sessionStorage.getItem("as-sala") || "null"); if (sl) { asSalaOn = true; asSalaCtx = sl; asModo = "uno"; asPaso = sessionStorage.getItem("as-paso") || "gusto"; asCajaOn = sessionStorage.getItem("as-caja") === "1"; asExtra = +sessionStorage.getItem("as-extra") || 0; try { asSel = JSON.parse(sessionStorage.getItem("as-sel") || "{}") || {}; } catch (e) { asSel = {}; } } } } catch (e) {}
    if (!document.getElementById("fuente-banner")) { const l = document.createElement("link"); l.id = "fuente-banner"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Pacifico&family=Montserrat:wght@600&display=swap"; document.head.appendChild(l); }
    if (!document.getElementById("fuente-caveat")) { const l = document.createElement("link"); l.id = "fuente-caveat"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap"; document.head.appendChild(l); }
    let combos = combosAS(monto);
    if (!combos.length && (filtroAS.per.length || filtroAS.cat.length)) { const g = [filtroAS.per, filtroAS.cat]; filtroAS.per = []; filtroAS.cat = []; combos = combosAS(monto); filtroAS.per = g[0]; filtroAS.cat = g[1]; }
    const sueltos = PRODS.filter(coincideAS).filter(p => noAS(p) && hayStock(p) && +p.precio > 0 && +p.precio <= monto).sort((a, b) => b.precio - a.precio);
    const msgGrupo = `¡Hola Cani Shop! 🎁 Somos un grupo de amigo secreto y queremos pedir varios regalos de ${bsAS(monto)}. ¿Nos ayudan?`;
    app.innerHTML = `<section class="seccion as-pag">
      <div class="as-hero as-hero-claro">
        <div class="as-nieve" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="left:${(i * 47) % 100}%;top:${(i * 29) % 100}%;width:${6 + (i % 3) * 4}px;height:${6 + (i % 3) * 4}px"></i>`).join("")}</div>
        <div class="as-hero-txt">
          <h1><span class="as-h-caps">El regalo perfecto</span><em class="as-h-script">para tu amigo secreto</em></h1>
          <p><b>Desde Bs 15.</b> Con <b>carta</b> y <b>envoltorio</b> incluidos.</p>
          <a class="btn as-hero-btn" href="#as-elige">Empezar</a>
        </div>
        <img class="as-foto" src="amigo-secreto-banner.webp" alt="Regalos kawaii colgando de cintas rojas con lazo" width="900" height="1125" fetchpriority="high">
      </div>

      <div class="as-form-pasos">
      <section class="as-card"><div class="as-card-n">1</div><div class="as-card-c">
      <h2 class="as-tit" id="as-elige"><span class="as-num">1</span>¿Cuál es tu presupuesto?</h2>
      <div class="as-montos" role="group" aria-label="Presupuesto">
        ${montos.map(m => `<a class="as-monto ${m === monto ? "on" : ""}" href="#/amigo-secreto/${m}" aria-current="${m === monto}"><span class="as-solapa"></span><small>hasta</small><b>${bsAS(m)}</b></a>`).join("")}
        <form class="as-otro" id="as-otro"><label for="as-otro-n">¿Otro monto?</label><div><span>${esc(T.moneda)}</span><input id="as-otro-n" type="number" min="15" step="1" inputmode="numeric" placeholder="40" value="${montos.includes(monto) ? "" : monto}"><button type="submit">Ver</button></div></form>
      </div>

      </div></section>
      <section class="as-card"><div class="as-card-n">2</div><div class="as-card-c">
      <div class="as-filtros" id="as-filtros">
        <h2 class="as-tit"><span class="as-num">2</span>¿Qué le gusta? <small class="as-opc">Opcional</small></h2>
        <div class="as-tira as-mosaico" role="group" aria-label="Filtrar por personaje o categoría">
          ${(() => { const AR = { 1: [520, 247, 1], 2: [474, 277, 0], 3: [351, 276, 1], 4: [309, 298, 0], 5: [520, 295, 1], 6: [293, 298, 1], 7: [272, 302, 0], 8: [274, 245, 1], 9: [413, 257, 0], 10: [237, 249, 0], 11: [473, 245, 1] }, ANCHOS = [2, 5, 9, 11], CUADR = [4, 3, 7, 6, 8, 10];
            let calOn = false; const CAL = [[1, 45, 81, 501, 285, 1], [2, 555, 81, 344, 281, 0], [3, 909, 81, 277, 281, 1], [4, 1197, 81, 289, 281, 0], [5, 51, 383, 277, 295, 0], [6, 336, 383, 481, 296, 1], [7, 827, 383, 315, 296, 1], [8, 1149, 383, 336, 295, 0], [9, 45, 698, 224, 257, 1], [10, 276, 698, 237, 257, 0], [11, 514, 698, 352, 257, 0], [12, 871, 698, 217, 257, 0], [13, 1094, 698, 397, 257, 1]];
            const MCAL = [[1, 61, 58, 276, 331, 1], [2, 339, 59, 350, 332, 0], [3, 691, 58, 272, 331, 1], [4, 61, 393, 279, 264, 0], [5, 340, 390, 348, 267, 1], [6, 687, 393, 277, 265, 0], [7, 59, 659, 293, 257, 0], [8, 354, 660, 315, 256, 1], [9, 670, 659, 297, 258, 0], [10, 62, 915, 284, 269, 1], [11, 349, 915, 327, 270, 0], [12, 679, 915, 286, 269, 1], [13, 321, 1186, 383, 276, 0]];
            const mvars = j => { const [n, x, y, w, h, d] = MCAL[j]; cdkm = d; return `;--mbg:url(tile-n-${n}.webp);--mx:${((x - 59) / 908 * 100).toFixed(3)}%;--my:${((y - 58) / 1404 * 100).toFixed(3)}%;--mw:${(w / 908 * 100).toFixed(3)}%;--mh:${(h / 1404 * 100).toFixed(3)}%`; };
            let ki = 0, cdk = 0, cdkm = 0, cpi = 0; const calc = () => { cdk = 0; if (!calOn) return ""; const [n, x, y, w, h, d] = CAL[ki]; cdk = d; const mv = mvars(ki); cpi = ki; ki++; return `;--cbg:url(tile-c-${n}.webp);--cx:${((x - 45) / 1446 * 100).toFixed(3)}%;--cy:${((y - 81) / 874 * 100).toFixed(3)}%;--cw:${(w / 1446 * 100).toFixed(3)}%;--ch:${(h / 874 * 100).toFixed(3)}%;--cd:${d}${mv}`; };
            let ka = 0, kc = 0, kt = 0, ks = 0, kw = 0; const MV = { t: [[2, 260, 404, 1], [7, 267, 327, 0], [8, 262, 325, 0]], s: [[4, 273, 278, 0], [5, 275, 277, 0], [10, 268, 270, 1], [11, 269, 271, 1]], w: [[3, 424, 350, 0], [6, 411, 275, 1], [9, 425, 289, 1], [12, 419, 262, 0]] };
            const tile = (id, on, attr, nombre) => { const n = id === "todos" ? 1 : (nombre.length > 5 ? ANCHOS[ka++ % 4] : CUADR[kc++ % 6]), [w, h, d] = AR[n];
              const cl = id === "todos" ? "t" : nombre.length >= 10 ? "w" : nombre.length >= 7 ? "s" : "t", L = MV[cl], m = id === "todos" ? [1, 260, 413, 1] : L[(cl === "t" ? kt++ : cl === "s" ? ks++ : kw++) % L.length];
              const cc = calc();
              return `<button type="button" class="as-chip as-tile as-m${cl} ${calOn ? "as-cal-t" : ""} ${cdk ? "as-cdk" : ""} ${cdkm ? "as-cdm" : ""} ${calOn ? "as-pi" + cpi : ""} ${d ? "as-d" : ""} ${m[3] ? "as-dm" : ""} ${on ? "on" : ""}" ${id === "todos" ? 'id="as-limpiar"' : ""} aria-pressed="${on}" ${attr} style="background-image:url(tile-gusto-${n}.webp);aspect-ratio:${w}/${h};--bgm:url(tile-v-${m[0]}.webp);--arm:${m[1]}/${m[2]}${cc}"><span>${esc(nombre)}</span></button>`; };
            const sin = !(filtroAS.per.length || filtroAS.cat.length);
            const lista = PERS().map(c => ({ id: c.id, on: filtroAS.per.includes(c.id), attr: `data-asper="${esc(c.id)}"`, nombre: c.nombre })).concat(CATEG().map(c => ({ id: c.id, on: filtroAS.cat.includes(c.id), attr: `data-ascat="${esc(c.id)}"`, nombre: c.nombre })));
            const iH = lista.findIndex(x => /happy\s*box/i.test(x.nombre)), iA = lista.findIndex(x => /^accesorios$/i.test(x.nombre));
            if (iH > -1) { if (iA > -1) { const acc = lista.splice(iA, 1)[0]; lista[iH > iA ? iH - 1 : iH] = acc; } else lista.splice(iH, 1); }
            calOn = lista.length === 12; return tile("todos", sin, "", "Todos") + lista.map(x => tile(x.id, x.on, x.attr, x.nombre)).join(""); })()}
        </div>
      </div>

      </div></section>
      <section class="as-card"><div class="as-card-n">3</div><div class="as-card-c">
      <div class="as-bloque">
        <h2 class="as-tit"><span class="as-num">3</span>Elige tu combo de hasta ${bsAS(monto)}</h2>
        ${combos.length ? `<div class="as-combos">${combos.map((c, k) => k !== asIdx ? "" : `<article class="as-combo">
            <div class="as-combo-fotos as-n${c.items.length}">${c.items.map(p => `<a href="#/producto/${esc(p.id)}" data-asf="${esc(p.id)}"><img src="${esc(mini(foto(p), 480))}" alt="${esc(sinEmoji(p.nombre))}" width="240" height="240" fetchpriority="high" decoding="async"></a>`).join("")}</div>
            <div class="as-combo-txt"><h3>${NOMBRES_COMBO[(k + asRonda * 3) % NOMBRES_COMBO.length] || "Combo"}</h3>
              <ul>${c.items.map(p => `<li><span>${esc(sinEmoji(p.nombre))}</span><b>${bsAS(p.precio)}</b></li>${tieneVar(p) ? `<li class="as-var"><select data-asv="${esc(p.id)}" aria-label="Elige color o personaje de ${esc(sinEmoji(p.nombre))}">${(a => { const k = a.findIndex(v => filtroAS.per.some(id => coincideVarAS(v, nomCatAS(id)))); return a.map((v, n) => `<option value="${esc(v.nombre)}"${n === k ? " selected" : ""}>${esc(v.nombre)}</option>`).join(""); })(libresAS(p))}</select></li>` : ""}`).join("")}<li class="as-incl"><span>Carta impresa + envoltorio</span><b>Gratis</b></li></ul>
              <div class="as-combo-pie"><div><small>Total</small><strong>${bsAS(c.total)}</strong></div><button type="button" class="btn as-llevar" data-combo="${k}">Lo quiero</button></div>
              ${monto - c.total >= polPrecio() ? `<button type="button" class="as-pol-link" data-pol-add>Te alcanza para sumar 4 polaroids</button>` : ""}${monto - c.total >= 1 ? `<p class="as-sobra">Te sobran ${bsAS(monto - c.total)}</p>` : ""}
            </div></article>`).join("")}</div>`
        : `<p class="vacio">Todavía no tenemos combos para este monto. Mira los regalos sueltos de abajo.</p>`}
        ${combos.length > 1 ? `<div class="as-mas"><h3>También te puede gustar</h3><div class="as-mas-fila">${combos.map((c, k) => k === asIdx || (k - asIdx + combos.length) % combos.length > 8 ? "" : `<button type="button" class="as-mini" data-asir="${k}"><span class="as-mini-f">${c.items.map(p => `<img src="${esc(mini(foto(p), 240))}" alt="" loading="lazy" decoding="async">`).join("")}</span><b>${bsAS(c.total)}</b><small>${esc(c.items.map(p => sinEmoji(p.nombre)).join(" + "))}</small></button>`).filter(Boolean).slice(0, 8).join("")}</div></div>` : ""}
        ${combos.length ? `<div class="as-dado-wrap"><button type="button" class="as-dado" id="as-dado"><span class="as-dado-ic" aria-hidden="true">🎲</span> Ver otro combo</button><small class="as-dado-n">Combo ${asIdx + 1} de ${combos.length}</small></div>` : ""}
        <div class="as-caja-wrap"><button type="button" class="as-caja-ir" id="as-caja-ir">Armar mi combo</button></div>
      </div>

      </div></section>
      <section class="as-card"><div class="as-card-n">4</div><div class="as-card-c">
      <div class="as-llega as-escribe">
        <div class="as-llega-cab"><h2><span class="as-num">4</span>Escribe tu carta <small class="as-opc">Opcional</small></h2><p class="as-gratis"><b>Sin costo</b></p></div>
        <div class="as-carta-grid">
          <div class="as-carta-form">
            <label>¿Para quién es?<input id="as-c-para" maxlength="40" placeholder="Su nombre"></label>
            <label>Tu mensaje<textarea id="as-c-msg" rows="4" maxlength="280" placeholder="Ej: ¡Feliz Navidad! Espero que te guste mucho"></textarea></label>
            <label>Firma<input id="as-c-de" maxlength="40" placeholder="Si lo dejas vacío: Tu amigo secreto"></label>
          </div>
          <div class="as-prev-wrap">
            <p class="as-prev-tit">Así se verá tu carta</p>
            <div class="as-prev" id="as-prev-pg"><img src="amigo-carta-fondo.webp" alt="" width="1536" height="1024" loading="lazy"><div class="as-prev-msg"></div><div class="as-prev-para"></div><div class="as-prev-de"></div></div>
          </div>
        </div>
      </div>

      </div></section>
      </div>

      <div class="pol-promo">
        <img class="pol-promo-foto" src="polaroids-banner.webp" alt="Una mano sostiene cuatro polaroids frente al árbol de Navidad" width="1400" height="933" loading="lazy">
        <div class="pol-promo-txt"><span class="pol-colab">En colaboración con <b>Sophia Print</b></span><h2>Súmale recuerdos <small class="as-opc">Opcional</small></h2><p>4 polaroids con tus fotos por <b>${bs(polPrecio())}</b>. Van en una bolsita con el regalo.</p>
          <button type="button" class="btn pol-promo-btn" data-pol-add>Elegir mis fotos</button></div>
      </div>

      <div class="as-grupo as-grupo2">
        <div class="as-g-izq">
          <img src="cani-charla.webp" alt="">
          <div>
            <h2>Armamos el amigo secreto de todo tu grupo</h2>
            <p class="as-g-regalo"><b>Desde 4 regalos:</b> te regalamos 4 polaroids para tu compra</p>
          </div>
        </div>
        <form class="as-g-form" id="as-g-form">
          <label>¿Cuántos regalos?<input type="number" id="as-g-n" min="4" step="1" inputmode="numeric" placeholder="4" value="4"></label>
          <label>Presupuesto por persona<input type="number" id="as-g-m" min="15" step="1" inputmode="numeric" placeholder="${esc(String(monto))}" value="${esc(String(monto))}"></label>
          <label>¿Para cuándo lo necesitas?<input type="text" id="as-g-f" placeholder="Ej: 20 de diciembre" maxlength="40"></label>
          <button class="btn btn-wa" type="submit">Pedir presupuesto para mi grupo</button>
          <small>Se abre WhatsApp</small>
        </form>
      </div>
    </section>`;
    { const ir = app.querySelector(".as-hero-btn"); if (ir) ir.onclick = e => { e.preventDefault(); const b = $("#asw-seguir"); if (b) b.click(); }; }
    try { localStorage.setItem("as-pedido", "1"); } catch (e) {}
    { const d = $("#as-dado"); if (d) d.onclick = () => { asIdx++; if (asIdx >= combos.length) { asIdx = 0; asRonda++; } d.classList.add("rueda"); setTimeout(() => amigoSecreto(monto), 380); }; }
    app.querySelectorAll("[data-asir]").forEach(b => b.onclick = () => { asIdx = +b.dataset.asir; amigoSecreto(monto); const t = $(".as-combos"); if (t) t.scrollIntoView({ behavior: "smooth", block: "center" }); });
    { const v = $("#as-vermas"); if (v) v.onclick = () => { asMas = !asMas; const y = window.scrollY; amigoSecreto(monto); window.scrollTo(0, y); }; }
    { const pg = $("#as-prev-pg"), ids = { as_para: "#as-c-para", as_msg: "#as-c-msg", as_firma: "#as-c-de" };
      if (pg) {
        const leer = () => { const o = {}; for (const k in ids) o[k] = ($(ids[k]).value || ""); return o; };
        let g = null; try { g = JSON.parse(sessionStorage.getItem("as-carta") || "null"); } catch (e) {}
        if (g) for (const k in ids) $(ids[k]).value = g[k] || "";
        const pintar = () => { const o = leer(); try { sessionStorage.setItem("as-carta", JSON.stringify(o)); } catch (e) {} if (window.__pintarCarta) window.__pintarCarta(pg, o); };
        Object.values(ids).forEach(i => $(i).addEventListener("input", pintar));
        setTimeout(pintar, 60); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(pintar, 50));
      } }
    const alt = (L, id) => { asMas = false; asRonda = 0; asIdx = 0; const k = L.indexOf(id); k >= 0 ? L.splice(k, 1) : L.push(id); guardarFiltroAS(); amigoSecreto(monto); };
    app.querySelectorAll("[data-asper]").forEach(b => b.onclick = () => alt(filtroAS.per, b.dataset.asper));
    app.querySelectorAll("[data-ascat]").forEach(b => b.onclick = () => alt(filtroAS.cat, b.dataset.ascat));
    { const q = $("#as-limpiar"); if (q) q.onclick = () => { asRonda = 0; asIdx = 0; filtroAS.per = []; filtroAS.cat = []; guardarFiltroAS(); amigoSecreto(monto); }; }
    app.querySelectorAll("select[data-asv]").forEach(sel => { const sync = () => { const p = PRODS.find(x => String(x.id) === sel.dataset.asv), v = p && (p.variantes || []).find(x => x.nombre === sel.value), im = sel.closest(".as-combo").querySelector(`a[data-asf="${CSS.escape(sel.dataset.asv)}"] img`); if (im && p) im.src = (v && v.imagen) || foto(p); }; sel.addEventListener("change", sync); sync(); });
    app.querySelectorAll("[data-combo]").forEach(b => b.onclick = () => { const c = combos[+b.dataset.combo]; c.items.forEach(p => { const sel = tieneVar(p) ? b.closest(".as-combo").querySelector(`select[data-asv="${CSS.escape(String(p.id))}"]`) : null; agregar(p.id, sel ? sel.value : null, 1); }); setTimeout(() => abrir(true), 250); });
    { const g = $("#as-g-form"); if (g) g.onsubmit = e => { e.preventDefault(); const n = Math.max(4, Math.round(+$("#as-g-n").value) || 4), m = Math.max(15, Math.round(+$("#as-g-m").value) || monto), fe = ($("#as-g-f").value || "").trim(); window.open(waURL(`¡Hola Cani Shop! 🎁 Somos un grupo de amigo secreto: queremos ${n} regalos de hasta ${bsAS(m)} cada uno${fe ? ", para el " + fe : ""}. ¿Nos arman el presupuesto? (Vi que por 4 regalos o más van 4 polaroids de regalo 📸)`), "_blank", "noopener"); }; }
    const f = $("#as-otro"); f.onsubmit = e => { e.preventDefault(); const n = Math.round(+$("#as-otro-n").value); if (n >= 15) location.hash = "#/amigo-secreto/" + n; };

    // ---- Paso a paso estilo Scoops: una pantalla por paso, Cani habla, botón Continuar ----
    { const hero = app.querySelector(".as-hero"), grupo = app.querySelector(".as-grupo2"), cards = [...app.querySelectorAll(".as-card")], pol = app.querySelector(".pol-promo"), sec = app.querySelector(".as-pag");
      if (hero && pol && grupo && cards.length === 4 && sec) {
        const bub = t => `<p class="asw-sub">${esc(t)}</p>`;
        const mk = (nodos, k) => { const d = document.createElement("div"); d.className = "asw-paso"; d.dataset.k = k; nodos[0].before(d); nodos.forEach(n => d.appendChild(n)); return d; };
        const FR = { pres: "Elige un presupuesto y armamos tu regalo.", gusto: "Puedes elegir varios. Si no sabes, sigue.", combo: combos.length ? "Toca el dado para ver más combos." : (asSalaOn ? "No encontramos combos con sus gustos. Arma tu combo y elige tú." : "No hay combos de este monto. Prueba con otro presupuesto."), carta: "💌 La carta es un extra y no tiene ningún costo. La imprimimos y va con tu regalo.", pol: "Es opcional. 4 fotos con marco blanco." };
        if (asSalaOn && asSalaCtx) FR.gusto = (asSalaCtx.gustos ? "Armamos tu regalo con sus gustos." : "No dijo qué le gusta. Elige tú.");
        ["pres", "gusto", "combo", "carta"].forEach((k, i) => { const c = cards[i], h = c.querySelector("h2"); (h.closest(".as-llega-cab") || h).insertAdjacentHTML("afterend", bub(FR[k])); });
        if (asSalaOn && asSalaCtx) { const h = cards[1].querySelector("h2"); h.innerHTML = `A <span class="sl-nom">${esc(nomCorto(asSalaCtx.para) || "tu amigo secreto")}</span> le gusta…`;
          const gl = String(asSalaCtx.gustos || "").split(",").map(x => x.trim()).filter(Boolean);
          if (gl.length) { const mos = cards[1].querySelector(".as-mosaico"); mos.outerHTML = `<div class="sl-ficha" role="note"><div class="sl-ficha-t">Sus gustos ya están elegidos</div><div class="sl-likes" aria-label="Sus gustos">${gl.map(g => `<span class="sl-like">♡ ${esc(g)}</span>`).join("")}</div><p class="sl-likes-n">No tienes que tocar nada aquí. Solo te mostraremos regalos de estos gustos para que le encante.</p></div>`; } }
        pol.insertAdjacentHTML("beforebegin", `<h2 class="as-tit asw-h">¿Quieres sumar polaroids?</h2>` + bub(FR.pol)); const polBub = pol.previousElementSibling, polTit = polBub.previousElementSibling;
        grupo.insertAdjacentHTML("beforebegin", `<h2 class="as-tit asw-h">Para grupos de amigos</h2>` + bub("Cuéntanos cuántos son y armamos el presupuesto."));
        const modo = document.createElement("div");
        modo.innerHTML = `<h2 class="as-tit asw-h">Amigo secreto</h2>${bub("¿Es para una persona o para todo un grupo?")}
          <div class="asw-modos" role="radiogroup" aria-label="Tipo de amigo secreto">
            <button type="button" class="asw-modo" data-m="uno" role="radio"><img class="asw-sobre" src="amigo-sobre.webp" alt="" width="732" height="760"><span class="asw-modo-t"><b>Para una persona</b><small>Un regalo armado con carta y envoltorio</small></span></button>
            <button type="button" class="asw-modo" data-m="grupo" role="radio"><img class="asw-sobre asw-atras-i" src="amigo-sobre.webp" alt="" width="732" height="760"><img class="asw-sobre asw-atras-d" src="amigo-sobre.webp" alt="" width="732" height="760"><img class="asw-sobre" src="amigo-sobre.webp" alt="" width="732" height="760"><span class="asw-modo-t"><b>Para grupos de amigos</b><small>Desde 4 regalos: 4 polaroids gratis</small></span></button>
          </div>`;
        sec.querySelector(".as-form-pasos").before(modo);
        const todosCaja = PRODS.filter(p => noAS(p) && hayStock(p) && +p.precio > 0 && +p.precio <= monto + 60).sort((a, b) => b.precio - a.precio).slice(0, 150);
        const caja = document.createElement("div");
        caja.innerHTML = `<div class="cj-fijo"><div class="cj-cab"><h2 class="as-tit asw-h">Arma tu propio combo</h2><div class="cj-pres"><span class="cj-lim">Límite de tu combo</span><span class="cj-step"><button type="button" id="cj-menos" aria-label="Bajar el límite 10 bolivianos">−</button><b id="cj-tope">${bsAS(monto + asExtra)}</b><button type="button" id="cj-mas" aria-label="Subir el límite 10 bolivianos">+10</button></span></div></div><div class="cj-band" id="cj-band" aria-live="polite"></div></div><p class="asw-sub">Toca los regalos que quieras. La carta y el envoltorio van sin costo.</p>
          <div class="cj-bus"><input type="search" id="cj-q" placeholder="Buscar regalos…" aria-label="Buscar regalos"><select id="cj-ord" aria-label="Ordenar"><option value="mayor">Mayor precio</option><option value="menor">Menor precio</option></select></div>
          ${asSalaOn && (filtroAS.per.length || filtroAS.cat.length) ? `<p class="cj-nota">Regalos de lo que le gusta a <b>${esc(nomCorto((asSalaCtx || {}).para) || "tu amigo secreto")}</b> <button type="button" class="cj-todo" id="cj-todo" hidden>Ver todo el catálogo</button></p>` : ""}
          <div class="cj-chips" id="cj-chips" ${asSalaOn && (filtroAS.per.length || filtroAS.cat.length) ? "hidden" : ""} role="group" aria-label="Filtrar por personaje o categoría">${PERS().concat(CATEG()).filter(c => !/happy\s*box/i.test(c.nombre)).map(c => `<button type="button" class="cj-chip-f ${filtroAS.per.includes(c.id) || filtroAS.cat.includes(c.id) ? "on" : ""}" data-f="${esc(c.id)}" data-tp="${PERS().some(x => x.id === c.id) ? "per" : "cat"}">${esc(c.nombre)}</button>`).join("")}</div>
          <div class="cj-grid" id="cj-grid">${todosCaja.map(p => `<div class="cj-p" data-cj="${esc(p.id)}" data-pr="${+p.precio}" data-t="${esc(textoAS(p))}" data-c="${esc((p.categorias || []).join(","))}" role="button" tabindex="0" aria-pressed="false"><img src="${esc(mini(foto(p), 240))}" alt="" loading="lazy" decoding="async"><b>${esc(sinEmoji(p.nombre))}</b><span class="cj-pr">${bsAS(p.precio)}</span>${tieneVar(p) ? `<select class="cj-v" data-cjv="${esc(p.id)}" aria-label="Elige color o personaje">${(p.variantes || []).map(v => `<option value="${esc(v.nombre)}">${esc(v.nombre)}</option>`).join("")}</select>` : ""}<i class="cj-ok">✓</i></div>`).join("") || `<p class="vacio">No hay regalos de este monto por ahora.</p>`}</div><p class="vacio cj-nada" id="cj-nada" hidden>No encontramos regalos con eso. Prueba otra palabra o quita un filtro.</p>`;
        cards[3].before(caja);
        const P = { portada: mk([hero], "portada"), modo: mk([modo], "modo"), pres: mk([cards[0]], "pres"), gusto: mk([cards[1]], "gusto"), combo: mk([cards[2]], "combo"), caja: mk([caja], "caja"), carta: mk([cards[3]], "carta"), pol: mk([polTit, polBub, pol], "pol"), grupo: mk([...(grupo.previousElementSibling ? [grupo.previousElementSibling.previousElementSibling, grupo.previousElementSibling] : []), grupo].filter(Boolean), "grupo") };
        const ruta = () => asSalaOn ? (asCajaOn ? ["gusto", "combo", "caja", "carta", "pol"] : ["gusto", "combo", "carta", "pol"]) : asModo === "grupo" ? ["portada", "modo", "grupo"] : asCajaOn ? ["portada", "modo", "pres", "gusto", "combo", "caja", "carta", "pol"] : ["portada", "modo", "pres", "gusto", "combo", "carta", "pol"];
        const guardaEstado = () => { if (!asSalaOn) return; try { sessionStorage.setItem("as-paso", asPaso); sessionStorage.setItem("as-caja", asCajaOn ? "1" : "0"); sessionStorage.setItem("as-sel", JSON.stringify(asSel)); sessionStorage.setItem("as-extra", String(asExtra)); } catch (e) {} };
        const tope = () => monto + asExtra;
        const selIds = () => Object.keys(asSel).filter(id => caja.querySelector(`.cj-p[data-cj="${CSS.escape(id)}"]`)), sumaSel = () => selIds().reduce((t, id) => t + (+(PRODS.find(p => String(p.id) === id) || {}).precio || 0), 0);
        const totalAct = () => asCajaOn ? sumaSel() : (combos.length ? combos[asIdx].total : null);
        const pintaBand = () => { const b = caja.querySelector("#cj-band"), ids = selIds(); if (!ids.length) { b.innerHTML = `<div class="cj-bh"><b>Tu combo</b><span class="cj-vacia">Vacío · toca los regalos que quieras</span></div>`; return; }
          const usado = sumaSel();
          b.innerHTML = `<div class="cj-bh"><b>Tu combo · ${ids.length} ${ids.length === 1 ? "regalo" : "regalos"}</b><span class="cj-resta">Llevas <strong>${bsAS(usado)}</strong> · te quedan <strong>${bsAS(Math.max(0, tope() - usado))}</strong></span></div><div class="cj-fila">${ids.map(id => { const p = PRODS.find(x => String(x.id) === id); return `<span class="cj-chip"><img src="${esc(foto(p))}" alt=""><span><b>${esc(sinEmoji(p.nombre))}</b><small>${asSel[id].v ? esc(asSel[id].v) + " · " : ""}${bsAS(p.precio)}</small></span><button type="button" data-cjq="${esc(id)}" aria-label="Quitar ${esc(sinEmoji(p.nombre))}" title="Quitar del combo">×</button></span>`; }).join("")}</div>`;
          b.querySelectorAll("[data-cjq]").forEach(x => x.onclick = () => { const id = x.dataset.cjq; delete asSel[id]; const t = caja.querySelector(`.cj-p[data-cj="${CSS.escape(id)}"]`); if (t) { t.classList.remove("on"); t.setAttribute("aria-pressed", "false"); } pintaTotal(); btn.classList.toggle("apagado", asPaso === "caja" && !selIds().length); }); };
        const pintaTotal = () => { const t = totalAct(), n = asCajaOn ? selIds().length : 0; $("#asw-total b").textContent = t === null ? "—" : bsAS(t); guardaEstado(); $("#asw-total small").textContent = n ? "Total · " + n + (n === 1 ? " regalo" : " regalos") : "Total"; pintaBand(); };
        const filtrarCaja = () => { const q = sinAcento(caja.querySelector("#cj-q").value.trim()), act = [...caja.querySelectorAll(".cj-chip-f.on")], per = act.filter(x => x.dataset.tp === "per"), cat = act.filter(x => x.dataset.tp === "cat"); let n = 0;
          caja.querySelectorAll(".cj-p").forEach(el => { const ids = el.dataset.c.split(","), t = el.dataset.t;
            const okP = !per.length || per.some(x => ids.includes(x.dataset.f) || t.includes(sinAcento(nomCatAS(x.dataset.f)))), okC = !cat.length || cat.some(x => ids.includes(x.dataset.f)), okQ = !q || t.includes(q);
            const uni = per.length || cat.length, hit = per.some(x => ids.includes(x.dataset.f) || t.includes(sinAcento(nomCatAS(x.dataset.f)))) || cat.some(x => ids.includes(x.dataset.f)), ver = (uni ? hit : okP && okC) && okQ && +el.dataset.pr <= tope(); el.hidden = !ver; if (ver) n++; });
          if (!n && !q && (per.length || cat.length)) caja.querySelectorAll(".cj-p").forEach(el => { const ver = +el.dataset.pr <= tope(); el.hidden = !ver; if (ver) n++; });
          caja.querySelector("#cj-nada").hidden = n > 0; const td = caja.querySelector("#cj-todo"); if (td) td.hidden = n >= 4; };
        const ordenarCaja = () => { const g = caja.querySelector("#cj-grid"), men = caja.querySelector("#cj-ord").value === "menor"; [...g.children].sort((a, b) => men ? a.dataset.pr - b.dataset.pr : b.dataset.pr - a.dataset.pr).forEach(x => g.appendChild(x)); };
        caja.querySelector("#cj-q").oninput = filtrarCaja; caja.querySelector("#cj-ord").onchange = ordenarCaja;
        caja.querySelectorAll(".cj-chip-f").forEach(b => b.onclick = () => { b.classList.toggle("on"); filtrarCaja(); });
        { const td = caja.querySelector("#cj-todo"); if (td) td.onclick = () => { caja.querySelectorAll(".cj-chip-f.on").forEach(x => x.classList.remove("on")); caja.querySelector("#cj-chips").hidden = false; td.parentElement.hidden = true; filtrarCaja(); }; }
        const pintaTope = () => { caja.querySelector("#cj-tope").textContent = bsAS(tope()); caja.querySelector("#cj-menos").disabled = asExtra <= 0 || tope() - 10 < sumaSel(); caja.querySelector("#cj-mas").disabled = asExtra >= 60; filtrarCaja(); };
        caja.querySelector("#cj-mas").onclick = () => { if (asExtra < 60) { asExtra += 10; pintaTope(); } };
        caja.querySelector("#cj-menos").onclick = () => { if (asExtra > 0 && tope() - 10 >= sumaSel()) { asExtra -= 10; pintaTope(); } };
        pintaTope();
        caja.querySelectorAll(".cj-p").forEach(el => { const id = el.dataset.cj, v = el.querySelector("select"), sel = !!asSel[id];
          if (sel) { el.classList.add("on"); el.setAttribute("aria-pressed", "true"); if (v && asSel[id].v) v.value = asSel[id].v; }
          const alt = () => { if (asSel[id]) { delete asSel[id]; } else { const p = PRODS.find(x => String(x.id) === id); if (sumaSel() + (+p.precio) > tope()) { toast("Pasarías tu presupuesto de " + bsAS(tope()) + ". Puedes subir tu límite con +10"); return; } asSel[id] = { v: v ? v.value : null }; } el.classList.toggle("on", !!asSel[id]); el.setAttribute("aria-pressed", !!asSel[id]); pintaTotal(); btn.classList.toggle("apagado", asPaso === "caja" && !selIds().length); };
          el.onclick = e => { if (e.target.closest("select")) return; alt(); }; el.onkeydown = e => { if (e.target.closest("select")) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); alt(); } };
          if (v) v.onchange = () => { if (asSel[id]) { asSel[id].v = v.value; pintaBand(); } }; });
        sec.classList.add("asw");
        sec.insertAdjacentHTML("afterbegin", `<div class="asw-top"><a class="asw-x" href="${asSalaOn && asSalaCtx ? "#/sala/" + esc(asSalaCtx.codigo) : "#/"}" aria-label="Salir"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></a><div class="asw-barra"><i id="asw-fill"></i></div><div class="asw-cont"><span id="asw-n">1</span>/<span id="asw-t">7</span></div></div>`);
        sec.insertAdjacentHTML("beforeend", `<div class="asw-pie"><div class="asw-fila">
          <button type="button" class="asw-atras" id="asw-atras" aria-label="Paso anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>
          <div class="asw-total" id="asw-total"><small>Total</small><b>${combos.length ? bsAS(combos[asIdx].total) : "—"}</b></div>
          <button type="button" class="asw-btn" id="asw-seguir"><span>Continuar</span></button></div></div>`);
        const llevar = () => { if (asCajaOn && selIds().length) { selIds().forEach(id => agregar(id, asSel[id].v || null, 1)); setTimeout(() => abrir(true), 250); return; } const c = combos[asIdx]; if (!c) return; const card = app.querySelector(".as-combo"); c.items.forEach(p => { const sel = tieneVar(p) && card ? card.querySelector(`select[data-asv="${CSS.escape(String(p.id))}"]`) : null; agregar(p.id, sel ? sel.value : null, 1); }); setTimeout(() => abrir(true), 250); };
        const btn = $("#asw-seguir"), gform = $("#as-g-form");
        const marcar = () => app.querySelectorAll(".asw-modo").forEach(x => { const on = x.dataset.m === asModo; x.classList.toggle("sel", on); x.setAttribute("aria-checked", on); });
        app.querySelectorAll(".asw-modo").forEach(x => x.onclick = () => { if (x.dataset.m === "grupo") { location.hash = "#/sala"; return; } asModo = x.dataset.m; marcar(); ver(); });
        const ver = () => {
          const R = ruta(); if (!R.includes(asPaso)) asPaso = "portada"; guardaEstado();
          const i = R.indexOf(asPaso), k = asPaso;
          Object.entries(P).forEach(([n, el]) => el.hidden = n !== k);
          $("#asw-n").textContent = i + 1; $("#asw-t").textContent = R.length; $("#asw-fill").style.width = ((i + 1) / R.length * 100) + "%";
          $("#asw-atras").style.visibility = i || asSalaOn ? "visible" : "hidden";
          $("#asw-total").style.visibility = (k === "combo" || k === "caja" || k === "carta" || k === "pol") && (combos.length || asCajaOn) ? "visible" : "hidden"; pintaTotal();
          const ultimo = i === R.length - 1;
          btn.querySelector("span").textContent = k === "portada" ? "Empezar" : k === "grupo" ? "Pedir presupuesto por WhatsApp" : k === "pol" ? "Agregar mi regalo al carrito" : "Continuar";
          btn.classList.toggle("apagado", (k === "modo" && !asModo) || (k === "combo" && !combos.length && !asCajaOn) || (k === "caja" && !selIds().length));
          P[k].classList.remove("asw-in"); void P[k].offsetWidth; P[k].classList.add("asw-in");
        };
        btn.onclick = () => {
          if (asPaso === "combo") asCajaOn = false;
          const R = ruta(), i = R.indexOf(asPaso);
          if (asPaso === "modo" && !asModo) { toast("Elige una opción"); return; }
          if (asPaso === "combo" && !combos.length) { toast("No hay combos para este monto"); return; }
          if (asPaso === "caja" && !selIds().length) { toast("Toca al menos un regalo"); return; }
          if (asPaso === "grupo") { if (gform.reportValidity()) gform.requestSubmit(); return; }
          if (asPaso === "pol") { llevar(); return; }
          if (i < R.length - 1) { asPaso = R[i + 1]; ver(); window.scrollTo(0, 0); }
        };
        $("#asw-atras").onclick = () => { const R = ruta(), i = R.indexOf(asPaso); if (i === 0 && asSalaOn && asSalaCtx) { location.hash = "#/sala/" + asSalaCtx.codigo; return; } if (i > 0) { asPaso = R[i - 1]; ver(); window.scrollTo(0, 0); } };
        { const ir = $("#as-caja-ir"); if (ir) ir.onclick = () => { asCajaOn = true; asSel = {}; caja.querySelectorAll(".cj-p.on").forEach(x => { x.classList.remove("on"); x.setAttribute("aria-pressed", "false"); }); pintaTotal(); asPaso = "caja"; ver(); window.scrollTo(0, 0); }; }
        marcar(); ver();
      } }
  }


  // ---------- Salas de amigo secreto (código tipo "sala") ----------
  async function salaRpc(fn, args) {
    const r = await fetch(`${SB.url.replace(/\/$/, "")}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}`, "Content-Type": "application/json" }, body: JSON.stringify(args) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j && j.message) || "No se pudo, intenta otra vez");
    return j;
  }
  const salaTok = c => { try { return localStorage.getItem("sala-" + c) || ""; } catch (e) { return ""; } };
  const salaGuardar = (c, t) => { try { localStorage.setItem("sala-" + c, t); const L = JSON.parse(localStorage.getItem("salas-mias") || "[]").filter(x => x !== c); L.unshift(c); localStorage.setItem("salas-mias", JSON.stringify(L.slice(0, 6))); } catch (e) {} };
  const gustosChips = () => PERS().concat(CATEG()).filter(c => !/happy\s*box/i.test(c.nombre)).map(c => `<button type="button" class="sl-gusto" data-g="${esc(c.nombre)}">${esc(c.nombre)}</button>`).join("");
  const leerGustos = root => [...root.querySelectorAll(".sl-gusto.on")].map(b => b.dataset.g).join(", ");
  const galleta = i => `<img src="galleta-${(i % 12) + 1}.webp" alt="" width="140" height="160">`;
  const SLOTS = [[34, 63], [64, 64], [23, 86], [74, 87], [12, 66], [88, 64], [47, 52], [27, 53], [73, 54], [8, 88], [92, 90]];
  const SLOTSM = [[27, 66], [73, 66], [16, 85], [84, 85], [50, 91], [36, 57], [55, 56], [8, 74], [92, 74], [28, 92], [72, 92]];
  const escena = (personas, yo) => `<div class="sl-sala"><picture><source media="(max-width:820px)" srcset="sala-fondo-v.webp"><img src="sala-fondo.webp" alt="" width="1400" height="788"></picture>${personas.slice(0, SLOTS.length).map((n, i) => `<div class="sl-gal ${n === yo ? "yo" : ""}" style="--x:${SLOTS[i][0]}%;--y:${SLOTS[i][1]}%;--xm:${SLOTSM[i][0]}%;--ym:${SLOTSM[i][1]}%">${galleta(i)}<span>${esc(n)}</span></div>`).join("")}</div>${personas.length > SLOTS.length ? `<p class="sl-mas">y ${personas.length - SLOTS.length} más: ${personas.slice(SLOTS.length).map(esc).join(", ")}</p>` : ""}`;
  function sala(arg) {
    clearInterval(salaReloj);
    const cod = String(arg || "").toUpperCase().replace(/[^A-Z0-9-]/g, "");
    const top = `<div class="sl-top"><a class="asw-x" href="#/amigo-secreto" aria-label="Salir"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></a><span>Sala de amigo secreto</span></div>`;
    const envolver = (html, ancha) => { app.innerHTML = `<section class="seccion sl-pag ${ancha ? "sl-ancha" : ""}">${top}<div class="sl-cont">${html}</div></section>`; };
    if (!SB.url || !SB.key) { envolver(`<p class="vacio">Las salas estarán listas muy pronto.</p>`); return; }
    const ligar = root => root.querySelectorAll(".sl-gusto").forEach(b => b.onclick = () => b.classList.toggle("on"));
    // ---- inicio ----
    if (!cod) {
      let mias = []; try { mias = JSON.parse(localStorage.getItem("salas-mias") || "[]"); } catch (e) {}
      envolver(`<div class="sl-sala sl-sala-ban"><img src="sala-fondo.webp" alt="" width="1400" height="788"></div><h1 class="sl-h">Amigo secreto en grupo</h1><p class="sl-sub">Crea una sala, comparte el código y cada persona recibe a quién regalarle. Sin cuentas.</p>
        <div class="sl-cards"><button type="button" class="sl-card sl-crear" id="sl-nueva"><span class="sl-ico">🍪</span><b>Crear una sala</b><small>Tú la organizas y compartes el código</small></button>
        <form class="sl-card sl-unir" id="sl-cod"><span class="sl-ico">🔑</span><b>Tengo un código</b><input id="sl-c" maxlength="9" placeholder="CANI-7K2" autocapitalize="characters" autocomplete="off"><button class="btn" type="submit">Entrar</button></form></div>
        ${mias.length ? `<p class="sl-mias">Tus salas: ${mias.map(c => `<a href="#/sala/${esc(c)}">${esc(c)}</a>`).join(" · ")}</p>` : ""}`);
      $("#sl-nueva").onclick = () => { location.hash = "#/sala/nueva"; };
      $("#sl-cod").onsubmit = e => { e.preventDefault(); const v = $("#sl-c").value.toUpperCase().replace(/[^A-Z0-9-]/g, ""); if (v.length >= 5) location.hash = "#/sala/" + v; else toast("Escribe el código completo"); };
      return;
    }
    // ---- crear ----
    if (cod === "NUEVA") {
      const montos = (AS.montos || [30, 50, 80, 100]).map(Number).filter(n => n > 0); let pres = montos[1] || montos[0] || 50, modo = "sorteo";
      envolver(`<h1 class="sl-h">Crea tu sala</h1>
        <form class="sl-form" id="sl-f">
          <label>Nombre del grupo<input name="nombre" maxlength="40" required placeholder="Ej: Oficina, Primos, Colegio 2015"></label>
          <label>Tu nombre<input name="yo" maxlength="30" required placeholder="¿Cómo te llamas?"></label>
          <label>Tu PIN de 4 números <small>Es tu llave: si cambias de celular o se cierra la página, con tu nombre y este PIN vuelves a tu lugar. No lo compartas.</small><input name="pin" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" required placeholder="1234" autocomplete="off"></label>
          <div class="sl-campo"><span>Presupuesto por regalo</span><div class="sl-montos">${montos.map(m => `<button type="button" class="sl-monto ${m === pres ? "on" : ""}" data-m="${m}">${bsAS(m)}</button>`).join("")}<input type="number" id="sl-otro" min="15" step="1" inputmode="numeric" placeholder="Otro"></div></div>
          <label>Fecha del intercambio<input name="fecha" maxlength="40" placeholder="Ej: 20 de diciembre"></label>
          <div class="sl-campo"><span>¿Cómo se sortea?</span><div class="sl-modos"><button type="button" class="sl-modo on" data-md="sorteo"><b>Sorteamos aquí</b><small>La página asigna a cada persona</small></button><button type="button" class="sl-modo" data-md="manual"><b>Ya hicimos el sorteo</b><small>Cada una pone a quién le tocó</small></button></div></div>
          <label class="sl-manual" hidden>¿A quién te tocó a ti?<input name="asig" maxlength="30" placeholder="Su nombre"></label>
          <div class="sl-campo"><span>¿Qué te gusta? <small>(opcional, para que tu amiga secreta te regale algo lindo)</small></span><div class="sl-gustos">${gustosChips()}</div></div>
          <button class="btn sl-go" type="submit">Crear sala</button>
        </form>`);
      const F = $("#sl-f"); ligar(F);
      F.querySelectorAll(".sl-monto").forEach(b => b.onclick = () => { pres = +b.dataset.m; F.querySelectorAll(".sl-monto").forEach(x => x.classList.toggle("on", x === b)); $("#sl-otro").value = ""; });
      $("#sl-otro").oninput = e => { const v = Math.round(+e.target.value); if (v >= 15) { pres = v; F.querySelectorAll(".sl-monto").forEach(x => x.classList.remove("on")); } };
      F.querySelectorAll(".sl-modo").forEach(b => b.onclick = () => { modo = b.dataset.md; F.querySelectorAll(".sl-modo").forEach(x => x.classList.toggle("on", x === b)); F.querySelector(".sl-manual").hidden = modo !== "manual"; });
      F.onsubmit = async e => { e.preventDefault(); const btn = F.querySelector(".sl-go"); btn.disabled = true;
        try { const d = new FormData(F), r = await salaRpc("sala_crear", { p_nombre: d.get("nombre"), p_yo: d.get("yo"), p_presupuesto: pres, p_fecha: d.get("fecha") || "", p_modo: modo, p_gustos: leerGustos(F), p_asignado: modo === "manual" ? (d.get("asig") || "") : "", p_pin: String(d.get("pin") || "") });
          salaGuardar(r.codigo, r.token); location.hash = "#/sala/" + r.codigo; } catch (x) { toast(x.message); btn.disabled = false; } };
      return;
    }
    // ---- sala ----
    const tok = salaTok(cod);
    const linkSala = `${location.origin}${location.pathname}#/sala/${cod}`;
    const cargar = async (silencio) => {
      let d; try { d = await salaRpc("sala_estado", { p_codigo: cod, p_token: tok }); } catch (x) { if (!silencio) envolver(`<h1 class="sl-h">Sala no encontrada</h1><p class="sl-sub">${esc(x.message)}. Revisa el código.</p><a class="btn" href="#/sala">Volver</a>`); return null; }
      return d;
    };
    const pintar = d => {
      const S = d.sala, yo = d.yo;
      if (!yo) {  // unirse
        envolver(`<h1 class="sl-h">${esc(S.nombre)}</h1><p class="sl-sub">Regalos de hasta <b>${bsAS(S.presupuesto)}</b>${S.fecha ? ` · ${esc(S.fecha)}` : ""} · ${d.personas.length} ${d.personas.length === 1 ? "persona" : "personas"} en la sala</p>
          ${S.estado === "sorteada" && S.modo === "sorteo" ? `<p class="sl-aviso">Esta sala ya hizo el sorteo. Si ya estabas en ella, entra con tu PIN. Si eres nueva, pídele a quien la creó que la reabra.</p>` : `<form class="sl-form" id="sl-j">
          <label>Tu nombre<input name="yo" maxlength="30" required placeholder="¿Cómo te llamas?"></label>
          <label>Tu PIN de 4 números <small>Es tu llave: si cambias de celular o se cierra la página, con tu nombre y este PIN vuelves a tu lugar. No lo compartas.</small><input name="pin" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" required placeholder="1234" autocomplete="off"></label>
          ${S.modo === "manual" ? `<label>¿A quién te tocó?<input name="asig" maxlength="30" required placeholder="Su nombre"></label>` : ""}
          <div class="sl-campo"><span>¿Qué te gusta? <small>(opcional)</small></span><div class="sl-gustos">${gustosChips()}</div></div>
          <button class="btn sl-go" type="submit">Entrar a la sala</button></form>`}
          <div class="sl-rec"><button type="button" class="sl-link2" id="sl-rec-b">Ya estoy en esta sala</button><form class="sl-form sl-rec-f" id="sl-r" hidden><label>Tu nombre<input name="yo" maxlength="30" required placeholder="Como te registraste"></label><label>Tu PIN<input name="pin" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" required placeholder="1234" autocomplete="off"></label><button class="btn sl-go" type="submit">Volver a mi sala</button></form></div>`);
        { const rb = $("#sl-rec-b"), R = $("#sl-r"); if (S.estado === "sorteada" && S.modo === "sorteo") { rb.hidden = true; R.hidden = false; } else rb.onclick = () => { R.hidden = !R.hidden; };
          R.onsubmit = async e => { e.preventDefault(); const b = R.querySelector(".sl-go"); b.disabled = true; try { const f = new FormData(R), r = await salaRpc("sala_recuperar", { p_codigo: cod, p_nombre: f.get("yo"), p_pin: String(f.get("pin") || "") }); if (r.error) throw new Error(r.error); salaGuardar(cod, r.token); sala(cod); } catch (x) { toast(x.message); b.disabled = false; } }; }
        const J = $("#sl-j"); if (J) { ligar(J); J.onsubmit = async e => { e.preventDefault(); const b = J.querySelector(".sl-go"); b.disabled = true; b.textContent = "Entrando…"; try { const f = new FormData(J), r = await salaRpc("sala_unirse", { p_codigo: cod, p_nombre: f.get("yo"), p_gustos: leerGustos(J), p_asignado: f.get("asig") || "", p_pin: String(f.get("pin") || "") }); salaGuardar(cod, r.token); sala(cod); } catch (x) { toast(x.message); b.disabled = false; } }; }
        return;
      }
      const compartir = `¡Únete a mi sala de amigo secreto de Cani Shop! 🎁 Código: ${cod}\n${linkSala}`;
      let centro = "";
      const regalo = yo.asignado ? `<div class="sl-tocó"><small>Te tocó</small><b class="${yo.asignado.length > 14 ? "largo" : ""}">${esc(yo.asignado)}</b>${yo.asignado_gustos ? `<p>Le gusta: ${esc(yo.asignado_gustos)}</p>` : ""}<button class="btn sl-go" id="sl-regalo">Armar su regalo</button>${S.modo === "sorteo" && yo.cambios < 1 && d.personas.length > 2 ? `<button type="button" class="sl-link" id="sl-cambio">No me gusta, cambiar mi amigo secreto</button>` : ""}</div>` : "";
      if (S.modo === "manual") centro = regalo || `<p class="sl-aviso">Te falta poner a quién te tocó.</p>`;
      else if (S.estado === "sorteada") centro = regalo;
      else centro = yo.es_org ? `<div class="sl-sorteo"><p>Cuando estén todas, toca sortear. Se necesitan al menos 2 personas.</p><button class="btn sl-go" id="sl-sortear" ${d.personas.length < 2 ? "disabled" : ""}>Sortear ahora</button></div>` : `<p class="sl-esp">Esperando a que ${"quien creó la sala"} haga el sorteo… Esta pantalla se actualiza sola.</p>`;
      envolver(`<div class="sl-wrap"><div class="sl-izq"><h1 class="sl-h">${esc(S.nombre)}</h1><p class="sl-sub">Regalos de hasta <b>${bsAS(S.presupuesto)}</b>${S.fecha ? ` · ${esc(S.fecha)}` : ""} · <span>${d.personas.length} ${d.personas.length === 1 ? "persona" : "personas"} en la sala</span></p>
        ${escena(d.personas, yo.nombre)}</div>
        <aside class="sl-der">${yo.aviso ? `<p class="sl-aviso">Hubo un cambio en tu sala. Revisa abajo a quién te tocó.</p>` : ""}
        <div class="sl-codigo"><div class="sl-cod-t"><small>Código de la sala</small><b>${esc(cod)}</b></div><div class="sl-cod-b"><button type="button" class="sl-mini" id="sl-copiar">Copiar enlace</button><a class="sl-mini sl-wa" target="_blank" rel="noopener" href="${esc(waURL(compartir))}">WhatsApp</a></div></div>
        ${centro}
        <div class="sl-acc">${yo.es_org && S.estado === "sorteada" && S.modo === "sorteo" ? `<button type="button" class="sl-link2" id="sl-reabrir">Reabrir y volver a sortear</button>` : ""}${yo.es_org ? (d.personas.length > 1 ? `<button type="button" class="sl-link2" id="sl-quitar">Quitar a alguien</button>` : "") : `<button type="button" class="sl-link2" id="sl-salir">Salir de la sala</button>`}</div></aside></div>`, true);
      $("#sl-copiar").onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(linkSala) : Promise.reject()).then(() => toast("Enlace copiado"), () => toast(linkSala)); };
      const so = $("#sl-sortear"); if (so) so.onclick = async () => { if (!confirm("¿Sortear ahora? Ya no podrá entrar nadie más.")) return; so.disabled = true; try { await salaRpc("sala_sortear", { p_codigo: cod, p_token: tok }); sala(cod); } catch (x) { toast(x.message); so.disabled = false; } };
      const rg = $("#sl-regalo"); if (rg) rg.onclick = () => { try { sessionStorage.setItem("as-sala", JSON.stringify({ codigo: cod, para: yo.asignado, gustos: yo.asignado_gustos || "", presupuesto: S.presupuesto })); sessionStorage.setItem("as-sala-go", "1"); } catch (e) {} location.hash = "#/amigo-secreto/" + Math.round(S.presupuesto); };
      const quitar = async nombre => { try { await salaRpc("sala_quitar", { p_codigo: cod, p_token: tok, p_persona: nombre }); return true; } catch (x) { toast(x.message); return false; } };
      const qb = $("#sl-quitar"); if (qb) qb.onclick = () => { const otros = d.personas.filter(n => n !== yo.nombre); const v = document.createElement("div"); v.className = "sl-sheet"; v.innerHTML = `<div class="sl-sheet-c"><h3>Quitar a alguien</h3><p>${S.estado === "sorteada" && S.modo === "sorteo" ? "Si ya hubo sorteo, a quien le regalaba a esa persona le tocará quien le tocaba a ella." : "Se borra de la sala."}</p>${otros.map(n => `<div class="sl-q"><span>${esc(n)}</span><button type="button" data-q="${esc(n)}">Quitar</button></div>`).join("")}<button type="button" class="btn sl-cerrar">Cerrar</button></div>`; document.body.appendChild(v);
        v.onclick = async e => { if (e.target === v || e.target.closest(".sl-cerrar")) { v.remove(); return; } const b = e.target.closest("[data-q]"); if (!b) return; if (!confirm(`¿Quitar a ${b.dataset.q} de la sala?`)) return; if (await quitar(b.dataset.q)) { v.remove(); sala(cod); } }; };
      const sb = $("#sl-salir"); if (sb) sb.onclick = async () => { if (!confirm("¿Salir de la sala? Tendrás que volver a registrarte si quieres entrar otra vez.")) return; if (await quitar(yo.nombre)) { try { localStorage.removeItem("sala-" + cod); } catch (e) {} location.hash = "#/sala"; } };
      const ra = $("#sl-reabrir"); if (ra) ra.onclick = async () => { if (!confirm("Se borrarán las asignaciones y todas tendrán que esperar un nuevo sorteo. Si alguien ya hizo su pedido, avísale. ¿Reabrir?")) return; try { await salaRpc("sala_reabrir", { p_codigo: cod, p_token: tok }); sala(cod); } catch (x) { toast(x.message); } };
      const cb = $("#sl-cambio"); if (cb) cb.onclick = async () => { if (!confirm("Te daremos otro amigo secreto. Solo puedes cambiar una vez. ¿Seguro?")) return; try { await salaRpc("sala_cambiar", { p_codigo: cod, p_token: tok }); sala(cod); } catch (x) { toast(x.message); } };
    };
    cargar().then(d => { if (!d) return; pintar(d);
      let firma = JSON.stringify([d.sala.estado, d.personas.length, d.yo && d.yo.asignado]);
      const mid = salaReloj = setInterval(async () => { if (document.hidden) return; if (!location.hash.startsWith("#/sala/" + cod)) return clearInterval(mid); const n = await cargar(true); if (!n) return; const f = JSON.stringify([n.sala.estado, n.personas.length, n.yo && n.yo.asignado]); if (f !== firma && !document.activeElement.closest("form")) { firma = f; pintar(n); } }, 6000); });
  }
  // ---------- Polaroids: editor "Tus polaroids" ----------
  const asegurarCaveat = () => { if (!document.getElementById("fuente-caveat")) { const l = document.createElement("link"); l.id = "fuente-caveat"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap"; document.head.appendChild(l); } };
  const SVG_CAM = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>`;
  const SVG_X = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
  function abrirPolaroids() {
    asegurarCaveat();
    const viejo = document.getElementById("pol-ed"); if (viejo) viejo.remove();
    const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
    const F = [null, null, null, null];   // { url, bmp, w, h, x, y, texto }
    let subiendo = false;
    const velo = document.createElement("div");
    velo.className = "pol-velo"; velo.id = "pol-ed"; velo.setAttribute("role", "dialog"); velo.setAttribute("aria-modal", "true"); velo.setAttribute("aria-label", "Tus polaroids");
    velo.innerHTML = `<div class="pol-hoja">
      <button type="button" class="pol-x" aria-label="Cerrar">${SVG_X}</button>
      <h2>Tus polaroids</h2>
      <p class="pol-sub">Elige 4 fotos. Las imprimimos con marco blanco, como polaroid.</p>
      <div class="pol-grid" id="pol-grid"></div>
      <label class="btn btn-sec pol-varias">${SVG_CAM}Subir varias a la vez<input type="file" accept="image/*" multiple hidden id="pol-multi"></label>
      <button type="button" class="btn pol-ok" id="pol-ok" disabled>Agregar al pedido · ${bs(polPrecio())}</button>
      <p class="pol-msg" id="pol-msg" role="status"></p>
      <p class="pol-chica">Listas en 2 a 3 días junto con tu pedido</p>
    </div>`;
    document.body.appendChild(velo); document.body.classList.add("pol-abierto");
    const cerrar = () => { if (subiendo) return; F.forEach(f => f && f.url && URL.revokeObjectURL(f.url)); velo.remove(); document.body.classList.remove("pol-abierto"); document.removeEventListener("keydown", tecla); };
    const tecla = e => { if (e.key === "Escape") cerrar(); };
    document.addEventListener("keydown", tecla);
    const msg = t => { $("#pol-msg").textContent = t || ""; };
    const lista = () => F.every(Boolean);
    const sync = () => { const ok = $("#pol-ok"); ok.disabled = !lista() || subiendo; };
    async function cargar(file, i) {
      if (!file || !/^image\//.test(file.type || "image/")) return false;
      try {
        const bmp = await createImageBitmap(file);
        if (F[i] && F[i].url) URL.revokeObjectURL(F[i].url);
        F[i] = { url: URL.createObjectURL(file), bmp, w: bmp.width, h: bmp.height, x: .5, y: .5, texto: (F[i] || {}).texto || "" };
        return true;
      } catch (e) { msg("No pudimos abrir esa foto. Prueba con otra."); return false; }
    }
    const pintar = () => {
      $("#pol-grid").innerHTML = F.map((f, i) => `<div class="pol-slot" data-i="${i}"><div class="pol-marco">${f
        ? `<div class="pol-foto" data-pan="${i}"><img src="${f.url}" alt="Foto ${i + 1}" draggable="false" style="object-position:${f.x * 100}% ${f.y * 100}%"><button type="button" class="pol-q" data-q="${i}" aria-label="Quitar foto ${i + 1}">${SVG_X}</button></div>`
        : `<label class="pol-vacio">${SVG_CAM}<span>Agregar foto</span><input type="file" accept="image/*" hidden data-uno="${i}"></label>`}
        <input class="pol-txt" data-t="${i}" maxlength="20" placeholder="Texto abajo (opcional)" aria-label="Texto abajo de la foto ${i + 1}" value="${esc(f ? f.texto : "")}"${f ? "" : " disabled"}></div>
        ${f && Math.min(f.w, f.h) < 800 ? `<small class="pol-peq">Esta foto es pequeña, puede salir borrosa</small>` : ""}</div>`).join("");
      sync();
    };
    pintar();
    velo.addEventListener("click", e => { if (e.target === velo || e.target.closest(".pol-x")) cerrar(); const q = e.target.closest("[data-q]"); if (q) { const i = +q.dataset.q; if (F[i].url) URL.revokeObjectURL(F[i].url); F[i] = null; msg(""); pintar(); } });
    velo.addEventListener("input", e => { const t = e.target.closest("[data-t]"); if (t && F[+t.dataset.t]) F[+t.dataset.t].texto = t.value.slice(0, 20); });
    velo.addEventListener("change", async e => {
      const uno = e.target.closest("[data-uno]");
      if (uno) { msg(""); if (await cargar(uno.files[0], +uno.dataset.uno)) pintar(); uno.value = ""; return; }
      if (e.target.id === "pol-multi") {
        msg(""); const fs = [...e.target.files]; let k = 0;
        for (let i = 0; i < 4 && k < fs.length; i++) if (!F[i]) await cargar(fs[k++], i);
        pintar(); e.target.value = "";
      }
    });
    // Arrastrar con el dedo para acomodar el encuadre
    let pan = null;
    velo.addEventListener("pointerdown", e => { const z = e.target.closest("[data-pan]"); if (!z || e.target.closest(".pol-q")) return; const f = F[+z.dataset.pan]; pan = { f, z, img: z.querySelector("img"), sx: e.clientX, sy: e.clientY, x0: f.x, y0: f.y }; z.setPointerCapture(e.pointerId); });
    velo.addEventListener("pointermove", e => {
      if (!pan) return; const { f, z, img } = pan, box = z.clientWidth, a = f.w / f.h;
      if (a > 1) { const ov = box * (a - 1); f.x = Math.min(1, Math.max(0, pan.x0 - (e.clientX - pan.sx) / ov)); }
      else if (a < 1) { const ov = box * (1 / a - 1); f.y = Math.min(1, Math.max(0, pan.y0 - (e.clientY - pan.sy) / ov)); }
      img.style.objectPosition = `${f.x * 100}% ${f.y * 100}%`;
    });
    const finPan = () => { pan = null; }; velo.addEventListener("pointerup", finPan); velo.addEventListener("pointercancel", finPan);
    // Recorte cuadrado según el encuadre, máximo 2000 px, JPG calidad 0,9
    const recortar = (f, lado, q) => new Promise(ok => {
      const s = Math.min(f.w, f.h), c = document.createElement("canvas"), out = Math.min(lado, s); c.width = c.height = out;
      c.getContext("2d").drawImage(f.bmp, (f.w - s) * f.x, (f.h - s) * f.y, s, s, 0, 0, out, out);
      c.toBlob(b => ok(b), "image/jpeg", q);
    });
    $("#pol-ok").onclick = async () => {
      if (!lista() || subiendo) return;
      if (!(SB.url && SB.key)) return msg("No pudimos conectar con la tienda. Inténtalo de nuevo en un momento.");
      subiendo = true; sync(); const id = rnd();
      try {
        for (let i = 0; i < 4; i++) {
          msg(`Subiendo tus fotos… ${i + 1} de 4`);
          const blob = await recortar(F[i], 2000, .9);
          const r = await fetch(`${SB.url.replace(/\/$/, "")}/storage/v1/object/polaroids/pack/${id}/${i + 1}.jpg`, { method: "POST", headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}`, "Content-Type": "image/jpeg" }, body: blob });
          if (!r.ok) throw new Error("subida " + (i + 1) + " " + r.status);
        }
        const mini = await recortar(F[0], 160, .7), thumb = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(mini); });
        packsPol.push({ carpeta: `pack/${id}`, textos: F.map(f => (f.texto || "").trim().slice(0, 20)), thumb });
        subiendo = false; guardarPol(); cerrar(); toast("¡Pack de polaroids agregado!"); setTimeout(() => abrir(true), 250);
      } catch (e) {
        console.warn("No se pudieron subir las polaroids", e); subiendo = false; sync();
        msg("No pudimos subir tus fotos. Revisa tu internet e inténtalo otra vez.");
      }
    };
  }
  document.addEventListener("click", e => { if (e.target.closest("[data-pol-add]")) { e.preventDefault(); abrirPolaroids(); } });

  // ---------- Rutas ----------
  let salaReloj = 0;
  function ruta() {
    app.onclick = null; clearInterval(carReloj);
    document.body.classList.toggle("en-scoop", (location.hash.split("/")[1] || "") === "scoops");
    document.body.classList.toggle("en-asw", ["amigo-secreto", "sala"].includes(location.hash.split("/")[1] || "")); clearInterval(salaReloj);
    document.body.classList.toggle("en-producto", (location.hash.split("/")[1] || "") === "producto");
    const [, sec, arg] = (location.hash.slice(1) || "/").split("/");
    document.querySelectorAll(".menu a").forEach(a => a.classList.toggle("activo", a.getAttribute("href") === "#/" + (sec || "")));
    $("#menu").classList.remove("abierto");
    ({ catalogo: () => catalogo(arg), novedades: () => catalogo(null, null, "nuevos"), buscar: () => catalogo(null, decodeURIComponent(arg || "")), todo: () => catalogo(), producto: () => producto(arg), nosotros, contacto, ayuda: contacto, scoops, sellitos, "amigo-secreto": () => amigoSecreto(arg), sala: () => sala(arg) }[sec] || inicio)();
    cerrarBuscar();
    // al cambiar de página el salto es instantáneo (sin deslizarse), y si vuelves de un producto aparece ya en tu lugar
    const yv = window.__volverY || 0; window.__volverY = 0;
    window.scrollTo({ top: yv, left: 0, behavior: "instant" });
  }
  { let ant = "", act = location.hash, yAS = 0, salida = null;
    window.__hashPrev = () => ant;
    window.addEventListener("hashchange", () => {
      ant = act; act = location.hash;
      if (!act.startsWith("#/amigo-secreto") && !act.startsWith("#/producto")) window.__asSalio = true;
      if (ant.startsWith("#/amigo-secreto") && !act.startsWith("#/amigo-secreto")) yAS = window.scrollY;
      // al entrar a un producto se guarda dónde ibas; al volver, la página regresa a ese lugar
      if (!ant.startsWith("#/producto") && !ant.startsWith("#/amigo-secreto") && act.startsWith("#/producto")) salida = { h: ant, y: window.scrollY };
      if (salida && ant.startsWith("#/producto") && act === salida.h && salida.y > 0) { const y = salida.y; window.__volverY = y; setTimeout(() => { if (location.hash === act && Math.abs(window.scrollY - y) > 8) window.scrollTo({ top: y, left: 0, behavior: "instant" }); }, 350); }
      if (act.startsWith("#/amigo-secreto") && ant.startsWith("#/producto") && yAS) { [150, 500, 1200].forEach(t => setTimeout(() => { if (location.hash.startsWith("#/amigo-secreto")) window.scrollTo(0, yAS); }, t)); }
    }); }
  window.addEventListener("hashchange", ruta);

  $("#btn-menu").onclick = () => $("#menu").classList.toggle("abierto");
  // Buscador que se escribe solo
  (() => {
    const inp = $("#input-buscar");
    const frases = T.busquedas || ["Kuromi…", "Hello Kitty…", "Snoopy…", "Stickers kawaii…", "Papelería…", "Cinnamoroll…"];
    let f = 0, i = 0, borrando = false;
    const paso = () => {
      if (document.activeElement === inp || inp.value) { inp.placeholder = "¿Qué estás buscando?"; return setTimeout(paso, 600); }
      const txt = "Buscar " + frases[f];
      if (!borrando) {
        i++;
        if (i >= txt.length) { borrando = true; inp.placeholder = txt; return setTimeout(paso, 1600); }
      } else {
        i--;
        if (i <= 7) { borrando = false; f = (f + 1) % frases.length; }
      }
      inp.placeholder = txt.slice(0, i) + "|";
      setTimeout(paso, borrando ? 45 : 95);
    };
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setTimeout(paso, 800);
  })();

  // Búsqueda en ventana (como Momohana)
  const capa = $("#buscar-capa"), inpB = $("#input-buscar");
  function abrirBuscar() { if (!capa) return; capa.hidden = false; requestAnimationFrame(() => capa.classList.add("ver")); setTimeout(() => inpB.focus(), 60); pintarPop(""); }
  function cerrarBuscar() { if (!capa || capa.hidden) return; capa.classList.remove("ver"); setTimeout(() => { capa.hidden = true; }, 200); }
  function pintarPop(q) {
    const pop = $("#buscar-pop"); if (!pop) return;
    if (!q) {
      const pops = PERS().slice(0, 6);
      pop.innerHTML = pops.length ? `<p class="pop-tit">Búsquedas populares</p><div class="pop-chips">${pops.map(c => `<a class="pill" href="#/catalogo/${c.id}">${esc(c.nombre)}</a>`).join("")}</div>` : "";
      return;
    }
    const t = sinAcento(q).trim();
    const res = PRODS.filter(p => sinAcento(p.nombre + " " + (p.variantes || []).map(v => v.nombre).join(" ")).includes(t));
    pop.innerHTML = res.length ? `<p class="pop-tit">Productos</p><div class="pop-res">${res.slice(0, 6).map(p => `<a href="#/producto/${p.id}"><img src="${foto(p)}" alt=""><span>${esc(sinEmoji(p.nombre))}<b>${bs(p.precio)}</b></span></a>`).join("")}</div>
      <a class="ver-todo pop-todo" href="#/buscar/${encodeURIComponent(q)}">Ver los ${res.length} resultados</a>` : `<p class="pop-tit">No encontramos “${esc(q)}”</p>`;
  }
  if (capa) {
    $("#btn-buscar").onclick = abrirBuscar;
    $("#buscar-cerrar").onclick = cerrarBuscar;
    capa.addEventListener("click", e => { if (e.target === capa) cerrarBuscar(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") cerrarBuscar(); });
    inpB.addEventListener("input", e => pintarPop(e.target.value.trim()));
    inpB.addEventListener("keydown", e => { if (e.key === "Enter" && inpB.value.trim()) location.hash = "#/buscar/" + encodeURIComponent(inpB.value.trim()); });
  }

  // (franja antes del pie eliminada a pedido)
  { const n = document.querySelector("#carrito-pie .nota"); if (n) n.insertAdjacentHTML("afterend", avisoEntrega(T.avisoCarrito || AVISO_CARRITO_DEF)); }
  if (selOn()) document.querySelectorAll("#menu-sellitos, .pie-sellitos").forEach(a => a.hidden = false);
  if (asOn()) document.querySelectorAll("#menu-amigo, .pie-amigo").forEach(a => a.hidden = false);
  window.__rutaRefrescar = ruta;
  pintarCarrito(); ruta();
  if (window.__listo) window.__listo();
})();
