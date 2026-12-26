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
  { id: "tz", name: "Terraza Terra", group: "Exteriores", color: C.ext, room: "tz", parts: [{ poly: rc(477, 194, 549, 257), elev: 0, h: .35 }], area: "≈ 485 m² (lo fijo incluido)", alt: "al aire libre" },
  { id: "pool", name: "Piscina", group: "Exteriores", color: C.agua, room: "pi", parts: [{ poly: rc(497, 306, 606, 332), elev: 0, h: .2 }], area: "≈ 350 m² útiles alrededor", alt: "al aire libre", note: "Montajes alrededor de la piscina (el vaso no es montable)." },
  { id: "garden", name: "Jardines", group: "Exteriores", color: C.ext, room: null, parts: [{ poly: MAP.garden, elev: 0, h: .08 }], area: "≈ 5.000 m² de exteriores", alt: "—", note: "Sin medidas de montaje todavía.", ghost: true },
  { id: "jara", name: "Jara", group: "Restaurantes y bares", color: C.rest, room: "jr", parts: [{ poly: rc(565, 371, 663, 434), elev: 0, h: 4.5 }], area: "≈ 510 m² útiles", alt: "interior" },
  { id: "jarat", name: "Jara Terrace", group: "Restaurantes y bares", color: C.rest, room: "jt", parts: [{ poly: MAP.jaraTerrace, elev: 0, h: .5 }], area: "≈ 125 m² útiles", alt: "al aire libre", note: "Borde curvo y árboles del plano; medidas estimadas." },
  { id: "azul", name: "Azul Lounge", group: "Azul y lounges", color: C.rest, room: "az", parts: [{ poly: rc(634, 283, 663, 348), elev: 0, h: 4.2 }], area: "≈ 100 m² útiles", alt: "interior" },
  { id: "l1", name: "Lounge Bar 1", group: "Azul y lounges", color: C.rest, room: "l1", parts: [{ poly: P2(1565, 374, 1717, 438), elev: 0, h: 4 }], area: "≈ 56 m² útiles", alt: "interior" },
  { id: "l2", name: "Lounge Bar 2", group: "Azul y lounges", color: C.rest, room: "l2", parts: [{ poly: P2(1609, 671, 1717, 711), elev: 0, h: 4 }], area: "≈ 28 m² útiles", alt: "interior" },
  { id: "at", name: "Terraza de Azul", group: "Azul y lounges", color: C.ext, room: "at", parts: [{ poly: P2(1545, 445, 1605, 735), elev: 0, h: .3 }], area: "≈ 100 m² útiles", alt: "al aire libre" },
  { id: "lv", name: "Living", group: "Lobby y patios", color: C.rest, room: "lv", parts: [{ poly: P2(1756, 375, 1891, 439), elev: 0, h: 4 }], area: "≈ 56 m² útiles", alt: "interior" },
  { id: "lb", name: "Library", group: "Lobby y patios", color: C.rest, room: "lb", parts: [{ poly: P2(1756, 669, 1899, 729), elev: 0, h: 4 }], area: "≈ 53 m² útiles", alt: "interior" },
  { id: "pc", name: "Patio interior", group: "Lobby y patios", color: C.ext, room: "pc", parts: [{ poly: P2(1722, 446, 1934, 656), elev: 0, h: .3 }], area: "≈ 210 m² útiles", alt: "al aire libre" },
  { id: "ps", name: "Patio", group: "Lobby y patios", color: C.ext, room: "ps", parts: [{ poly: P2(1754, 740, 1896, 1064), elev: 0, h: .3 }], area: "≈ 260 m² útiles", alt: "al aire libre" },
  { id: "pn", name: "Paseo norte piscina", group: "Exteriores", color: C.ext, room: "pn", parts: [{ poly: P2(965, 367, 1545, 492), elev: 0, h: .25 }], area: "≈ 350 m² útiles", alt: "al aire libre", extra: "Coffee break y cóctel" },
  { id: "costa", name: "Pool Bar Costa Club", group: "Restaurantes y bares", color: C.rest, room: null, parts: [{ poly: rc(490, 251, 528, 300), elev: 0, h: 3.6 }], area: "≈ 200 m² (huella en el plano)", alt: "pendiente", note: "Faltan las medidas para poder montarlo." },
  { id: "esc", name: "Escondido Rooftop", group: "Restaurantes y bares", color: C.pink, room: "esc", parts: ESC.map((r, i) => ({ poly: rc(...r), elev: ESC_ELEV + i * .35, h: .35 })), area: "≈ 450 m² en 5 plataformas", alt: "planta 4 de Mediterráneo", extra: "Plano: 116 pax lounge · 128–164 pax ceremonia", note: "Montaje por plataformas pendiente (plantas 1 a 5 y capacidades ya recibidas)." }
];
for (const sp of SPACES) { const xs = sp.parts.flatMap(p => p.poly.map(q => q[0])), ys = sp.parts.flatMap(p => p.poly.map(q => q[1])); sp.bbox = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; sp.elev = Math.min(...sp.parts.map(p => p.elev)); sp.h = Math.max(...sp.parts.map(p => p.elev + p.h)) - sp.elev; }
const GROUPS = ["Salones", "Exteriores", "Restaurantes y bares", "Azul y lounges", "Lobby y patios"];

