/* =========================================================
   태양계 3D · Three.js r170
   - 공전 주기 · 자전 주기 · 자전축 기울기: NASA Planetary Fact Sheet 실제 값
   - 거리 · 크기: 화면에 담기 위한 압축 스케일 (실제 비율 아님)
   - 텍스처: 모두 코드로 생성 (외부 이미지 없음)
   ========================================================= */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.getElementById('s3d-stage');

/* ---------- 데이터 (NASA) ----------
   au: 평균 거리, d: 적도 지름 km, orbit: 공전 주기(일), spin: 자전 주기(일),
   tilt: 자전축 기울기(°, 90° 넘으면 역방향 자전) */
const BODIES = [
  { key: 'mercury', name: '수성', en: 'Mercury', type: '지구형', au: 0.387, d: 4879,   orbit: 87.97,  spin: 58.65, tilt: 0.03,  c: ['#C9C2B8', '#6E6760'], tex: 'rocky',
    fact: '대기가 거의 없어 낮 약 430 °C, 밤 약 −180 °C. 하루(자전 1회)가 약 59일로 매우 느립니다.' },
  { key: 'venus',   name: '금성', en: 'Venus',   type: '지구형', au: 0.723, d: 12104,  orbit: 224.70, spin: 243.02, tilt: 177.4, c: ['#F3DDA6', '#B08A4A'], tex: 'cloudy',
    fact: '자전축이 177.4° 뒤집혀 있어 다른 행성과 반대로 자전합니다. 자전 1회(243일)가 공전 1회(225일)보다 깁니다.' },
  { key: 'earth',   name: '지구', en: 'Earth',   type: '지구형', au: 1.000, d: 12756,  orbit: 365.26, spin: 0.997, tilt: 23.44, c: ['#8EC5FF', '#1F5FAF'], tex: 'earth',
    fact: '자전축이 23.44° 기울어 계절이 생깁니다. 회색 위성은 달(공전 주기 약 27.3일)입니다.' },
  { key: 'mars',    name: '화성', en: 'Mars',    type: '지구형', au: 1.524, d: 6792,   orbit: 686.98, spin: 1.026, tilt: 25.19, c: ['#F0A07A', '#A2482A'], tex: 'mars',
    fact: '자전축 기울기(25.19°)와 하루 길이(약 24시간 37분)가 지구와 비슷해 계절 변화가 있습니다.' },
  { key: 'jupiter', name: '목성', en: 'Jupiter', type: '가스 거성', au: 5.203, d: 142984, orbit: 4332.6, spin: 0.414, tilt: 3.13, c: ['#F1D3AE', '#A9764B'], tex: 'jupiter',
    fact: '하루가 약 9시간 56분으로 태양계에서 가장 빨리 자전합니다. 그래서 적도 쪽이 불룩합니다.' },
  { key: 'saturn',  name: '토성', en: 'Saturn',  type: '가스 거성', au: 9.537, d: 120536, orbit: 10759,  spin: 0.444, tilt: 26.73, c: ['#F4E3B5', '#B99A5C'], tex: 'saturn', ring: true,
    fact: '고리는 적도면에 놓여 있어 자전축(26.73°)과 함께 기울어집니다. 평균 밀도는 물보다 낮습니다.' },
  { key: 'uranus',  name: '천왕성', en: 'Uranus', type: '얼음 거성', au: 19.19, d: 51118, orbit: 30689, spin: 0.718, tilt: 97.77, c: ['#C8F1F4', '#5FAFB8'], tex: 'ice',
    fact: '자전축이 97.77° 기울어 옆으로 누운 채 공전합니다. 화면에서 기울어진 축을 확인해 보세요.' },
  { key: 'neptune', name: '해왕성', en: 'Neptune', type: '얼음 거성', au: 30.07, d: 49528, orbit: 60182, spin: 0.671, tilt: 28.32, c: ['#9DB8FF', '#2F4FB8'], tex: 'ice2',
    fact: '한 번 공전하는 데 약 165년이 걸립니다. 1846년 발견 이후 2011년에 처음으로 공전 1회를 마쳤습니다.' }
];

