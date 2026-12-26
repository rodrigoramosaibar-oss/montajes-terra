/* Maqueta 3D del hotel, levantada desde el plano general (1 px del plano = 0,158 m).
   Los volúmenes son aproximados; las posiciones de Studios, Jara, Azul y Escondido están por confirmar. */
import * as THREE from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { createRoom } from "./room3d.js";

const K = 1 / 6.33;                     // px del plano → metros
const $ = id => document.getElementById(id);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, ...o });

/* ---------- datos ---------- */
const TERRA_PX = k => 885 + k * 0.0633;           // cm de la sala → px del plano
const C = { salon: 0x1f6f8b, rest: 0xc28a2c, ext: 0x5f9a6e, agua: 0x4fb0c8, pink: 0xc04a74 };
const SPACES = [
  { id: "t3", name: "Terra 3", group: "Salones", color: C.salon, room: "3", rect: [TERRA_PX(0), 130, TERRA_PX(808), 226], elev: 0, h: 4.3, area: "≈ 123 m²", alt: "4,3 m" },
  { id: "t2", name: "Terra 2", group: "Salones", color: C.salon, room: "2", rect: [TERRA_PX(808), 130, TERRA_PX(1652), 226], elev: 0, h: 4.3, area: "≈ 128 m²", alt: "4,3 m" },
  { id: "t1", name: "Terra 1", group: "Salones", color: C.salon, room: "1", rect: [TERRA_PX(1652), 130, TERRA_PX(2450), 226], elev: 0, h: 4.3, area: "≈ 121 m²", alt: "4,3 m", extra: "Con escenario fijo" },
  { id: "s1", name: "Studio 1", group: "Salones", color: C.salon, room: "s1", rect: [1062, 112, 1102, 149], elev: 4.4, h: 2.25, area: "≈ 38 m²", alt: "2,25 m" },
  { id: "s2", name: "Studio 2", group: "Salones", color: C.salon, room: "s2", rect: [1108, 112, 1148, 137], elev: 4.4, h: 2.25, area: "≈ 26 m²", alt: "2,25 m" },
  { id: "s3", name: "Studio 3", group: "Salones", color: C.salon, room: "s3", rect: [1154, 112, 1191, 165], elev: 4.4, h: 3.3, area: "≈ 50 m²", alt: "hasta 3,3 m" },
  { id: "tz", name: "Terraza Terra", group: "Exteriores", color: C.ext, room: "tz", rect: [736, 105, 885, 236], elev: 0, h: .5, area: "≈ 485 m² (lo fijo incluido)", alt: "al aire libre" },
  { id: "pool", name: "Piscina", group: "Exteriores", color: C.agua, room: null, rect: [768, 335, 1035, 400], elev: 0, h: .15, area: "≈ 1.700 m² con solárium", alt: "—", note: "Sin medidas de montaje todavía." },
  { id: "garden", name: "Jardines", group: "Exteriores", color: C.ext, room: null, rect: [440, 110, 736, 600], elev: 0, h: .1, area: "≈ 5.000 m² de exteriores", alt: "—", note: "Sin medidas de montaje todavía." },
  { id: "jara", name: "Jara", group: "Restaurantes y bares", color: C.rest, room: null, rect: [1040, 445, 1130, 530], elev: 0, h: 4.5, area: "pendiente", alt: "pendiente", note: "Faltan las medidas del restaurante para poder montarlo." },
  { id: "azul", name: "Azul Lounge", group: "Restaurantes y bares", color: C.rest, room: null, rect: [1140, 540, 1200, 600], elev: 0, h: 4, area: "pendiente", alt: "pendiente", note: "Faltan las medidas del bar para poder montarlo." },
  { id: "esc", name: "Escondido Rooftop", group: "Restaurantes y bares", color: C.pink, room: null, rect: [860, 625, 1040, 715], elev: 14, h: 3.4, area: "≈ 450 m²", alt: "azotea", note: "Capacidad de referencia 280-300 pax. Falta el plano para montarlo." },
  { id: "costa", name: "Pool bar", group: "Restaurantes y bares", color: C.rest, room: null, rect: [1000, 405, 1030, 427], elev: 0, h: 3, area: "pendiente", alt: "pendiente", note: "Faltan las medidas para poder montarlo." }
];
const GROUPS = ["Salones", "Exteriores", "Restaurantes y bares"];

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

