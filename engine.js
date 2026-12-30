/* Motor de montajes. Unidades en cm. x: 0 = pared de ventanas (Terra 3), 2450 = pared del escenario. */
const H = 1520;
const SEG = { 3: [0, 808], 2: [808, 1652], 1: [1652, 2450] };
const ROOMS = {
  "1": "Terra 1", "2": "Terra 2", "3": "Terra 3",
  "12": "Terra 1 + 2", "23": "Terra 2 + 3", "123": "Terra 1 + 2 + 3",
  s1: "Studio 1", s2: "Studio 2", s3: "Studio 3", tz: "Terraza Mice",
  jr: "Jara (restaurante)", jt: "Jara Terrace", az: "Azul Lounge", esc: "Escondido Rooftop", pi: "Piscina",
  lv: "Living", lb: "Library", l1: "Lounge Bar 1", l2: "Lounge Bar 2", at: "Terraza de Azul", pc: "Patio interior", oo: "Open Office", pn: "Pasillo Azul-Terraza Mice", gs: "Foyer Raquet", gi: "Foyer Pool"
};
/* Terraza contigua a Terra 3 (su pared derecha). cm, estimados a escala sobre el plano del hotel (±1 m). */
const TERRACE = { x: 2350, y: 2070, fixed: [
  { k: "planter", x0: 0, x1: 2350, y0: 0, y1: 360 },
  { k: "planter", x0: 370, x1: 1600, y0: 360, y1: 605 },
  { k: "square", x0: 580, x1: 940, y0: 750, y1: 1110 },
  { k: "bench", x0: 0, x1: 200, y0: 690, y1: 1680 },
  { k: "bar", x0: 465, x1: 1550, y0: 1630, y1: 2070 }
] };
const isTerrace = room => room === "tz";
const isTerra = room => /^[123]+$/.test(room);
const NOT_ON_TERRACE = ["escuela", "u"];
/* Espacios abiertos o de forma libre: un rectángulo envolvente (cm) y lo no utilizable como piezas "fijas". */
function fromZones(x, y, zones, fixed) { /* lo que no cae en ninguna zona útil se convierte en bloques no utilizables */
  const c = 25, nx = Math.ceil(x / c), ny = Math.ceil(y / c), out = [];
  const usable = (i, j) => zones.some(z => (i + .5) * c >= z[0] && (i + .5) * c <= z[2] && (j + .5) * c >= z[1] && (j + .5) * c <= z[3]);
  let open = [];
  for (let j = 0; j < ny; j++) {
    const runs = []; let s = -1;
    for (let i = 0; i <= nx; i++) { const v = i < nx && !usable(i, j); if (v && s < 0) s = i; if (!v && s >= 0) { runs.push([s, i]); s = -1; } }
    const next = [];
    for (const [a, b] of runs) { const m = open.find(o => o.a === a && o.b === b && !o.used); if (m) { m.used = true; m.j1 = j + 1; next.push(m); } else next.push({ a, b, j0: j, j1: j + 1 }); }
    open.filter(o => !o.used).forEach(o => out.push(o)); open = next; open.forEach(o => o.used = false);
  }
  open.forEach(o => out.push(o));
  return out.map(o => ({ k: "void", x0: o.a * c, x1: Math.min(o.b * c, x), y0: o.j0 * c, y1: Math.min(o.j1 * c, y) })).concat(fixed || []);
}
/* Espacios de forma libre: contorno útil y huecos (macetas, árboles, vasos, barras…) como polígonos en píxeles del plano.
   mk() los pasa a cm, fija el origen en la esquina del contorno y rasteriza lo no útil a bloques "void" para el motor;
   draw guarda las formas reales para dibujar el plano 2D y el 3D con sus curvas. */
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const circPx = (c, r, n = 16) => Array.from({ length: n }, (_, i) => [c[0] + r * Math.cos(2 * Math.PI * i / n), c[1] + r * Math.sin(2 * Math.PI * i / n)]);
const rectPx = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
function fromMask(x, y, usable, extra) {
  const c = 25, nx = Math.ceil(x / c), ny = Math.ceil(y / c), out = []; let open = [];
  for (let j = 0; j < ny; j++) {
    const runs = []; let s = -1;
    for (let i = 0; i <= nx; i++) { const v = i < nx && !usable((i + .5) * c, (j + .5) * c); if (v && s < 0) s = i; if (!v && s >= 0) { runs.push([s, i]); s = -1; } }
    const next = [];
    for (const [a, b] of runs) { const m = open.find(o => o.a === a && o.b === b && !o.used); if (m) { m.used = true; m.j1 = j + 1; next.push(m); } else next.push({ a, b, j0: j, j1: j + 1 }); }
    open.filter(o => !o.used).forEach(o => out.push(o)); open = next; open.forEach(o => o.used = false);
  }
  open.forEach(o => out.push(o));
  return out.map(o => ({ k: "void", x0: o.a * c, x1: Math.min(o.b * c, x), y0: o.j0 * c, y1: Math.min(o.j1 * c, y) })).concat(extra || []);
}
function mk({ ox, oy, s, outline, holes = [], items = [], label, smooth }) {
  const cvp = ([a, b]) => [(a - ox) / s * 100, (b - oy) / s * 100], O = outline.map(cvp);
  const mx = Math.min(...O.map(p => p[0])), my = Math.min(...O.map(p => p[1])), sh = p => [Math.round(p[0] - mx), Math.round(p[1] - my)];
  const out = O.map(sh), x = Math.max(...out.map(p => p[0])), y = Math.max(...out.map(p => p[1]));
  const hs = holes.map(h => ({ k: h.k, name: h.name, curve: h.curve, pts: (h.c ? circPx(h.c, h.r) : h.pts).map(cvp).map(sh) }));
  const its = items.map(i => { const [a, b] = sh(cvp([i.x0, i.y0])), [c, d] = sh(cvp([i.x1, i.y1])); return { k: i.k, name: i.name, x0: a, y0: b, x1: c, y1: d }; });
  const fixed = fromMask(x, y, (px, py) => inPoly(px, py, out) && !hs.some(h => inPoly(px, py, h.pts)), its);
  return { x, y, fixed, draw: { outline: out, holes: hs, items: its, label, smooth } };
}
const NO_BASE = { right: 0, left: 0, top: 0, bottom: 0 };
const whole = (x, y) => ({ x0: 0, x1: x, y0: 0, y1: y });
/* Detalle levantado de la imagen del plano de distribución P2 (12,65 px/m). cv() pasa píxeles de recorte a cm. */
const cv = (ox, oy, s) => (k, a, b, c, d) => ({ k, x0: Math.round((a - ox) / s * 100), y0: Math.round((b - oy) / s * 100), x1: Math.round((c - ox) / s * 100), y1: Math.round((d - oy) / s * 100) });
const cvz = (ox, oy, s) => (a, b, c, d) => [(a - ox) / s * 100, (b - oy) / s * 100, (c - ox) / s * 100, (d - oy) / s * 100];
const cols = (f, pts, r) => pts.map(([x, y]) => f("col", x - r, y - r, x + r, y + r));
/* Jara terrace: borde curvo (jardinera) por escalones y árboles */
const jtF = cv(175, 45, 50.6), jtZ = cvz(175, 45, 50.6);
const JT_ZONES = [jtZ(480, 45, 750, 230), jtZ(400, 230, 750, 330), jtZ(300, 330, 750, 430), jtZ(200, 430, 750, 560), jtZ(180, 560, 750, 720), jtZ(250, 720, 750, 850)];
const JT = { x: 1136, y: 1610 };
JT.fixed = fromZones(JT.x, JT.y, JT_ZONES, [[380, 240], [400, 470], [560, 465], [295, 635], [490, 710]].map(([x, y]) => jtF("planter", x - 55, y - 55, x + 55, y + 55)));
/* Jara (restaurante): 29,6 × 20,2 m, redibujado del plano de distribución adjunto el 26/12/2026 (px del plano, 9,09 px/m).
   Fijos: columnas, buffet frío y caliente, reservado, barras en U y tabiques de servicio; las bancadas se retiran (Rodrigo). */