/* 압축 스케일: 거리는 제곱근, 크기는 제곱근 (지구 반지름 = 1) */
const distOf = au => 16 + 24 * Math.sqrt(au);
const radOf  = d  => Math.sqrt(d / 12756);
const SUN_R = 7;

/* ---------- 렌더러 ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(stage.clientWidth, stage.clientHeight);
labelRenderer.domElement.className = 's3d-labels';
stage.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#02050D');

const camera = new THREE.PerspectiveCamera(50, stage.clientWidth / stage.clientHeight, 0.1, 6000);
const HOME = new THREE.Vector3(0, 95, 205);
camera.position.copy(HOME);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.06;
controls.minDistance = 4; controls.maxDistance = 900;
controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.15;

/* ---------- 후처리: 블룸(태양 광채) ---------- */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(stage.clientWidth, stage.clientHeight), 1.1, 0.6, 0.82);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------- 절차적 텍스처 ---------- */
function rand(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function makeTexture(kind, [c1, c2], seed = 1) {
  const w = 1024, h = 512, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), r = rand(seed * 9301 + 49297);
  const grad = (y0, y1, a, b) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; };
  g.fillStyle = c1; g.fillRect(0, 0, w, h);

  const blobs = (n, colors, rmin, rmax, alpha) => {
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h, rad = rmin + r() * (rmax - rmin);
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const col = colors[Math.floor(r() * colors.length)];
      gr.addColorStop(0, col); gr.addColorStop(1, 'transparent');
      g.globalAlpha = alpha; g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
      if (x < rad) { g.beginPath(); g.arc(x + w, y, rad, 0, Math.PI * 2); g.fill(); }   // 좌우 이음매
      if (x > w - rad) { g.beginPath(); g.arc(x - w, y, rad, 0, Math.PI * 2); g.fill(); }
    }
    g.globalAlpha = 1;
  };
  const bands = (colors, n, wobble) => {
    for (let i = 0; i < n; i++) {
      const y = (i / n) * h, bh = h / n * (0.6 + r() * 0.9);
      g.fillStyle = colors[i % colors.length]; g.globalAlpha = 0.35 + r() * 0.4;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * Math.PI * 2 * (2 + i % 3) + i) * wobble);
      g.lineTo(w, y + bh); g.lineTo(0, y + bh); g.fill();
    }
    g.globalAlpha = 1;
  };
  const craters = (n, dark, light) => {
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = h * 0.08 + r() * h * 0.84, rad = 2 + Math.pow(r(), 3) * 26;
      g.globalAlpha = 0.5; g.fillStyle = dark; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.35; g.strokeStyle = light; g.lineWidth = Math.max(1, rad * 0.15); g.beginPath(); g.arc(x - rad * .12, y - rad * .12, rad, 0, Math.PI * 2); g.stroke();
    }
    g.globalAlpha = 1;
  };

  switch (kind) {
    case 'rocky':   blobs(60, ['#8f8880', '#5c5650', '#b5aea5'], 20, 90, .35); craters(420, '#4a4540', '#d8d1c8'); break;
    case 'moon':    blobs(40, ['#6d6d70', '#9a9a9e'], 30, 120, .45); craters(380, '#505055', '#d0d0d4'); break;
    case 'cloudy':  g.fillStyle = grad(0, h, '#e9cf98', '#c89c5a'); g.fillRect(0, 0, w, h); bands(['#f6e4b8', '#d9b273', '#efd7a3'], 18, 14); blobs(80, ['#fff1cf', '#c79a5c'], 30, 120, .25); break;
    case 'earth':
      g.fillStyle = grad(0, h, '#1b4f9c', '#0f3a7a'); g.fillRect(0, 0, w, h);
      blobs(26, ['#3f8f4a', '#5b9a46', '#a48d55', '#2f7a3e'], 40, 140, .95);   // 대륙
      g.fillStyle = '#f2f6fb'; g.fillRect(0, 0, w, h * 0.05); g.fillRect(0, h * 0.95, w, h * 0.05);   // 극관
      blobs(140, ['#ffffff'], 10, 60, .28);   // 구름
      break;
    case 'mars':    g.fillStyle = grad(0, h, '#c8673f', '#9b4426'); g.fillRect(0, 0, w, h); blobs(70, ['#6e2e1a', '#d98a5c', '#8a3a20'], 20, 110, .45); craters(120, '#7a3420', '#e3a07a');
                    g.fillStyle = '#f3ece6'; g.globalAlpha = .9; g.fillRect(0, 0, w, h * 0.035); g.fillRect(0, h * 0.965, w, h * 0.035); g.globalAlpha = 1; break;
    case 'jupiter': bands(['#f1d9b5', '#c58b55', '#e8c9a0', '#9c6b45', '#f5e6cc', '#b5784a'], 22, 6);
                    { const x = w * 0.62, y = h * 0.64; g.save(); g.translate(x, y); g.scale(1.9, 1);   // 대적점
                      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 26); gr.addColorStop(0, '#c4542e'); gr.addColorStop(.7, '#b8664a'); gr.addColorStop(1, 'transparent');
                      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2); g.fill(); g.restore(); } break;
    case 'saturn':  bands(['#f4e3b5', '#d9bd85', '#efdcae', '#c7a66b', '#f7ebc9'], 26, 3); break;
    case 'ice':     g.fillStyle = grad(0, h, '#bfeef2', '#7cc3cb'); g.fillRect(0, 0, w, h); bands(['#c9f1f4', '#a5dde3'], 12, 2); break;
    case 'ice2':    g.fillStyle = grad(0, h, '#5d7fe0', '#2a46a8'); g.fillRect(0, 0, w, h); bands(['#6f8ff0', '#3554bd', '#4d6bd6'], 14, 4); blobs(6, ['#1d2f78'], 18, 30, .6); blobs(10, ['#e6efff'], 6, 14, .5); break;
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

