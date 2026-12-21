/* Smart IT Command Hub: the robot stands in a neon stage, six holo screens orbit its head (one per section),
   and navigating spins the ring so the chosen screen flies forward into the main panel.
   Loaded as a module after script.js. If WebGL or the model fails, the page keeps the original 2D layout. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { SFX } from './sfx.js?v=4';

const C = { navy: 0x030916, deep: 0x07152f, mid: 0x142b50, blue: 0x176bce, royal: 0x2456a6, cyan: 0x00d5ff, ice: 0xb9e8ff };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = THREE.MathUtils.lerp, D2R = THREE.MathUtils.degToRad, clamp = THREE.MathUtils.clamp;
const EYES = { Think: 'THINKING', Success: 'HAPPY', Celebrate: 'HAPPY', Error: 'ERROR' };
const ONE_SHOT = new Set(['Wave', 'Explain', 'Success', 'Error', 'Celebrate']);
const ROUTES = ['dashboard', 'create', 'tickets', 'knowledge', 'cognitive', 'settings'];
const SCREENS = {
  dashboard: { n: '01', title: 'Command Center', icon: 'dashboard' },
  create: { n: '02', title: 'New Report', icon: 'plus' },
  tickets: { n: '03', title: 'Ticket Log', icon: 'ticket' },
  knowledge: { n: '04', title: 'Knowledge', icon: 'book' },
  cognitive: { n: '05', title: 'Cognitive Lab', icon: 'brain' },
  settings: { n: '06', title: 'Profile', icon: 'settings' },
};
const BG_ROT = +(new URLSearchParams(location.search).get('bgrot') ?? -Math.PI / 2);
const PAGE_STATE = { create: 'Listen', cognitive: 'Think' };

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
const bootBar = () => document.getElementById('bootBar'), bootLog = () => document.getElementById('bootLog');
function bootStep(pct, text) { const b = bootBar(), l = bootLog(); if (b) b.style.width = `${pct}%`; if (l && text) l.innerHTML = `<b>&gt;</b> ${text}`; }
function bootDone() { bootStep(100, 'Online'); setTimeout(() => document.getElementById('boot')?.classList.add('done'), 250); }
const setRoute = () => { document.body.dataset.route = location.hash.replace(/^#\/?/, '').split('?')[0] || 'dashboard'; };
setRoute(); addEventListener('hashchange', setRoute);

/* draws one of the page's own <symbol> icons onto a 2D canvas (paths, rects and circles) */
function drawIcon(g, id, x, y, size) {
  const sym = document.getElementById(`i-${id}`); if (!sym) return;
  g.save(); g.translate(x, y); g.scale(size / 24, size / 24);
  for (const el of sym.children) {
    if (el.tagName === 'path') g.stroke(new Path2D(el.getAttribute('d')));
    else if (el.tagName === 'circle') { g.beginPath(); g.arc(+el.getAttribute('cx'), +el.getAttribute('cy'), +el.getAttribute('r'), 0, Math.PI * 2); g.stroke(); }
    else if (el.tagName === 'rect') { g.beginPath(); g.roundRect(+el.getAttribute('x'), +el.getAttribute('y'), +el.getAttribute('width'), +el.getAttribute('height'), +(el.getAttribute('rx') || 0)); g.stroke(); }
  }
  g.restore();
}