const Q = { ox: 0, oy: 0, s: 9.09 };
/* plano interior de Jara (recorte 2×, 47,1 px/m, origen (20,20)); tabiques, barra, estaciones y buffets fijos; las bancadas no cuentan */
const J2 = { ox: 20, oy: 20, s: 47.1 };
const jb = (k, x0, y0, x1, y1, name) => ({ k, x0, y0, x1, y1, name });
const jCol = ([cx, cy]) => ({ k: "col", x0: cx - 11, y0: cy - 11, x1: cx + 11, y1: cy + 11 });
const JRM = mk({ ...J2, outline: [[20, 20], [1415, 20], [1415, 265], [1365, 265], [1365, 680], [1415, 680], [1415, 960], [255, 960], [255, 910], [20, 910]], items: [
  jb("block", 305, 392, 468, 590, "Barra"),
  jb("block", 553, 405, 690, 577, "Reservado"),
  jb("block", 778, 405, 908, 577, "Reservado"),
  jb("block", 132, 263, 245, 298, ""),
  jb("block", 480, 263, 700, 298, ""),
  jb("block", 868, 118, 908, 305, ""),
  jb("block", 212, 405, 245, 578, ""),
  jb("block", 175, 675, 330, 708, ""),
  jb("block", 480, 675, 652, 708, ""),
  jb("block", 790, 675, 910, 708, ""),
  jb("block", 868, 700, 910, 915, ""),
  jb("block", 1128, 262, 1365, 296, ""),
  jb("block", 1128, 678, 1365, 708, ""),
  jb("buffet", 1140, 70, 1357, 265, "Buffet frío"),
  jb("buffet", 1155, 838, 1362, 885, "Buffet caliente"),
  jb("service", 20, 708, 245, 910, "Servicio")
].concat([[677, 143], [883, 143], [1163, 143], [677, 280], [883, 280], [1163, 280], [567, 280], [392, 280], [392, 420], [567, 420], [677, 420], [883, 420], [883, 492], [883, 560], [567, 560], [677, 560], [392, 560], [228, 420], [228, 560], [1163, 420], [228, 690], [567, 690], [883, 690], [1163, 690], [228, 832], [392, 832], [567, 832], [567, 897], [883, 832], [883, 890], [1163, 900]].map(jCol)) });
/* Azul Lounge (cóctel bar): 9 × 17,4 m, del plano adjunto (recorte 5×, origen (520,270)): barra isla, dos escaleras, asiento fijo este y columnas */
const ac = (cx, cy) => [cx / 5 + 520, cy / 5 + 270];
const ab = (k, x0, y0, x1, y1, name) => { const [a, b] = ac(x0, y0), [c, d] = ac(x1, y1); return { k, x0: a, y0: b, x1: c, y1: d, name }; };
const aCol = ([cx, cy]) => { const [a, b] = ac(cx, cy); return { k: "col", x0: a - 2.3, y0: b - 2.3, x1: a + 2.3, y1: b + 2.3 }; };
const AZM = mk({ ...Q, outline: rectPx(597, 334, 682, 491.5), items: [
  ab("bar", 455, 575, 660, 845, "Barra"), ab("stairs", 545, 340, 650, 395), ab("stairs", 545, 1035, 650, 1095), ab("block", 735, 590, 800, 840, "Asiento fijo")
].concat([[395, 322], [545, 322], [655, 322], [805, 322], [395, 578], [395, 850], [538, 578], [535, 850], [800, 445], [800, 578], [800, 715], [800, 850], [800, 980], [395, 1105], [545, 1105], [655, 1105], [805, 1105]].map(aCol)) });
/* Piscina y su entorno (recorte 2×): vaso y piscinas pequeñas con 1 m libre al borde; tumbonas y camas se retiran */
/* Piscina y su entorno: plano de la zona de la piscina (px del recorte, 16,2 px/m). Incluye la plataforma de madera de la izquierda (≈ 9 × 11 m, con el césped de paso hasta el paseo).
   Los dos reservados de obra y sus jardineras (arriba a la derecha) NO son agua y no se pueden mover. */
const PS = { ox: 0, oy: 0, s: 16.2 };
const pcol = (x, y) => ({ k: "col", x0: x - 3.5, y0: y - 3.5, x1: x + 3.5, y1: y + 3.5 });
const PIM = mk({ ...PS, outline: [[47, 142], [262, 142], [262, 98], [925, 98], [925, 440], [262, 440], [262, 325], [47, 325]], holes: [
  { k: "pool", name: "Piscina (no montable)", pts: [[331, 172], [897, 172], [897, 297], [662, 297], [662, 281], [475, 281], [475, 297], [331, 297]] }],
  items: [
  { k: "stairs", x0: 640, y0: 120, x1: 660, y1: 172 }, { k: "planter", x0: 660, y0: 120, x1: 681, y1: 172 },
  { k: "block", name: "Reservado (obra)", x0: 681, y0: 120, x1: 757, y1: 172 }, { k: "planter", x0: 757, y0: 120, x1: 779, y1: 172 },
  { k: "block", name: "Reservado (obra)", x0: 779, y0: 120, x1: 855, y1: 172 }, { k: "planter", x0: 855, y0: 120, x1: 877, y1: 172 },
  { k: "stairs", x0: 877, y0: 120, x1: 897, y1: 172 },
  { k: "bar", name: "Costa Club", x0: 305, y0: 98, x1: 474, y1: 135 },
  { k: "planter", x0: 478, y0: 413, x1: 720, y1: 440 }, { k: "planter", x0: 720, y0: 416, x1: 925, y1: 426 },
  { k: "planter", x0: 307, y0: 365, x1: 345, y1: 440 }, { k: "planter", x0: 437, y0: 400, x1: 449, y1: 440 },
  ...[[47, 144], [122, 141], [195, 145], [47, 325], [122, 324], [195, 324], [47, 240], [195, 239]].map(([x, y]) => pcol(x, y))] });
/* Escondido Rooftop: 5 plataformas (plano de plataformas, 1 px = 3,2 cm; origen en la plataforma 5). Estimado, sin cotas. */
const px = (a, b, c, d) => [(a - 100) * 3.2, (b - 70) * 3.2, (c - 100) * 3.2, (d - 70) * 3.2];
const ESC_ZONES = [
  px(990, 395, 1290, 458), px(1195, 318, 1305, 395), px(1000, 458, 1180, 535),          /* plataforma 1 */
  px(740, 255, 960, 490),                                                              /* plataforma 2 */
  px(600, 185, 785, 445),                                                              /* plataforma 3 */
  px(420, 140, 590, 400), px(245, 170, 495, 218),                                      /* plataforma 4 */
  px(100, 70, 345, 170)                                                                /* plataforma 5 */
];
const escBox = (...r) => { const [a, b, c, d] = px(...r); return { x0: a, y0: b, x1: c, y1: d }; };
const ESC = { x: 3870, y: 1490, fixed: [{ k: "bar", ...escBox(860, 315, 965, 392) }, { k: "service", ...escBox(965, 315, 1190, 395) }] };
ESC.fixed = fromZones(ESC.x, ESC.y, ESC_ZONES, ESC.fixed);
/* ---- Espacios leídos del plano general P2 (imagen del PPTX, 12,65 px/m; los recortes ampliados llevan su escala) ---- */
const R2 = { ox: 0, oy: 0, s: 25.3 };                         /* recorte "derecha" 2×: origen (1550,300) (solo para el paseo norte) */
const rect2 = (a, b, c, d) => rectPx(a, b, c, d);
/* Lounges, Living, Library, Terraza y Patio: medidos del plano adjunto (9,09 px/m) */
const LV = mk({ ...Q, outline: rectPx(705, 280, 803, 332) });
const LB = mk({ ...Q, outline: rectPx(705, 493, 810, 545) });
const L1 = mk({ ...Q, outline: rectPx(567, 281, 682, 335), holes: [{ k: "piano", name: "Piano", pts: rectPx(578, 290, 592, 310) }] });
const L2 = mk({ ...Q, outline: rectPx(597, 492, 682, 528) });
/* Terraza de Azul (junto al cóctel bar, hacia la piscina): 4,3 × 23,3 m con cinco pantallas/jardineras al borde del terreno */
const AT = mk({ ...Q, outline: rectPx(558, 334, 597, 547), holes: [[336, 352], [371, 401], [421, 455], [474, 507], [528, 546]].map(([a, b]) => ({ k: "planter", pts: rectPx(558, a, 562, b) })) });
/* Patio interior (claustro): galería alrededor, fuente central y cuatro arriates en las esquinas */
const PC = mk({ ...Q, outline: rectPx(694, 337, 838, 491), holes: [
  { k: "pool", name: "Fuente", pts: rectPx(745, 399, 772, 427) },
  { k: "planter", pts: rectPx(707, 363, 744, 393) }, { k: "planter", pts: rectPx(773, 363, 810, 393) },
  { k: "planter", pts: rectPx(707, 428, 744, 463) }, { k: "planter", pts: rectPx(773, 428, 810, 463) }] });