/* ---------- 별 배경 (실제 항성 색: 청백 ~ 주황) ---------- */
function makeStars() {
  const n = 9000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
  const palette = ['#9bb0ff', '#aabfff', '#cad7ff', '#f8f7ff', '#fff4ea', '#ffd2a1', '#ffcc6f'].map(c => new THREE.Color(c));
  const r = rand(7);
  for (let i = 0; i < n; i++) {
    // 일부는 은하수처럼 띠에 몰리게
    const band = i < n * 0.45;
    const u = r() * Math.PI * 2;
    const v = band ? (r() - 0.5) * 0.35 : Math.acos(2 * r() - 1) - Math.PI / 2;
    const R = 2200 + r() * 1200;
    const x = R * Math.cos(v) * Math.cos(u), y = R * Math.sin(v), z = R * Math.cos(v) * Math.sin(u);
    // 은하수 띠를 황도면에서 약 60° 기울임
    const a = THREE.MathUtils.degToRad(60);
    pos.set([x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)], i * 3);
    const c = palette[Math.floor(Math.pow(r(), 1.4) * palette.length)];
    col.set([c.r, c.g, c.b], i * 3);
    size[i] = band ? 0.6 + r() * 1.2 : 0.8 + Math.pow(r(), 6) * 3.2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() } },
    vertexShader: `attribute float size; varying vec3 vC; varying float vTw; uniform float uTime; uniform float uPR;
      void main(){ vC = color; vTw = 0.75 + 0.25 * sin(uTime * 1.5 + position.x * 0.05 + position.z * 0.03);
        gl_PointSize = size * uPR * 1.6; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vC; varying float vTw;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vC * vTw, a); }`,
    vertexColors: true, transparent: true, depthWrite: false
  });
  return new THREE.Points(geo, mat);
}
const stars = makeStars(); scene.add(stars);

/* 성운: 아주 옅은 색 구름 (배경 깊이감) */
function makeNebula() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  gr.addColorStop(0, 'rgba(120,150,255,0.35)'); gr.addColorStop(0.5, 'rgba(60,80,180,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(cv), group = new THREE.Group();
  [[-1400, 500, -1800, 1600, '#5a6dff'], [1700, -300, -1200, 1300, '#8a5cff'], [300, 900, 2000, 1500, '#3fa0ff']].forEach(([x, y, z, s, c]) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: c, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.position.set(x, y, z); sp.scale.set(s, s, 1); group.add(sp);
  });
  return group;
}
scene.add(makeNebula());

