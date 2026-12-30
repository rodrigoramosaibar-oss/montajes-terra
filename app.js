"use strict";
const $ = id => document.getElementById(id);
const KEY = "montajes-terra-v2";
const S = { room: "123", setup: "gala", front: "right", pax: 250, headPax: 6, cabPax: 7, p180: 10, p200: 12, chair: "green", wide: 2, drinks: 2,
  extras: { bar: true, gueridon: true, head: false, dance: false, dj: false, buffet: false, tech: false },
  stageW: 4, stageD: 2, danceW: 5, danceD: 5, blank: true, stage: [], rooms: {},
  name: "", date: "", manual: [] };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) ensureRoom(s.room); if (s && ROOMS[s.room] && SETUPS[s.setup]) Object.assign(S, s); } catch (e) {}
let items = [], selected = null;

const EXTRAS = { stage: "Escenario", tv: "TV", bar: "Barra", drink: "Estación de bebida", gueridon: "Gueridones", head: "Mesa presidencial", dance: "Pista de baile", dj: "DJ", buffet: "Buffet", tech: "Mesa técnica" };
const NAMES = { screen: "Biombo", r180: "Redonda 180", r200: "Redonda 200", board: "Tablero", cocktail: "Cóctel", gueridon: "Gueridón", bar: "Barra", drink: "Estación de bebida", dance: "Pista", dj: "DJ", buffet: "Buffet", tech: "Técnica", stage: "Escenario", tv: "TV", imperial: "Imperial", row: "Fila" };
const ICONS = {
  gala: '<circle cx="9" cy="8" r="5"/><circle cx="25" cy="8" r="5"/><circle cx="17" cy="19" r="5"/>',
  cabaret: '<circle cx="17" cy="13" r="6"/><g stroke="none"><circle cx="7" cy="13" r="2.5"/><circle cx="10" cy="21" r="2.5"/><circle cx="17" cy="23" r="2.5"/><circle cx="24" cy="21" r="2.5"/><circle cx="27" cy="13" r="2.5"/></g><path d="M8 2h18" fill="none" stroke-width="2"/>',
  teatro: '<path d="M3 8h11M20 8h11M3 15h11M20 15h11M3 22h11M20 22h11" stroke-width="3" stroke-dasharray="3 1"/><path d="M8 2h18" stroke-width="2"/>',
  escuela: '<path d="M3 9h12M19 9h12M3 19h12M19 19h12" stroke-width="3"/><g stroke="none"><circle cx="6" cy="14" r="1.8"/><circle cx="12" cy="14" r="1.8"/><circle cx="22" cy="14" r="1.8"/><circle cx="28" cy="14" r="1.8"/></g>',
  u: '<path d="M27 4H8v18h19" fill="none" stroke-width="4"/>',
  imperial: '<rect x="5" y="9" width="24" height="8"/><g stroke="none"><circle cx="9" cy="4" r="2"/><circle cx="17" cy="4" r="2"/><circle cx="25" cy="4" r="2"/><circle cx="9" cy="22" r="2"/><circle cx="17" cy="22" r="2"/><circle cx="25" cy="22" r="2"/></g>',
  coffee: '<path d="M7 10h14v7a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5zM21 12h3a3 3 0 0 1 0 6h-3M10 4v3M14 4v3" fill="none" stroke-width="2.4"/>',
  coctel: '<g stroke="none"><circle cx="7" cy="7" r="3"/><circle cx="24" cy="6" r="3"/><circle cx="16" cy="14" r="3"/><circle cx="8" cy="21" r="3"/><circle cx="27" cy="19" r="3"/></g>'
};
const cfg = () => ({ room: S.room, setup: S.setup, front: S.front, extras: S.extras, headPax: S.headPax, cabPax: S.cabPax, p180: S.p180, p200: S.p200, wide: S.wide, drinks: S.drinks, chair: S.chair, service: S.service, stageW: S.stageW, stageD: S.stageD, danceW: S.danceW, danceD: S.danceD });
/* cada espacio guarda lo suyo: vacío la primera vez y, después, el último montaje */
const PER_ROOM = ["setup", "front", "pax", "headPax", "cabPax", "p180", "p200", "chair", "wide", "drinks", "extras", "stage", "stageW", "stageD", "danceW", "danceD", "manual", "blank", "service", "zones"];
const emptyState = room => ({
  service: "meal",
  setup: isStudio(room) ? "imperial" : isOpen(room) ? "coctel" : "gala",
  front: isStudio(room) ? STUDIOS[room].front : "right",
  pax: isStudio(room) ? 12 : isOpen(room) ? 60 : room.length === 1 ? 80 : room.length === 2 ? 160 : 250,
  headPax: 6, cabPax: 7, p180: PER[S.chair].p180, p200: PER[S.chair].p200, chair: S.chair, wide: 2, drinks: 2,
  extras: {}, stage: [], stageW: 4, stageD: 2, danceW: 5, danceD: 5, manual: [], blank: true, zones: null
});
const snapshot = () => JSON.parse(JSON.stringify(Object.fromEntries(PER_ROOM.map(k => [k, S[k]]))));
const cfgFor = (room, setup) => ({ ...cfg(), room, setup, front: isStudio(room) ? STUDIOS[room].front : room === S.room ? S.front : (S.rooms[room] || {}).front || "right", ...PER[S.chair] });
function load() {
  selected = null;
  if (Array.isArray(S.manual)) items = S.manual; else regen();
}
function goRoom(room) {
  if (room === S.room || !ensureRoom(room)) return;
  S.rooms[S.room] = snapshot();
  const next = S.rooms[room] || emptyState(room);
  S.room = room;
  Object.assign(S, JSON.parse(JSON.stringify(next)));
  load();
}
/* cambiar montaje, comensales u opciones redibuja; si había retoques a mano, se pregunta antes */
const edited = () => Array.isArray(S.manual) && S.manual.length > 0;
function apply(mutate) {
  if (!S.blank && edited() && !confirm("Se perderán los cambios hechos a mano en este espacio. ¿Seguir?")) { drawOpts(); refresh(); return; }
  mutate();
  change();
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const FLOOR = { s1: "carpet", s2: "carpet", s3: "carpet", esc: "check", pi: "stone", pn: "stone", gs: "stone", gi: "stone", jr: "zellige", jt: "stone", az: "zellige", oo: "carpet", l1: "zellige", l2: "zellige", at: "stone", lv: "terrazzo", lb: "terrazzo", pc: "stone" };
const floorOf = r => "url(#f_" + (FLOOR[r] || (isStudio(r) ? "wood" : "carpet")) + ")";
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------- dibujo ---------- */
let chairKind = "sage";
const CHAIR = { sage: ["#8ea58a", "#2c3234", "#6e8669"], yellow: ["#e8b923", "#f4efe6", "#c99a0c"], rattan: ["#c9a878", "#7a5f3a", "#a98a5c"] };
const chair = (s, white) => { const [c, st, bk] = CHAIR[chairKind]; return `<g transform="translate(${s.x} ${s.y}) rotate(${s.a})${white ? " scale(.82 .8)" : ""}"><rect x="-21" y="-19" width="42" height="40" rx="11" fill="${white ? "#f6f3ec" : c}" stroke="${white ? "#7d8a85" : st}" stroke-width="3"/><rect x="-14" y="-12" width="28" height="22" rx="8" fill="#fff" opacity="${white ? .55 : .16}"/><rect x="-21" y="-27" width="42" height="10" rx="5" fill="${white ? "#7d8a85" : bk}"/></g>`; };
let night = false;
const txt = (x, y, t, size, fill, extra = "") => `<text x="${x}" y="${y}" font-family="Inter, ui-sans-serif, system-ui, Segoe UI, Helvetica Neue, Arial, sans-serif" font-size="${size}" fill="${fill}" text-anchor="middle" dominant-baseline="central" ${extra}>${esc(t)}</text>`;

const metres = cm => String(+(cm / 100).toFixed(2)).replace(".", ",");

function shape(it, label) {
  const w = it.w, h = it.h;
  switch (it.type) {
    case "r180": case "r200": {
      const r = it.type === "r200" ? 100 : 90;
      const plates = (it.seats || []).map(p => { const d = Math.hypot(p.x, p.y) || 1, k = (r - 30) / d; return `<circle cx="${(p.x * k).toFixed(1)}" cy="${(p.y * k).toFixed(1)}" r="14" fill="#fff" stroke="#cdbf9f" stroke-width="3"/><circle cx="${(p.x * k).toFixed(1)}" cy="${(p.y * k).toFixed(1)}" r="7" fill="none" stroke="#e3d9c2" stroke-width="2"/>`; }).join("");
      return `<circle r="${r}" fill="url(#linen)" stroke="#a89468" stroke-width="4"/><circle r="${r - 9}" fill="none" stroke="#e1d6bd" stroke-width="3"/>${plates}`;
    }
    case "cocktail": return `<circle r="45" fill="url(#linen)" stroke="#a89468" stroke-width="4"/><circle cx="0" cy="0" r="9" fill="#d8b574"/>`;
    case "board": return `<rect x="-90" y="-22.5" width="180" height="45" rx="3" fill="url(#linen)" stroke="#a89468" stroke-width="4"/>`;
    case "imperial": {
      let g = `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="#fffdf9" stroke="#8a7a5c" stroke-width="4"/>`;
      const x = it.along === "x", L = x ? w : h, head = it.boards > it.segs * it.wide ? 45 : 0;
      for (let i = 0; i <= it.segs; i++) { const p = -L / 2 + head + i * 180; g += x ? `<path d="M${p} ${-h / 2}V${h / 2}" stroke="#cdbf9f" stroke-width="3"/>` : `<path d="M${-w / 2} ${p}H${w / 2}" stroke="#cdbf9f" stroke-width="3"/>`; }
      return g;
    }
    case "screen": return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="#aab3b0" stroke="#7f8a86" stroke-width="3"/>`;
    case "row": return "";
    case "dance": case "stage": {
      const dance = it.type === "dance", size = Math.max(18, Math.min(40, w / 9, h / 3));
      return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${dance ? "url(#parquet)" : "#2e4a3a"}" stroke="${dance ? "#8a6b3c" : "#14302a"}" stroke-width="5"/>`
        + txt(0, -size * .6, dance ? "Pista de baile" : "Escenario", size, dance ? "#5d451f" : "#fff", 'font-weight="700"') + txt(0, size * .8, `${metres(w)} × ${metres(h)} m`, size * .8, dance ? "#5d451f" : "#fff");
    }
    case "gueridon": return `<rect x="-30" y="-30" width="60" height="60" rx="6" fill="#fff" stroke="#14302a" stroke-width="4"/>${txt(0, 2, "G", 34, "#14302a", 'font-weight="700"')}`;
    default: {
      const fill = it.type === "buffet" ? "#d9c7a3" : "#2c574b", ink = it.type === "buffet" ? "#3d2f12" : "#fff";
      return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="8" fill="${fill}"/>`;
    }
  }
}
function drawItem(it, idx, num, greenLeft, flag, sel) {
  const seats = it.seats.map(s => chair(s, (S.chair === "white" ? greenLeft.n-- > 0 : greenLeft.n-- <= 0))).join("");
  const r = it.rot || 0;
  let extra = "";
  if (num) extra += txt(it.x, it.y - (it.seats.length ? 12 : 0), num, 46, "#14302a", 'font-weight="800"') + (it.seats.length ? txt(it.x, it.y + 32, it.seats.length + " pax", 28, "#5d6b66") : "");
  if (["bar", "drink", "dj", "buffet", "tech", "tv"].includes(it.type)) {
    const vert = (r % 180 === 90) !== (it.h > it.w);
    extra += txt(0, 0, it.label, 34, it.type === "buffet" ? "#3d2f12" : "#fff", `font-weight="700" transform="translate(${it.x} ${it.y}) rotate(${vert ? -90 : 0})"`);
  }
  const hw = it.type === "row" ? it.w / 2 + 8 : it.w ? it.w / 2 + 14 : it.type === "board" ? 104 : it.type === "cocktail" ? 60 : 114;
  const hh = it.type === "row" ? 36 : it.h ? it.h / 2 + 14 : it.type === "board" ? 36 : hw;
  const round = it.type[0] === "r" && it.type !== "row" || it.type === "cocktail";
  const mark = (stroke, dash, pad) => round
    ? `<circle r="${(it.type === "r200" ? 100 : it.type === "r180" ? 90 : 45) + pad}" fill="none" stroke="${stroke}" stroke-width="9" ${dash}/>`
    : `<rect x="${-hw - pad / 3}" y="${-hh - pad / 3}" width="${(hw + pad / 3) * 2}" height="${(hh + pad / 3) * 2}" rx="12" fill="none" stroke="${stroke}" stroke-width="9" ${dash}/>`;
  return `<g class="mv" data-i="${idx}" style="--i:${idx}" transform="translate(${it.x} ${it.y})"><g transform="rotate(${r})"><rect x="${-hw}" y="${-hh}" width="${hw * 2}" height="${hh * 2}" fill="transparent"/>${seats}${night ? `<circle r="${round ? (it.type === "r200" ? 100 : it.type === "r180" ? 90 : 45) + 70 : Math.max(hw, hh) + 50}" fill="url(#pool)"/>` : ""}<g filter="url(#tsh)">${shape(it)}</g>${flag ? mark(flag === 2 ? "#b23a2e" : "#d08a12", "", 6) : ""}${sel ? mark("#b9863f", 'stroke-dasharray="22 12"', 40) : ""}</g></g>${extra ? `<g pointer-events="none">${extra}</g>` : ""}`;
}

/* encuadre del plano: el de Terra es fijo; los Studios se centran con la misma proporción */
function viewBox(room) {
  if (isTerra(room)) return "-110 -240 3010 1930";
  const sp = isStudio(room) ? STUDIOS[room] : OPEN[room], tp = sp.draw && sp.draw.deco ? sp.draw.deco.bottom : 0, x = sp.x, y = sp.y + slant(room) + tp, w = Math.max(x + 380, (y + 380) * 1.56), h = w / 1.56;
  return `${(x - w) / 2} ${(y - h) / 2 - 20} ${w} ${h}`;
}
const STUDIO_PLAN = { /* puertas, ventanas y pantalla según plano */
  s1: { door: "M0 220V370", win: "M640 295V525", screen: "M230 20H410", note: "" },
  s2: { door: "M55 400H135", win: "M315 0H560", screen: "M620 110V290", note: "" },
  s3: { door: "M15 840H160", win: "M0 10V235M0 305V535M0 605V830M590 365V480M590 545V825", screen: "M317 62L507 86" }
};
function studioLayer(room) {
  const { x } = STUDIOS[room], top = slant(room), y = STUDIOS[room].y + top, p = STUDIO_PLAN[room];
  const shape = `M0 0L${x} ${top}V${y}H0Z`;
  /* aires acondicionados del Studio 3: pared inferior y pared derecha, junto a la esquina superior */
  const ac = room === "s3" ? [[263, y - 36, 105, 30, 0], [x - 36, 118, 30, 105, 90]].map(([ax, ay, w, h, r]) => `<rect x="${ax}" y="${ay}" width="${w}" height="${h}" fill="#d9dfdb" stroke="#14302a" stroke-width="4"/>` + txt(0, 0, "A/A alto", 22, "#14302a", `transform="translate(${ax + w / 2} ${ay + h / 2}) rotate(${r})"`)).join("") : "";
  const size = top ? `${metres(x)} × ${metres(y)} / ${metres(y - top)} m` : `${metres(x)} × ${metres(y)} m`;
  return `<path d="${shape}" fill="${floorOf(room)}"/><path d="${shape}" fill="none" stroke="#14302a" stroke-width="14"/>`
    + `<path d="${p.win}" stroke="#8fc0d0" stroke-width="16"/><path d="${p.door}" stroke="#b9863f" stroke-width="20"/><path d="${p.screen}" stroke="#14302a" stroke-width="10" stroke-dasharray="30 14"/>`
    + ac + txt(x / 2, -55, `${ROOMS[room]}   ${size}`, 34, "#14302a", 'font-weight="800"');
}
function terraceLayer() {
  const { x, y, fixed } = TERRACE;
  let g = `<rect width="${x}" height="${y}" fill="url(#f_stone)"/>`;
  for (const o of fixed) {
    const w = o.x1 - o.x0, h = o.y1 - o.y0, fill = { planter: "#cfdcc4", square: "#cfdcc4", bench: "#d9d2c0", bar: "#e3dccb" }[o.k];
    g += `<rect x="${o.x0}" y="${o.y0}" width="${w}" height="${h}" fill="${fill}"/>`;
    if (o.k === "square") g += `<rect x="${o.x0}" y="${o.y0}" width="${w}" height="${h}" fill="none" stroke="#8a9a7c" stroke-width="14"/><circle cx="${o.x0 + w / 2}" cy="${o.y0 + h / 2}" r="70" fill="#8fa97c"/>`;
    if (o.k === "bench") g += `<path d="M${o.x0 + 40} ${o.y0}V${o.y1}M0 ${o.y0 + h / 3}H${o.x1}M0 ${o.y0 + 2 * h / 3}H${o.x1}" stroke="#a59d88" stroke-width="8" fill="none"/>`;
  }
  g += `<rect x="465" y="1630" width="1085" height="440" fill="none" stroke="#14302a" stroke-width="12"/><path d="M680 1930V1750H1340V1930" fill="none" stroke="#14302a" stroke-width="65"/>`;
  g += txt(1010, 1686, "Barra fija", 52, "#14302a", 'font-weight="700"') + txt(1175, 200, "Jardinera", 52, "#4d6232", 'font-weight="700"');
  g += `<path d="M0 0H${x}V${y}H0Z" fill="none" stroke="#14302a" stroke-width="12"/>`;
  g += `<path d="M${x} 360V605M${x} 830V1080M${x} 1310V1550M${x} 1820V2030" stroke="#b9863f" stroke-width="30"/>`;
  g += txt(x + 70, y / 2, "Fachada Terra 3", 52, "#73827c", `transform="rotate(90 ${x + 70} ${y / 2})"`);
  return g + txt(x / 2, -70, `Terraza Mice   ≈ ${metres(x)} × ${metres(y)} m`, 64, "#14302a", 'font-weight="800"');
}
const OPEN_NOTE = {
  lv: "Sala de estar junto a recepción (≈ 10,7 × 5,1 m del plano). El mobiliario actual es del hotel: hay que retirarlo para montar. Validar en sala.",
  lb: "Biblioteca junto al patio interior (≈ 11,3 × 4,7 m del plano). Mobiliario y estanterías por confirmar. Validar en sala.",
  l1: "Lounge Bar 1, con piano a la izquierda (no se mueve). Medidas del plano (±1 m); la barra no se ve en el plano.",
  l2: "Lounge Bar 2, pequeño, entre Azul y el acceso a escaleras. Medidas del plano (±1 m).",
  at: "Terraza de Azul, entre el cóctel bar y la piscina; las cinco pantallas del borde están leídas del plano. Exterior: plan de lluvia por confirmar.",
  pc: "Patio interior con su piscina pequeña y la galería que lo rodea (se supone abierta). Medidas del plano (±1 m).",
  gs: "Foyer Raquet: galería cubierta al norte de las tres salas Terra (≈ 25 × 4 m). Coffee break o recepción previa a los eventos. Medidas del plano (±1 m).",
  gi: "Foyer Pool: galería al sur de las tres salas Terra, junto al paseo de la piscina (≈ 25 × 3,5 m). Coffee break o cóctel de apoyo. Medidas del plano (±1 m).",
  pn: "Pasillo Azul-Terraza Mice: paseo ancho al norte de la piscina, entre el Costa Club y la Terraza Mice, con un parterre. Ideal para coffee break o cóctel. Medidas del plano (±1 m): confirmar los límites con Rodrigo.",
  jt: "Borde curvo de la jardinera y cinco árboles tomados del plano de la terraza (±1 m). Validar en sala.",
  jr: "Columnas, tabiques de servicio y estaciones de buffet fijos, leídos del plano (±1 m, sin cotas). Las bancadas no se cuentan: se retiran. Validar en sala.",
  oo: "Un nivel por debajo de Jara (cota −2,80). Espacio diáfano: solo 3 columnas y la oficina que queda de frente al entrar. Medidas leídas del plano de reformado (±0,5 m). La terraza de la fachada se ve, pero admite como mucho alguna mesa de cóctel y no cuenta en el montaje. Va solo, no se combina.",
  az: "Barra isla, escaleras, columnas y asiento fijo leídos del plano de distribución (±1 m). Los dos lounges y la terraza de Azul son espacios aparte. Validar en sala.",
  pi: "Entorno de la piscina: el vaso no es montable y se deja 1 m libre junto al agua. Tumbonas y camas se retiran. Medidas leídas del plano (±1 m). Exterior: plan de lluvia por confirmar.",
  esc: "Cinco plataformas dibujadas del plano de plataformas, sin cotas (escala estimada). Los aforos del plano (116 cóctel, 128 y 164 ceremonia) son orientativos, no una norma."
};
/* Dibujo limpio de los espacios abiertos: contorno real (con curvas), huecos con su forma y pocos elementos fijos */
const smoothPath = pts => { /* Catmull-Rom cerrada → Bézier */
  const n = pts.length; let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(0)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(0)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(0)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(0)} ${p2[0]} ${p2[1]}`;
  }
  return d + "Z";
};
const polyPath = pts => "M" + pts.map(p => p.join(" ")).join("L") + "Z";
const HOLE_STYLE = { planter: ["#d4e0c8", "#8a9a7c"], tree: ["#b9cfa4", "#6f8a4a"], pool: ["#aee0f4", "#5aa9cf"], piano: ["#e4ddcc", "#a59d88"], bar: ["#d8c59c", "#9a7f3f"], void: ["url(#f_void)", "#bdbab0"], terrace: ["#e8e2d2", "#b3aa92"] };
const centroid = pts => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
function shapedLayer(room) {
  const T = OPEN[room], D = T.draw, x = T.x, y = T.y, smooth = D.smooth;
  const OL = D.outlines || [D.outline];
  let g = OL.map((o, i) => `<path d="${smooth ? smoothPath(o) : polyPath(o)}" fill="${D.floors ? "url(#f_" + (D.floors[i] || "carpet") + ")" : floorOf(room)}"/>`).join("");
  for (const h of D.holes) {
    const [fill, stroke] = HOLE_STYLE[h.k] || HOLE_STYLE.void, c = centroid(h.pts);
    g += `<path d="${h.k === "tree" || h.curve ? smoothPath(h.pts) : polyPath(h.pts)}" fill="${fill}" stroke="${stroke}" stroke-width="${stroke === "none" ? 0 : 10}" stroke-linejoin="round"/>`;
    if (h.k === "tree") g += `<circle cx="${c[0].toFixed(0)}" cy="${c[1].toFixed(0)}" r="22" fill="#8a6b45"/>`;
    if (h.name && h.pts.length) g += txt(c[0], c[1], h.name, 32, "#3d4a3a", 'font-weight="700"');
  }
  for (const o of D.items) {
    const w = o.x1 - o.x0, hh = o.y1 - o.y0;
    if (o.k === "col") { g += `<rect x="${o.x0}" y="${o.y0}" width="${w}" height="${hh}" rx="6" fill="#b6bdb9" stroke="#8f9894"/>`; continue; }
    const fill = { buffet: "#ecd7b0", service: "url(#f_fix)", bar: "#d8c59c", stairs: "#e4e1d6", block: "url(#f_fix)", planter: "#d4e0c8", square: "#d4e0c8", bench: "#d9d2c0" }[o.k] || "url(#f_fix)";
    g += `<rect x="${o.x0}" y="${o.y0}" width="${w}" height="${hh}" rx="10" fill="${fill}" stroke="#a89f86" stroke-width="6"/>`;
    if (o.k === "stairs") { const n = 5, st = hh / n; for (let i = 1; i < n; i++) g += `<path d="M${o.x0} ${o.y0 + i * st}H${o.x1}" stroke="#bdb8a6" stroke-width="5"/>`; }
    const lbl = o.name || { buffet: "Buffet", service: "Servicio", bar: "Barra", block: "Zona fija", planter: "Jardinera", square: "Fijo", bench: "Bancada" }[o.k];
    if (lbl && Math.min(w, hh) > 110) g += txt((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, lbl, 30, "#6b6350", 'font-weight="600"');
  }
  g += OL.map(o => `<path d="${smooth ? smoothPath(o) : polyPath(o)}" fill="none" stroke="#14302a" stroke-width="12" stroke-linejoin="round"/>`).join("");
  const dc = D.deco;
  if (dc) {
    g += `<defs><pattern id="f_grass" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="#8fb36a"/><path d="M0 6H26M0 19H26" stroke="#7da05a" stroke-width="5"/></pattern></defs>`;
    g += `<path d="${polyPath(dc.poly)}" fill="${dc.grass ? "url(#f_grass)" : "#e8e2d2"}" stroke="#b3aa92" stroke-width="10" stroke-linejoin="round"/>`;
    for (const d of dc.doors || []) {   /* puerta con hoja abierta hacia la sala */
      const w = d.x1 - d.x0;
      g += `<rect x="${d.x0}" y="${d.y - 9}" width="${w}" height="18" fill="#f4efe2"/><path d="M${d.x0} ${d.y}V${d.y + w}A${w} ${w} 0 0 0 ${d.x1} ${d.y}" fill="none" stroke="#b9863f" stroke-width="8"/><path d="M${d.x0} ${d.y}V${d.y + w}" stroke="#b9863f" stroke-width="12"/>` + txt((d.x0 + d.x1) / 2, d.y + w + 40, "Puerta", 28, "#8a6a2c", 'font-weight="700"');
    }
    g += `<path d="M0 ${y}H${x}" stroke="#8fc0d0" stroke-width="22"/>` + txt(dc.at[0], dc.at[1], "Terraza con césped artificial (solo alguna mesa de cóctel, no cuenta en el montaje)", 30, "#31502a", 'font-weight="700"');
  }
  return g + txt(x / 2, -60, `${ROOMS[room]}   ≈ ${metres(x)} × ${metres(y)} m   ·   ${Math.round(netArea(room))} m² útiles`, Math.max(34, x / Math.max(48, ROOMS[room].length * 1.15)), "#14302a", 'font-weight="600"');
}
function openLayer(room) {
  const T = OPEN[room], x = T.x, y = T.y;
  if (T.draw) return shapedLayer(room);
  let g = `<rect width="${x}" height="${y}" fill="${floorOf(room)}"/>`;
  for (const o of T.fixed) {
    const fill = { void: "url(#f_void)", service: "url(#f_fix)", bar: "#d8c59c", planter: "#d4e0c8", col: "#9aa6a1", block: "url(#f_fix)", buffet: "#ecd7b0", stairs: "#e4e1d6", pool: "#aee0f4" }[o.k] || "#cfd6d2";
    g += `<rect x="${o.x0}" y="${o.y0}" width="${o.x1 - o.x0}" height="${o.y1 - o.y0}" rx="${o.k === "col" ? 6 : 0}" fill="${fill}"${o.k === "void" ? ' opacity=".85"' : ""}/>`;
    if (o.k === "stairs") { const n = 5, h = (o.y1 - o.y0) / n; for (let i = 1; i < n; i++) g += `<path d="M${o.x0} ${o.y0 + i * h}H${o.x1}" stroke="#bdb8a6" stroke-width="5"/>`; }
    if (o.k === "pool") g += `<rect x="${o.x0}" y="${o.y0}" width="${o.x1 - o.x0}" height="${o.y1 - o.y0}" fill="none" stroke="#5aa9cf" stroke-width="8"/>`;
  }
  const LBL = { bar: "Barra", service: "Servicio", buffet: "Buffet", block: "Zona fija" };
  for (const o of T.fixed) if (LBL[o.k] && Math.min(o.x1 - o.x0, o.y1 - o.y0) > 120) g += txt((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, LBL[o.k], 34, "#3d2f12", 'font-weight="700"');
  const big = T.fixed.filter(o => o.k === "pool").sort((p, q) => (q.x1 - q.x0) * (q.y1 - q.y0) - (p.x1 - p.x0) * (p.y1 - p.y0))[0];
  if (big) g += txt((big.x0 + big.x1) / 2, (big.y0 + big.y1) / 2, "Vaso de la piscina (no montable)", 44, "#1d5d80", 'font-weight="700"');
  g += `<rect width="${x}" height="${y}" fill="none" stroke="#14302a" stroke-width="10"/>`;
  return g + txt(x / 2, -60, `${ROOMS[room]}   ≈ ${metres(x)} × ${metres(y)} m   ·   ${Math.round(netArea(room))} m² útiles`, Math.max(34, x / Math.max(55, ROOMS[room].length * 1.3)), "#14302a", 'font-weight="800"');
}
function roomLayer(room) {
  const inRoom = k => room.includes(k);
  let g = `<defs><pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M100 0H0V100" fill="none" stroke="#e4e1d6" stroke-width="2"/></pattern>
<pattern id="f_carpet" width="100" height="100" patternUnits="userSpaceOnUse"><rect width="100" height="100" fill="#e9ede4"/><path d="M100 0H0V100" fill="none" stroke="#d9dfd1" stroke-width="2"/></pattern>
<pattern id="f_check" width="120" height="120" patternUnits="userSpaceOnUse"><rect width="120" height="120" fill="#f4eee4"/><rect width="60" height="60" fill="#eee3d6"/><rect x="60" y="60" width="60" height="60" fill="#eee3d6"/><path d="M0 0H120V120H0Z" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"/></pattern>
<pattern id="f_fix" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#ece8dd"/><path d="M0 0V14" stroke="#d6d0c0" stroke-width="2"/></pattern>
<pattern id="f_void" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="40" height="40" fill="#efeee9"/><path d="M0 0V40" stroke="#d9d7cf" stroke-width="3"/></pattern>
<pattern id="f_stone" width="90" height="90" patternUnits="userSpaceOnUse"><rect width="90" height="90" fill="#f1ece1"/><path d="M90 0H0V90" fill="none" stroke="#e5dece" stroke-width="2"/></pattern>
<pattern id="f_wood" width="200" height="40" patternUnits="userSpaceOnUse"><rect width="200" height="40" fill="#e4cfa9"/><path d="M0 0H200M0 20H200" stroke="#cfb78b" stroke-width="2"/><path d="M60 0V20M140 20V40" stroke="#cfb78b" stroke-width="2"/></pattern>
<pattern id="f_terrazzo" width="140" height="140" patternUnits="userSpaceOnUse"><rect width="140" height="140" fill="#efe8d9"/><g fill="#b9a98a" opacity=".55"><circle cx="20" cy="30" r="4"/><circle cx="75" cy="12" r="3"/><circle cx="110" cy="52" r="5"/><circle cx="45" cy="88" r="4"/><circle cx="96" cy="112" r="3"/><circle cx="14" cy="124" r="4"/></g><g fill="#7e8f78" opacity=".45"><circle cx="58" cy="50" r="3"/><circle cx="125" cy="100" r="4"/><circle cx="30" cy="62" r="2.5"/></g><path d="M140 0H0V140" fill="none" stroke="#d9cfb9" stroke-width="2"/></pattern>
<pattern id="f_zellige" width="80" height="80" patternUnits="userSpaceOnUse"><rect width="80" height="80" fill="#f3eee2"/><path d="M80 0H0V80" fill="none" stroke="#e6dfcd" stroke-width="2"/></pattern><pattern id="parquet" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="#e9d2a8"/><path d="M0 0H60M0 30H60M30 0V30M0 30V60" stroke="#c9a96f" stroke-width="3" fill="none"/></pattern></defs>`;
  if (isStudio(room)) return g + studioLayer(room);
  if (isTerrace(room)) return g + terraceLayer();
  if (isOpen(room)) return g + openLayer(room);
  g += `<rect x="0" y="-150" width="2450" height="140" fill="#e9ede9"/><rect x="0" y="1530" width="2450" height="140" fill="#e9ede9"/>`;
  g += txt(75, -95, "Galería", 34, "#73827c") + txt(75, 1615, "Galería", 34, "#73827c");
  const names = { 1: "Terra 1", 2: "Terra 2", 3: "Terra 3" };
  for (const k of ["3", "2", "1"]) {
    const [a, b] = SEG[k], on = inRoom(k);
    g += `<rect x="${a}" y="0" width="${b - a}" height="${H}" fill="${on ? "url(#f_carpet)" : "#d9dfdb"}"/>`;
    if (on) g += `<rect x="${a}" y="0" width="${b - a}" height="${H}" fill="url(#grid)"/>`;
    g += txt((a + b) / 2, -190, names[k], 52, on ? "#14302a" : "#8b9893", 'font-weight="800"');
  }
  /* escenario y pantalla: el fijo solo existe junto a Terra 1 */
  if (inRoom("1")) g += `<rect x="2450" y="360" width="430" height="800" fill="${inRoom("1") ? "#2e4a3a" : "#c5ccc8"}" stroke="#14302a" stroke-width="8"/><path d="M2450 360h70M2450 1160h70" stroke="#b9863f" stroke-width="18"/>`;
  if (inRoom("1")) g += txt(2665, 1205, "Escenario", 48, inRoom("1") ? "#14302a" : "#6b7772", 'font-weight="700"'); /* rótulo fuera, para no tapar lo que se monte encima */
  if (inRoom("1")) g += `<path d="M2425 480V1040" stroke="#14302a" stroke-width="12" stroke-dasharray="40 18"/>`;
  /* muros y ventanas */
  g += `<rect x="0" y="0" width="2450" height="${H}" fill="none" stroke="#14302a" stroke-width="18"/>`;
  g += `<path d="M0 130V560M0 690V830M0 960V1390" stroke="#8fc0d0" stroke-width="22"/>`;
  g += txt(-55, 760, "Ventanas", 36, "#73827c", 'transform="rotate(-90 -55 760)"');
  for (const x of [808, 1652]) {
    const joined = x === 808 ? inRoom("3") && inRoom("2") : inRoom("2") && inRoom("1");
    g += joined ? `<path d="M${x} 0V${H}" stroke="#9aa8a2" stroke-width="6" stroke-dasharray="30 24"/>` : `<path d="M${x} 0V${H}" stroke="#14302a" stroke-width="18"/>`;
  }
  /* puertas dobles hacia las galerías */
  for (const [x, w] of DOORS) {
    const h = w / 2;
    g += `<path d="M${x} 0h${w}M${x} ${H}h${w}" stroke="#faf8f1" stroke-width="22"/>`;
    g += `<path d="M${x} 0v${-h}A${h} ${h} 0 0 1 ${x + h} 0M${x + w} 0v${-h}A${h} ${h} 0 0 0 ${x + h} 0M${x} ${H}v${h}A${h} ${h} 0 0 0 ${x + h} ${H}M${x + w} ${H}v${h}A${h} ${h} 0 0 1 ${x + h} ${H}" fill="none" stroke="#7d8b86" stroke-width="4"/>`;
  }
  g += `<path d="M2450 154V250" stroke="#b9863f" stroke-width="28"/>`;
  return g;
}


/* cotas del espacio: línea fina con remates y medida */
function dimsLayer(room) {
  let x, y;
  if (isTerra(room)) return "";
  if (isStudio(room)) { x = STUDIOS[room].x; y = STUDIOS[room].y + slant(room); } else if (isTerrace(room)) { x = TERRACE.x; y = TERRACE.y; } else { x = OPEN[room].x; y = OPEN[room].y; }
  const bt = OPEN[room] && OPEN[room].draw && OPEN[room].draw.deco ? OPEN[room].draw.deco.bottom : 0;
  const d = 90, t = 24, c = "#8a908c", sz = +viewBox(room).split(" ")[2] / 80;
  return `<g class="dim" stroke="${c}" fill="none"><path d="M0 ${y + bt + d}H${x}M0 ${y + bt + d - t}V${y + bt + d + t}M${x} ${y + bt + d - t}V${y + bt + d + t}"/><path d="M${x + d} 0V${y}M${x + d - t} 0H${x + d + t}M${x + d - t} ${y}H${x + d + t}"/></g>`
    + txt(x / 2, y + bt + d + sz * .95, metres(x) + " m", sz, c, 'font-weight="500"') + txt(x + d + sz * .95, y / 2, metres(y) + " m", sz, c, `font-weight="500" transform="rotate(90 ${x + d + sz * .95} ${y / 2})"`);
}

/* ---------- comprobaciones ---------- */
function checks() {
  const flags = items.map(() => 0), msgs = new Set(), b = bounds(S.room), own = ROUND_ROOM[S.room];
  const minWall = own ? own.minWall : 80, minGap = own ? own.minGap : 135, okGap = own ? own.minGap : 158;
  const flag = (i, l) => flags[i] = Math.max(flags[i], l);
  const isRound = t => t.type === "r180" || t.type === "r200";
  items.forEach((a, i) => {
    if (isOpen(S.room) && overFixed(a, S.room)) { flag(i, 2); msgs.add("Hay muebles sobre la jardinera, la barra u otro elemento fijo."); }
    const up = hasStage() && onStage(a);
    if (!up && (a.x < b.x0 || a.x > b.x1 || a.y < slant(S.room) * a.x / b.x1 || a.y > b.y1 + slant(S.room))) { flag(i, 2); msgs.add("Hay muebles fuera de la sala."); }
    if (isRound(a)) {
      const r = a.type === "r200" ? 100 : 90;
      const wall = Math.min(a.x - b.x0, b.x1 - a.x, a.y - slant(S.room) * a.x / b.x1, b.y1 + slant(S.room) - a.y) - r;
      if (!up && wall < minWall) { flag(i, 1); msgs.add(`Alguna mesa queda a menos de ${minWall} cm de la pared.`); }
      const n = a.seats.length, big = a.type === "r200", std = PER[S.chair][big ? "p200" : "p180"], top = big ? 14 : 12;
      if (n > top) { flag(i, 2); msgs.add(`Una redonda supera las ${top} sillas.`); }
      else if (n > std) { flag(i, 1); msgs.add(big ? `Redondas de 200 con más de ${std}: van muy justas.` : `Redondas de 180 con más de ${std}: van justas.`); }
      items.forEach((c, j) => {
        if (j <= i || !isRound(c) || onStage(c) !== up) return;
        const gap = Math.hypot(a.x - c.x, a.y - c.y) - r - (c.type === "r200" ? 100 : 90);
        if (gap < minGap) { flag(i, 2); flag(j, 2); msgs.add(`Mesas a menos de ${own ? minGap : 137} cm entre sí (en rojo).`); }
        else if (gap < okGap) { flag(i, 1); flag(j, 1); msgs.add("Mesas entre 137 y 160 cm: paso justo (en ámbar)."); }
      });
    }
  });
  return { flags, msgs: [...msgs] };
}

/* ---------- alternativas cuando sale rojo ---------- */
const stand = s => s === "coctel" || s === "coffee";
const RELATED = { gala: ["imperial"], cabaret: ["gala"], teatro: [], escuela: ["teatro"], u: ["escuela"], imperial: ["gala"], coctel: ["coffee"], coffee: ["coctel"] };
function alternatives() {
  const find = (setups, key) => {
    const out = [];
    for (const s of setups) for (const r of isOpen(S.room) ? [S.room, "123"] : isStudio(S.room) ? ["s1", "s2", "s3", "1", "2", "3"] : ["1", "2", "3", "12", "23", "123"]) {
      if (out.length === 2 || (r === S.room && s === S.setup)) continue;
      const c = cfgFor(r, s);
      if (capacity(c)[key] < S.pax) continue;
      if (!stand(s) && seated(build(c, S.pax, false)) < S.pax && seated(build(c, S.pax, true)) < S.pax) continue;
      out.push([r, s]);
    }
    return out;
  };
  let list = [], tone = "verde";
  for (const [setups, key, t] of [[[S.setup], "opt", "verde"], [RELATED[S.setup], "opt", "verde"], [[S.setup], "max", "ámbar"], [RELATED[S.setup], "max", "ámbar"], [stand(S.setup) ? [] : ["coctel"], "opt", "verde"]]) {
    list = find(setups, key); tone = t; if (list.length) break;
  }
  if (!list.length) return `<p class="alt">No hay alternativa para ${S.pax} pax. Habla con F&amp;B.</p>`;
  return `<div class="alt"><span>Sí funciona:</span>${list.map(([r, s]) => `<button type="button" data-alt="${r}|${s}">${esc(SETUPS[s])} en ${esc(ROOMS[r])} <i>${tone}</i></button>`).join("")}</div>`;
}

/* ---------- render ---------- */
/* ---------- escenario: lo que se pone encima se conserva al recalcular ---------- */
const onStage = it => it.x > 2450 && it.x < 2880 && it.y > 360 && it.y < 1160;
const hasStage = () => isTerra(S.room) && S.room.includes("1");
function syncStage() {
  if (S.blank) return;
  if (!hasStage()) return;
  items.forEach(it => { /* un tablero en el escenario es presidencia: no cuenta en los comensales */
    if (it.type !== "board" && it.type !== "row") return;
    if (onStage(it) && !it.head) { it.head = true; it.stageHead = true; }
    else if (!onStage(it) && it.stageHead) { delete it.head; delete it.stageHead; }
  });
  S.stage = items.filter(onStage).map(it => JSON.parse(JSON.stringify(it)));
}
function keepStage() {
  if (!hasStage() || S.blank) return;
  for (const kept of S.stage || []) {
    /* no duplicar el extra que el usuario ya subió al escenario */
    if (!kept.added && (kept.head || ["dj", "bar", "tech", "drink", "buffet", "dance", "stage", "tv"].includes(kept.type))) {
      const i = items.findIndex(it => !onStage(it) && it.type === kept.type && !!it.head === !!kept.head);
      if (i >= 0) items.splice(i, 1);
    }
  }
  items.push(...(S.stage || []).map(it => JSON.parse(JSON.stringify(it))));
}

function regen() { if (zonesOn()) { S.manual = null; selected = null; items = zoneBuild(); return; } if (S.blank) { items = S.manual = S.manual || []; return; } S.manual = null; selected = null; items = build(cfg(), S.pax, false); if (seated(items) < Math.min(S.pax, capacity(cfg()).max) && !stand(S.setup)) { const t = build(cfg(), S.pax, true); if (seated(t) > seated(items)) items = t; } keepStage(); }


/* ---------- varios montajes en la misma sala (zonas) ---------- */
const zonesOn = () => !!(S.zones && S.zones.on) && !isStudio(S.room) && !isTerrace(S.room);
const ZSET = [["gala", "Cena en redondas"], ["cabaret", "Cabaret"], ["teatro", "Teatro"], ["escuela", "Escuela"], ["imperial", "Mesa imperial"], ["coctel", "Cóctel"], ["coffee", "Coffee break"]];
const ZEX = { tv: "TV", buffet: "Buffet", bar: "Barra" };
const zCfg = (key, z) => ({ ...cfg(), room: key, setup: z.setup, front: z.front, extras: z.extras || {}, ...PER[S.chair] });
const zSplit = () => zoneSplit(S.room, S.zones.split / 100, S.zones.screen ? 40 : 0);
function zoneBuild() {
  const Z = S.zones, sp = zSplit(), out = [];
  sp.zones.forEach((key, i) => {
    const z = Z.z[i], c = zCfg(key, z), T = OPEN[key].zone;
    let its = build(c, z.pax, false);
    if (!stand(z.setup) && seated(its) < Math.min(z.pax, capacity(c).max)) { const t = build(c, z.pax, true); if (seated(t) > seated(its)) its = t; }
    its.forEach(it => { it.x += T.ox; it.y += T.oy; it.zone = i; });
    out.push(...its);
  });
  if (Z.screen) {   /* biombos grises de 1,60 m en zigzag, solo para separar a la vista */
    const n = Math.max(1, Math.round(sp.span / 120)), len = sp.span / n;
    for (let k = 0; k < n; k++) {
      const m = sp.o + (k + .5) * len, off = k % 2 ? 7 : -7, vert = sp.ax === "x";
      out.push({ id: -1 - k, type: "screen", x: Math.round(vert ? sp.cut + off : m), y: Math.round(vert ? m : sp.cut + off), rot: 0, seats: [], w: vert ? 6 : Math.round(len - 6), h: vert ? Math.round(len - 6) : 6, zone: -1 });
    }
  }
  return out;
}
const zoneCap = () => { const c = { opt: 0, max: 0 }; zSplit().zones.forEach((key, i) => { const z = S.zones.z[i], k = capacity(zCfg(key, z)); c.opt += Math.min(k.opt, Math.max(z.pax, 0) ? k.opt : 0); c.max += k.max; }); return c; };
function zoneRefresh() {
  const Z = S.zones, sp = zSplit(), c = count(items, S.chair), chk = checks();
  document.querySelectorAll("#rooms button, #studios button, #terrace button, #venues button").forEach(b => b.setAttribute("aria-pressed", inSel(b.dataset.k)));
  document.querySelectorAll("#setups button").forEach(b => b.setAttribute("aria-pressed", false));
  $("meter").hidden = true; $("useOpt").parentElement.hidden = true; $("addAt").hidden = true;
  $("doorLeg").textContent = isOpen(S.room) ? "Acceso" : "Puerta de servicio";
  const bb = bounds(S.room);
  $("roomInfo").textContent = `${ROOMS[S.room]}: ${((bb.x1 - bb.x0) / 100).toFixed(2).replace(".", ",")} × ${(bb.y1 / 100).toFixed(2).replace(".", ",")} m. Montaje combinado en ${Z.z.length} zonas.`;
  let level = 0; const notes = [], rows = [];
  sp.zones.forEach((key, i) => {
    const z = Z.z[i], k = capacity(zCfg(key, z)), mine = items.filter(t => t.zone === i), placed = stand(z.setup) ? z.pax : seated(mine), name = ZSET.find(s => s[0] === z.setup)[1];
    rows.push(`<li><b>Zona ${i + 1}, ${name}:</b> ${z.pax} pax pedidos${stand(z.setup) ? "" : `, ${placed} sentados`} (óptimo ${k.opt}, máximo ${k.max})</li>`);
    if (z.pax > k.max) { level = 2; notes.push(`Zona ${i + 1}: el máximo es ${k.max}. No ofrecer.`); }
    else if (z.pax > k.opt) { level = Math.max(level, 1); notes.push(`Zona ${i + 1}: supera el óptimo (${k.opt}). Consultar con F&B.`); }
    if (!stand(z.setup) && placed < z.pax) { level = 2; notes.push(`Zona ${i + 1}: en el plano caben ${placed} de ${z.pax}.`); }
  });
  chk.msgs.forEach(t => notes.push(t));
  if (chk.flags.includes(2)) level = 2; else if (chk.flags.includes(1)) level = Math.max(level, 1);
  if (c.r180 > STOCK.r180 || c.r200 > STOCK.r200 || c.board > STOCK.board || c.cocktail > STOCK.cocktail || c.white > STOCK.white || c.green > STOCK.green) { level = 2; notes.push("Falta mobiliario en el almacén (ver tabla)."); }
  notes.push("Cada zona se valida por su geometría; no se aplican los límites de la casa del espacio completo. Confirmar el aforo total con F&B.");
  const total = Z.z.reduce((s, z) => s + z.pax, 0);
  const L = [["ok", "Se puede ofrecer", "Puedes proponerlo al cliente.", "M5 12.5l4.5 4.5L19 7.5"], ["warn", "Consultar con F&B", "No lo confirmes sin hablar con F&B.", "M12 5v9M12 18.5v.5"], ["bad", "No ofrecer así", "Cambia las zonas, los montajes o los comensales.", "M6.5 6.5l11 11M17.5 6.5l-11 11"]][level];
  $("status").className = "status " + L[0];
  $("status").innerHTML = `<div class="sem" aria-hidden="true">${[2, 1, 0].map(k => `<i class="l${k}${k === level ? " on" : ""}"></i>`).join("")}</div><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${L[3]}"/></svg>`
    + `<div class="msg"><strong>${L[1]}</strong><b>${L[2]}</b><ul>${rows.join("")}${notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul></div><div class="num" style="--p:1"><div class="ring"><em>${total}</em><span>pax</span></div><small>${Z.z.length} zonas</small></div>`;
  $("stock").innerHTML = [["Redonda 180 cm", c.r180, STOCK.r180], ["Redonda 200 cm", c.r200, STOCK.r200], ["Tablero 180 × 45", c.board, STOCK.board], ["Mesa de cóctel", c.cocktail, STOCK.cocktail], ["Silla verde", c.green, STOCK.green], ["Silla blanca", c.white, STOCK.white]].filter(r => r[1] > 0).map(r => `<tr class="${r[1] > r[2] ? "over" : ""}"><td>${r[0]}</td><td><b>${r[1]}</b> de ${r[2]}</td></tr>`).join("");
  $("rules").innerHTML = "<li>Cada zona aplica las separaciones de su montaje.</li><li>Los biombos solo separan a la vista: no cuentan como pared.</li>";
  $("auto").hidden = true; $("clear").hidden = true; $("dragHint").hidden = true; $("selTools").hidden = true; $("syncPax").hidden = true;
  drawPlan(); save();
}
function drawZones() {
  const box = $("zonesBox"); if (!box) return;
  const on = zonesOn(), okRoom = !isStudio(S.room) && !isTerrace(S.room);
  document.body.classList.toggle("zones", on);
  $("zonesBtn").setAttribute("aria-pressed", on); $("zonesBtn").disabled = !okRoom;
  if (!on) { box.innerHTML = okRoom ? "" : `<p class="hint">No disponible en Studios ni en la terraza de Terra.</p>`; return; }
  const Z = S.zones, sp = zSplit(), vert = sp.ax === "x";
  const sides = vert ? [["right", "Pared derecha"], ["left", "Pared izquierda"], ["top", "Lado superior"], ["bottom", "Lado inferior"]] : [["top", "Lado superior"], ["bottom", "Lado inferior"], ["right", "Pared derecha"], ["left", "Pared izquierda"]];
  const sel = (i, f, vals, cur) => `<select data-z="${i}" data-f="${f}">${vals.map(([v, t]) => `<option value="${v}"${v === cur ? " selected" : ""}>${t}</option>`).join("")}</select>`;
  box.innerHTML = Z.z.map((z, i) => `<div class="zone"><h3>Zona ${i + 1}<small>${vert ? (i ? "derecha" : "izquierda") : (i ? "abajo" : "arriba")}</small></h3>`
    + `<div class="zrow">${sel(i, "setup", ZSET, z.setup)}<input type="number" min="1" max="400" data-z="${i}" data-f="pax" value="${z.pax}" aria-label="Pax zona ${i + 1}"><span>pax</span></div>`
    + `<div class="zrow"><span>Miran a</span>${sel(i, "front", sides, z.front)}</div>`
    + `<div class="chips">${Object.entries(ZEX).map(([k, n]) => `<button data-z="${i}" data-x="${k}" aria-pressed="${!!(z.extras || {})[k]}">${n}</button>`).join("")}</div></div>`).join("")
    + `<div class="zrow"><span>Reparto</span><input type="range" id="zSplit" min="25" max="75" step="5" value="${Z.split}" aria-label="Reparto de la sala entre las zonas"><span>${Z.split}%</span></div>`
    + `<label class="zchk"><input type="checkbox" id="zScreen"${Z.screen ? " checked" : ""}> Biombos grises de 1,60 m entre zonas</label>`;
  const go = fn => { if (S.manual && !confirm("Se perderán los cambios hechos a mano en este espacio. ¿Seguir?")) { drawZones(); return; } fn(); regen(); drawOpts(); refresh(); };
  box.querySelectorAll("select[data-z], input[data-f]").forEach(e => e.onchange = () => go(() => { const z = Z.z[+e.dataset.z]; z[e.dataset.f] = e.dataset.f === "pax" ? Math.max(1, Math.min(400, +e.value || 1)) : e.value; }));
  box.querySelectorAll("button[data-x]").forEach(b => b.onclick = () => go(() => { const z = Z.z[+b.dataset.z]; z.extras = { ...(z.extras || {}), [b.dataset.x]: !(z.extras || {})[b.dataset.x] }; }));
  $("zSplit").onchange = e => go(() => { Z.split = +e.target.value; });
  $("zScreen").onchange = e => go(() => { Z.screen = e.target.checked; });
}
$("zonesBtn").onclick = () => {
  if (S.zones && S.zones.on) { if (!confirm("Se quita el montaje combinado y se vuelve al montaje normal. ¿Seguir?")) return; S.zones = null; S.blank = false; S.manual = null; return change(); }
  if (S.manual && S.manual.length && !confirm("Se perderán los cambios hechos a mano en este espacio. ¿Seguir?")) return;
  S.blank = false; S.manual = null;
  const b = bounds(S.room), vert = (b.x1 - b.x0) >= b.y1;
  S.zones = { on: true, split: 55, screen: true, z: [{ setup: "gala", pax: 60, front: vert ? "right" : "top", extras: {} }, { setup: "teatro", pax: 30, front: vert ? "left" : "bottom", extras: { tv: true } }] };
  change();
};

function planSVG(flags, sel, dark = false) {
  night = dark;
  chairKind = parseSel(S.room).az.length > 1 ? "sage" : ["esc", "pi", "pn", "gs", "gi", "at", "jt", "pc"].includes(S.room) ? ({ esc: "yellow", jt: "rattan", at: "rattan" }[S.room] || "rattan") : "sage";
  const green = { n: STOCK[S.chair] };
  let num = 0;
  const numbered = items.map(it => ["r180", "r200", "cocktail"].includes(it.type) ? 1 : 0);
  const order = items.map((it, i) => i).filter(i => numbered[i]).sort((a, b) => items[b].x - items[a].x || items[a].y - items[b].y);
  const label = {}; order.forEach(i => label[i] = ++num);
  const layer = t => t === "dance" || t === "stage" ? 0 : t === "gueridon" ? 2 : 1;
  /* la silla elegida va delante; la de apoyo, al fondo */
  const f = frame(S.room, S.front), far = it => { const o = f.pt(0, f.W / 2); return S.front === "right" || S.front === "left" ? Math.abs(it.x - o.x) : Math.abs(it.y - o.y); };
  const greens = {};
  items.map((it, i) => i).sort((a, b) => far(items[a]) - far(items[b])).forEach(i => { greens[i] = { n: green.n }; green.n -= items[i].seats.length; });
  const defs = `<defs><radialGradient id="linen" cx="38%" cy="34%" r="80%"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#fbf6ea"/><stop offset="1" stop-color="#ece1c8"/></radialGradient>
<radialGradient id="pool"><stop offset="0" stop-color="#f1d9a0" stop-opacity=".16"/><stop offset=".65" stop-color="#f1d9a0" stop-opacity=".05"/><stop offset="1" stop-color="#f1d9a0" stop-opacity="0"/></radialGradient>
<filter id="tsh" filterUnits="userSpaceOnUse" x="-400" y="-400" width="800" height="800"><feDropShadow dx="0" dy="${dark ? 10 : 6}" stdDeviation="${dark ? 11 : 7}" flood-color="#000" flood-opacity="${dark ? .6 : .28}"/></filter>
<filter id="nightF" filterUnits="userSpaceOnUse" x="-20000" y="-20000" width="60000" height="60000" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".333 -.667 -.667 0 1  -.667 .333 -.667 0 1  -.667 -.667 .333 0 1  0 0 0 1 0"/><feColorMatrix type="saturate" values=".85"/></filter></defs>`;
  const arch = roomLayer(S.room) + dimsLayer(S.room);
  const body = items.map((it, i) => [it, i]).sort((a, b) => layer(a[0].type) - layer(b[0].type))
    .map(([it, i]) => drawItem(it, i, label[i], greens[i], flags[i], sel === i)).join("");
  return defs + (dark ? `<g filter="url(#nightF)">${arch}</g>` : arch) + body;
}

function drawPlan() {
  const { flags } = checks();
  const sig = [S.room, S.setup, S.pax, S.blank].join("|");
  if (sig !== drawPlan.sig) { drawPlan.sig = sig; $("plan").classList.add("anim"); clearTimeout(drawPlan.t); drawPlan.t = setTimeout(() => $("plan").classList.remove("anim"), 1900); }
  $("plan").setAttribute("viewBox", viewBox(S.room));
  $("plan").innerHTML = planSVG(flags, selected, true);
}

function refresh() { refresh0(); updateHero(); if (window.App && App.onRefresh) App.onRefresh(); }
function refresh0() {
  if (zonesOn()) return zoneRefresh();
  const cap = capacity(cfg()), c = count(items, S.chair), chk = checks();
  const headPax = items.filter(i => i.head).reduce((s, i) => s + i.seats.length, 0);
  const placed = stand(S.setup) ? S.pax : seated(items);
  document.querySelectorAll("#rooms button, #studios button, #terrace button, #venues button").forEach(b => b.setAttribute("aria-pressed", inSel(b.dataset.k)));
  document.querySelectorAll("#setups button").forEach(b => { b.setAttribute("aria-pressed", !S.blank && b.dataset.k === S.setup); b.disabled = notOn(S.room, b.dataset.k); });
  document.querySelectorAll("#extras button").forEach(b => { b.setAttribute("aria-pressed", !!S.extras[b.dataset.k]); b.hidden = b.dataset.k === "head" && S.setup === "imperial" && !S.blank; });
  const bb = bounds(S.room);
  $("addAt").hidden = !hasStage();
  $("doorLeg").textContent = isStudio(S.room) ? "Puerta" : isTerrace(S.room) ? "Puertas a Terra 3" : isOpen(S.room) ? "Acceso" : "Puerta de servicio";
  $("dragHint").textContent = "Arrastra cualquier mueble para recolocarlo" + (hasStage() ? ", también al escenario" : "");
  $("roomInfo").textContent = `${ROOMS[S.room]}: ${((bb.x1 - bb.x0) / 100).toFixed(2).replace(".", ",")} × ${((bb.y1 + slant(S.room)) / 100).toFixed(2).replace(".", ",")}${slant(S.room) ? " / " + (bb.y1 / 100).toFixed(2).replace(".", ",") : ""} m, ${Math.round((bb.x1 - bb.x0) * (bb.y1 + slant(S.room) / 2) / 1e4)} m²`;
  const sides = isTerrace(S.room) ? ["Fachada de Terra 3", "Lado de la bancada", "Jardinera", "Barra fija"] : isOpen(S.room) ? ["Lado derecho del plano", "Lado izquierdo del plano", "Lado superior del plano", "Lado inferior del plano"] : isStudio(S.room) ? ["Pared derecha", "Pared izquierda", "Pared superior del plano", "Pared inferior del plano"] : ["Escenario / pantalla (lado Terra 1)", "Pared de ventanas (lado Terra 3)", "Galería superior del plano", "Galería inferior del plano"];
  [...$("front").options].forEach((o, i) => o.textContent = sides[i] + (isStudio(S.room) && o.value === STUDIOS[S.room].front ? " (pantalla)" : ""));
  if (document.activeElement !== $("pax")) $("pax").value = S.pax;
  $("front").value = S.front;

  const top = Math.max(cap.max * 1.15, S.pax * 1.05, 10);
  const m = $("meter").children;
  m[0].style.width = cap.opt / top * 100 + "%"; m[1].style.width = (cap.max - cap.opt) / top * 100 + "%"; m[2].style.flex = "1";
  m[3].style.left = Math.min(100, S.pax / top * 100) + "%";
  $("useOpt").textContent = "Óptimo " + cap.opt; $("useMax").textContent = "Máximo " + cap.max;

  $("meter").hidden = S.blank; $("useOpt").parentElement.hidden = S.blank;
  if (S.blank) { /* montaje libre: no hay aforo que validar, solo separaciones, paredes y mobiliario */
    const free = [], chairs = seated(items);
    let lv = chk.flags.includes(2) ? 2 : chk.flags.includes(1) ? 1 : 0;
    if (c.r180 > STOCK.r180 || c.r200 > STOCK.r200 || c.board > STOCK.board || c.cocktail > STOCK.cocktail || c.white > STOCK.white || c.green > STOCK.green) { lv = 2; free.push("Falta mobiliario en el almacén (ver tabla)."); }
    free.push(...chk.msgs);
    const head = !items.length ? "Espacio vacío" : lv === 2 ? "Revisa el montaje" : lv === 1 ? "Montaje libre: va justo" : "Montaje libre";
    const sub = !items.length ? "Elige un montaje o añade muebles uno a uno." : "Aforo sin validar: elige un montaje para comprobarlo.";
    $("status").className = "status " + (!items.length ? "free" : ["free", "warn", "bad"][lv]);
    $("status").innerHTML = `<div class="msg"><strong>${head}</strong><b>${sub}</b><ul>${free.map(n => `<li>${esc(n)}</li>`).join("")}</ul></div>` + (chairs ? `<div class="num" style="--p:0"><div class="ring"><em>${chairs}</em><span>pax</span></div></div>` : "");
    $("syncPax").hidden = true;
  } else {
  let level = S.pax <= cap.opt ? 0 : S.pax <= cap.max ? 1 : 2;
  const notes = [];
  if (S.pax > cap.max) notes.push(`El máximo para este montaje es ${cap.max}. No ofrecer.`);
  else if (level === 1) notes.push(`Supera el óptimo (${cap.opt}). Consultar con F&B antes de confirmar.`);
  if (!stand(S.setup) && placed < S.pax) {
    level = Math.max(level, S.manual ? 1 : 2);
    notes.push(S.manual ? `Faltan ${S.pax - placed} por sentar.` : `En el plano caben ${placed} de ${S.pax}.`);
  }
  if (!stand(S.setup) && placed > cap.opt) level = Math.max(level, placed > cap.max ? 2 : 1);
  if (!stand(S.setup) && S.manual && placed > S.pax) notes.push(`Hay ${placed - S.pax} sillas de más.`);
  const over = c.r180 > STOCK.r180 || c.r200 > STOCK.r200 || c.board > STOCK.board || c.cocktail > STOCK.cocktail || c.white > STOCK.white || c.green > STOCK.green;
  if (over) { level = 2; notes.push("Falta mobiliario en el almacén (ver tabla)."); }
  if (c.white > 0 && c.green > 0) { if (["gala", "cabaret"].includes(S.setup)) level = Math.max(level, 1); notes.push(`Se mezclan sillas: ${c.green} ${c.green === 1 ? "verde" : "verdes"} y ${c.white} ${c.white === 1 ? "blanca" : "blancas"}.`); }
  const stations = items.filter(i => i.type === "drink").length;
  if (S.extras.drink && !S.manual && stations < S.drinks) notes.push(`Solo hay hueco para ${stations} de las ${S.drinks} estaciones de bebida.`);
  if (!S.manual && ["teatro", "escuela"].includes(S.setup) && placed > S.pax) notes.push(`Se montan ${placed} para que los dos lados del pasillo queden iguales.`);
  chk.msgs.forEach(t => notes.push(t));
  if (chk.flags.includes(2)) level = 2; else if (chk.flags.includes(1)) level = Math.max(level, 1);
  if (isOpen(S.room)) notes.push(isTerrace(S.room) ? "Exterior: medidas estimadas (±1 m). Necesita plan de lluvia y confirmar aforo y horario de música." : (/^[123]+\+/.test(S.room) || S.room.includes("+tz") || S.room.includes("+gs") || S.room.includes("+gi") || S.room.includes("+pn")) ? "Terra + zonas anexas (Terraza Mice, Foyers, Pasillo): se calcula como espacio abierto continuo, colocado según el plano (±1 m). Con la Terraza, las puertas de la fachada comunican las salas con ella; el resto es pared. No aplica los límites de la casa de 80/160/250 pax por sala, el escenario de Terra 1 no se dibuja y falta plan de lluvia y horario de música: validar en sala." : S.room.includes("+") ? "Combinación de espacios unidos por su posición real en el plano (±1 m). Lo que queda entre piezas se marca como no montable. Hay que confirmar en sala qué paredes y puertas se abren, qué mobiliario se retira y el aforo de licencia." : OPEN_NOTE[S.room]);
  if (isStudio(S.room)) notes.push("Medidas del Studio estimadas sobre plano (±30 cm): confirmar antes de vender al límite.");
  for (const [k, label, w, d] of [["stage", "El escenario", S.stageW, S.stageD], ["dance", "La pista", S.danceW, S.danceD]]) {
    const f = frame(S.room, S.front);
    if (S.extras[k] && (w * 100 > f.W || d * 100 > f.D)) { level = 2; notes.push(`${label} de ${String(w).replace(".", ",")} × ${String(d).replace(".", ",")} m no cabe en la sala.`); }
  }
  if (stand(S.setup)) notes.push("Sin aforo de licencia cargado: confirmarlo antes de vender.");
  if (!notes.length) notes.push("Cumple separaciones y hay mobiliario suficiente.");
  const L = [["ok", "Se puede ofrecer", "Puedes proponerlo al cliente.", "M5 12.5l4.5 4.5L19 7.5"],
    ["warn", "Consultar con F&B", "No lo confirmes sin hablar con F&B.", "M12 5v9M12 18.5v.5"],
    ["bad", "No ofrecer así", "Cambia la sala, el montaje o los comensales.", "M6.5 6.5l11 11M17.5 6.5l-11 11"]][level];
  $("status").className = "status " + L[0];
  $("status").innerHTML = `<div class="sem" aria-hidden="true">${[2, 1, 0].map(k => `<i class="l${k}${k === level ? " on" : ""}"></i>`).join("")}</div>`
    + `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${L[3]}"/></svg>`
    + `<div class="msg"><strong>${L[1]}</strong><b>${L[2]}</b><ul>${notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul>${level === 2 ? alternatives() : ""}</div>`
    + `<div class="num" style="--p:${Math.min(1, S.pax / cap.max).toFixed(3)};--o:${(cap.opt / cap.max).toFixed(3)}"><div class="ring"><em>${S.pax}</em><span>pax</span></div><small>Óptimo ${cap.opt} · Máx. ${cap.max}</small></div>`;
  { const n = $("status").querySelector(".num"), em = n && n.querySelector("em"); if (n && em) {
    const p = n.style.getPropertyValue("--p"), v = +em.textContent, t0 = performance.now(); n.style.setProperty("--p", 0);
    requestAnimationFrame(() => requestAnimationFrame(() => n.style.setProperty("--p", p)));
    const tick = t => { const k = Math.min(1, (t - t0) / 700); em.textContent = Math.round(v * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); } }
  $("status").querySelectorAll("[data-alt]").forEach(b => b.onclick = () => { const [room, setup] = b.dataset.alt.split("|"), pax = S.pax, extras = { ...S.extras }; goRoom(room); apply(() => { Object.assign(S, { blank: false, setup, pax, extras }, PER[S.chair]); }); });

  $("syncPax").hidden = stand(S.setup) || !S.manual || placed === S.pax || !placed;
  $("syncPax").textContent = `Dejarlo en ${placed} comensales`;

    }
  const rows = [["Redonda 180 cm", c.r180, STOCK.r180], ["Redonda 200 cm", c.r200, STOCK.r200], ["Tablero 180 × 45", c.board, STOCK.board], ["Mesa de cóctel", c.cocktail, STOCK.cocktail], ["Silla verde", c.green, STOCK.green], ["Silla blanca", c.white, STOCK.white]];
  $("stock").innerHTML = rows.filter(r => r[1] > 0).map(r => `<tr class="${r[1] > r[2] ? "over" : ""}"><td>${r[0]}</td><td><b>${r[1]}</b> de ${r[2]}</td></tr>`).join("")
    + (headPax ? `<tr><td>Presidencia (aparte de los ${S.pax})</td><td><b>${headPax}</b> pax</td></tr>` : "");
  const R = {
    gala: ["160 cm entre mesas (mínimo 137)", "90 cm a la pared", `${S.p180} pax en la de 180, ${S.p200} en la de 200, con silla ${S.chair === "white" ? "blanca" : "verde"}`],
    cabaret: ["160 cm entre mesas (mínimo 137)", "Sillas en arco, nadie de espaldas", `${S.cabPax} pax por mesa`],
    teatro: ["Lados del pasillo simétricos (se redondea hacia arriba)", "55 cm por silla, 100 cm entre filas", "Pasillo central de 150 cm (mínimo 120)", "Laterales de 100 cm"],
    escuela: ["Lados del pasillo simétricos (se redondea hacia arriba)", "3 pax por tablero", "150 cm entre filas (mínimo 135)", "Pasillos de 120 cm"],
    u: ["3 pax por tablero, 1 extra en cada esquina del fondo", "Sillas solo por fuera"],
    imperial: ["60 cm por comensal", S.wide === 4 ? "4 tableros de ancho, con cabeceras" : "2 tableros de ancho, sin cabeceras"],
    coctel: ["Óptimo 1,2 m² por persona, máximo 1 m²", "Una mesa por cada 12 personas (tope 25)"],
    coffee: ["De pie junto al buffet: óptimo 1,5 m² por persona, máximo 1,1 m²", "Una mesa alta por cada 16 personas (tope 25)", "Añade buffet y estaciones de café desde «Extras»"]
  };
  if (isOpen(S.room) && !isTerrace(S.room)) Object.assign(R, {
    coctel: [`Superficie útil ≈ ${Math.round(netArea(S.room))} m² (sin lo no utilizable)`, "Óptimo 1,2 m² por persona, máximo 1 m²", "Una mesa por cada 12 personas (tope 25)"],
    coffee: [`Superficie útil ≈ ${Math.round(netArea(S.room))} m² (sin lo no utilizable)`, "De pie junto al buffet: óptimo 1,5 m² por persona, máximo 1,1 m²", "Una mesa alta por cada 16 personas (tope 25)", "Añade buffet y estaciones de café desde «Extras»"]
  });
  if (isTerrace(S.room)) Object.assign(R, {
    coctel: [`Superficie útil ≈ ${Math.round(netArea("tz"))} m² (sin lo fijo)`, "Óptimo 1,2 m² por persona, máximo 1 m²", "Una mesa por cada 12 personas (tope 25)"],
    imperial: ["60 cm por comensal", "Solo en la zona despejada junto a la fachada de Terra"]
  });
  if (isStudio(S.room)) Object.assign(R, {
    teatro: ["Lados del pasillo simétricos", "55 cm por silla, 90 cm entre filas", "Pasillo de 90 cm (mínimo 70)", "Laterales de 40 cm (mínimo 30)"],
    escuela: ["3 pax por tablero", "150 cm entre filas (mínimo 135)", "Laterales de 60 cm (mínimo 20)"]
  });
  $("rules").innerHTML = S.blank ? "<li>Se aplican al elegir un montaje.</li>" : R[S.setup].map(t => `<li>${t}</li>`).join("");

  $("auto").hidden = !S.manual || S.blank;
  $("clear").hidden = !items.length;
  $("dragHint").hidden = selected !== null;
  $("selTools").hidden = selected === null;
  if (selected !== null) {
    const it = items[selected];
    $("selName").textContent = NAMES[it.type] + "";
    const can = ["r180", "r200", "board", "row"].includes(it.type);
    $("seatEdit").hidden = !can;
    if (document.activeElement !== $("chN")) $("chN").value = it.seats.length;
  }
  drawPlan();
  save();
}
function change() { regen(); drawOpts(); refresh(); }
function touched() {
  syncStage(); S.manual = items;
  for (const k in S.extras) if (S.extras[k] && !items.some(i => isExtra(i, k))) S.extras[k] = false;
  refresh();
}
const isExtra = (i, k) => k === "head" ? !!i.head : i.type === k && !i.head;
/* primer hueco libre cerca del punto pedido, para que lo añadido no se apile */
const half = i => i.type === "r200" ? [150, 150] : i.type === "r180" ? [140, 140] : i.type === "cocktail" ? [60, 60] : i.type === "board" ? [95, 60] : ((i.rot || 0) % 180 === 90 ? [(i.h || 60) / 2, (i.w || 60) / 2] : [(i.w || 60) / 2, (i.h || 60) / 2]);
function place(it) {
  const b = bounds(S.room), top = slant(S.room), [w, h] = half(it);
  const ok = (x, y) => x - w >= 0 && x + w <= b.x1 && x - w >= b.x0 && y - h >= top * x / b.x1 && y + h <= b.y1 + top
    && !(isOpen(S.room) && OPEN[S.room].fixed.some(o => x + w > o.x0 && x - w < o.x1 && y + h > o.y0 && y - h < o.y1))
    && !items.some(o => { const [ow, oh] = half(o); return Math.abs(x - o.x) < w + ow && Math.abs(y - o.y) < h + oh; });
  if (ROUND_ROOM[S.room] && it.type === "r180") { /* primero, las posiciones del montaje real */
    const free = build({ ...cfg(), setup: "gala", extras: {}, p180: 10 }, 40, false)
      .find(s => s.type === "r180" && !items.some(o => Math.hypot(o.x - s.x, o.y - s.y) < 180));
    if (free) { it.x = free.x; it.y = free.y; return; }
  }
  if (ok(it.x, it.y)) return;
  let best = null;
  for (let x = b.x0; x <= b.x1; x += 20) for (let y = 0; y <= b.y1 + top; y += 20) {
    const d = Math.hypot(x - it.x, y - it.y);
    if ((!best || d < best.d) && ok(x, y)) best = { x, y, d };
  }
  if (best) { it.x = best.x; it.y = best.y; }
}

/* ---------- controles ---------- */
/* selección combinable: Terra (1, 2, 3) + Terraza, y el grupo Azul / lounges / lobby */
const TX4 = ["tz", "gs", "gi", "pn"];
const parseSel = room => {
  const parts = room.split("+");
  if (parts.every(p => /^[123]+$/.test(p) || TX4.includes(p)) && parts.filter(p => /^[123]+$/.test(p)).length <= 1) {
    const t = parts.find(p => /^[123]+$/.test(p)) || "", ex = parts.filter(p => TX4.includes(p));
    return { fam: "t", t, ex, tz: ex.includes("tz"), az: [], j: [] };
  }
  if (parts.every(p => AZ_ORDER.includes(p))) return { fam: "az", t: "", ex: [], tz: false, az: parts, j: [] };
  if (parts.every(p => p === "jr" || p === "jt")) return { fam: "j", t: "", ex: [], tz: false, az: [], j: parts };
  return { fam: "", t: "", ex: [], tz: false, az: [], j: [], other: room };
};
const inSel = k => { const p = parseSel(S.room); return p.other ? p.other === k : p.ex.includes(k) || p.az.includes(k) || p.j.includes(k) || (/^[123]$/.test(k) && p.t.includes(k)); };
const keyOf = (t, ex) => { t = [...new Set(t.split(""))].sort().join(""); if (t === "13") t = "123"; return [t, ...TX4.filter(k => ex.includes(k))].filter(Boolean).join("+"); };
const go = r => { if (r) { goRoom(r); drawOpts(); refresh(); } };
for (const k of ["3", "2", "1"]) {
  const b = document.createElement("button"); b.dataset.k = k;
  b.innerHTML = `Terra ${k}<small>${{ 1: 121, 2: 128, 3: 123 }[k]} m²</small>`;
  b.onclick = () => {
    const p = parseSel(S.room);
    if (p.fam !== "t") return go(k);
    const set = new Set(p.t.split("")); if (set.has(k)) set.delete(k); else set.add(k);
    go(keyOf([...set].join(""), p.ex) || k);
  };
  $("rooms").appendChild(b);
}
for (const k of TX4) {
  const b = document.createElement("button"); b.dataset.k = k;
  b.innerHTML = `${ROOMS[k]}<small>≈ ${Math.round(netArea(k))} m² útiles</small>`;
  b.title = "Se combina con los Terras y con el resto de zonas de este grupo: pulsa varias para unirlas";
  b.onclick = () => {
    const p = parseSel(S.room);
    if (p.fam !== "t") return go(k);
    const ex = new Set(p.ex); if (ex.has(k)) ex.delete(k); else ex.add(k);
    go(keyOf(p.t, [...ex]) || k);
  };
  $("terrace").appendChild(b);
}
const VENUES = [["Restaurantes", ["jr", "jt", "esc"]], ["Azul, lounges y lobby (combinables)", ["az", "l1", "l2", "at", "lv", "lb", "pc"]], ["Piscina", ["pi"]], ["Otros", ["oo"]]];
for (const [title, keys] of VENUES) {
  const h = document.createElement("h3"); h.className = "grp"; h.textContent = title; $("venues").appendChild(h);
  const box = document.createElement("div"); box.className = "rooms studios"; $("venues").appendChild(box);
  for (const k of keys) {
    const b = document.createElement("button"); b.dataset.k = k;
    b.innerHTML = `${(AZ_SHORT[k] || ROOMS[k]).replace(" (restaurante)", "")}<small>≈ ${Math.round(netArea(k))} m² útiles</small>`;
    b.onclick = () => {
      const p = parseSel(S.room);
      if (k === "jr" || k === "jt") {
        if (p.fam !== "j") return go(k);
        const set = new Set(p.j); if (set.has(k)) set.delete(k); else set.add(k);
        return go(set.size === 2 ? "jr+jt" : set.size ? [...set][0] : k);
      }
      if (!AZ_ORDER.includes(k)) return go(k);
      if (!p.az.length) return go(k);
      const set = new Set(p.az); if (set.has(k)) set.delete(k); else set.add(k);
      go(set.size ? (set.size === 1 ? [...set][0] : comboKey([...set])) : k);
    };
    box.appendChild(b);
  }
}
for (const k of Object.keys(STUDIOS)) {
  const b = document.createElement("button"); b.dataset.k = k;
  b.innerHTML = `${ROOMS[k]}<small>${Math.round(STUDIOS[k].x * (STUDIOS[k].y + slant(k) / 2) / 1e4)} m²</small>`;
  b.onclick = () => { goRoom(k); drawOpts(); refresh(); };
  $("studios").appendChild(b);
}
for (const [k, name] of Object.entries(SETUPS)) {
  const b = document.createElement("button"); b.dataset.k = k;
  b.innerHTML = `<svg viewBox="0 0 34 26" aria-hidden="true">${ICONS[k]}</svg>${name}`;
  b.onclick = () => apply(() => { S.zones = null; S.blank = false; S.setup = k; });
  $("setups").appendChild(b);
}
for (const [k, name] of Object.entries(EXTRAS)) {
  const b = document.createElement("button"); b.dataset.k = k; b.textContent = name;
  b.onclick = () => {
    S.extras[k] = !S.extras[k];
    if (!S.extras[k]) S.stage = (S.stage || []).filter(it => !isExtra(it, k));
    if (!S.blank && !S.manual) return change(); /* reparto automático sin retocar: se recoloca todo */
    /* vacío o retocado a mano: se pone o se quita solo ese extra */
    if (S.extras[k]) {
      for (const it of extrasOnly(cfg()).filter(i => isExtra(i, k))) { it.id = Date.now() + Math.random(); it.added = true; if (k !== "gueridon") place(it); items.push(it); }
    } else items = items.filter(i => !isExtra(i, k));
    S.manual = items; selected = null; drawOpts(); refresh();
  };
  $("extras").appendChild(b);
}
function drawOpts() {
  const o = $("opts");
  const pick = (id, label, vals, cur) => `<label for="${id}">${label}</label><select id="${id}">${vals.map(([v, t]) => `<option value="${v}"${v == cur ? " selected" : ""}>${t}</option>`).join("")}</select>`;
  let h = "";
  const nums = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, a + i]);
  if (!S.blank && S.setup === "gala" && ROUND_ROOM[S.room]) h += pick("service", "Uso", [["meal", "Con comida o cena"], ["meeting", "Reunión, sin comida"]], S.service || "meal");
  if (S.blank || !stand(S.setup)) h += pick("chair", "Silla", [["green", "Verde, 54 × 50 (245)"], ["white", "Blanca, 41 × 37 (183)"]], S.chair);
  if (!S.blank && S.setup === "gala") h += pick("p180", "Pax en redonda de 180", nums(8, 12), S.p180) + pick("p200", "Pax en redonda de 200", nums(10, 14), S.p200);
  if (!S.blank && S.setup === "cabaret") h += pick("cabPax", "Pax por mesa", [[6, 6], [7, 7], [8, 8]], S.cabPax);
  if (!S.blank && S.setup === "imperial") h += pick("wide", "Ancho", [[2, "2 tableros, sin cabecera"], [4, "4 tableros, con cabeceras"]], S.wide);
  if (S.extras.drink) h += pick("drinks", "Estaciones de bebida", [1, 2, 3, 4].map(n => [n, n]), S.drinks);
  if (S.extras.head && S.setup !== "imperial") h += pick("headPax", "Presidencia", [[3, 3], [6, 6], [9, 9]], S.headPax);
  const dims = (key, label) => `<label>${label}: ancho × fondo (m)</label><div class="dims">${["W", "D"].map(a => `<input type="number" data-dim="${key}${a}" min="1" max="24" step="0.5" value="${S[key + a]}" aria-label="${label}, ${a === "W" ? "ancho" : "fondo"} en metros">`).join("<span>×</span>")}</div>`;
  if (S.extras.stage) h += dims("stage", "Escenario");
  if (S.extras.dance) h += dims("dance", "Pista de baile");
  o.innerHTML = h;
  drawZones();
  o.querySelectorAll("input[data-dim]").forEach(i => i.onchange = () => {
    S[i.dataset.dim] = Math.max(1, Math.min(24, +i.value || 1)); i.value = S[i.dataset.dim];
    const key = i.dataset.dim.slice(0, -1);
    if (!S.blank && !S.manual) { S.stage = S.stage.filter(t => t.added || t.type !== key); return change(); }
    items.filter(t => t.type === key).forEach(t => { t.w = S[key + "W"] * 100; t.h = S[key + "D"] * 100; });
    touched();
  });
  o.querySelectorAll("select").forEach(s => s.onchange = () => apply(() => { if (s.id === "chair") { S.chair = s.value; Object.assign(S, PER[S.chair]); } else S[s.id] = s.id === "service" ? s.value : +s.value; }));
}
const setPax = n => apply(() => { S.pax = Math.max(1, Math.min(500, Math.round(n) || 1)); });
$("paxLess").onclick = () => setPax(S.pax - 5);
$("paxMore").onclick = () => setPax(S.pax + 5);
$("pax").onchange = e => setPax(+e.target.value);
$("useOpt").onclick = () => setPax(capacity(cfg()).opt);
$("useMax").onclick = () => setPax(capacity(cfg()).max);
$("front").onchange = e => { const v = e.target.value; apply(() => { S.front = v; }); };
$("evName").value = S.name; $("evDate").value = S.date;
$("evName").oninput = e => { S.name = e.target.value; save(); };
$("evDate").onchange = e => { S.date = e.target.value; save(); };
$("auto").onclick = () => { S.manual = null; change(); };
$("clear").onclick = () => {
  if (!confirm("¿Vaciar este espacio?")) return;
  S.blank = true; S.extras = {}; S.stage = []; items = S.manual = []; selected = null; drawOpts(); refresh();
};

/* ---------- arrastrar y editar ---------- */
const svg = $("plan");
const point = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
let drag = null;
svg.addEventListener("pointerdown", e => {
  const g = e.target.closest(".mv");
  if (!g) { if (selected !== null) { selected = null; refresh(); } return; }
  const i = +g.dataset.i, p = point(e);
  selected = i; drag = { i, dx: items[i].x - p.x, dy: items[i].y - p.y, moved: false, x: p.x, y: p.y };
  svg.setPointerCapture(e.pointerId); e.preventDefault(); refresh();
});
svg.addEventListener("pointermove", e => {
  if (!drag) return;
  const p = point(e);
  if (!drag.moved && Math.hypot(p.x - drag.x, p.y - drag.y) < 8) return;
  drag.moved = true;
  const it = items[drag.i];
  it.x = Math.round((p.x + drag.dx) / 5) * 5; it.y = Math.round((p.y + drag.dy) / 5) * 5;
  drawPlan();
});
const end = () => { if (drag && drag.moved) { drag = null; touched(); } drag = null; };
svg.addEventListener("pointerup", end);
svg.addEventListener("pointercancel", end);

function seatFor(it, n) {
  if (it.type === "r180" || it.type === "r200") {
    const d = it.type === "r200" ? 200 : 180;
    it.seats = S.setup === "cabaret" ? seatsRound(d, n, 60, 300) : seatsRound(d, n);
  } else if (it.type === "board") {
    const side = it.seats[0] ? Math.sign(it.seats[0].y) || 1 : 1;
    it.seats = Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * 60, y: 52 * side, a: side > 0 ? 180 : 0 }));
  } else if (it.type === "row") {
    const sw = 55; it.w = n * sw; it.seats = Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * sw, y: 0, a: 180 }));
  }
}
const setSeats = n => {
  const it = items[selected], max = it.type === "board" ? 3 : it.type === "row" ? 20 : 14;
  seatFor(it, Math.max(0, Math.min(max, Math.round(n) || 0))); touched();
};
$("chLess").onclick = () => setSeats(items[selected].seats.length - 1);
$("chMore").onclick = () => setSeats(items[selected].seats.length + 1);
$("chN").onchange = e => { setSeats(+e.target.value); e.target.value = items[selected].seats.length; };
/* el total pasa a ser el del plano sin perder los cambios a mano */
$("syncPax").onclick = () => { S.pax = seated(items); refresh(); };
const rotate = () => { items[selected].rot = (items[selected].rot + 45) % 360; touched(); };
const remove = () => { items.splice(selected, 1); selected = null; touched(); };
$("rotate").onclick = rotate;
$("remove").onclick = remove;
document.addEventListener("keydown", e => {
  if (selected === null || /INPUT|SELECT/.test(e.target.tagName)) return;
  const step = e.shiftKey ? 50 : 10, it = items[selected];
  const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (move) { e.preventDefault(); it.x += move[0]; it.y += move[1]; touched(); }
  else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(); }
  else if (e.key.toLowerCase() === "r") rotate();
});
$("add").onchange = e => {
  const type = e.target.value; e.target.value = ""; if (!type) return;
  const b = bounds(S.room), up = hasStage() && $("addAt").value === "stage";
  const it = item(type, { x: (b.x0 + b.x1) / 2, y: b.y1 / 2 }, type === "gueridon" ? { w: 60, h: 60, label: "G" } : {});
  it.id = Date.now(); it.added = true;
  if (type === "drink") { Object.assign(it, { w: 180, h: 45, label: "Bebidas" }); }
  if (type === "gueridon") { it.x = b.x0 + 40; it.y = b.y1 / 2; }
  if (type === "r180" || type === "r200") seatFor(it, type === "r200" ? 12 : 10);
  if (type === "board") { it.seats = [{ x: 0, y: 52, a: 180 }]; seatFor(it, 3); }
  const size = { bar: [Math.min(400, b.x1 - b.x0 - 100), 70], dj: [180, 80], buffet: [90, Math.min(360, b.y1 - 100)], tech: [180, 45], tv: [140, 40], dance: [S.danceW * 100, S.danceD * 100], stage: [S.stageW * 100, S.stageD * 100] }[type];
  if (size) Object.assign(it, { w: size[0], h: size[1], label: NAMES[type] });
  if (up) {
    const n = items.filter(onStage).length;
    Object.assign(it, { x: [2665, 2525, 2805][n % 3], y: 760 + [0, 270, -270][Math.floor(n / 3) % 3] });
    if (["bar", "dj", "tech", "drink", "tv"].includes(type)) it.rot = 90;
    if (type === "board") it.rot = 270; /* presidencia: sillas detrás, mirando a la sala */
  } else if (type !== "gueridon") place(it);
  items.push(it); selected = items.length - 1; touched();
};