/* Galerías de Terra (arriba y abajo de las tres salas, 24,9 m de largo) */
const GS = mk({ ...Q, outline: rectPx(346, 78, 572, 114) });
const GI = mk({ ...Q, outline: rectPx(346, 250, 572, 282) });
/* Paseo norte de la piscina (entre el Costa Club y la terraza de Terra) */
const PN = mk({ ...R2, outline: [[130, 145], [1290, 145], [1290, 384], [510, 384], [510, 270], [250, 270], [250, 300], [130, 300]], holes: [{ k: "planter", pts: rect2(575, 238, 830, 296) }] });
/* Jara Terrace, rehecha del plano original (px del plano adjunto, 9,09 px/m): zona blanca junto a la fachada de Jara, con borde curvo a la izquierda,
   palmeras y árboles existentes, y 3 plataformas rectangulares a la izquierda (en la franja de árboles) donde caben más mesas. */
const crOpen = (P, n = 6) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(d => .5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3))); } } o.push(P[P.length - 1]); return o; };
/* Open Office (planta -2,80, un nivel por debajo de Jara): 9,2 × 19,1 m, del plano de reformado (DXF, estado reformado, en m).
   Se gira el plano para dibujarlo apaisado con la terraza debajo. Diáfano, con 3 columnas y el bloque contiguo (oficina, escalera y aseos). La terraza se ve pero no se monta. */
