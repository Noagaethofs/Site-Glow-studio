// Travelling 3D de la page d'accueil : la caméra avance dans le décor au rythme du défilement
// et s'arrête devant chaque animal (Yellow, Plume, Espoir, le 3e lapin, puis les hamsters).
// Script classique (et non module) pour fonctionner aussi en ouvrant le fichier en local.
(async () => {
const fallback = msg => {
  const f = document.getElementById('fallback');
  f.textContent = msg;
  f.style.display = 'grid';
};
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const small = Math.min(innerWidth, innerHeight) < 700;
let THREE;
try {
  // window.THREE est fourni directement dans la version « fichier unique »
  THREE = window.THREE || await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
} catch (e) {
  fallback("Le travelling 3D n'a pas pu se charger. Ouvrez la page dans Safari ou Chrome, avec une connexion internet.");
  return;
}

const canvas = document.getElementById('scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (e) {
  fallback("La 3D n'est pas disponible sur cet appareil.");
  return;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const SKY = new THREE.Color('#ffd9e6');
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 22, 70);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);

// Lumières
scene.add(new THREE.HemisphereLight('#ffffff', '#7ee0c3', 1.6));
const sun = new THREE.DirectionalLight('#fff1d6', 2.2);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

// Matériaux « cartoon » avec contour noir (comme les cartes de la DA)
const grad = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const mats = {};
const toon = c => mats[c] ||= new THREE.MeshToonMaterial({ color: c, gradientMap: grad });
const outlineMat = new THREE.MeshBasicMaterial({ color: '#111', side: THREE.BackSide });

function part(parent, geo, color, { p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0], outline = 1.07, shadow = true } = {}) {
  const m = new THREE.Mesh(geo, toon(color));
  m.position.set(...p); m.scale.set(...s); m.rotation.set(...r);
  m.castShadow = shadow;
  if (outline) { const o = new THREE.Mesh(geo, outlineMat); o.scale.setScalar(outline); m.add(o); }
  parent.add(m);
  return m;
}
// Géométries partagées : une même forme n'est créée qu'une fois
const geoCache = new Map();
const cached = (key, make) => geoCache.get(key) || geoCache.set(key, make()).get(key);
const sph = (r, w = 24) => cached(`s${r}/${w}`, () => new THREE.SphereGeometry(r, w, Math.round(w * .75)));
const cyl = (r1, r2, h) => cached(`c${r1}/${r2}/${h}`, () => new THREE.CylinderGeometry(r1, r2, h, 16));
const cap = (r, l) => cached(`p${r}/${l}`, () => new THREE.CapsuleGeometry(r, l, 8, 16));
const box = (x, y, z) => cached(`b${x}/${y}/${z}`, () => new THREE.BoxGeometry(x, y, z));

// Beaucoup de petits objets identiques (fleurs, paille) : dessinés en une seule fois
function scatter(geo, color, items) {
  const mesh = new THREE.InstancedMesh(geo, toon(color), items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  items.forEach(([x, y, z, ry = 0], i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, ry, 0)), one)));
  scene.add(mesh);
  return mesh;
}

// Chemin : légère courbe
const pathX = z => Math.sin(z * 0.07) * 1.2;

// Sol vallonné
const groundGeo = new THREE.PlaneGeometry(120, 160, 120, 160);
groundGeo.rotateX(-Math.PI / 2);
const pos = groundGeo.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), z = pos.getZ(i) - 40;
  const d = Math.abs(x - pathX(z));
  const hills = Math.sin(x * .18) * Math.cos(z * .12) * 1.4 + Math.sin(z * .05 + x * .07) * 1.2;
  pos.setY(i, hills * THREE.MathUtils.smoothstep(d, 4, 14));
}
groundGeo.translate(0, 0, -40);
groundGeo.computeVertexNormals();
const ground = new THREE.Mesh(groundGeo, toon('#7ee0c3'));
ground.receiveShadow = true;
scene.add(ground);

