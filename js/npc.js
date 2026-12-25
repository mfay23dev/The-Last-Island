// NPC Kakek + Bengkel dekat Bianglala (mini-game pintu macet tarik tambang, properti bengkel, 2 seng) + kotak obat & peluru kota.
(function () {
  var W = window.World, A = window.Chunks.at, M = window.Chunks.mine, $ = function (id) { return document.getElementById(id); };
  var NEW = function () { return { axe: false, pick: false, shotgun: false, met: false, stage: 0, kills: 0, graveSeen: false, crates: {}, doorOpen: false }; };
  var ST = NEW(), ctx = null, K = null, KX = 0, KZ = 0, KY = 0, talking = false, typ = null, lastKills = 0, lastTrack = null, giving = false, shown = false;
  var shootCd = 0, flashT = 0, waitNoted = false, walkPh = 0, climaxFired = false, searching = false, searchT = 0, exitStep = 3, kakekHidden = false;

  // ---------- Bengkel / Toko Tua dekat Bianglala (Kincir Angin) ----------
  var shopGroup = new THREE.Group(), shopBuilt = false, shopSolids = [], doorMesh = null, doorSolid = null, doorPos = null;
  var doorActive = false, doorProg = 0, doorRaf = null, doorLastT = 0;

  function shopBox(parent, w, h, d, x, y, z, col, basic) {
    var m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      basic ? new THREE.MeshBasicMaterial({ color: col }) : new THREE.MeshLambertMaterial({ color: col })
    );
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  function addSolid(x0, y0, z0, x1, y1, z1) {
    if (window.Places && Places.addBox) {
      var s = Places.addBox(x0, y0, z0, x1, y1, z1);
      shopSolids.push(s);
      return s;
    }
    return null;
  }

  function buildWorkshop() {
    if (shopBuilt) return;
    shopBuilt = true;
    var c = A.city;
    // Bianglala ada di (c.x - 92, c.z + 46); bengkel ditempatkan tepat di depannya di lahan terbuka
    var wx = c.x - 92, wz = c.z + 63, wy = W.height(wx, wz);
    var W2 = 5.0, D2 = 4.0, H2 = 3.8; // ukuran 10 m x 8 m x 3.8 m

    // Lantai beton bengkel
    shopBox(shopGroup, W2 * 2, 0.16, D2 * 2, wx, wy + 0.08, wz, 0x52565a);
    // Dinding belakang (utara)
    shopBox(shopGroup, W2 * 2, H2, 0.35, wx, wy + H2 / 2, wz - D2, 0x6f685c);
    addSolid(wx - W2, wy, wz - D2 - 0.25, wx + W2, wy + H2, wz - D2 + 0.25);
    // Dinding kiri (barat) & kanan (timur)
    shopBox(shopGroup, 0.35, H2, D2 * 2, wx - W2, wy + H2 / 2, wz, 0x6f685c);
    addSolid(wx - W2 - 0.25, wy, wz - D2, wx - W2 + 0.25, wy + H2, wz + D2);
    shopBox(shopGroup, 0.35, H2, D2 * 2, wx + W2, wy + H2 / 2, wz, 0x6f685c);
    addSolid(wx + W2 - 0.25, wy, wz - D2, wx + W2 + 0.25, wy + H2, wz + D2);
    // Dinding depan (selatan) kiri & kanan (celah pintu lebar 2.4 m di tengah)
    shopBox(shopGroup, 3.8, H2, 0.35, wx - 3.1, wy + H2 / 2, wz + D2, 0x686256);
    addSolid(wx - W2, wy, wz + D2 - 0.25, wx - 1.2, wy + H2, wz + D2 + 0.25);
    shopBox(shopGroup, 3.8, H2, 0.35, wx + 3.1, wy + H2 / 2, wz + D2, 0x686256);
    addSolid(wx + 1.2, wy, wz + D2 - 0.25, wx + W2, wy + H2, wz + D2 + 0.25);
    // Ambang atas pintu
    shopBox(shopGroup, 2.6, 1.0, 0.4, wx, wy + H2 - 0.5, wz + D2, 0x565048);
    // Atap seng miring & papan nama toko/bengkel
    var roof = shopBox(shopGroup, W2 * 2 + 1.0, 0.28, D2 * 2 + 1.0, wx, wy + H2 + 0.14, wz, 0x454a4f);
    roof.rotation.x = 0.04;
    shopBox(shopGroup, 4.6, 0.85, 0.18, wx, wy + H2 + 0.55, wz + D2 + 0.28, 0x9b4d2a);
    shopBox(shopGroup, 3.9, 0.22, 0.22, wx, wy + H2 + 0.55, wz + D2 + 0.32, 0xffd27d, true);

    // Pintu macet (bisa didobrak lewat mini-game tarik tambang)
    var doorPivot = new THREE.Group();
    doorPivot.position.set(wx - 1.2, wy, wz + D2);
    var dPanel = shopBox(doorPivot, 2.4, 2.75, 0.22, 1.2, 1.38, 0, 0x4c3a2c);
    shopBox(doorPivot, 2.42, 0.18, 0.26, 1.2, 0.7, 0, 0x2c2f33);
    shopBox(doorPivot, 2.42, 0.18, 0.26, 1.2, 2.05, 0, 0x2c2f33);
    shopBox(doorPivot, 0.14, 0.22, 0.36, 2.05, 1.35, 0.05, 0xd9a74a); // gagang pintu
    shopGroup.add(doorPivot);
    doorMesh = doorPivot;
    doorPos = { x: wx, y: wy, z: wz + D2 };
    if (!ST.doorOpen) {
      doorSolid = addSolid(wx - 1.2, wy, wz + D2 - 0.25, wx + 1.2, wy + 2.8, wz + D2 + 0.25);
    }

    // Properti bengkel: meja kerja, rak besi, tumpukan ban bekas, knalpot, drum oli
    // Meja kerja di dinding kiri
    shopBox(shopGroup, 1.2, 0.9, 3.2, wx - 3.9, wy + 0.45, wz - 1.2, 0x6b4a2b);
    shopBox(shopGroup, 1.3, 0.12, 3.4, wx - 3.9, wy + 0.94, wz - 1.2, 0x4a4e52);
    addSolid(wx - 4.55, wy, wz - 2.9, wx - 3.25, wy + 1.0, wz + 0.5);
    // Rak besi di dinding kanan
    shopBox(shopGroup, 0.9, 2.6, 0.12, wx + 3.9, wy + 1.3, wz - 2.6, 0x3b3f44);
    shopBox(shopGroup, 0.9, 2.6, 0.12, wx + 3.9, wy + 1.3, wz - 0.2, 0x3b3f44);
    shopBox(shopGroup, 0.9, 0.1, 2.6, wx + 3.9, wy + 0.9, wz - 1.4, 0x5c6268);
    shopBox(shopGroup, 0.9, 0.1, 2.6, wx + 3.9, wy + 1.8, wz - 1.4, 0x5c6268);
    addSolid(wx + 3.45, wy, wz - 2.7, wx + 4.35, wy + 2.6, wz - 0.1);

    // Ban bekas (torus hitam)
    var tireMat = new THREE.MeshLambertMaterial({ color: 0x1b1d20 });
    var tireGeo = new THREE.TorusGeometry(0.45, 0.16, 7, 14);
    [[wx - 3.2, wy + 0.18, wz + 2.1], [wx - 3.2, wy + 0.5, wz + 2.1], [wx - 2.1, wy + 0.18, wz + 2.3], [wx + 3.4, wy + 0.48, wz + 2.0]].forEach(function (tp, idx) {
      var tr = new THREE.Mesh(tireGeo, tireMat);
      tr.position.set(tp[0], tp[1], tp[2]);
      if (idx < 3) tr.rotation.x = Math.PI / 2;
      else tr.rotation.y = 0.6;
      shopGroup.add(tr);
    });

    addSolid(wx - 3.7, wy, wz + 1.6, wx - 1.6, wy + 0.75, wz + 2.8);
    addSolid(wx + 2.9, wy, wz + 1.5, wx + 3.9, wy + 1.0, wz + 2.5);
    // Knalpot mobil (pipa besi + tabung muffler)
    var pipeMat = new THREE.MeshLambertMaterial({ color: 0x8e969e });
    [[wx + 0.4, wy + 0.2, wz - 2.4, 0.3], [wx - 1.1, wy + 0.18, wz - 1.8, -0.5]].forEach(function (ep) {
      var eg = new THREE.Group();
      eg.position.set(ep[0], ep[1], ep[2]);
      eg.rotation.y = ep[3];
      var pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 8), pipeMat);
      pipe.rotation.z = Math.PI / 2; eg.add(pipe);
      var muf = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.65, 8), new THREE.MeshLambertMaterial({ color: 0x5a5e63 }));
      muf.rotation.z = Math.PI / 2; muf.position.x = -0.35; eg.add(muf);
      shopGroup.add(eg);
    });

    // Drum oli
    var drum = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.1, 10), new THREE.MeshLambertMaterial({ color: 0x2f5a78 }));
    drum.position.set(wx + 3.6, wy + 0.55, wz - 3.0);
    shopGroup.add(drum);
    addSolid(wx + 3.2, wy, wz - 3.4, wx + 4.0, wy + 1.1, wz - 2.6);

    // Lampu redup dalam bengkel biar benda-benda jelas terlihat
    var lamp = shopBox(shopGroup, 0.4, 0.12, 0.4, wx, wy + H2 - 0.18, wz, 0xffe4a0, true);
    var pl = new THREE.PointLight(0xffdfb0, 0.75, 13, 1.5);
    pl.position.set(wx, wy + H2 - 0.45, wz);
    shopGroup.add(pl);
    void dPanel; void lamp;
  }

  function syncDoor() {
    if (!doorMesh) return;
    doorMesh.rotation.y = ST.doorOpen ? -1.45 : 0;
    if (ST.doorOpen && doorSolid && window.Places && Places.removeBox) {
      Places.removeBox(doorSolid);
      doorSolid = null;
    }
  }

  // ---------- Mini-game Pintu Macet (Tarik Tambang / Tap Cepat) ----------
  var ui = $('forgeUI'), fTitle = $('forgeTitle'), fDesc = $('forgeDesc'),
      fZone = $('forgeZone'), fCursor = $('forgeCursor'), fFill = $('forgeFill'),
      fBtn = $('forgeBtn'), fClose = $('forgeClose'), fStat = $('forgeStat');

  function closeDoorGame() {
    doorActive = false;
    if (doorRaf) { cancelAnimationFrame(doorRaf); doorRaf = null; }
    if (ui) ui.hidden = true;
    var hud = $('hud');
    if (hud) hud.classList.remove('forging');
  }

  function renderDoor() {
    var v = Math.max(0, Math.min(100, doorProg));
    if (fFill) fFill.style.width = v + '%';
    if (fCursor) fCursor.style.left = v + '%';
    if (fStat) fStat.textContent = 'Kekuatan dobrakan: ' + Math.round(v) + '%';
  }

  function doorLoop(now) {
    if (!doorActive) return;
    var dt = Math.min(0.05, (now - doorLastT) / 1000 || 0.016);
    doorLastT = now;
    // Seperti tarik tambang: kalau tidak ditekan cepat, progres turun kembali
    doorProg = Math.max(0, doorProg - 16 * dt);
    renderDoor();
    doorRaf = requestAnimationFrame(doorLoop);
  }

  function openDoorGame() {
    if (ST.doorOpen || !ui) return;
    doorActive = true;
    doorProg = 20;
    fTitle.textContent = 'Pintu Bengkel Macet!';
    fDesc.textContent = 'Tekan TARIK cepat-cepat seperti tarik tambang sampai 100%!';
    fZone.style.left = '0%'; fZone.style.width = '100%';
    fZone.className = 'forge-zone hot';
    fFill.className = 'hot';
    fBtn.textContent = '\uD83D\uDCAA TARIK PINTU';
    ui.hidden = false;
    var hud = $('hud');
    if (hud) hud.classList.add('forging');
    doorLastT = performance.now();
    renderDoor();
    doorRaf = requestAnimationFrame(doorLoop);
  }

  if (fBtn) {
    fBtn.addEventListener('click', function () {
      if (!doorActive) return;
      doorProg = Math.min(100, doorProg + 12);
      if (window.Sfx) Sfx.tone(150 + doorProg * 2, 90, 0.07, 0.14, 'square');
      renderDoor();
      if (doorProg >= 100) {
        ST.doorOpen = true;
        syncDoor();
        closeDoorGame();
        if (window.Net && Net.active()) Net.sendEvent({ t: 'doorOpen', fromName: Net.myName() });
        if (window.Sfx) { Sfx.tone(110, 40, 0.3, 0.25, 'sawtooth'); }
        ctx.note('Pintu bengkel terbuka! Masuk dan ambil 2 lembar seng.');
      }
    });
  }
  if (fClose) fClose.addEventListener('click', function () { if (doorActive) closeDoorGame(); });

  function doorTarget(px, pz, yaw) {
    if (!shown || !doorPos || ST.doorOpen) return false;
    var dx = doorPos.x - px, dz = doorPos.z - pz, d = Math.hypot(dx, dz);
    if (d > 3.6) return false;
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    return (dx * fx + dz * fz) / (d || 1) > 0.4 || d < 1.8;
  }

  // ---------- Lembaran Seng di Bengkel + Kotak Obat & Peluru di Kota ----------
  var lootGroup = new THREE.Group(), lootList = [], lootBuilt = false;

  function buildLoot() {
    if (lootBuilt) return;
    lootBuilt = true;
    var c = A.city;
    var wx = c.x - 92, wz = c.z + 63;
    var LOOT_DEF = [
      // 2 lembar seng di dalam bengkel (untuk MC menempa beliung)
      { id: 'seng1', kind: 'iron', x: wx - 3.9, z: wz - 1.2, dy: 1.02, lbl: 'Ambil Seng', icon: '\uD83D\uDD29', glow: 0xffb347, isSheet: true },
      { id: 'seng2', kind: 'iron', x: wx + 3.9, z: wz - 1.4, dy: 1.0, lbl: 'Ambil Seng', icon: '\uD83D\uDD29', glow: 0xffb347, isSheet: true },
      // Kotak obat & peluru shotgun tetap ada di jalanan kota
      { id: 'med1', kind: 'med', x: c.x - 69, z: c.z + 115, dy: 0, lbl: 'Ambil Obat', icon: '\uD83D\uDC8A', box: 0xdce4dc, lid: 0x4caf50, glow: 0x7bed7e },
      { id: 'ammo1', kind: 'ammo', x: c.x + 69, z: c.z + 115, dy: 0, lbl: 'Ambil Peluru', icon: '\uD83D\uDD2B', box: 0x3b4a56, lid: 0x4aa8ff, glow: 0x7ac5ff },
      { id: 'ammo2', kind: 'ammo', x: c.x - 23, z: c.z - 69, dy: 0, lbl: 'Ambil Peluru', icon: '\uD83D\uDD2B', box: 0x3b4a56, lid: 0x4aa8ff, glow: 0x7ac5ff }
    ];
    LOOT_DEF.forEach(function (d) {
      var y = W.height(d.x, d.z) + (d.dy || 0);
      var g = new THREE.Group();
      g.position.set(d.x, y, d.z);
      if (d.isSheet) {
        // Lembaran seng bergelombang
        for (var k = 0; k < 3; k++) {
          var sh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.62), new THREE.MeshLambertMaterial({ color: k % 2 ? 0x9aa4ad : 0x7c8690 }));
          sh.position.set(k * 0.05, 0.05 + k * 0.045, k * 0.04);
          sh.rotation.y = 0.2 * k;
          g.add(sh);
        }
        var mk = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: d.glow }));
        mk.position.y = 0.85; g.add(mk);
        lootGroup.add(g);
        lootList.push({ id: d.id, kind: d.kind, lbl: d.lbl, icon: d.icon, x: d.x, y: y, z: d.z, g: g, mark: mk, baseY: 0.85 });
      } else {
        shopBox(g, 1.0, 0.62, 0.72, 0, 0.31, 0, d.box);
        shopBox(g, 1.06, 0.14, 0.78, 0, 0.67, 0, d.lid);
        shopBox(g, 0.14, 0.66, 0.76, -0.28, 0.34, 0, 0x26282a);
        shopBox(g, 0.14, 0.66, 0.76, 0.28, 0.34, 0, 0x26282a);
        var mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: d.glow }));
        mark.position.y = 1.65; g.add(mark);
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 6, 5), new THREE.MeshBasicMaterial({ color: d.glow, transparent: true, opacity: 0.35 }));
        pole.position.y = 3.6; g.add(pole);
        lootGroup.add(g);
        lootList.push({ id: d.id, kind: d.kind, lbl: d.lbl, icon: d.icon, x: d.x, y: y, z: d.z, g: g, mark: mark, baseY: 1.65 });
      }
    });
  }

  function syncLoot() {
    if (!lootBuilt) return;
    for (var i = 0; i < lootList.length; i++) {
      var o = lootList[i];
      o.g.visible = !ST.crates[o.id];
    }
  }

  function lootTarget(px, pz, yaw) {
    if (!shown || !lootBuilt) return null;
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), best = null, bd = 99;
    for (var i = 0; i < lootList.length; i++) {
      var o = lootList[i];
      if (ST.crates[o.id]) continue;
      if (o.kind === 'iron' && !ST.doorOpen) continue;
      var dx = o.x - px, dz = o.z - pz, d = Math.hypot(dx, dz);
      if (d < 3.4 && d < bd) {
        var dot = (dx * fx + dz * fz) / (d || 1);
        if (dot > 0.45 || d < 1.6) { bd = d; best = o; }
      }
    }
    return best;
  }

  function takeLoot(o) {
    if (!o || ST.crates[o.id]) return;
    ST.crates[o.id] = true;
    o.g.visible = false;
    if (window.Sfx) Sfx.tone(520, 780, 0.14, 0.14, 'triangle');
    if (o.kind === 'iron') {
      ctx.add('iron', 1);
      var have = ctx.count('iron');
      ctx.note(have >= 2 ? 'Seng lengkap (2/2)! Pulang ke belakang rumah Kakek untuk menempa beliung.' : 'Dapat 1 Lembar Seng (' + have + '/2). Cari 1 lagi di bengkel!');
    } else if (o.kind === 'med') {
      if (ctx.healAmount) ctx.healAmount(50); else ctx.heal();
      ctx.note('Kotak Obat dibuka! Nyawa pulih +50 HP.');
    } else if (o.kind === 'ammo') {
      ctx.add('ammo', 4);
      ctx.note('Kotak Peluru dibuka! +4 Peluru Shotgun untuk Kakek.');
    }
  }

  // ---------- Model ----------
  function part(parent, w, h, d, x, y, z, c, basic) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), basic ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c }));
    m.position.set(x, y, z); parent.add(m); return m;
  }
  function grp(parent, x, y, z) { var g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

  // Kapak
  function makeAxe() {
    var g = new THREE.Group();
    part(g, 0.04, 0.56, 0.04, 0, 0.2, 0, 0x7a5230);
    part(g, 0.04, 0.13, 0.2, 0, 0.44, 0.08, 0x9aa0a6);
    part(g, 0.05, 0.05, 0.07, 0, 0.44, -0.04, 0x6a7076);
    return g;
  }

  // Beliung
  function makePick() {
    var g = new THREE.Group();
    part(g, 0.04, 0.6, 0.04, 0, 0.2, 0, 0x7a5230);
    part(g, 0.42, 0.05, 0.05, 0, 0.5, 0, 0x8a9096);
    part(g, 0.06, 0.05, 0.07, -0.23, 0.47, 0, 0x6a7076); part(g, 0.06, 0.05, 0.07, 0.23, 0.47, 0, 0x6a7076);
    part(g, 0.08, 0.08, 0.08, 0, 0.5, 0, 0x5a5f64);
    return g;
  }

  // Shotgun klasik Kakek
  function makeShotgun() {
    var g = new THREE.Group();
    part(g, 0.06, 0.1, 0.34, 0, 0, -0.14, 0x6b4326);       // popor kayu
    part(g, 0.07, 0.1, 0.24, 0, 0.02, 0.12, 0x2d3035);      // badan besi
    part(g, 0.045, 0.045, 0.56, 0, 0.045, 0.48, 0x1e2024);  // laras
    part(g, 0.05, 0.045, 0.22, 0, 0.0, 0.38, 0x59361d);     // pompa kayu
    var fl = part(g, 0.14, 0.14, 0.18, 0, 0.045, 0.82, 0xffd24a, true);
    fl.visible = false;
    g.flash = fl;
    return g;
  }

  function msh(parent, geo, mat, x, y, z, rx, ry, rz) {
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    parent.add(m);
    return m;
  }

  // Kakek bergaya 3D Low-Poly Stylized (bulat/silinder bersendi, serasi dengan avatar mabar)
  function buildKakek() {
    var k = { root: new THREE.Group() };
    var skinMat = new THREE.MeshLambertMaterial({ color: 0xd2a98a });
    var noseMat = new THREE.MeshLambertMaterial({ color: 0xc29273 });
    var hairMat = new THREE.MeshLambertMaterial({ color: 0xe6e6dc });
    var shirtMat = new THREE.MeshLambertMaterial({ color: 0xcfc6a8 });
    var vestMat = new THREE.MeshLambertMaterial({ color: 0x6a5742 });
    var pantMat = new THREE.MeshLambertMaterial({ color: 0x464840 });
    var beltMat = new THREE.MeshLambertMaterial({ color: 0x3b2a1c });
    var brassMat = new THREE.MeshLambertMaterial({ color: 0xc9a84c });
    var bootMat = new THREE.MeshLambertMaterial({ color: 0x2b231d });
    var soleMat = new THREE.MeshLambertMaterial({ color: 0x171412 });
    var eyeWMat = new THREE.MeshLambertMaterial({ color: 0xf4f4f0 });
    var eyeDMat = new THREE.MeshLambertMaterial({ color: 0x181512 });
    var caneMat = new THREE.MeshLambertMaterial({ color: 0x6b4a2b });

    // Pinggul (silinder halus)
    k.hips = grp(k.root, 0, 0.9, 0);
    msh(k.hips, new THREE.CylinderGeometry(0.22, 0.2, 0.18, 14), pantMat, 0, 0, 0);

    // Tubuh atas / punggung agak membungkuk khas Kakek
    k.torso = grp(k.hips, 0, 0.08, 0);
    k.torso.rotation.x = 0.14;
    // Ikat pinggang & gesper kuningan
    msh(k.torso, new THREE.CylinderGeometry(0.235, 0.235, 0.06, 14), beltMat, 0, 0.01, 0);
    msh(k.torso, new THREE.BoxGeometry(0.085, 0.065, 0.035), brassMat, 0, 0.01, 0.23);
    // Kemeja & rompi bulat
    msh(k.torso, new THREE.CylinderGeometry(0.25, 0.215, 0.52, 16), shirtMat, 0, 0.26, 0);
    msh(k.torso, new THREE.CylinderGeometry(0.262, 0.228, 0.38, 16), vestMat, 0, 0.28, 0);
    // Kancing rompi
    msh(k.torso, new THREE.SphereGeometry(0.017, 8, 8), brassMat, 0, 0.38, 0.25);
    msh(k.torso, new THREE.SphereGeometry(0.017, 8, 8), brassMat, 0, 0.24, 0.242);
    // Kerah baju (cincin torus) & leher silinder
    msh(k.torso, new THREE.TorusGeometry(0.12, 0.03, 8, 16), shirtMat, 0, 0.52, 0, Math.PI / 2, 0, 0);
    msh(k.torso, new THREE.CylinderGeometry(0.085, 0.105, 0.12, 12), skinMat, 0, 0.56, 0);

    // Kepala bulat + telinga + wajah + kumis & janggut putih
    k.head = grp(k.torso, 0, 0.62, 0);
    msh(k.head, new THREE.SphereGeometry(0.175, 18, 16), skinMat, 0, 0.15, 0);
    // Telinga
    msh(k.head, new THREE.SphereGeometry(0.04, 8, 8), skinMat, -0.172, 0.14, 0.01);
    msh(k.head, new THREE.SphereGeometry(0.04, 8, 8), skinMat, 0.172, 0.14, 0.01);
    // Mata bulat (putih + pupil)
    msh(k.head, new THREE.SphereGeometry(0.027, 10, 10), eyeWMat, -0.058, 0.175, 0.15);
    msh(k.head, new THREE.SphereGeometry(0.027, 10, 10), eyeWMat, 0.058, 0.175, 0.15);
    msh(k.head, new THREE.SphereGeometry(0.015, 8, 8), eyeDMat, -0.058, 0.175, 0.172);
    msh(k.head, new THREE.SphereGeometry(0.015, 8, 8), eyeDMat, 0.058, 0.175, 0.172);
    // Alis putih tebal
    msh(k.head, new THREE.BoxGeometry(0.068, 0.022, 0.024), hairMat, -0.06, 0.218, 0.158, 0, 0, -0.1);
    msh(k.head, new THREE.BoxGeometry(0.068, 0.022, 0.024), hairMat, 0.06, 0.218, 0.158, 0, 0, 0.1);
    // Hidung bulat
    msh(k.head, new THREE.SphereGeometry(0.03, 10, 8), noseMat, 0, 0.135, 0.175);
    // Kumis & janggut putih lembut
    msh(k.head, new THREE.SphereGeometry(0.075, 10, 8), hairMat, 0, 0.095, 0.15);
    msh(k.head, new THREE.SphereGeometry(0.11, 12, 10), hairMat, 0, 0.03, 0.105);
    msh(k.head, new THREE.SphereGeometry(0.065, 10, 8), hairMat, -0.075, 0.065, 0.12);
    msh(k.head, new THREE.SphereGeometry(0.065, 10, 8), hairMat, 0.075, 0.065, 0.12);
    // Rambut putih melingkar di atas kepala
    msh(k.head, new THREE.SphereGeometry(0.184, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat, 0, 0.175, -0.015);
    msh(k.head, new THREE.SphereGeometry(0.095, 10, 8), hairMat, -0.12, 0.17, -0.08);
    msh(k.head, new THREE.SphereGeometry(0.095, 10, 8), hairMat, 0.12, 0.17, -0.08);

    // Lengan kiri & kanan bersendi bulat (bahu -> lengan atas -> siku -> lengan bawah -> tangan)
    k.sA = grp(k.torso, 0.295, 0.45, 0);
    k.sB = grp(k.torso, -0.295, 0.45, 0);
    [k.sA, k.sB].forEach(function (s, i) {
      msh(s, new THREE.SphereGeometry(0.085, 12, 10), shirtMat, 0, 0, 0);
      msh(s, new THREE.CylinderGeometry(0.072, 0.064, 0.3, 12), shirtMat, 0, -0.15, 0);
      var el = grp(s, 0, -0.31, 0);
      msh(el, new THREE.SphereGeometry(0.065, 10, 10), shirtMat, 0, 0, 0);
      msh(el, new THREE.CylinderGeometry(0.056, 0.048, 0.25, 10), skinMat, 0, -0.125, 0);
      var hd = grp(el, 0, -0.26, 0);
      msh(hd, new THREE.SphereGeometry(0.058, 10, 10), skinMat, 0, -0.01, 0);
      if (i === 0) { k.eA = el; k.hA = hd; } else { k.eB = el; k.hB = hd; }
    });

    // Tongkat kayu bulat + pegangan melengkung di tangan B
    var caneGrp = new THREE.Group();
    msh(caneGrp, new THREE.CylinderGeometry(0.018, 0.016, 0.96, 8), caneMat, 0, -0.34, 0.02);
    msh(caneGrp, new THREE.SphereGeometry(0.032, 8, 8), caneMat, 0, 0.14, 0.02);
    k.cane = caneGrp;
    k.hB.add(k.cane);

    k.axe = makeAxe(); k.axe.position.set(0, -0.12, 0.04); k.axe.rotation.x = Math.PI / 2; k.axe.visible = false; k.hA.add(k.axe);
    k.shotgun = makeShotgun(); k.shotgun.position.set(-0.04, -0.05, 0.12); k.shotgun.rotation.set(0.35, 0, 0); k.shotgun.visible = false; k.hA.add(k.shotgun);

    // Kaki kiri & kanan bersendi bulat (pinggul -> paha -> lutut -> betis -> sepatu boot + sol)
    k.lA = grp(k.hips, 0.115, -0.02, 0);
    k.lB = grp(k.hips, -0.115, -0.02, 0);
    [k.lA, k.lB].forEach(function (l) {
      msh(l, new THREE.SphereGeometry(0.092, 10, 10), pantMat, 0, 0, 0);
      msh(l, new THREE.CylinderGeometry(0.092, 0.082, 0.4, 12), pantMat, 0, -0.2, 0);
      var kn = grp(l, 0, -0.4, 0);
      msh(kn, new THREE.SphereGeometry(0.08, 10, 10), pantMat, 0, 0, 0);
      msh(kn, new THREE.CylinderGeometry(0.078, 0.068, 0.36, 12), pantMat, 0, -0.18, 0);
      msh(kn, new THREE.BoxGeometry(0.145, 0.11, 0.25), bootMat, 0, -0.39, 0.05);
      msh(kn, new THREE.BoxGeometry(0.155, 0.032, 0.27), soleMat, 0, -0.44, 0.05);
    });
    return k;
  }

  function homePos() {
    var a = A.house, x = a.x + 2.4, z = a.z - 1.2;
    var f = window.Places.floor(x, z, 1000);
    return { x: x, z: z, y: f > -1e8 ? f : W.height(x, z) };
  }

  function posForStage() {
    if (ST.stage === 7) return { x: M.x + 5.2, z: M.z + 11, y: W.height(M.x + 5.2, M.z + 11) };
    if (ST.stage === 8) return { x: M.x + 1.4, z: M.z - 4, y: W.height(M.x, M.z) - 0.3 };
    return homePos();
  }

  function show(v) {
    if (v && !K) { K = buildKakek(); }
    if (v) {
      buildWorkshop();
      syncDoor();
      buildLoot();
      syncLoot();
      if (!shopGroup.parent) W.scene.add(shopGroup);
      if (!lootGroup.parent) W.scene.add(lootGroup);
    } else {
      closeDoorGame();
      if (shopGroup.parent) shopGroup.parent.remove(shopGroup);
      if (lootGroup.parent) lootGroup.parent.remove(lootGroup);
    }
    if (v && K) {
      var hp = posForStage();
      KX = hp.x; KZ = hp.z; KY = hp.y;
      K.root.position.set(KX, KY, KZ);
      if (window.Places && window.Places.chestOpen) window.Places.chestOpen(ST.shotgun);
    }
    if (!v) canTalkFlag = false;
    if (K) { var showK = v && !kakekHidden; if (showK && !K.root.parent) W.scene.add(K.root); else if (!showK && K.root.parent) K.root.parent.remove(K.root); }
    shown = v;
  }

  // ---------- Dialog ----------
  function open() { talking = true; $('dlg').classList.add('on'); }
  function close() { talking = false; typ = null; giving = false; searching = false; $('dlg').classList.remove('on'); $('dlgChoices').textContent = ''; }
  function showChoices(opts) {
    var box = $('dlgChoices'); box.textContent = '';
    opts.forEach(function (o) {
      var b = document.createElement('button'); b.className = 'btn small'; b.textContent = o.t;
      b.addEventListener('click', o.f); box.appendChild(b);
    });
  }
  function finishTyping() { typ.done = true; $('dlgText').textContent = typ.s; showChoices(typ.opts); }
  function typeText(s, opts) { typ = { s: s, i: 0, opts: opts, done: false }; $('dlgText').textContent = ''; $('dlgChoices').textContent = ''; }
  function say(lines, done, hook) {
    var i = 0;
    (function next() {
      if (i >= lines.length) { if (done) done(); else close(); return; }
      if (hook) hook(i);
      var s = lines[i++];
      typeText(s, [{ t: 'Lanjut', f: next }]);
    })();
  }

  var NEED = 5, sharedLogs = 0, canTalkFlag = false;
  function isMp() { return !!(window.Net && Net.active()); }
  function emitStage(s) {
    ST.stage = s;
    if (isMp() && window.Net) Net.sendEvent({ t: 'stage', stage: s, fromName: Net.myName() });
  }
  function needNow() { return isMp() ? 15 : NEED; }
  function logsNow() { return isMp() ? sharedLogs : (ctx ? ctx.logs() : 0); }

  function greeting() {
    open();
    say([
      'Akhirnya kau datang juga, Nak...',
      'Jangan takut. Aku bukan salah satu dari mereka. Pulau ini sudah berubah sejak sembilan tahun lalu.',
      'Kau tidak akan bertahan tanpa ini. Ini kapak tuaku. Pakailah untuk menebang pohon... dan untuk membela diri.',
      'Wajahmu... mengingatkanku pada seseorang. Seseorang yang sudah lama sekali.',
      'Bicaralah denganku kapan saja kalau kau butuh sesuatu.'
    ], function () { ST.met = true; close(); }, function (i) {
      if (i === 2) giving = true;
      if (i === 3) { giving = false; if (!ST.axe) { ST.axe = true; ctx.note('Kamu mendapat Kapak!'); } }
    });
  }

  function hubLine() {
    if (ST.stage === 9) return 'Pulau ini akhirnya menemukan kedamaiannya, Nak.';
    if (ST.stage === 6) return 'Ayo, ikuti aku ke mulut gua tambang di utara!';
    if (ST.stage === 7) return 'Cepat gali tanah di mulut gua itu, Nak! Aku akan menjagamu!';
    if (ST.stage === 8) return 'Ayo masuk ke dalam gua bersama-sama. Aku berjaga di belakangmu.';
    return 'Ada apa, Nak?';
  }

  function hub() {
    var o = [];
    o.push({ t: 'Siapa kamu?', f: function () { say(['Hanya orang tua yang terlalu lama tinggal di pulau ini. Panggil saja aku Kakek.', 'Dulu... aku seorang penambang. Sama sepertimu, mungkin.'], hub); } });
    o.push({ t: 'Apa yang terjadi di sini?', f: function () { say(['Sembilan tahun lalu, sesuatu terjadi. Orang-orang berubah. Yang tersisa hanya kota yang kosong, kampung yang sepi, dan mereka yang berkeliaran.', 'Di utara, di bawah tebing, ada tambang tua. Jangan masuk sembarangan.'], hub); } });
    var q = questOption(); if (q) o.push(q);
    o.push({ t: 'Sampai nanti', f: function () { say(['Hati-hati di luar sana, Nak.'], close); } });
    typeText(hubLine(), o);
  }

  function offer(lines, onYes, note) {
    say(lines, function () {
      typeText('Bagaimana, Nak?', [
        { t: 'Aku terima', f: function () { onYes(); ctx.note(note); say(['Bagus. Hati-hati di luar sana.'], close); } },
        { t: 'Nanti dulu', f: hub }
      ]);
    });
  }

  function reward(lines, next) {
    ctx.heal();
    say(lines.concat(['Ini, minumlah ramuan ini. Lukamu akan pulih.']), function () { ctx.note('Misi selesai! Nyawa pulih.'); next(); });
  }

  function questOption() {
    var s = ST.stage;
    if (s === 0) return { t: 'Ada yang bisa kubantu?', f: function () {
      offer(['Kau lihat dermaga itu? Perahu kecil di sana sudah hampir lapuk.', 'Aku ingin membangun yang baru. Bawakan aku ' + needNow() + ' gelondong kayu' + (isMp() ? ' bersama seluruh tim di server!' : '. Tebang pohon pakai kapakmu, lalu potong batangnya.')], function () { emitStage(1); }, 'Misi baru: Kumpulkan ' + needNow() + ' gelondong kayu' + (isMp() ? ' bersama!' : '')); } };
    if (s === 1) return logsNow() >= needNow()
      ? { t: 'Serahkan ' + needNow() + ' gelondong kayu', f: function () { if (isMp()) { if (window.Net) Net.sendEvent({ t: 'q1done' }); } else { ctx.takeLogs(needNow()); } ST.stage = 2; sharedLogs = 0; reward(['Kayu yang bagus! Cukup untuk lunas perahu.'], hub); } }
      : { t: 'Soal kayu tadi...', f: function () { say([(isMp() ? 'Tim kalian baru mengumpulkan ' : 'Kau baru punya ') + logsNow() + ' dari ' + needNow() + ' gelondong. Tebang pohon, lalu potong batangnya jadi gelondong.'], hub); } };
    if (s === 2) return { t: 'Ada tugas lain?', f: function () {
      offer(['Kampung di barat dipenuhi mereka. Selama mereka berkeliaran, kita tidak bisa lewat.', 'Habisi 5 zombie. Pukul sampai jatuh, jangan biarkan mereka mengepungmu.'], function () { ST.kills = 0; lastKills = Zombies.kills(); emitStage(3); }, 'Misi baru: Habisi 5 zombie'); } };
    if (s === 3) return ST.kills >= 5
      ? { t: 'Zombie sudah kubereskan', f: function () { emitStage(4); reward(['Kau lebih kuat dari kelihatannya, Nak.'], hub); } }
      : { t: 'Soal zombie tadi...', f: function () { say(['Baru ' + ST.kills + ' dari 5. Hati-hati, jangan sampai nyawamu habis.'], hub); } };
    if (s === 4) return { t: 'Ada tugas lain?', f: function () {
      offer([
        'Sudah waktunya kita pergi ke tambang tua di utara.',
        'Mulut gua itu tertutup timbunan tanah longsor. Kau butuh beliung untuk menggalinya.',
        'Pergilah ke bengkel tua dekat bianglala di kota. Pintunya macet—dobrak sekuat tenaga!',
        'Di dalam, ambil 2 lembar seng di antara ban dan knalpot bekas. Ambil juga kotak obat (hijau) atau peluru (biru) di kota kalau ketemu! Ini 2 kayu dari persediaanku.'
      ], function () { emitStage(5); ctx.add('log', 2); }, 'Misi baru: Cari 2 Lembar Seng di bengkel dekat bianglala (+2 Kayu)'); } };
    if (s === 5) return ST.pick
      ? { t: 'Beliungnya sudah jadi, Kek', f: function () {
        say([
          'Bagus sekali! Beliung itu cukup kuat untuk menembus timbunan tanah di mulut gua.',
          'Tunggu sebentar... aku harus mencari senjata lamaku di dalam kotak kuno di belakangku.',
          'Ketemu! Shotgun tua ini sudah lama kusimpan. Ayo ikuti aku!'
        ], function () {
          emitStage(6); ST.shotgun = true; searching = false; exitStep = 0; waitNoted = false;
          ctx.note('Kakek mengambil shotgun dari kotak kuno! Ikuti Kakek keluar lewat pintu.');
          close();
        }, function (i) {
          if (i === 1) {
            searching = true; searchT = 0;
            if (window.Places && window.Places.chestOpen) window.Places.chestOpen(true);
          }
          if (i === 2) { searching = false; ST.shotgun = true; }
        }); } }
      : { t: 'Soal beliung tadi...', f: function () {
        var ir = ctx.count('iron');
        if (ir < 2) say(['Kau baru punya ' + ir + ' dari 2 lembar seng. Cek bengkel tua tepat di dekat bianglala di kota!', 'Kalau pintunya macet, tekan cepat-cepat sampai terbuka.'], hub);
        else say(['Sengmu sudah lengkap! Pergilah ke tempat menempa di belakang rumahku: lelehkan, cetak, lalu dinginkan di bak air.', 'Setelah beliung jadi, kembalilah padaku.'], hub);
      } };
    return null;
  }

  function talk() {
    if (kakekHidden && !isMp()) return;
    if (talking) return;
    if (!ST.met) { greeting(); return; }
    open(); hub();
  }

  function trackText() {
    var s = ST.stage, n;
    if (s === 0 && ST.met) return (isMp() && Net.role() === 'p3') ? 'Misi: Berikan misi kayu pertama (' + needNow() + ' kayu) ke teman!' : ('Misi: Bicara dengan Kakek untuk misi ' + (isMp() ? 'bersama (' + needNow() + ' kayu)' : 'pertama'));
    if (s === 1) { var nd = needNow(); n = Math.min(logsNow(), nd); return 'Misi: Kumpulkan ' + nd + ' gelondong kayu' + (isMp() ? ' bersama' : '') + ' (' + n + '/' + nd + ')' + (n >= nd ? ' - temui Kakek' : ''); }
    if (s === 3) { n = Math.min(ST.kills, 5); return 'Misi: Habisi 5 zombie (' + n + '/5)' + (n >= 5 ? ' - temui Kakek' : ''); }
    if (s === 5) {
      if (ST.pick) return 'Misi: Kembali ke Kakek dan tunjukkan beliungmu';
      var ir = ctx ? Math.min(2, ctx.count('iron')) : 0;
      if (ir < 2) return 'Misi: Ambil seng di bengkel dekat bianglala (' + ir + '/2)';
      return 'Misi: Tempa beliung di belakang rumah Kakek (Lelehkan → Cetak → Dinginkan)';
    }
    if (s === 6) return 'Misi: Ikuti Kakek menuju mulut gua tambang';
    if (s === 7) return 'Misi: Gali tanah di mulut gua (Kakek menjagamu dari zombie)';
    if (s === 8) return 'Misi: Masuk ke dalam gua bersama Kakek dan temukan baterai biru';
    return '';
  }

  function ang(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }

  function moveTowards(tx, tz, speed, dt) {
    var dx = tx - KX, dz = tz - KZ, dist = Math.hypot(dx, dz);
    if (dist < 0.25) return false;
    var step = Math.min(dist, speed * dt);
    KX += (dx / dist) * step;
    KZ += (dz / dist) * step;
    var fl = window.Places.floor(KX, KZ, KY + 1.2);
    var inside = window.Places.inside(KX, KY, KZ);
    KY = (inside && fl > -1e8) ? fl : Math.max(W.height(KX, KZ), fl);
    K.root.position.set(KX, KY, KZ);
    K.root.rotation.y += ang(Math.atan2(dx, dz) - K.root.rotation.y) * Math.min(1, dt * 8);
    return true;
  }

  function guardShoot(dt) {
    shootCd = Math.max(0, shootCd - dt);
    flashT = Math.max(0, flashT - dt);
    if (K.shotgun && K.shotgun.flash) K.shotgun.flash.visible = flashT > 0;
    if (shootCd > 0 || !window.Zombies || !Zombies.shootNear) return;
    var hitPos = Zombies.shootNear(KX, KZ, 30);
    if (hitPos) {
      var bonus = ctx && ctx.count('ammo') > 0;
      if (bonus) ctx.take('ammo', 1);
      shootCd = bonus ? 0.72 : 1.45;
      flashT = 0.09;
      if (K.shotgun && K.shotgun.flash) K.shotgun.flash.visible = true;
      K.root.rotation.y = Math.atan2(hitPos.x - KX, hitPos.z - KZ);
      if (window.Sfx) { Sfx.tone(bonus ? 210 : 180, 42, 0.22, 0.3, 'sawtooth'); Sfx.tone(90, 28, 0.3, 0.2, 'square'); }
    }
  }

  function update(p, dt, t, blocked) {
    if (!shown || !K) return;
    if (kakekHidden) { canTalkFlag = false; }
    if (lootBuilt) {
      for (var li = 0; li < lootList.length; li++) {
        var lo = lootList[li];
        if (!lo.g.visible) continue;
        lo.mark.rotation.y = t * 2.2 + li;
        lo.mark.position.y = lo.baseY + Math.sin(t * 2.8 + li) * 0.2;
      }
    }
    if (kakekHidden) {
      var kkH = Zombies.kills();
      if (ST.stage === 3) {
        var kdH = Math.max(0, kkH - lastKills);
        if (kdH > 0) ST.kills += kdH;
      }
      lastKills = kkH;
      var ttH = trackText();
      if (ttH !== lastTrack) { lastTrack = ttH; $('quest').textContent = ttH; $('quest').style.display = ttH ? 'block' : 'none'; }
      return;
    }
    var dx = KX - p.x, dz = KZ - p.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.75 && d > 0.001) { p.x = KX - dx / d * 0.75; p.z = KZ - dz / d * 0.75; }

    var a = A.house;
    if (!ST.met && !talking && !blocked) {
      var atHouse = Math.hypot(KX - a.x, KZ - a.z) < 9;
      var hitGreet = atHouse
        ? (Math.abs(p.y - 1.7 - KY) < 1.3 && ((Math.abs(p.x - a.x) < 1.7 && p.z >= a.z + 2.6 && p.z <= a.z + 5.2) || (Math.abs(p.x - a.x) < 4.8 && p.z < a.z + 3.8 && p.z > a.z - 3.6)))
        : (d < 4.2 && Math.abs(p.y - 1.7 - KY) < 1.8);
      if (hitGreet) greeting();
    }

    var kk = Zombies.kills();
    if (ST.stage === 3) ST.kills += Math.max(0, kk - lastKills);
    lastKills = kk;

    var walking = false;
    if (searching) {
      searchT += dt;
      var cx0 = a.x + 3.1, cz0 = a.z - 1.85;
      walking = moveTowards(cx0, cz0, 2.8, dt);
      if (!walking) {
        K.root.rotation.y += ang(Math.atan2((a.x + 3.5) - KX, (a.z - 2.6) - KZ) - K.root.rotation.y) * Math.min(1, dt * 8);
      }
    } else if (ST.stage === 6 && !blocked && !talking) {
      if (exitStep === 0) {
        walking = moveTowards(a.x, a.z + 2.2, 3.2, dt);
        if (!walking || Math.hypot(KX - a.x, KZ - (a.z + 2.2)) < 0.4) exitStep = 1;
      } else if (exitStep === 1) {
        walking = moveTowards(a.x, a.z + 7.8, 3.4, dt);
        if (!walking || Math.hypot(KX - a.x, KZ - (a.z + 7.8)) < 0.45) exitStep = 2;
      } else if (exitStep === 2) {
        walking = moveTowards(a.x + 9.0, a.z + 7.8, 3.8, dt);
        if (!walking || Math.hypot(KX - (a.x + 9.0), KZ - (a.z + 7.8)) < 0.5) exitStep = 3;
      } else {
        var gx = M.x + 4.5, gz = M.z + 11;
        var pdToGate = Math.hypot(p.x - gx, p.z - gz);
        var kdToGate = Math.hypot(KX - gx, KZ - gz);
        if (d > 120 && pdToGate < kdToGate) {
          KX = M.x + 4.5; KZ = M.z + 26; KY = W.height(KX, KZ);
          K.root.position.set(KX, KY, KZ);
        } else if (d > 10 && pdToGate > kdToGate) {
          if (!waitNoted) { waitNoted = true; ctx.note('Kakek menunggu: "Ayo, ikuti aku ke gua di utara!"'); }
        } else {
          if (d <= 8) waitNoted = false;
          var spd = d > 7 ? 2.4 : 4.5;
          walking = moveTowards(gx, gz, spd, dt);
        }
        if (pdToGate < 20 && kdToGate < 12) {
          ST.stage = 7;
          Zombies.spawnAmbush(M.x, M.z + 22, 4);
          ctx.note('Kakek: "Gali tanah di mulut gua! Aku akan menjagamu dari zombie!"');
        }
      }
    } else if (ST.stage === 7 && !blocked) {
      walking = moveTowards(M.x + 5.2, M.z + 11, 4.4, dt);
      guardShoot(dt);
      var gr = window.Places.graveSpot && window.Places.graveSpot();
      if (gr && !ST.graveSeen && Math.hypot(p.x - gr.x, p.z - gr.z) < 3.8) {
        ST.graveSeen = true;
        ctx.note('Kamu menemukan sebuah tanda makam di dekat reruntuhan tanah...');
      }
      if (!ctx.blocked()) {
        ST.stage = 8;
        ctx.note('Mulut gua terbuka! Masuklah bersama Kakek.');
      }
    } else if (ST.stage === 8 && !blocked) {
      var tx = Math.max(M.x - 3.2, Math.min(M.x + 3.2, p.x + 1.6));
      var tz = Math.min(M.z + 2, p.z + 2.8);
      if (Math.hypot(tx - KX, tz - KZ) > 1.2) walking = moveTowards(tx, tz, 4.5, dt);
      guardShoot(dt);
      var b = window.Places.battery();
      if (b && !climaxFired && Math.hypot(p.x - b.x, p.z - b.z) < 4.5 && Math.abs(p.y - 1.7 - (b.y - 1.4)) < 1.8) {
        climaxFired = true;
        if (ctx.onClimax) ctx.onClimax();
      }
    }

    var tt = trackText();
    if (tt !== lastTrack) { lastTrack = tt; $('quest').textContent = tt; $('quest').style.display = tt ? 'block' : 'none'; }

    if (talking) {
      if (typ && !typ.done) { typ.i += dt * 32; if (Math.floor(typ.i) >= typ.s.length) finishTyping(); else $('dlgText').textContent = typ.s.slice(0, Math.floor(typ.i)); }
      if (!searching) {
        p.yaw += ang(Math.atan2(-dx, -dz) - p.yaw) * Math.min(1, dt * 5);
        p.pitch += (0 - p.pitch) * Math.min(1, dt * 5);
      }
    }
    canTalkFlag = d < 3.4 && !talking && !blocked && ST.met && ST.stage !== 8;

    // Animasi badan, tangan, shotgun, & kaki
    if (!walking && !searching) {
      var want = d < 9 ? Math.atan2(p.x - KX, p.z - KZ) : K.root.rotation.y;
      K.root.rotation.y += ang(want - K.root.rotation.y) * Math.min(1, dt * 2.5);
    }
    walkPh = walking ? walkPh + dt * 7 : 0;
    var leg = walking ? Math.sin(walkPh) * 0.5 : 0;
    K.lA.rotation.x = leg; K.lB.rotation.x = -leg;
    K.torso.rotation.x = (searching && !walking ? 0.52 : 0.18) + Math.sin(t * 1.4) * 0.012;
    K.head.rotation.x = (searching && !walking ? 0.25 : 0) + Math.sin(t * 0.9) * 0.03;

    var talkAmt = talking && typ && !typ.done ? 1 : 0;
    var holdGun = ST.shotgun;
    var armA = searching ? (-1.25 + Math.sin(searchT * 7) * 0.22) : giving ? -1.15 : holdGun ? -0.95 : -0.1 + Math.sin(t * 3.1) * 0.12 * talkAmt - 0.25 * talkAmt;
    var elbA = searching ? -0.45 : giving ? -0.25 : holdGun ? -0.35 : -0.3 - 0.2 * talkAmt;
    K.sA.rotation.x += (armA - K.sA.rotation.x) * Math.min(1, dt * 8);
    K.eA.rotation.x += (elbA - K.eA.rotation.x) * Math.min(1, dt * 8);
    K.sB.rotation.x = searching ? -0.6 : holdGun ? -0.45 : -0.12;
    K.axe.visible = giving;
    K.shotgun.visible = holdGun && !giving && !searching;
    K.cane.visible = !holdGun && !searching;
  }

  // ---------- Simpan / muat ----------
  function save() { return { axe: ST.axe, pick: ST.pick, shotgun: ST.shotgun, met: ST.met, stage: ST.stage, kills: ST.kills, graveSeen: ST.graveSeen, crates: ST.crates, doorOpen: ST.doorOpen }; }
  function load(o, legacy) {
    ST = NEW();
    climaxFired = false; waitNoted = false; searching = false; exitStep = 3; sharedLogs = 0;
    if (legacy) { ST.axe = true; ST.met = true; }
    else if (o) {
      ST.axe = !!o.axe; ST.met = !!o.met; ST.stage = o.stage | 0; ST.kills = o.kills | 0;
      ST.pick = o.pick !== undefined ? !!o.pick : ST.stage >= 6;
      ST.shotgun = o.shotgun !== undefined ? !!o.shotgun : ST.stage >= 6;
      ST.graveSeen = !!o.graveSeen;
      ST.crates = o.crates && typeof o.crates === 'object' ? o.crates : {};
      ST.doorOpen = !!o.doorOpen;
    }
    syncDoor();
    syncLoot();
    closeDoorGame();
    close(); lastKills = Zombies.kills(); lastTrack = null;
  }
  function reset() { load(null, false); }

  $('dlgText').addEventListener('click', function () { if (typ && !typ.done) finishTyping(); });

  window.NPC = {
    init: function (c) { ctx = c; }, show: show, update: update, talk: talk, busy: function () { return talking; },
    canTalk: function () { return canTalkFlag; }, hasAxe: function () { return ST.axe; }, hasPick: function () { return ST.pick; },
    givePick: function () { ST.pick = true; }, stage: function () { return ST.stage; },
    setHiddenKakek: function (h) {
      kakekHidden = !!h;
      if (K && K.root) {
        if (kakekHidden && K.root.parent) K.root.parent.remove(K.root);
        else if (!kakekHidden && shown && !K.root.parent) W.scene.add(K.root);
      }
      if (kakekHidden) canTalkFlag = false;
    },
    doorTarget: doorTarget, openDoor: openDoorGame, doorBusy: function () { return doorActive; },
    lootTarget: lootTarget, takeLoot: takeLoot,
    completeEnding: function () { ST.stage = 9; ST.shotgun = false; climaxFired = false; searching = false; var hp = homePos(); KX = hp.x; KZ = hp.z; KY = hp.y; if (K) K.root.position.set(KX, KY, KZ); },
    applySharedLog: function (n) { sharedLogs = Math.min(999, sharedLogs + (n || 1)); },
    addSharedKill: function (n) { if (ST.stage === 3) ST.kills += (n || 1); },
    setStage: function (s) {
      if (s > ST.stage) {
        ST.stage = s;
        if (s === 3) { ST.kills = 0; lastKills = Zombies.kills(); }
        lastTrack = null;
      }
    },
    syncDoorOpen: function () { ST.doorOpen = true; syncDoor(); },
    syncMetAndAxe: function () {
      ST.met = true;
      var had = ST.axe;
      ST.axe = true;
      if (!had && ctx && ctx.note) ctx.note('Kamu mendapat Kapak!');
      lastTrack = null;
    },
    giveAxe: function () { ST.axe = true; ST.met = true; lastTrack = null; },
    applyQ1Done: function () { if (ST.stage < 2) ST.stage = 2; sharedLogs = 0; },
    resetSharedWood: function () { sharedLogs = 0; },
    sharedLogs: function () { return sharedLogs; },
    needNow: needNow,
    count: function (k) { return ctx ? ctx.count(k) : 0; }, take: function (k, n) { if (ctx) ctx.take(k, n); },
    save: save, load: load, reset: reset, makeAxe: makeAxe, makePick: makePick, makeShotgun: makeShotgun, buildKakek: buildKakek
  };
})();