/* ---------- tabla de aforos ---------- */
function drawCaps() {
  const keys = ["1", "2", "3", "12", "23", "123", "s1", "s2", "s3", "tz", "jr", "jt", "esc", "az", "l1", "l2", "at", "lv", "lb", "pc", "oo", "pi", "pn", "gs", "gi"];
  let h = `<thead><tr><th>Montaje</th>${keys.map(k => `<th>${ROOMS[k]}</th>`).join("")}</tr></thead><tbody>`;
  for (const [s, name] of Object.entries(SETUPS)) {
    h += `<tr><th scope="row">${name}</th>` + keys.map(k => {
      if (notOn(k, s)) return "<td>—</td>";
      const c = capacity(cfgFor(k, s));
      return `<td><button data-r="${k}" data-s="${s}" aria-label="${name}, ${ROOMS[k]}: óptimo ${c.opt}, máximo ${c.max}"><b>${c.opt}</b> / <span>${c.max}</span></button></td>`;
    }).join("") + "</tr>";
  }
  $("caps").innerHTML = h + "</tbody>";
}
$("caps").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  const room = b.dataset.r, setup = b.dataset.s, extras = { ...S.extras }, opt = capacity(cfgFor(room, setup)).opt; goRoom(room); tab(false); apply(() => { Object.assign(S, { blank: false, setup, extras, pax: opt }, PER[S.chair]); });
};
let view = "hotel", mode3d = false;
function setView(v) {
  view = v;
  $("viewHotel").hidden = v !== "hotel"; $("viewPlan").hidden = v !== "plan"; $("viewCap").hidden = v !== "cap";
  for (const [id, k] of [["tabHotel", "hotel"], ["tabPlan", "plan"], ["tabCap", "cap"]]) $(id).setAttribute("aria-selected", v === k);
  $("export").hidden = v !== "plan"; $("presentBtn").hidden = v !== "plan"; if (v !== "plan") document.body.classList.remove("present");
  if (v === "cap") drawCaps();
  if (v === "plan") setMode(mode3d);
  window.scrollTo(0, 0);
  if (window.App && App.onView) App.onView(v);
}
function setMode(m3) {
  mode3d = m3;
  $("m2d").setAttribute("aria-pressed", !m3); $("m3d").setAttribute("aria-pressed", m3);
  document.querySelector(".canvas").hidden = m3; $("room3d").hidden = !m3;
  if (window.App && App.onMode) App.onMode(m3);
}
const tab = cap => setView(cap ? "cap" : "plan");
$("tabHotel").onclick = () => setView("hotel");
$("tabPlan").onclick = () => setView("plan");
$("tabCap").onclick = () => setView("cap");
$("m2d").onclick = () => setMode(false);
$("m3d").onclick = () => setMode(true);