const OOT = (x, y) => [Math.round((y - 46.79) * 100), Math.round((25.08 - x) * 100)];
const oor = (x0, y0, x1, y1) => { const [a, b] = OOT(x0, y0), [c, d] = OOT(x1, y1); return { x0: Math.min(a, c), y0: Math.min(b, d), x1: Math.max(a, c), y1: Math.max(b, d) }; };
const OOM = mk({ ox: 0, oy: 0, s: 100, outline: [OOT(15.89, 65.92), OOT(15.89, 46.79), OOT(25.08, 46.79), OOT(25.08, 65.92)], items: [
  { k: "block", name: "Oficina", ...oor(19.75, 46.79, 25.08, 51.86) },
  ...[[19.89, 62.32], [19.89, 58.72], [19.89, 55.12]].map(([x, y]) => ({ k: "col", ...oor(x, y, x + .67, y + .31) }))
] });
/* la terraza queda fuera del marco del montaje (solo se dibuja, encima de la fachada): poly = su contorno en L (cm locales, debajo de la sala); bottom = lo que sobresale por debajo */
OOM.draw.deco = { bottom: 434, poly: [OOT(15.89, 65.92), OOT(13.2, 65.92), OOT(13.2, 53.2), OOT(11.55, 53.2), OOT(11.55, 48.3), OOT(15.89, 48.3)], at: OOT(14.5, 59.5), grass: true, doors: [{ x0: 380, x1: 480, y: 533 }] };
const OPEN = {
  tz: { ...TERRACE, base: { right: 0, left: 200, top: 605, bottom: 440 }, clear: { x0: 960, x1: 2350, y0: 620, y1: 1620 } },
  jr: { ...JRM, base: NO_BASE, clear: whole(JRM.x, JRM.y) },
  lv: { ...LV, base: NO_BASE, clear: whole(LV.x, LV.y) }, lb: { ...LB, base: NO_BASE, clear: whole(LB.x, LB.y) },
  l1: { ...L1, base: NO_BASE, clear: whole(L1.x, L1.y) }, l2: { ...L2, base: NO_BASE, clear: whole(L2.x, L2.y) },
  at: { ...AT, no: ["imperial", "teatro"], base: NO_BASE, clear: whole(AT.x, AT.y) },
  pc: { ...PC, base: NO_BASE, clear: whole(PC.x, PC.y) },
  pn: { ...PN, base: NO_BASE, clear: whole(PN.x, PN.y) },
  gs: { ...GS, no: ["gala", "cabaret", "teatro", "escuela", "u", "imperial"], base: NO_BASE, clear: whole(GS.x, GS.y) },
  gi: { ...GI, no: ["gala", "cabaret", "teatro", "escuela", "u", "imperial"], base: NO_BASE, clear: whole(GI.x, GI.y) },
  pi: { ...PIM, no: ["imperial", "escuela", "u"], base: NO_BASE, clear: whole(PIM.x, PIM.y) },
  az: { ...AZM, base: NO_BASE, clear: whole(AZM.x, AZM.y) },
  oo: { ...OOM, base: NO_BASE, clear: whole(OOM.x, OOM.y) },
  esc: { ...ESC, no: ["imperial", "teatro"], base: NO_BASE, clear: whole(ESC.x, ESC.y) }
};
/* ---- Espacios combinables (como los Terra): se unen por su posición real en el plano P2 (12,65 px/m) ---- */
const P2POS = { l1: [567, 281], az: [597, 334], l2: [597, 492], at: [558, 334], lv: [705, 280], pc: [694, 337], lb: [705, 493] };   /* px del plano adjunto (9,09 px/m) */
const AZ_ORDER = ["l1", "az", "l2", "at", "lv", "pc", "lb"];
const AZ_SHORT = { l1: "Lounge Bar 1", az: "Azul Lounge", l2: "Lounge Bar 2", at: "Terraza de Azul", lv: "Living", pc: "Patio interior", lb: "Library" };
const FLOOR_KIND = { s1: "carpet", s2: "carpet", s3: "carpet", esc: "check", pi: "stone", pn: "stone", gs: "stone", gi: "stone", jr: "zellige", jt: "stone", az: "zellige", oo: "carpet", l1: "zellige", l2: "zellige", at: "stone", lv: "terrazzo", lb: "terrazzo", pc: "stone", tz: "stone", terra: "carpet" };
const sh2 = (pts, dx, dy) => pts.map(([a, b]) => [a + dx, b + dy]);
function combineOpen(pieces, label) {
  const parts = pieces.flatMap(p => (p.outlines || [p.outline]).map((o, i) => ({ o, f: (p.floors || [])[i] || p.floor, dx: p.dx, dy: p.dy })));
  const mnx = Math.min(0, ...parts.map(q => Math.min(...q.o.map(p => p[0] + q.dx)))), mny = Math.min(0, ...parts.map(q => Math.min(...q.o.map(p => p[1] + q.dy))));
  pieces = pieces.map(p => ({ ...p, dx: p.dx - mnx, dy: p.dy - mny }));
  const outlines = parts.map(q => sh2(q.o, q.dx - mnx, q.dy - mny)), floors = parts.map(q => q.f);
  const holes = pieces.flatMap(p => p.holes.map(h => ({ ...h, pts: sh2(h.pts, p.dx, p.dy) })));
  const items = pieces.flatMap(p => p.items.map(i => ({ ...i, x0: i.x0 + p.dx, x1: i.x1 + p.dx, y0: i.y0 + p.dy, y1: i.y1 + p.dy })));
  const all = outlines.flat(), x = Math.max(...all.map(p => p[0])), y = Math.max(...all.map(p => p[1]));
  const fixed = fromMask(x, y, (px, py) => outlines.some(o => inPoly(px, py, o)) && !holes.some(h => inPoly(px, py, h.pts)), items);
  const no = ["imperial", "teatro", "escuela", "u"].filter(k => pieces.every(p => (p.no || []).includes(k)));
  return { x, y, fixed, no, base: NO_BASE, clear: whole(x, y), draw: { outline: outlines[0], outlines, floors, holes, items, label, smooth: false } };
}
const pieceOf = id => { const T = OPEN[id]; return { outline: T.draw.outline, outlines: T.draw.outlines, floors: T.draw.floors, holes: T.draw.holes, items: T.draw.items, no: T.no, floor: FLOOR_KIND[id] }; };
/* Jara Terrace, rehecha del recorte del plano original (3x, 47,4 px/m): terraza pegada a la fachada de Jara, limitada por el borde curvo (jardinera),
   con 5 palmeras existentes (EX), y 3 plataformas rectangulares a la izquierda de la línea discontinua roja. Las plataformas son piezas separadas (entre ambas hay jardín). */
{
  const O = [230, 118, 47.4], c = ([a, b]) => [Math.round((a - O[0]) / O[2] * 100), Math.round((b - O[1]) / O[2] * 100)];
  const poly = P => P.map(c), tree = ([a, b], r = 34) => ({ k: "tree", pts: circPx([a, b], r).map(c) });
  const inner = [[950, 125], [925, 160], [912, 210], [905, 270], [885, 335], [845, 395], [790, 440], [735, 490], [690, 545], [665, 600], [660, 660], [668, 720], [690, 780], [730, 835], [790, 872], [870, 888], [960, 888]];
  const outer = inner.map((p, i) => { const q = inner[Math.min(i + 1, inner.length - 1)], r = inner[Math.max(i - 1, 0)], tx = q[0] - r[0], ty = q[1] - r[1], L = Math.hypot(tx, ty) || 1; return [p[0] - ty / L * 36, p[1] + tx / L * 36]; });
  const band = { k: "planter", name: "Jardinera", pts: poly([...inner, ...outer.reverse()]) };
  const T = [[1185, 118], [590, 118], [565, 130], [275, 130], [275, 282], [480, 282], [470, 320], [462, 355], [255, 355], [255, 515], [457, 515], [460, 560], [462, 605], [230, 605], [230, 822], [515, 822], [545, 858], [605, 888], [700, 894], [870, 894], [960, 890], [1005, 872], [1022, 830], [1030, 795], [1060, 780], [1110, 777], [1185, 777]];
  const pc = (outline, holes = []) => ({ outline: poly(outline), holes: holes.map(h => tree(h)), items: [], no: ["imperial"], floor: "stone", dx: 0, dy: 0 });
  const piece = pc(T, [[838, 300], [843, 540], [1005, 520], [755, 685], [940, 755]]); piece.holes.push(band);
  OPEN.jt = { ...combineOpen([piece], "Jara Terrace"), base: NO_BASE };
  OPEN.jt.clear = whole(OPEN.jt.x, OPEN.jt.y);
}
/* "az+at+l1" (espacios del lobby/Azul) o "123+tz" (Terra + Terraza). Devuelve true si el id es válido y queda registrado. */
function ensureRoom(room) {
  if (room in OPEN || room in STUDIOS || isTerra(room) || ROOMS[room] !== undefined && !String(room).includes("+")) return true;
  if (typeof room !== "string" || !room.includes("+")) return false;
  const parts = room.split("+");
  if (parts.length === 2 && parts.includes("jr") && parts.includes("jt")) {
    OPEN[room] = combineOpen([{ ...pieceOf("jt"), dx: 0, dy: 0 }, { ...pieceOf("jr"), dx: OPEN.jt.x, dy: 0 }], "Jara + Jara Terrace");
    ROOMS[room] = "Jara + Jara Terrace"; return true;
  }
  const EXTRA = ["tz", "gs", "gi", "pn"], terraP = parts.filter(p => /^[123]+$/.test(p));
  if (parts.length >= 2 && new Set(parts).size === parts.length && terraP.length <= 1 && parts.every(p => terraP.includes(p) || EXTRA.includes(p))) {
    const t = terraP[0] || "", has = k => parts.includes(k);
    if (t && (t.split("").some((c, i, a2) => a2.indexOf(c) !== i) || (t.includes("1") && t.includes("3") && !t.includes("2")))) return false;
    const TX = TERRACE.x, DY = 458, ps = [];
    if (has("tz")) ps.push({ outline: rectPx(0, 0, TX, TERRACE.y), holes: [], items: TERRACE.fixed.map(o => ({ ...o })), floor: "stone", dx: -TX, dy: -DY });
    if (t) {
      const xs = t.split("").map(c => SEG[c]), x0 = Math.min(...xs.map(a2 => a2[0])), x1 = Math.max(...xs.map(a2 => a2[1]));
      const walls = has("tz") && t.includes("3") ? [[605, 830], [1080, 1310], [1550, 1820]].map(([a2, b2]) => ({ k: "block", name: "", x0: -10, x1: 10, y0: a2 - DY, y1: b2 - DY })) : [];
      ps.push({ outline: rectPx(0, 0, x1 - x0, H), holes: [], items: walls, floor: "carpet", dx: x0, dy: 0 });
    }
    if (has("gs")) ps.push({ ...pieceOf("gs"), dx: 0, dy: -OPEN.gs.y });
    if (has("gi")) ps.push({ ...pieceOf("gi"), dx: 0, dy: H });
    if (has("pn")) ps.push({ ...pieceOf("pn"), dx: -TX + 55, dy: H + OPEN.gi.y });
    OPEN[room] = combineOpen(ps, "Combinación");
    ROOMS[room] = [t && ROOMS[t], has("tz") && ROOMS.tz, has("gs") && ROOMS.gs, has("gi") && ROOMS.gi, has("pn") && ROOMS.pn].filter(Boolean).join(" + "); return true;
  }
  if (!parts.every(p => AZ_ORDER.includes(p)) || new Set(parts).size !== parts.length || parts.length < 2) return false;
  const ids = AZ_ORDER.filter(p => parts.includes(p)), mx = Math.min(...ids.map(i => P2POS[i][0])), my = Math.min(...ids.map(i => P2POS[i][1]));
  OPEN[room] = combineOpen(ids.map(i => ({ ...pieceOf(i), dx: Math.round((P2POS[i][0] - mx) / 9.09 * 100), dy: Math.round((P2POS[i][1] - my) / 9.09 * 100) })), "Combinación");
  ROOMS[room] = ids.map(i => AZ_SHORT[i]).join(" + "); return true;
}
const comboKey = ids => AZ_ORDER.filter(i => ids.includes(i)).join("+");
const isOpen = room => room in OPEN || ensureRoom(room) && room in OPEN;
const notOn = (room, s) => isOpen(room) && (NOT_ON_TERRACE.includes(s) || (OPEN[room].no || []).includes(s));
/* huella de un mueble (cm): círculo o rectángulo con sus sillas, para saber si pisa algo fijo */
function footprint(it) {
  const sw = it.rot === 90 || it.rot === 270;
  if (it.type === "r180") return { r: 90 };
  if (it.type === "r200") return { r: 100 };
  if (it.type === "cocktail") return { r: 50 };
  if (it.type === "imperial") return it.along === "y" ? { hw: it.w / 2 + 45, hh: it.h / 2 } : { hw: it.w / 2, hh: it.h / 2 + 45 };
  let hw, hh;
  if (it.type === "row") { hw = it.w / 2 + 8; hh = 36; } else if (it.type === "board") { hw = 104; hh = 36; }
  else if (it.w && it.h) { hw = it.w / 2; hh = it.h / 2; } else { hw = hh = 20; }
  return sw ? { hw: hh, hh: hw } : { hw, hh };
}
const hitsFixed = (it, fixed, tol = 5) => {
  const f = footprint(it);
  return fixed.some(o => {
    if (f.r) { const dx = Math.max(o.x0 - it.x, 0, it.x - o.x1), dy = Math.max(o.y0 - it.y, 0, it.y - o.y1); return dx * dx + dy * dy < (f.r - tol) * (f.r - tol); }
    return o.x0 < it.x + f.hw - tol && o.x1 > it.x - f.hw + tol && o.y0 < it.y + f.hh - tol && o.y1 > it.y - f.hh + tol;
  });
};
const overFixed = (it, room = "tz") => hitsFixed(it, OPEN[room].fixed);
/* fondo que ya ocupa lo fijo en cada orientación, y zona despejada para mesas imperiales */
const netArea = room => {
  if (!isOpen(room)) { const b = bounds(room); return (b.x1 - b.x0) * b.y1 / 1e4; }
  const T = OPEN[room];
  const c = 25, nx = Math.ceil(T.x / c), ny = Math.ceil(T.y / c), g = new Uint8Array(nx * ny);   /* unión de lo fijo, sin contar dos veces lo solapado */
  for (const o of T.fixed) for (let j = Math.max(0, Math.floor(o.y0 / c)); j < Math.min(ny, Math.ceil(o.y1 / c)); j++) for (let i = Math.max(0, Math.floor(o.x0 / c)); i < Math.min(nx, Math.ceil(o.x1 / c)); i++) g[j * nx + i] = 1;
  let free = 0; for (let k = 0; k < g.length; k++) if (!g[k]) free++;
  return free * c * c / 1e4;
};
/* Studios: cm, estimados a escala sobre plano (±30 cm), pendientes de medir. x horizontal, y vertical. */
const STUDIOS = { s1: { x: 640, y: 590, front: "top" }, s2: { x: 640, y: 400, front: "right" }, /* pared superior inclinada: 8,40 m a la izquierda y 7,65 m a la derecha; se monta en el rectángulo útil */
  s3: { x: 590, y: 765, top: 75, front: "top" } };
const slant = room => (STUDIOS[room] || {}).top || 0;
const isStudio = room => room in STUDIOS;
const SETUPS = {
  gala: "Gala", cabaret: "Cabaret", teatro: "Teatro", escuela: "Escuela",
  u: "Forma de U", imperial: "Imperial", coctel: "Cóctel", coffee: "Coffee break"
};
const STOCK = { r180: 20, r200: 11, board: 78, green: 245, white: 183, cocktail: 25 };
/* montajes reales confirmados por Rodrigo: redondas más juntas que en Terra (4 mesas en el Studio 3) */
const ROUND_ROOM = { s3: { gap: 105, wall: 55, minGap: 100, minWall: 50, opt: 32, max: 40 } };
const HOUSE = { "1": 80, "2": 80, "3": 80, "12": 160, "23": 160, "123": 250 };
const HOUSE_MAX = { "123": 280 };

