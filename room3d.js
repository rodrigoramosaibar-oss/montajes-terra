/* Vista 3D de una sala: dibuja exactamente lo que hay en el plano 2D (App.items) con alturas reales. */
import * as THREE from "three";
import { OrbitControls } from "./vendor/OrbitControls.js";

const M = 0.01;                         // cm → m
const rad = d => d * Math.PI / 180;
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, ...o });
const MAT = {
  water: new THREE.MeshStandardMaterial({ color: 0x9fdcf2, roughness: .15 }),
  cloth: std(0xfbf8f0, { roughness: 1 }), plate: std(0xffffff, { roughness: .35 }), rim: std(0xd8b574, { roughness: .4, metalness: .3 }), candle: new THREE.MeshStandardMaterial({ color: 0xffe2a6, emissive: 0xffb84d, emissiveIntensity: 1.6 }), pool: new THREE.MeshBasicMaterial({ color: 0xffc66b, transparent: true, opacity: .16, depthWrite: false }), chairG: std(0x8ea58a), chairW: std(0xf2f2ee), backW: std(0x63706b), leg: std(0x2c3234, { metalness: .4, roughness: .5 }),
  wall: std(0xffffff, { roughness: 1 }), glass: std(0x9fd0e2, { transparent: true, opacity: .38, roughness: .1 }), wood: std(0xc79d68),
  dark: std(0x2c574b), stage: std(0x2e4a3a), buffet: std(0xd9c7a3), grey: std(0xcfd6d3), green: std(0x8fa97c), trunk: std(0x6b5a3e), door: std(0xc28a2c),
  screen: std(0xfdfdfd, { emissive: 0x9aa7ad, emissiveIntensity: .25 }), tv: std(0x10181b, { roughness: .3 }), parquet: std(0xb98f5b, { roughness: .5 })
};
const geoCache = new Map();
const G = (key, make) => { if (!geoCache.has(key)) { const g = make(); g.userData.shared = true; geoCache.set(key, g); } return geoCache.get(key); };
const boxG = (w, h, d) => G(`b${w}/${h}/${d}`, () => new THREE.BoxGeometry(w, h, d));
const cylG = (r, h, seg = 40) => G(`c${r}/${h}`, () => new THREE.CylinderGeometry(r, r, h, seg));

