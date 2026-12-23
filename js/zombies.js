// Zombie: berkeliaran di kota, kampung, dan area tambang. Mengejar, memukul, bisa dipukul.
(function () {
  var W = window.World, A = window.Chunks.at;
  var CNT = { rendah: 18, sedang: 30, tinggi: 48, ultra: 56 };
  var SKIN = [0x7a8a6a, 0x8a8f78, 0x6f7f6a, 0x84896f], CLOTH = [0x4a4f55, 0x5a4a3a, 0x3a4a5a, 0x6a6a5a, 0x5a3a3a], PANT = [0x2f3338, 0x3a3a30, 0x2a3040];
  // lebar, tinggi, tebal, geser geometri, titik sendi (x, y, z), jenis warna
  var SPEC = [
    { w: 0.5, h: 0.65, d: 0.28, oy: 0.325, px: 0, py: 0.8, pz: 0, c: 'cloth' },
    { w: 0.3, h: 0.3, d: 0.3, oy: 0.15, px: 0, py: 1.47, pz: 0, c: 'skin' },
    { w: 0.16, h: 0.65, d: 0.16, oy: -0.325, px: -0.33, py: 1.42, pz: 0, c: 'skin' },
    { w: 0.16, h: 0.65, d: 0.16, oy: -0.325, px: 0.33, py: 1.42, pz: 0, c: 'skin' },
    { w: 0.22, h: 0.8, d: 0.24, oy: -0.4, px: -0.13, py: 0.8, pz: 0, c: 'pant' },
    { w: 0.22, h: 0.8, d: 0.24, oy: -0.4, px: 0.13, py: 0.8, pz: 0, c: 'pant' }
  ];
  var SKINU = [0xc9b8ae, 0xb8a9a0, 0xbfb0a2, 0xa8b0a4, 0xc4b2a6], SHIRTU = [0x2a2d33, 0x3a2f2a, 0x333c3a, 0x40382c, 0x2f3440];
  var killed = 0, Z = [], parts = null, UP = {}, N = 0, vis = false, lastQ = '', isUltraZ = false, lastMp = false;
  var m = new THREE.Matrix4(), root = new THREE.Matrix4(), t1 = new THREE.Matrix4(), r1 = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  var ac = null, lastGroan = 0;

  function rngf(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  // ---------- Suara sederhana ----------
  function tone(f0, f1, dur, vol, type) {
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      var o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime;
      o.type = type || 'sawtooth';
      o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + dur);
      g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(0.001, n + dur);
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(n + dur);
    } catch (e) {}
  }
  function groan(d) {
    var now = Date.now();
    if (now - lastGroan < 2500) return;
    lastGroan = now;
    var vol = Math.max(0.02, 0.22 * (1 - d / 40));
    if (isUltraZ) { tone(90, 46, 1.3, vol, 'sawtooth'); setTimeout(function () { tone(140, 70, 0.8, vol * 0.6, 'triangle'); }, 190); }
    else tone(110, 55, 0.9, vol, 'sawtooth');
  }
  function thud() { tone(160, 50, 0.18, 0.22, 'square'); }

  // ---------- Pembuatan ----------
  function homes(n, rnd) {
    var out = [], c = A.city, v = A.village, mi = window.Chunks.mine, nC = Math.round(n * 0.55), nV = Math.round(n * 0.3), i;
    function ring(cx, cz, r) { var an = rnd() * 6.283, rr = Math.sqrt(rnd()) * r; return [cx + Math.cos(an) * rr, cz + Math.sin(an) * rr]; }
    for (i = 0; i < nC; i++) out.push(ring(c.x, c.z, c.r * 0.85));
    for (i = 0; i < nV; i++) out.push(ring(v.x, v.z, 90));
    for (i = nC + nV; i < n; i++) out.push(ring(mi.x, mi.z + 56, 55));
    return out;
  }

  function destroy() {
    if (!parts) return;
    parts.forEach(function (p) { W.scene.remove(p); p.geometry.dispose(); if (p.material.map) p.material.map.dispose(); p.material.dispose(); });
    parts = null; Z = [];
  }

  function build() {
    destroy();
    var mp = !!(window.Net && Net.active());
    lastMp = mp;
    lastQ = Settings.data.quality;
    isUltraZ = mp ? false : (lastQ === 'ultra');
    N = mp ? 36 : CNT[lastQ];
    var rnd = rngf(33), hm = homes(N, rnd), i, o = { x: 0, z: 0, y: 0 };
    for (i = 0; i < N; i++) {
      o.x = hm[i][0]; o.z = hm[i][1]; o.y = W.height(o.x, o.z) + 1.7;
      for (var k = 0; k < 4; k++) W.collide(o); // geser keluar dari dinding bangunan
      var U = isUltraZ, runner = rnd() < (U ? 0.06 : 0.12);
      Z.push({ x: o.x, z: o.z, y: W.height(o.x, o.z), hx: o.x, hz: o.z, yaw: rnd() * 6.283, hp: 100, state: 'idle', spd: U ? (runner ? 2.4 : 0.95 + rnd() * 0.7) : (runner ? 4.0 : 1.9 + rnd() * 1.3),
        sight: U ? (runner ? 30 : 22) : (runner ? 32 : 24), v: 0, sc: 0.93 + rnd() * 0.14, limp: rnd() < 0.5 ? -1 : 1, arm: Math.floor(rnd() * 3), hr: (rnd() - 0.5) * 0.5, shirt: rnd() < 0.55, phase: rnd() * 6, atk: 0, swing: 0, stun: 0, fall: 0, t: 0, waitT: rnd() * 4, wx: o.x, wz: o.z, moving: false, hid: false,
        col: U ? [SKINU[Math.floor(rnd() * 5)], SHIRTU[Math.floor(rnd() * 5)], PANT[Math.floor(rnd() * 3)]] : [SKIN[Math.floor(rnd() * 4)], CLOTH[Math.floor(rnd() * 5)], PANT[Math.floor(rnd() * 3)]] });
    }
    if (isUltraZ) { buildUltra(); return; }
    parts = SPEC.map(function (s) {
      var g = new THREE.BoxGeometry(s.w, s.h, s.d); g.translate(0, s.oy, 0);
      var mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff }), N), c = new THREE.Color();
      for (var j = 0; j < N; j++) { c.set(s.c === 'skin' ? Z[j].col[0] : s.c === 'cloth' ? Z[j].col[1] : Z[j].col[2]); mesh.setColorAt(j, c); }
      mesh.frustumCulled = false; mesh.visible = vis;
      mesh.castShadow = mesh.receiveShadow = Settings.data.quality === 'ultra';
      W.scene.add(mesh);
      return mesh;
    });
  }

  function hideAt(i) { for (var k = 0; k < parts.length; k++) parts[k].setMatrixAt(i, zero); }

  function write(i, z, t) {
    if (z.state === 'gone') { hideAt(i); return; }
    if (isUltraZ) { writeUltra(i, z, t); return; }
    root.makeRotationY(z.yaw); root.setPosition(z.x, z.y, z.z);
    if (z.fall > 0) { r1.makeRotationX(z.fall * 1.5708); root.multiply(r1); }
    var leg = Math.sin(z.phase) * 0.7, base = -1.35, sway = Math.sin(z.phase * 0.5) * 0.12,
        sw = z.swing > 0 ? Math.sin((0.5 - z.swing) / 0.5 * 3.14159) * 0.9 : 0;
    if (z.state === 'dead') { leg = 0; base = -0.4; sw = 0; sway = 0; }
    var ang = [0, Math.sin(t * 1.5 + i) * 0.06, base + sway - sw, base - sway - sw, leg, -leg];
    for (var k = 0; k < parts.length; k++) {
      m.copy(root); t1.makeTranslation(SPEC[k].px, SPEC[k].py, SPEC[k].pz); m.multiply(t1);
      r1.makeRotationX(ang[k]); m.multiply(r1); parts[k].setMatrixAt(i, m);
    }
  }

  // ---------- Zombie realistis untuk kualitas Ultra: kurus pucat, pincang, berwajah ----------
  function tex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'));
    return new THREE.CanvasTexture(c);
  }
  function faceTex() {
    return tex(128, 64, function (x) {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 64);
      x.fillStyle = '#2b2724'; x.fillRect(112, 0, 16, 16);                       // rambut (sisi atas/belakang kepala)
      x.fillStyle = '#2b2724'; x.fillRect(0, 0, 64, 12);                          // rambut basah di dahi
      for (var i = 0; i < 9; i++) x.fillRect(i * 7 + 2, 12, 2, 3 + (i * 5) % 6);
      x.fillStyle = 'rgba(60,40,40,.38)';
      x.beginPath(); x.ellipse(14, 42, 7, 11, 0, 0, 6.283); x.fill(); x.beginPath(); x.ellipse(50, 42, 7, 11, 0, 0, 6.283); x.fill();   // pipi cekung
      x.fillStyle = '#1a1212';
      x.beginPath(); x.ellipse(19, 26, 8, 6.5, 0, 0, 6.283); x.fill(); x.beginPath(); x.ellipse(45, 26, 8, 6.5, 0, 0, 6.283); x.fill(); // rongga mata
      x.fillStyle = '#d8d27a'; x.fillRect(18, 26, 3, 3); x.fillRect(44, 26, 3, 3);
      x.fillStyle = 'rgba(40,25,25,.85)'; x.fillRect(29, 34, 2, 6); x.fillRect(34, 34, 2, 6);
      x.fillStyle = '#240d0d'; x.fillRect(21, 46, 22, 11);
      x.fillStyle = '#e8e2c8';
      for (i = 0; i < 5; i++) { x.fillRect(22 + i * 4, 46, 3, 3 + (i % 2)); x.fillRect(23 + i * 4, 54, 3, 3); }
      x.fillStyle = 'rgba(115,22,22,.75)'; x.fillRect(31, 57, 2, 7); x.fillRect(25, 55, 1, 8); x.fillRect(38, 56, 2, 6);
      x.strokeStyle = 'rgba(120,30,30,.7)'; x.beginPath(); x.moveTo(6, 34); x.lineTo(14, 46); x.moveTo(52, 30); x.lineTo(58, 40); x.stroke();
    });
  }
  function ribTex() {
    return tex(80, 64, function (x) {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 80, 64);
      x.strokeStyle = 'rgba(70,45,45,.6)'; x.lineWidth = 2;
      for (var i = 0; i < 6; i++) {
        var y = 14 + i * 6;
        x.beginPath(); x.moveTo(6, y - 3); x.quadraticCurveTo(32, y + 5, 58, y - 3); x.stroke();
      }
      x.fillStyle = 'rgba(80,55,55,.45)'; x.fillRect(31, 10, 2, 38);
      x.strokeStyle = 'rgba(70,45,45,.55)'; x.beginPath(); x.moveTo(8, 8); x.lineTo(28, 11); x.moveTo(56, 8); x.lineTo(36, 11); x.stroke();
      x.fillStyle = 'rgba(55,35,35,.45)'; x.beginPath(); x.ellipse(32, 56, 17, 8, 0, 0, 6.283); x.fill();
      x.fillStyle = 'rgba(110,25,25,.45)'; x.fillRect(10, 30, 9, 6); x.fillRect(42, 22, 7, 9); x.fillRect(24, 44, 8, 5);
    });
  }
  function shirtTex() {
    return tex(64, 64, function (x) {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64);
      for (var i = 0; i < 40; i++) { x.fillStyle = 'rgba(0,0,0,' + (0.08 + Math.random() * 0.2) + ')'; x.fillRect(Math.random() * 60, Math.random() * 56, 2 + Math.random() * 7, 3 + Math.random() * 14); }
      x.fillStyle = 'rgba(110,25,25,.35)'; x.fillRect(14, 26, 12, 9); x.fillRect(38, 40, 9, 8);
      x.globalCompositeOperation = 'destination-out';
      x.beginPath(); x.moveTo(0, 64); for (i = 0; i <= 16; i++) x.lineTo(i * 4, 52 + (i % 2) * 10 + Math.random() * 6); x.lineTo(64, 64); x.fill();
      for (i = 0; i < 6; i++) { x.beginPath(); x.arc(6 + Math.random() * 52, 8 + Math.random() * 36, 2 + Math.random() * 4, 0, 6.283); x.fill(); }
    });
  }
  function remapUV(g, fn) {
    var uv = g.attributes.uv;
    for (var f = 0; f < 6; f++) for (var v = 0; v < 4; v++) { var k = f * 4 + v, r = fn(f, uv.getX(k), uv.getY(k)); uv.setXY(k, r[0], r[1]); }
    uv.needsUpdate = true;
  }
  function headUV(f, u, v) { return f === 4 ? [u * 0.5, v] : (f === 2 || f === 5) ? [0.88 + u * 0.1, 0.78 + v * 0.2] : [0.55 + u * 0.3, 0.1 + v * 0.4]; }
  function torsoUV(f, u, v) { return f === 4 ? [u * 0.8, v] : [0.85 + u * 0.1, 0.1 + v * 0.3]; }

  // nama, lebar, tinggi, tebal, geser (x, y, z), warna, tekstur
  var UDEF = [
    { n: 'pelvis', w: 0.32, h: 0.16, d: 0.2, ty: -0.02, c: 'pant' },
    { n: 'torso', w: 0.36, h: 0.52, d: 0.2, ty: 0.26, c: 'skin', uv: 'torso', map: 'rib' },
    { n: 'shirt', w: 0.45, h: 0.4, d: 0.28, ty: 0.3, c: 'shirt', map: 'shirt', alpha: true },
    { n: 'neck', w: 0.08, h: 0.1, d: 0.08, ty: 0.05, c: 'skin' },
    { n: 'head', w: 0.2, h: 0.26, d: 0.22, ty: 0.13, c: 'skin', uv: 'head', map: 'face' },
    { n: 'jaw', w: 0.15, h: 0.06, d: 0.15, ty: -0.03, tz: 0.08, c: 'skin' },
    { n: 'eyeL', w: 0.03, h: 0.03, d: 0.02, tx: -0.05, ty: 0.17, tz: 0.115, eye: true },
    { n: 'eyeR', w: 0.03, h: 0.03, d: 0.02, tx: 0.05, ty: 0.17, tz: 0.115, eye: true },
    { n: 'uarmL', w: 0.1, h: 0.34, d: 0.1, ty: -0.17, c: 'skin' }, { n: 'uarmR', w: 0.1, h: 0.34, d: 0.1, ty: -0.17, c: 'skin' },
    { n: 'farmL', w: 0.085, h: 0.32, d: 0.085, ty: -0.16, c: 'skin' }, { n: 'farmR', w: 0.085, h: 0.32, d: 0.085, ty: -0.16, c: 'skin' },
    { n: 'handL', w: 0.1, h: 0.12, d: 0.04, ty: -0.06, c: 'skin' }, { n: 'handR', w: 0.1, h: 0.12, d: 0.04, ty: -0.06, c: 'skin' },
    { n: 'thighL', w: 0.16, h: 0.42, d: 0.17, ty: -0.21, c: 'pant' }, { n: 'thighR', w: 0.16, h: 0.42, d: 0.17, ty: -0.21, c: 'pant' },
    { n: 'shinL', w: 0.12, h: 0.42, d: 0.13, ty: -0.21, c: 'pant' }, { n: 'shinR', w: 0.12, h: 0.42, d: 0.13, ty: -0.21, c: 'pant' },
    { n: 'footL', w: 0.11, h: 0.07, d: 0.26, ty: -0.035, tz: 0.08, c: 'shoe' }, { n: 'footR', w: 0.11, h: 0.07, d: 0.26, ty: -0.035, tz: 0.08, c: 'shoe' }
  ];

  function buildUltra() {
    UP = {};
    var maps = { rib: ribTex(), face: faceTex(), shirt: shirtTex() }, c = new THREE.Color();
    parts = UDEF.map(function (s) {
      var g = new THREE.BoxGeometry(s.w, s.h, s.d); g.translate(s.tx || 0, s.ty || 0, s.tz || 0);
      if (s.uv === 'head') remapUV(g, headUV); else if (s.uv === 'torso') remapUV(g, torsoUV);
      var mat = s.eye ? new THREE.MeshBasicMaterial({ color: 0xe0d060 })
        : new THREE.MeshLambertMaterial({ color: 0xffffff, map: s.map ? maps[s.map] : null, alphaTest: s.alpha ? 0.5 : 0, side: s.alpha ? THREE.DoubleSide : THREE.FrontSide });
      var mesh = new THREE.InstancedMesh(g, mat, N);
      if (!s.eye) {
        for (var j = 0; j < N; j++) {
          c.set(s.c === 'skin' ? Z[j].col[0] : s.c === 'shirt' ? Z[j].col[1] : s.c === 'pant' ? Z[j].col[2] : 0x2a2522);
          mesh.setColorAt(j, c);
        }
      }
      mesh.frustumCulled = false; mesh.visible = vis; mesh.castShadow = mesh.receiveShadow = !s.eye;
      W.scene.add(mesh); UP[s.n] = mesh;
      return mesh;
    });
  }

  var JM = {};
  ['p', 't', 'n', 'h', 'j', 'sl', 'sr', 'el', 'er', 'hl', 'hr', 'tl', 'tr', 'kl', 'kr', 'fl', 'fr', 'tmp', 'sc'].forEach(function (k) { JM[k] = new THREE.Matrix4(); });
  // sendi: induk, geser, lalu putar (y, z, x)
  function J(out, par, x, y, zz, rx, ry, rz) {
    out.copy(par); JM.tmp.makeTranslation(x, y, zz); out.multiply(JM.tmp);
    if (ry) { JM.tmp.makeRotationY(ry); out.multiply(JM.tmp); }
    if (rz) { JM.tmp.makeRotationZ(rz); out.multiply(JM.tmp); }
    if (rx) { JM.tmp.makeRotationX(rx); out.multiply(JM.tmp); }
  }

  function writeUltra(i, z, t) {
    var dead = z.state === 'dead', chase = z.state === 'chase', ph = z.phase, amt = dead ? 0 : Math.min(1, z.v / 1.1), bad = z.limp, PI = 3.14159;
    root.makeRotationY(z.yaw); root.setPosition(z.x, z.y, z.z);
    if (z.fall > 0) { r1.makeRotationX(z.fall * 1.5708); root.multiply(r1); }
    JM.sc.makeScale(z.sc, z.sc, z.sc); root.multiply(JM.sc);
    var sw = Math.sin(ph), twist = sw * 0.12 * amt, roll = bad * 0.07 * sw * amt, dip = 0.035 * Math.max(0, Math.sin(ph + (bad > 0 ? 0 : PI))) * amt;
    var pB = ph, pG = ph + PI;
    var swG = Math.sin(pG) * 0.5 * amt, kG = Math.max(0, Math.sin(pG + 1.3)) * 0.75 * amt,
        swB = Math.sin(pB) * 0.24 * amt, kB = Math.max(0, Math.sin(pB + 1.3)) * 0.22 * amt, fB = 0.18 + 0.45 * Math.max(0, Math.sin(pB + 0.9)) * amt;
    var lSw, lK, lF, rSw, rK, rF;
    if (bad < 0) { lSw = swB; lK = kB; lF = fB; rSw = swG; rK = kG; rF = 0.1; } else { rSw = swB; rK = kB; rF = fB; lSw = swG; lK = kG; lF = 0.1; }
    if (dead) { lSw = rSw = 0; lK = rK = 0.1; lF = rF = 0.2; }
    var lean = dead ? 0.1 : 0.4 + sw * 0.03 * amt + Math.sin(t * 1.5 + i) * 0.02 + (chase ? 0.1 : 0) + (z.stun > 0 ? -0.35 : 0);
    J(JM.p, root, 0, 0.91 - dip, 0, 0, twist, roll);
    J(JM.t, JM.p, 0, 0.1, 0, lean, -twist * 1.4, -roll * 1.6);
    J(JM.n, JM.t, 0, 0.52, 0, 0.18, 0, 0);
    var look = chase || dead ? 0 : Math.sin(t * 0.7 + i * 1.7) * 0.35, hp = (dead ? 0.5 : chase ? -0.38 : -0.28) + (z.stun > 0 ? -0.5 : 0) + Math.sin(t * 1.1 + i) * 0.04;
    J(JM.h, JM.n, 0, 0.09, 0, hp, look, z.hr + (dead ? 0.5 : 0));
    var atk = z.swing > 0 ? Math.sin((0.5 - z.swing) / 0.5 * PI) : 0;
    J(JM.j, JM.h, 0, 0.015, -0.02, 0.28 + Math.max(0, Math.sin(t * 2.1 + i * 2)) * 0.2 + atk * 0.45 + (dead ? 0.3 : 0), 0, 0);
    var aL, aR, eL, eR, tw = Math.sin(t * 9 + i * 3) > 0.96 ? 0.12 : 0, armSw = Math.sin(ph + PI) * 0.18 * amt;
    if (dead) { aL = aR = -0.25; eL = eR = -0.2; }
    else if (chase) { aL = aR = -1.15 + tw - atk * 0.5; eL = eR = -0.25; }
    else if (z.arm === 1) { aR = -1.0 + tw; eR = -0.35; aL = -0.12 + armSw; eL = -0.3; }
    else if (z.arm === 2) { aL = aR = -0.85 + tw; eL = eR = -0.4; }
    else { aL = -0.1 + armSw; aR = -0.1 - armSw; eL = eR = -0.3; }
    J(JM.sl, JM.t, -0.24, 0.46, 0, aL, 0, -0.1); J(JM.sr, JM.t, 0.24, 0.46, 0, aR, 0, 0.1);
    J(JM.el, JM.sl, 0, -0.34, 0, eL, 0, 0); J(JM.er, JM.sr, 0, -0.34, 0, eR, 0, 0);
    J(JM.hl, JM.el, 0, -0.32, 0, 0.35, 0, 0); J(JM.hr, JM.er, 0, -0.32, 0, 0.35, 0, 0);
    J(JM.tl, JM.p, -0.1, 0, 0, -lSw, 0, 0); J(JM.tr, JM.p, 0.1, 0, 0, -rSw, 0, 0);
    J(JM.kl, JM.tl, 0, -0.42, 0, lK, 0, 0); J(JM.kr, JM.tr, 0, -0.42, 0, rK, 0, 0);
    J(JM.fl, JM.kl, 0, -0.42, 0, lF, 0, 0); J(JM.fr, JM.kr, 0, -0.42, 0, rF, 0, 0);
    UP.pelvis.setMatrixAt(i, JM.p); UP.torso.setMatrixAt(i, JM.t); UP.shirt.setMatrixAt(i, z.shirt ? JM.t : zero);
    UP.neck.setMatrixAt(i, JM.n); UP.head.setMatrixAt(i, JM.h); UP.jaw.setMatrixAt(i, JM.j);
    UP.eyeL.setMatrixAt(i, dead ? zero : JM.h); UP.eyeR.setMatrixAt(i, dead ? zero : JM.h);
    UP.uarmL.setMatrixAt(i, JM.sl); UP.uarmR.setMatrixAt(i, JM.sr); UP.farmL.setMatrixAt(i, JM.el); UP.farmR.setMatrixAt(i, JM.er);
    UP.handL.setMatrixAt(i, JM.hl); UP.handR.setMatrixAt(i, JM.hr);
    UP.thighL.setMatrixAt(i, JM.tl); UP.thighR.setMatrixAt(i, JM.tr); UP.shinL.setMatrixAt(i, JM.kl); UP.shinR.setMatrixAt(i, JM.kr);
    UP.footL.setMatrixAt(i, JM.fl); UP.footR.setMatrixAt(i, JM.fr);
  }

  // ---------- Perilaku ----------
  var o = { x: 0, z: 0, y: 0 };
  function step(z, dx, dz, d, dt, onHit, py, stealth) {
    if (z.state === 'dead') { z.fall = Math.min(1, z.fall + dt * 1.8); z.t -= dt; if (z.t <= 0) { z.state = 'gone'; z.t = 150; } return; }
    if (z.state === 'gone') {
      z.t -= dt;
      if (z.t <= 0 && d > 60) { z.x = z.hx; z.z = z.hz; z.y = W.height(z.x, z.z); z.hp = 100; z.state = 'idle'; z.fall = 0; }
      return;
    }
    z.atk -= dt; z.swing = Math.max(0, z.swing - dt); z.stun -= dt;
    var feet = py - 1.7, same = Math.abs(feet - z.y) < 2.2;
    if (z.state === 'idle' && d < z.sight * (stealth || 1) && same) { z.state = 'chase'; groan(d); }
    else if (z.state === 'chase' && d > 60) { z.state = 'idle'; z.wx = z.hx; z.wz = z.hz; z.waitT = 4; }
    var tx, tz, sp = 0;
    if (z.state === 'chase') { tx = dx + z.x; tz = dz + z.z; sp = z.stun > 0 ? 0 : (d < 1.4 ? 0 : z.spd); }
    else {
      z.waitT -= dt;
      if (z.waitT <= 0) { var an = Math.random() * 6.283, r = Math.random() * 12; z.wx = z.hx + Math.cos(an) * r; z.wz = z.hz + Math.sin(an) * r; z.waitT = 3 + Math.random() * 5; z.moving = Math.random() < 0.7; }
      tx = z.wx; tz = z.wz; sp = z.moving ? 0.7 : 0;
      if ((tx - z.x) * (tx - z.x) + (tz - z.z) * (tz - z.z) < 1) sp = 0;
    }
    z.v = sp;
    var da;
    if (sp > 0) {
      da = Math.atan2(tx - z.x, tz - z.z) - z.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); z.yaw += da * Math.min(1, dt * 6);
      var nx = z.x + Math.sin(z.yaw) * sp * dt, nz = z.z + Math.cos(z.yaw) * sp * dt;
      if (W.height(nx, nz) > -0.25 || Places.floor(nx, nz, z.y) > -1e8) { z.x = nx; z.z = nz; }
      z.phase += dt * sp * (isUltraZ ? 3.6 : 2.4);
    } else if (z.state === 'chase') {
      da = Math.atan2(dx, dz) - z.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); z.yaw += da * Math.min(1, dt * 8);
    }
    o.x = z.x; o.z = z.z; o.y = z.y + 1.7; W.collide(o); z.x = o.x; z.z = o.z;
    var fl = Places.floor(z.x, z.z, z.y), gy = (Places.inside(z.x, z.y, z.z) && fl > -1e8) ? fl : Math.max(W.height(z.x, z.z), fl);
    z.y += (gy - z.y) * Math.min(1, dt * 12);
    if (z.state === 'chase' && d < 1.6 && z.atk <= 0 && z.stun <= 0 && Math.abs(feet - z.y) < 1.6) { z.atk = 1.3; z.swing = 0.5; onHit(8 + Math.random() * 4); }
  }

  function update(px, py, pz, dt, t, onHit, stealth) {
    if (!parts || !vis) return;
    for (var i = 0; i < N; i++) {
      var z = Z[i], dx = px - z.x, dz = pz - z.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d > 170) { if (!z.hid) { hideAt(i); z.hid = true; } continue; }
      z.hid = false;
      step(z, dx, dz, d, dt, onHit, py, stealth);
      write(i, z, t);
    }
    for (var k = 0; k < parts.length; k++) parts[k].instanceMatrix.needsUpdate = true;
  }

  // Pukulan pemain: kerucut di depan, 3 pukulan membunuh
  function hit(px, pz, yaw, dmg) {
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), n = 0;
    for (var i = 0; i < N; i++) {
      var z = Z[i];
      if (z.state === 'dead' || z.state === 'gone') continue;
      var dx = z.x - px, dz = z.z - pz, d = Math.sqrt(dx * dx + dz * dz);
      if (d < 2.8 && d > 0.01 && (dx * fx + dz * fz) / d > 0.35) {
        z.hp -= dmg || 34; z.stun = 0.45; z.x += dx / d * 0.9; z.z += dz / d * 0.9;
        if (z.state === 'idle') z.state = 'chase';
        if (z.hp <= 0) { z.state = 'dead'; z.fall = 0; z.t = 12; killed++; }
        n++;
      }
    }
    if (n) thud();
    return n;
  }

  function reset() {
    killed = 0;
    for (var i = 0; i < Z.length; i++) {
      var z = Z[i];
      z.x = z.hx; z.z = z.hz; z.y = W.height(z.x, z.z); z.hp = 100; z.state = 'idle'; z.fall = 0;
      z.atk = 0; z.stun = 0; z.swing = 0; z.moving = false; z.hid = false; z.t = 0; z.v = 0;
    }
  }


  function shootNear(x, z, range) {
    var best = null, bd = range || 30;
    for (var i = 0; i < Z.length; i++) {
      var q = Z[i];
      if (q.state === 'dead' || q.state === 'gone') continue;
      var d = Math.hypot(q.x - x, q.z - z);
      if (d < bd) { bd = d; best = q; }
    }
    if (!best) return null;
    best.hp = 0; best.state = 'dead'; best.fall = 0; best.t = 12; killed++;
    return { x: best.x, z: best.z };
  }

  function spawnAmbush(cx, cz, count) {
    var cand = Z.slice().sort(function (a, b) {
      var sa = (a.state === 'gone' || a.state === 'dead') ? 1e9 : Math.hypot(a.x - cx, a.z - cz);
      var sb = (b.state === 'gone' || b.state === 'dead') ? 1e9 : Math.hypot(b.x - cx, b.z - cz);
      return sb - sa;
    });
    var n = Math.min(count || 4, cand.length);
    for (var i = 0; i < n; i++) {
      var q = cand[i], ang = (i / n) * Math.PI * 1.1 - Math.PI * 0.05, r = 18 + (i % 2) * 5;
      q.x = cx + Math.cos(ang) * r;
      q.z = cz + Math.abs(Math.sin(ang)) * r + 8;
      q.y = W.height(q.x, q.z);
      q.hp = 100; q.state = 'chase'; q.fall = 0; q.atk = 0; q.stun = 0; q.swing = 0; q.hid = false; q.t = 0;
    }
  }

  window.Sfx = { tone: tone };
  window.Zombies = {
    kills: function () { return killed; },
    countKill: function () { killed++; },
    show: function (v) {
      vis = v;
      var curMp = !!(window.Net && Net.active()); if (v && (!parts || lastMp !== curMp || (!curMp && lastQ !== Settings.data.quality))) build();
      if (parts) parts.forEach(function (p) { p.visible = v; });
    },
    update: update, hit: hit, thud: thud, reset: reset, shootNear: shootNear, spawnAmbush: spawnAmbush, all: function () { return Z; }
  };
})();
