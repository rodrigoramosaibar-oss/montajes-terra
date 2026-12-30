/* Maqueta 3D del hotel, levantada desde el plano general (1 px del plano = 0,158 m).
   Los volúmenes son aproximados; las posiciones de Studios, Jara, Azul y Escondido están por confirmar. */
import * as THREE from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { createRoom } from "./room3d.js";
import { MAP } from "./hotel-map.js";

const $ = id => document.getElementById(id);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, ...o });

/* ---------- datos ---------- */
/* Todo en puntos del plano «Hotel Map v4» (PDF 842×595; norte arriba). Escala: Terra mide 24,5 m = 75 pt → 1 pt = 0,327 m. */
const K = 1 / 3.06;
const rc = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const P2 = (a, b, c, d) => rc(565 + (a - 1340) * .261, 371 + (b - 808) * .252, 565 + (c - 1340) * .261, 371 + (d - 808) * .252);   /* píxeles del plano P2 → puntos del Hotel Map */
const NP = (a, b, c, d) => P2(a * 1.3916 + 773.2, b * 1.3916 - 5.8, c * 1.3916 + 773.2, d * 1.3916 - 5.8);   /* píxeles del plano de distribución adjunto → puntos del Hotel Map */
const C = { salon: 0x7f9b7a, rest: 0xe0a526, ext: 0xb7c79e, agua: 0x6ec4d8, pink: 0x8c2f3a };
// Plataformas de Escondido (planta 4 del edificio Mediterráneo, mitad oeste; barra y aseos al este, piscina al oeste). x en pt, aproximadas
const ESC = [[390, 436, 414, 478], [362, 436, 390, 478], [340, 436, 362, 478], [320, 436, 340, 478], [305, 436, 320, 478]];
const ESC_ELEV = 7.3;
const SPACES = [
  { id: "t3", name: "Terra 3", group: "Salones", color: C.salon, room: "3", parts: [{ poly: rc(549, 208, 574, 255), elev: 0, h: 4.3 }], area: "≈ 123 m²", alt: "4,3 m" },
  { id: "t2", name: "Terra 2", group: "Salones", color: C.salon, room: "2", parts: [{ poly: rc(574, 208, 600, 255), elev: 0, h: 4.3 }], area: "≈ 128 m²", alt: "4,3 m" },
  { id: "t1", name: "Terra 1", group: "Salones", color: C.salon, room: "1", parts: [{ poly: rc(600, 208, 625, 255), elev: 0, h: 4.3 }], area: "≈ 121 m²", alt: "4,3 m", extra: "Con escenario fijo" },
  { id: "s4", name: "Studio 4", group: "Salones", color: C.salon, room: null, parts: [{ poly: rc(630, 222, 663, 262), elev: 0, h: 3 }], area: "≈ 42 m²", alt: "pendiente", note: "Junto a Terra. Falta el plano para montarlo." },
  { id: "s3", name: "Studio 3", group: "Salones", color: C.salon, room: "s3", parts: [{ poly: rc(671, 226, 699, 262), elev: 4.4, h: 3.3 }], area: "≈ 50 m²", alt: "hasta 3,3 m" },
  { id: "s1", name: "Studio 1", group: "Salones", color: C.salon, room: "s1", parts: [{ poly: rc(716, 284, 752, 304), elev: 4.4, h: 2.25 }], area: "≈ 38 m²", alt: "2,25 m" },
  { id: "s2", name: "Studio 2", group: "Salones", color: C.salon, room: "s2", parts: [{ poly: rc(716, 304, 752, 322), elev: 4.4, h: 2.25 }], area: "≈ 26 m²", alt: "2,25 m" },
  { id: "tz", name: "Terraza Mice", group: "Exteriores", color: C.ext, room: "tz", parts: [{ poly: rc(477, 194, 549, 257), elev: 0, h: .35 }], area: "≈ 485 m² (lo fijo incluido)", alt: "al aire libre" },
  { id: "pool", name: "Piscina", group: "Exteriores", color: C.agua, room: "pi", parts: [{ poly: rc(497, 306, 606, 332), elev: 0, h: .2 }], area: "≈ 350 m² útiles alrededor", alt: "al aire libre", note: "Montajes alrededor de la piscina (el vaso no es montable)." },
  { id: "oo", name: "Open Office", group: "Otros espacios", color: C.salon, room: "oo", parts: [{ poly: rc(618, 447, 676, 475), elev: -2.8, h: 2.8 }], area: "≈ 147 m² útiles", alt: "interior", extra: "Un nivel por debajo de Jara", note: "Una planta por debajo, en el edificio más alto. Terraza en la fachada (solo alguna mesa de cóctel, fuera del montaje)." },
  { id: "garden", name: "Jardines", group: "Exteriores", color: C.ext, room: null, parts: [{ poly: MAP.garden, elev: 0, h: .08 }], area: "≈ 5.000 m² de exteriores", alt: "—", note: "Sin medidas de montaje todavía.", ghost: true },
  { id: "jara", name: "Jara", group: "Restaurantes y bares", color: C.rest, room: "jr", parts: [{ poly: rc(565, 371, 663, 434), elev: 0, h: 4.5 }], area: "≈ 510 m² útiles", alt: "interior" },
  { id: "jarat", name: "Jara Terrace", group: "Restaurantes y bares", color: C.rest, room: "jt", parts: [{ poly: MAP.jaraTerrace, elev: 0, h: .5 }], area: "≈ 125 m² útiles", alt: "al aire libre", note: "Borde curvo y árboles del plano; medidas estimadas." },
  { id: "azul", name: "Azul Lounge", group: "Azul y lounges", color: C.rest, room: "az", parts: [{ poly: NP(597, 334, 682, 491.5), elev: 0, h: 4.2 }], area: "≈ 100 m² útiles", alt: "interior" },
  { id: "l1", name: "Lounge Bar 1", group: "Azul y lounges", color: C.rest, room: "l1", parts: [{ poly: NP(567, 281, 682, 335), elev: 0, h: 4 }], area: "≈ 56 m² útiles", alt: "interior" },
  { id: "l2", name: "Lounge Bar 2", group: "Azul y lounges", color: C.rest, room: "l2", parts: [{ poly: NP(597, 492, 682, 528), elev: 0, h: 4 }], area: "≈ 28 m² útiles", alt: "interior" },
  { id: "at", name: "Terraza de Azul", group: "Azul y lounges", color: C.ext, room: "at", parts: [{ poly: NP(558, 334, 597, 547), elev: 0, h: .3 }], area: "≈ 100 m² útiles", alt: "al aire libre" },
  { id: "lv", name: "Living", group: "Lobby y patios", color: C.rest, room: "lv", parts: [{ poly: NP(705, 280, 803, 332), elev: 0, h: 4 }], area: "≈ 56 m² útiles", alt: "interior" },
  { id: "lb", name: "Library", group: "Lobby y patios", color: C.rest, room: "lb", parts: [{ poly: NP(705, 493, 810, 545), elev: 0, h: 4 }], area: "≈ 53 m² útiles", alt: "interior" },
  { id: "pc", name: "Patio interior", group: "Lobby y patios", color: C.ext, room: "pc", parts: [{ poly: NP(694, 337, 838, 491), elev: 0, h: .3 }], area: "≈ 210 m² útiles", alt: "al aire libre" },
  { id: "pn", name: "Pasillo Azul-Terraza Mice", group: "Exteriores", color: C.ext, room: "pn", parts: [{ poly: P2(965, 367, 1545, 492), elev: 0, h: .25 }], area: "≈ 350 m² útiles", alt: "al aire libre", extra: "Coffee break y cóctel" },
  { id: "gs", name: "Foyer Raquet", group: "Exteriores", color: C.ext, room: "gs", parts: [{ poly: NP(346, 78, 572, 114), elev: 0, h: .25 }], area: "≈ 100 m² útiles", alt: "cubierta", extra: "Coffee break y recepción" },
  { id: "gi", name: "Foyer Pool", group: "Exteriores", color: C.ext, room: "gi", parts: [{ poly: NP(346, 250, 572, 282), elev: 0, h: .25 }], area: "≈ 90 m² útiles", alt: "cubierta", extra: "Coffee break y cóctel" },
  { id: "costa", name: "Pool Bar Costa Club", group: "Restaurantes y bares", color: C.rest, room: null, parts: [{ poly: rc(490, 251, 528, 300), elev: 0, h: 3.6 }], area: "≈ 200 m² (huella en el plano)", alt: "pendiente", note: "Faltan las medidas para poder montarlo." },
  { id: "esc", name: "Escondido Rooftop", group: "Restaurantes y bares", color: C.pink, room: "esc", parts: ESC.map((r, i) => ({ poly: rc(...r), elev: ESC_ELEV + i * .35, h: .35 })), area: "≈ 450 m² en 5 plataformas", alt: "planta 4 de Mediterráneo", extra: "Plano: 116 pax lounge · 128–164 pax ceremonia", note: "Montaje por plataformas pendiente (plantas 1 a 5 y capacidades ya recibidas)." }
];
for (const sp of SPACES) { const xs = sp.parts.flatMap(p => p.poly.map(q => q[0])), ys = sp.parts.flatMap(p => p.poly.map(q => q[1])); sp.bbox = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; sp.elev = Math.min(...sp.parts.map(p => p.elev)); sp.h = Math.max(...sp.parts.map(p => p.elev + p.h)) - sp.elev; }
const GROUPS = ["Salones", "Exteriores", "Restaurantes y bares", "Azul y lounges", "Lobby y patios", "Otros espacios"];