const FLOOR3 = { s1: "carpet", s2: "carpet", s3: "carpet", esc: "check", pi: "stone", pn: "stone", gs: "stone", gi: "stone", jr: "zellige", jt: "stone", az: "zellige", l1: "zellige", l2: "zellige", at: "stone", lv: "terrazzo", lb: "terrazzo", pc: "stone" };
function gridTexture(kind = "carpet") {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d"), R = (f, a, b, w, h) => { x.fillStyle = f; x.fillRect(a, b, w, h); }, L = (col, w) => { x.strokeStyle = col; x.lineWidth = w; x.strokeRect(0, 0, 256, 256); };
  if (kind === "carpet") { R("#d3d8c6", 0, 0, 256, 256); L("#bfc7ae", 4); x.strokeStyle = "#c9d0b9"; x.lineWidth = 2; x.beginPath(); x.moveTo(128, 0); x.lineTo(128, 256); x.moveTo(0, 128); x.lineTo(256, 128); x.stroke(); }
  else if (kind === "check") { R("#f4eee4", 0, 0, 256, 256); R("#e6c9b5", 0, 0, 128, 128); R("#e6c9b5", 128, 128, 128, 128); L("#ffffff55", 3); }
  else if (kind === "stone") { R("#ece3d1", 0, 0, 256, 256); L("#d2c6ad", 5); }
  else if (kind === "zellige") { R("#efe6d3", 0, 0, 256, 256); L("#d8caad", 4); x.save(); x.translate(128, 128); x.rotate(Math.PI / 4); R("#5f7d5a66", -18, -18, 36, 36); x.restore(); }
  else if (kind === "terrazzo") { R("#efe8d9", 0, 0, 256, 256); for (let i = 0; i < 90; i++) { x.fillStyle = i % 3 ? "#b9a98a99" : "#7e8f7899"; x.beginPath(); x.arc((i * 97) % 256, (i * 53) % 256, 2 + (i % 4), 0, 7); x.fill(); } L("#d9cfb9", 3); }
  else { R("#e4cfa9", 0, 0, 256, 256); x.strokeStyle = "#cfb78b"; x.lineWidth = 3; for (let i = 0; i < 256; i += 32) { x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function createRoom(canvas, holder) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0e1514);
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 400);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .09; controls.maxPolarAngle = Math.PI / 2 - .02; controls.screenSpacePanning = false;
  scene.add(new THREE.HemisphereLight(0xfff4e3, 0xb9b3a6, 1.9));
  const sun = new THREE.DirectionalLight(0xffe7c2, 1.35); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  scene.add(sun, sun.target);
  const texCache = {}; let floorKind = "carpet";
  const floorTexFor = k => texCache[k] || (texCache[k] = gridTexture(k));
  const shell = new THREE.Group(), dyn = new THREE.Group(); scene.add(shell, dyn);
  let walls = [], info = null, lastRoom = null, active = false, raf = 0;

  const clear = g => { g.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); g.clear(); };
  const box = (parent, x0, x1, y0, y1, h, mat, elev = 0, cast = true) => {
    const m = new THREE.Mesh(boxG((x1 - x0) * M, h, (y1 - y0) * M), mat);
    m.position.set((x0 + x1) / 2 * M, elev + h / 2, (y0 + y1) / 2 * M); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  };

  /* pared recta con huecos: segmento (ax,ay)→(bx,by) en cm, normal exterior (nx,ny); openings: [{a,b,y0,y1,glass}] distancias en cm */
  function wall(ax, ay, bx, by, h, nx, ny, openings = []) {
    const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, ang = -Math.atan2(uy, ux);
    const piece = (a, b, y0, y1, mat, thick = .2) => {
      if (b - a < 1 || y1 - y0 < .01) return;
      const m = new THREE.Mesh(boxG((b - a) * M, y1 - y0, thick), mat);
      const mid = (a + b) / 2;
      m.position.set((ax + ux * mid) * M, (y0 + y1) / 2, (ay + uy * mid) * M); m.rotation.y = ang; m.castShadow = true; m.receiveShadow = true; shell.add(m);
      walls.push({ m, nx, ny, cx: m.position.x, cz: m.position.z });
    };
    let cur = 0;
    for (const o of [...openings].sort((p, q) => p.a - q.a)) {
      piece(cur, o.a, 0, h, MAT.wall);
      piece(o.a, o.b, 0, o.y0, MAT.wall); piece(o.a, o.b, o.y1, h, MAT.wall);
      if (o.glass) piece(o.a, o.b, o.y0, o.y1, MAT.glass, .04);
      cur = o.b;
    }
    piece(cur, L, 0, h, MAT.wall);
  }
  /* prisma a partir de un polígono en cm (formas libres: contornos curvos, parterres, vasos) */
  const prism = (parent, pts, h, mat, elev = 0, cast = true) => {
    const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0] * M, -p[1] * M)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.position.y = elev; m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  };
  const floor = (w, d, x0 = 0, y0 = 0, extra = 0) => {
    const t = floorTexFor(floorKind).clone(); t.needsUpdate = true; t.repeat.set(w / (floorKind === "check" ? 120 : 100), d / (floorKind === "check" ? 120 : 100));
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w * M, d * M), new THREE.MeshStandardMaterial({ map: t, roughness: .9 }));
    f.rotation.x = -Math.PI / 2; f.position.set((x0 + w / 2) * M, 0, (y0 + d / 2) * M); f.receiveShadow = true; shell.add(f);
  };
  const parsePath = d => { const out = []; let x = 0, y = 0; for (const m of d.matchAll(/([MLVH])([\d.\- ]+)/g)) { const n = m[2].trim().split(/\s+/).map(Number); if (m[1] === "M") { x = n[0]; y = n[1]; } else if (m[1] === "L") { out.push([x, y, n[0], n[1]]); x = n[0]; y = n[1]; } else if (m[1] === "V") { out.push([x, y, x, n[0]]); y = n[0]; } else { out.push([x, y, n[0], y]); x = n[0]; } } return out; };

  function buildShell(room) {
    clear(shell); walls = [];
    const A = window.App;
    floorKind = FLOOR3[room] || (A.isStudio(room) ? "wood" : "carpet");
    MAT.chairG.color.set(room === "esc" ? 0xe8b923 : (room === "jt" || room === "at" || room === "pi" || room === "pn") ? 0xc9a878 : 0x8ea58a);
    if (A.isOpen(room) && !A.isTerrace(room) && A.OPEN[room].draw) {
      const T = A.OPEN[room], D = T.draw;
      const gr = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), std(0xdfe8dc)); gr.rotation.x = -Math.PI / 2; gr.position.set(T.x * M / 2, -.03, T.y * M / 2); gr.receiveShadow = true; shell.add(gr);
      (D.outlines || [D.outline]).forEach((o, i) => { const k = D.floors ? D.floors[i] : floorKind, t = floorTexFor(k).clone(); t.needsUpdate = true; const rp = 1 / (k === "check" ? 1.2 : 1); t.repeat.set(rp, rp); prism(shell, o, .04, new THREE.MeshStandardMaterial({ map: t, roughness: .9 }), -.01, false); });
      for (const h of D.holes) {
        const xs = h.pts.map(p => p[0]), ys = h.pts.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2 * M, cz = (Math.min(...ys) + Math.max(...ys)) / 2 * M;
        if (h.k === "tree") {
          const rad = Math.max(...xs.map((v, i) => Math.hypot(v / 100 - cx, ys[i] / 100 - cz))) * .9;
          const tr = new THREE.Mesh(cylG(.13, 2.4, 10), MAT.trunk); tr.position.set(cx, 1.2, cz); tr.castShadow = true; shell.add(tr);
          const cr = new THREE.Mesh(new THREE.SphereGeometry(Math.max(1.1, rad * 1.5), 20, 14), MAT.green); cr.position.set(cx, 3, cz); cr.castShadow = true; shell.add(cr);
        } else if (h.k === "planter") prism(shell, h.pts, .6, MAT.green);
        else if (h.k === "pool") prism(shell, h.pts, .02, MAT.water, .03, false);
        else if (h.k === "piano") prism(shell, h.pts, 1, MAT.dark);
        else prism(shell, h.pts, .6, MAT.grey);
      }
      for (const o of D.items) {
        if (o.k === "col") box(shell, o.x0, o.x1, o.y0, o.y1, 3.2, MAT.grey);
        else if (o.k === "stairs") box(shell, o.x0, o.x1, o.y0, o.y1, .3, MAT.grey);
        else if (o.k === "bar") { box(shell, o.x0, o.x1, o.y0, o.y1, 1.1, MAT.dark); box(shell, o.x0 - 3, o.x1 + 3, o.y0 - 3, o.y1 + 3, .04, MAT.wood, 1.1); }
        else if (o.k === "planter") box(shell, o.x0, o.x1, o.y0, o.y1, .7, MAT.green);
        else if (o.k === "bench") box(shell, o.x0, o.x1, o.y0, o.y1, .45, MAT.wood);
        else if (o.k === "square") box(shell, o.x0, o.x1, o.y0, o.y1, .45, MAT.grey);
        else if (o.k === "block" && o.x1 - o.x0 <= 40) box(shell, o.x0, o.x1, o.y0, o.y1, 4.3, MAT.wall);
        else box(shell, o.x0, o.x1, o.y0, o.y1, o.k === "buffet" ? .9 : 1.6, MAT.wood);
      }
      info = { x0: 0, x1: T.x, y0: 0, y1: T.y, h: 2.4 }; return;
    }
    if (A.isOpen(room) && !A.isTerrace(room)) {
      const T = A.OPEN[room]; floor(T.x, T.y);
      for (const o of T.fixed) {
        if (o.k === "void") box(shell, o.x0, o.x1, o.y0, o.y1, .06, MAT.grey);
        else if (o.k === "bar") { box(shell, o.x0, o.x1, o.y0, o.y1, 1.1, MAT.dark); box(shell, o.x0 - 3, o.x1 + 3, o.y0 - 3, o.y1 + 3, .04, MAT.wood, 1.1); }
        else if (o.k === "pool") box(shell, o.x0, o.x1, o.y0, o.y1, .02, MAT.water || MAT.grey);
        else if (o.k === "col") box(shell, o.x0, o.x1, o.y0, o.y1, 3.2, MAT.grey);
        else if (o.k === "planter") box(shell, o.x0, o.x1, o.y0, o.y1, .7, MAT.green);
        else if (o.k === "stairs") box(shell, o.x0, o.x1, o.y0, o.y1, .3, MAT.grey);
        else if (o.k === "bench" || o.k === "banquette") box(shell, o.x0, o.x1, o.y0, o.y1, .45, MAT.wood);
        else box(shell, o.x0, o.x1, o.y0, o.y1, o.k === "buffet" ? .9 : 1.2, MAT.wood);
      }
      info = { x0: 0, x1: T.x, y0: 0, y1: T.y, h: 2.4 }; return;
    }
    if (A.isTerrace(room)) {
      const T = A.TERRACE; floor(T.x, T.y);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), std(0xdfe8dc)); sh.rotation.x = -Math.PI / 2; sh.position.set(T.x * M / 2, -.02, T.y * M / 2); sh.receiveShadow = true; shell.add(sh);
      for (const o of T.fixed) {
        if (o.k === "planter") box(shell, o.x0, o.x1, o.y0, o.y1, .7, MAT.green);
        else if (o.k === "square") {
          box(shell, o.x0, o.x1, o.y0, o.y1, .45, MAT.grey);
          const cx = (o.x0 + o.x1) / 2 * M, cz = (o.y0 + o.y1) / 2 * M;
          const tr = new THREE.Mesh(cylG(.12, 2.4, 10), MAT.trunk); tr.position.set(cx, 1.65, cz); tr.castShadow = true; shell.add(tr);
          const cr = new THREE.Mesh(new THREE.SphereGeometry(1.35, 20, 14), MAT.green); cr.position.set(cx, 3.2, cz); cr.castShadow = true; shell.add(cr);
        } else if (o.k === "bench") { box(shell, o.x0, o.x1, o.y0, o.y1, .45, MAT.wood); }
        else if (o.k === "bar") { box(shell, o.x0, o.x1, o.y0, o.y1, .12, MAT.grey); [[680, 745, 1750, 1930], [680, 1340, 1750, 1815], [1275, 1340, 1750, 1930]].forEach(r => { box(shell, ...r, 1.1, MAT.dark); box(shell, r[0] - 3, r[1] + 3, r[2] - 3, r[3] + 3, .04, MAT.wood, 1.1); }); }
      }
      info = { x0: 0, x1: T.x, y0: 0, y1: T.y, h: 2.4 }; return;
    }
    if (A.isStudio(room)) {
      const S = A.STUDIOS[room], top = A.slant(room), X = S.x, Y = S.y + top, h = room === "s3" ? 3.3 : 2.25, P = A.STUDIO_PLAN[room];
      const poly = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(X * M, -top * M), new THREE.Vector2(X * M, -Y * M), new THREE.Vector2(0, -Y * M)]);
      const fg = new THREE.ShapeGeometry(poly); const f = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: .9 }));
      f.rotation.x = -Math.PI / 2; f.position.y = 0; f.receiveShadow = true; f.scale.set(1, 1, 1); shell.add(f);
      const ops = (x0, y0, x1, y1) => {
        const out = [];
        const add = (d, kind) => parsePath(d).forEach(([a, b, c, e]) => {
          const vert = Math.abs(a - c) < 1, onLine = vert ? (Math.abs(a - x0) < 2 && Math.abs(x0 - x1) < 2) : (Math.abs(b - y0) < 2 && Math.abs(y0 - y1) < 2);
          if (!onLine) return;
          const s = vert ? Math.min(b, e) - Math.min(y0, y1) : Math.min(a, c) - Math.min(x0, x1), t = vert ? Math.max(b, e) - Math.min(y0, y1) : Math.max(a, c) - Math.min(x0, x1);
          out.push(kind === "win" ? { a: s, b: t, y0: .9, y1: h - .25, glass: true } : { a: s, b: t, y0: 0, y1: 2.1 });
        });
        add(P.win, "win"); add(P.door, "door"); return out;
      };
      // izquierda x=0 (de abajo arriba para medir desde y menor: usamos de arriba a abajo)
      wall(0, 0, 0, Y, h, -1, 0, ops(0, 0, 0, Y));
      wall(X, top, X, Y, h, 1, 0, ops(X, top, X, Y).map(o => ({ ...o, a: o.a, b: o.b })));
      wall(0, 0, X, top, h, 0, -1, ops(0, 0, X, top ? 99999 : 0).filter(() => !top));
      wall(0, Y, X, Y, h, 0, 1, ops(0, Y, X, Y));
      if (P.screen) parsePath(P.screen).forEach(([a, b, c, e]) => { const L = Math.hypot(c - a, e - b) * M, m = new THREE.Mesh(boxG(L, 1.25, .05), MAT.screen); m.position.set((a + c) / 2 * M, 1.7, (b + e) / 2 * M); m.rotation.y = -Math.atan2(e - b, c - a); shell.add(m); });
      if (room === "s3") for (const [ax, ay, w, hh] of [[263, Y - 36, 105, 30], [X - 36, 118, 30, 105]]) box(shell, ax, ax + w, ay, ay + hh, .35, MAT.grey, 2.6);
      info = { x0: 0, x1: X, y0: 0, y1: Y, h }; return;
    }
    // Terra 1/2/3 (y 0..1520)
    const b = A.bounds(room), W = b.x1 - b.x0, H = A.H, h = 4.3;
    floor(W, H, b.x0, 0);
    const win = [[130, 560], [690, 830], [960, 1390]].map(([a, c]) => ({ a, b: c, y0: .9, y1: 3.6, glass: true }));
    wall(b.x0, 0, b.x0, H, h, -1, 0, b.x0 === 0 ? win : []);
    const hasStage = room.includes("1");
    wall(b.x1, 0, b.x1, H, h, 1, 0, hasStage ? [{ a: 154, b: 250, y0: 0, y1: 2.4 }, { a: 360, b: 1160, y0: 0, y1: h }] : []);
    const doors = A.DOORS.filter(([x, w]) => x >= b.x0 && x + w <= b.x1).map(([x, w]) => ({ a: x - b.x0, b: x - b.x0 + w, y0: 0, y1: 2.6 }));
    wall(b.x0, 0, b.x1, 0, h, 0, -1, doors); wall(b.x0, H, b.x1, H, h, 0, 1, doors);
    if (hasStage) {
      box(shell, 2450, 2880, 360, 1160, .8, MAT.stage, 0);
      box(shell, 2450, 2880, 340, 360, h, MAT.wall); box(shell, 2450, 2880, 1160, 1180, h, MAT.wall); box(shell, 2860, 2880, 360, 1160, h, MAT.wall);
      box(shell, 2418, 2424, 480, 1040, 2.4, MAT.screen, 1.3, false);
    }
    // galerías: suelo exterior para dar contexto
    const g1 = new THREE.Mesh(new THREE.PlaneGeometry(W * M, 1.4), std(0xdde5e2)); g1.rotation.x = -Math.PI / 2; g1.position.set((b.x0 + W / 2) * M, .001, -.7); shell.add(g1);
    const g2 = g1.clone(); g2.position.z = H * M + .7; shell.add(g2);
    info = { x0: b.x0, x1: b.x1 + (hasStage ? 430 : 0), y0: 0, y1: H, h };
  }

  /* ---------- mobiliario ---------- */
  const seatG = G("seat", () => new THREE.BoxGeometry(.42, .045, .4).translate(0, .45, 0));
  const backG = G("back", () => new THREE.BoxGeometry(.42, .34, .03).translate(0, .65, -.205));
  const legGs = [[-.17, -.16], [.17, -.16], [-.17, .16], [.17, .16]].map(([x, z], i) => G("leg" + i, () => new THREE.BoxGeometry(.03, .45, .03).translate(x, .225, z)));
  const tmp = new THREE.Object3D(), tmp2 = new THREE.Object3D();

  function buildItems() {
    clear(dyn);
    const A = window.App, items = A.items, white = A.chairPlan();
    const chairs = [], plates = [];
    const R = it => { tmp.position.set(it.x * M, 0, it.y * M); tmp.rotation.set(0, -rad(it.rot || 0), 0); tmp.scale.set(1, 1, 1); tmp.updateMatrix(); return tmp.matrix.clone(); };
    const put = (g, m) => { g.add(m); m.castShadow = true; m.receiveShadow = true; return m; };
    items.forEach((it, i) => {
      const g = new THREE.Group(); g.position.set(it.x * M, 0, it.y * M); g.rotation.y = -rad(it.rot || 0); dyn.add(g);
      const w = (it.w || 0) * M, d = (it.h || 0) * M;
      switch (it.type) {
        case "r180": case "r200": {
          const r = it.type === "r200" ? 1 : .9;
          put(g, new THREE.Mesh(cylG(r * .96, .72), MAT.cloth)).position.y = .36;
          put(g, new THREE.Mesh(cylG(r, .03), MAT.cloth)).position.y = .735;
          const hem = put(g, new THREE.Mesh(cylG(r * .98, .05), MAT.cloth)); hem.position.y = .025;
          put(g, new THREE.Mesh(cylG(.1, .22, 14), std(0x8fa97c))).position.y = .87;
          const cd = new THREE.Mesh(cylG(.018, .1, 8), MAT.candle); cd.position.y = .79; g.add(cd);
          const pool = new THREE.Mesh(G(`pool${r}`, () => new THREE.CircleGeometry(r * 1.75, 36)), MAT.pool); pool.rotation.x = -Math.PI / 2; pool.position.y = .006; pool.renderOrder = 2; g.add(pool);
          it.seats.forEach(s => { const L = Math.hypot(s.x, s.y) || 1, k = (r * 100 - 24) / L; plates.push({ m: R(it).multiply(new THREE.Matrix4().makeTranslation(s.x * k * M, .745, s.y * k * M)) }); });
          break;
        }
        case "cocktail": { put(g, new THREE.Mesh(cylG(.45, .03), MAT.cloth)).position.y = 1.1; put(g, new THREE.Mesh(cylG(.04, 1.08, 10), MAT.leg)).position.y = .54; put(g, new THREE.Mesh(cylG(.28, .03), MAT.leg)).position.y = .02; break; }
        case "board": { put(g, new THREE.Mesh(boxG(1.8, .03, .45), MAT.cloth)).position.y = .735; put(g, new THREE.Mesh(boxG(1.76, .72, .41), MAT.cloth)).position.y = .36; break; }
        case "gueridon": { put(g, new THREE.Mesh(boxG(.6, .9, .6), MAT.cloth)).position.y = .45; break; }
        case "bar": case "drink": case "dj": case "tech": case "buffet": {
          const hh = { bar: 1.1, drink: 1.0, dj: .95, tech: .75, buffet: .9 }[it.type], mat = it.type === "buffet" ? MAT.buffet : MAT.dark;
          put(g, new THREE.Mesh(boxG(w, hh, d), mat)).position.y = hh / 2;
          put(g, new THREE.Mesh(boxG(w + .06, .04, d + .06), MAT.wood)).position.y = hh + .02; break;
        }
        case "screen": put(g, new THREE.Mesh(boxG(w, 1.6, d), MAT.grey)).position.y = .8; break;
        case "dance": put(g, new THREE.Mesh(boxG(w, .04, d), MAT.parquet)).position.y = .02; break;
        case "stage": put(g, new THREE.Mesh(boxG(w, .4, d), MAT.stage)).position.y = .2; break;
        case "tv": { const L = Math.max(w, d), alongX = w >= d; const grp = new THREE.Group(); grp.rotation.y = alongX ? 0 : Math.PI / 2; g.add(grp);
          const scr = new THREE.Mesh(boxG(Math.max(L, .9), .6, .05), MAT.tv); scr.position.y = 1.55; scr.castShadow = true; grp.add(scr);
          const pole = new THREE.Mesh(cylG(.03, 1.25, 8), MAT.leg); pole.position.y = .62; grp.add(pole);
          const base = new THREE.Mesh(boxG(.7, .04, .45), MAT.leg); base.position.y = .02; grp.add(base); break; }
        default: break;
      }
      const mi = R(it);
      it.seats.forEach((s, k) => {
        const wh = white[i][k];
        tmp2.position.set(s.x * M, 0, s.y * M); tmp2.rotation.set(0, -rad(s.a), 0); tmp2.scale.set(wh ? .82 : 1, 1, wh ? .8 : 1); tmp2.updateMatrix();
        chairs.push({ m: mi.clone().multiply(tmp2.matrix), wh });
      });
    });
    if (plates.length) {
      const mk = (geo, mat, dy) => { const im = new THREE.InstancedMesh(geo, mat, plates.length); plates.forEach((p, k) => { const m = p.m.clone(); if (dy) m.multiply(new THREE.Matrix4().makeTranslation(0, dy, 0)); im.setMatrixAt(k, m); }); im.castShadow = true; im.receiveShadow = true; dyn.add(im); };
      mk(G("plate", () => new THREE.CylinderGeometry(.13, .11, .012, 28)), MAT.plate, 0); mk(G("rim", () => new THREE.TorusGeometry(.12, .006, 6, 28).rotateX(Math.PI / 2)), MAT.rim, .007);
    }
    for (const wh of [false, true]) {
      const list = chairs.filter(c => c.wh === wh); if (!list.length) continue;
      const mk = (geo, mat) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((c, k) => im.setMatrixAt(k, c.m)); im.castShadow = true; im.receiveShadow = true; dyn.add(im); };
      mk(seatG, wh ? MAT.chairW : MAT.chairG); mk(backG, wh ? MAT.backW : MAT.chairG); legGs.forEach(lg => mk(lg, MAT.leg));
    }
  }

  /* ---------- cámara ---------- */
  function preset(kind) {
    if (!info) return;
    const w = (info.x1 - info.x0) * M, d = (info.y1 - info.y0) * M, cx = (info.x0 + info.x1) / 2 * M, cz = (info.y0 + info.y1) / 2 * M, span = Math.max(w, d);
    controls.target.set(cx, .9, cz);
    const nar = Math.pow(Math.min(2.4, Math.max(1, 1 / camera.aspect)), .85);
    if (kind === "top") camera.position.set(cx, (span * 1.25 + 4) * nar, cz + .01);
    else if (kind === "eye") { camera.position.set(info.x1 * M - 1.4, 1.65, info.y1 * M - 1.4); controls.target.set(cx, 1.3, cz); }
    else camera.position.set(cx - span * .25 * nar, (span * .6 + 3) * nar, cz + span * .68 * nar);
    camera.near = .1; camera.updateProjectionMatrix(); controls.update();
    sun.position.set(cx - span * .3, span * 1.1 + 6, cz + span * .5); sun.target.position.set(cx, 0, cz);
    const c = sun.shadow.camera, e = span * .85 + 3; c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = 1; c.far = span * 3 + 20; c.updateProjectionMatrix();
    draw();
  }
  function resize() {
    const w = holder.clientWidth, h = holder.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(() => { resize(); draw(); }).observe(holder);

  function draw() {
    for (const w of walls) w.m.visible = ((camera.position.x - w.cx) * w.nx + (camera.position.z - w.cz) * w.ny) < 0;
    renderer.render(scene, camera);
  }
  function loop() { if (!active) return; controls.update(); draw(); raf = requestAnimationFrame(loop); }

  return {
    draw, preset,
    sync() {
      const room = window.App.S.room;
      if (room !== lastRoom) { buildShell(room); lastRoom = room; resize(); buildItems(); preset("persp"); } else buildItems();
      draw();
    },
    start() { if (active) return; active = true; resize(); this.sync(); loop(); },
    stop() { active = false; cancelAnimationFrame(raf); },
    renderer, camera, controls
  };
}