/* ---------- escena ---------- */
const canvas = $("hotelCanvas"), stage = canvas.parentElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xd9e9f0); scene.fog = new THREE.Fog(0xd9e9f0, 380, 780);
const camera = new THREE.PerspectiveCamera(38, 1, 1, 1500);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = .09; controls.maxPolarAngle = Math.PI / 2 - .03; controls.minDistance = 12; controls.maxDistance = 520; controls.screenSpacePanning = false;
scene.add(new THREE.HemisphereLight(0xffffff, 0xd2dce0, 1.9));
const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(-120, 220, 260); scene.add(sun);

const std2 = std;
function prism(pts, elev, h, mat, parent = scene) {                  // polígono (pt) extruido en vertical
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * K, -y * K)));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }), mat);
  m.rotation.x = -Math.PI / 2; m.position.y = elev; parent.add(m); return m;
}
const massing = [];
const ghost = std(0xf8fafb, { transparent: true, opacity: .42, roughness: 1, depthWrite: false });
const ghostEdge = new THREE.LineBasicMaterial({ color: 0x141414, transparent: true, opacity: .3 });
function building(pts, h) {
  const m = prism(pts, 0, h, ghost); massing.push(m);
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 20), ghostEdge));
  for (let y = 3.4; y < h - .5; y += 3.4) { const lp = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map(([x, z]) => new THREE.Vector3(x * K, -z * K, y))), ghostEdge); m.add(lp); }
  return m;
}
const inPoly = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