async function boot() {
  if (!webglOK()) { bootDone(); return; }
  bootStep(8, 'Starting render engine');
  const canvas = document.createElement('canvas');
  canvas.id = 'world'; canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !new URLSearchParams(location.search).has('noaa'), powerPreference: 'high-performance' });
  let quality = 0.9; renderer.setPixelRatio(quality);   // 0.9 keeps the robot sharp and leaves room for the glass UI on integrated GPUs
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); renderer.setAnimationLoop(null); canvas.remove(); document.body.classList.remove('bot3d'); });

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 200);

  /* ---------- lights ---------- */
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(-2.6, 2.4, 3.4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x3d8bff, 3.4); rim.position.set(2.6, 2.4, -2.4); scene.add(rim);
  const rim2 = new THREE.DirectionalLight(0x2f6dff, 3.0); rim2.position.set(-2.8, 1.8, -2.0); scene.add(rim2);
  scene.add(new THREE.HemisphereLight(0x9fc8ff, 0x1d5fd6, 0.75));   // blue ground colour: the console's light on the robot's underside

  /* ---------- neon stage ---------- */
  const env = new THREE.Group(); scene.add(env);
  // background: the server hall, rendered in Blender from this exact camera (plate) plus a 360 map from the robot (reflections)
  const LIFT = 0.05;                                  // the robot stands inside the console on this floor
  const DESK = LIFT + 1.15;                           // console top: the robot's hands rest here
  const CAM0 = { pos: new THREE.Vector3(0, 1.89, 4.1), look: new THREE.Vector3(0, 1.24, 0), fov: 30 };
  scene.background = new THREE.Color(0x02060f);
  const [plateTex, envTex] = await Promise.all(['assets/env/plate.webp', 'assets/env/envmap.webp'].map((u) => new THREE.TextureLoader().loadAsync(u)));
  plateTex.colorSpace = envTex.colorSpace = THREE.SRGBColorSpace; plateTex.anisotropy = 4;
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pmrem.fromEquirectangular(envTex).texture; scene.environmentIntensity = 1.0;
  const plateRig = new THREE.Object3D(); plateRig.position.copy(CAM0.pos); plateRig.lookAt(CAM0.look); scene.add(plateRig);
  { const D = 14, hh = D * Math.tan(D2R(15)) * 1.3;   // the plate was rendered 1.3x wider than the view, so the camera can drift and turn
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(hh * 2 * 2.081, hh * 2), new THREE.MeshBasicMaterial({ map: plateTex, depthWrite: false, toneMapped: false, fog: false }));
    plate.position.z = D; plate.rotation.y = Math.PI; plate.renderOrder = -10; plateRig.add(plate); }   // Object3D.lookAt aims +Z at the target
  // round command console (like the reference): stepped tiers with light bands, a desk ring at hip height, the robot inside it
  const podium = new THREE.Group(); env.add(podium);
  const metal = new THREE.MeshPhysicalMaterial({ color: 0x14284a, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x030b1e, envMapIntensity: 1.4 });
  const glowM = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const podGlow = [], comets = [], climbers = [];
  const holo = (() => {
    const W = 320, H = 200, kinds = {}, rnd = (a, b) => a + Math.random() * (b - a);
    const mk = (draw) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });   // CPU canvas: uploads without a GPU readback stall
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; return { g, tex, draw, st: {} }; };
    const frame = (g, t, accent) => { g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(90,180,255,.55)'; g.lineWidth = 2; g.strokeRect(4, 4, W - 8, H - 8);
      g.fillStyle = accent; g.fillRect(4, 4, 46, 4); const y = ((t * 0.25) % 1) * H; const sg = g.createLinearGradient(0, y - 30, 0, y); sg.addColorStop(0, 'rgba(120,200,255,0)'); sg.addColorStop(1, 'rgba(120,200,255,.22)'); g.fillStyle = sg; g.fillRect(6, y - 30, W - 12, 30); };
    kinds.line = mk((g, t, st) => { frame(g, t, '#2fe0ff'); st.a ??= Array.from({ length: 40 }, () => rnd(0.3, 0.7)); st.b ??= Array.from({ length: 40 }, () => rnd(0.2, 0.5));
      if ((st.k = (st.k || 0) + 1) % 3 === 0) { st.a.shift(); st.a.push(Math.min(0.92, Math.max(0.1, st.a.at(-1) + rnd(-0.12, 0.12)))); st.b.shift(); st.b.push(Math.min(0.9, Math.max(0.08, st.b.at(-1) + rnd(-0.1, 0.1)))); }
      for (const [arr, col] of [[st.b, 'rgba(255,154,60,.9)'], [st.a, 'rgba(70,210,255,1)']]) { g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); arr.forEach((v, i) => { const x = 14 + i * (W - 28) / 39, y = H - 16 - v * (H - 40); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }
      g.fillStyle = '#fff'; g.beginPath(); g.arc(W - 14, H - 16 - st.a.at(-1) * (H - 40), 5, 0, 7); g.fill(); });
    kinds.bars = mk((g, t, st) => { frame(g, t, '#22e39b'); st.h ??= Array.from({ length: 12 }, () => rnd(0.2, 0.9)); st.tg ??= st.h.slice();
      if (Math.random() < 0.12) st.tg = st.tg.map(() => rnd(0.15, 0.95));
      st.h = st.h.map((v, i) => v + (st.tg[i] - v) * 0.12);
      st.h.forEach((v, i) => { const x = 18 + i * 24, h = v * (H - 44); const gr = g.createLinearGradient(0, H - 14 - h, 0, H - 14); gr.addColorStop(0, i % 4 === 3 ? 'rgba(34,227,155,1)' : 'rgba(90,200,255,1)'); gr.addColorStop(1, 'rgba(30,90,255,.3)'); g.fillStyle = gr; g.fillRect(x, H - 14 - h, 15, h); }); });
    kinds.code = mk((g, t, st) => { frame(g, t, '#4aa8ff'); st.l ??= Array.from({ length: 11 }, () => ''); if ((st.k = (st.k || 0) + 1) % 2 === 0) { st.l.shift(); st.l.push(Array.from({ length: 4 + (Math.random() * 4 | 0) }, () => (Math.random() * 65535 | 0).toString(16).padStart(4, '0')).join(' ')); }
      g.font = '600 15px Consolas, monospace'; st.l.forEach((s, i) => { g.fillStyle = i === 10 ? 'rgba(255,255,255,1)' : `rgba(110,200,255,${0.35 + i * 0.06})`; g.fillText(s, 16, 26 + i * 16); }); });
    kinds.radar = mk((g, t, st) => { frame(g, t, '#ff9a3c'); const cx = W / 2, cy = H / 2 + 4, r = 78; g.strokeStyle = 'rgba(90,180,255,.5)'; g.lineWidth = 1.5;
      for (const k of [1, 0.66, 0.33]) { g.beginPath(); g.arc(cx, cy, r * k, 0, 7); g.stroke(); }
      const a = t * 1.6; const sw = g.createConicGradient ? g.createConicGradient(a - 0.9, cx, cy) : null;
      if (sw) { sw.addColorStop(0, 'rgba(60,200,255,0)'); sw.addColorStop(0.14, 'rgba(60,200,255,.55)'); sw.addColorStop(0.15, 'rgba(60,200,255,0)'); g.fillStyle = sw; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
      st.p ??= Array.from({ length: 5 }, () => [rnd(0, 6.28), rnd(0.2, 0.95)]);
      st.p.forEach(([pa, pr]) => { const d = ((a - pa) % 6.283 + 6.283) % 6.283; g.fillStyle = `rgba(255,170,80,${Math.max(0, 1 - d / 3)})`; g.beginPath(); g.arc(cx + Math.cos(pa) * r * pr, cy + Math.sin(pa) * r * pr, 5, 0, 7); g.fill(); }); });
    kinds.mix = mk((g, t, st) => { frame(g, t, '#2fe0ff'); const v = 0.62 + Math.sin(t * 0.7) * 0.18; const cx = 78, cy = H / 2 + 6;
      g.lineWidth = 14; g.strokeStyle = 'rgba(40,90,180,.6)'; g.beginPath(); g.arc(cx, cy, 52, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(70,210,255,1)'; g.beginPath(); g.arc(cx, cy, 52, -1.57, -1.57 + v * 6.283); g.stroke();
      g.fillStyle = '#fff'; g.font = '700 26px Segoe UI, sans-serif'; g.textAlign = 'center'; g.fillText(`${Math.round(v * 100)}%`, cx, cy + 9); g.textAlign = 'left';
      for (let i = 0; i < 5; i++) { const w = 90 * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.5 + i * 1.3))); g.fillStyle = 'rgba(40,90,180,.5)'; g.fillRect(160, 44 + i * 26, 140, 10); g.fillStyle = i === 2 ? 'rgba(255,154,60,1)' : 'rgba(90,200,255,1)'; g.fillRect(160, 44 + i * 26, w + 50, 10); } });
    const planes = [];
    const add = (k, x, y, z, w, o = 0.85) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.625), new THREE.MeshBasicMaterial({ map: kinds[k].tex, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      m.position.set(x, y, z); m.rotation.y = Math.atan2(-x, CAM0.pos.z - z); m.renderOrder = -5; scene.add(m); planes.push(m); return m; };
    // the hall's displays (Blender x, y, z, width -> three x, z, -y)
    for (const [x, y, z, w, k] of [[-3.4, 5.2, 2.3, 2.2, 'mix'], [-4.6, 7.4, 1.25, 2.0, 'bars'], [-2.7, 8.6, 3.5, 1.6, 'line'], [-5.9, 10, 3.0, 2.4, 'code'], [3.6, 5.6, 2.7, 1.6, 'radar'], [4.8, 8.6, 1.5, 1.8, 'line'], [6.2, 12, 3.4, 2.0, 'bars']]) add(k, x, z, -y, w, z > 2 ? 0.45 : 0.7);
    // two nearer screens flanking the robot, floating in the portal
    const near = [add('line', -1.45, 1.85, -1.5, 0.8, 0.95), add('bars', 1.45, 1.85, -1.5, 0.8, 0.95)];
    let last = 0, turn = 0; const order = Object.values(kinds);
    return { near, tick(t, now) { if (now - last < 30) return; last = now; const K = order[turn++ % order.length]; K.draw(K.g, t, K.st); K.tex.needsUpdate = true; } };   // one screen per tick, each ~6 fps
  })();
  ((rings) => rings.forEach(([y, R, z], i) => {
    for (const k of [0, 1]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(R - 0.02, 0.022, 6, 48, 0.5 + 0.2 * k), glowM(k ? 0x9fe1ff : 0xffffff, 0.9));
      arc.position.set(0, z, -(y - 0.06)); arc.rotation.z = k * Math.PI + i; arc.userData.sp = (i % 2 ? -1 : 1) * (0.5 - i * 0.06) * (k ? 0.7 : 1); arc.renderOrder = -5;
      scene.add(arc); comets.push(arc);
    }
  }))([[2.0, 1.0, 1.62], [3.2, 1.46, 1.57], [4.6, 1.95, 1.51], [6.4, 2.55, 1.43]]);
  {
    const c = document.createElement('canvas'); c.width = 8; c.height = 128; const g = c.getContext('2d');
    const lg = g.createLinearGradient(0, 0, 0, 128); lg.addColorStop(0, 'rgba(160,225,255,0)'); lg.addColorStop(0.75, 'rgba(200,240,255,.9)'); lg.addColorStop(0.9, 'rgba(255,255,255,1)'); lg.addColorStop(1, 'rgba(160,225,255,0)');
    g.fillStyle = lg; g.fillRect(0, 0, 8, 128);
    const tex = new THREE.CanvasTexture(c), geo = new THREE.PlaneGeometry(0.16, 1.1);
    [[1.75, 6.0], [2.6, 8.6], [3.6, 11.5]].forEach(([x, y], i) => [-1, 1].forEach((sx) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      m.position.set(sx * x, 0, -(y - 0.24)); m.userData.ph = i * 0.37 + (sx > 0 ? 0.5 : 0); m.userData.sp = 0.16 + i * 0.03; m.renderOrder = -5;
      scene.add(m); climbers.push(m);
    }));
  }
  /* ---------- stage: a raised glossy dais the console stands on, so its light reflects on a floor in view ---------- */
  const STAGE = DESK - 0.5;                            // the console is 0.5 m tall, like the reference
  const canvasTex = (size, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.translate(size / 2, size / 2); draw(g, size / 2); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const decal = (tex, size, y, o, parent = podium) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; parent.add(m); return m; };
  const envCube = new THREE.WebGLCubeRenderTarget(512).fromEquirectangularTexture(renderer, envTex);
  const floorMat = new THREE.MeshBasicMaterial({ color: 0x0a1a36, envMap: envCube.texture, reflectivity: 0.42, combine: THREE.MixOperation, depthWrite: false });
  const dais = new THREE.Mesh(new THREE.CircleGeometry(2.7, 160), floorMat); dais.rotation.x = -Math.PI / 2; dais.position.y = STAGE; dais.renderOrder = -9; podium.add(dais);
  const daisSide = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.72, STAGE, 160, 1, true), new THREE.MeshStandardMaterial({ color: 0x040a16, metalness: 0.8, roughness: 0.3 }));
  daisSide.position.y = STAGE / 2; daisSide.renderOrder = -9; podium.add(daisSide);
  // floor decals: a pool of blue light around the console, fine engraved circles, a light strip and the dais rim
  const floorLight = decal(canvasTex(1024, (g, r) => { const rg = g.createRadialGradient(0, 0, r * 0.24, 0, 0, r * 0.8); rg.addColorStop(0, 'rgba(40,140,255,.55)'); rg.addColorStop(0.35, 'rgba(30,110,255,.28)'); rg.addColorStop(1, 'rgba(10,40,120,0)'); g.fillStyle = rg; g.fillRect(-r, -r, 2 * r, 2 * r); for (let i = 0; i < 9; i++) { const rr = r * (0.42 + i * 0.065); g.strokeStyle = `rgba(110,190,255,${0.22 - i * 0.018})`; g.lineWidth = i % 3 ? 1.5 : 3; g.setLineDash(i % 2 ? [] : [r * 0.04, r * 0.015]); g.beginPath(); g.arc(0, 0, rr, 0, Math.PI * 2); g.stroke(); } }), 5.2, STAGE + 0.002, 1);
  const floorStrip = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.012, 6, 220), glowM(0x6cc4ff, 0.9)); floorStrip.rotation.x = Math.PI / 2; floorStrip.position.y = STAGE + 0.004; podium.add(floorStrip); podGlow.push(floorStrip);
  const rimLight = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.016, 6, 260), glowM(0x2f8cff, 0.9)); rimLight.rotation.x = Math.PI / 2; rimLight.position.y = STAGE + 0.002; podium.add(rimLight);

  /* ---------- the console: three low tiers, one bright ring on top, dim seams below ---------- */
  // console shell: unlit lacquer (dark base + mirror reflection of the hall), cheap enough for its large screen area
  const consoleMat = new THREE.MeshBasicMaterial({ color: 0x0c1e3e, envMap: envCube.texture, reflectivity: 0.5, combine: THREE.MixOperation }), seamMat = new THREE.MeshBasicMaterial({ color: 0x081630, envMap: envCube.texture, reflectivity: 0.6, combine: THREE.MixOperation });
  const T = [[0.705, 0.712, DESK - 0.1, DESK], [0.8, 0.81, DESK - 0.27, DESK - 0.12], [0.9, 0.97, STAGE, DESK - 0.29]];   // [rTop, rBottom, yBottom, yTop]
  T.forEach(([rt, rb, y0, y1], i) => {
    const side = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, y1 - y0, 160, 1, true), i === 1 ? seamMat : consoleMat); side.position.y = (y0 + y1) / 2; podium.add(side);
    if (i) { const prev = T[i - 1]; const step = new THREE.Mesh(new THREE.RingGeometry(prev[1] - 0.004, rt, 160, 1), consoleMat); step.rotation.x = -Math.PI / 2; step.position.y = y1; podium.add(step); }
    if (i < 2) { const gap = new THREE.Mesh(new THREE.CylinderGeometry(rt - 0.02, rt - 0.02, 0.02, 160, 1, true), new THREE.MeshBasicMaterial({ color: 0x010309 })); gap.position.y = y0 - 0.01; podium.add(gap); }
  });
  const deskTop = new THREE.Mesh(new THREE.RingGeometry(0.27, 0.706, 160, 1), metal); deskTop.rotation.x = -Math.PI / 2; deskTop.position.y = DESK; podium.add(deskTop);
  const deskWell = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, DESK - STAGE, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0x01040a, side: THREE.BackSide })); deskWell.position.y = (DESK + STAGE) / 2; podium.add(deskWell);
  // the ring: one bright light on the desk edge (with a soft bloom band), dim seams on the lower tiers, a contact line on the floor
  for (const [y, r, t, c, o] of [[DESK - 0.004, 0.709, 0.012, 0xa8e2ff, 1], [DESK - 0.12, 0.804, 0.006, 0x2f7bff, 0.55], [DESK - 0.29, 0.904, 0.006, 0x2f7bff, 0.45], [STAGE + 0.006, 0.972, 0.01, 0x4aa8ff, 0.95]]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 240), glowM(c, o)); band.rotation.x = Math.PI / 2; band.position.y = y; band.userData.o = o; podium.add(band); podGlow.push(band);
  }
  const bloomBand = decal(canvasTex(512, (g, r) => { const rg = g.createRadialGradient(0, 0, r * 0.62, 0, 0, r); rg.addColorStop(0, 'rgba(60,160,255,0)'); rg.addColorStop(0.36, 'rgba(120,205,255,.85)'); rg.addColorStop(0.5, 'rgba(60,150,255,.35)'); rg.addColorStop(1, 'rgba(30,100,255,0)'); g.fillStyle = rg; g.fillRect(-r, -r, 2 * r, 2 * r); }), 1.92, DESK + 0.003, 0.75);
  decal(canvasTex(512, (g, r) => { for (const [rr, a, w] of [[0.62, 0.35, 2], [0.7, 0.18, 1.5], [0.78, 0.5, 3], [0.86, 0.22, 1.5]]) { g.strokeStyle = `rgba(120,200,255,${a})`; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r * rr, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = 'rgba(120,200,255,.5)'; g.lineWidth = 3; for (let i = 0; i < 36; i++) { const a0 = i * Math.PI / 18; g.beginPath(); g.moveTo(Math.cos(a0) * r * 0.9, Math.sin(a0) * r * 0.9); g.lineTo(Math.cos(a0) * r * 0.95, Math.sin(a0) * r * 0.95); g.stroke(); } }), 1.48, DESK + 0.002, 0.8);
  // a thin curtain of light rising off the ring (fades upward), and pools of light under the hands
  const curtainTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
    const lg = g.createLinearGradient(0, 64, 0, 0); lg.addColorStop(0, 'rgba(110,200,255,.9)'); lg.addColorStop(0.25, 'rgba(60,150,255,.35)'); lg.addColorStop(1, 'rgba(40,120,255,0)'); g.fillStyle = lg; g.fillRect(0, 0, 256, 64);
    g.globalCompositeOperation = 'destination-in'; for (let x = 0; x < 256; x += 2) { g.fillStyle = `rgba(0,0,0,${0.35 + 0.65 * Math.abs(Math.sin(x * 0.11) * Math.sin(x * 0.037))})`; g.fillRect(x, 0, 2, 64); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 6; return t; })();
  const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.709, 0.709, 0.2, 160, 1, true), new THREE.MeshBasicMaterial({ map: curtainTex, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  curtain.position.y = DESK + 0.1; podium.add(curtain);
  const poolTex = canvasTex(128, (g, r) => { const rg = g.createRadialGradient(0, 0, 0, 0, 0, r); rg.addColorStop(0, 'rgba(160,225,255,.9)'); rg.addColorStop(0.4, 'rgba(60,150,255,.35)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(-r, -r, 2 * r, 2 * r); });
  const handPools = [-1, 1].map((sx) => { const m = decal(poolTex, 0.42, DESK + 0.004, 0.8); m.position.x = sx * 0.25; m.position.z = 0.42; return m; });
  // reflections on the glossy dais: the lights mirrored below its surface (the dais writes no depth, the console still hides what is behind it)
  const mirror = new THREE.Group(); mirror.scale.y = -1; mirror.position.y = 2 * STAGE; podium.add(mirror);
  for (const [y, r, t, c, o] of [[DESK - 0.004, 0.709, 0.014, 0x6cc4ff, 0.3], [DESK - 0.12, 0.804, 0.008, 0x2f7bff, 0.22], [DESK - 0.29, 0.904, 0.008, 0x2f7bff, 0.22], [STAGE + 0.006, 0.972, 0.012, 0x4aa8ff, 0.5]]) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 200), glowM(c, o)); m.rotation.x = Math.PI / 2; m.position.y = y; mirror.add(m);
  }
  T.forEach(([rt, rb, y0, y1]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, y1 - y0, 96, 1, true), new THREE.MeshBasicMaterial({ color: 0x0a1c3a, transparent: true, opacity: 0.55, depthWrite: false })); m.position.y = (y0 + y1) / 2; mirror.add(m); });
  for (const [r, sp, c] of [[0.709, 0.55, 0xffffff], [0.709, -0.37, 0x9fe1ff]]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(r, 0.017, 6, 64, 0.6), glowM(c, 1)); arc.rotation.x = Math.PI / 2; arc.position.y = DESK - 0.004; arc.userData.sp = sp; podium.add(arc); comets.push(arc);
  }
  floorStrip.userData.o = 0.9;
  const floorRings = [];
  const floorGlow = floorLight;
  // light from the console up onto the forearms, chest and chin
  // big halo behind the head and shoulders with a bright crown arc, in front of the hall's portal
  const halo = new THREE.Group(); halo.position.set(0, LIFT + 1.52, -0.55); env.add(halo);
  const ringTexOf = (w, col = '110,185,255') => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    g.translate(256, 256); for (const [lw, a] of [[60, 0.05], [34, 0.12], [16, 0.32], [w, 1]]) { g.strokeStyle = `rgba(${col},${a})`; g.lineWidth = lw; g.beginPath(); g.arc(0, 0, 220, 0, Math.PI * 2); g.stroke(); }
    return new THREE.CanvasTexture(c); };
  const hm = (tex, size, o, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.position.z = z; halo.add(m); return m; };
  const haloMain = hm(ringTexOf(7), 2.2, 1, 0);
  const haloInner = hm(ringTexOf(2, '80,160,255'), 1.68, 0.6, 0.02);
  const dashTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.translate(256, 256);
    g.strokeStyle = 'rgba(40,170,255,.95)'; g.lineWidth = 5; for (let i = 0; i < 48; i++) { if (i % 6 === 5) continue; g.beginPath(); g.arc(0, 0, 236, i * Math.PI / 24, i * Math.PI / 24 + Math.PI / 30); g.stroke(); }
    return new THREE.CanvasTexture(c); })();
  const haloDash = hm(dashTex, 2.45, 0.7, -0.02);
  const crownTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.translate(256, 256);
    for (const [lw, a] of [[70, 0.06], [40, 0.14], [20, 0.35], [9, 1]]) { const gr = g.createLinearGradient(-230, 0, 230, 0); gr.addColorStop(0, 'rgba(150,210,255,0)'); gr.addColorStop(0.5, `rgba(170,220,255,${a})`); gr.addColorStop(1, 'rgba(150,210,255,0)');
      g.strokeStyle = gr; g.lineWidth = lw; g.beginPath(); g.arc(0, 0, 228, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
    return new THREE.CanvasTexture(c); })();
  const haloCrown = hm(crownTex, 2.75, 1, -0.04);
  // a soft pool of light and a contact shadow under the robot
  const radialTex = (stops) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, s]) => r.addColorStop(o, s)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(0,213,255,.28)'], [0.5, 'rgba(23,107,206,.1)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = LIFT + 0.003; pool.visible = false; env.add(pool);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = LIFT + 0.005; shadow.visible = false; env.add(shadow);
  const ringMat = new THREE.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const footRing = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.708, 160), ringMat); footRing.rotation.x = -Math.PI / 2; footRing.position.y = LIFT + 0.006; footRing.visible = false; env.add(footRing);
  const pulse = new THREE.Mesh(new THREE.RingGeometry(0.705, 0.718, 160), new THREE.MeshBasicMaterial({ color: 0x5fb4ff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  pulse.rotation.x = -Math.PI / 2; pulse.position.y = DESK + 0.004; env.add(pulse);
  // drifting motes
  const N = 260, pos = new Float32Array(N * 3), v = new THREE.Vector3();
  for (let i = 0; i < N; i++) { v.randomDirection().multiplyScalar(1.6 + Math.random() * 7); pos.set([v.x, Math.abs(v.y) * 0.7 + 0.1, v.z], i * 3); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(pg, new THREE.PointsMaterial({ color: C.ice, size: 0.014, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  env.add(motes);

  /* ---------- robot ---------- */
  const draco = new DRACOLoader().setDecoderPath('vendor/draco/');
  bootStep(18, 'Loading robot core');
  const STEPS = ['Loading robot core', 'Assembling chassis', 'Calibrating servos', 'Linking knowledge base'];
  const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync(`assets/robot/${new URLSearchParams(location.search).get('model') === 'v6' ? 'smartit_robot.glb' : 'smartit_robot_v7.glb'}`, (e) => {
    const k = e.total ? e.loaded / e.total : 0;
    bootStep(18 + k * 70, STEPS[Math.min(STEPS.length - 1, Math.floor(k * STEPS.length))]);
  });
  bootStep(92, 'Building the hub');
  const robot = gltf.scene; const root = new THREE.Group(); root.add(robot); root.position.y = LIFT; scene.add(root);
  const eyes = { base: [], THINKING: [], HAPPY: [], ERROR: [] };
  const bones = {}; const glowMats = new Set(); const emblemMeshes = [];
  robot.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (!o.isMesh) return;
    if (o.material.isMeshPhysicalMaterial && !/ceramic|navy_gloss|glass/.test(o.material.name)) { const sm = new THREE.MeshStandardMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(sm, o.material); sm.name = o.material.name; o.material = sm; }
    const m = o.material;
    m.roughness = Math.max(m.roughness ?? 0.5, m.metalness > 0.5 ? 0.16 : 0.08);
    if (m.isMeshPhysicalMaterial) { m.clearcoat = 1; m.clearcoatRoughness = 0.1; m.anisotropy = 0; m.sheen = 0; m.iridescence = 0; m.transmission = 0; m.envMapIntensity = 1.6; }
    if (/emblem/.test(m.name)) emblemMeshes.push(o);
    if (m.emissive && m.emissive.getHex() !== 0) { m.emissiveIntensity *= /eye|emblem/.test(m.name) ? 1.8 : 1.15; glowMats.add(m); m.userData.base = m.emissiveIntensity; }
    const e = o.name.match(/^EYE_(THINKING|HAPPY|ERROR)_/);
    if (e) { eyes[e[1]].push(o); o.visible = false; } else if (/^EYE_[LR]$/.test(o.name)) eyes.base.push(o);
  });
  // draw-call diet: the robot is ~215 rigid parts. Parts that share a material become one skinned mesh,
  // each part riding its own node as a "bone" (bone inverse = identity, geometry stays in part space),
  // so it renders exactly as before with ~14 draw calls instead of ~200. Eyes stay separate (they toggle).
  if (!new URLSearchParams(location.search).has('nomerge')) {
    const groups = new Map(), merged = new THREE.Group(); scene.add(merged);
    robot.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || /^EYE_/.test(o.name) || o.morphTargetInfluences) return;
      const k = o.material.name || o.material.uuid;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(o);
    });
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const names = new Set(); list.forEach((o) => Object.keys(o.geometry.attributes).forEach((n) => names.add(n)));
      const geos = list.map((o, i) => {
        const g = new THREE.BufferGeometry(), src = o.geometry, n0 = src.attributes.position.count;
        for (const n of names) {
          const a = src.attributes[n];
          if (a) g.setAttribute(n, a.isInterleavedBufferAttribute ? a.clone() : a);
          else { const ref = list.find((x) => x.geometry.attributes[n]).geometry.attributes[n]; g.setAttribute(n, new THREE.BufferAttribute(new ref.array.constructor(n0 * ref.itemSize), ref.itemSize, ref.normalized)); }
        }
        g.setIndex(src.index ? src.index : [...Array(n0).keys()]);
        const si = new Uint16Array(n0 * 4), sw = new Float32Array(n0 * 4);
        for (let v = 0; v < n0; v++) { si[v * 4] = i; sw[v * 4] = 1; }
        g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
        return g;
      });
      const geo = mergeGeometries(geos, false); if (!geo) continue;
      const sk = new THREE.SkinnedMesh(geo, list[0].material); sk.name = `merged_${list[0].material.name}`; sk.frustumCulled = false;
      merged.add(sk); sk.bind(new THREE.Skeleton(list, list.map(() => new THREE.Matrix4())), new THREE.Matrix4());
      list.forEach((o) => o.layers.set(1));   // originals keep animating as bones, but are no longer drawn
    }
  }
  {
    robot.updateMatrixWorld(true); const bb = new THREE.Box3(), cut = STAGE - LIFT + 0.02;
    robot.traverse((o) => { if (o.isMesh && bb.setFromObject(o).max.y - LIFT < cut) o.scale.setScalar(1e-4); });
  }
  const mixer = new THREE.AnimationMixer(robot);
  const actions = Object.fromEntries(gltf.animations.map((c) => [c.name, mixer.clipAction(c)]));
  for (const n of ONE_SHOT) if (actions[n]) { actions[n].setLoop(THREE.LoopOnce); actions[n].clampWhenFinished = true; }
  let loopState = 'Idle', current = null, eyeMode = null;
  function setEyes(mode) {
    eyeMode = mode;
    for (const k of ['THINKING', 'HAPPY', 'ERROR']) eyes[k].forEach((o) => (o.visible = k === mode));
    eyes.base.forEach((o) => (o.visible = !mode));
  }
  function play(name, fade = 0.45) {
    const a = actions[name]; if (!a) return;
    if (current === a && !ONE_SHOT.has(name)) return;
    a.reset(); a.enabled = true; a.setEffectiveWeight(1);
    if (current && current !== a) a.crossFadeFrom(current, fade, true);
    a.play(); current = a; setEyes(EYES[name] || null);
  }
  mixer.addEventListener('finished', (e) => { if (e.action === current) play(loopState, 0.5); });
  const asleep = () => document.body.classList.contains('signed-out');
  const Bot = {
    state(s) { if (asleep() && s !== 'Idle') s = 'Idle'; if (loopState === s) return; loopState = s; if (!current || !ONE_SHOT.has(current.getClip().name) || !current.isRunning()) play(s); },
    gesture(n) { if (!asleep()) play(n, 0.3); },
    get busy() { return current && ONE_SHOT.has(current.getClip().name) && current.isRunning(); },
  };
  window.SmartBot = Bot;
  const HEAD_Y = 1.62 + LIFT;

  /* ---------- the holo ring: six screens orbiting the head ---------- */
  const ring = new THREE.Group(); ring.position.set(0, HEAD_Y, 0); scene.add(ring);
  const R = 0.9, SW = 0.5, SH = 0.31, TW = 640, TH = 396;
  const screens = ROUTES.map((route, i) => {
    const c = document.createElement('canvas'); c.width = TW; c.height = TH;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), mat); mesh.userData.route = route; mesh.renderOrder = 2;
    ring.add(mesh);
    return { route, i, c, tex, mat, mesh, presence: 1, hover: 0, sig: '' };
  });
  function screenData(route) {
    const t = typeof tickets !== 'undefined' && Array.isArray(tickets) ? tickets : [];
    const by = (s) => t.filter((x) => x.status === s).length;
    switch (route) {
      case 'dashboard': return [['Total', t.length], ['Open', by('Open')], ['Resolved', by('Resolved')]];
      case 'create': return [['Avg. reply', '< 1 day'], ['Reasoner', 'Ready']];
      case 'tickets': return [['In progress', by('In Progress')], ['Open', by('Open')]];
      case 'knowledge': { const a = typeof articles !== 'undefined' && Array.isArray(articles) ? articles.length : 0; return [['Guides', a || '—'], ['Self-fix', 'Fast']]; }
      case 'cognitive': return [['Mode', 'Explainable'], ['Graph', 'Live']];
      default: { const n = typeof me !== 'undefined' && me ? me.name : 'Student'; return [['Signed in', n]]; }
    }
  }
  function paintScreen(s) {
    const data = screenData(s.route), sig = JSON.stringify(data) + s.hover.toFixed(1);
    if (sig === s.sig) return; s.sig = sig;
    const g = s.c.getContext('2d'), S = SCREENS[s.route], hv = s.hover;
    g.clearRect(0, 0, TW, TH);
    const bg = g.createLinearGradient(0, 0, TW, TH); bg.addColorStop(0, 'rgba(20,52,104,.9)'); bg.addColorStop(1, 'rgba(4,12,30,.92)');
    g.fillStyle = bg; g.beginPath(); g.roundRect(8, 8, TW - 16, TH - 16, 26); g.fill();
    // scanlines
    g.fillStyle = 'rgba(185,232,255,.035)'; for (let y = 12; y < TH - 12; y += 6) g.fillRect(12, y, TW - 24, 2);
    // neon edge
    g.shadowColor = '#00D5FF'; g.shadowBlur = 18 + hv * 14; g.strokeStyle = `rgba(0,213,255,${0.65 + hv * 0.35})`; g.lineWidth = 3;
    g.beginPath(); g.roundRect(8, 8, TW - 16, TH - 16, 26); g.stroke(); g.shadowBlur = 0;
    // corner brackets
    g.strokeStyle = '#B9E8FF'; g.lineWidth = 4;
    [[26, 26, 1, 1], [TW - 26, 26, -1, 1], [26, TH - 26, 1, -1], [TW - 26, TH - 26, -1, -1]].forEach(([x, y, sx, sy]) => { g.beginPath(); g.moveTo(x + 30 * sx, y); g.lineTo(x, y); g.lineTo(x, y + 30 * sy); g.stroke(); });
    // header
    g.fillStyle = '#00D5FF'; g.font = '600 22px "JetBrains Mono", Consolas, monospace'; g.fillText(`${S.n} //`, 44, 70);
    g.strokeStyle = '#00D5FF'; g.lineWidth = 1.8; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = '#00D5FF'; g.shadowBlur = 10;
    drawIcon(g, S.icon, TW - 104, 40, 56); g.shadowBlur = 0;
    g.fillStyle = '#FFFFFF'; g.font = '700 46px Sora, Inter, sans-serif'; g.fillText(S.title, 44, 132);
    g.fillStyle = 'rgba(0,213,255,.6)'; g.fillRect(44, 154, 90, 3);
    // live figures
    data.forEach(([label, val], k) => {
      const x = 44 + k * (data.length < 3 ? 280 : 190);
      g.fillStyle = '#9FB0C7'; g.font = '500 19px "JetBrains Mono", Consolas, monospace'; g.fillText(String(label).toUpperCase(), x, 220);
      g.fillStyle = '#F2F5FA'; g.font = `700 ${String(val).length > 6 ? 34 : 50}px Sora, Inter, sans-serif`; g.fillText(String(val), x, 284);
    });
    g.fillStyle = 'rgba(185,232,255,.5)'; g.font = '500 18px "JetBrains Mono", Consolas, monospace'; g.fillText(hv > 0.5 ? '> OPEN SCREEN' : '> CLICK TO OPEN', 44, TH - 48);
    s.tex.needsUpdate = true;
  }
  // ring angle: the active screen's slot sits at the front (angle 0), hidden because it is the big panel
  const routeOf = () => (document.body.classList.contains('signed-out') ? 'auth' : (location.hash.replace(/^#\/?/, '').split('?')[0] || 'dashboard'));
  const idxOf = (r) => Math.max(0, ROUTES.indexOf(r));
  let ringAngle = -idxOf(routeOf()) * (Math.PI * 2 / 6), ringTween = null, active = routeOf();
  function spinTo(route) {
    const target = -idxOf(route) * (Math.PI * 2 / 6);
    let d = target - ringAngle; d = Math.atan2(Math.sin(d), Math.cos(d));
    ringTween = { from: ringAngle, to: ringAngle + d, t0: performance.now(), ms: 1250 };
  }
  let ringShow = 0; // ring screens retired in the reference layout

  /* ---------- camera ---------- */
  const cam = { x: 0, y: CAM0.pos.y, z: CAM0.pos.z, lookY: CAM0.look.y, swing: 0 };
  let lastW = 0, lastH = 0;
  function layout() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    lastW = w; lastH = h; renderer.setSize(w, h, false);
    camera.aspect = w / h;
    measure(); offX = offT; applyView();
  }
  const ZM = 1.18, DYF = -0.012; let zm = ZM;   // zm eases from wider during the intro
  function applyView() {
    const w = lastW, h = lastH;
    camera.setViewOffset(w * zm, h * zm, offX + (zm - 1) * w / 2, (zm - 1) * h / 2 + DYF * h, w, h);
    camera.updateProjectionMatrix();
  }
  // where the robot should stand: the centre of .dash-center on the dashboard, otherwise right of the page panel
  let offX = 0, offT = 0, measureQueued = false;
  function measure() {
    const w = lastW || innerWidth, c = document.querySelector('.dash-center');
    if (c && routeOf() === 'dashboard') { let x = 0; for (let e = c; e; e = e.offsetParent) x += e.offsetLeft; const k = window.__fit || 1; offT = -((x + c.offsetWidth / 2) * k - w / 2); } // layout box, ignores entry transforms
    else offT = (w >= 1100 ? -0.27 : -0.06) * w;   // inner pages: the content column is wider, the robot stands further right
  }
  const queueMeasure = () => { if (measureQueued) return; measureQueued = true; requestAnimationFrame(() => { measureQueued = false; measure(); }); };
  let sizeDirty = false; new ResizeObserver(() => { sizeDirty = true; }).observe(canvas);
  layout(); addEventListener('resize', layout);
  new MutationObserver(queueMeasure).observe(document.getElementById('view') || document.body, { childList: true });
  addEventListener('hashchange', queueMeasure);

  /* ---------- pointer ---------- */
  const ptr = new THREE.Vector2(0, 0), look = new THREE.Vector2(0, 0), ndc = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 1.9, 12), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.95; root.add(hit);
  const UI = 'a, button, input, textarea, select, label, .panel, .card, .stat, dialog, .sidebar, .topbar, .popover, .toasts, .auth-card, .bot-radial, .view';
  const pick = (e) => {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
    const live = screens.filter((s) => s.presence > 0.6 && ringShow > 0.5).map((s) => s.mesh);
    const sh = ray.intersectObjects(live)[0];
    if (sh) return { screen: screens.find((s) => s.mesh === sh.object) };
    if (ray.intersectObject(hit).length) return { robot: true };
    return null;
  };
  let hovered = null;
  addEventListener('pointermove', (e) => {
    ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    const p = e.target.closest(UI) || asleep() ? null : pick(e);
    hovered = p?.screen || null;
    document.body.classList.toggle('bot-hover', !!p);
  }, { passive: true });
  document.addEventListener('click', (e) => {
    if (e.target.closest(UI) || asleep()) return;
    const p = pick(e); if (!p) return;
    if (p.screen) { location.hash = `#/${p.screen.route}`; return; }
    openRadial(e.clientX, e.clientY);
  });
  // keyboard: arrows walk around the ring
  addEventListener('keydown', (e) => {
    if (document.body.classList.contains('signed-out') || e.target.closest('input, textarea, select, [contenteditable], dialog')) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const i = idxOf(routeOf()), n = (i + (e.key === 'ArrowRight' ? 1 : 5)) % 6; location.hash = `#/${ROUTES[n]}`;
  });

  /* ---------- idea A: hovering a ticket projects it as a hologram above the console ---------- */
  const tholo = (() => {
    const W = 640, H = 400, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.4625), mat);
    const beamTex = (() => { const b = document.createElement('canvas'); b.width = 8; b.height = 128; const bg = b.getContext('2d'); const lg = bg.createLinearGradient(0, 0, 0, 128);
      lg.addColorStop(0, 'rgba(120,210,255,.0)'); lg.addColorStop(0.5, 'rgba(110,200,255,.35)'); lg.addColorStop(1, 'rgba(160,230,255,.9)'); bg.fillStyle = lg; bg.fillRect(0, 0, 8, 128); return new THREE.CanvasTexture(b); })();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.035, 0.14, 48, 1, true), new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.07, 32), new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    const grp = new THREE.Group(); grp.position.set(0, DESK, 0.56); scene.add(grp);
    // a dark glass backing keeps the projected text readable against the robot behind it
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.45), new THREE.MeshBasicMaterial({ color: 0x020a1e, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    back.position.z = -0.004; panel.add(back);
    panel.position.y = 0.36; beam.position.y = 0.07; spot.rotation.x = -Math.PI / 2; spot.position.y = 0.004; grp.add(panel, beam, spot);
    panel.rotation.x = -0.12; grp.visible = false;
    const TONE = { Open: '#3aa0ff', 'In Progress': '#ff9a3c', Resolved: '#22e39b', Closed: '#22e39b' };
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    function draw(t) {
      g.clearRect(0, 0, W, H);
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, 'rgba(40,120,255,.34)'); bg.addColorStop(1, 'rgba(20,70,200,.16)');
      rr(6, 6, W - 12, H - 12, 22); g.fillStyle = bg; g.fill(); g.strokeStyle = 'rgba(120,205,255,.95)'; g.lineWidth = 3; g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 5; for (const [x, y, dx, dy] of [[18, 18, 1, 1], [W - 18, H - 18, -1, -1]]) { g.beginPath(); g.moveTo(x, y + dy * 34); g.lineTo(x, y); g.lineTo(x + dx * 34, y); g.stroke(); }
      const tone = TONE[t.status] || '#9db4d6';
      g.font = '600 22px Consolas, monospace'; g.fillStyle = '#7fd8ff'; g.fillText(`TICKET // ${t.id}`, 36, 58);
      g.font = '700 22px Segoe UI, sans-serif'; const sw = g.measureText(t.status).width + 34; rr(W - 36 - sw, 32, sw, 38, 19); g.fillStyle = tone; g.globalAlpha = 0.28; g.fill(); g.globalAlpha = 1; g.strokeStyle = tone; g.lineWidth = 2.5; g.stroke();
      g.fillStyle = tone; g.fillText(t.status, W - 36 - sw + 17, 59);
      g.font = '700 34px Segoe UI, sans-serif'; g.fillStyle = '#ffffff';
      const words = String(t.title || '').split(/\s+/); let line = '', y = 112, lines = 0;
      for (const w of words) { const next = line ? `${line} ${w}` : w; if (g.measureText(next).width > W - 72 && line) { g.fillText(line, 36, y); y += 42; line = w; if (++lines === 2) break; } else line = next; }
      if (lines < 2 && line) { g.fillText(line, 36, y); y += 42; }
      g.font = '500 22px Segoe UI, sans-serif';
      const rows = [['Category', t.category || 'Awaiting analysis'], ['Department', t.department || 'Awaiting analysis'], ['Priority', t.priority || '-']];
      rows.forEach(([k, v], i) => { g.fillStyle = '#8fb4e0'; g.fillText(k, 36, y + 14 + i * 34); g.fillStyle = k === 'Priority' && /High|Critical/.test(v) ? '#ff9a3c' : '#e8f4ff'; g.fillText(v, 210, y + 14 + i * 34); });
      const reached = /Resolved|Closed/.test(t.status) ? 3 : t.status === 'In Progress' ? 2 : t.department ? 1 : 0, py = H - 40;
      g.strokeStyle = 'rgba(120,190,255,.45)'; g.lineWidth = 4; g.beginPath(); g.moveTo(60, py); g.lineTo(W - 60, py); g.stroke();
      g.strokeStyle = tone; g.beginPath(); g.moveTo(60, py); g.lineTo(60 + (W - 120) * reached / 3, py); g.stroke();
      for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(60 + (W - 120) * i / 3, py, i <= reached ? 10 : 7, 0, 7); g.fillStyle = i <= reached ? tone : 'rgba(120,190,255,.6)'; g.fill(); }
      g.fillStyle = 'rgba(180,225,255,.07)'; for (let sy = 8; sy < H; sy += 5) g.fillRect(8, sy, W - 16, 1.5);
      tex.needsUpdate = true;
    }
    let want = 0, vis = 0;
    addEventListener('smartit:ticket', (e) => {
      if (e.detail) { draw(e.detail); want = 1; grp.visible = true; glance = { x: 0, y: -0.55, until: performance.now() + 1600 }; } else want = 0;
    });
    return { update(t, dt) {
      if (!grp.visible) return;
      // on the inner pages the content column reaches the robot: the card floats smaller and to its right so it never covers the list
      const inner = document.body.dataset.route !== 'dashboard';
      const s = inner ? 0.78 : 1; grp.scale.setScalar(grp.scale.x + (s - grp.scale.x) * Math.min(1, dt * 8));
      grp.position.x += ((inner ? 0.13 : 0) - grp.position.x) * Math.min(1, dt * 8);
      vis += (want - vis) * Math.min(1, dt * (want ? 9 : 7));
      if (!want && vis < 0.01) { grp.visible = false; vis = 0; return; }
      const flick = vis < 0.98 && want ? (Math.sin(t * 90) > -0.2 ? 1 : 0.45) : 0.94 + 0.06 * Math.sin(t * 13);
      mat.opacity = vis * flick; panel.scale.set(0.6 + 0.4 * vis, vis, 1); panel.position.y = 0.36 + Math.sin(t * 1.3) * 0.008; back.material.opacity = vis * 0.62;
      beam.material.opacity = vis * 0.55; spot.material.opacity = vis * 0.9; beamTex.offset.y = (t * 0.6) % 1;
    } };
  })();

  /* ---------- idea B: a scan sweeps the robot while a ticket is analysed; the ring glows green when it is solved ---------- */
  const scan = (() => {
    const bandTex = (() => { const b = document.createElement('canvas'); b.width = 8; b.height = 64; const bg = b.getContext('2d'); const lg = bg.createLinearGradient(0, 0, 0, 64);
      lg.addColorStop(0, 'rgba(90,200,255,0)'); lg.addColorStop(0.5, 'rgba(210,245,255,1)'); lg.addColorStop(1, 'rgba(90,200,255,0)'); bg.fillStyle = lg; bg.fillRect(0, 0, 8, 64); return new THREE.CanvasTexture(b); })();
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 96, 1, true), new THREE.MeshBasicMaterial({ map: bandTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    const disc = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.56, 96), new THREE.MeshBasicMaterial({ color: 0x4ab8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    disc.rotation.x = -Math.PI / 2; const grp = new THREE.Group(); grp.add(band, disc); grp.visible = false; scene.add(grp);
    let on = false, k = 0, t0 = 0;
    return { start() { on = true; if (!grp.visible) { grp.visible = true; t0 = performance.now(); } }, stop() { on = false; },
      update(now, dt) { if (!grp.visible) return; k += ((on ? 1 : 0) - k) * Math.min(1, dt * 6); if (!on && k < 0.02) { grp.visible = false; k = 0; return; }
        const p = ((now - t0) / 1600) % 2, y = p < 1 ? lerp(DESK + 1.02, DESK + 0.02, ease(p)) : lerp(DESK + 0.02, DESK + 1.02, ease(p - 1));
        grp.position.y = y; band.material.opacity = 0.85 * k; disc.material.opacity = 0.16 * k; } };
  })();
  const flashTargets = [];   // console lights that turn green when a ticket is solved
  const GREEN = new THREE.Color(0x22e39b);
  let flashT0 = 0;
  function flashGreen() { flashT0 = performance.now(); SFX.chirp(); }
  function updateFlash(now) {
    if (!flashTargets.length) podium.traverse((o) => { if (o.isMesh && o.material.blending === THREE.AdditiveBlending && o.position.y > STAGE - 0.01 && !(o.geometry.parameters?.width > 3)) { flashTargets.push(o); o.userData.c0 = o.material.color.clone(); } });
    if (!flashT0) return;
    const e = (now - flashT0) / 1000, k = e < 0.35 ? e / 0.35 : e < 2.9 ? 1 : Math.max(0, 1 - (e - 2.9) / 1.1);
    for (const o of flashTargets) o.material.color.copy(o.userData.c0).lerp(GREEN, k * 0.92);
    if (k <= 0 && e > 1) { flashT0 = 0; for (const o of flashTargets) o.material.color.copy(o.userData.c0); }
  }

  /* ---------- idea C: the hall follows the time of day (cooler and darker at night, brighter by day) ---------- */
  const hourParam = new URLSearchParams(location.search).get('hour');
  const hemiLight = scene.children.find((o) => o.isHemisphereLight), plateMat = plateRig.children[0]?.material;
  let nightBoost = 1, expoBase = 0.9, introExpo = 1;
  function applyDaylight() {
    const d = new Date(), h = hourParam !== null ? +hourParam : d.getHours() + d.getMinutes() / 60;
    const day = clamp((Math.cos(((h - 13) / 24) * Math.PI * 2) + 0.35) / 1.35, 0, 1);   // 1 around 1 pm, 0 late at night
    if (plateMat) plateMat.color.setRGB(lerp(0.74, 1, day), lerp(0.8, 1, day), 1);
    expoBase = lerp(0.84, 0.95, day); renderer.toneMappingExposure = expoBase * introExpo; scene.environmentIntensity = lerp(0.82, 1.05, day);
    if (hemiLight) hemiLight.intensity = lerp(0.62, 0.8, day);
    nightBoost = lerp(1.25, 1, day);
  }
  applyDaylight(); setInterval(applyDaylight, 60000);

  /* ---------- every click gets a reaction: a line under the robot (no voice), a move, a glance and a soft tick ---------- */
  const CLICK_LINES = { dashboard: 'Back to the command center.', create: 'Tell me what went wrong.', tickets: 'Here are all your tickets.', knowledge: 'Let us find a quick fix.',
    cognitive: 'Opening the reasoning lab.', settings: 'Your profile and preferences.' };
  const CLICK_MOVES = ['Explain', 'Success', 'Explain', 'Celebrate'];
  let clickMove = 0, lastClick = 0;
  document.addEventListener('click', (e) => {
    const el = e.target.closest('a, button, [role="button"], summary, label.chip, .segmented label');
    if (!el || el.closest('.bot-radial, [data-quiet]') || document.body.classList.contains('signed-out')) return;
    const now = performance.now(); SFX.unlock(); SFX.click();
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    // aim the head at the clicked thing (screen space relative to the robot)
    const rb = (bones.head || root).getWorldPosition(new THREE.Vector3()).project(camera);
    glance = { x: clamp(((cx / innerWidth) * 2 - 1 - rb.x) * 1.4, -1, 1), y: clamp(((-(cy / innerHeight) * 2 + 1) - rb.y) * 1.2, -1, 0.6), until: now + 1400 };
    const href = el.getAttribute('href') || '', route = (href.match(/#\/([a-z]+)/) || [])[1];
    const line = el.dataset.line || CLICK_LINES[route] || (el.type === 'submit' ? 'On it.' : (el.textContent || '').trim().length < 28 && (el.textContent || '').trim() ? `${el.textContent.trim()}. Got it.` : 'Got it.');
    void line; lastClick = now;   // the robot only glances at what was clicked; it speaks at the moments that matter (sign-in, tickets, analysis)
  }, true);

  /* ---------- the robot's radial menu (click the robot) ---------- */
  const radial = document.createElement('div'); radial.className = 'bot-radial'; radial.hidden = true;
  radial.innerHTML = [['create', 'plus', 'New ticket'], ['tickets', 'ticket', 'My tickets'], ['knowledge', 'book', 'Guides'], ['talk', 'logo', 'Talk to me']]
    .map(([k, ic, t], i) => `<button type="button" data-k="${k}" style="--i:${i}"><svg><use href="#i-${ic}"/></svg><span>${t}</span></button>`).join('');
  document.body.append(radial);
  const LINES = () => (typeof nextLine === 'function' ? nextLine() : 'Hi! I am Smart IT.');
  const PLAYFUL = ['Wave', 'Celebrate', 'Explain', 'Success'];
  let playful = 0;
  function openRadial(x, y) {
    speak(LINES()); Bot.gesture(PLAYFUL[playful++ % PLAYFUL.length]); SFX.chirp(); return;   // talks and moves; the radial menu is retired
    radial.style.left = `${x}px`; radial.style.top = `${y}px`; radial.hidden = false; radial.classList.remove('in'); void radial.offsetWidth; radial.classList.add('in');
    Bot.gesture('Explain'); radial.querySelector('button')?.focus({ preventScroll: true });
  }
  const closeRadial = () => { radial.hidden = true; };
  radial.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; closeRadial();
    if (b.dataset.k === 'talk') { speak(LINES()); Bot.gesture(PLAYFUL[playful++ % PLAYFUL.length]); } else location.hash = `#/${b.dataset.k}`;
  });
  document.addEventListener('pointerdown', (e) => { if (!radial.hidden && !e.target.closest('.bot-radial')) closeRadial(); }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeRadial(); });

  /* ---------- hold-to-send on the new ticket form ---------- */
  let holdTimer = null, holdBtn = null, holdOK = false;
  const holdTarget = (el) => { const b = el.closest('button[type=submit]'); return b && b.form && b.form.issueType && !b.form.closest('.auth') ? b : null; };
  document.addEventListener('pointerdown', (e) => {
    const b = holdTarget(e.target); if (!b || b.disabled) return;
    holdBtn = b; b.classList.add('holding'); Bot.state('Listen');
    holdTimer = setTimeout(() => { b.classList.remove('holding'); b.classList.add('held'); holdOK = true; Bot.gesture('Explain'); b.form.requestSubmit(b); setTimeout(() => b.classList.remove('held'), 600); }, 700);
  });
  const cancelHold = () => { clearTimeout(holdTimer); holdBtn?.classList.remove('holding'); holdBtn = null; };
  addEventListener('pointerup', cancelHold); addEventListener('pointercancel', cancelHold);
  document.addEventListener('pointerleave', cancelHold);
  document.addEventListener('click', (e) => {
    const b = holdTarget(e.target); if (!b) return;
    if (e.detail === 0) return;                       // keyboard Enter/Space still submits straight away
    if (holdOK) { holdOK = false; return; }
    e.preventDefault(); e.stopPropagation();
    b.classList.remove('hint'); void b.offsetWidth; b.classList.add('hint');
  }, true);
  const markHold = () => document.querySelectorAll('button[type=submit]').forEach((b) => { if (holdTarget(b) && !b.dataset.hold) { b.dataset.hold = '1'; b.classList.add('hold-btn'); b.setAttribute('aria-description', 'Press and hold to send, or press Enter'); b.insertAdjacentHTML('beforeend', '<i class="hold-fill" aria-hidden="true"></i>'); } });

  /* ---------- voice: subtitles above the robot ---------- */
  const sub = document.createElement('div'); sub.className = 'bot-say'; sub.hidden = true; document.body.append(sub);
  let talking = 0, subTimer, voiceK = 0;
  const original = window.speakLine;
  function speak(text) {
    if (asleep()) return;
    sub.textContent = text; sub.hidden = false; clearTimeout(subTimer);
    subTimer = setTimeout(() => (sub.hidden = true), 1800 + text.length * 55);
    talking = performance.now() + 900 + text.length * 60;
    if (!SFX.muted && typeof original === 'function') setTimeout(() => original(text), 160);
  }
  window.speakLine = speak;
  Bot.say = (text) => { if (asleep()) return; sub.textContent = text; sub.hidden = false; clearTimeout(subTimer); subTimer = setTimeout(() => (sub.hidden = true), 1500 + text.length * 45); talking = performance.now() + 500 + text.length * 40; };
  const headWorld = new THREE.Vector3();

  /* ---------- app events drive the robot ---------- */
  let pending = 0, listenTimer;

  window.addEventListener('smartit:resolved', () => { if (asleep()) return; Bot.gesture('Celebrate'); SFX.success?.(); Bot.say('Great, I am glad it is fixed!'); });
  const nativeFetch = window.fetch.bind(window);
  /* ---------- "see the robot think": while a ticket is submitted, a glass panel beside the robot shows the real
     cognitive analysis step by step (tokens, Naive Bayes, kNN, ensemble, routing). Read-only call to /api/cognitive/analyze. ---------- */
  const brain = (() => {
    const el = document.createElement('aside'); el.className = 'brain-holo'; el.hidden = true; el.setAttribute('aria-live', 'polite'); document.body.append(el);
    const CAT = { Network: '#3aa0ff', Hardware: '#ff9a3c', Software: '#a07bff', Account: '#22e39b', 'University Platform': '#ff5d8f' };
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let timers = [], hideT = 0, hx = 0, hy = 0;
    const later = (ms, f) => timers.push(setTimeout(f, ms));
    const bars = (probs) => Object.entries(probs || {}).sort((a, b) => b[1] - a[1]).map(([c, v]) =>
      `<div class="bh-bar"><span>${esc(c === 'University Platform' ? 'Platform' : c)}</span><b><i style="--v:${Math.max(0.02, v)};--c:${CAT[c] || '#5fb4ff'}"></i></b><em>${(v * 100).toFixed(0)}%</em></div>`).join('');
    function start(body) {
      timers.forEach(clearTimeout); timers = []; clearTimeout(hideT);
      el.innerHTML = `<header><span class="bh-dot"></span><span class="bh-title">AI Core is thinking</span></header>
        <section class="bh-step s1"><h4>1 · Key words</h4><div class="bh-tokens"><span class="bh-wait">Reading…</span></div></section>
        <div class="bh-cols"><section class="bh-step s2"><h4>2 · Naive Bayes</h4><div class="bh-bars nb"></div></section>
        <section class="bh-step s3"><h4>3 · kNN similarity</h4><div class="bh-bars knn"></div></section></div>
        <section class="bh-step s4"><h4>4 · Decision</h4><div class="bh-out"><span class="bh-wait">…</span></div></section>`;
      el.hidden = false; el.classList.remove('done'); void el.offsetWidth; el.classList.add('on');
      let b = {}; try { b = JSON.parse(body || '{}'); } catch { /* not JSON */ }
      const got = nativeFetch(`${location.origin}/api/cognitive/analyze`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
        body: JSON.stringify({ title: b.title || '', description: b.description || '', priority: b.priority || 'Medium', issueType: b.issueType || b.type || '' }) })
        .then((x) => (x.ok ? x.json() : null)).catch(() => null);
      got.then((a) => {
        const toks = (a && a.tokens) || String(`${b.title || ''} ${b.description || ''}`).toLowerCase().match(/[a-z؀-ۿ]{3,}/g) || [];
        const known = new Set((a && a.known_words) || []);
        el.querySelector('.bh-tokens').innerHTML = toks.slice(0, 9).map((w, i) => `<span class="${known.has(w) ? 'k' : ''}" style="--d:${i * 70}ms">${esc(w)}</span>`).join('') || '<span>…</span>';
        el.querySelector('.s1').classList.add('lit');
        const pr = (a && a.probabilities) || {};
        later(700, () => { el.querySelector('.nb').innerHTML = bars(pr.naive_bayes); el.querySelector('.s2').classList.add('lit'); });
        later(1400, () => { el.querySelector('.knn').innerHTML = bars(pr.knn_cosine); el.querySelector('.s3').classList.add('lit'); });
        later(2100, () => { if (a && a.category) { el.querySelector('.bh-out').innerHTML = `<span class="bh-cat" style="--c:${CAT[a.category] || '#5fb4ff'}">${esc(a.category)}</span><span class="bh-conf">${(100 * (a.confidence || 0)).toFixed(0)}% confident</span>`; el.querySelector('.s4').classList.add('lit'); } });
      });
    }
    function finish(dept) {
      const out = el.querySelector('.bh-out'); if (!out || el.hidden) return;
      if (dept) out.insertAdjacentHTML('beforeend', `<span class="bh-route">Routed to <b>${esc(dept)}</b></span>`);
      el.querySelector('header').innerHTML = '<span class="bh-dot ok"></span><span class="bh-title">Ticket routed</span>'; el.classList.add('done');
      el.querySelector('.s4').classList.add('lit');
      hideT = setTimeout(stop, 4200);
    }
    function stop() { timers.forEach(clearTimeout); timers = []; el.classList.remove('on'); hideT = setTimeout(() => (el.hidden = true), 450); }
    return { start, finish, stop,
      // centred under the robot, on the floor in front of the console
      update() { if (el.hidden || !bones.head) return;
        bones.head.getWorldPosition(headWorld); headWorld.project(camera);
        const x = (headWorld.x * 0.5 + 0.5) * innerWidth, y = (-headWorld.y * 0.5 + 0.5) * innerHeight;
        if (Math.abs(x - hx) > 0.5 || Math.abs(y - hy) > 0.5) { hx = x; hy = y;
          const w = el.offsetWidth || 520, view = document.getElementById('view'), edge = view ? view.getBoundingClientRect().right + 16 : 16;
          el.style.left = `${Math.min(innerWidth - w - 16, Math.max(edge, x - w / 2))}px`; el.style.top = `${Math.round(innerHeight * 0.55)}px`; } } };
  })();
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    const method = (init.method || 'GET').toUpperCase();
    if (!url.includes('/api/') || method === 'GET') return nativeFetch(input, init);
    pending++; Bot.state('Think');
    const scanning = method === 'POST' && /\/api\/tickets(\/[^/]+\/classify)?$/.test(url), t0 = performance.now();
    if (scanning) scan.start();
    const newTicket = scanning && /\/api\/tickets$/.test(url);
    // the step-by-step thinking panel is switched off (the scan ring and the tick gesture stay)
    try {
      const res = await nativeFetch(input, init);
      // a ticket always gets one full scan sweep (up and back down) and a moment of thinking before the robot answers
      await new Promise((r) => setTimeout(r, scanning ? Math.max(0, 3200 - (performance.now() - t0)) : 0));
      settle(() => {
        if (!res.ok) { if (newTicket) brain.stop(); if (res.status !== 401) { Bot.gesture('Error'); SFX.error(); } return; }
        if (/\/api\/login|\/api\/register/.test(url)) Bot.gesture('Wave');
        else if (/\/api\/tickets$/.test(url) && method === 'POST') { Bot.gesture('Success'); tick.start(); SFX.success(); flashGreen();
          res.clone().json().then((t) => brain.finish((t && (t.department || (t.ticket && t.ticket.department))) || '')).catch(() => brain.finish('')); }
        else if (method === 'PATCH' && /Resolved/.test(String(init.body))) { Bot.gesture('Celebrate'); SFX.celebrate(); flashGreen(); }
        else if (/classify|cognitive/.test(url) || method === 'DELETE' || /clear/.test(url)) Bot.gesture('Explain');
      });
      return res;
    } catch (err) { if (scanning) brain.stop(); settle(() => { Bot.gesture('Error'); SFX.error(); }); throw err; }
  };
  function settle(after) { pending = Math.max(0, pending - 1); if (!pending) { scan.stop(); Bot.state(PAGE_STATE[routeOf()] || 'Idle'); after(); } }
  document.addEventListener('input', (e) => {
    if (!e.target.matches('input, textarea') || pending) return;
    Bot.state('Listen'); clearTimeout(listenTimer);
    listenTimer = setTimeout(() => { if (!pending) Bot.state(PAGE_STATE[routeOf()] || 'Idle'); }, 2400);
  });

  /* ---------- navigation: spin the ring, the robot follows the incoming screen ---------- */
  let lastRoute = routeOf(), glanceT0 = 0, trackT0 = 0, camTurn = null;
  function onRoute() {
    const r = routeOf(); if (r === lastRoute) return;
    const from = lastRoute; lastRoute = r;
    if (r !== 'auth') {
      if (from !== 'auth') { spinTo(r); SFX.transition(); trackT0 = performance.now(); camTurn = { t0: performance.now(), dir: Math.sign(idxOf(r) - idxOf(from)) || 1 }; }
      else ringAngle = -idxOf(r) * (Math.PI * 2 / 6);
      active = r; glanceT0 = performance.now() + 1100;
      pulse.userData.t0 = performance.now();
    }
    if (!pending) Bot.state(PAGE_STATE[r] || 'Idle');
    closeRadial();
  }
  addEventListener('hashchange', onRoute);
  new MutationObserver(onRoute).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(markHold).observe(document.getElementById('view') || document.body, { childList: true, subtree: true });

  // mute toggle in the top bar
  const btn = document.createElement('button');
  btn.className = 'icon-btn sound-btn'; btn.type = 'button';
  const paint = () => { btn.setAttribute('aria-pressed', String(!SFX.muted)); btn.setAttribute('aria-label', SFX.muted ? 'Turn robot sound on' : 'Mute robot sound'); btn.title = btn.getAttribute('aria-label');
    btn.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/>${SFX.muted ? '<path d="m17 9 5 6m0-6-5 6"/>' : '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'}</svg>`; };
  btn.onclick = () => { SFX.unlock(); SFX.setMuted(!SFX.muted); paint(); };
  paint(); document.querySelector('.bell-wrap')?.before(btn);

  /* ---------- frame loop ---------- */
  const clock = new THREE.Clock(); let blinkAt = performance.now() + 2500;
  const qTmp = new THREE.Quaternion(), qParent = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sideV = new THREE.Vector3(1, 0, 0);
  function addLook(bone, yaw, pitch) {
    if (!bone) return;
    bone.parent.getWorldQuaternion(qParent);
    const qw = new THREE.Quaternion().setFromAxisAngle(up, yaw).multiply(qTmp.setFromAxisAngle(sideV, pitch));
    const inv = qParent.clone().invert();
    bone.quaternion.premultiply(inv.multiply(qw).multiply(qParent));
  }
  let armBase = null;
  const lookBase = new Map(['neck', 'head', 'chest'].filter((n) => bones[n]).map((n) => [bones[n], bones[n].quaternion.clone()]));
  /* hands rest on the console desk (two-bone IK on top of the clips); gestures lift them off */
  const V = () => new THREE.Vector3();
  const ik = { w: 1, S: V(), E: V(), T: V(), P: V(), d0: V(), d1: V(), n: V(), perp: V(), qd: new THREE.Quaternion(), qw: new THREE.Quaternion(), qp: new THREE.Quaternion(), qn: new THREE.Quaternion() };
  const arms = ['L', 'R'].filter((k) => bones[`upperarm_${k}`] && bones[`forearm_${k}`] && bones[`hand_${k}`] && bones[`middle1_${k}`]).map((k) => {
    const sx = k === 'L' ? 1 : -1, up = bones[`upperarm_${k}`], fo = bones[`forearm_${k}`], ha = bones[`hand_${k}`];
    const a = up.getWorldPosition(V()).distanceTo(fo.getWorldPosition(V())), b = fo.getWorldPosition(V()).distanceTo(ha.getWorldPosition(V()));
    const bn = (n) => bones[n] || robot.getObjectByName(n);
    // finger chains (laid along the hand onto the desk) and the thumb (eased toward its rest pose)
    const chains = ['index', 'middle', 'ring', 'pinky'].map((f) => [1, 2, 3].map((i) => bn(`${f}${i}_${k}`))).filter((c) => c.every(Boolean));
    const fingers = [1, 2, 3].map((i) => bn(`thumb${i}_${k}`)).filter(Boolean).map((bone) => ({ bone, rest: bone.quaternion.clone(), k: 0.45 }));
    return { sx, up, fo, ha, tip: bn(`middle1_${k}`), i1: bn(`index1_${k}`), p1: bn(`pinky1_${k}`), chains, fingers, a, b,
      wrist: new THREE.Vector3(sx * 0.25, DESK - LIFT + 0.038, 0.36), pole: new THREE.Vector3(sx * 1.0, 1.0, -0.5), finger: new THREE.Vector3(sx * 0.245, DESK - LIFT + 0.018, 0.48) };
  });
  function aim(bone, child, target, w) {
    bone.getWorldPosition(ik.S); child.getWorldPosition(ik.d0);
    ik.d0.sub(ik.S).normalize(); ik.d1.copy(target).sub(ik.S).normalize();
    ik.qd.setFromUnitVectors(ik.d0, ik.d1); bone.getWorldQuaternion(ik.qw); ik.qn.copy(ik.qd).multiply(ik.qw);
    bone.parent.getWorldQuaternion(ik.qp); ik.qn.premultiply(ik.qp.invert());
    bone.quaternion.slerp(ik.qn, w);
  }
  const fDir = new THREE.Vector3(), fDir2 = new THREE.Vector3(), fT = new THREE.Vector3();
  const tick = (() => {
    const arm = arms.find((A) => A.sx < 0) || arms[0];
    // the stroke, in the robot's own space (x to the viewer's right): a short dip, then the long rise
    const P = [new THREE.Vector3(-0.15, DESK + 0.27, 0.5), new THREE.Vector3(-0.085, DESK + 0.17, 0.53), new THREE.Vector3(0.08, DESK + 0.4, 0.5)];
    const seg = (k) => { const a = P[0].distanceTo(P[1]), b = P[1].distanceTo(P[2]), s = k * (a + b);
      return s < a ? P[0].clone().lerp(P[1], s / a) : P[1].clone().lerp(P[2], (s - a) / b); };
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const cx = -0.035, cy = DESK + 0.285, size = 0.36;
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    mark.position.set(cx, cy, 0.56); mark.visible = false; mark.renderOrder = 5; root.add(mark);
    const uv = (v) => [((v.x - cx) / size + 0.5) * S, (0.5 - (v.y - cy) / size) * S];
    let t0 = 0, drawn = -1, rate = 1;
    const paint = (k) => {
      g.clearRect(0, 0, S, S); if (k <= 0) return;
      g.lineCap = g.lineJoin = 'round';
      for (const [w, col, blur] of [[22, 'rgba(34,227,155,.35)', 26], [9, '#5dffc0', 14], [3.5, '#eafff6', 0]]) {
        g.beginPath(); const steps = Math.max(2, Math.round(40 * k));
        for (let i = 0; i <= steps; i++) { const [x, y] = uv(seg((i / steps) * k)); i ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.strokeStyle = col; g.lineWidth = w; g.shadowColor = '#22e39b'; g.shadowBlur = blur; g.stroke();
      }
      tex.needsUpdate = true;
    };
    return {
      arm,
      start(r = 1) { t0 = performance.now(); rate = r; drawn = -1; mark.visible = true; },
      // where the hand should be now (null when idle); k = how far the hand has left the desk
      pose(now) {
        if (!t0) return null;
        const e = (now - t0) / 1000 * rate;
        if (e > 2.6) { t0 = 0; mark.visible = false; mark.material.opacity = 0; return null; }
        const draw = clamp((e - 0.42) / 0.62, 0, 1), d = draw * draw * (3 - 2 * draw);
        const q = Math.round(d * 60) / 60; if (q !== drawn) { drawn = q; paint(q); }
        mark.material.opacity = e < 2.0 ? 1 : Math.max(0, 1 - (e - 2.0) / 0.6);
        const k = e < 0.42 ? (e / 0.42) ** 0.8 : e < 1.45 ? 1 : Math.max(0, 1 - (e - 1.45) / 0.55);
        return { k, p: seg(d), e };
      },
    };
  })();
  const tickT = new THREE.Vector3(), tickF = new THREE.Vector3();
  function restHands(t) {
    const tk = tick.pose(performance.now());
    for (const A of arms) {
      const ticking = tk && A === tick.arm;
      if (ticking) {
        // reach from the resting wrist up to the moving pen point; the hand points along the stroke
        tickT.copy(A.wrist).lerp(tk.p, tk.k * tk.k * (3 - 2 * tk.k));
        tickF.copy(tickT).add(new THREE.Vector3(0.03, 0.05, 0.12).multiplyScalar(tk.k)).lerp(tickT.clone().add(A.finger).sub(A.wrist), 1 - tk.k);
        A.w = 1;
      }
      // release an arm only while the current clip lifts or pushes that hand forward; the other hand stays on the desk
      root.worldToLocal(A.ha.getWorldPosition(ik.T));
      const lift = Bot.busy ? 0.03 : 0.16;   // during a gesture (Success tick, Explain, Celebrate) even a small lift frees that hand
      const raised = ik.T.y > DESK - LIFT + lift || ik.T.z > (Bot.busy ? 0.45 : 0.62);   // (relative to the desk: the old fixed 1.08 m sat below the raised desk and released both arms for good)
      if (!ticking) A.w = lerp(A.w ?? 1, raised ? 0 : 1, raised ? 0.2 : 0.07);
      const w = A.w; if (w < 0.002) continue;
      const sway = Math.sin(t * 0.7 + A.sx) * 0.006;
      if (ticking) root.localToWorld(ik.T.copy(tickT)); else root.localToWorld(ik.T.copy(A.wrist).setZ(A.wrist.z + sway));
      root.localToWorld(ik.P.copy(A.pole));
      A.up.getWorldPosition(ik.S);
      const d = Math.min(ik.T.distanceTo(ik.S), A.a + A.b - 0.002);
      ik.n.copy(ik.T).sub(ik.S).normalize();
      const x = (A.a * A.a - A.b * A.b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A.a * A.a - x * x));
      ik.perp.copy(ik.P).sub(ik.S); ik.perp.addScaledVector(ik.n, -ik.perp.dot(ik.n)).normalize();
      ik.E.copy(ik.S).addScaledVector(ik.n, x).addScaledVector(ik.perp, h);
      const E = ik.E.clone(), T = ik.S.clone().addScaledVector(ik.n, d);
      aim(A.up, A.fo, E, w); aim(A.fo, A.ha, T, w);
      aim(A.ha, A.tip, root.localToWorld(ik.T.copy(ticking ? tickF : A.finger)), w);
      if (ticking && tk.k > 0.05) continue;   // in the air: keep the clip's own finger pose
      // palm flat on the desk: turn the hand about its own axis until the knuckles are level, index finger toward the body's centre
      if (A.i1 && A.p1) {
        A.ha.getWorldPosition(ik.S); A.tip.getWorldPosition(ik.d0); ik.d0.sub(ik.S).normalize();
        A.i1.getWorldPosition(ik.d1); A.p1.getWorldPosition(ik.n); ik.d1.sub(ik.n); ik.d1.addScaledVector(ik.d0, -ik.d1.dot(ik.d0)).normalize();
        ik.perp.set(0, 1, 0).cross(ik.d0).normalize(); root.getWorldQuaternion(ik.qp); ik.E.set(-A.sx, 0, 0).applyQuaternion(ik.qp);
        if (ik.perp.dot(ik.E) < 0) ik.perp.negate();
        ik.qd.setFromUnitVectors(ik.d1, ik.perp); A.ha.getWorldQuaternion(ik.qw); ik.qn.copy(ik.qd).multiply(ik.qw);
        A.ha.parent.getWorldQuaternion(ik.qp); ik.qn.premultiply(ik.qp.invert()); A.ha.quaternion.slerp(ik.qn, w);
      }
      for (const f of A.fingers) f.bone.quaternion.slerp(f.rest, w * f.k);
      // fingers lie forward on the surface with a slight natural droop, instead of curling down into the desk
      A.ha.getWorldPosition(ik.S); A.tip.getWorldPosition(fDir); fDir.sub(ik.S).setY(0).normalize(); fDir.y = -0.2; fDir.normalize();
      fDir2.copy(fDir); fDir2.y -= 0.12; fDir2.normalize();   // (aim() reuses the ik scratch vectors, so the directions live apart)
      for (const [f1, f2, f3] of A.chains) {
        aim(f1, f2, f1.getWorldPosition(fT).addScaledVector(fDir, 0.05), w * 0.92);
        aim(f2, f3, f2.getWorldPosition(fT).addScaledVector(fDir2, 0.05), w * 0.92);
      }
    }
  }
  /* soft glow on the eyes and the chest emblem (cheap sprites instead of bloom) */
  const glowSpriteTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(210,240,255,1)'); r.addColorStop(0.18, 'rgba(90,190,255,.75)'); r.addColorStop(0.5, 'rgba(30,120,255,.18)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const glowSprite = (parent, worldPos, size, o) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSpriteTex, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
    parent.add(sp); sp.position.copy(parent.worldToLocal(worldPos.clone())); const ws = parent.getWorldScale(V()); sp.scale.set(size / ws.x, size / ws.y, 1); return sp; };
  robot.updateMatrixWorld(true);
  const eyeGlows = bones.head ? eyes.base.map((m) => glowSprite(bones.head, new THREE.Box3().setFromObject(m).getCenter(V()).add(new THREE.Vector3(0, 0, 0.02)), 0.11, 0.85)) : [];
  const emblemBox = new THREE.Box3(); emblemMeshes.forEach((m) => emblemBox.expandByObject(m));
  const emblemGlow = bones.chest && !emblemBox.isEmpty() ? glowSprite(bones.chest, emblemBox.getCenter(V()).add(new THREE.Vector3(0, 0, 0.03)), 0.3, 0.45) : null;
  let ptrT = performance.now(), wander = { x: 0, y: 0, next: 0 };
  let ptrIn = true, glance = null, typeT = -1e9, typeK = 0;
  addEventListener('input', (e) => { if (e.target.matches?.('textarea, input:not([type]), input[type=text], input[type=search]')) typeT = performance.now(); }, { passive: true });
  addEventListener('pointermove', () => { ptrT = performance.now(); ptrIn = true; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { ptrIn = false; });
  let twist = 0, frame = 0, fpsN = 0, fpsT0 = performance.now() + 3000;
  const tgt = new THREE.Vector3();
  /* ---------- 1. cinematic intro: the hall powers up from the portal toward the camera, the robot wakes, then the UI arrives ---------- */
  const qs = new URLSearchParams(location.search);
  const introOn = !qs.has('nointro') && (qs.has('intro') || sessionStorage.getItem('smartit.playIntro') === '1');
  sessionStorage.removeItem('smartit.playIntro');
  const introU = { uFront: { value: -10 }, uTime: { value: 0 } };
  {
    const robotMats = new Set(); robot.traverse((o) => o.material && [].concat(o.material).forEach((m) => robotMats.add(m)));
    const plateM = plateRig.children[0]?.material;
    const patchIntro = (m) => {
      if (m.userData.intro || robotMats.has(m) || !(m.isMeshBasicMaterial || m.isSpriteMaterial || m.isPointsMaterial)) return;
      m.userData.intro = 1;
      const plate = m === plateM, A = m.transparent, prev = m.onBeforeCompile, key = m.customProgramCacheKey();
      m.onBeforeCompile = (sh, r) => {
        prev.call(m, sh, r);
        sh.uniforms.uFront = introU.uFront; sh.uniforms.uTime = introU.uTime;
        if (!plate) sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying float vIntroD;\nvoid main() {\n\tvec3 iW = (modelMatrix * vec4(0., 0., 0., 1.)).xyz; vec4 iC = projectionMatrix * viewMatrix * vec4(iW, 1.); vec2 iN = iC.xy / max(iC.w, 1e-3); float iS = floor(mix(26., 3., clamp(length((iN - vec2(0., .156)) * vec2(2.08, 1.)) * .5, 0., 1.)) / 2.4) * 2.4; vIntroD = min(distance(cameraPosition, iW), iS);');
        // the plate is one image: its centre is the far portal, its edges the near hall, so it lights up in banks from the middle out
        const d = plate ? 'floor(mix(26., 3., clamp(length((vMapUv - vec2(.5, .56)) * vec2(2.08, 1.)) * 1.3, 0., 1.)) / 2.4) * 2.4' : 'vIntroD';
        sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform float uFront, uTime;\n${plate ? '' : 'varying float vIntroD;\n'}void main() {`)
          .replace('#include <opaque_fragment>', `#include <opaque_fragment>
	{ float iD = ${d}; float iP = clamp((iD - uFront) / 0.9, 0., 1.);
	  if (iP > 0. && iP < 1.) iP *= 0.3 + 0.7 * step(0.45, fract(sin(floor(uTime * 24.) * 12.9898 + iD * 78.233) * 43758.5453));
	  gl_FragColor.rgb *= iP;${A ? ' gl_FragColor.a *= iP;' : ''} }`);
      };
      m.customProgramCacheKey = () => `${key}|intro${plate ? 'P' : ''}${A ? 'A' : ''}`;
      m.needsUpdate = true;
    };
    scene.traverse((o) => o.material && [].concat(o.material).forEach(patchIntro));
  }
  const intro = { on: introOn, started: false, te: 0, t0: 0, sleep: introOn ? 1 : 0, uiShown: !introOn, woke: !introOn, z0: 0.95 };
  if (introOn) {
    document.body.classList.add('intro');
    introU.uFront.value = 30; introExpo = 0.06;
  }
  // called by the sign-in form on success: the same show as after a reload, but in this page
  window.__smartitPowerUp = () => {
    if (intro.on) return;
    Object.assign(intro, { on: true, started: true, te: 0, t0: 0, sleep: 1, uiShown: false, woke: false, dark: false });
    document.body.classList.add('intro');
    SFX.unlock(); SFX.transition();
  };
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  function updateIntro(now, t, dt) {
    if (!intro.on) {
      // signed out: the hall is powered down and the robot asleep until the visitor signs in or registers
      if (!document.body.classList.contains('signed-out')) {
        // signed in some other way than the form (session restored, fallback): bring the lights back without the show
        if (intro.dark) { intro.dark = false; intro.sleep = 0; introU.uFront.value = -10; introExpo = 1; renderer.toneMappingExposure = expoBase;
          eyes.base.forEach((o) => (o.visible = true)); eyeGlows.forEach((g) => (g.visible = true)); }
        return;
      }
      intro.dark = true;
      introU.uTime.value = t; introU.uFront.value = 28; introExpo = 0.06; renderer.toneMappingExposure = expoBase * introExpo; intro.sleep = 1;
      eyes.base.forEach((o) => (o.visible = false)); eyeGlows.forEach((g) => (g.visible = false));
      const br = 0.5 - 0.5 * Math.cos(t * 1.55);         // ~4 s breath
      glowMats.forEach((m) => (m.emissiveIntensity *= 0.04)); if (emblemGlow) emblemGlow.material.opacity *= 0.25 + 1.6 * br * br;
      return;
    }
    if (!intro.t0) { intro.t0 = now; intro.z0 = Math.abs(offT) < 0.05 * lastW ? 0.95 : 1.03; }
    if (intro.started) intro.te += Math.min(dt, 1 / 30);   // frame time, so a slow frame never skips part of the show
    const te = intro.te;
    introU.uTime.value = t;
    introU.uFront.value = lerp(28, -1, smooth(0.45, 2.85, te));
    introExpo = lerp(0.06, 1, smooth(1.4, 2.9, te)); renderer.toneMappingExposure = expoBase * introExpo;
    zm = lerp(intro.z0, ZM, smooth(0.2, 3.6, te)); applyView();
    camera.rotateX(D2R(2.4) * (1 - smooth(0.2, 3.6, te)));
    // the robot: powered down (head bowed, eyes dark) until the light reaches him
    intro.sleep = 1 - smooth(2.95, 3.65, te);
    const eyesLit = te > 2.9 && !(te > 3.0 && te < 3.08);
    eyes.base.forEach((o) => (o.visible = eyesLit)); eyeGlows.forEach((g) => (g.visible = eyesLit));
    const glowK = te < 2.9 ? 0.04 : eyesLit ? 1 : 0.3;
    glowMats.forEach((m) => (m.emissiveIntensity *= glowK)); if (emblemGlow) emblemGlow.material.opacity *= glowK;
    if (!intro.woke && te > 2.9) { intro.woke = true; SFX.chirp(); setTimeout(() => { play('Wave', 0.4); const say = speak; const n = document.querySelector('[data-name]')?.textContent?.trim();
      say(document.body.classList.contains('signed-out') ? 'Welcome to Smart IT. Systems online.' : `Welcome back${n ? `, ${n.split(' ')[0]}` : ''}. All systems online.`); }, 220); }
    if (!intro.uiShown && te > 3.25) { intro.uiShown = true; document.body.classList.remove('intro'); document.body.classList.add('intro-in'); setTimeout(() => document.body.classList.remove('intro-in'), 1900); }
    if (te > 3.7) {
      intro.on = false; intro.sleep = 0; introU.uFront.value = -10; introExpo = 1; renderer.toneMappingExposure = expoBase; zm = ZM; applyView();
      setTimeout(() => notifyFX.flush(), 700);
    }
  }

  /* ---------- 4. a new ticket update flies in from the bell as a small hologram, lands over the robot's hand, and he reads it ---------- */
  const notifyFX = (() => {
    const W = 512, H = 168, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const cw = 0.46, chh = cw * H / W;
    const card = new THREE.Mesh(new THREE.PlaneGeometry(cw, chh), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(cw * 0.98, chh * 0.96), new THREE.MeshBasicMaterial({ color: 0x020a1e, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    back.position.z = -0.003; card.add(back); card.renderOrder = 6; back.renderOrder = 5;
    const dotTex = (() => { const d = document.createElement('canvas'); d.width = d.height = 64; const dg = d.getContext('2d'); const r = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(220,245,255,1)'); r.addColorStop(0.35, 'rgba(90,190,255,.6)'); r.addColorStop(1, 'rgba(40,120,255,0)'); dg.fillStyle = r; dg.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(d); })();
    const trail = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); s.scale.setScalar(0.06); return s; });
    const ripple = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.042, 48), new THREE.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    ripple.rotation.x = -Math.PI / 2;
    const grp = new THREE.Group(); grp.add(card, ripple, ...trail); grp.visible = false; scene.add(grp);
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const fit = (s, w) => { s = String(s || ''); if (g.measureText(s).width <= w) return s; while (s && g.measureText(`${s}...`).width > w) s = s.slice(0, -1); return `${s}...`; };
    function draw(d) {
      g.clearRect(0, 0, W, H);
      const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, 'rgba(50,140,255,.42)'); bg.addColorStop(1, 'rgba(20,70,200,.2)');
      rr(5, 5, W - 10, H - 10, 26); g.fillStyle = bg; g.fill(); g.strokeStyle = 'rgba(140,215,255,.95)'; g.lineWidth = 3; g.stroke();
      g.beginPath(); g.arc(70, H / 2, 38, 0, 7); g.fillStyle = 'rgba(60,170,255,.35)'; g.fill(); g.strokeStyle = '#8fe0ff'; g.lineWidth = 3; g.stroke();
      g.save(); g.translate(70, H / 2 - 2); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath();   // bell
      g.moveTo(-16, 10); g.quadraticCurveTo(-12, 4, -12, -4); g.quadraticCurveTo(-12, -18, 0, -18); g.quadraticCurveTo(12, -18, 12, -4); g.quadraticCurveTo(12, 4, 16, 10); g.closePath(); g.stroke();
      g.beginPath(); g.arc(0, 15, 4, 0, Math.PI); g.stroke(); g.restore();
      g.font = '600 20px Consolas, monospace'; g.fillStyle = '#7fd8ff'; g.fillText(`NEW UPDATE  //  ${d.id}`, 128, 50);
      g.font = '700 30px Segoe UI, sans-serif'; g.fillStyle = '#ffffff'; g.fillText(fit(d.text, W - 160), 128, 92);
      g.font = '500 22px Segoe UI, sans-serif'; g.fillStyle = '#a9c8ea'; g.fillText(fit(d.title, W - 160), 128, 128);
      g.fillStyle = 'rgba(180,225,255,.07)'; for (let y = 8; y < H; y += 5) g.fillRect(8, y, W - 16, 1.5);
      tex.needsUpdate = true;
    }
    const P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], hist = [], cur = new THREE.Vector3();
    let st = null, queued = null;
    function launch(d) {
      draw(d);
      const b = document.getElementById('bellBtn')?.getBoundingClientRect();
      const nx = b && b.width ? ((b.left + b.width / 2) / innerWidth) * 2 - 1 : 0.9, ny = b && b.width ? -(((b.top + b.height / 2) / innerHeight) * 2 - 1) : 0.9;
      P[0].set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(1.5).add(camera.position);
      P[2].set(0.26, DESK + 0.17, 0.47);
      P[1].copy(P[0]).lerp(P[2], 0.5).add(new THREE.Vector3(0.15, 0.4, 0.25));
      hist.length = 0; st = { d, t0: performance.now(), phase: 'fly' }; grp.visible = true;
      const bell = document.getElementById('bellBtn'); bell?.classList.remove('ringing'); void bell?.offsetWidth; bell?.classList.add('ringing');
      document.getElementById('bellDot') && (document.getElementById('bellDot').hidden = false);
      SFX.chirp();
    }
    const request = (d) => { if (!d) return; if (intro.on || st) queued = d; else launch(d); };
    addEventListener('smartit:notify', (e) => request(e.detail));
    return {
      flush() { const d = queued || window.__smartitNotify; queued = null; window.__smartitNotify = null; if (d && !st) launch(d); },
      update(now, t) {
        if (!st) return;
        const e = now - st.t0;
        if (st.phase === 'fly') {
          const k = Math.min(1, e / 1150), q = ease(k), u = 1 - q;
          cur.copy(P[0]).multiplyScalar(u * u).addScaledVector(P[1], 2 * u * q).addScaledVector(P[2], q * q);
          card.position.copy(cur); card.scale.setScalar(0.5 + 0.5 * q); card.material.opacity = Math.min(1, k * 4); back.material.opacity = Math.min(0.6, k * 2.4);
          hist.unshift(cur.clone()); if (hist.length > 30) hist.pop();
          trail.forEach((s, i) => { const h = hist[Math.min(hist.length - 1, i * 3)]; s.position.copy(h); s.material.opacity = (1 - i / trail.length) * 0.8 * (1 - q * 0.6); s.scale.setScalar(0.07 * (1 - i / 14)); });
          if (k >= 1) {
            st.phase = 'read'; st.t1 = now; trail.forEach((s) => (s.material.opacity = 0));
            const line = `Update on ${st.d.id}. ${st.d.text}.`.replace(/\.\.$/, '.');
            st.until = now + Math.max(3800, line.length * 75);
            glance = { x: 0.32, y: -0.6, until: st.until };
            speak(line); SFX.success?.();
          }
        } else if (st.phase === 'read') {
          card.position.y = P[2].y + Math.sin(t * 1.6) * 0.008; card.material.opacity = 0.93 + 0.07 * Math.sin(t * 11);
          const r = (now - st.t1) / 900; ripple.position.set(P[2].x, DESK + 0.004, P[2].z - 0.06);
          ripple.scale.setScalar(1 + (r % 1) * 4); ripple.material.opacity = r < 2 ? 0.7 * (1 - (r % 1)) : 0;
          if (now > st.until) { st.phase = 'out'; st.t2 = now; }
        } else {
          const k = Math.min(1, (now - st.t2) / 450);
          card.scale.setScalar(1 + k * 0.25); card.material.opacity = 1 - k; back.material.opacity = 0.6 * (1 - k); ripple.material.opacity = 0;
          if (k >= 1) { st = null; grp.visible = false; if (queued) setTimeout(() => this.flush(), 600); }
        }
        card.lookAt(camera.position);
      },
    };
  })();

  if (!introOn) setTimeout(() => notifyFX.flush(), 1500);   // an update announced before the robot finished loading

  /* ---------- 2. voice: while the visitor speaks, sound rings run across the desk and the robot shows what he hears ---------- */
  const listenFX = (() => {
    const rings = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.318, 96), new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      m.rotation.x = -Math.PI / 2; m.position.y = DESK + 0.005; m.userData.ph = i / 3; scene.add(m); m.visible = false; return m; });
    let on = 0, want = 0;
    const LINES = { 'not-allowed': 'I need microphone access to hear you.', 'service-not-allowed': 'I need microphone access to hear you.', 'no-speech': 'I did not hear anything. Try again?', network: 'The speech service is not reachable right now.', 'audio-capture': 'I cannot find a microphone.' };
    addEventListener('smartit:listen', (e) => {
      const { state, text } = e.detail;
      if (state === 'start') { want = 1; Bot.state('Listen'); SFX.chirp(); Bot.say('Listening...'); glance = { x: 0, y: 0.12, until: performance.now() + 60000 }; }
      else if (state === 'interim') { if (text) Bot.say(`"${text}"`); }
      else {
        want = 0; glance = null; Bot.state(PAGE_STATE[routeOf()] || 'Idle');
        if (state === 'done') { Bot.gesture('Success'); SFX.success?.(); Bot.say('Got it. I am opening a ticket for you.'); }
        else if (state === 'error') { if (text !== 'aborted') { Bot.gesture('Error'); Bot.say(LINES[text] || 'Something went wrong with the microphone.'); } }
        else Bot.say('I did not catch that. Try again?');
      }
    });
    return { update(t, dt) {
      on += (want - on) * Math.min(1, dt * 5);
      const vis = on > 0.01;
      rings.forEach((m) => { m.visible = vis; if (!vis) return; const u = (t * 0.7 + m.userData.ph) % 1; m.scale.setScalar(1 + u * 1.25); m.material.opacity = on * 0.75 * Math.sin(u * Math.PI); });
    } };
  })();

  /* ---------- glossy floor: the console and the robot mirror in the polished floor (low-res, every other frame, fades out with distance) ---------- */
  const floorGloss = (() => {
    if (new URLSearchParams(location.search).has('nogloss')) return null;
    const RES = 0.3;
    const m = new Reflector(new THREE.CircleGeometry(4.2, 72), { textureWidth: Math.round(innerWidth * RES), textureHeight: Math.round(innerHeight * RES), clipBias: 0.004, color: 0xffffff });
    m.rotation.x = -Math.PI / 2; m.position.y = 0.003; m.renderOrder = -1;
    // the floor reflection is redrawn every other frame: it costs a second pass of the whole robot and nobody sees a 30 fps reflection
    { const before = m.onBeforeRender; let n = 0; m.onBeforeRender = function (...a) { if ((n++ & 1) === 0) before.apply(this, a); }; }
    const mat = m.material;
    mat.transparent = true; mat.blending = THREE.AdditiveBlending; mat.depthWrite = false; mat.toneMapped = false;
    mat.uniforms.uGloss = { value: 0.45 };
    mat.vertexShader = mat.vertexShader.replace('void main() {', 'varying vec2 vR;\nvoid main() {\n\tvR = position.xy;');
    mat.fragmentShader = mat.fragmentShader.replace('void main() {', 'uniform float uGloss;\nvarying vec2 vR;\nvoid main() {')
      .replace(/gl_FragColor = vec4\( blendOverlay\( base\.rgb, color \), 1\.0 \);/,
        // brightest right under the console, gone by the edge of the hall; a soft ripple keeps it from looking like glass
        'float r = length(vR) / 4.2; float f = (1.0 - smoothstep(0.18, 1.0, r)) * uGloss;\n\tgl_FragColor = vec4(base.rgb * f, 1.0);');
    // everything in the hall is mirrored except the camera-locked backplate (it would look wrong upside down)
    const keep = new Set(scene.children.filter((c) => c !== plateRig));
    let frameN = 0;
    const ob = m.onBeforeRender;
    m.onBeforeRender = function (rdr, scn, cam) {
      if ((frameN++ & 1) && frameN > 4) return;   // the reflection refreshes at half rate
      const hidden = [];
      for (const c of scn.children) if (c !== m && (c === plateRig || !keep.has(c)) && !c.isLight && c.visible) { c.visible = false; hidden.push(c); }
      ob.call(this, rdr, scn, cam);
      for (const c of hidden) c.visible = true;
    };
    scene.add(m);
    addEventListener('resize', () => m.getRenderTarget().setSize(Math.round(innerWidth * RES), Math.round(innerHeight * RES)));
    return m;
  })();
  screens.forEach(paintScreen);
  document.body.classList.add('bot3d');
  play(introOn || document.body.classList.contains('signed-out') ? 'Idle' : 'Wave', 0.01);
  renderer.compile(scene, camera);
  if (!introOn) { requestAnimationFrame(() => requestAnimationFrame(bootDone)); setTimeout(bootDone, 900); }
  else {
    // straight after sign-in: the hall compiles behind the boot screen, then the show starts by itself
    setTimeout(() => { intro.started = true; SFX.unlock(); SFX.transition(); document.getElementById('boot')?.classList.add('done');
      const late = () => { SFX.unlock(); removeEventListener('pointerdown', late); }; addEventListener('pointerdown', late); }, 450);
  }
  markHold();
  if (new URLSearchParams(location.search).has('debug3d')) window.__world = { Bot, floorGloss, tick: (r) => tick.start(r), arms, scan, flashGreen, notifyFX, intro, THREE, renderer, camera, scene, root, robot, ring, screens };

  let lastFrameT = 0;
  renderer.setAnimationLoop(() => {
    // at most ~60 frames a second: on 120/144 Hz screens the robot was drawn twice as often and starved the page
    const nowF = performance.now(); if (nowF - lastFrameT < 15) return; lastFrameT = nowF;
    const dt = Math.min(clock.getDelta(), 0.05), now = performance.now(), t = now / 1000;
    if (sizeDirty || !lastW) { sizeDirty = false; layout(); }

    // ring spin
    let spinVel = 0;
    if (ringTween) {
      const k = Math.min(1, (now - ringTween.t0) / ringTween.ms), prev = ringAngle;
      ringAngle = lerp(ringTween.from, ringTween.to, ease(k)); spinVel = (ringAngle - prev) / Math.max(dt, 1e-3);
      if (k >= 1) ringTween = null;
    }
    // camera: gentle parallax with the mouse, a small swing while the ring turns
    cam.swing = lerp(cam.swing, clamp(-spinVel * 0.05, -0.12, 0.12), 0.05);
    cam.x = lerp(cam.x, ptr.x * 0.06 + cam.swing, 0.04); cam.y = lerp(cam.y, CAM0.pos.y + ptr.y * 0.03, 0.04);
    camera.position.set(cam.x, cam.y, cam.z); camera.lookAt(cam.x * 0.3, cam.lookY, 0);
    let turnK = 0;
    if (camTurn) { const k = (now - camTurn.t0) / 1500; if (k >= 1) camTurn = null; else { turnK = camTurn.dir * Math.sin(Math.PI * Math.min(1, k * 1.15)) * (1 - k * 0.25); camera.rotateY(-turnK * D2R(6.5)); camera.rotateZ(turnK * D2R(0.8)); } }

    // screens: place on the orbit, billboard to the camera, fade by depth
    const show = ringShow; ring.userData.show = lerp(ring.userData.show ?? show, show, 0.06);
    let trackPos = null;
    if (ring.userData.show <= 0.005) { if (ring.visible) ring.visible = false; } else for (const s of screens) {
      const a = s.i * (Math.PI * 2 / 6) + ringAngle;                     // 0 = in front of the face
      const front = Math.cos(a);
      const wantP = s.route === active ? 0 : 1;
      s.presence = lerp(s.presence, wantP, wantP ? 0.08 : 0.06);
      s.hover = lerp(s.hover, hovered === s ? 1 : 0, 0.15);
      const bob = Math.sin(t * 0.8 + s.i * 1.7) * 0.012;
      s.mesh.position.set(Math.sin(a) * R * (1.0 + 0.28 * front), 0.0 + (1 - front) * 0.25 + bob, front * R * 0.7);
      s.mesh.quaternion.copy(camera.quaternion);
      const sc = (0.78 + 0.22 * (front * 0.5 + 0.5)) * (0.4 + 0.6 * s.presence) * (1 + s.hover * 0.08) * ring.userData.show;
      s.mesh.scale.setScalar(Math.max(sc, 0.0001));
      s.mat.opacity = (0.35 + 0.65 * (front * 0.5 + 0.5)) * s.presence * ring.userData.show;
      s.mesh.visible = s.mat.opacity > 0.01;
      if (s.route === active && ringTween) trackPos = s.mesh.getWorldPosition(tgt);
      if (frame % 30 === s.i * 5) paintScreen(s);
    }
    ring.rotation.z = Math.sin(t * 0.35) * 0.015;

    // robot faces the viewer; torso leads the spin; head tracks the incoming screen, then glances at the panel, then follows the cursor
    root.rotation.y = lerp(root.rotation.y, cam.x * 0.25, 0.05);
    for (const [b, q] of lookBase) b.quaternion.copy(q);
    // the hand IK rewrites arm and finger bones; put back the animation's own pose first, so a gesture that only keys some of them
    // (Success, Explain) is still seen lifting the hand and the arm lets go of the desk
    if (!armBase) { armBase = new Map(); for (const A of arms) A.up.traverse((b) => b.isBone && armBase.set(b, b.quaternion.clone())); }
    for (const [b, q] of armBase) b.quaternion.copy(q);
    mixer.update(dt);
    for (const [b, q] of lookBase) q.copy(b.quaternion);
    for (const [b, q] of armBase) q.copy(b.quaternion);
    twist = lerp(twist, clamp(-spinVel * 0.12 - turnK * 0.22, -0.28, 0.28), 0.08);
    const amt = Bot.busy ? 0.35 : 1;
    if (!ptrIn && now > wander.next) { wander = { x: (Math.random() * 2 - 1) * 0.8, y: Math.random() * 0.5 - 0.2, next: now + 2500 + Math.random() * 3000 }; }
    const idleLook = !ptrIn;
    let tx = (idleLook ? wander.x : ptr.x) * amt, ty = (idleLook ? wander.y : ptr.y) * amt;
    if (asleep()) { tx = 0; ty = 0; }
    if (glance && now < glance.until) { tx = glance.x; ty = glance.y; }
    else if (trackPos) { tx = clamp(trackPos.x / 1.2, -1, 1); ty = 0.15; }
    else if (now - typeT < 1400 && !asleep()) { tx = -0.6; ty = -0.35; }
    else if (glanceT0 && now > glanceT0 && now < glanceT0 + 1500) { tx = -0.9; ty = -0.1; }
    look.x = lerp(look.x, tx, 0.08); look.y = lerp(look.y, ty, 0.08);
    addLook(bones.chest, twist, 0);
    addLook(bones.neck, look.x * D2R(10) + twist * 0.5, -look.y * D2R(4));
    addLook(bones.head, look.x * D2R(18), -look.y * D2R(9));
    if (intro.sleep > 0.001) { addLook(bones.neck, 0, intro.sleep * D2R(14)); addLook(bones.head, 0, intro.sleep * D2R(20)); }
    addLook(bones.chest, 0, Math.sin(t * 1.5) * 0.012);                                  // breathing
    typeK = lerp(typeK, now - typeT < 1400 && !asleep() ? 1 : 0, 0.05); if (typeK > 0.01) addLook(bones.chest, 0, typeK * 0.05);   // leans in to listen while you type
    restHands(t);
    const eyesOn = eyeMode ? true : (eyes.base[0] ? eyes.base[0].visible : true);
    eyeGlows.forEach((g) => { g.visible = eyesOn; g.material.opacity = Math.min(1, 0.75 + 0.1 * Math.sin(t * 2.1) + voiceK * 0.25); g.scale.setScalar((g.userData.s0 ??= g.scale.x) * (1 + voiceK * 0.35)); });
    const voice = now < talking ? 0.5 + 0.5 * Math.abs(Math.sin(t * 17) * Math.sin(t * 6.1 + 1)) : 0;   // a talking envelope
    voiceK = lerp(voiceK, voice, 0.35);
    if (emblemGlow) { emblemGlow.material.opacity = 0.35 + 0.12 * Math.sin(t * 1.2) + voiceK * 0.5; emblemGlow.scale.setScalar((emblemGlow.userData.s0 ??= emblemGlow.scale.x) * (1 + voiceK * 0.45)); }

    // blink
    if (!eyeMode && now > blinkAt) { eyes.base.forEach((o) => (o.visible = false)); if (now > blinkAt + 110) { eyes.base.forEach((o) => (o.visible = true)); blinkAt = now + 2600 + Math.random() * 3800; } }
    const speakK = now < talking ? 0.9 + 0.1 * Math.sin(now / 260) : 1;
    glowMats.forEach((m) => (m.emissiveIntensity = m.userData.base * (/emblem/.test(m.name) ? 1 + voiceK * 1.4 : speakK)));

    // stage life
    ringMat.opacity = 0.4 + Math.sin(t * 1.3) * 0.12;
    haloDash.rotation.z -= dt * 0.08; haloInner.rotation.z += dt * 0.05; haloMain.material.opacity = 0.85 + Math.sin(t * 0.9) * 0.15; haloCrown.material.opacity = 0.8 + Math.sin(t * 0.6) * 0.2;
    podGlow.forEach((g, i) => (g.material.opacity = Math.min(1, (g.userData.o ?? 1) * (0.82 + 0.18 * Math.sin(t * 1.4 + i)) * nightBoost)));
    comets.forEach((c) => { c.rotation.z += dt * c.userData.sp; });
    notifyFX.update(now, t); listenFX.update(t, dt);
    holo.tick(t, now); tholo.update(t, dt); scan.update(now, dt); updateFlash(now); holo.near.forEach((m, i) => { m.position.y = 1.85 + Math.sin(t * 0.8 + i * 2) * 0.03; });
    climbers.forEach((m) => { const u = (t * m.userData.sp + m.userData.ph) % 1; m.position.y = 0.2 + u * 5.4; m.material.opacity = Math.sin(u * Math.PI); });
    // the two blue rim lights circle slowly behind the robot: moving highlights at no extra shading cost
    rim.position.set(Math.cos(t * 0.35) * 3.2, 2.4 + Math.sin(t * 0.5) * 0.6, -2.2 + Math.sin(t * 0.35) * 1.2);
    rim2.position.set(-Math.cos(t * 0.27) * 3.2, 1.8 + Math.cos(t * 0.4) * 0.5, -2.0 + Math.cos(t * 0.27) * 1.2);
    rim.intensity = 3.4 + Math.sin(t * 0.9) * 0.6; rim2.intensity = 3.0 + Math.cos(t * 0.7) * 0.5;
    scene.environmentRotation.y = Math.sin(t * 0.18) * 0.35;
    if (Math.abs(offX - offT) > 0.5) { offX += (offT - offX) * 0.08; applyView(); }
    floorRings.forEach((m, i) => (m.material.opacity = m.userData.o * (0.75 + 0.25 * Math.sin(t * 0.9 - i * 0.8))));
    motes.rotation.y += dt * 0.012;
    if (pulse.userData.t0) {
      const k = (now - pulse.userData.t0) / 1200;
      if (k < 1) { pulse.scale.setScalar(1 + k * 2.4); pulse.material.opacity = 0.5 * (1 - k); } else { pulse.material.opacity = 0; pulse.userData.t0 = 0; }
    }
    if (!sub.hidden && bones.head) {
      // the bubble sits beside the head (left on the dashboard, right on the inner pages), above it only when there is no room
      bones.head.getWorldPosition(headWorld); headWorld.y += 0.06; headWorld.project(camera);
      const hx = (headWorld.x * 0.5 + 0.5) * innerWidth, hy = (-headWorld.y * 0.5 + 0.5) * innerHeight, gap = 0.04 * innerWidth;
      const side = document.body.dataset.route === 'dashboard' ? 'l' : innerWidth - hx > 300 + gap ? 'r' : 't';
      if (sub.dataset.side !== side) sub.dataset.side = side;
      sub.style.left = `${side === 'l' ? hx - gap : side === 'r' ? hx + gap : hx}px`;
      sub.style.top = `${side === 't' ? hy - 0.07 * innerHeight : hy}px`;
    }
    brain.update();
    updateIntro(now, t, dt);
    frame++;
    fpsN++; if (now - fpsT0 > 2000) { const fps = fpsN * 1000 / (now - fpsT0); fpsN = 0; fpsT0 = now;
      if (fps < 48 && quality > 0.75 && !document.hidden) { quality = Math.max(0.75, quality - 0.05); renderer.setPixelRatio(quality); lastW = 0; } }
    renderer.render(scene, camera);
  });
}

boot().catch((err) => { bootDone(); console.warn('3D robot unavailable, keeping the 2D robot:', err); document.body.classList.remove('bot3d'); document.getElementById('world')?.remove(); });