/* ---------- escena ---------- */
const canvas = $("hotelCanvas"), stage = canvas.parentElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
const scene = new THREE.Scene();
{ // cielo en degradado, del azul al blanco calido del horizonte
  const cv = document.createElement("canvas"); cv.width = 4; cv.height = 256; const g = cv.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#0a1214"); gr.addColorStop(.55, "#17302e"); gr.addColorStop(1, "#5b4a33"); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
scene.fog = new THREE.Fog(0x15221f, 420, 900);
const camera = new THREE.PerspectiveCamera(38, 1, 1, 1500);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = .09; controls.maxPolarAngle = Math.PI / 2 - .03; controls.minDistance = 12; controls.maxDistance = 520; controls.screenSpacePanning = false;
scene.add(new THREE.HemisphereLight(0xfff6e6, 0xd9cfba, 1.7));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.4); sun.position.set(-140, 210, 200); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .6;
Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 120, bottom: -120, near: 10, far: 700 });
sun.target.position.set(165, 0, 60); scene.add(sun.target); scene.add(sun);

const std2 = std;
function prism(pts, elev, h, mat, parent = scene) {                  // polígono (pt) extruido en vertical
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * K, -y * K)));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }), mat);
  m.rotation.x = -Math.PI / 2; m.position.y = elev; parent.add(m); return m;
}
/* ---------- fachadas encaladas con ventanas en arco (textura por baya y planta) ---------- */
const BAY = 4, FLOOR = 3.4;
const texCache = new Map();
function facadeTex(base = "#f6f1e6", kind = "win") {
  const key = base + kind; if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement("canvas"); cv.width = cv.height = 256; const g = cv.getContext("2d");
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "rgba(60,40,20,.05)"; g.fillRect(0, 248, 256, 8);                         // canto de forjado
  const arch = (x, y, w, h, fill) => { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); g.fillStyle = fill; g.fill(); };
  if (kind === "arch") {                                                                  // vidrieras en arco del salon / restaurante
    arch(40, 40, 176, 208, "#f9f5ea"); arch(52, 52, 152, 196, "#4c6068");
    g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(62, 100, 5, 148); g.fillRect(126, 100, 5, 148); g.fillRect(190, 100, 5, 148);
  } else {
    arch(66, 56, 124, 168, "#fffdf6"); arch(74, 64, 108, 160, "#7f9fae");
    g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(126, 100, 4, 124);
    g.fillStyle = "#e9c46a"; g.fillRect(60, 44, 136, 14);                                  // toldo
    g.fillStyle = "#fff3cf"; for (let i = 0; i < 136; i += 17) g.fillRect(60 + i, 44, 8.5, 14);
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(key, t); return t;
}
function wallGeo(pts, elev, h, bay = BAY, fh = FLOOR) {                                  // paredes con UV por baya/planta
  const P = [], U = [], idx = []; let i0 = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], ax = a[0] * K, az = a[1] * K, bx = b[0] * K, bz = b[1] * K, L = Math.hypot(bx - ax, bz - az); if (L < .05) continue;
    P.push(ax, elev, az, bx, elev, bz, bx, elev + h, bz, ax, elev + h, az);
    const u = Math.max(1, Math.round(L / bay)), v = Math.max(.35, h / fh); U.push(0, 0, u, 0, u, v, 0, v);
    idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); i0 += 4;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function roofGeo(pts, y) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x * K, -z * K)))); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g;
}
const wallMat = (base, kind = "win") => new THREE.MeshStandardMaterial({ map: facadeTex(base, kind), roughness: .9, side: THREE.DoubleSide });
const massing = [], XR = { mats: [], roofs: [], on: true };
const xrayMat = m => { XR.mats.push(m); m.transparent = true; m.opacity = .3; m.depthWrite = false; return m; };
const edgeLines = (mesh, op = .45) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 25), new THREE.LineBasicMaterial({ color: 0x4a4234, transparent: true, opacity: op })); scene.add(l); XR.roofs.push(l); l.userData.xrOnly = true; return l; };
const roofMat = std(0xe6dfd0, { roughness: .95 }), parapetMat = std(0xf8f5ee, { roughness: .9, side: THREE.DoubleSide });
function building(pts, h, base = "#f6f1e6", kind = "win") {
  const fl = Math.max(1, Math.round(h / FLOOR)), hh = fl * FLOOR > h + 1.2 ? h : h;
  const w = new THREE.Mesh(wallGeo(pts, 0, hh), xrayMat(wallMat(base, kind))); w.receiveShadow = true;
  const r = new THREE.Mesh(roofGeo(pts, hh + .02), roofMat); r.receiveShadow = true;
  const pr = new THREE.Mesh(wallGeo(pts, hh, .7, 8, .7), parapetMat); pr.castShadow = true;
  r.visible = pr.visible = false; XR.roofs.push(r, pr); edgeLines(w, .35); XR.solid = XR.solid || []; XR.solid.push(w, r, pr);
  scene.add(w, r, pr); massing.push(w); return w;
}
const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