const DOORS = [[161, 180], [509, 180], [1102, 251], [1764, 180], [2112, 180]];
function bounds(room) {
  if (isOpen(room)) return { x0: 0, x1: OPEN[room].x, y0: 0, y1: OPEN[room].y };
  if (isStudio(room)) return { x0: 0, x1: STUDIOS[room].x, y0: 0, y1: STUDIOS[room].y };
  const xs = room.split("").map(s => SEG[s]);
  return { x0: Math.min(...xs.map(a => a[0])), x1: Math.max(...xs.map(a => a[1])), y0: 0, y1: H };
}
/* marco local: u = distancia a la pared frontal, v = lateral */
function frame(room, front) {
  const b = bounds(room), w = b.x1 - b.x0, H = b.y1;
  const horiz = front === "right" || front === "left";
  return {
    D: horiz ? w : H, W: horiz ? H : w,
    pt(u, v) {
      if (front === "right") return { x: b.x1 - u, y: v };
      if (front === "left") return { x: b.x0 + u, y: H - v };
      if (front === "top") return { x: b.x0 + v, y: u };
      return { x: b.x1 - v, y: H - u };
    },
    /* giro que lleva "mirar hacia arriba de la pantalla" a "mirar al frente" */
    face: { right: 90, left: 270, top: 0, bottom: 180 }[front]
  };
}
function seatsRound(d, n, arcFrom, arcTo) {
  const r = d / 2 + 16, out = [];
  if (arcFrom === undefined) {
    for (let i = 0; i < n; i++) out.push(360 / n * i);
  } else {
    for (let i = 0; i < n; i++) out.push(arcFrom + (arcTo - arcFrom) * (n === 1 ? .5 : i / (n - 1)));
  }
  return out.map(a => ({ x: +(Math.sin(a * Math.PI / 180) * r).toFixed(1), y: +(-Math.cos(a * Math.PI / 180) * r).toFixed(1), a }));
}
let uid = 1;
const item = (type, p, extra) => Object.assign({ id: uid++, type, x: Math.round(p.x), y: Math.round(p.y), rot: 0, seats: [] }, extra);

/* rectángulo local {u0,u1,v0,v1} que no puede pisar una mesa redonda */
const hits = (u, v, r, o) => {
  const du = Math.max(o.u0 - u, 0, u - o.u1), dv = Math.max(o.v0 - v, 0, v - o.v1);
  return du * du + dv * dv < r * r;
};

function extrasItems(cfg, f) {
  const items = [], obst = [], e = cfg.extras;
  const terr = isOpen(cfg.room);
  let front = terr ? OPEN[cfg.room].base[cfg.front] : 0, back = 0, side = 0;
  if (terr) for (const o of OPEN[cfg.room].fixed) { /* lo fijo, pasado al marco local */
    const uv = (x, y) => ({ right: [f.D - x, y], left: [x, f.W - y], top: [y, x], bottom: [f.D - y, f.W - x] })[cfg.front];
    const [a, b] = [uv(o.x0, o.y0), uv(o.x1, o.y1)];
    obst.push({ u0: Math.min(a[0], b[0]), u1: Math.max(a[0], b[0]), v0: Math.min(a[1], b[1]), v1: Math.max(a[1], b[1]), fixed: true });
  }
  const add = (type, u, v, w, h, label) => {
    if (terr) { /* si cae sobre algo fijo o sobre otro extra, se busca el hueco más cercano */
      const free = (a, b) => a - h / 2 >= 0 && a + h / 2 <= f.D && b - w / 2 >= 0 && b + w / 2 <= f.W && !obst.some(o => a + h / 2 > o.u0 && a - h / 2 < o.u1 && b + w / 2 > o.v0 && b - w / 2 < o.v1);
      if (!free(u, v)) {
        let best = null;
        for (let a = h / 2; a <= f.D - h / 2; a += 25) for (let b = w / 2; b <= f.W - w / 2; b += 25) {
          const d = Math.hypot(a - u, b - v);
          if ((!best || d < best.d) && free(a, b)) best = { a, b, d };
        }
        if (best) { u = best.a; v = best.b; }
      }
    }
    const p = f.pt(u, v);
    items.push(item(type, p, { w, h, rot: f.face % 180, label }));
    obst.push({ u0: u - h / 2, u1: u + h / 2, v0: v - w / 2, v1: v + w / 2 });
  };
  const size = (w, d, dw, dd) => [Math.min((w || dw) * 100, f.W), Math.min((d || dd) * 100, f.D)];
  if (e.stage) {
    const [w, d] = size(cfg.stageW, cfg.stageD, 4, 2);
    add("stage", front + d / 2, f.W / 2, w, d, "Escenario");
    front += d;
  }
  if (e.head && cfg.setup !== "imperial") {
    const at = front;
    const n = Math.max(1, Math.ceil((cfg.headPax || 6) / 3));
    const w = n * 180;
    for (let i = 0; i < n; i++) {
      const v = f.W / 2 - w / 2 + 90 + i * 180;
      const p = f.pt(at + 150, v);
      const seats = Math.min(3, (cfg.headPax || 6) - i * 3);
      items.push(item("board", p, { rot: f.face, head: true, seats: Array.from({ length: seats }, (_, k) => ({ x: (k - (seats - 1) / 2) * 60, y: -52, a: 180 })) }));
      /* la presidencia mira a la sala: sillas entre la mesa y la pared */
      items[items.length - 1].seats.forEach(s => { s.y = -52; s.a = 0; });
    }
    obst.push({ u0: at, u1: at + 230, v0: f.W / 2 - w / 2, v1: f.W / 2 + w / 2 });
    front = at + 280;
  }
  if (e.dance) {
    const def = Math.max(2, Math.min(5, (f.W - 300) / 100));
    const [w, d] = size(cfg.danceW, cfg.danceD, def, def);
    add("dance", Math.min(front + 80 + d / 2, f.D - d / 2), f.W / 2, w, d, "Pista");
    front += 80 + d;
  }
  if (e.tv) add("tv", 30, f.W * .22, 140, 40, "TV");
  if (e.dj) add("dj", 80, f.W - 190, 180, 80, "DJ");
  if (e.bar) { add("bar", f.D - 45, f.W / 2, 400, 70, "Barra"); back = 110; }
  if (e.buffet) {
    add("buffet", f.D / 2, 50, 90, Math.min(360, f.D - 300), "Buffet");
    add("buffet", f.D / 2, f.W - 50, 90, Math.min(360, f.D - 300), "Buffet");
    side = 100;
  }
  if (e.tech) add("tech", f.D - 45, 200, 180, 45, "Técnica");
  if (e.drink) {
    /* tableros sin sillas contra la pared del fondo, sin pisar barra, técnica ni puertas */
    let left = cfg.drinks || 2;
    /* primero la pared del fondo; si hay puertas, las laterales */
    const spots = [200, f.W - 200, 400, f.W - 400, 600, f.W - 600, f.W / 2].filter(v => v >= 160 && v <= f.W - 160).map(v => [f.D - 30, v, 180, 45]);
    for (const d of [200, 420, 640, 860, 1100]) spots.push([f.D - d, 30, 45, 180], [f.D - d, f.W - 30, 45, 180]);
    for (const [u, v, w, h] of spots) {
      if (!left) break;
      const p = f.pt(u, v);
      const taken = obst.some(o => u + h / 2 > o.u0 - 20 && u - h / 2 < o.u1 + 20 && v + w / 2 > o.v0 - 20 && v - w / 2 < o.v1 + 20);
      const door = isTerra(cfg.room) && (p.y < 100 || p.y > H - 100) && DOORS.some(([x, dw]) => p.x + 90 > x && p.x - 90 < x + dw);
      const stage = isTerra(cfg.room) && p.x > 2350 && ((p.y + 90 > 360 && p.y - 90 < 1160) || (p.y + 90 > 154 && p.y - 90 < 250));
      if (taken || door || stage || u - h / 2 < 100) continue;
      add("drink", u, v, w, h, "Bebidas"); left--;
    }
    back = Math.max(back, 110);
  }
  /* al aire libre las redondas aprovechan los laterales del escenario y la pista */
  const roundFront = terr && !e.head ? OPEN[cfg.room].base[cfg.front] : front;
  return { items, obst, front, roundFront, back, side };
}
function gueridons(cfg, f) {
  if (!cfg.extras.gueridon) return [];
  return [[40, 40], [40, f.W - 40], [f.D - 40, 40], [f.D - 40, f.W - 40]]
    .map(([u, v]) => item("gueridon", f.pt(u, v), { w: 60, h: 60, label: "G" }))
    .filter(i => !isOpen(cfg.room) || !overFixed(i, cfg.room));
}