// Sentier
const pathPts = [];
for (let z = 12; z >= -100; z -= 2) pathPts.push(new THREE.Vector3(pathX(z), 0.02, z));
const pathCurve = new THREE.CatmullRomCurve3(pathPts);
const pathGeo = new THREE.TubeGeometry(pathCurve, 200, 1.1, 8, false);
pathGeo.scale(1, 0.02, 1);
const path = new THREE.Mesh(pathGeo, toon('#ffe7a8'));
path.receiveShadow = true;
scene.add(path);

// Décor : arbres pop, fleurs, nuages
const rand = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const canopy = ['#2340ff', '#ff8fb8', '#ffd23f', '#5ccfae'];
for (let i = 0; i < 46; i++) {
  const z = 10 - i * 2.4 - rand() * 2;
  const side = i % 2 ? 1 : -1;
  const x = pathX(z) + side * (6 + rand() * 12);
  const t = new THREE.Group();
  t.position.set(x, 0, z);
  const h = 1.2 + rand() * 1.2;
  part(t, cyl(.12, .16, h), '#7a4b2a', { p: [0, h / 2, 0] });
  const col = canopy[i % canopy.length];
  if (rand() > .5) part(t, sph(.9 + rand() * .5), col, { p: [0, h + .6, 0], outline: 1.04 });
  else part(t, new THREE.ConeGeometry(.9, 2.2, 16), col, { p: [0, h + 1, 0], outline: 1.04 });
  scene.add(t);
}
const flowerCols = ['#ffffff', '#ff8fb8', '#ffd23f', '#2340ff'];
const flowers = flowerCols.map(() => []);
for (let i = 0; i < 220; i++) {
  const z = 10 - rand() * 90;
  const side = rand() > .5 ? 1 : -1;
  flowers[i % 4].push([pathX(z) + side * (1.6 + rand() * 7), .08, z]);
}
flowers.forEach((items, i) => scatter(sph(.07, 8), flowerCols[i], items));
for (let i = 0; i < 9; i++) {
  const c = new THREE.Group();
  c.position.set(-30 + rand() * 60, 12 + rand() * 6, -20 - rand() * 60);
  for (let j = 0; j < 4; j++) part(c, sph(1 + rand()), '#ffffff', { p: [j * 1.3 - 2, rand() * .6, rand()], outline: 1.03, shadow: false });
  scene.add(c);
}
part(scene, sph(5), '#ffd23f', { p: [14, 20, -95], outline: 1.03, shadow: false });

// ===== Décor inspiré des vrais lieux =====
const WOOD = '#c99b62', WOOD_DARK = '#a77a47', PLANK = '#bdb6ad', STRAW = '#ead27f';

// L'allée de Yellow : une palette en bois à gauche, un mur de planches grises à droite, de la paille au sol
function pallet(z0, len, side) {
  const g = new THREE.Group();
  const x = pathX(z0) + side * 2.5;
  for (let i = 0; i < 6; i++) part(g, box(.08, .1, len), WOOD, { p: [0, .18 + i * .2, 0], outline: 1.1 });
  for (const dz of [-len / 2 + .1, 0, len / 2 - .1]) part(g, box(.14, 1.3, .14), WOOD_DARK, { p: [0, .65, dz] });
  g.position.set(x, 0, z0 - len / 2);
  scene.add(g);
}
function plankWall(z0, len, side) {
  const g = new THREE.Group();
  const n = Math.round(len / .32);
  for (let i = 0; i < n; i++) part(g, box(.06, 1.25 + (i % 3) * .04, .3), PLANK, { p: [0, .64, -i * .32], outline: 1.06 });
  g.position.set(pathX(z0) + side * 3.1, 0, z0);
  scene.add(g);
}
pallet(-6.5, 5, -1);
plankWall(-6.5, 5.5, 1);
const straw = [];
for (let i = 0; i < 40; i++) { // brins de paille dans l'allée
  const z = -6 - rand() * 6;
  straw.push([pathX(z) + (rand() - .5) * 4.4, .03, z, rand() * 3]);
}