/* ---------- 태양 (셰이더: 끓어오르는 표면) ---------- */
const sunMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vP = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vP;
    float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
                 mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
    float fbm(vec3 p){ float v = 0.0, a = 0.5; for(int i=0;i<5;i++){ v += a*n(p); p *= 2.03; a *= 0.5; } return v; }
    void main(){
      vec3 p = vP * 0.55;
      float g = fbm(p + vec3(uTime*0.05, uTime*0.03, 0.0)) * 0.7 + fbm(p*3.0 - uTime*0.08) * 0.3;
      vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.86, 0.45), g);
      float rim = pow(1.0 - abs(dot(vN, vec3(0,0,1))), 2.0);
      col = mix(col, vec3(1.0, 0.95, 0.75), rim * 0.6);   // 주연 감광 대신 가장자리 광휘
      gl_FragColor = vec4(col * 1.6, 1.0); }`
});
const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 96, 96), sunMat);
sun.userData = { key: 'sun' };
scene.add(sun);

// 코로나(글로우 스프라이트)
{
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,220,140,1)'); gr.addColorStop(0.25, 'rgba(255,170,70,0.55)'); gr.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  glow.scale.set(SUN_R * 6, SUN_R * 6, 1); sun.add(glow);
}

scene.add(new THREE.AmbientLight('#26324d', 0.35));
const sunLight = new THREE.PointLight('#fff3dc', 3.2, 0, 0);   // 감쇠 없음: 먼 행성도 보이게
scene.add(sunLight);

/* ---------- 행성 ---------- */
const picks = [sun];       // 클릭 판정 대상
const planets = {};
const orbitLines = [];
const labels = [];

function label(text, obj, offset) {
  const el = document.createElement('div');
  el.className = 's3d-label'; el.textContent = text;
  const l = new CSS2DObject(el); l.position.set(0, offset, 0); obj.add(l); labels.push(l);
  return l;
}
label('태양', sun, SUN_R + 2.5);

BODIES.forEach((b, i) => {
  const R = distOf(b.au), r = radOf(b.d);
  // 공전 궤도면 (모든 궤도를 황도면에 근사)
  const pivot = new THREE.Group(); scene.add(pivot);
  const holder = new THREE.Group(); holder.position.x = R; pivot.add(holder);
  // 자전축 기울기
  const tiltG = new THREE.Group(); tiltG.rotation.z = THREE.MathUtils.degToRad(b.tilt); holder.add(tiltG);

  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(r, 64, 64),
    new THREE.MeshStandardMaterial({ map: makeTexture(b.tex, b.c, i + 1), roughness: 0.92, metalness: 0 })
  );
  mesh.userData = { key: b.key };
  tiltG.add(mesh); picks.push(mesh);

  // 대기 림 (지구·금성·거대 행성)
  if (['venus', 'earth', 'jupiter', 'saturn', 'uranus', 'neptune'].includes(b.key)) {
    const atm = new THREE.Mesh(new THREE.SphereGeometry(r * 1.015, 48, 48), new THREE.ShaderMaterial({
      uniforms: { uC: { value: new THREE.Color(b.key === 'earth' ? '#6fb0ff' : b.c[0]) } },
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uC; varying vec3 vN; varying vec3 vV;
        void main(){ float f = pow(1.0 - max(dot(vN, vV), 0.0), 3.0); gl_FragColor = vec4(uC, f * 0.55); }`,
      transparent: true, blending: THREE.AdditiveBlending, side: THREE.FrontSide, depthWrite: false
    }));
    tiltG.add(atm);
  }

  // 자전축 표시선 (얇게)
  const axis = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -r * 1.7, 0), new THREE.Vector3(0, r * 1.7, 0)]),
    new THREE.LineBasicMaterial({ color: '#7FB2FF', transparent: true, opacity: 0.35 }));
  tiltG.add(axis);

  // 토성 고리: 실제 고리는 행성 반지름의 약 1.1~2.3배 (D고리 안쪽 ~ A고리 바깥)
  if (b.ring) {
    const inner = r * 1.24, outer = r * 2.27;
    const geo = new THREE.RingGeometry(inner, outer, 160, 1);
    const pos = geo.attributes.position, uv = geo.attributes.uv, v = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k); uv.setXY(k, (v.length() - inner) / (outer - inner), 0.5); }
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 4; const g = cv.getContext('2d'); const rr = rand(3);
    for (let x = 0; x < 512; x++) {
      const t = x / 512;
      let a = 0.25 + rr() * 0.5;
      if (t > 0.62 && t < 0.68) a = 0.06;          // 카시니 간극
      if (t < 0.12) a *= 0.35;                     // 안쪽 C고리(옅음)
      g.fillStyle = `rgba(${230 - rr() * 30},${210 - rr() * 30},${170 - rr() * 30},${a})`; g.fillRect(x, 0, 1, 4);
    }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const ring = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, roughness: 1, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    tiltG.add(ring);
  }

  // 달
  let moon = null;
  if (b.key === 'earth') {
    const mp = new THREE.Group(); holder.add(mp);
    moon = new THREE.Mesh(new THREE.SphereGeometry(r * 0.273, 32, 32),   // 달 지름 = 지구의 0.273배 (실제 비율)
      new THREE.MeshStandardMaterial({ map: makeTexture('moon', ['#9a9a9e', '#5a5a5e'], 42), roughness: 1 }));
    moon.position.x = r * 3.2; mp.add(moon);
    moon.userData.pivot = mp;
  }

  // 궤도선
  const pts = []; for (let k = 0; k <= 256; k++) { const a = k / 256 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R)); }
  const ol = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: b.c[0], transparent: true, opacity: 0.22 }));
  scene.add(ol); orbitLines.push(ol);

  label(b.name, holder, r * (b.ring ? 2.4 : 1) + 1.6);

  // 시작 각도: 고르게 흩어 놓음 (실제 날짜의 위치 아님)
  pivot.rotation.y = (i * 2.39996) % (Math.PI * 2);
  planets[b.key] = { b, pivot, holder, mesh, moon, R, r };
});