/* posiciones para mesas redondas: rejilla y tresbolillo, se queda con la mayor */
function roundSlots(f, ex, d, gap, wall) {
  const p = d + gap, m = wall + d / 2;
  const u0 = Math.max(m, ex.roundFront + d / 2 + 30), u1 = f.D - Math.max(m, ex.back + d / 2);
  const v0 = m + ex.side, v1 = f.W - m - ex.side;
  if (u1 < u0 || v1 < v0) return [];
  const spread = (a, b, n) => n === 1 ? [(a + b) / 2] : Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
  const cnt = (len, step) => Math.floor(len / step + 1e-6) + 1;
  const tries = [];
  const nu = cnt(u1 - u0, p), nv = cnt(v1 - v0, p);
  tries.push(spread(u0, u1, nu).flatMap(u => spread(v0, v1, nv).map(v => ({ u, v }))));
  for (const axis of ["u", "v"]) {
    const [a0, a1, b0, b1] = axis === "u" ? [u0, u1, v0, v1] : [v0, v1, u0, u1];
    const row = p * Math.sqrt(3) / 2, na = cnt(a1 - a0, row), nb = cnt(b1 - b0, p), out = [];
    spread(a0, a1, na).forEach((a, i) => {
      const off = i % 2 ? p / 2 : 0;
      for (let k = 0; k < nb; k++) {
        const b = b0 + off + k * p;
        if (b <= b1 + 1) out.push(axis === "u" ? { u: a, v: b } : { u: b, v: a });
      }
    });
    tries.push(out);
  }
  return tries.map(t => t.filter(s => !ex.obst.some(o => hits(s.u, s.v, d / 2 + 30, o))))
    .reduce((best, t) => t.length > best.length ? t : best, []);
}

function buildRounds(cfg, f, ex, N, tight) {
  const cab = cfg.setup === "cabaret";
  const per = cab ? { r180: cfg.cabPax, r200: cfg.cabPax } : { r180: cfg.p180 || 10, r200: cfg.p200 || 12 };
  const own = ROUND_ROOM[cfg.room];
  const gap = own ? own.gap : tight ? 137 : 160, wall = own ? own.wall : tight ? 85 : 90;
  let best = null, done = false;
  /* con mesas de 200 la rejilla se calcula para la grande: nunca se incumple el paso */
  {
  for (let big = 0; big <= STOCK.r200 && !done; big++) {
    for (let small = 0; small <= STOCK.r180; small++) {
      const n = big + small;
      if (!n || (cab && big && small < STOCK.r180)) continue;
      const eff = big ? 200 : 180;
      const slots = roundSlots(f, ex, Math.round(eff), gap, wall);
      if (slots.length < n) continue;
      const cap = big * per.r200 + small * per.r180;
      if (!best || cap > best.cap) best = { n, m: { big, small }, slots, cap };
      if (cap >= N) { best = { n, m: { big, small }, slots, cap }; done = true; break; }
    }
  }
  
  }
  if (!best) return [];
  /* se ocupan las posiciones más cercanas al frente y al centro */
  const chosen = best.slots.slice().sort((a, b) => a.u - b.u || Math.abs(a.v - f.W / 2) - Math.abs(b.v - f.W / 2)).slice(0, best.n)
    .sort((a, b) => b.u - a.u);
  let left = Math.min(N, best.cap);
  return chosen.map((s, i) => {
    const big = i < best.m.big, max = big ? per.r200 : per.r180;
    const rest = chosen.length - i;
    const big_left = Math.max(0, best.m.big - i), capRest = big_left * per.r200 + (rest - big_left) * per.r180;
    const n = Math.max(0, Math.min(max, Math.ceil(left * max / capRest)));
    left -= n;
    const t = item(big ? "r200" : "r180", f.pt(s.u, s.v), {});
    const d = big ? 200 : 180;
    /* cabaret: arco trasero, nadie de espaldas al frente */
    t.seats = cab ? seatsRound(d, n, 60, 300) : seatsRound(d, n);
    if (cab) t.rot = f.face;
    return t;
  });
}

function buildTheatre(cfg, f, ex, N, tight) {
  const st = isStudio(cfg.room);
  const sw = tight ? 51 : 55, rp = st ? (tight ? 85 : 90) : tight ? 90 : 100, aisle = st ? (tight ? 70 : 90) : tight ? 120 : 150, wall = st ? (tight ? 30 : 40) : tight ? 90 : 100;
  const front = Math.max(st ? (tight ? 130 : 150) : tight ? 200 : 250, ex.front + 50), back = Math.max(wall, ex.back);
  const usable = f.W - 2 * (wall + ex.side);
  let blocks = 2, per = Math.floor((usable - aisle) / 2 / sw);
  while (per > 14) { blocks++; per = Math.floor((usable - (blocks - 1) * aisle) / blocks / sw); }
  if (per < 1) return [];
  const total = blocks * per * sw + (blocks - 1) * aisle, start = (f.W - total) / 2;
  const rows = []; let room = 0;
  for (let u = front + 27; u + 27 <= f.D - back && room < N; u += rp) {
    const vs = Array.from({ length: blocks }, (_, b) => start + b * (per * sw + aisle) + per * sw / 2);
    const hit = v => ex.obst.some(o => u + 27 > o.u0 && u - 27 < o.u1 && v + per * sw / 2 > o.v0 && v - per * sw / 2 < o.v1);
    /* si un bloque choca con algo, se quita también su simétrico */
    const free = vs.filter((v, i) => !hit(v) && !hit(vs[blocks - 1 - i]));
    if (!free.length) continue;
    rows.push({ u, free }); room += per * free.length;
  }
  /* se llena desde atrás: la fila incompleta queda delante */
  const items = []; let left = N;
  for (const { u, free } of rows.reverse()) {
    if (left <= 0) break;
    const n = Math.min(per, Math.ceil(left / free.length));
    for (const v of free) items.push(item("row", f.pt(u, v), { rot: f.face, w: n * sw, seats: Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * sw, y: 0, a: 180 })) }));
    left -= n * free.length;
  }
  return items;
}

function buildSchool(cfg, f, ex, N, tight) {
  const st = isStudio(cfg.room);
  const rp = tight ? 135 : 150, aisle = st ? 60 : tight ? 90 : 120, wall = st ? (tight ? 20 : 60) : tight ? 80 : 100;
  const front = Math.max(st ? (tight ? 130 : 170) : tight ? 200 : 250, ex.front + 30), back = Math.max(tight ? (st ? 20 : 40) : (st ? 40 : 70), ex.back);
  const usable = f.W - 2 * (wall + ex.side);
  /* solo repartos simétricos con pasillo: gana el de más tableros */
  const width = g => g.reduce((t, n) => t + n * 180, 0) + (g.length - 1) * aisle;
  const groups = (st ? [[1, 1, 1], [3], [2], [1, 1], [1]] : [[2, 2, 2], [3, 3], [2, 2], [1, 2, 1], [1, 1, 1], [1, 1]]).filter(g => width(g) <= usable)
    .sort((a, b) => b.reduce((t, n) => t + n, 0) - a.reduce((t, n) => t + n, 0))[0];
  if (!groups) return [];
  const centres = []; let v = (f.W - width(groups)) / 2;
  for (const g of groups) { for (let k = 0; k < g; k++) centres.push(v + 90 + k * 180); v += g * 180 + aisle; }
  const M = centres.length;
  let boards = STOCK.board - ex.items.filter(i => ["board", "drink", "tech"].includes(i.type)).length, room = 0;
  const rows = [];
  for (let u = front + 22; u + 90 <= f.D - back && room < N; u += rp) {
    const hit = c => ex.obst.some(o => u + 90 > o.u0 && u - 22 < o.u1 && c + 90 > o.v0 && c - 90 < o.v1);
    /* parejas espejo, de dentro hacia fuera */
    const pairs = [];
    for (let i = Math.ceil(M / 2) - 1; i >= 0; i--) {
      const pair = i === M - 1 - i ? [centres[i]] : [centres[i], centres[M - 1 - i]];
      if (boards < pair.length || pair.some(hit)) continue;
      pairs.push(pair); boards -= pair.length; room += 3 * pair.length;
    }
    if (pairs.length) rows.push({ u, pairs });
  }
  /* se llena desde atrás: la fila incompleta queda delante */
  const items = []; let left = N;
  for (const { u, pairs } of rows.reverse()) {
    for (const pair of pairs) {
      if (left <= 0) break;
      const n = Math.min(3, Math.ceil(left / pair.length));
      for (const c of pair) items.push(item("board", f.pt(u, c), { rot: f.face, seats: Array.from({ length: n }, (_, k) => ({ x: (k - (n - 1) / 2) * 60, y: 52, a: 180 })) }));
      left -= n * pair.length;
    }
  }
  return items;
}