// L'enclos des lapins : clôture basse en bois, bac de salade, tubes rouges, balle verte, rampe
function woodFence(z0, z1, side) {
  for (let z = z0; z >= z1; z -= 1.3) {
    const x = pathX(z) + side * 3.3;
    part(scene, box(.12, .7, .12), WOOD_DARK, { p: [x, .35, z] });
    if (z - 1.3 >= z1) for (const y of [.25, .55]) part(scene, box(.06, .09, 1.3), WOOD, { p: [x, y, z - .65], outline: 1.15 });
  }
}
woodFence(-17, -37, -1); woodFence(-17, -37, 1);

function saladBin(x, z) {
  const g = new THREE.Group();
  part(g, box(.9, .28, .5), '#b8c0c4', { p: [0, .14, 0] });
  for (let i = 0; i < 9; i++) part(g, sph(.1 + rand() * .04, 10), i % 2 ? '#7fd36a' : '#5cb85a', { p: [(rand() - .5) * .7, .3, (rand() - .5) * .3], s: [1, .55, 1], outline: 1.04 });
  g.position.set(x, 0, z); g.rotation.y = .3;
  scene.add(g);
}
function redTubes(x, z) {
  const g = new THREE.Group();
  [[0, 0, 1.3], [.32, .12, 1.05], [-.28, .18, .9], [.08, -.3, 1.15]].forEach(([dx, dz, h]) => {
    part(g, cyl(.13, .13, h), '#e2553f', { p: [dx, h / 2, dz] });
    for (let y = .08; y < h; y += .12) part(g, new THREE.TorusGeometry(.13, .018, 6, 18), '#c94532', { p: [dx, y, dz], r: [Math.PI / 2, 0, 0], outline: 0, shadow: false });
  });
  g.position.set(x, 0, z);
  scene.add(g);
}
function ramp(x, z) {
  const g = new THREE.Group();
  part(g, box(.5, .05, 1.4), WOOD, { p: [0, .3, 0], r: [.42, 0, 0] });
  for (let i = 0; i < 6; i++) part(g, box(.5, .04, .04), WOOD_DARK, { p: [0, .06 + i * .1, .55 - i * .22], outline: 0 });
  g.position.set(x, 0, z);
  scene.add(g);
}
saladBin(pathX(-22.3) - 1.0, -22.3);
redTubes(pathX(-29.5) + 2.6, -29.5);
part(scene, sph(.28), '#9be05a', { p: [pathX(-28.6) + 2.4, .28, -28.6] }); // la balle verte
ramp(pathX(-33) - 2.6, -33);
for (let i = 0; i < 60; i++) { // paille dans l'enclos
  const z = -18 - rand() * 18;
  straw.push([pathX(z) + (rand() - .5) * 6, .03, z, rand() * 3]);
}
scatter(box(.02, .02, .25), STRAW, straw);

// ===== Animaux, d'après leurs vraies caractéristiques =====
const anims = [];