/* qué sillas son blancas: misma lógica que el plano 2D, para dibujarlas igual en 3D */
function chairPlan() {
  const green = { n: STOCK[S.chair] }, f = frame(S.room, S.front);
  const far = it => { const o = f.pt(0, f.W / 2); return S.front === "right" || S.front === "left" ? Math.abs(it.x - o.x) : Math.abs(it.y - o.y); };
  const pool = {};
  items.map((it, i) => i).sort((a, b) => far(items[a]) - far(items[b])).forEach(i => { pool[i] = { n: green.n }; green.n -= items[i].seats.length; });
  return items.map((it, i) => it.seats.map(() => (S.chair === "white" ? pool[i].n-- > 0 : pool[i].n-- <= 0)));
}
/* puente para los módulos 3D */
window.App = {
  get S() { return S; }, get items() { return items; }, get view() { return view; },
  chairPlan, setView, setMode, goRoom: k => { goRoom(k); drawOpts(); refresh(); },
  netArea, capacity, cfgFor, ROOMS, STUDIOS, TERRACE, OPEN, isOpen, STUDIO_PLAN, bounds, slant, isTerra, isStudio, isTerrace, SEG, H, DOORS
};

/* ---------- exportar (A4 apaisado) ---------- */
function exportSVG() {
  const c = count(items, S.chair), W = 3508, Hh = 2480;
  const date = S.date ? S.date.split("-").reverse().join("/") : "";
  const rows = [["Redondas de 180", c.r180], ["Redondas de 200", c.r200], ["Tableros", c.board], ["Mesas de cóctel", c.cocktail], ["Sillas verdes", c.green], ["Sillas blancas", c.white], ["Gueridones", items.filter(i => i.type === "gueridon").length], ["TV", items.filter(i => i.type === "tv").length], ...items.filter(i => i.type === "stage" || i.type === "dance").map(i => [`${i.type === "stage" ? "Escenario" : "Pista de baile"} ${metres(i.w)} × ${metres(i.h)} m`, 1]), ["Estaciones de bebida", items.filter(i => i.type === "drink").length]].filter(r => r[1]);
  const SERIF = "Georgia, 'Times New Roman', serif", SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
  const t = (x, y, s, size, fill, w = 400, anchor = "start", fam = SANS, ls = 0) => `<text x="${x}" y="${y}" font-family="${fam}" font-size="${size}" font-weight="${w}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}">${esc(s)}</text>`;
  const stEl = $("status"), st = stEl.querySelector("strong").textContent;
  const col = stEl.classList.contains("bad") ? "#b3261e" : stEl.classList.contains("warn") ? "#c98a00" : stEl.classList.contains("free") ? "#4f5f59" : "#1f7a45";
  const pax = S.blank ? seated(items) : S.pax, space = ROOMS[S.room], setup = S.blank ? "Montaje libre" : SETUPS[S.setup];
  const title = S.name || space;
  const tsz = title.length > 22 ? 118 : title.length > 14 ? 150 : 190;
  const vb = viewBox(S.room).split(" ").map(Number), LX = 150, PX = 1180, PW = W - PX - 150, PH = Math.min(2020, Math.round(PW * vb[3] / vb[2])), PY = 150 + Math.round((2020 - PH) / 2);
  let y = 905, list = "";
  rows.forEach(r => { list += `<text x="${LX}" y="${y}" font-family="${SANS}" font-size="46" fill="#2a3531">${esc(r[1] + "  " + r[0])}</text>` + `<path d="M${LX} ${y + 24}H${PX - 130}" stroke="#d9d3c4" stroke-width="2"/>`; y += 84; });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}"><rect width="${W}" height="${Hh}" fill="#f7f4ec"/>`
    + `<rect x="${PX - 30}" y="${PY - 30}" width="${PW + 60}" height="${PH + 60}" rx="34" fill="#ffffff" stroke="#d9d3c4" stroke-width="3"/>`
    + `<svg x="${PX}" y="${PY}" width="${PW}" height="${PH}" viewBox="${viewBox(S.room)}">${planSVG(items.map(() => 0), null)}</svg>`
    + t(LX, 190, "KIMPTON LOS MONTEROS MARBELLA", 30, "#b9863f", 700, "start", SANS, 7)
    + t(LX, 190 + tsz * .95 + 40, title, tsz, "#14302a", 400, "start", SERIF, -2)
    + t(LX, 190 + tsz * .95 + 115, [setup, date].filter(Boolean).join("  ·  "), 48, "#5d6b66")
    + `<path d="M${LX} 600H${PX - 130}" stroke="#14302a" stroke-width="4"/>`
    + t(LX - 8, 790, String(pax), 220, "#14302a", 400, "start", SERIF, -4) + t(LX + 12 + String(pax).length * 112, 790, "pax", 62, "#5d6b66")
    + list
    + `<rect x="${LX}" y="${Math.max(y + 20, 1900)}" width="${PX - 130 - LX}" height="84" rx="42" fill="${col}"/>` + t(LX + (PX - 130 - LX) / 2, Math.max(y + 20, 1900) + 57, st.toUpperCase(), 38, "#ffffff", 700, "middle", SANS, 3)
    + `<path d="M150 2250H${W - 150}" stroke="#b9863f" stroke-width="5"/>`
    + t(150, 2345, "Plano orientativo a escala; medidas pendientes de validar en sala.", 34, "#5d6b66") + t(W - 150, 2345, "Montajes Los Monteros", 34, "#14302a", 700, "end", SANS, 4) + `</svg>`;
}
async function makePNG() {
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(exportSVG());
  const img = new Image(); img.src = url; await img.decode();
  const cv = document.createElement("canvas"); cv.width = 3508; cv.height = 2480;
  cv.getContext("2d").drawImage(img, 0, 0);
  return new Promise(res => cv.toBlob(res, "image/png"));
}
let dl = null;
window.claude?.use?.("downloads").then(d => dl = d);
function showPreview(blob, msg) {
  const r = new FileReader();
  r.onload = () => { $("previewImg").src = r.result; $("dlgMsg").textContent = msg; $("preview").showModal(); };
  r.readAsDataURL(blob);
}
$("export").onclick = async () => {
  selected = null; refresh();
  let blob;
  try { blob = await makePNG(); } catch (e) { $("status").innerHTML = "<strong>No se pudo crear la imagen</strong><p>Recarga la página y vuelve a exportar.</p>"; return; }
  const file = `montaje-${S.blank ? "libre" : S.setup}-${isStudio(S.room) ? "studio-" + S.room[1] : isOpen(S.room) ? ROOMS[S.room].toLowerCase().replace(/[^a-z]+/g, "-") : "terra-" + S.room}-${S.blank ? seated(items) : S.pax}pax.png`;
  if (dl) {
    try { await dl.save({ filename: file, data: blob }); return; }
    catch (e) { showPreview(blob, "No se ha descargado. Mantén pulsada la imagen o usa el botón derecho para guardarla."); return; }
  }
  if (!window.claude) { // fuera de Claude: descarga normal del navegador
    const l = document.createElement("a"); l.href = URL.createObjectURL(blob); l.download = file; l.click();
    setTimeout(() => URL.revokeObjectURL(l.href), 1000); return;
  }
  showPreview(blob, "Guarda la imagen con el botón derecho (o manteniéndola pulsada) e imprímela en A4 apaisado.");
};
$("dlgClose").onclick = () => $("preview").close();