// terreno
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1200), std(0xf3efe6)); ground.rotation.x = -Math.PI / 2; ground.position.set(170, -.06, 108); scene.add(ground);
const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 500), std(0x9fd0e2, { roughness: .3 })); sea.rotation.x = -Math.PI / 2; sea.position.set(170, -.05, 470); scene.add(sea);
prism(MAP.garden, 0, .03, std(0xd7e5d0));                              // jardín
prism(rc(497, 290, 606, 345), 0, .05, std(0xe1d9c5));                  // solárium
// edificios (masas translúcidas, con los pisos de la leyenda del plano)
building(MAP.terraBlock, 4.6);
building(MAP.studio3Block, 8); building(MAP.reception, 8.5);
building(rc(710, 323, 759, 434), 12.5);                                // 1 Atrium (Patio)
building(rc(521, 434, 688, 479), 24);                                  // 2 Mirador
building(MAP.miramar, 7.3);                                             // 3 Miramar (Mediterráneo)
building(MAP.jardin, 8);                                              // 4 El Jardín (Abanico)
building(MAP.spa, 5);                                                  // 7 Gym & Spa
building(rc(670, 265, 705, 283), 4.6); building(rc(670, 335, 706, 354), 4.6); building(rc(670, 292, 706, 328), 4.6);   // living, library, recepción
building(rc(621, 264, 663, 371), 5);                                   // bloque de Azul
// árboles
{
  const trunk = std(0x6b5a3e), leaf = std(0x6fa07a); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const N = 90, T = new THREE.InstancedMesh(new THREE.CylinderGeometry(.25, .3, 3, 6), trunk, N), L = new THREE.InstancedMesh(new THREE.SphereGeometry(2.4, 10, 8), leaf, N), m = new THREE.Matrix4();
  const blocked = (x, y) => [MAP.jardin, MAP.miramar, MAP.spa].some(p => inPoly(x, y, p)) || (x > 490 && x < 610 && y > 285 && y < 345) || (x > 477 && x < 549 && y < 257 && y > 190) || (x > 490 && x < 530 && y > 248 && y < 302) || (x > 521 && x < 566 && y > 370 && y < 424);
  for (let i = 0; i < N; i++) {
    let x, y, t = 0; do { x = 340 + rnd() * 225; y = 202 + rnd() * 245; t++; } while ((!inPoly(x, y, MAP.garden) || blocked(x, y)) && t < 60);
    const sc = .8 + rnd() * .7; m.makeScale(sc, sc, sc).setPosition(x * K, 1.5 * sc, y * K); T.setMatrixAt(i, m); m.makeScale(sc, sc, sc).setPosition(x * K, 4 * sc, y * K); L.setMatrixAt(i, m);
  }
  scene.add(T, L);
}

// espacios seleccionables
const pick = [];
for (const sp of SPACES) {
  const mat = std(sp.color, { transparent: true, opacity: sp.id === "pool" ? .8 : .93, emissive: 0x000000, roughness: sp.id === "pool" ? .15 : .7 });
  if (sp.ghost) { mat.opacity = .001; mat.depthWrite = false; }
  sp.mat = mat;
  for (const pt of sp.parts) {
    const m = prism(pt.poly, pt.elev, pt.h, mat); m.userData.id = sp.id; pick.push(m);
    if (!sp.ghost) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 20), new THREE.LineBasicMaterial({ color: 0x141414, transparent: true, opacity: .55 })));
  }
  if (sp.id === "esc") {                                                // base de azotea y piscina de la plataforma 4
    prism(MAP.miramar, ESC_ELEV - .1, .1, std(0xd8d1c0));
    prism(rc(321, 446, 337, 470), ESC_ELEV + 3 * .35 + .35, .08, std(0x4fb0c8, { roughness: .2 }));
  }
  if (sp.id !== "garden") {                                             // rótulo
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128; const g = cv.getContext("2d");
    g.font = "700 54px 'Schibsted Grotesk',system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    const w = g.measureText(sp.name).width + 44; g.fillStyle = "rgba(255,255,255,.94)"; g.beginPath(); g.roundRect(256 - w / 2, 22, w, 84, 42); g.fill(); g.fillStyle = "#0f2a3a"; g.fillText(sp.name, 256, 66);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(16, 4, 1); s.renderOrder = 10;
    s.position.set((sp.bbox[0] + sp.bbox[2]) / 2 * K, sp.elev + sp.h + 4.5, (sp.bbox[1] + sp.bbox[3]) / 2 * K); scene.add(s); sp.label = s;
  }
}

/* ---------- interacción ---------- */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let hover = null, selected = null, down = null, anim = null, hActive = true;
function hit(e) {
  const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera); const h = ray.intersectObjects(pick, false)[0]; return h ? SPACES.find(s => s.id === h.object.userData.id) : null;
}
function paint() {
  for (const sp of SPACES) { const m = sp.mat; m.emissive.setHex(sp === selected ? 0x7a5200 : sp === hover ? 0x3d2a00 : 0); m.emissiveIntensity = sp === selected ? .9 : .6; if (sp.id === "garden") m.opacity = sp === selected ? .35 : sp === hover ? .22 : .001; }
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