/* ---------- 소행성대 (2.2 ~ 3.3 AU, InstancedMesh) ---------- */
const belt = (() => {
  const N = reduce ? 900 : 2200, r = rand(11);
  const geo = new THREE.IcosahedronGeometry(0.12, 0);
  const mat = new THREE.MeshStandardMaterial({ color: '#8d8478', roughness: 1, flatShading: true });
  const im = new THREE.InstancedMesh(geo, mat, N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  for (let i = 0; i < N; i++) {
    const au = 2.2 + r() * 1.1, R = distOf(au), a = r() * Math.PI * 2;
    p.set(Math.cos(a) * R, (r() - 0.5) * 1.6, Math.sin(a) * R);
    e.set(r() * 6, r() * 6, r() * 6); q.setFromEuler(e);
    const k = 0.4 + Math.pow(r(), 3) * 2.6; s.set(k, k * (0.6 + r() * 0.5), k);
    m.compose(p, q, s); im.setMatrixAt(i, m);
  }
  const g = new THREE.Group(); g.add(im); scene.add(g);
  return g;
})();

/* ---------- UI ---------- */
const $ = id => document.getElementById(id);
const list = $('s3d-bodies');
const ALL = [{ key: 'sun', name: '태양', en: 'The Sun', c: ['#FFF6D6', '#F08A2C'] }, ...BODIES];
ALL.forEach(b => {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 's3d-item'; btn.dataset.key = b.key;
  btn.innerHTML = `<span class="pc-ball" style="--p1:${b.c[0]};--p2:${b.c[1]}"></span><span>${b.name}<small>${b.en}</small></span>`;
  btn.addEventListener('click', () => focus(b.key));
  li.appendChild(btn); list.appendChild(li);
});

const fmt = n => n.toLocaleString('ko-KR');
function period(days) { return days < 1000 ? `약 ${fmt(Math.round(days))}일` : `약 ${(days / 365.25).toFixed(1)}년`; }
function spinText(days) { return days < 2 ? `약 ${(days * 24).toFixed(1)}시간` : `약 ${fmt(Math.round(days))}일`; }

function showInfo(key) {
  const ball = $('info-ball');
  [...list.querySelectorAll('.s3d-item')].forEach(el => el.setAttribute('aria-current', String(el.dataset.key === key)));
  if (!key) {
    $('info-name').textContent = '태양계 전체'; $('info-en').textContent = 'Solar System';
    $('info-desc').textContent = '행성을 클릭하거나 왼쪽 목록에서 고르면 그 행성으로 이동합니다. 드래그로 회전, 휠로 확대·축소할 수 있어요.';
    $('info-data').innerHTML = ''; $('info-link').hidden = true;
    ball.style.setProperty('--p1', '#B9D4FF'); ball.style.setProperty('--p2', '#2B4C85'); return;
  }
  if (key === 'sun') {
    $('info-name').textContent = '태양'; $('info-en').textContent = 'The Sun · 항성';
    $('info-desc').textContent = '태양계 질량의 약 99.8%를 차지하는 항성입니다. 중심부의 수소 핵융합으로 빛과 열을 냅니다.';
    $('info-data').innerHTML = `<div><dt>지름</dt><dd>약 139만 km</dd></div><div><dt>표면 온도</dt><dd>약 5,500 °C</dd></div><div><dt>자전(적도)</dt><dd>약 25일</dd></div><div><dt>나이</dt><dd>약 46억 년</dd></div>`;
    $('info-link').href = 'solar-system.html#sun'; $('info-link').hidden = false;
    ball.style.setProperty('--p1', '#FFF6D6'); ball.style.setProperty('--p2', '#F08A2C'); return;
  }
  const b = planets[key].b;
  $('info-name').textContent = b.name; $('info-en').textContent = `${b.en} · ${b.type}`;
  $('info-desc').textContent = b.fact;
  $('info-data').innerHTML = `<div><dt>지름</dt><dd>${fmt(b.d)} km</dd></div><div><dt>거리</dt><dd>${b.au.toFixed(2)} AU</dd></div>
    <div><dt>공전</dt><dd>${period(b.orbit)}</dd></div><div><dt>자전</dt><dd>${spinText(b.spin)}</dd></div>
    <div><dt>자전축</dt><dd>${b.tilt}°</dd></div>`;
  $('info-link').href = `solar-system.html#${key}`; $('info-link').hidden = false;
  ball.style.setProperty('--p1', b.c[0]); ball.style.setProperty('--p2', b.c[1]);
}
showInfo(null);

/* ---------- 카메라 이동 (선택한 천체를 따라감) ---------- */
let target = null;                  // 따라갈 천체 key
let fly = null;                     // 이동 애니메이션
const tmp = new THREE.Vector3();

function worldPos(key, out) { return key === 'sun' ? out.set(0, 0, 0) : planets[key].holder.getWorldPosition(out); }
function focus(key) {
  target = key; controls.autoRotate = false;
  const r = key === 'sun' ? SUN_R : planets[key].r * (planets[key].b.ring ? 2.3 : 1);
  const p = worldPos(key, new THREE.Vector3());
  const dir = camera.position.clone().sub(controls.target).normalize();
  const dist = Math.max(r * 4.2, 6);
  fly = { t: 0, from: camera.position.clone(), fromT: controls.target.clone(), dist, dir, dur: reduce ? 0.01 : 1.6 };
  showInfo(key);
  if (typeof SFX !== 'undefined' && key !== 'sun') SFX.planet(key);
}
function reset() {
  target = null; showInfo(null);
  fly = { t: 0, from: camera.position.clone(), fromT: controls.target.clone(), home: true, dur: reduce ? 0.01 : 1.8 };
  controls.autoRotate = !reduce;
}
$('btn-reset').addEventListener('click', reset);

/* 클릭으로 행성 선택 */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;   // 드래그는 무시
  const rect = renderer.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(picks, false)[0];
  if (hit) focus(hit.object.userData.key);
});
renderer.domElement.addEventListener('pointermove', e => {
  const rect = renderer.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  renderer.domElement.style.cursor = ray.intersectObjects(picks, false).length ? 'pointer' : '';
});