/* ---------- arranque ---------- */
drawOpts();
load(); refresh();

/* ---------- ficha del espacio activo ---------- */
function updateHero() {
  const info = $("roomInfo").textContent, i = info.indexOf(": "), title = i > 0 ? info.slice(0, i) : info, dims = i > 0 ? info.slice(i + 2) : "";
  const setup = S.blank ? "Montaje libre" : SETUPS[S.setup], pax = S.blank ? seated(items) : S.pax;
  const html = `<span class="eyebrow">Espacio activo</span><h3>${esc(title)}</h3><p class="dims">${esc(dims)}</p><div class="stats"><span>${esc(setup)}</span><span>${pax} pax</span></div>`;
  $("hero").innerHTML = html; $("plate").innerHTML = html;
}

/* ---------- buscador ⌘K ---------- */
const cmd = { all: [], sel: 0 };
function cmdCollect() {
  const out = [], grp = el => el.closest("#viewPlan") ? "" : "";
  for (const [sel, g] of [["#rooms button", "Terras"], ["#terrace button", "Salones y espacios Mice"], ["#studios button", "Studios"], ["#venues .rooms button", "Otros espacios"], ["#setups button", "Montaje"]])
    document.querySelectorAll(sel).forEach(b => out.push({ el: b, g, t: b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild.textContent.trim() : (b.childNodes[b.childNodes.length - 1].textContent || "").trim() }));
  return out;
}
const norm = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function cmdRender() {
  const q = norm($("cmdIn").value.trim()), list = cmd.all.filter(x => !q || norm(x.t + " " + x.g).includes(q));
  cmd.list = list; cmd.sel = Math.min(cmd.sel, Math.max(0, list.length - 1));
  $("cmdList").innerHTML = list.map((x, i) => `<li data-i="${i}" class="${i === cmd.sel ? "on" : ""}"><span>${esc(x.t)}</span><em>${esc(x.g)}</em></li>`).join("") || `<li class="none">Sin resultados</li>`;
  const on = $("cmdList").querySelector(".on"); on && on.scrollIntoView({ block: "nearest" });
}
function cmdOpen() {
  if ($("viewPlan").hidden) { setView("plan"); }
  cmd.all = cmdCollect(); cmd.sel = 0; $("cmdIn").value = ""; $("cmdk").hidden = false; cmdRender(); $("cmdIn").focus();
}
const cmdClose = () => { $("cmdk").hidden = true; };
function cmdPick(i) { const x = cmd.list[i]; if (!x) return; cmdClose(); x.el.click(); }
$("cmdBtn").onclick = cmdOpen;
$("cmdIn").oninput = () => { cmd.sel = 0; cmdRender(); };
$("cmdList").onclick = e => { const li = e.target.closest("li[data-i]"); li && cmdPick(+li.dataset.i); };
$("cmdk").onmousedown = e => { if (e.target === $("cmdk")) cmdClose(); };
document.addEventListener("keydown", e => {
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("cmdk").hidden ? cmdOpen() : cmdClose(); return; }
  if (!$("cmdk").hidden) {
    if (e.key === "Escape") cmdClose();
    else if (e.key === "ArrowDown") { e.preventDefault(); cmd.sel = Math.min(cmd.list.length - 1, cmd.sel + 1); cmdRender(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); cmd.sel = Math.max(0, cmd.sel - 1); cmdRender(); }
    else if (e.key === "Enter") { e.preventDefault(); cmdPick(cmd.sel); }
    return;
  }
  if (e.key === "Escape" && document.body.classList.contains("present")) setPresent(false);
  else if (!typing && e.key.toLowerCase() === "p" && !e.metaKey && !e.ctrlKey && !$("viewPlan").hidden) setPresent(!document.body.classList.contains("present"));
});

/* ---------- modo presentación ---------- */
function setPresent(on) { document.body.classList.toggle("present", on); $("exitPresent").hidden = !on; }
$("presentBtn").onclick = () => setPresent(true);
$("exitPresent").onclick = () => setPresent(false);
updateHero();