function buildU(cfg, f, ex, N, tight) {
  const st = isStudio(cfg.room);
  const wall = st ? (tight ? 75 : 90) : tight ? 90 : 120;
  const front = Math.max(st ? (tight ? 130 : 150) : tight ? 180 : 250, ex.front + 40), back = Math.max(wall, ex.back);
  const sMax = Math.floor((f.D - front - back - 45) / 180);
  const bMax = Math.min(6, Math.floor((f.W - 2 * (wall + ex.side)) / 180));
  if (sMax < 1 || bMax < 2) return [];
  let pick = null;
  for (let b = 2; b <= bMax; b++) for (let s = 1; s <= sMax; s++) {
    const cap = 3 * (2 * s + b);
    const score = (cap >= N ? cap - N : 1000 + N - cap) * 10 + Math.abs(s - b);
    if (!pick || score < pick.score) pick = { b, s, cap, score };
  }
  const { b, s } = pick, items = [];
  const uBack = front + s * 180 + 22, wHalf = b * 90;
  let left = Math.min(N, pick.cap + (tight ? 2 : 0));
  const seats = (n, sign) => Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * 60, y: 52 * sign, a: sign > 0 ? 180 : 0 }));
  const put = (u, v, rot, sign) => {
    const n = Math.min(3, left); left -= n;
    items.push(item("board", f.pt(u, v), { rot: (f.face + rot) % 360, seats: seats(n, sign) }));
  };
  for (let i = 0; i < b; i++) put(uBack, f.W / 2 - wHalf + 90 + i * 180, 0, 1);
  for (let i = s - 1; i >= 0; i--) {
    put(front + 90 + i * 180, f.W / 2 - wHalf + 22, 90, 1);
    put(front + 90 + i * 180, f.W / 2 + wHalf - 22, 90, -1);
  }
  /* pax extra en las esquinas */
  [items[0], items[b - 1]].forEach((t, i) => {
    if (left > 0 && t) { t.seats.push({ x: i ? 118 : -118, y: 0, a: i ? 90 : 270 }); left--; }
  });
  return items;
}

/* Imperiales en espacios abiertos: se colocan una a una en los huecos libres (sin pisar lo fijo ni los muros), la más larga que quepa primero */
function imperialOpen(cfg, room, N, tight, tw, b) {
  const wide = cfg.wide, heads = wide === 4 ? 6 : 0, fixed = OPEN[room].fixed, W = OPEN[room].x, H = OPEN[room].y;
  const edge = tight ? 80 : 100, gap = tight ? 100 : 130, step = 20;
  const inside = (x, y, hw, hh) => x - hw >= b.x0 + edge * .5 && x + hw <= b.x1 - edge * .5 && y - hh >= b.y0 + edge * .5 && y + hh <= b.y1 - edge * .5;
  const mkTable = (cx, cy, segs, share, along) => {
    const L = segs * 180 + (heads ? 90 : 0), w = along === "x" ? L : tw, h = along === "x" ? tw : L, seats = [];
    let sides = Math.min(share, segs * 6);
    for (let i = 0; i < segs * 3; i++) for (const sg of [-1, 1]) {
      if (sides <= 0) break;
      const o = -segs * 90 + 30 + i * 60, q = sg * (tw / 2 + 8);
      seats.push(along === "x" ? { x: o, y: q, a: sg > 0 ? 180 : 0 } : { x: q, y: o, a: sg > 0 ? 90 : 270 });
      sides--;
    }
    let hd = share - Math.min(share, segs * 6);
    for (const sg of [-1, 1]) for (let i = 0; i < 3 && hd > 0; i++, hd--) {
      const o = sg * (L / 2 + 8), q = (i - 1) * 60;
      seats.push(along === "x" ? { x: o, y: q, a: sg > 0 ? 90 : 270 } : { x: q, y: o, a: sg > 0 ? 180 : 0 });
    }
    return item("imperial", { x: cx, y: cy }, { w, h, segs, wide, along, boards: segs * wide + (heads ? 2 : 0), seats });
  };
  const run = along => {
    const placed = [], boardsMax = STOCK.board; let left = N, boards = 0;
    while (left > 0) {
      let best = null;
      for (let segs = Math.min(Math.ceil(Math.max(1, left - heads) / 6), 8); segs >= 1 && !best; segs--) {
        const bb = segs * wide + (heads ? 2 : 0); if (boards + bb > boardsMax) continue;
        const L = segs * 180 + (heads ? 90 : 0), hw = (along === "x" ? L : tw + 90) / 2 + (along === "x" ? 0 : 0), hh = (along === "x" ? tw + 90 : L) / 2;
        const fw = along === "x" ? L / 2 : tw / 2 + 45, fh = along === "x" ? tw / 2 + 45 : L / 2;
        for (let y = b.y0 + fh + edge * .5; y <= b.y1 - fh - edge * .5 && !best; y += step) for (let x = b.x0 + fw + edge * .5; x <= b.x1 - fw - edge * .5; x += step) {
          const probe = { type: "imperial", x, y, w: along === "x" ? L : tw, h: along === "x" ? tw : L, along, rot: 0 };
          if (hitsFixed(probe, fixed, -15)) continue;
          if (placed.some(p => Math.abs(p.x - x) < p.fw + fw + gap && Math.abs(p.y - y) < p.fh + fh + gap)) continue;
          best = { x, y, segs, fw, fh, bb }; break;
        }
      }
      if (!best) break;
      const share = Math.min(left, best.segs * 6 + heads); left -= share; boards += best.bb; placed.push({ ...best, share });
    }
    return placed.map(p => mkTable(p.x, p.y, p.segs, p.share, along));
  };
  const rx = run("x"), ry = run("y"), sc = r => r.reduce((n, t) => n + t.seats.length, 0);
  return sc(ry) > sc(rx) ? ry : rx;
}

function buildImperial(cfg, f, ex, N, tight, room, front) {
  const wide = cfg.wide, tw = wide * 45;
  let b = bounds(room);
  if (isOpen(room)) { /* mesas largas solo en la zona despejada */
    const c = OPEN[room].clear; b = { x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1 };
  } else if (ex.front) { /* descontar escenario o pista del frente */
    const fr = frame(room, front), p = fr.pt(ex.front, 0), q = fr.pt(fr.D, fr.W);
    b = { x0: Math.min(p.x, q.x), x1: Math.max(p.x, q.x), y0: Math.min(p.y, q.y), y1: Math.max(p.y, q.y) };
  }
  const Wx = b.x1 - b.x0, H = b.y1 - b.y0;
  /* las mesas corren por el lado largo de la sala */
  const along = Wx >= H ? "x" : "y";
  const len = along === "x" ? Wx : H, across = along === "x" ? H : Wx;
  const end = tight ? 80 : 90, pitch = tw + (tight ? 190 : 240), wall = tight ? 80 : 100;
  const barSide = cfg.extras.bar || cfg.extras.drink ? 100 : 0;
  const maxSeg = Math.floor((len - 2 * end - (wide === 4 ? 140 : 0) - barSide) / 180);
  const maxT = Math.floor((across - 2 * wall - tw + pitch) / pitch);
  if (isOpen(room) && !String(room).includes("tz")) return imperialOpen(cfg, room, N, tight, tw, b);   /* la Terraza conserva su cálculo validado */
  if (maxSeg < 1 || maxT < 1) return [];
  const heads = wide === 4 ? 6 : 0, bps = wide;
  /* menos mesas posibles que sienten a N respetando el stock de tableros; si ninguna llega, la de más capacidad */
  const segsStock = n => Math.min(maxSeg, Math.floor((STOCK.board / n - (heads ? 2 : 0)) / bps));
  const holds = n => n * Math.max(0, segsStock(n) * 6 + heads);
  let nT = 1;
  for (let n = 1; n <= maxT; n++) { if (holds(n) > holds(nT)) nT = n; if (holds(n) >= N) { nT = n; break; } }
  const segs = Math.min(segsStock(nT), Math.ceil(Math.max(1, N / nT - heads) / 6));
  if (segs < 1) return [];
  const items = []; let left = N;
  for (let t = 0; t < nT; t++) {
    const c = across / 2 + (t - (nT - 1) / 2) * pitch;
    const cl = (len - barSide) / 2 + (along === "x" ? barSide : 0);
    const cx = along === "x" ? b.x0 + cl : b.x0 + c;
    const cy = b.y0 + (along === "x" ? c : cl);
    const L = segs * 180 + (heads ? 90 : 0);
    const w = along === "x" ? L : tw, h = along === "x" ? tw : L;
    const seats = [];
    const share = Math.min(left, segs * 6 + heads); left -= share;
    let sides = Math.min(share, segs * 6);
    for (let i = 0; i < segs * 3; i++) for (const s of [-1, 1]) {
      if (sides <= 0) break;
      const o = -segs * 90 + 30 + i * 60, q = s * (tw / 2 + 8);
      seats.push(along === "x" ? { x: o, y: q, a: s > 0 ? 180 : 0 } : { x: q, y: o, a: s > 0 ? 90 : 270 });
      sides--;
    }
    let hd = share - Math.min(share, segs * 6);
    for (const s of [-1, 1]) for (let i = 0; i < 3 && hd > 0; i++, hd--) {
      const o = s * (L / 2 + 8), q = (i - 1) * 60;
      seats.push(along === "x" ? { x: o, y: q, a: s > 0 ? 90 : 270 } : { x: q, y: o, a: s > 0 ? 180 : 0 });
    }
    items.push(item("imperial", { x: cx, y: cy }, { w, h, segs, wide, along, boards: segs * wide + (heads ? 2 : 0), seats }));
  }
  return items;
}