/* ---------- 시간 ---------- */
const SPEEDS = [0, 0.1, 1, 10, 30, 100, 365];   // 1초당 지나가는 일 수
const SPEED_TXT = ['정지', '1초 = 2.4시간', '1초 = 1일', '1초 = 10일', '1초 = 30일', '1초 = 100일', '1초 = 1년'];
let speedIdx = reduce ? 2 : 3, playing = true, days = 0;
const speedEl = $('speed'); speedEl.value = speedIdx;
function paintSpeed() { $('speed-out').textContent = SPEED_TXT[speedIdx]; speedEl.setAttribute('aria-valuetext', SPEED_TXT[speedIdx]); }
speedEl.addEventListener('input', () => { speedIdx = +speedEl.value; paintSpeed(); });
paintSpeed();
const playBtn = $('btn-play');
playBtn.addEventListener('click', () => {
  playing = !playing;
  playBtn.setAttribute('aria-pressed', String(playing));
  playBtn.setAttribute('aria-label', playing ? '일시정지' : '재생');
  playBtn.querySelector('.i-pause').style.display = playing ? '' : 'none';
  playBtn.querySelector('.i-play').style.display = playing ? 'none' : '';
});

function toggle(id, fn) {
  const b = $(id);
  b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); fn(on); });
}
toggle('tg-orbit', on => orbitLines.forEach(l => l.visible = on));
toggle('tg-label', on => labelRenderer.domElement.style.display = on ? '' : 'none');
toggle('tg-belt',  on => belt.visible = on);

