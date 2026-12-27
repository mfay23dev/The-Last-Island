// Mode main: terrain, rumput di kaki, air, berenang, joystick & kamera sentuh
(function () {
  var W = window.World, $ = function (id) { return document.getElementById(id); };
  var GQ = {
    rendah: [[0, 18, 0.9, 1], [18, 45, 2.2, 1.6], [45, 80, 4.5, 2.4]],
    sedang: [[0, 25, 0.6, 1], [25, 60, 1.5, 1.5], [60, 100, 3, 2.2]],
    tinggi: [[0, 30, 0.5, 1], [30, 70, 1.2, 1.5], [70, 110, 2.4, 2.2]],
    ultra: [[0, 32, 0.45, 1], [32, 75, 1.1, 1.5], [75, 120, 2.2, 2.2]]
  };
  var p = { x: 0, y: 0, z: 0, vy: 0, yaw: Math.PI, pitch: 0, swim: false, drop: 0 };
  var mv = { x: 0, y: 0 }, jump = false, dive = false, chop = false, cd = 0, kick = 0, inv = { log: 0, iron: 0, stone: 0, ammo: 0 }, running = false;
  var hp = 100, hitCd = 0, hurtT = 0, lastHurt = 0, dead = false, mineSeen = false, cine = null, intro = null, climax = null, ending = null, saveT = 0, stance = 0, camDrop = 0, actDown = false, actPress = false, lastAct = null;
  var tool = 'hand', hadAxe = false, hadPick = false, hadHammer = false, mpTalk = null, mpMet = false;
  var grass, gc, gcx = 1e9, gcz = 1e9, gu = { value: 0 };

  // ---------- Rumput ----------
  function tuft() {
    var P = [], C = [], N = [], w = 0.12, h = 0.75;
    [[1, 0], [0, 1], [0.7, 0.7]].forEach(function (a) {
      P.push(-a[0] * w, 0, -a[1] * w, a[0] * w, 0, a[1] * w, 0, h, 0);
      C.push(0.16, 0.33, 0.1, 0.16, 0.33, 0.1, 0.55, 0.8, 0.3);
      N.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    return g;
  }
  var gmat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  gmat.onBeforeCompile = function (s) {
    s.uniforms.uTime = gu;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed = vec3(position);' +
      'float sw = position.y * position.y * 0.35;' +
      'transformed.x += sin(uTime * 1.6 + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5) * sw;' +
      'transformed.z += cos(uTime * 1.3 + instanceMatrix[3].z * 0.6) * sw * 0.6;');
  };
  function hh(i, k, s) { var n = Math.sin(i * 127.1 + k * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }

  function buildGrass() {
    if (grass) { W.scene.remove(grass); grass.geometry.dispose(); }
    gc = GQ[Settings.data.quality];
    var n = 0;
    gc.forEach(function (r) { n += Math.pow(2 * Math.floor(r[1] / r[2]) + 1, 2); });
    grass = new THREE.InstancedMesh(tuft(), gmat, n);
    grass.frustumCulled = false; grass.count = 0;
    W.scene.add(grass); gcx = 1e9; gjob = null;
  }

  // Tiga lapis: [jarak dalam, jarak luar, jarak antar helai, skala helai]
  // Rumput disusun bertahap di beberapa frame lalu ditukar sekaligus, supaya tidak ada hentakan saat berjalan
  var gjob = null, gbuf = null, gm = new THREE.Matrix4(), gq = new THREE.Quaternion(), ge = new THREE.Euler(), gv = new THREE.Vector3(), gs = new THREE.Vector3();
  function startGrass(px, pz) {
    var len = grass.instanceMatrix.array.length;
    if (!gbuf || gbuf.length !== len) gbuf = new Float32Array(len);
    gjob = { px: px, pz: pz, ri: 0, n: 0, init: false, i: 0, k: 0, i0: 0, k0: 0, r: 0 };
  }
  function stepGrass(budget) {
    var J = gjob, px = J.px, pz = J.pz, cells = 0;
    while (J.ri < gc.length && cells < budget) {
      var ring = gc[J.ri], sp = ring[2], big = ring[3], r0 = ring[0] * ring[0], r1 = ring[1] * ring[1];
      if (!J.init) { J.r = Math.floor(ring[1] / sp); J.i0 = Math.round(px / sp); J.k0 = Math.round(pz / sp); J.i = J.i0 - J.r; J.k = J.k0 - J.r; J.init = true; }
      while (J.i <= J.i0 + J.r && cells < budget) {
        cells++;
        var i = J.i, k = J.k;
        if (++J.k > J.k0 + J.r) { J.i++; J.k = J.k0 - J.r; }
        var x = (i + hh(i, k, 0) - 0.5) * sp, z = (k + hh(i, k, 1) - 0.5) * sp, dx = x - px, dz = z - pz, d2 = dx * dx + dz * dz;
        if (d2 > r1 || d2 < r0) continue;
        var h = W.height(x, z);
        if (h < 0.8 || h > 30 || Chunks.plaza(x, z) > 0.05 || Places.pad(x, z)) continue;
        var sc = (0.7 + hh(i, k, 2) * 0.9) * big;
        gv.set(x, h - 0.05, z); gs.set(sc, sc * (0.8 + hh(i, k, 3) * 0.6), sc);
        gq.setFromEuler(ge.set(0, hh(i, k, 3) * 6.28, 0));
        gm.compose(gv, gq, gs); gm.toArray(gbuf, J.n * 16); J.n++;
      }
      if (J.i > J.i0 + J.r) { J.ri++; J.init = false; }
    }
    if (J.ri >= gc.length) {
      grass.instanceMatrix.array.set(gbuf); grass.count = J.n; grass.instanceMatrix.needsUpdate = true;
      gcx = px; gcz = pz; gjob = null;
    }
  }

  // ---------- Alat (Tool) ----------
  var hadGun = false;
  function unlockedTools() {
    var list = ['hand'];
    if (NPC.hasAxe()) list.push('axe');
    if (NPC.hasPick()) list.push('pick');
    if (window.MpStory && MpStory.hasHammer && MpStory.hasHammer()) list.push('hammer');
    if (window.Shotgun && Shotgun.has()) list.push('shotgun');
    return list;
  }
  function updTool() {
    var list = unlockedTools();
    if (list.indexOf(tool) < 0) tool = 'hand';
    var map = { hand: ['\u270B', 'Tangan'], axe: ['\uD83E\uDE93', 'Kapak'], pick: ['\u26CF\uFE0F', 'Beliung'], hammer: ['\uD83D\uDD28', 'Palu'], shotgun: ['\uD83D\uDD2B', 'Shotgun'] };
    var d = map[tool];
    $('toolIcon').textContent = d[0];
    $('toolLbl').textContent = d[1];
  }
  function cycleTool() {
    var list = unlockedTools();
    tool = list[(list.indexOf(tool) + 1) % list.length];
    updTool();
    var names = { hand: 'Tangan kosong', axe: 'Kapak', pick: 'Beliung', hammer: 'Palu', shotgun: 'Shotgun' };
    note('Alat: ' + names[tool]);
  }

  // ---------- Kontrol sentuh ----------
  var joy = $('joy'), knob = $('knob'), look = $('look'), joyId = null, lookId = null, lx = 0, ly = 0;
  function moveJoy(t) {
    var r = joy.getBoundingClientRect(), m = r.width / 2,
        dx = t.clientX - (r.left + m), dy = t.clientY - (r.top + m), d = Math.hypot(dx, dy);
    if (d > m) { dx *= m / d; dy *= m / d; }
    mv.x = dx / m; mv.y = -dy / m;
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  }
  joy.addEventListener('touchstart', function (e) { e.preventDefault(); var t = e.changedTouches[0]; joyId = t.identifier; moveJoy(t); }, { passive: false });
  look.addEventListener('touchstart', function (e) { e.preventDefault(); var t = e.changedTouches[0]; lookId = t.identifier; lx = t.clientX; ly = t.clientY; }, { passive: false });
  $('btnJump').addEventListener('touchstart', function (e) { e.preventDefault(); if (stance) stance = 0; else jump = true; }, { passive: false });
  $('btnJump').addEventListener('touchend', function (e) { e.preventDefault(); jump = false; }, { passive: false });
  $('btnDive').addEventListener('touchstart', function (e) { e.preventDefault(); dive = true; }, { passive: false });
  $('btnDive').addEventListener('touchend', function (e) { e.preventDefault(); dive = false; }, { passive: false });
  $('btnAct').addEventListener('touchstart', function (e) { e.preventDefault(); actDown = true; actPress = true; }, { passive: false });
  $('btnAct').addEventListener('touchend', function (e) { e.preventDefault(); actDown = false; }, { passive: false });
  $('btnTool').addEventListener('touchstart', function (e) { e.preventDefault(); cycleTool(); }, { passive: false });
  $('btnTool').addEventListener('click', function (e) { if (e.detail) cycleTool(); });
  $('btnSit').addEventListener('touchstart', function (e) { e.preventDefault(); if (!p.swim && !dead) stance = stance === 1 ? 0 : 1; }, { passive: false });
  $('btnProne').addEventListener('touchstart', function (e) { e.preventDefault(); if (!p.swim && !dead) stance = stance === 2 ? 0 : 2; }, { passive: false });
  document.addEventListener('touchmove', function (e) {
    if (!running) return;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      if (t.identifier === joyId) moveJoy(t);
      else if (t.identifier === lookId) {
        p.yaw -= (t.clientX - lx) * 0.005;
        p.pitch = Math.max(-1.4, Math.min(1.4, p.pitch - (t.clientY - ly) * 0.005));
        lx = t.clientX; ly = t.clientY;
      }
    }
  }, { passive: false });
  function endTouch(e) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      var id = e.changedTouches[i].identifier;
      if (id === joyId) { joyId = null; mv.x = mv.y = 0; knob.style.transform = ''; }
      if (id === lookId) lookId = null;
    }
  }
  document.addEventListener('touchend', endTouch);
  document.addEventListener('touchcancel', endTouch);

  // ---------- Simpan & lanjutkan ----------
  var SAVE_KEY = 'tli_save_v1';
  function readSave() {
    try { var s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && s.v === 1 ? s : null; } catch (e) { return null; }
  }
  function writeSave() {
    if (!running || dead || intro || climax || ending || (window.Net && Net.active())) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, x: p.x, y: p.y, z: p.z, yaw: p.yaw, hp: hp, log: inv.log, iron: inv.iron, stone: inv.stone, ammo: inv.ammo, tool: tool, seen: mineSeen, chopped: Chunks.getChopped(), npc: NPC.save(), rocks: Rocks.save() }));
    } catch (e) {}
  }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem('tli_mine_seen'); } catch (e) {} }
  window.addEventListener('pagehide', writeSave);
  document.addEventListener('visibilitychange', function () { if (document.hidden) writeSave(); });

  // ---------- Adegan pembuka (alur cerita) ----------
  var T = { flash: 21.6, swap: 22.0, titleA: 23.8, titleB: 26.8, wake: 27.2, end: 30.7 };
  var SUBS = [
    { a: 0.9, b: 3.6, s: 'Aku seorang penambang.' },
    { a: 3.9, b: 8.2, s: 'Hari itu aku menelusuri bagian tambang yang paling dalam.' },
    { a: 9.5, b: 12.0, s: 'Di ujung terowongan... ada sesuatu yang berkedip.' },
    { a: 13.0, b: 16.4, s: 'Sebuah baterai. Dan sebuah remote dengan satu tombol merah.' },
    { a: 16.7, b: 19.2, s: 'Entah kenapa... aku memasangnya.' },
    { a: 19.5, b: 21.5, s: 'Aku menekan tombolnya.' }
  ];
  function startIntro() {
    intro = { t: 0, swapped: false, f2: false, f3: false, cam: null };
    $('intro').classList.add('on');
    $('introBlack').style.opacity = 1; $('introText').textContent = ''; $('introSub').textContent = ''; $('introFlash').style.opacity = 0;
    $('scene').style.filter = ''; $('hud').style.visibility = 'hidden';
    Story.start();
  }
  function endIntro() {
    if (intro && !intro.swapped) Story.end();
    intro = null;
    $('intro').classList.remove('on');
    $('introFlash').style.opacity = 0; $('introBlack').style.opacity = 1; $('introSub').textContent = '';
    $('scene').style.filter = ''; $('hud').style.visibility = '';
  }
  // setelah kilatan: pindah dari gua ke pantai (sembilan tahun kemudian)
  function swapToBeach() {
    intro.swapped = true; intro.cam = null; Story.end();
    var bs = Chunks.spawn();
    Chunks.warp(bs[0], bs[1]);
    p.x = bs[0]; p.z = bs[1]; p.yaw = Math.PI; p.pitch = 0; p.vy = 0; p.swim = false;
    p.y = W.height(p.x, p.z) + 1.7;
    Fish.show(true, p.x, p.z); gcx = 1e9;
    $('scene').style.filter = 'blur(10px)';
  }
  function runIntro(dt) {
    intro.t += dt;
    var t = intro.t, el = $('introText'), sub = $('introSub');
    if (t >= T.swap && !intro.swapped) swapToBeach();
    if (!intro.swapped) intro.cam = Story.update(t);
    var st = '', so = 0;
    SUBS.forEach(function (q) { if (t >= q.a && t <= q.b) { st = q.s.slice(0, Math.floor((t - q.a) * 30)); so = Math.min(1, (q.b - t) / 0.5); } });
    sub.textContent = st; sub.style.opacity = so;
    var big = t >= T.titleA && t <= T.titleB;
    el.textContent = big ? 'SEMBILAN TAHUN KEMUDIAN' : ''; el.className = big ? 'big' : '';
    el.style.opacity = big ? Math.min(1, (t - T.titleA) / 0.8, (T.titleB - t) / 0.8) : 0;
    var bk = 0;
    if (t < 1.5) bk = 1 - t / 1.5;
    else if (t >= 8.4 && t < 9.4) bk = 1 - Math.abs(t - 8.9) / 0.5;
    else if (t >= T.swap) bk = t >= T.wake ? 1 - Math.min(1, (t - T.wake) / 3.2) : 1;
    $('introBlack').style.opacity = bk;
    var f = 0;
    if (t > T.flash && t < T.flash + 1.2) f = t < T.flash + 0.4 ? (t - T.flash) / 0.4 : Math.max(0, 1 - (t - T.flash - 0.4) / 0.8);
    $('introFlash').style.opacity = f;
    if (t > T.flash && !intro.f2) { intro.f2 = true; Sfx.tone(70, 28, 2.6, 0.3, 'sine'); Sfx.tone(200, 1600, 0.6, 0.12, 'sawtooth'); }
    if (t > T.wake) {
      var u = Math.min(1, (t - T.wake) / 3.2);
      if (!intro.f3) { intro.f3 = true; Sfx.tone(120, 80, 3, 0.06, 'sine'); }
      $('scene').style.filter = u < 1 ? 'blur(' + ((1 - u) * 10).toFixed(1) + 'px)' : '';
    }
    if (t > T.end) endIntro();
  }
  var CLIMAX_SUBS = [
    { a: 0.4, b: 4.0, s: 'Ada baterai biru di sana... tapi aku terlalu takut untuk mengambilnya.' },
    { a: 4.3, b: 8.8, s: 'Kakek maju mengambil baterai itu dan memasangkannya ke remotku.' },
    { a: 9.1, b: 12.6, s: 'Portal oval ungu menyala terang! Seluruh gua mulai berguncang!' },
    { a: 12.9, b: 15.4, s: 'Kakek: "Cepat masuk! Biarkan aku sendiri di sini!"' }
  ];
  var END1_SUBS = [
    { a: 0.3, b: 4.2, s: 'Aku berlari masuk ke dalam portal ungu yang menyilaukan...' },
    { a: 5.0, b: 9.8, s: 'Mataku perlahan terbuka... cahaya itu membawaku kembali ke pantai awal.' },
    { a: 10.3, b: 15.8, s: 'Seorang wanita menghampiriku dan mengulurkan air minum.' },
    { a: 16.4, b: 24.5, s: 'Di sekitar pantai, anak-anak tertawa bebas bermain kejar-kejaran.' }
  ];
  var END2_SUBS = [
    { a: 0.3, b: 3.2, s: 'Aku: "Tidak! Aku tidak akan meninggalkanmu!"' },
    { a: 3.5, b: 8.3, s: 'Kami berlari sekuat tenaga menuju mulut gua...' },
    { a: 8.8, b: 13.5, s: 'Aku menoleh ke belakang—BUMM! Tanah longsor menimpa Kakek! Ia melempar shotgun-nya ke arahku!' },
    { a: 13.8, b: 17.2, s: 'Aku menangis sejadi-jadinya... lalu pulang membawa shotgun itu ke rumah.' },
    { a: 18.2, b: 22.8, s: 'Beberapa hari berlalu. Saat memancing, aku menatap ke permukaan air...' },
    { a: 23.2, b: 28.4, s: 'Aku melihat diriku yang sudah tua dan beruban... persis seperti Kakek.' },
    { a: 29.5, b: 34.8, s: 'Aku masuk ke dalam rumah. Seorang anak kecil berkostum penambang melangkah masuk.' },
    { a: 35.2, b: 39.8, s: 'Aku: "Akhirnya kau datang juga, Nak..."' }
  ];

  function showSubs(list, t) {
    var st = '', so = 0;
    list.forEach(function (q) { if (t >= q.a && t <= q.b) { st = q.s.slice(0, Math.floor((t - q.a) * 20)); so = Math.min(1, (q.b - t) / 0.55); } });
    $('introSub').textContent = st; $('introSub').style.opacity = so;
  }

  function startClimax() {
    if (climax || ending) return;
    climax = { t: 0, chosen: false, cam: null };
    $('intro').classList.add('on');
    $('introBlack').style.opacity = 0; $('introText').textContent = ''; $('introSub').textContent = ''; $('introFlash').style.opacity = 0;
    $('hud').style.visibility = 'hidden';
    Story.startClimax();
  }
  function runClimax(dt) {
    if (!climax.chosen) climax.t = Math.min(15.5, climax.t + dt);
    var t = climax.t;
    climax.cam = Story.updateClimax(t);
    showSubs(CLIMAX_SUBS, t);
    $('introFlash').style.opacity = t > 8.9 && t < 9.7 ? Math.max(0, 1 - Math.abs(t - 9.2) / 0.4) * 0.45 : 0;
    if (t >= 15.5 && !climax.chosen) {
      climax.chosen = true;
      $('choiceOverlay').hidden = false;
    }
  }

  function startEnding(kind) {
    $('choiceOverlay').hidden = true;
    if (climax) { Story.endClimax(); climax = null; }
    ending = { kind: kind, t: 0, p1: false, p2: false, cam: null };
    $('intro').classList.add('on');
    $('introBlack').style.opacity = 0; $('introText').textContent = ''; $('introSub').textContent = ''; $('introFlash').style.opacity = 0;
    $('scene').style.filter = '';
    $('hud').style.visibility = 'hidden';
    if (kind === 1) Story.startEnding1(); else Story.startEnding2();
  }
  function finishEnding() {
    var kind = ending ? ending.kind : 1;
    ending = null;
    if (kind === 1) Story.endEnding1(); else Story.endEnding2();
    $('intro').classList.remove('on');
    $('introFlash').style.opacity = 0; $('introBlack').style.opacity = 0; $('introSub').textContent = '';
    $('scene').style.filter = '';
    $('hud').style.visibility = '';
    NPC.completeEnding();
    writeSave();
    $('endBadge').textContent = kind === 1 ? 'ENDING 1' : 'ENDING 2';
    $('endTitle').textContent = kind === 1 ? 'Pulang dengan Damai' : 'Akhirnya Kau Datang Juga, Nak';
    $('endingStats').textContent = 'Zombie dikalahkan: ' + Zombies.kills() + '  •  Gelondong: ' + inv.log;
    $('endingScreen').hidden = false;
  }
  function runEnding(dt) {
    ending.t += dt;
    var t = ending.t, k = ending.kind;
    if (k === 1) {
      if (t >= 4.5 && !ending.p1) {
        ending.p1 = true;
        var sp = Chunks.spawn();
        Chunks.warp(sp[0], sp[1]);
        p.x = sp[0]; p.z = sp[1]; p.y = W.height(p.x, p.z) + 1.7;
        gcx = 1e9;
      }
      ending.cam = Story.updateEnding1(t);
      showSubs(END1_SUBS, t);
      var bu = Math.min(1, Math.max(0, (t - 4.5) / 3.8));
      $('scene').style.filter = (t >= 4.5 && bu < 1) ? 'blur(' + ((1 - bu) * 10).toFixed(1) + 'px)' : '';
      $('introFlash').style.opacity = t > 3.6 && t < 5.0 ? Math.max(0, 1 - Math.abs(t - 4.3) / 0.7) * 0.95 : 0;
      $('introBlack').style.opacity = t > 24.5 ? Math.min(1, (t - 24.5) / 1.5) : 0;
      if (t > 26.0) finishEnding();
    } else {
      if (t >= 17.5 && !ending.p1) {
        ending.p1 = true;
        var dk = Chunks.at.dock;
        Chunks.warp(dk.x, dk.z);
        p.x = dk.x; p.z = dk.z; p.y = 1.55 + 1.7;
        gcx = 1e9;
      }
      if (t >= 29.0 && !ending.p2) {
        ending.p2 = true;
        var hs = Chunks.at.house;
        Chunks.warp(hs.x, hs.z);
        p.x = hs.x; p.z = hs.z; p.y = W.height(hs.x, hs.z) + 1.7;
        gcx = 1e9;
      }
      ending.cam = Story.updateEnding2(t);
      showSubs(END2_SUBS, t);
      var bk = 0;
      if (t >= 16.7 && t < 18.3) bk = 1 - Math.abs(t - 17.5) / 0.8;
      else if (t >= 28.2 && t < 29.8) bk = 1 - Math.abs(t - 29.0) / 0.8;
      else if (t > 39.5) bk = Math.min(1, (t - 39.5) / 1.5);
      $('introBlack').style.opacity = bk;
      $('introFlash').style.opacity = t > 8.9 && t < 9.7 ? Math.max(0, 1 - Math.abs(t - 9.2) / 0.4) * 0.55 : 0;
      if (t > 41.0) finishEnding();
    }
  }
  function triggerEnding(k) {
    if (window.Net && Net.active() && window.MpStory) {
      $('choiceOverlay').hidden = true;
      if (climax) { Story.endClimax(); climax = null; }
      Net.sendEvent({ t: 'ending', kind: k });
    } else startEnding(k);
  }
  $('btnEnd1').addEventListener('click', function () { triggerEnding(1); });
  $('btnEnd2').addEventListener('click', function () { triggerEnding(2); });
  $('introSkip').addEventListener('click', function () {
    if (window.MpStory && MpStory.busy()) MpStory.skip();
    else if (intro) intro.t = intro.t < T.wake ? T.wake : T.end + 0.1;
    else if (climax && !climax.chosen) climax.t = 15.5;
    else if (ending) ending.t = ending.kind === 1 ? 26.1 : 41.1;
  });
  $('endContinue').addEventListener('click', function () {
    $('endingScreen').hidden = true;
    var sp = Chunks.spawn();
    Chunks.warp(sp[0], sp[1]);
    p.x = sp[0]; p.z = sp[1]; p.yaw = Math.PI; p.pitch = 0; p.vy = 0; p.swim = false;
    p.y = W.height(p.x, p.z) + 1.7;
    note('Kamu bebas menjelajah pulau.');
  });
  $('endMenu').addEventListener('click', function () {
    $('endingScreen').hidden = true;
    stop();
  });

  // ---------- Nyawa pemain ----------
  function updateHp() { $('hpBar').style.width = Math.max(0, hp) + '%'; }
  function damage(d) {
    if (dead || intro || climax || ending) return;
    hp -= d; hurtT = 1; lastHurt = 0; Zombies.thud(); updateHp();
    if (hp <= 0) { dead = true; $('dead').classList.add('on'); setTimeout(respawn, 2800); }
  }
  function respawn() {
    var sp = Chunks.spawn();
    Chunks.warp(sp[0], sp[1]);
    p.x = sp[0]; p.z = sp[1]; p.yaw = Math.PI; p.pitch = 0; p.vy = 0; p.swim = false;
    p.y = W.height(p.x, p.z) + 1.7;
    hp = 100; dead = false; updateHp(); $('dead').classList.remove('on');
  }

  // ---------- Silau matahari (Ultra) ----------
  var glareEl = null, flEls = [], gv = new THREE.Vector3(), sv = new THREE.Vector3(), glareK = 0;
  function updateGlare(cam, dt) {
    if (!glareEl) { glareEl = $('glare'); flEls = [$('fl1'), $('fl2'), $('fl3')]; }
    var info = W.sunInfo(), target = 0, sx = 50, sy = 50;
    if (info.on) {
      cam.getWorldDirection(gv);
      var d = gv.dot(info.dir);
      if (d > 0.35) {
        var occ = false;
        for (var s = 12; s <= 400 && !occ; s += 28) {
          var qx = cam.position.x + info.dir.x * s, qy = cam.position.y + info.dir.y * s, qz = cam.position.z + info.dir.z * s;
          if (W.height(qx, qz) > qy) occ = true;
        }
        sv.copy(cam.position).addScaledVector(info.dir, 500).project(cam);
        if (!occ && sv.z < 1) { target = Math.pow((d - 0.35) / 0.65, 2.2) * info.k; sx = (sv.x * 0.5 + 0.5) * 100; sy = (-sv.y * 0.5 + 0.5) * 100; }
      }
    }
    glareK += (target - glareK) * Math.min(1, dt * 6);
    if (glareK < 0.01) { if (glareEl.style.opacity !== '0') { glareEl.style.opacity = 0; flEls.forEach(function (f) { f.style.opacity = 0; }); } return; }
    var c = info.c;
    glareEl.style.opacity = Math.min(1, glareK);
    glareEl.style.background = 'radial-gradient(circle at ' + sx.toFixed(1) + '% ' + sy.toFixed(1) + '%, rgba(' + c + ',.95) 0%, rgba(' + c + ',.55) 6%, rgba(' + c + ',.18) 22%, rgba(' + c + ',0) 55%)';
    var offs = [0.45, 0.9, 1.4];
    flEls.forEach(function (f, i) {
      f.style.left = (50 + (50 - sx) * offs[i]).toFixed(1) + '%'; f.style.top = (50 + (50 - sy) * offs[i]).toFixed(1) + '%';
      f.style.opacity = Math.min(1, glareK * 0.8);
    });
  }

  // ---------- Animasi pertama kali masuk tambang ----------
  var SUB = 'Tambang tua... sudah bertahun-tahun tidak ada yang berani masuk ke sini.';
  function startCine() {
    cine = { t: 0, d1: false, d2: false };
    mineSeen = true;
    writeSave();
    $('fade').style.opacity = 1;
    Sfx.tone(70, 35, 3.4, 0.28, 'sine');
  }
  function runCine(dt) {
    cine.t += dt;
    var c = cine.t, da = Math.atan2(Math.sin(-p.yaw), Math.cos(-p.yaw));
    p.yaw += da * Math.min(1, dt * 3); p.pitch += (0 - p.pitch) * Math.min(1, dt * 3);
    $('fade').style.opacity = Math.max(0, 1 - c / 2.4);
    var n = Math.max(0, Math.floor((c - 0.9) * 26));
    $('sub').textContent = SUB.slice(0, n);
    $('sub').style.opacity = c < 5.6 ? 1 : Math.max(0, 1 - (c - 5.6) / 0.6);
    if (c > 1.6 && !cine.d1) { cine.d1 = true; Sfx.tone(2000, 900, 0.06, 0.05, 'sine'); }
    if (c > 3.4 && !cine.d2) { cine.d2 = true; Sfx.tone(1700, 800, 0.06, 0.05, 'sine'); }
    if (c > 6.2) { cine = null; $('sub').style.opacity = 0; $('fade').style.opacity = 0; }
  }

  // ---------- Gerak: jalan & berenang ----------
  function frame(dt, t) {
    gu.value = t;
    var inside = Places.inside(p.x, p.y - 1.7, p.z);
    W.setInterior(!!((intro && !intro.swapped) || climax || (ending && ending.kind === 1 && !ending.p1) || (ending && ending.kind === 2 && !ending.p1)));             // hanya gelap saat adegan cerita pembuka
    if (dead || cine || intro || climax || ending || (window.MpStory && MpStory.busy()) || NPC.busy() || (mpTalk && mpTalk.lock) || (NPC.doorBusy && NPC.doorBusy()) || (window.Forge && Forge.busy()) || (window.Fishing && Fishing.busy())) { mv.x = mv.y = 0; jump = dive = chop = false; actDown = actPress = false; }
    if (stance === 1 && Math.hypot(mv.x, mv.y) > 0.35) stance = 0;
    var sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    var fx = -sy, fz = -cy, rx = cy, rz = -sy;
    var wave = W.waveY(p.x, p.z, t), g = W.height(p.x, p.z), fl = Places.floor(p.x, p.z, p.y - 1.7);
    if (inside || fl > g) g = fl;
    var depth = wave - g;
    p.swim = p.swim ? depth > 0.6 : depth > 0.9;
    if (p.swim) stance = 0;

    if (p.swim) {
      var cp = Math.cos(p.pitch), idle = Math.abs(mv.x) + Math.abs(mv.y) < 0.1 && !jump && !dive;
      p.x += (fx * cp * mv.y + rx * mv.x) * 3 * dt;
      p.z += (fz * cp * mv.y + rz * mv.x) * 3 * dt;
      p.y += (Math.sin(p.pitch) * mv.y * 3 + (jump ? 2.2 : 0) - (dive ? 2.4 : 0) + (idle ? 0.8 : 0)) * dt;
      p.y = Math.min(p.y, wave + 0.6);
      p.y = Math.max(p.y, W.height(p.x, p.z) + 0.5);
      p.vy = 0;
    } else {
      var sp = (depth > 0.25 ? 3 : 4.5) * (stance === 2 ? 0.25 : 1);
      p.x += (fx * mv.y + rx * mv.x) * sp * dt;
      p.z += (fz * mv.y + rz * mv.x) * sp * dt;
      var fl2 = Places.floor(p.x, p.z, p.y - 1.7), ground = (inside && fl2 > -1e8 ? fl2 : Math.max(W.height(p.x, p.z), fl2)) + 1.7;
      p.vy -= 18 * dt;
      if (jump && p.y <= ground + 0.02) p.vy = 7;
      p.y += p.vy * dt;
      if (p.y < ground) {
        p.y += (ground - p.y) * Math.min(1, dt * 14);
        if (ground - p.y < 0.02) p.y = ground;
        p.vy = 0;
      }
    }
    if (cine) p.z -= 1.7 * dt;
    camDrop += ((stance === 0 ? 0 : stance === 1 ? 0.7 : 1.25) - camDrop) * Math.min(1, dt * 8);
    p.drop = camDrop;
    W.collide(p);
    if (window.Net && Net.collidePlayer) Net.collidePlayer(p);
    var rr = Math.hypot(p.x, p.z);
    var lim = Chunks.R * 1.15;
    if (rr > lim) { p.x *= lim / rr; p.z *= lim / rr; }

    var hasAxe = NPC.hasAxe(), hasPick = NPC.hasPick(), hasHammer = !!(window.MpStory && MpStory.hasHammer && MpStory.hasHammer());
    if (hasAxe && !hadAxe) { hadAxe = true; tool = 'axe'; updTool(); }
    if (hasPick && !hadPick) { hadPick = true; tool = 'pick'; updTool(); }
    if (hasHammer && !hadHammer) { hadHammer = true; tool = 'hammer'; updTool(); }
    if (window.Shotgun && Shotgun.has() && !hadGun) { hadGun = true; tool = 'shotgun'; updTool(); }

    cd -= dt; hitCd -= dt; kick = Math.max(0, kick - dt * 0.5);
    // satu tombol Action terpadu: bicara, mancing, pintu, loot, menempa, radio, batu, tebang kayu, atau pukul zombie
    var tg = p.swim ? null : Chunks.target(p.x, p.z, p.yaw),
        rk = p.swim ? null : Rocks.target(p.x, p.y - camDrop, p.z, p.yaw, p.pitch),
        fg = (!p.swim && window.Forge) ? Forge.target(p.x, p.z, p.yaw) : null,
        rd = (!p.swim && window.Radio) ? Radio.target(p.x, p.z, p.yaw) : null,
        lt = (!p.swim && NPC.lootTarget) ? NPC.lootTarget(p.x, p.z, p.yaw) : null,
        dr = (!p.swim && NPC.doorTarget) ? NPC.doorTarget(p.x, p.z, p.yaw) : false,
        isMpP3 = !!(window.Net && Net.active() && Net.role() === 'p3'),
        p3t = (window.Net && Net.active() && Net.role() !== 'p3' && Net.hasRole('p3')) ? Net.rolePos('p3') : null,
        p3Dist = p3t ? Math.hypot(p3t.x - p.x, p3t.z - p.z) : 999,
        nearP3 = !!(p3t && p3Dist < 4.5 && Math.abs(p.y - 1.7 - p3t.y) < 1.8),
        otPos = isMpP3 ? (Net.rolePos('mc') || Net.rolePos('p2')) : null,
        nearOtherAsP3 = !!(isMpP3 && otPos && Math.hypot(otPos.x - p.x, otPos.z - p.z) < 4.5 && Math.abs(p.y - 1.7 - otPos.y) < 1.8),
        canFishNow = !!(window.Fishing && Fishing.canFish(p)),
        act = (NPC.canTalk() || nearP3 || nearOtherAsP3) ? 'talk' : (canFishNow ? 'fish' : (dr ? 'door' : (lt ? 'loot' : (fg ? 'forge' : (rd ? 'radio' : (rk ? 'rock' : (tg ? 'chop' : 'hit')))))));
    var al = act === 'talk' ? '\uD83D\uDCAC|Bicara'
      : act === 'fish' ? '\uD83C\uDFA3|Memancing'
      : act === 'door' ? '\uD83D\uDEAA|Buka Pintu'
      : act === 'loot' ? (lt.icon + '|' + lt.lbl)
      : act === 'forge' ? (fg.icon + '|' + fg.lbl)
      : act === 'radio' ? ('\uD83D\uDCFB|' + (rd.station > 0 ? 'Ganti Lagu' : 'Nyalakan Radio'))
      : act === 'rock' ? (!hasPick ? '\u26D4|Butuh beliung' : tool === 'pick' ? '\u26CF\uFE0F|Gali Tanah' : '\u26CF\uFE0F|Pilih Beliung')
      : act === 'chop' ? (!hasAxe ? '\u26D4|Butuh kapak' : tool === 'axe' ? '\uD83E\uDE93|' + (tg.kind === 'tree' ? 'Tebang ' : 'Potong ') + tg.left : '\uD83E\uDE93|Pilih Kapak')
      : (tool === 'shotgun' ? '\uD83D\uDD2B|Tembak' : tool === 'axe' ? '\uD83E\uDE93|Pukul' : tool === 'pick' ? '\u26CF\uFE0F|Pukul' : tool === 'hammer' ? '\uD83D\uDD28|Pukul' : '\uD83D\uDC4A|Action');
    if (al !== lastAct) {
      lastAct = al;
      var pr = al.split('|');
      $('actIcon').textContent = pr[0];
      $('actLbl').textContent = pr[1];
    }
    $('btnAct').hidden = $('btnTool').hidden = p.swim || dead;
    var ch = $('crosshair');
    if (ch) {
      ch.hidden = p.swim || dead || !!intro || !!cine || !!climax || !!ending || (tool === 'shotgun' && window.Shotgun && Shotgun.has());
      ch.classList.toggle('active', act !== 'hit');
    }

    if (nearP3 && !mpMet && !mpTalk && !NPC.busy() && !intro && !cine && !dead && !climax && !ending && !(window.MpStory && MpStory.busy()) && !(window.Fishing && Fishing.busy()) && !(window.Forge && Forge.busy())) {
      mpMet = true;
      startMpTalk();
    }
    if (act === 'talk' && actPress) {
      if ((nearP3 || nearOtherAsP3) && window.Net && Net.active()) {
        if (!mpMet) startMpTalk();
        else NPC.talk();
      } else NPC.talk();
    }
    else if (act === 'fish' && actPress && window.Fishing) Fishing.open();
    else if (act === 'door' && actPress) NPC.openDoor();
    else if (act === 'loot' && actPress) NPC.takeLoot(lt);
    else if (act === 'forge' && actPress) Forge.open(fg.k);
    else if (act === 'radio' && actPress && window.Radio) Radio.toggle(rd, note);
    else if (act === 'rock' && actDown && cd <= 0) {
      if (!hasPick) note('Tanah ini terlalu padat. Kamu butuh beliung. Temui Kakek.');
      else if (tool !== 'pick') note('Ganti alat ke Beliung dengan tombol Tool!');
      else {
        Rocks.hit(rk); kick = 0.09; axeS = 1;
        if (W.fx && W.fx.hit) {
          var rx = rk && rk.x !== undefined ? rk.x : p.x - Math.sin(p.yaw) * 1.4;
          var rz = rk && rk.z !== undefined ? rk.z : p.z - Math.cos(p.yaw) * 1.4;
          W.fx.hit({ x: rx, y: p.y - 0.3, z: rz }, 'stone');
        }
        if (window.Net && Net.active()) Net.sendEvent({ t: 'swing', fromRole: Net.role() });
      }
      cd = 0.5;
    }
    else if (act === 'chop' && actDown && cd <= 0) {
      if (!hasAxe) note('Kamu butuh kapak. Temui Kakek di rumah.');
      else if (tool !== 'axe') note('Ganti alat ke Kapak dengan tombol Tool!');
      else {
        var leftT = Chunks.hit(tg, p.x, p.z);
        kick = 0.07; axeS = 1;
        if (W.fx && W.fx.hit) {
          var tx = tg.x !== undefined ? tg.x : p.x - Math.sin(p.yaw) * 1.5;
          var tz = tg.z !== undefined ? tg.z : p.z - Math.cos(p.yaw) * 1.5;
          W.fx.hit({ x: tx, y: p.y - 0.2, z: tz }, 'wood');
        }
        if (window.Net && Net.active()) {
          Net.sendEvent({ t: 'swing', fromRole: Net.role() });
          if (tg.kind === 'tree') {
            Net.sendEvent({ t: 'treeHit', key: tg.key, x: tg.x, z: tg.z, s: tg.s, px: p.x, pz: p.z, fell: leftT === 0 });
          }
        }
      }
      cd = 0.45;
    }
    else if (act === 'hit' && tool === 'shotgun' && window.Shotgun && Shotgun.has() && !p.swim && !dead) {
      if (actPress) Shotgun.fire(p);
    }
    else if (act === 'hit' && actDown && hitCd <= 0 && !p.swim && !dead) {
      hitCd = 0.55; kick = 0.1; axeS = 1;
      var kbZ = Zombies.kills();
      Zombies.hit(p.x, p.z, p.yaw, tool === 'axe' ? 34 : tool === 'pick' ? 28 : tool === 'hammer' ? 26 : 18);
      if (W.fx && W.fx.hit) {
        var hx = p.x - Math.sin(p.yaw) * 1.35, hz = p.z - Math.cos(p.yaw) * 1.35;
        W.fx.hit({ x: hx, y: p.y - 0.35, z: hz }, (Zombies.kills() > kbZ) ? 'blood' : 'dust');
      }
      if (window.Net && Net.active()) {
        Net.sendEvent({ t: 'swing', fromRole: Net.role() });
        var kdZ = Zombies.kills() - kbZ;
        if (kdZ > 0) Net.sendEvent({ t: 'zkill', n: kdZ, fromName: Net.myName() });
      }
    }
    actPress = false;
    $('btnSit').hidden = $('btnProne').hidden = p.swim || dead;
    $('btnSit').classList.toggle('on', stance === 1); $('btnProne').classList.toggle('on', stance === 2);
    $('hud').classList.toggle('talk', NPC.busy() || !!mpTalk);
    if (intro) runIntro(dt);
    else if (climax) runClimax(dt);
    else if (ending) runEnding(dt);
    else if (!cine && !dead) { saveT += dt; if (saveT > 6) { saveT = 0; writeSave(); } }
    if (inside && !mineSeen && !cine && !dead && !intro && !climax && !ending) startCine();
    if (cine) runCine(dt);
    hurtT = Math.max(0, hurtT - dt * 1.6); lastHurt += dt;
    $('hurt').style.opacity = hurtT * 0.7;
    if (!dead && hp < 100 && lastHurt > (stance === 1 ? 3 : 8)) { hp = Math.min(100, hp + dt * (stance === 1 ? 4 : 1.5)); updateHp(); }
    var cam = W.camera;
    cam.rotation.order = 'YXZ';
    var wo = 1 - (intro ? (intro.t > T.wake ? Math.min(1, (intro.t - T.wake) / 3.2) : 0) : 1);
    cam.position.set(p.x, p.y - (dead ? 1.2 : 0) - wo * 1.1 - camDrop + (cine ? Math.sin(cine.t * 6) * 0.04 : 0), p.z);
    cam.rotation.set(p.pitch - kick - wo * 0.6, p.yaw, dead ? 0.9 : 0);
    var cDeg = ((Math.atan2(-Math.sin(p.yaw), Math.cos(p.yaw)) * 180 / Math.PI) + 360) % 360;
    var cDirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
    $('compDir').textContent = cDirs[Math.round(cDeg / 45) % 8];
    $('compNeedle').style.transform = 'rotate(' + (-cDeg).toFixed(1) + 'deg)';
    if (intro && intro.cam) { var ic = intro.cam; cam.position.set(ic[0], ic[1], ic[2]); cam.lookAt(ic[3], ic[4], ic[5]); }
    if (climax && climax.cam) { var cc = climax.cam; cam.position.set(cc[0], cc[1], cc[2]); cam.lookAt(cc[3], cc[4], cc[5]); }
    if (ending && ending.cam) { var ec = ending.cam; cam.position.set(ec[0], ec[1], ec[2]); cam.lookAt(ec[3], ec[4], ec[5]); }
    if (window.MpStory && MpStory.busy()) { var mc = MpStory.update(dt); if (mc) { cam.position.set(mc[0], mc[1], mc[2]); cam.lookAt(mc[3], mc[4], mc[5]); } }
    if (window.Forge && Forge.busy && Forge.busy() && Forge.cam) { var fc = Forge.cam(dt); if (fc) { cam.position.set(fc[0], fc[1], fc[2]); cam.lookAt(fc[3], fc[4], fc[5]); } }

    var uw = p.y < W.waveY(p.x, p.z, t) - 0.05;
    W.setUnderwater(uw);
    $('uw').classList.toggle('on', uw);
    $('swimTag').classList.toggle('on', p.swim);
    $('btnDive').hidden = !p.swim;
    W.follow(p.x, p.y, p.z, dt);
    updateGlare(cam, dt);

    if (gjob) stepGrass(1400); else if (Math.hypot(p.x - gcx, p.z - gcz) > 2) { startGrass(p.x, p.z); stepGrass(1400); }
    Fish.update(p.x, p.y, p.z, t, dt);
    Places.update(t);
    Zombies.update(p.x, p.y, p.z, dt, t, damage, stance === 2 ? 0.3 : stance === 1 ? 0.55 : 1);
    NPC.update(p, dt, t, !!(intro || cine || dead || climax || ending));
    if (window.Fishing && Fishing.update) Fishing.update(p, dt, t);
    if (window.Radio && Radio.update) Radio.update(p, dt, t);
    if (window.Shotgun && Shotgun.update) Shotgun.update(p, dt, tool, !!(intro || cine || dead || climax || ending || p.swim || (window.Forge && Forge.busy && Forge.busy()) || (window.Fishing && Fishing.busy && Fishing.busy())));
    if (window.Net) Net.update(p, stance, dt);
    Story.updateAltar(t);
    Rocks.update(dt);
    updateAxe(dt);
    var pk = Chunks.update(p.x, p.z, dt);
    if (pk) {
      inv.log += pk;
      updInv();
      if (window.Net && Net.active()) Net.sendEvent({ t: 'wood', n: pk, fromName: Net.myName() });
    }
  }

  // ---------- Mulai & keluar ----------
  // mode 'continue' = lanjut dari simpanan; selain itu = permainan baru (adegan pembuka + animasi tambang diulang)
  function start(mode) {
    var isMulti = mode === 'multi' && window.Net && Net.active();
    var sv = mode === 'continue' ? readSave() : null;
    if (!sv && !isMulti) clearSave();
    Chunks.clearWorld();
    if (sv) Chunks.setChopped(sv.chopped);
    if (!grass) buildGrass();
    grass.visible = true;
    var mp = isMulti ? Net.spawnForRole() : null;
    var sp = mp ? [mp[0], mp[1]] : (sv ? [sv.x, sv.z] : [Chunks.mine.x, Chunks.mine.z - 20]);
    Chunks.enable(sp[0], sp[1]);
    p.x = sp[0]; p.z = sp[1]; p.yaw = mp ? mp[2] : (sv ? sv.yaw : Math.PI); p.pitch = 0; p.vy = 0; p.swim = false; p.drop = 0;
    p.y = sv && sv.y ? sv.y : (isMulti || sv ? W.height(p.x, p.z) + 1.7 : Places.battery().y + 0.3);
    Fish.show(true, p.x, p.z);
    Zombies.show(true);
    if (!sv) Zombies.reset();
    NPC.show(true);
    if (window.Radio) Radio.show(true);
    if (NPC.setHiddenKakek) NPC.setHiddenKakek(isMulti && Net.hasRole('p3'));
    if (sv) NPC.load(sv.npc, sv.npc === undefined); else NPC.reset();
    if (isMulti && Net.role() === 'p3' && NPC.giveAxe) NPC.giveAxe();
    if (NPC.resetSharedWood) NPC.resetSharedWood();
    if (window.Shotgun) Shotgun.reset();
    hadAxe = NPC.hasAxe(); hadPick = NPC.hasPick(); hadHammer = !!(window.MpStory && MpStory.hasHammer && MpStory.hasHammer()); hadGun = false;
    tool = (sv && sv.tool) ? sv.tool : (hadPick ? 'pick' : hadAxe ? 'axe' : 'hand');
    updTool();
    if (window.Forge) { if (isMulti && Net.role() === 'p2') Forge.reset(); else Forge.syncPick(NPC.hasPick()); }
    Rocks.show(true); Rocks.setup(sv ? sv.rocks : null, !!(sv && sv.rocks === undefined && sv.npc && sv.npc.stage >= 6));
    Story.showAltar(NPC.stage() < 9);
    climax = null; ending = null; $('choiceOverlay').hidden = true; $('endingScreen').hidden = true;
    hp = sv && sv.hp > 0 ? sv.hp : 100; inv.log = sv ? (sv.log || 0) : 0; inv.iron = sv ? (sv.iron || 0) : 0; inv.stone = sv ? (sv.stone || 0) : 0; inv.ammo = sv ? (sv.ammo || 0) : 0;
    updInv();
    dead = false; updateHp(); $('dead').classList.remove('on');
    cine = null; $('fade').style.opacity = 0; $('sub').style.opacity = 0;
    mineSeen = sv ? !!sv.seen : false;
    tpi = 0; tpLabel();
    gcx = 1e9; gjob = null; mv.x = mv.y = 0; jump = false; dive = false; chop = false; saveT = 0;
    stance = 0; camDrop = 0; lastAct = null; actDown = actPress = false;
    running = true;
    $('hud').hidden = false;
    W.frame = frame;
    W.setMenuMode(false);
    mpTalk = null; mpMet = false;
    if (window.MpStory) MpStory.reset();
    if (isMulti && window.MpStory) {
      var r0 = Net.role();
      if (r0 === 'p2' || r0 === 'p3') { endIntro(); MpStory.startIntro(r0); }
      else startIntro();
    } else if (!sv && !isMulti) startIntro();
    else endIntro();
  }
  function stop() {
    writeSave();
    if (window.Net) Net.leave();
    endIntro();
    running = false;
    W.frame = null;
    W.setUnderwater(false);
    W.setInterior(false);
    cine = null; $('fade').style.opacity = 0; $('sub').style.opacity = 0;
    $('uw').classList.remove('on');
    $('swimTag').classList.remove('on');
    if (grass) grass.visible = false;
    Fish.show(false);
    Zombies.show(false);
    if (window.Fishing) Fishing.close();
    if (window.Radio) Radio.show(false);
    if (window.Shotgun) Shotgun.reset();
    if (window.MpStory) MpStory.reset();
    mpTalk = null; mpMet = false;
    if (NPC.setHiddenKakek) NPC.setHiddenKakek(false);
    NPC.show(false);
    Rocks.show(false);
    if (climax) { Story.endClimax(); climax = null; }
    if (ending) { if (ending.kind === 1) Story.endEnding1(); else Story.endEnding2(); ending = null; }
    Story.showAltar(false);
    $('choiceOverlay').hidden = true; $('endingScreen').hidden = true;
    Chunks.disable();
    $('hud').hidden = true;
    $('menu').hidden = false;
    W.setMenuMode(true);
  }
  var tpi = 0;
  function tpLabel() { $('btnTp').textContent = 'Ke ' + Chunks.tp[tpi % Chunks.tp.length].n; }
  $('btnTp').addEventListener('click', function () {
    var d = Chunks.tp[tpi % Chunks.tp.length]; tpi++;
    Chunks.warp(d.x, d.z);
    p.x = d.x; p.z = d.z; p.yaw = d.yaw; p.pitch = 0; p.vy = 0; p.swim = false;
    p.y = W.height(d.x, d.z) + 1.7;
    tpLabel();
  });
  // SEMENTARA: lompat ke zombie acak untuk uji coba (nanti dihapus)
  $('btnZ').addEventListener('click', function () {
    var list = Zombies.all().filter(function (z) { return z.state !== 'dead' && z.state !== 'gone'; });
    if (!list.length) return;
    var z = list[Math.floor(Math.random() * list.length)], x = z.x, zz = z.z + 12;
    Chunks.warp(x, zz);
    p.x = x; p.z = zz; p.vy = 0; p.swim = false; p.y = W.height(x, zz) + 1.7;
    for (var i = 0; i < 3; i++) W.collide(p);
    p.yaw = Math.atan2(-(z.x - p.x), -(z.z - p.z)); p.pitch = 0;
  });
  $('btnMenuToggle').addEventListener('click', function () { $('hudMenuDrop').hidden = !$('hudMenuDrop').hidden; });
  $('btnExit').addEventListener('click', function () { $('hudMenuDrop').hidden = true; stop(); });
  Settings.onChange(function (k) { if (k === 'quality' && grass) buildGrass(); });
  // ---------- Kapak, Beliung & Palu di layar + pesan singkat + penghubung NPC ----------
  var axeVM = null, pickVM = null, hammerVM = null, axeS = 0, noteT = 0;
  function makeHammerVM() {
    var g = new THREE.Group();
    function bp(w, h, d, x, y, z, col) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: col }));
      m.position.set(x, y, z); m.material.depthTest = false; m.renderOrder = 999; g.add(m); return m;
    }
    bp(0.045, 0.56, 0.045, 0, 0.2, 0, 0x7a5230);
    bp(0.28, 0.14, 0.14, 0, 0.48, 0, 0x8a9096);
    bp(0.29, 0.02, 0.15, 0, 0.55, 0, 0x5a5f64);
    return g;
  }
  function updInv() { $('inv').textContent = 'Gelondong: ' + inv.log + (inv.iron ? '  Seng: ' + inv.iron : '') + (inv.stone ? '  Batu: ' + inv.stone : '') + (inv.ammo ? '  Peluru: ' + inv.ammo : ''); }
  function note(msg) {
    var n = $('note'); n.textContent = msg; n.style.opacity = 1;
    clearTimeout(noteT); noteT = setTimeout(function () { n.style.opacity = 0; }, 2800);
  }
  function updateAxe(dt) {
    if (!axeVM) {
      axeVM = NPC.makeAxe();
      axeVM.children.forEach(function (m) { m.material.depthTest = false; m.renderOrder = 999; });
      W.camera.add(axeVM);
      if (!W.camera.parent) W.scene.add(W.camera);
    }
    if (!pickVM) {
      pickVM = NPC.makePick();
      pickVM.children.forEach(function (m) { m.material.depthTest = false; m.renderOrder = 999; });
      W.camera.add(pickVM);
    }
    if (!hammerVM) {
      hammerVM = makeHammerVM();
      W.camera.add(hammerVM);
    }
    var base = !intro && !cine && !dead && !climax && !ending && !(window.Forge && Forge.busy && Forge.busy());
    axeVM.visible = base && tool === 'axe' && NPC.hasAxe();
    pickVM.visible = base && tool === 'pick' && NPC.hasPick();
    hammerVM.visible = base && tool === 'hammer' && !!(window.MpStory && MpStory.hasHammer && MpStory.hasHammer());
    axeS = Math.max(0, axeS - dt * 3.2);
    var s = Math.sin(axeS * Math.PI);
    axeVM.position.set(0.34, -0.42, -0.62 - s * 0.12); axeVM.rotation.set(-0.15 - s * 1.35, -0.5, -0.32);
    pickVM.position.set(0.34, -0.42, -0.62 - s * 0.12); pickVM.rotation.set(-0.15 - s * 1.35, -0.5, -0.32);
    hammerVM.position.set(0.34, -0.42, -0.62 - s * 0.12); hammerVM.rotation.set(-0.15 - s * 1.35, -0.5, -0.32);
  }
  NPC.init({
    logs: function () { return inv.log; },
    takeLogs: function (n) { inv.log = Math.max(0, inv.log - n); updInv(); },
    count: function (k) { return inv[k] || 0; },
    add: function (k, n) { inv[k] = (inv[k] || 0) + n; updInv(); },
    take: function (k, n) { inv[k] = Math.max(0, (inv[k] || 0) - n); updInv(); },
    blocked: function () { return Rocks.blocked(); },
    heal: function () { hp = 100; updateHp(); },
    healAmount: function (n) { hp = Math.min(100, hp + n); updateHp(); },
    onClimax: startClimax,
    note: note
  });

  function closeMpTalk(send) {
    if (!mpTalk) return;
    var wasSender = mpTalk.sender;
    mpTalk = null;
    $('dlg').classList.remove('on');
    $('dlgName').textContent = 'Kakek';
    $('dlgChoices').innerHTML = '';
    if (send && wasSender && window.Net) Net.sendEvent({ t: 'talkEnd' });
  }
  function startMpTalk() {
    if (!window.Net || !Net.active()) return;
    var mcName = Net.getName('mc') || 'Penambang';
    var p2Name = Net.getName('p2') || 'Teman';
    Net.sendEvent({ t: 'talkStart', fromRole: Net.role(), mcName: mcName, p2Name: p2Name });
  }
  if (window.Net && Net.onEvent) {
    Net.onEvent(function (ev, fromId) {
      if (!ev || !ev.t) return;
      if (ev.t === 'wood') {
        if (NPC.applySharedLog) NPC.applySharedLog(ev.n || 1);
        var sl = NPC.sharedLogs ? NPC.sharedLogs() : 0;
        var nd = NPC.needNow ? NPC.needNow() : 15;
        note((ev.fromName || 'Teman') + ' +' + (ev.n || 1) + ' kayu tim (' + Math.min(sl, nd) + '/' + nd + ')');
      } else if (ev.t === 'q1done') {
        if (NPC.applyQ1Done) NPC.applyQ1Done();
        hp = 100; updateHp();
        note('Misi 1 selesai bersama! Nyawa pulih.');
      } else if (ev.t === 'shot') {
        if (window.Shotgun && Shotgun.onRemoteShot) Shotgun.onRemoteShot(ev, p);
      } else if (ev.t === 'fish') {
        var kn = Net.getName('p3') || 'Kakek';
        note('Kakek (' + kn + ') dapat ' + ev.name + ' ' + ev.kg + ' kg [' + ev.rarity + ']!');
      } else if (ev.t === 'talkStart') {
        mpMet = true;
        var isP3 = Net.role() === 'p3';
        var isSender = Net.role() === ev.fromRole;
        var hasP2 = Net.hasRole('p2');
        var lines = hasP2 ? [
          ['Kakek', 'Akhirnya kamu datang juga, ' + (ev.mcName || 'Nak') + '...'],
          [ev.p2Name || 'Si Terdampar', 'Kamu kenal dia?'],
          [ev.mcName || 'Penambang', 'Tidak.'],
          [ev.p2Name || 'Si Terdampar', 'Kenapa dia menunggumu?'],
          ['Kakek', 'Jangan takut. Aku bukan salah satu dari mereka. Pulau ini sudah berubah sejak sembilan tahun lalu.']
        ] : [
          ['Kakek', 'Akhirnya kamu datang juga, ' + (ev.mcName || 'Nak') + '...'],
          ['Kakek', 'Jangan takut. Aku bukan salah satu dari mereka. Pulau ini sudah berubah sejak sembilan tahun lalu.'],
          ['Kakek', 'Cepat kumpulkan kayu bersama dan cari seng di bengkel dekat kincir angin kota!']
        ];
        // Putar kamera menghadap lawan bicara saat percakapan dimulai
        var tp = isP3 ? Net.rolePos(ev.fromRole) : Net.rolePos('p3');
        if (tp) p.yaw = Math.atan2(-(tp.x - p.x), -(tp.z - p.z));
        mpTalk = { i: 0, lines: lines, lock: true, sender: isSender };
        $('dlg').classList.add('on');
        function showLine() {
          if (!mpTalk) return;
          var cur = mpTalk.lines[mpTalk.i];
          $('dlgName').textContent = cur[0];
          $('dlgText').textContent = cur[1];
          $('dlgChoices').innerHTML = '';
          if (isSender) {
            var b = document.createElement('button');
            b.className = 'btn primary small';
            b.textContent = mpTalk.i < mpTalk.lines.length - 1 ? 'Lanjut' : 'Selesai';
            b.onclick = function () {
              if (mpTalk.i < mpTalk.lines.length - 1) {
                mpTalk.i++;
                Net.sendEvent({ t: 'talkStep', i: mpTalk.i });
              } else {
                closeMpTalk(true);
              }
            };
            $('dlgChoices').appendChild(b);
          }
        }
        mpTalk.show = showLine;
        showLine();
      } else if (ev.t === 'talkStep' && mpTalk) {
        mpTalk.i = ev.i || 0;
        if (mpTalk.show) mpTalk.show();
      } else if (ev.t === 'talkEnd') {
        closeMpTalk(false);
        if (NPC.syncMetAndAxe) NPC.syncMetAndAxe();
        if (NPC.hasAxe() && !hadAxe) { hadAxe = true; tool = 'axe'; updTool(); }
      } else if (ev.t === 'swing') {
        if (fromId !== (Net.myId ? Net.myId() : '') && Net.playSwing) Net.playSwing(fromId || ev.fromRole);
      } else if (ev.t === 'treeHit') {
        if (fromId !== (Net.myId ? Net.myId() : '')) {
          if (ev.fell && Chunks.remoteFell) Chunks.remoteFell(ev.key, ev.x, ev.z, ev.s, ev.px, ev.pz);
          else if (Chunks.remoteHit) Chunks.remoteHit(ev.key);
        }
      } else if (ev.t === 'zkill') {
        if (fromId !== (Net.myId ? Net.myId() : '') && NPC.addSharedKill) NPC.addSharedKill(ev.n || 1);
      } else if (ev.t === 'stage') {
        if (fromId !== (Net.myId ? Net.myId() : '') && NPC.setStage) {
          NPC.setStage(ev.stage);
          note('Misi tim diperbarui!');
        }
      } else if (ev.t === 'doorOpen') {
        if (NPC.syncDoorOpen) NPC.syncDoorOpen();
        if (fromId !== (Net.myId ? Net.myId() : '')) note((ev.fromName || 'Teman') + ' sudah membuka pintu bengkel di kota!');
      } else if (ev.t === 'hammer') {
        note((ev.name || 'Si Terdampar') + ' berhasil membuat Palu dari 1 seng!');
      } else if (ev.t === 'ending' && window.MpStory) {
        var ek = ev.kind === 2 ? 2 : 1;
        MpStory.startEnding(ek, Net.role(), function () {
          NPC.completeEnding();
          $('endBadge').textContent = ek === 1 ? 'ENDING 1' : 'ENDING 2';
          $('endTitle').textContent = ek === 1 ? 'Pulang dengan Damai' : (Net.role() === 'p3' ? 'Bebas dari Time Loop' : 'Akhirnya Kau Datang Juga, Nak');
          $('endingStats').textContent = 'Zombie dikalahkan: ' + Zombies.kills() + '  •  Gelondong: ' + inv.log;
          $('endingScreen').hidden = false;
        });
      }
    });
  }
  if (window.Fishing) Fishing.init({ note: note, heal: function (n) { hp = Math.min(100, hp + n); updateHp(); } });
  if (window.Shotgun) Shotgun.init({ note: note, ammo: function (op, n) { if (op === 'get') return inv.ammo || 0; var t = Math.min(inv.ammo || 0, n || 0); inv.ammo = Math.max(0, (inv.ammo || 0) - t); updInv(); return t; } });
  Rocks.init({ note: note });
  window.Game = { start: start, stop: stop, note: note, hasSave: function () { return !!readSave(); } };
})();