const P = (x, y) => [x * K, y * K];
function slab(x0, y0, x1, y1, elev, h, mat, parent = scene) {
  const [a, b] = P(x0, y0), [c, d] = P(x1, y1);
  const m = new THREE.Mesh(new THREE.BoxGeometry(c - a, h, d - b), mat); m.position.set((a + c) / 2, elev + h / 2, (b + d) / 2); parent.add(m); return m;
}
function ribbon(pts, width, h, mat, inward = 1) {                 // franja a lo largo de una polilínea (px)
  pts.slice(0, -1).forEach((p, i) => {
    const q = pts[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), nx = -dy / L * inward, ny = dx / L * inward;
    const cx = (p[0] + q[0]) / 2 + nx * width / 2, cy = (p[1] + q[1]) / 2 + ny * width / 2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(L * K + .6, h, width * K), mat); m.position.set(cx * K, h / 2, cy * K); m.rotation.y = -Math.atan2(dy, dx); scene.add(m); massing.push(m);
  });
}
const massing = [];
const ghost = std(0xf8fafb, { transparent: true, opacity: .42, roughness: 1, depthWrite: false });
const ghostEdge = new THREE.LineBasicMaterial({ color: 0x0f2a3a, transparent: true, opacity: .28 });
function ghostBox(x0, y0, x1, y1, h) { const m = slab(x0, y0, x1, y1, 0, h, ghost); massing.push(m); return m; }

// suelo
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1200), std(0xf6f4ee)); ground.rotation.x = -Math.PI / 2; ground.position.set(160, -.05, 70); scene.add(ground);
const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 400), std(0x9fd0e2, { roughness: .3 })); sea.rotation.x = -Math.PI / 2; sea.position.set(160, -.04, 420); scene.add(sea);
slab(300, 95, 880, 615, .01, .04, std(0xd7e5d0));                               // jardín
slab(736, 105, 885, 236, 0, .1, std(0xd9d2c1));                                 // terraza
slab(760, 330, 1040, 405, 0, .06, std(0xe1d9c5));                               // solárium
{ // pool y piscina spa
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(52 * K, 52 * K, .1, 40), std(0x4fb0c8, { roughness: .2 })); sp.position.set(850 * K, .06, 537 * K); sp.scale.set(.95, 1, 1); scene.add(sp);
}
// edificios (masas translúcidas)
const patio = [[1040, 100, 1340, 305, 11], [1040, 390, 1340, 640, 11], [1040, 305, 1130, 390, 11], [1230, 305, 1340, 390, 11]];
patio.forEach(b => ghostBox(...b));
ghostBox(925, 440, 1040, 600, 6); ghostBox(1040, 440, 1130, 600, 6);
ghostBox(820, 620, 1180, 715, 14);
ribbon([[210, 630], [520, 665], [810, 720]], 52, 12, ghost, 1);
const abanico = [[610, 100], [520, 120], [430, 160], [370, 220], [330, 290], [310, 360], [300, 420], [305, 500], [320, 570], [300, 600]];
ribbon(abanico, 62, 10, ghost, 1);
massing.forEach(m => { const gp = m.geometry.parameters; for (let y = 3.4; y < gp.height - .5; y += 3.4) { const ln = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => new THREE.Vector3(a * gp.width / 2, y - gp.height / 2, b * gp.depth / 2))), ghostEdge); m.add(ln); } const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), ghostEdge); m.add(e); });
// árboles del jardín (posiciones fijas)
{
  const trunk = std(0x6b5a3e), leaf = std(0x6fa07a); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const tg = new THREE.CylinderGeometry(.25, .3, 3, 6), lg = new THREE.SphereGeometry(2.6, 10, 8);
  const T = new THREE.InstancedMesh(tg, trunk, 70), L = new THREE.InstancedMesh(lg, leaf, 70), m = new THREE.Matrix4();
  for (let i = 0; i < 70; i++) {
    let x, y; do { x = 330 + rnd() * 540; y = 120 + rnd() * 470; } while ((x > 736 && y < 240) || (x > 760 && y > 330 && y < 405) || (x > 780 && y > 480 && y < 600 && x < 910) || Math.hypot(x - 430 - (y - 120) * .1, 0) < 0);
    const sc = .8 + rnd() * .7; m.makeScale(sc, sc, sc).setPosition(x * K, 1.5 * sc, y * K); T.setMatrixAt(i, m); m.makeScale(sc, sc, sc).setPosition(x * K, 4.2 * sc, y * K); L.setMatrixAt(i, m);
  }
  scene.add(T, L);
}