function buildCocktail(cfg, f, ex, N) {
  const n = Math.min(STOCK.cocktail, Math.max(4, Math.ceil(N / (cfg.setup === "coffee" ? 16 : 12))));
  for (let gap = 420; gap >= 150; gap -= 15) {
    const slots = roundSlots(f, ex, 90, gap, 120);
    if (slots.length >= n) {
      const step = slots.length / n;
      return Array.from({ length: n }, (_, i) => slots[Math.floor(i * step)]).map(s => item("cocktail", f.pt(s.u, s.v), {}));
    }
  }
  return roundSlots(f, ex, 90, 150, 90).slice(0, n).map(s => item("cocktail", f.pt(s.u, s.v), {}));
}

const seated = items => items.filter(i => !i.head).reduce((s, i) => s + i.seats.length, 0);

function build(cfg, N, tight) {
  const front = cfg.front, f = frame(cfg.room, front), ex = extrasItems(cfg, f);
  const fn = { gala: buildRounds, cabaret: buildRounds, teatro: buildTheatre, escuela: buildSchool, u: buildU, imperial: buildImperial, coctel: buildCocktail, coffee: buildCocktail }[cfg.setup];
  if (notOn(cfg.room, cfg.setup)) return [];
  const main = fn(cfg, f, ex, N, tight, cfg.room, front);
  const ok = isOpen(cfg.room) ? main.filter(i => i.head || !hitsFixed(i, OPEN[cfg.room].fixed)) : main;   /* en espacios abiertos no se propone nada sobre lo fijo */
  const all = ex.items.concat(ok, gueridons(cfg, f));
  if (slant(cfg.room)) all.forEach(i => i.y += slant(cfg.room));
  return all;
}

/* solo los extras, para añadirlos de uno en uno a un espacio vacío o retocado a mano */
function extrasOnly(cfg) {
  const f = frame(cfg.room, cfg.front), all = extrasItems(cfg, f).items.concat(gueridons(cfg, f));
  if (slant(cfg.room)) all.forEach(i => i.y += slant(cfg.room));
  return all;
}

const memo = new Map();
/* aforo óptimo (separaciones verdes y norma de la casa) y máximo (mínimas) */
/* comensales por redonda según la silla: la blanca es más estrecha */
const PER = { green: { p180: 10, p200: 12 }, white: { p180: 12, p200: 13 } };

function capacity(cfg) {
  const chair = cfg.chair === "white" ? "white" : "green";
  cfg = Object.assign({}, cfg, PER[chair]);
  const key = JSON.stringify([cfg.room, cfg.setup, cfg.front, cfg.extras, cfg.headPax, cfg.cabPax, cfg.wide, cfg.drinks, chair, cfg.service, cfg.stageW, cfg.stageD, cfg.danceW, cfg.danceD]);
  if (memo.has(key)) return memo.get(key);
  let opt, max, geo;
  if (cfg.setup === "coctel" || cfg.setup === "coffee") {
    const m2 = netArea(cfg.room), cf = cfg.setup === "coffee";   /* coffee break: de pie junto a buffets, algo más de sitio por persona */
    geo = opt = Math.floor(m2 / (cf ? 1.5 : 1.2)); max = Math.floor(m2 / (cf ? 1.1 : 1));
  } else {
    const headN = cfg.extras.head && cfg.setup !== "imperial" ? (cfg.headPax || 6) : 0;
    const chairs = STOCK.green + STOCK.white - headN;
    geo = opt = Math.min(chairs, seated(build(cfg, 600, false)));
    max = Math.min(chairs, seated(build(cfg, 600, true)));
    max = Math.max(max, opt);
    /* en cena (gala, cabaret) el verde llega hasta donde no hay que mezclar sillas */
    if (cfg.setup === "gala" || cfg.setup === "cabaret") opt = Math.min(opt, STOCK[chair] - headN);
    if (cfg.setup === "gala" && ROUND_ROOM[cfg.room]) { opt = Math.min(opt, ROUND_ROOM[cfg.room][cfg.service === "meeting" ? "max" : "opt"]); max = Math.min(max, ROUND_ROOM[cfg.room].max); }
    if (cfg.setup === "gala") {
      if (HOUSE[cfg.room]) opt = Math.min(opt, HOUSE[cfg.room]);
      if (HOUSE_MAX[cfg.room]) max = Math.min(max, HOUSE_MAX[cfg.room]);
    }
  }
  const r = { opt, max, geo };
  memo.set(key, r);
  return r;
}

function count(items, chair = "green") {
  const c = { r180: 0, r200: 0, board: 0, cocktail: 0, chairs: 0 };
  for (const i of items) {
    if (i.type === "r180") c.r180++;
    if (i.type === "r200") c.r200++;
    if (i.type === "cocktail") c.cocktail++;
    if (["board", "drink", "tech"].includes(i.type)) c.board++;
    if (i.type === "imperial") c.board += i.boards;
    c.chairs += i.seats.length;
  }
  const other = chair === "white" ? "green" : "white";
  c[chair] = Math.min(c.chairs, STOCK[chair]);
  c[other] = c.chairs - c[chair];
  return c;
}

/* ---------- varios montajes en una misma sala: se corta en franjas y cada una es una sala virtual ---------- */
const encK = s => String(s).replace(/\d/g, d => "abcdefghij"[d]).replace(/\+/g, "P").replace(/-/g, "m");
function zoneRoom(room, ax, lo, hi) {
  const key = "zn_" + encK(`${room}_${ax}_${lo}_${hi}`);
  if (OPEN[key]) return key;
  const b = bounds(room), par = isOpen(room) ? OPEN[room] : null;
  const ox = ax === "x" ? lo : b.x0, oy = ax === "y" ? lo : 0;
  const w = ax === "x" ? hi - lo : b.x1 - b.x0, h = ax === "y" ? hi - lo : b.y1;
  const fixed = [];
  for (const o of par ? par.fixed : []) {
    const x0 = Math.max(o.x0, ox), x1 = Math.min(o.x1, ox + w), y0 = Math.max(o.y0, oy), y1 = Math.min(o.y1, oy + h);
    if (x1 > x0 && y1 > y0) fixed.push({ ...o, x0: x0 - ox, x1: x1 - ox, y0: y0 - oy, y1: y1 - oy });
  }
  OPEN[key] = { x: w, y: h, fixed, no: par && par.no ? par.no : [], base: NO_BASE, clear: whole(w, h), zone: { room, ox, oy } };
  ROOMS[key] = "Zona";
  return key;
}
/* frac = parte de la sala (0-1) para la primera zona; gap = hueco entre zonas (cm), p. ej. los biombos */
function zoneSplit(room, frac, gap) {
  const b = bounds(room), W = b.x1 - b.x0, Hh = b.y1, ax = W >= Hh ? "x" : "y", L = ax === "x" ? W : Hh, o0 = ax === "x" ? b.x0 : 0;
  const cut = Math.round(L * frac / 10) * 10, g = gap || 0;
  return { ax, cut: o0 + cut, gap: g, span: ax === "x" ? Hh : W, o: ax === "x" ? 0 : b.x0, zones: [zoneRoom(room, ax, o0, o0 + cut - g / 2), zoneRoom(room, ax, o0 + cut + g / 2, o0 + L)] };
}
if (typeof module !== "undefined") module.exports = { zoneRoom, zoneSplit, hitsFixed, footprint, ensureRoom, comboKey, AZ_ORDER, build, capacity, count, seated, ROOMS, SETUPS, PER, STUDIOS, bounds, TERRACE, OPEN, isOpen, notOn, netArea, overFixed, slant, extrasOnly, ROUND_ROOM };