// Yellow : golden retriever crème, assis, collier rose
function makeYellow() {
  const g = new THREE.Group();
  const fur = '#f0d4a0', ear = '#dcae6c', light = '#f9ead0';
  part(g, cap(.3, .45), fur, { p: [0, .62, -.05], r: [Math.PI / 2 - .5, 0, 0] });
  for (const s of [1, -1]) {
    part(g, cyl(.08, .07, .5), fur, { p: [s * .16, .27, .22] });
    part(g, sph(.17), fur, { p: [s * .2, .25, -.22], s: [.8, .9, 1.2] });
    part(g, sph(.07), light, { p: [s * .16, .03, .27], s: [1, .6, 1.3] });
  }
  part(g, sph(.2), light, { p: [0, .78, .17], s: [1, 1.1, .7], outline: 0 }); // poitrail clair
  const head = new THREE.Group(); head.position.set(0, 1.12, .2); g.add(head);
  part(head, sph(.3), fur);
  part(head, sph(.15), light, { p: [0, -.08, .25], s: [1, .8, 1.25] });
  part(head, sph(.06), '#2a2220', { p: [0, -.02, .43], outline: 0 });
  for (const s of [1, -1]) {
    part(head, sph(.045), '#2a2220', { p: [s * .12, .07, .25], outline: 0 });
    part(head, sph(.016), '#fff', { p: [s * .12 + .012, .085, .29], outline: 0 });
    part(head, sph(.17), ear, { p: [s * .28, -.04, -.02], s: [.38, 1.05, .7], r: [0, 0, s * .22] });
  }
  part(head, new THREE.TorusGeometry(.21, .04, 8, 24), '#ff8fb8', { p: [0, -.26, -.05], r: [Math.PI / 2 - .25, 0, 0] });
  const tail = new THREE.Group(); tail.position.set(0, .35, -.42); g.add(tail);
  part(tail, cap(.06, .3), fur, { p: [0, .05, -.18], r: [-1.1, 0, 0] });
  anims.push(t => {
    tail.rotation.y = Math.sin(t * 9) * .7;
    head.rotation.z = Math.sin(t * 1.2) * .14;
    head.rotation.x = Math.sin(t * .9) * .05;
  });
  g.scale.setScalar(1.15);
  return g;
}

// Lapin tête de lion : crinière autour de la tête (Plume tricolore, Espoir gris)
function makeLionhead({ fur, mane, earCol, patches = [], seed = 0, size = 1.4 }) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  part(body, sph(.32), fur, { p: [0, .3, -.06], s: [1, .88, 1.15] });
  part(body, sph(.1), mane, { p: [0, .32, -.42] });
  for (const s of [1, -1]) part(body, sph(.09), fur, { p: [s * .13, .06, .22], s: [1, .6, 1.5] });
  for (const pt of patches) part(body, sph(pt.r), pt.c, { p: pt.p, s: pt.s || [1, 1, 1], outline: 0 });
  const head = new THREE.Group(); head.position.set(0, .66, .18); body.add(head);
  part(head, sph(.22), fur);
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2;
    part(head, sph(.09), mane, { p: [Math.cos(a) * .22, Math.sin(a) * .2 + .02, -.06], outline: 1.04 });
  }
  const nose = part(head, sph(.035), '#ff8fb8', { p: [0, -.04, .215], outline: 0 });
  for (const s of [1, -1]) {
    part(head, sph(.04), '#1d1a1a', { p: [s * .1, .04, .17], outline: 0 });
    part(head, sph(.014), '#fff', { p: [s * .1 + .012, .055, .2], outline: 0 });
  }
  const ears = [];
  for (const s of [1, -1]) {
    const e = new THREE.Group(); e.position.set(s * .08, .17, -.02); head.add(e);
    part(e, cap(.055, .16), earCol, { p: [0, .12, 0], s: [1, 1, .55] });
    e.rotation.z = -s * .2; ears.push(e);
  }
  anims.push(t => {
    const tt = t + seed;
    nose.scale.setScalar(1 + Math.max(0, Math.sin(tt * 9)) * .25);
    ears[0].rotation.x = Math.sin(tt * 2.6) * .15;
    ears[1].rotation.x = Math.sin(tt * 2.6 + 1) * .15;
    body.position.y = Math.max(0, Math.sin(tt * 2)) ** 8 * .14;
    head.rotation.y = Math.sin(tt * .8) * .2;
  });
  g.scale.setScalar(size);
  return g;
}
const makePlume = () => makeLionhead({
  fur: '#f4e8d6', mane: '#efe0c8', earCol: '#b7a493', seed: 0, size: 1.25, // 6 mois : un peu plus petit
  patches: [
    { c: '#3b3030', r: .1, p: [-.1, .68, .36], s: [.6, 1.1, .3] },  // tache sombre sur le visage
    { c: '#a06d47', r: .16, p: [.18, .42, -.05], s: [.6, .7, 1] },  // tache rousse sur le flanc
    { c: '#3b3030', r: .12, p: [.05, .5, -.3], s: [1, .6, .8] }     // tache sombre sur le dos
  ]
});
const makeEspoir = () => makeLionhead({ fur: '#9d9ca9', mane: '#b9b8c4', earCol: '#8a8997', seed: 2, size: 1.45 });