// espacios seleccionables
const pick = [], meshOf = {};
for (const sp of SPACES) {
  const mat = std(sp.color, { transparent: true, opacity: sp.id === "pool" ? .78 : .92, emissive: 0x000000, roughness: sp.id === "pool" ? .15 : .7 });
  if (sp.id === "garden") { mat.opacity = .001; mat.depthWrite = false; }
  const m = slab(...sp.rect, sp.elev, sp.h, mat); m.userData.id = sp.id; pick.push(m); meshOf[sp.id] = m; sp.mesh = m;
  if (sp.id !== "garden") m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x0f2a3a, transparent: true, opacity: .55 })));
  if (sp.id === "esc") { // suelo de azotea y piscina infinita
    slab(820, 620, 1180, 715, 14, .12, std(0xd8d1c0)); const ip = slab(1090, 640, 1160, 700, 14.1, .06, std(0x4fb0c8, { roughness: .2 }));
  }
  // rótulo
  if (!["garden"].includes(sp.id)) {
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128; const g = cv.getContext("2d");
    g.font = "700 54px 'Schibsted Grotesk',system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    const w = g.measureText(sp.name).width + 44; g.fillStyle = "rgba(255,255,255,.94)"; g.beginPath(); g.roundRect(256 - w / 2, 22, w, 84, 42); g.fill(); g.fillStyle = "#0f2a3a"; g.fillText(sp.name, 256, 66);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(16, 4, 1); s.renderOrder = 10;
    const [cx, cz] = P((sp.rect[0] + sp.rect[2]) / 2, (sp.rect[1] + sp.rect[3]) / 2); s.position.set(cx, sp.elev + sp.h + 4.5, cz); scene.add(s); sp.label = s;
  }
}
// jardín: zona clicable (plano transparente)
{ const [x0, y0, x1, y1] = SPACES.find(s => s.id === "garden").rect; meshOf.garden.position.y = .1; meshOf.garden.scale.y = 1; }

/* ---------- interacción ---------- */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let hover = null, selected = null, down = null, anim = null, hActive = true;
function hit(e) {
  const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera); const h = ray.intersectObjects(pick, false)[0]; return h ? SPACES.find(s => s.id === h.object.userData.id) : null;
}
function paint() {
  for (const sp of SPACES) { const m = sp.mesh.material; m.emissive.setHex(sp === selected ? 0x2a5a70 : sp === hover ? 0x16384a : 0); m.emissiveIntensity = sp === selected ? .9 : .6; if (sp.id === "garden") m.opacity = sp === selected ? .35 : sp === hover ? .22 : .001; }
}
canvas.addEventListener("pointermove", e => { if (e.buttons) return; const h = hit(e); if (h !== hover) { hover = h; canvas.style.cursor = h ? "pointer" : "grab"; paint(); } });
canvas.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; });
canvas.addEventListener("pointerup", e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; const h = hit(e); if (h) select(h, true); else { select(null); } });

function fly(target, pos) {
  anim = { t0: performance.now(), dur: 750, t1: controls.target.clone(), p1: camera.position.clone(), t2: target, p2: pos };
}
function center(sp) { const [x, z] = P((sp.rect[0] + sp.rect[2]) / 2, (sp.rect[1] + sp.rect[3]) / 2); return new THREE.Vector3(x, sp.elev + sp.h / 2, z); }
function select(sp, fromScene) {
  if (sp && sp === selected && fromScene && sp.room) return openRoom(sp);
  selected = sp; paint();
  document.querySelectorAll("#spaceList .sp").forEach(b => b.setAttribute("aria-pressed", sp && b.dataset.id === sp.id));
  renderCard();
  if (sp) {
    const c = center(sp), w = Math.abs(sp.rect[2] - sp.rect[0]) * K, d = Math.abs(sp.rect[3] - sp.rect[1]) * K, span = Math.max(w, d, 12) * 1.7 + (sp.elev ? 14 : 0);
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
function aerialPos() { const n = nar(); return new THREE.Vector3(125, 140 * n, 64 + 164 * n); }
function aerial() { fly(new THREE.Vector3(125, 0, 64), aerialPos()); selected = null; paint(); renderCard(); document.querySelectorAll("#spaceList .sp").forEach(b => b.setAttribute("aria-pressed", false)); }
$("hAerial").onclick = aerial;
$("hTop").onclick = () => { fly(new THREE.Vector3(125, 0, 64), new THREE.Vector3(125, 330, 64.5)); };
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
resize(); camera.position.copy(aerialPos()); controls.target.set(125, 0, 64); controls.update(); drawHotel();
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
