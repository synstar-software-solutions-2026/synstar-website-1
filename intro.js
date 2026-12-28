// ==========================================
// BRIXX SPACE — Architectural Blueprint Intro
// ==========================================
const TIMING = {
  totalDurationMs: 5500,
  exitDurationMs: 650,
  stage1End: 20,
  stage2End: 40,
  stage3End: 55,
  stage4End: 70,
  stage5End: 90,
};

const STAGES = [
  { max: TIMING.stage1End, num: '01/05', label: 'TALENT NETWORK' },
  { max: TIMING.stage2End, num: '02/05', label: 'CORPORATE HUB' },
  { max: TIMING.stage3End, num: '03/05', label: 'SOFTWARE & CLOUD' },
  { max: TIMING.stage4End, num: '04/05', label: 'GLOBAL CONNECTIONS' },
  { max: 100,              num: '05/05', label: 'SYN STAR READY' },
];

(function () {
  const stageEl = document.getElementById('introStage');
  const stageReadout = document.getElementById('stageReadout');
  const stageNumEl = document.getElementById('stageNum');
  const stageLabelEl = document.getElementById('stageLabel');
  const pctCounter = document.getElementById('pctCounter');
  const pctValue = document.getElementById('pctValue');
  const progressFill = document.getElementById('progressFill');
  const finalBrand = document.getElementById('finalBrand');
  const ctaWrap = document.getElementById('ctaWrap');
  const skipBtn = document.getElementById('skipBtn');
  const stepBtn = document.getElementById('stepBtn');
  const cursorRing = document.getElementById('cursorRing');
  const canvasWrap = document.getElementById('canvasWrap');

  // Smooth Custom Cursor
  let mx = window.innerWidth / 2, my = window.innerHeight / 2;
  let cx = mx, cy = my;
  window.addEventListener('mousemove', (e) => {
    mx = e.clientX;
    my = e.clientY;
  });
  function tickCursor() {
    cx += (mx - cx) * 0.18;
    cy += (my - cy) * 0.18;
    if (cursorRing) {
      cursorRing.style.left = cx + 'px';
      cursorRing.style.top = cy + 'px';
    }
    requestAnimationFrame(tickCursor);
  }
  tickCursor();

  // Exit to Home Page
  let exiting = false;
  function goHome() {
    if (exiting) return;
    exiting = true;
    sessionStorage.setItem('brixx_intro_seen', '1');
    stageEl.classList.add('exiting');
    setTimeout(() => {
      window.location.href = 'index.html';
    }, TIMING.exitDurationMs);
  }

  skipBtn.addEventListener('click', goHome);
  stepBtn.addEventListener('click', goHome);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') goHome();
  });

  // Three.js Scene Setup
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(11, 8.5, 11);
  camera.lookAt(0, 1.4, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.localClippingEnabled = true;
  canvasWrap.appendChild(renderer.domElement);

  // Bottom-to-Top Scan Clipping Plane & Glowing Scanner Ring
  const scanClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), -0.2);
  const scanGeo = new THREE.RingGeometry(4.2, 4.35, 4);
  const scanMat = new THREE.MeshBasicMaterial({
    color: 0x3b82f6,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  const scanRing = new THREE.Mesh(scanGeo, scanMat);
  scanRing.rotation.x = -Math.PI / 2;
  scanRing.rotation.z = Math.PI / 4;
  scene.add(scanRing);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Lighting (Luxury Architectural Studio + Warm Interior Glow)
  const ambient = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xfff4e6, 1.05);
  sun.position.set(8, 15, 7);
  sun.castShadow = true;
  scene.add(sun);
  const rimLight = new THREE.PointLight(0x60a5fa, 0.85, 16);
  rimLight.position.set(-4, 3.5, 4);
  scene.add(rimLight);

  const root = new THREE.Group();
  scene.add(root);

  const wireParts = [];
  const solidParts = [];

  function addPart(geo, color, pos, opts = {}) {
    const mat = new THREE.MeshStandardMaterial({
      color,
      transparent: true,
      opacity: 0,
      roughness: opts.roughness ?? 0.75,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      clippingPlanes: [scanClipPlane],
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    solidParts.push(mesh);

    const edges = new THREE.EdgesGeometry(geo);
    const lineMat = new THREE.LineBasicMaterial({
      color: opts.wireColor ?? 0xffffff,
      transparent: true,
      opacity: 0,
    });
    const wire = new THREE.LineSegments(edges, lineMat);
    wire.position.copy(mesh.position);
    root.add(wire);
    wireParts.push({ wire, stage: opts.stage ?? 2 });
    return { mesh, wire };
  }

  // Stage 1: Ground Plate & Datum (Dark Architectural Stone)
  addPart(new THREE.BoxGeometry(8.6, 0.16, 7.0), 0x26262a, [0, -0.08, 0], { stage: 1, wireColor: 0xffffff });

  // Stage 2: Structure (White Concrete Base + Charcoal Tower + Cantilevered Terrace + Dark Roof)
  addPart(new THREE.BoxGeometry(4.6, 2.1, 3.6), 0xf3f2ee, [-0.6, 1.05, 0], { stage: 2, wireColor: 0xffffff });
  addPart(new THREE.BoxGeometry(2.3, 3.5, 2.7), 0x2a2a2e, [1.95, 1.75, -0.25], { stage: 2, wireColor: 0xffffff });
  addPart(new THREE.BoxGeometry(2.8, 0.9, 2.2), 0xe4e2dc, [-1.4, 2.65, -0.4], { stage: 2, wireColor: 0xffffff });
  addPart(new THREE.BoxGeometry(3.0, 0.14, 2.4), 0x18181b, [-1.4, 3.16, -0.4], { stage: 2, wireColor: 0x3b82f6 });
  addPart(new THREE.BoxGeometry(2.5, 0.18, 2.9), 0x18181b, [1.95, 3.58, -0.25], { stage: 2, wireColor: 0x3b82f6 });
  const roofDrop = addPart(new THREE.BoxGeometry(5.0, 0.22, 4.0), 0x18181b, [-0.6, 2.2, 0], { stage: 2, wireColor: 0x3b82f6 });

  // Company Name + Quote Signage on Building
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 160;
  const sctx = signCanvas.getContext('2d');
  sctx.fillStyle = '#141418';
  sctx.fillRect(0, 0, 512, 160);
  sctx.fillStyle = '#ffffff';
  sctx.font = 'bold 52px sans-serif';
  sctx.textAlign = 'center';
  sctx.fillText('SYN STAR', 256, 68);
  sctx.fillStyle = '#60a5fa';
  sctx.font = 'bold 20px sans-serif';
  sctx.fillText('GREAT TEAMS BUILD', 256, 112);
  sctx.fillStyle = '#e2e8f0';
  sctx.font = 'bold 18px sans-serif';
  sctx.fillText('GREAT FUTURES', 256, 140);
  const signTex = new THREE.CanvasTexture(signCanvas);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, opacity: 0 });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.65), signMat);
  signMesh.position.set(1.95, 3.0, 1.12);
  root.add(signMesh);
  solidParts.push(signMesh);

  // Company Quote on the White Front Wall
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 768;
  wallCanvas.height = 192;
  const wctx = wallCanvas.getContext('2d');
  wctx.clearRect(0, 0, 768, 192);
  wctx.fillStyle = '#1f160f';
  wctx.font = 'bold 34px sans-serif';
  wctx.textAlign = 'center';
  wctx.fillText('CONNECTING TALENT', 384, 78);
  wctx.fillStyle = '#2563eb';
  wctx.font = 'bold 28px sans-serif';
  wctx.fillText('POWERING ENTERPRISES', 384, 128);
  const wallTex = new THREE.CanvasTexture(wallCanvas);
  const wallMat = new THREE.MeshBasicMaterial({ map: wallTex, transparent: true, opacity: 0 });
  const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), wallMat);
  wallMesh.position.set(-0.6, 1.05, 1.82);
  root.add(wallMesh);
  solidParts.push(wallMesh);

  // Quotes on Left, Back & Right Sides of the White Building
  [
    { pos: [-2.92, 1.05, 0], rotY: -Math.PI / 2, w: 3.0, t1: 'SHAPING CAREERS', t2: 'EVERY DAY' },
    { pos: [-0.6, 1.05, -1.82], rotY: Math.PI, w: 3.6, t1: 'TRUSTED STAFFING', t2: 'SOFTWARE SOLUTIONS' },
    { pos: [1.72, 1.05, 0], rotY: Math.PI / 2, w: 3.0, t1: 'INNOVATION', t2: 'AT SCALE' },
  ].forEach((side) => {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 192;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1f160f';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(side.t1, 384, 78);
    ctx.fillStyle = '#2563eb';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(side.t2, 384, 128);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(side.w, 0.85),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0 })
    );
    m.position.set(side.pos[0], side.pos[1], side.pos[2]);
    m.rotation.y = side.rotY;
    root.add(m);
    solidParts.push(m);
  });

  // Stage 3: Envelope & Facade (Timber Fins, Glass, Orange Door)
  for (let i = 0; i < 6; i++) {
    addPart(new THREE.BoxGeometry(0.1, 1.4, 0.14), 0x8c5a32, [1.15 + i * 0.28, 2.35, 1.02], { stage: 3 });
  }
  addPart(new THREE.BoxGeometry(1.9, 1.4, 0.08), 0x88c9e8, [-1.2, 1.0, 1.72], {
    stage: 3,
    emissive: 0xffb36b,
    emissiveIntensity: 0.35,
  });
  addPart(new THREE.BoxGeometry(0.65, 1.35, 0.12), 0x60a5fa, [0.45, 0.68, 1.72], { stage: 3 });

  // Stage 4: Global Talent & Tech Network Nodes
  [[-3.1, 1.4, 1.9], [-2.6, 2.2, -2.0], [3.4, 1.7, 1.6], [0.2, 3.6, -2.2]].forEach(([x, y, z]) => {
    addPart(new THREE.OctahedronGeometry(0.32, 0), 0x60a5fa, [x, y, z], {
      stage: 4,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.75,
      wireColor: 0xffffff,
    });
  });

  // Glowing Digital Skybridge & Vertical Neon Light Strips
  addPart(new THREE.BoxGeometry(1.4, 0.45, 1.1), 0x38bdf8, [0.7, 2.35, -0.25], {
    stage: 3,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
  });
  addPart(new THREE.BoxGeometry(0.08, 3.3, 0.08), 0x3b82f6, [0.85, 1.65, 1.12], {
    stage: 3,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.9,
  });
  addPart(new THREE.BoxGeometry(0.08, 3.3, 0.08), 0x38bdf8, [3.05, 1.65, 1.12], {
    stage: 3,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.9,
  });

  // Floating Digital Particle Ring
  const pCount = 90;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const a = (i / pCount) * Math.PI * 2;
    const r = 4.6 + (i % 3) * 0.45;
    pPos[i * 3] = Math.cos(a) * r;
    pPos[i * 3 + 1] = 0.4 + (i % 5) * 0.75;
    pPos[i * 3 + 2] = Math.sin(a) * r;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ color: 0x60a5fa, size: 0.09, transparent: true, opacity: 0.75 });
  const digitalParticles = new THREE.Points(pGeo, pMat);
  root.add(digitalParticles);

  // Master Animation Loop
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let startTime = null;
  let completed = false;

  function updateProgress(p) {
    pctValue.textContent = Math.round(p);
    progressFill.style.width = p + '%';

    const curStage = STAGES.find((s) => p <= s.max) || STAGES[STAGES.length - 1];
    stageNumEl.textContent = curStage.num;
    stageLabelEl.textContent = curStage.label;

    wireParts.forEach(({ wire, stage }) => {
      const startP = (stage - 1) * 18;
      const local = Math.max(0, Math.min(1, (p - startP) / 18));
      const fadeOut = p > 70 ? Math.max(0, 1 - (p - 70) / 25) : 1;
      wire.material.opacity = local * 0.85 * fadeOut;
      wire.scale.y = 0.01 + 0.99 * local;
    });

    const solidAlpha = p > 62 ? Math.min(1, (p - 62) / 14) : 0;
    const scanT = p > 62 ? Math.min(1, (p - 62) / 34) : 0;
    const scanY = -0.2 + scanT * 4.3;
    scanClipPlane.constant = scanY;
    scanRing.position.y = scanY;
    scanMat.opacity = p > 62 && p < 98 ? Math.sin(scanT * Math.PI) * 0.9 : 0;

    solidParts.forEach((m) => {
      m.material.opacity = solidAlpha;
    });

    // Red roof drop touch
    if (p > 80 && p < 98) {
      const t = (p - 80) / 18;
      roofDrop.wire.position.y = 2.12 + (1 - t) * 1.1;
      roofDrop.wire.material.opacity = (1 - t) * 0.9;
    }

    if (p >= 100 && !completed) {
      completed = true;
      stageReadout.style.opacity = '0';
      pctCounter.style.opacity = '0';
      finalBrand.classList.add('visible');
      ctaWrap.classList.add('visible');
    }
  }

  function animate(ts) {
    if (!startTime) startTime = ts;
    const elapsed = ts - startTime;
    const raw = reducedMotion ? 1 : Math.min(1, elapsed / TIMING.totalDurationMs);
    const eased = 1 - Math.pow(1 - raw, 2.2);
    updateProgress(eased * 100);

    root.rotation.y = 0.35 + ts * 0.00018;
    digitalParticles.rotation.y = -ts * 0.00035;
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }

  requestAnimationFrame(animate);
})();