function makeRabbit(fur, inner, seed) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  part(body, sph(.24), fur, { p: [0, .24, -.04], s: [1, .9, 1.15] });
  part(body, sph(.08), '#ffffff', { p: [0, .26, -.3] });
  for (const s of [1, -1]) part(body, sph(.07), fur, { p: [s * .1, .05, .16], s: [1, .6, 1.5] });
  const head = new THREE.Group(); head.position.set(0, .46, .16); body.add(head);
  part(head, sph(.16), fur);
  part(head, sph(.03), '#ff8fb8', { p: [0, -.02, .155], outline: 0 });
  const ears = [];
  for (const s of [1, -1]) {
    part(head, sph(.03), '#111', { p: [s * .08, .04, .12], outline: 0 });
    part(head, sph(.01), '#fff', { p: [s * .08 + .008, .05, .145], outline: 0 });
    const e = new THREE.Group(); e.position.set(s * .06, .12, -.02); head.add(e);
    part(e, cap(.045, .2), fur, { p: [0, .14, 0], s: [1, 1, .55] });
    part(e, cap(.025, .16), inner, { p: [0, .14, .018], s: [1, 1, .4], outline: 0 });
    e.rotation.z = -s * .15;
    ears.push(e);
  }
  anims.push(t => {
    const tt = t + seed;
    body.position.y = Math.max(0, Math.sin(tt * 2.2)) ** 6 * .12;
    ears[0].rotation.x = Math.sin(tt * 3) * .12;
    ears[1].rotation.x = Math.sin(tt * 3 + 1) * .12 + (Math.sin(tt * .7) > .9 ? .5 : 0);
    head.rotation.y = Math.sin(tt * .8) * .2;
  });
  g.scale.setScalar(1.35);
  return g;
}

function makeHamster(fur, belly, seed) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  part(body, sph(.17), fur, { p: [0, .15, 0], s: [1.05, .9, 1.2] });
  part(body, sph(.12), belly, { p: [0, .12, .08], s: [1, .9, 1], outline: 0 });
  for (const s of [1, -1]) {
    part(body, sph(.045), fur, { p: [s * .09, .28, .06] });
    part(body, sph(.022), '#111', { p: [s * .06, .2, .18], outline: 0 });
    part(body, sph(.045), belly, { p: [s * .1, .14, .15], outline: 0 });
  }
  part(body, sph(.018), '#ff8fb8', { p: [0, .16, .21], outline: 0 });
  anims.push(t => {
    const tt = t + seed;
    body.scale.set(1 + Math.sin(tt * 6) * .02, 1 - Math.sin(tt * 6) * .02, 1);
    body.rotation.y = Math.sin(tt * .9) * .3;
  });
  g.scale.setScalar(1.7);
  return g;
}

function place(obj, z, side, face = 0) {
  obj.position.set(pathX(z) + side, 0, z);
  obj.rotation.y = face;
  scene.add(obj);
  return obj;
}

place(makeYellow(), -10, 1.6, -0.6);
place(makePlume(), -22, -1.6, 0.6);
place(makeEspoir(), -28, 1.6, -0.6);
place(makeRabbit('#a8724c', '#f3c9a6', 4), -34, -1.6, 0.6); // 3e lapin : caractéristiques à venir
// Les hamsters sur un coussin (caractéristiques à venir)
const cushion = part(scene, cyl(.9, .95, .14), '#ff8fb8', { p: [pathX(-46) + 1.2, .07, -46], outline: 1.02 });
cushion.receiveShadow = true;
place(makeHamster('#e6a85c', '#fff3e0', 0), -46, 0.85, 0.3).position.y = .14;
place(makeHamster('#e8e2d8', '#ffffff', 3), -46.2, 1.55, -0.3).position.y = .14;