addEventListener('keydown', e => {
  if (e.target.matches('input, textarea')) return;
  if (e.key === 'Escape') reset();
  if (e.key === ' ' && e.target === document.body) { e.preventDefault(); playBtn.click(); }
});

/* ---------- 루프 ---------- */
const clock = new THREE.Clock();
const ease = t => 1 - Math.pow(1 - t, 3);
function tick() {
  const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime;
  const dDays = playing ? SPEEDS[speedIdx] * dt : 0;
  days += dDays;
  $('elapsed').textContent = days < 365.25 ? `${fmt(Math.floor(days))}일` : `${(days / 365.25).toFixed(1)}년`;

  for (const k in planets) {
    const { b, pivot, mesh, moon } = planets[k];
    pivot.rotation.y += (2 * Math.PI / b.orbit) * dDays;        // 공전 (반시계, 북쪽에서 볼 때)
    mesh.rotation.y += (2 * Math.PI / b.spin) * dDays * 0.02;   // 자전 (화면에서 보이도록 1/50로 늦춤)
    if (moon) moon.userData.pivot.rotation.y += (2 * Math.PI / 27.32) * dDays;
  }
  belt.rotation.y += (2 * Math.PI / 1680) * dDays;              // 소행성대 평균 공전 약 4.6년
  sun.rotation.y += 0.02 * dt;
  sunMat.uniforms.uTime.value = t;
  stars.material.uniforms.uTime.value = t;

  // 카메라
  if (fly) {
    fly.t = Math.min(1, fly.t + dt / fly.dur); const k = ease(fly.t);
    if (fly.home) {
      camera.position.lerpVectors(fly.from, HOME, k); controls.target.lerpVectors(fly.fromT, tmp.set(0, 0, 0), k);
    } else {
      worldPos(target, tmp);
      const dest = tmp.clone().add(fly.dir.clone().multiplyScalar(fly.dist)).add(new THREE.Vector3(0, fly.dist * 0.35, 0));
      camera.position.lerpVectors(fly.from, dest, k); controls.target.lerpVectors(fly.fromT, tmp, k);
    }
    if (fly.t >= 1) fly = null;
  } else if (target) {
    // 행성이 움직인 만큼 카메라도 같이 이동
    const before = controls.target.clone();
    worldPos(target, controls.target);
    camera.position.add(controls.target.clone().sub(before));
  }
  controls.update();
  composer.render();
  labelRenderer.render(scene, camera);
  requestAnimationFrame(tick);
}

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h); composer.setSize(w, h); labelRenderer.setSize(w, h);
}
addEventListener('resize', resize);

tick();
document.getElementById('s3d-loading').classList.add('is-done');

// URL #saturn 등으로 바로 이동
if (location.hash && (planets[location.hash.slice(1)] || location.hash === '#sun')) setTimeout(() => focus(location.hash.slice(1)), 400);