/* ---------- terreno ---------- */
const rec = m => { m.castShadow = m.receiveShadow = true; return m; };
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1400), std(0xf1ecdd)); ground.rotation.x = -Math.PI / 2; ground.position.set(170, -.06, 108); ground.receiveShadow = true; scene.add(ground);
const sand = new THREE.Mesh(new THREE.PlaneGeometry(1800, 40), std(0xeedfbf)); sand.rotation.x = -Math.PI / 2; sand.position.set(170, -.055, 214); scene.add(sand);
const sea = new THREE.Mesh(new THREE.PlaneGeometry(1800, 520), std(0x5fb3cc, { roughness: .25, metalness: .1 })); sea.rotation.x = -Math.PI / 2; sea.position.set(170, -.05, 494); scene.add(sea);
{ const cv = document.createElement("canvas"); cv.width = cv.height = 128; const g = cv.getContext("2d"); g.fillStyle = "#cfdcc0"; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${90 + Math.random() * 40|0},${130 + Math.random() * 50|0},${80 + Math.random() * 30|0},.18)`; g.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(24, 24); t.colorSpace = THREE.SRGBColorSpace;
  const gm = prism(MAP.garden, 0, .03, std(0xffffff, { map: t })); gm.receiveShadow = true; }                              // cesped
{ const sol = prism(rc(497, 290, 606, 345), 0, .06, std(0xe6dccb)); sol.receiveShadow = true; }                              // solarium de piedra
/* edificios: volumenes del plano con los pisos de la leyenda */
building(MAP.terraBlock, 4.6, "#f3ede0", "arch");
building(MAP.studio3Block, 8); building(MAP.reception, 8.5, "#f6f1e6", "arch");
building(rc(710, 323, 759, 434), 12.5);                                // 1 Atrium
building(rc(521, 434, 688, 479), 24);                                  // 2 Mirador
building(MAP.miramar, 7.3);                                             // 3 Miramar
building(MAP.jardin, 8);                                                // 4 El Jardin
building(MAP.spa, 5, "#f1eadb", "arch");                               // 7 Gym & Spa
building(rc(670, 265, 705, 283), 4.6, "#f3ede0", "arch"); building(rc(670, 335, 706, 354), 4.6, "#f3ede0", "arch"); building(rc(670, 292, 706, 328), 4.6);
building(rc(621, 264, 663, 371), 5, "#f3ede0", "arch");
/* vegetacion: frondosos, pinos piñoneros y palmeras */
{
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), sc3 = new THREE.Vector3();
  const blocked = (x, y) => [MAP.jardin, MAP.miramar, MAP.spa].some(p => inPoly(x, y, p)) || (x > 490 && x < 610 && y > 285 && y < 345) || (x > 477 && x < 549 && y < 257 && y > 190) || (x > 490 && x < 530 && y > 248 && y < 302) || (x > 521 && x < 566 && y > 370 && y < 424);
  const pts = []; for (let i = 0; i < 110; i++) { let x, y, t = 0; do { x = 340 + rnd() * 225; y = 202 + rnd() * 245; t++; } while ((!inPoly(x, y, MAP.garden) || blocked(x, y)) && t < 60); pts.push([x * K, y * K, .75 + rnd() * .7, rnd(), rnd() * 6.28]); }
  const broad = pts.filter(p => p[3] < .45), pine = pts.filter(p => p[3] >= .45 && p[3] < .75), palm = pts.filter(p => p[3] >= .75);
  const inst = (geo, mat, list, place) => { const im = new THREE.InstancedMesh(geo, mat, list.length * (place.n || 1)); let k = 0; for (const p of list) for (let j = 0; j < (place.n || 1); j++) { place.fn(p, j, m, q, e, v3, sc3); im.setMatrixAt(k++, m); } im.castShadow = true; scene.add(im); return im; };
  const T = (m, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => { e.set(rx, ry, rz); q.setFromEuler(e); m.compose(v3.set(x, y, z), q, sc3.set(sx, sy, sz)); };
  // frondosos
  inst(new THREE.CylinderGeometry(.22, .32, 3, 6), std(0x6b5a3e), broad, { fn: (p, j, mm) => T(mm, p[0], 1.5 * p[2], p[1], p[2], p[2], p[2]) });
  inst(new THREE.IcosahedronGeometry(2.6, 1), std(0x6f9a6c, { flatShading: true }), broad, { fn: (p, j, mm) => T(mm, p[0], 4.6 * p[2], p[1], p[2], p[2] * .9, p[2]) });
  // pinos
  inst(new THREE.CylinderGeometry(.2, .3, 7, 6), std(0x6b5a3e), pine, { fn: (p, j, mm) => T(mm, p[0], 3.5 * p[2], p[1], p[2], p[2], p[2]) });
  inst(new THREE.SphereGeometry(3.4, 10, 6), std(0x4f7a55, { flatShading: true }), pine, { fn: (p, j, mm) => T(mm, p[0], 8.2 * p[2], p[1], p[2] * .95, p[2] * .5, p[2] * .95) });
  // palmeras: tronco + 9 frondas
  inst(new THREE.CylinderGeometry(.18, .3, 8, 6), std(0x9a8566), palm, { fn: (p, j, mm) => T(mm, p[0], 4 * p[2], p[1], p[2], p[2], p[2]) });
  const frond = new THREE.ConeGeometry(.45, 4.2, 4); frond.rotateZ(Math.PI / 2); frond.translate(2.1, 0, 0);
  inst(frond, std(0x4e8a4f, { flatShading: true }), palm, { n: 9, fn: (p, j, mm) => { const a = j / 9 * 6.28 + p[4]; T(mm, p[0], 8.1 * p[2], p[1], p[2], p[2] * .35, p[2], a, 0, -.35); } });
}
/* tumbonas coral y sombrillas de flecos alrededor de la piscina */
{
  const L = new THREE.BoxGeometry(.8, .26, 1.9), lounger = std(0xc4624c, { roughness: .8 }), m = new THREE.Matrix4(), list = [];
  const x0 = 499 * K, x1 = 604 * K;
  for (const [z, dir] of [[303.3 * K, -1], [334.7 * K, 1]]) for (let x = x0 + 1; x < x1 - 1; x += 1.7) list.push([x, z, dir]);
  const im = new THREE.InstancedMesh(L, lounger, list.length); list.forEach((p, i) => { m.makeTranslation(p[0], .22, p[1] + p[2] * .2); im.setMatrixAt(i, m); }); im.castShadow = true; scene.add(im);
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 32; const g = cv.getContext("2d"); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "#f7efd8" : "#e9b73a"; g.fillRect(i * 16, 0, 16, 32); }
  const st = new THREE.CanvasTexture(cv); st.colorSpace = THREE.SRGBColorSpace; st.wrapS = THREE.RepeatWrapping;
  const um = new THREE.ConeGeometry(2.3, .9, 16, 1, true), ub = std(0xffffff, { map: st, side: THREE.DoubleSide }), pole = new THREE.CylinderGeometry(.04, .04, 2.4, 5);
  const us = list.filter((p, i) => i % 4 === 1), U = new THREE.InstancedMesh(um, ub, us.length), Pm = new THREE.InstancedMesh(pole, std(0x7a6a52), us.length);
  us.forEach((p, i) => { m.makeTranslation(p[0] + .9, 2.5, p[1] + p[2] * 1.6); U.setMatrixAt(i, m); m.makeTranslation(p[0] + .9, 1.2, p[1] + p[2] * 1.6); Pm.setMatrixAt(i, m); }); U.castShadow = true; scene.add(U, Pm);
}

/* ---------- espacios seleccionables ---------- */
const pick = [];
for (const sp of SPACES) {
  const solid = sp.parts.some(p => p.h > 1) && !sp.ghost, isWater = sp.id === "pool";
  const tint = "#" + new THREE.Color(sp.color).lerp(new THREE.Color(0xf7f2e6), .4).getHexString();
  const mat = solid ? new THREE.MeshStandardMaterial({ map: facadeTex(tint, sp.group === "Salones" || sp.group === "Restaurantes y bares" || sp.group === "Azul y lounges" ? "arch" : "win"), roughness: .85, side: THREE.DoubleSide })
    : std(isWater ? 0xe8dfcc : sp.color, { transparent: true, opacity: .96, roughness: .8 });
  if (sp.ghost) { mat.opacity = .001; mat.depthWrite = false; }
  if (solid) xrayMat(mat), mat.opacity = .42;
  sp.mat = mat; sp.mats = [mat];
  for (const pt of sp.parts) {
    if (solid && pt.h > 1) {
      const w = new THREE.Mesh(wallGeo(pt.poly, pt.elev, pt.h), mat); w.receiveShadow = true; w.userData.id = sp.id; scene.add(w); pick.push(w);
      const fl = prism(pt.poly, pt.elev, .14, std(new THREE.Color(sp.color).lerp(new THREE.Color(0xf7f2e6), .25).getHex(), { roughness: .8 })); fl.userData.id = sp.id; fl.receiveShadow = true; pick.push(fl); sp.mats.push(fl.material);
      const ed = edgeLines(w, .6); ed.material.color.setHex(0x7a5200);
      const rm = std(new THREE.Color(sp.color).lerp(new THREE.Color(0xf0eadb), .35).getHex(), { roughness: .9 }); sp.mats.push(rm);
      const r = new THREE.Mesh(roofGeo(pt.poly, pt.elev + pt.h + .02), rm); r.userData.id = sp.id; r.receiveShadow = true; r.visible = false; scene.add(r);
      const pr = new THREE.Mesh(wallGeo(pt.poly, pt.elev + pt.h, .45, 8, .45), parapetMat); pr.castShadow = true; pr.visible = false; scene.add(pr); XR.roofs.push(r, pr); XR.solid.push(r, pr);
    } else {
      const m = prism(pt.poly, pt.elev, pt.h, mat); m.userData.id = sp.id; m.receiveShadow = true; pick.push(m);
      if (!sp.ghost) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 20), new THREE.LineBasicMaterial({ color: 0x3a3226, transparent: true, opacity: .35 })));
    }
  }
  if (isWater) { const wv = prism(rc(501, 310.5, 602, 327.5), .1, .14, std(0x2fb3c9, { roughness: .08, metalness: .2 })); wv.receiveShadow = true; }
  if (sp.id === "esc") {                                                // azotea con suelo ajedrezado, sombrillas y piscina de la plataforma 4
    prism(MAP.miramar, ESC_ELEV - .1, .1, std(0xd8d1c0));
    prism(rc(321, 446, 337, 470), ESC_ELEV + 3 * .35 + .35, .08, std(0x4fb0c8, { roughness: .2 }));
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const g = cv.getContext("2d"); g.fillStyle = "#f4efe3"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#d9c9ad"; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32);
    const ct = new THREE.CanvasTexture(cv); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.colorSpace = THREE.SRGBColorSpace; ct.repeat.set(1, 1);
    for (const [x0, y0, x1, y1, el] of ESC.map((r, i) => [...r, ESC_ELEV + i * .35 + .35])) if (x0 !== 320) { const tx = ct.clone(); tx.needsUpdate = true; tx.repeat.set((x1 - x0) * K / 1.2, (y1 - y0) * K / 1.2); const f = prism(rc(x0 + .5, y0 + .5, x1 - .5, y1 - .5), el, .03, std(0xffffff, { map: tx })); f.receiveShadow = true; }
    const um = new THREE.ConeGeometry(1.6, .6, 12, 1, true), ub = std(0xf4ead2, { side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) { const x = (306 + 12 * i) * K, z = (446 + (i % 2) * 20) * K, el = ESC_ELEV + Math.min(4, Math.floor(i / 2)) * .35 + .35;
      const um1 = new THREE.Mesh(um, ub); um1.position.set(x, el + 2.2, z); um1.castShadow = true; scene.add(um1); const pl = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.2, 5), std(0x7a6a52)); pl.position.set(x, el + 1.1, z); scene.add(pl); }
  }
  if (sp.id !== "garden") {                                             // rotulo
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128; const g = cv.getContext("2d");
    g.font = "500 54px 'Jost','Schibsted Grotesk',system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    const w = g.measureText(sp.name).width + 44; g.fillStyle = "rgba(10,10,10,.88)"; g.beginPath(); g.roundRect(256 - w / 2, 22, w, 84, 42); g.fill(); g.fillStyle = "#fff"; g.fillText(sp.name, 256, 66);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(16, 4, 1); s.renderOrder = 10;
    s.position.set((sp.bbox[0] + sp.bbox[2]) / 2 * K, sp.elev + sp.h + 4.5, (sp.bbox[1] + sp.bbox[3]) / 2 * K); scene.add(s); sp.label = s;
  }
}
/* ---------- vista interior (sin relleno) / vista sólida ---------- */
function setXray(on) {
  XR.on = on;
  for (const m of XR.mats) { m.transparent = on; m.depthWrite = !on; m.opacity = on ? (m.userData.op || .32) : 1; m.needsUpdate = true; }
  for (const o of XR.roofs) o.visible = o.userData.xrOnly ? on : !on;
  const b = $("hXray"); if (b) { b.setAttribute("aria-pressed", on); b.textContent = on ? "Ver sólido" : "Ver por dentro"; }
}
for (const sp of SPACES) if (sp.mat && XR.mats.includes(sp.mat)) sp.mat.userData.op = .45;
{ const b = $("hXray"); if (b) b.onclick = () => setXray(!XR.on); setXray(true); }
/* ---------- interacción ---------- */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let hover = null, selected = null, down = null, anim = null, hActive = true;
function hit(e) {
  const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera); const h = ray.intersectObjects(pick, false)[0]; return h ? SPACES.find(s => s.id === h.object.userData.id) : null;
}
function paint() {
  for (const sp of SPACES) { for (const m of sp.mats) { m.emissive.setHex(sp === selected ? 0x7a5200 : sp === hover ? 0x3d2a00 : 0); m.emissiveIntensity = sp === selected ? .9 : .6; } if (sp.id === "garden") sp.mat.opacity = sp === selected ? .35 : sp === hover ? .22 : .001; }
}
canvas.addEventListener("pointermove", e => { if (e.buttons) return; const h = hit(e); if (h !== hover) { hover = h; canvas.style.cursor = h ? "pointer" : "grab"; paint(); } });
canvas.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; });
canvas.addEventListener("pointerup", e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; const h = hit(e); if (h) select(h, true); else { select(null); } });

function fly(target, pos) {
  anim = { t0: performance.now(), dur: 750, t1: controls.target.clone(), p1: camera.position.clone(), t2: target, p2: pos };
}
function center(sp) { return new THREE.Vector3((sp.bbox[0] + sp.bbox[2]) / 2 * K, sp.elev + sp.h / 2, (sp.bbox[1] + sp.bbox[3]) / 2 * K); }
function select(sp, fromScene) {
  if (sp && sp === selected && fromScene && sp.room) return openRoom(sp);
  selected = sp; paint();
  document.querySelectorAll("#spaceList .sp").forEach(b => b.setAttribute("aria-pressed", sp && b.dataset.id === sp.id));
  renderCard();
  if (sp) {
    const c = center(sp), w = (sp.bbox[2] - sp.bbox[0]) * K, d = (sp.bbox[3] - sp.bbox[1]) * K, span = Math.max(w, d, 12) * 1.7 + (sp.elev ? 14 : 0) + (sp.id === "garden" ? 80 : 0);
    fly(c, c.clone().add(new THREE.Vector3(-span * .35, span * .8 + 6, span * .95)));
  }
}
function openRoom(sp) { window.App.goRoom(sp.room); window.App.setView("plan"); }
function renderCard() {
  const box = $("spaceCard"); const sp = selected; box.hidden = !sp; if (!sp) return;
  box.innerHTML = `<h3>${sp.name}</h3><p class="k">${sp.group}</p><dl><dt>Superficie</dt><dd>${sp.area}</dd><dt>Altura</dt><dd>${sp.alt}</dd>${sp.extra ? `<dt>Detalle</dt><dd>${sp.extra}</dd>` : ""}</dl>`
    + (sp.room ? `<button class="btn primary" id="cardGo">Montar en ${sp.name}</button>` : `<p class="pending">${sp.note || "Sin medidas de montaje todavía."}</p>`);
  if (sp.room) $("cardGo").onclick = () => openRoom(sp);
}
// lista lateral
{
  let h = "";
  for (const g of GROUPS) {
    h += `<h2>${g}</h2>`;
    for (const sp of SPACES.filter(s => s.group === g)) h += `<button class="sp" data-id="${sp.id}" aria-pressed="false"><i class="dot" style="background:#${sp.color.toString(16).padStart(6, "0")}"></i><span class="nm">${sp.name}<small>${sp.area}</small></span><span class="go${sp.room ? "" : " no"}">${sp.room ? "Montaje" : "Solo ver"}</span></button>`;
  }
  $("spaceList").innerHTML = h;
  $("spaceList").onclick = e => { const b = e.target.closest(".sp"); if (b) select(SPACES.find(s => s.id === b.dataset.id)); };
}

/* ---------- cámara y bucle ---------- */
const nar = () => Math.pow(Math.min(2.6, Math.max(1, 1.5 / camera.aspect)), .9);
function aerialPos() { const n = nar(); return new THREE.Vector3(165, 125 * n, 105 + 175 * n); }
function aerial() { fly(new THREE.Vector3(165, 0, 105), aerialPos()); selected = null; paint(); renderCard(); document.querySelectorAll("#spaceList .sp").forEach(b => b.setAttribute("aria-pressed", false)); }
$("hAerial").onclick = aerial;
$("hTop").onclick = () => { fly(new THREE.Vector3(165, 0, 105), new THREE.Vector3(165, 330, 105.5)); };
function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
new ResizeObserver(() => { resize(); drawHotel(); }).observe(stage);
const ease = t => t * t * (3 - 2 * t);
function drawHotel() {
  for (const sp of SPACES) if (sp.label) { const k = Math.max(1.2, Math.min(9, camera.position.distanceTo(sp.label.position) * .02)); sp.label.scale.set(4 * k, k, 1); }
  if (anim) { const k = Math.min(1, (performance.now() - anim.t0) / anim.dur), e = ease(k); controls.target.lerpVectors(anim.t1, anim.t2, e); camera.position.lerpVectors(anim.p1, anim.p2, e); if (k >= 1) anim = null; }
  controls.update(); renderer.render(scene, camera);
}
let hRaf = 0;
function hLoop() { if (!hActive) return; drawHotel(); hRaf = requestAnimationFrame(hLoop); }
resize(); camera.position.copy(aerialPos()); controls.target.set(165, 0, 105); controls.update(); drawHotel();
$("hLoad").classList.add("off");
hLoop();

/* ---------- sala 3D y enganches con la app ---------- */
const room = createRoom($("roomCanvas"), $("room3d"));
$("rPersp").onclick = () => room.preset("persp"); $("rTop").onclick = () => room.preset("top"); $("rEye").onclick = () => room.preset("eye");
const sync = () => {
  const A = window.App, show3d = A.view === "plan" && !$("room3d").hidden;
  hActive = A.view === "hotel"; if (hActive) { cancelAnimationFrame(hRaf); hRaf = requestAnimationFrame(hLoop); }
  if (show3d) room.start(); else room.stop();
};
window.App.onView = v => { sync(); };
window.App.onMode = () => sync();
window.App.onRefresh = () => { if (!$("room3d").hidden && window.App.view === "plan") room.sync(); };
window.__hotel = { draw: drawHotel, stop() { hActive = false; cancelAnimationFrame(hRaf); }, select: id => select(SPACES.find(s => s.id === id)), room, SPACES };
window.__room = room;