// ===== Trajectoire caméra : une étape par animal =====
const V = (x, y, z) => new THREE.Vector3(pathX(z) + x, y, z);
const keys = [
  { p: V(0, 3.4, 8),       t: V(0, 1.2, -12) },     // 0 intro
  { p: V(-.3, 1.5, -5.6),  t: V(1.7, .85, -10) },   // 1 chien
  { p: V(.3, 1.1, -18.6),  t: V(-1.6, .45, -22) },  // 2 lapin 1
  { p: V(-.3, 1.1, -24.6), t: V(1.6, .45, -28) },   // 3 lapin 2
  { p: V(.3, 1.1, -30.6),  t: V(-1.6, .45, -34) },  // 4 lapin 3
  { p: V(.6, 1.25, -42.6), t: V(1.2, .3, -46.1) },  // 5 hamsters
];
const camCurve = new THREE.CatmullRomCurve3(keys.map(k => k.p), false, 'centripetal');
const tgtCurve = new THREE.CatmullRomCurve3(keys.map(k => k.t), false, 'centripetal');
const N = keys.length - 1;
const smoother = x => x * x * x * (x * (x * 6 - 15) + 10);

// Défilement → progression
const travel = document.getElementById('accueil');
const intro = document.getElementById('intro');
const hint = document.getElementById('hint');
const caps = [...document.querySelectorAll('.cap')];
const dots = [...document.querySelectorAll('#rail span')];
let target = 0, current = 0;
function readScroll() {
  const r = travel.getBoundingClientRect();
  const span = r.height - innerHeight;
  target = THREE.MathUtils.clamp(-r.top / span, 0, 1);
}
addEventListener('scroll', readScroll, { passive: true });

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 1 ? 62 : 45;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize(); readScroll();

const clock = new THREE.Clock();
const tmp = new THREE.Vector3();
let visible = true, running = false;

function frame() {
  if (!visible || document.hidden) { running = false; return; }
  const still = reduceMotion.matches;
  const t = still ? 0 : clock.getElapsedTime();
  current += (target - current) * (still ? 1 : 0.08);
  const k = current * N;
  const i = Math.min(Math.floor(k), N - 1);
  const u = (i + smoother(k - i)) / N;
  camera.position.copy(camCurve.getPoint(u));
  camera.position.y += Math.sin(t * .8) * .03; // léger mouvement « caméra à l'épaule »
  camera.lookAt(tgtCurve.getPoint(u));

  sun.position.copy(camera.position).add(tmp.set(6, 12, 4));
  sun.target.position.copy(camera.position).add(tmp.set(0, 0, -6));

  for (const a of anims) a(t);

  // Textes synchronisés avec la caméra
  intro.style.opacity = Math.max(0, 1 - k * 2.2);
  intro.style.transform = `translateY(${-k * 60}px)`;
  intro.style.pointerEvents = k < .3 ? 'auto' : 'none';
  hint.style.opacity = k < .15 ? 1 : 0;
  const near = Math.round(k);
  caps.forEach(c => c.classList.toggle('on', +c.dataset.k === near && Math.abs(k - near) < .3));
  dots.forEach((d, j) => d.classList.toggle('on', j === Math.min(near, N)));

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
function start() {
  if (running || !visible || document.hidden) return;
  running = true;
  requestAnimationFrame(frame);
}
// On ne calcule rien quand l'accueil n'est pas à l'écran ou que l'onglet est caché (batterie, chauffe)
new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(travel);
document.addEventListener('visibilitychange', start);
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  visible = false;
  fallback("La 3D s'est interrompue. Rechargez la page pour la relancer.");
});
start();

// Aller directement à une étape (0 = début, 1 = fin) : utile pour les aperçus et les tests
window.__jump = p => { target = current = p; start(); };
})();
