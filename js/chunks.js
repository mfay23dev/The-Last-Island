// Pulau besar: bagian utara diperkecil, rumah -> kota 700 m, kota -> tepi tambang 500 m
(function () {
  var W = window.World, R = 2000, ZN = 420, CS = 64, SEG = 24;
  var smallH = W.height, smallC = W.collide;
  var CFG = { rendah: { rc: 4, tr: 140, tsp: 9 }, sedang: { rc: 5, tr: 200, tsp: 8 }, tinggi: { rc: 6, tr: 260, tsp: 7 }, ultra: { rc: 7, tr: 280, tsp: 7 } };
  function ULT() { return Settings.data.quality === 'ultra'; }
  function shade(o) { if (o.isMesh) o.castShadow = o.receiveShadow = ULT(); }
  var on = false, cfg, tiles = {}, trunks, leaves, treeGrid = {}, tcx = 1e9, tcz = 1e9, chopped = {};
  var mat = new THREE.MeshLambertMaterial({ vertexColors: true });

  function hh(i, k, s) { var n = Math.sin(i * 127.1 + k * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }

  function ss(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  // Lokasi penting (utara = arah -z). Zona diratakan supaya bangunan bisa berdiri.
  var MX = 250, MZ = 692, WALL = 642, MINE_Z = 636;
  var AT = { house: { x: -72, z: 1892 }, dock: { x: -50, z: 1918, len: 34 }, village: { x: -520, z: 1562 }, city: { x: 330, z: 1192, r: 230 } };
  var TP = [
    { n: 'rumah', x: -72, z: 1912, yaw: 0 }, { n: 'dermaga', x: -50, z: 1921, yaw: Math.PI },
    { n: 'kampung', x: -520, z: 1672, yaw: 0 }, { n: 'kota', x: 330, z: 1462, yaw: 0 }, { n: 'tambang', x: 250, z: 674, yaw: 0 }
  ];

  // Tinggi dasar sebelum zona & tebing (sisi selatan tetap sama, sisi utara dipotong di sekitar ZN)
  function base(x, z) {
    var r = Math.sqrt(x * x + z * z) / R;
    var f = r >= 1 ? 0 : 1 - Math.pow(r, 6);
    if (z < ZN + 220) f *= ss(ZN, ZN + 220, z);
    var n = Math.sin(x * 0.07) * Math.cos(z * 0.06) * 1.5 + Math.sin(x * 0.19 + z * 0.13) * 0.5 +
            Math.sin(x * 0.012 + 1) * Math.cos(z * 0.01) * 3 + Math.sin(x * 0.005 + z * 0.004) * 6 +
            Math.cos(z * 0.0031 - x * 0.0042) * 5;
    var rise = 14 * ss(1450, 700, z);
    var drop = Math.max(0, r - 0.97) * 120 + Math.max(0, ZN + 60 - z) * 0.4;
    return f * Math.max(14 + n + rise, 8) - 4 - drop;
  }

  var zones = [
    { x: MX, z: MZ, r: 95, t: 16, c: 0x5c7a42, g: true },
    { x: AT.house.x, z: AT.house.z, r: 22, t: null, c: 0x6a7d45, g: true },
    { x: AT.dock.x, z: AT.dock.z + 4, r: 10, t: 1.45, c: 0xcdbf8a },
    { x: AT.village.x, z: AT.village.z, r: 110, t: null, c: 0x587a3f, g: true },
    { x: AT.city.x, z: AT.city.z, r: AT.city.r + 5, t: null, c: 0x4a4d52, g: true }
  ];
  zones.forEach(function (zn) { if (zn.t === null) zn.t = Math.max(2.2, base(zn.x, zn.z)); });
  function zw(zn, x, z) { return 1 - ss(zn.r * 0.75, zn.r * 1.5, Math.hypot(x - zn.x, z - zn.z)); }
  function plazaW(x, z) {
    var m = 0;
    for (var i = 0; i < zones.length; i++) { var w = zw(zones[i], x, z); if (w > m) m = w; }
    return m;
  }
  // Zona berumput (g) tetap boleh ditumbuhi rumput, hanya pohon yang disingkirkan
  function noGrass(x, z) {
    if (z < MINE_Z + 5 && (Math.abs(x - MX) < 15 || (Math.abs(z - (MINE_Z - 34)) < 9 && Math.abs(x - MX) < 46))) return 1;
    var m = 0;
    for (var i = 0; i < zones.length; i++) { if (zones[i].g) continue; var w = zw(zones[i], x, z); if (w > m) m = w; }
    return m;
  }
  function zoneAt(x, z) {
    for (var i = 0; i < zones.length; i++) if (zw(zones[i], x, z) > 0.4) return zones[i];
    return null;
  }

  // Tinggi pulau: dataran yang makin tinggi ke utara, tebing batu di tepi utara
  function height(x, z) {
    var h = base(x, z), i;
    for (i = 0; i < zones.length; i++) {
      var zn = zones[i];
      if (Math.abs(x - zn.x) > zn.r * 1.5 || Math.abs(z - zn.z) > zn.r * 1.5) continue;
      var w = zw(zn, x, z);
      if (w > 0) h += (zn.t - h) * w;
    }
    var caveCut = 1 - ss(5.0, 9.0, Math.abs(x - MX));
    var d = -z + (WALL - 8 * caveCut), m = 1 - ss(700, 1100, Math.abs(x));
    if (d > 0 && m > 0) {
      var edge = Math.min(1, Math.max(0, (z - ZN) / 90));
      h += (62 * ss(0, 45, d) + (Math.sin(x * 0.045) + Math.sin(x * 0.11 + z * 0.07)) * 2 * ss(0, 20, d)) * m * edge;
    }
    return h;
  }

  // Kemiringan tanah (dipakai untuk membedakan tebing batu dari tanah berumput)
  function slope(x, z) {
    var h = height(x, z);
    return Math.max(Math.abs(height(x + 2, z) - h), Math.abs(height(x, z + 2) - h)) / 2;
  }

  function tile(i, k) {
    var g = new THREE.PlaneGeometry(CS, CS, SEG, SEG);
    g.rotateX(-Math.PI / 2);
    var p = g.attributes.position, ox = (i + 0.5) * CS, oz = (k + 0.5) * CS, cols = [], c = new THREE.Color();
    for (var n = 0; n < p.count; n++) {
      var x = p.getX(n) + ox, z = p.getZ(n) + oz, h = height(x, z), zn;
      p.setXYZ(n, x, h, z);
      if (h < -3) c.set(0x7d7656);
      else if (h < -0.5) c.set(0xb9a877);
      else if (h < 0.9) c.set(0xe3d3a0);
      else if (h > 20 && slope(x, z) > 0.8) c.set(0x8a8a80).offsetHSL(0, 0, (hh(Math.round(x), Math.round(z), 7) - 0.5) * 0.1);
      else if ((zn = zoneAt(x, z))) c.set(zn.c).offsetHSL(0, 0, (hh(Math.round(x), Math.round(z), 8) - 0.5) * 0.06);
      else c.set(0x4f8f3a).offsetHSL(0, 0, (hh(Math.round(x), Math.round(z), 9) - 0.5) * 0.08);
      cols.push(c.r, c.g, c.b);
    }
    var idx = g.index.array, keep = [];
    for (n = 0; n < idx.length; n += 3) {
      var a = idx[n], b = idx[n + 1], e = idx[n + 2];
      var cx = (p.getX(a) + p.getX(b) + p.getX(e)) / 3, cz = (p.getZ(a) + p.getZ(b) + p.getZ(e)) / 3;
      if (Math.abs(cx - MX) < 5.2 && cz <= MINE_Z + 2 && cz >= MINE_Z - 22) continue;
      keep.push(a, b, e);
    }
    g.setIndex(keep);
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    var m = new THREE.Mesh(g, mat);
    m.receiveShadow = ULT();
    W.scene.add(m);
    tiles[i + ',' + k] = { m: m, i: i, k: k };
  }

  function updateTiles(px, pz, force) {
    var i0 = Math.floor(px / CS), k0 = Math.floor(pz / CS), rc = cfg.rc, need = [], i, k, key;
    for (i = i0 - rc; i <= i0 + rc; i++) {
      for (k = k0 - rc; k <= k0 + rc; k++) {
        var d = (i - i0) * (i - i0) + (k - k0) * (k - k0);
        if (d <= rc * rc + 1 && !tiles[i + ',' + k]) need.push([d, i, k]);
      }
    }
    need.sort(function (a, b) { return a[0] - b[0]; });
    for (var n = 0; n < need.length && (force || n < 1); n++) tile(need[n][1], need[n][2]);
    for (key in tiles) {
      var t = tiles[key], dd = (t.i - i0) * (t.i - i0) + (t.k - k0) * (t.k - k0);
      if (dd > (rc + 2) * (rc + 2)) { W.scene.remove(t.m); t.m.geometry.dispose(); delete tiles[key]; }
    }
  }

  // Pohon: ditentukan dari hash tiap sel, jadi posisinya selalu sama (siap untuk fitur tebang)
  // Pohon disusun bertahap di beberapa frame lalu ditukar sekaligus, supaya tidak ada hentakan saat berjalan
  var tjob = null, tbuf = null, tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tv = new THREE.Vector3(), ts = new THREE.Vector3();
  function startTrees(px, pz) {
    var len = trunks.instanceMatrix.array.length, sp = cfg.tsp, r = Math.floor(cfg.tr / sp);
    if (!tbuf || tbuf.length !== len) tbuf = new Float32Array(len);
    tjob = { px: px, pz: pz, sp: sp, r: r, i0: Math.round(px / sp), k0: Math.round(pz / sp), n: 0, grid: {} };
    tjob.i = tjob.i0 - r; tjob.k = tjob.k0 - r;
  }
  function stepTrees(budget) {
    var J = tjob, sp = J.sp, px = J.px, pz = J.pz, cells = 0;
    while (J.i <= J.i0 + J.r && cells < budget) {
      cells++;
      var i = J.i, k = J.k;
      if (++J.k > J.k0 + J.r) { J.i++; J.k = J.k0 - J.r; }
      var x = (i + hh(i, k, 0) - 0.5) * sp, z = (k + hh(i, k, 1) - 0.5) * sp, dx = x - px, dz = z - pz;
      if (dx * dx + dz * dz > cfg.tr * cfg.tr || chopped[i + ',' + k]) continue;
      var h = height(x, z);
      if (h < 1.8 || h > 100 || plazaW(x, z) > 0.05 || (h > 20 && slope(x, z) > 0.6)) continue;
      if (hh(i, k, 2) > 0.78 + 0.22 * Math.sin(x * 0.011 + 1) * Math.cos(z * 0.009)) continue;
      var s = 0.9 + hh(i, k, 3) * 0.8;
      tv.set(x, h - 0.1, z); ts.set(s, s, s);
      tq.setFromEuler(te.set(0, hh(i, k, 4) * 6.28, 0));
      tm.compose(tv, tq, ts); tm.toArray(tbuf, J.n * 16); J.n++;
      var key = Math.floor(x / 4) + ',' + Math.floor(z / 4);
      (J.grid[key] = J.grid[key] || []).push(x, z, s, i, k);
    }
    if (J.i > J.i0 + J.r) {
      trunks.instanceMatrix.array.set(tbuf); leaves.instanceMatrix.array.set(tbuf);
      trunks.count = leaves.count = J.n;
      trunks.instanceMatrix.needsUpdate = leaves.instanceMatrix.needsUpdate = true;
      treeGrid = J.grid; tcx = px; tcz = pz; tjob = null;
    }
  }
  function updateTrees(px, pz, force) {
    startTrees(px, pz);
    if (force) { while (tjob) stepTrees(1e9); } else stepTrees(1200);
  }

  function collide(p) {
    if (window.Places) Places.collide(p);
    var cx = Math.floor(p.x / 4), cz = Math.floor(p.z / 4);
    for (var i = cx - 1; i <= cx + 1; i++) {
      for (var k = cz - 1; k <= cz + 1; k++) {
        var a = treeGrid[i + ',' + k];
        if (!a) continue;
        for (var j = 0; j < a.length; j += 5) {
          var dx = p.x - a[j], dz = p.z - a[j + 1], d = Math.sqrt(dx * dx + dz * dz), mn = a[j + 2] * 0.35 + 0.5;
          if (d < mn && d > 0.0001) { p.x = a[j] + dx / d * mn; p.z = a[j + 1] + dz / d * mn; }
        }
      }
    }
  }

  // ---------- Tebang pohon: tumbang -> batang -> gelondong -> diambil ----------
  var hits = {}, debris = [], logs = [], falling = [], dgroup = new THREE.Group();
  var fellGeo = new THREE.CylinderGeometry(0.25, 0.35, 4, 6); fellGeo.translate(0, 2, 0);
  var cone2 = new THREE.ConeGeometry(1.6, 4.5, 6); cone2.translate(0, 4.2, 0);
  var logGeo = new THREE.CylinderGeometry(0.3, 0.3, 1.8, 8);
  var tmat = new THREE.MeshLambertMaterial({ color: 0x6b4a2b }), lmat = new THREE.MeshLambertMaterial({ color: 0x2f6b2a }),
      wmat = new THREE.MeshLambertMaterial({ color: 0x9a6a3a });

  function tip(o, dx, dz, a) { o.quaternion.setFromAxisAngle(new THREE.Vector3(dz, 0, -dx), a); }

  function fell(t, px, pz) {
    var dx = t.x - px, dz = t.z - pz, d = Math.hypot(dx, dz) || 1;
    chopped[t.key] = true;
    updateTrees(tcx, tcz, true);
    var g = new THREE.Group(), lf = new THREE.Mesh(cone2, lmat);
    g.add(new THREE.Mesh(fellGeo, tmat), lf);
    g.position.set(t.x, height(t.x, t.z) - 0.1, t.z);
    g.scale.set(t.s, t.s, t.s);
    dgroup.add(g); g.traverse(shade);
    falling.push({ g: g, lf: lf, dx: dx / d, dz: dz / d, s: t.s, x: t.x, z: t.z, t: 0 });
  }

  // Batang yang tergeletak bisa diinjak: beberapa kotak kecil di sepanjang batang
  function trunkBoxes(f) {
    var out = [], P = window.Places;
    if (!P || !P.addBox) return out;
    [0.1, 0.26, 0.42, 0.58, 0.74, 0.9].forEach(function (u) {
      var cx = f.x + f.dx * 4 * f.s * u, cz = f.z + f.dz * 4 * f.s * u, g = height(cx, cz), r = 0.38 * f.s;
      out.push(P.addBox(cx - r, g - 0.3, cz - r, cx + r, g + 0.7 * f.s, cz + r));
    });
    return out;
  }
  function dropBoxes(d) {
    if (d.sol && window.Places) d.sol.forEach(function (s) { window.Places.removeBox(s); });
    d.sol = null;
  }

  function cut(d) {
    dropBoxes(d);
    dgroup.remove(d.g);
    debris.splice(debris.indexOf(d), 1);
    [0.27, 0.73].forEach(function (f) {
      var m = new THREE.Mesh(logGeo, wmat), x = d.x + d.dx * 4 * d.s * f, z = d.z + d.dz * 4 * d.s * f;
      m.scale.set(d.s, d.s, d.s); tip(m, d.dx, d.dz, Math.PI / 2);
      m.position.set(x, height(x, z) + 0.3 * d.s, z);
      m.userData = { x: x, z: z };
      dgroup.add(m); logs.push(m); shade(m);
    });
  }

  function target(px, pz, yaw) {
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), best = null, bd = 1e9, i, j;
    for (i = 0; i < debris.length; i++) {
      var d = debris[i];
      [0.15, 0.5, 0.85].forEach(function (f) {
        var dx = d.x + d.dx * 4 * d.s * f - px, dz = d.z + d.dz * 4 * d.s * f - pz, dist = Math.hypot(dx, dz);
        if (dist < 3 && dist < bd) { bd = dist; best = { kind: 'trunk', d: d, left: 3 - d.hits }; }
      });
    }
    if (best) return best;
    var cx = Math.floor(px / 4), cz = Math.floor(pz / 4);
    for (i = cx - 1; i <= cx + 1; i++) {
      for (var k = cz - 1; k <= cz + 1; k++) {
        var a = treeGrid[i + ',' + k];
        if (!a) continue;
        for (j = 0; j < a.length; j += 5) {
          var ex = a[j] - px, ez = a[j + 1] - pz, dd = Math.hypot(ex, ez);
          if (dd < 3.4 && dd > 0.01 && (ex * fx + ez * fz) / dd > 0.45 && dd < bd) {
            bd = dd;
            var key = a[j + 3] + ',' + a[j + 4];
            best = { kind: 'tree', key: key, x: a[j], z: a[j + 1], s: a[j + 2], left: 5 - (hits[key] || 0) };
          }
        }
      }
    }
    return best;
  }

  function hit(t, px, pz) {
    if (t.kind === 'tree') {
      var n = hits[t.key] = (hits[t.key] || 0) + 1;
      if (n >= 5) { fell(t, px, pz); return 0; }
      return 5 - n;
    }
    t.d.hits++;
    if (t.d.hits >= 3) { cut(t.d); return 0; }
    return 3 - t.d.hits;
  }
  function remoteHit(key) {
    if (!key || chopped[key]) return;
    hits[key] = (hits[key] || 0) + 1;
  }
  function remoteFell(key, x, z, s, px, pz) {
    if (!key || chopped[key]) return;
    if (!on) { chopped[key] = true; return; }
    fell({ key: key, x: x, z: z, s: s || 1 }, px !== undefined ? px : x + 1, pz !== undefined ? pz : z);
  }

  function animate(px, pz, dt) {
    var i, picks = 0;
    for (i = falling.length - 1; i >= 0; i--) {
      var f = falling[i], u;
      f.t += dt; u = Math.min(1, f.t / 1.6);
      tip(f.g, f.dx, f.dz, Math.PI / 2 * u * u);
      if (u >= 1) {
        f.g.remove(f.lf);
        f.g.position.y = height(f.x, f.z) + 0.3 * f.s;
        debris.push({ g: f.g, x: f.x, z: f.z, dx: f.dx, dz: f.dz, s: f.s, hits: 0, sol: trunkBoxes(f) });
        falling.splice(i, 1);
      }
    }
    for (i = logs.length - 1; i >= 0; i--) {
      var u2 = logs[i].userData;
      if (Math.hypot(u2.x - px, u2.z - pz) < 1.8) { dgroup.remove(logs[i]); logs.splice(i, 1); picks++; }
    }
    return picks;
  }

  // ---------- Mulut gua tambang di dinding tebing ----------
  var mine = null;
  function buildMine() {
    if (mine) return;
    mine = new THREE.Group();
    var rock = new THREE.MeshLambertMaterial({ color: 0x6f7378 }), rock2 = new THREE.MeshLambertMaterial({ color: 0x5a5e63 }),
        wood = new THREE.MeshLambertMaterial({ color: 0x6b4a2b }), steel = new THREE.MeshLambertMaterial({ color: 0x44484d }),
        dark = new THREE.MeshBasicMaterial({ color: 0x020202, side: THREE.BackSide }),
        lamp = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    function box(w, h, l, mat, x, y, z) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat);
      b.position.set(x, y, z); mine.add(b); return b;
    }
    box(5, 16, 8, rock, -6.5, 5, -4); box(5, 16, 8, rock, 6.5, 5, -4);
    box(18, 7.5, 8, rock2, 0, 9.25, -4);
    box(0.6, 5.2, 0.6, wood, -3.6, 2.6, -0.4); box(0.6, 5.2, 0.6, wood, 3.6, 2.6, -0.4); box(7.8, 0.6, 0.7, wood, 0, 5.2, -0.4);
    [-4.5, 4.5].forEach(function (x) {
      var l = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 6), lamp); l.position.set(x, 4.8, 0.2); mine.add(l);
    });
    box(0.15, 0.15, 16, steel, -0.9, 0.1, 8); box(0.15, 0.15, 16, steel, 0.9, 0.1, 8);
    for (var i = 0; i < 7; i++) box(2.4, 0.1, 0.35, wood, 0, 0.05, 1 + i * 2.2);
    mine.position.set(MX, height(MX, MINE_Z) - 0.3, MINE_Z);
  }


  // ---------- Set Dressing ringan (InstancedMesh: peti, drum, batu, lentera) ----------
  var propsG = null, propBoxes = [];
  function addPropBox(x0, y0, z0, x1, y1, z1) {
    if (window.Places && Places.addBox) propBoxes.push(Places.addBox(x0, y0, z0, x1, y1, z1));
  }
  function clearPropBoxes() {
    if (window.Places && Places.removeBox) propBoxes.forEach(function (b) { Places.removeBox(b); });
    propBoxes = [];
  }
  function buildSetDressing() {
    if (propsG) return;
    propsG = new THREE.Group();
    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
        pos = new THREE.Vector3(), sc = new THREE.Vector3();

    var crateGeo = new THREE.BoxGeometry(0.95, 0.85, 0.95);
    var barrelGeo = new THREE.CylinderGeometry(0.38, 0.4, 1.05, 8);
    var rockGeo = new THREE.DodecahedronGeometry(0.7, 0);
    var postGeo = new THREE.CylinderGeometry(0.07, 0.09, 2.35, 6);
    var bulbGeo = new THREE.BoxGeometry(0.26, 0.34, 0.26);

    var crateMat = new THREE.MeshLambertMaterial({ color: 0x8f6239 });
    var barrelMat = new THREE.MeshLambertMaterial({ color: 0x5c6368 });
    var rockMat = new THREE.MeshLambertMaterial({ color: 0x777b76 });
    var postMat = new THREE.MeshLambertMaterial({ color: 0x5a3e25 });
    var bulbMat = new THREE.MeshBasicMaterial({ color: 0xffcf70 });

    // Titik-titik aman di pinggir area (tidak menghalangi jalur jalan/pintu)
    var crates = [
      // Sekitar dermaga pantai
      [AT.dock.x - 5.2, AT.dock.z + 2.2, 0.3, 1],
      [AT.dock.x - 6.1, AT.dock.z + 2.9, -0.2, 0.9],
      [AT.dock.x + 5.2, AT.dock.z + 1.8, 0.5, 1.05],
      [AT.dock.x + 5.6, AT.dock.z + 2.9, 0.1, 0.85],
      // Samping rumah awal
      [AT.house.x - 10.5, AT.house.z + 5.5, 0.2, 1],
      [AT.house.x - 11.4, AT.house.z + 4.5, -0.4, 0.88],
      [AT.house.x + 10.2, AT.house.z + 6.2, 0.6, 1.05],
      // Pinggir jalan kampung
      [AT.village.x - 18, AT.village.z + 48, 0.3, 1.1],
      [AT.village.x - 17, AT.village.z + 49, -0.2, 0.9],
      [AT.village.x + 22, AT.village.z + 36, 0.7, 1.0],
      [AT.village.x - 24, AT.village.z - 12, 0.4, 1.05],
      // Area tambang
      [MX - 8.5, MINE_Z + 11, 0.25, 1.1],
      [MX + 8.8, MINE_Z + 12, -0.35, 1.0]
    ];

    var barrels = [
      [AT.dock.x - 4.4, AT.dock.z + 3.4, 1],
      [AT.dock.x - 5.3, AT.dock.z + 4.0, 0.92],
      [AT.dock.x + 4.8, AT.dock.z + 3.2, 1.05],
      [AT.house.x - 9.8, AT.house.z + 6.8, 1],
      [AT.house.x + 11.1, AT.house.z + 5.2, 0.95],
      [AT.village.x - 16.5, AT.village.z + 47.2, 1],
      [AT.village.x + 23.2, AT.village.z + 35.1, 1.02],
      [AT.village.x + 23.8, AT.village.z + 36.2, 0.94],
      [MX - 9.6, MINE_Z + 12.2, 1.05],
      [MX + 7.6, MINE_Z + 13.0, 1]
    ];

    var lanterns = [
      [AT.dock.x - 2.6, AT.dock.z + 0.8],
      [AT.dock.x + 2.6, AT.dock.z + 0.8],
      [AT.house.x - 6.8, AT.house.z + 10.5],
      [AT.house.x + 6.8, AT.house.z + 10.5],
      [AT.village.x - 8, AT.village.z + 58],
      [AT.village.x + 8, AT.village.z + 58]
    ];

    var rocks = [];
    var hubs = [
      [AT.dock.x, AT.dock.z + 4, 16, 14],
      [AT.house.x, AT.house.z, 26, 14],
      [AT.village.x, AT.village.z + 42, 42, 18],
      [MX, MINE_Z + 18, 26, 12]
    ];
    for (var hi = 0; hi < hubs.length; hi++) {
      var hb = hubs[hi];
      for (var ri = 0; ri < hb[3]; ri++) {
        var ang = hh(hi, ri, 91) * 6.283;
        var dist = hb[2] * (0.48 + hh(hi, ri, 92) * 0.65);
        var rx = hb[0] + Math.cos(ang) * dist;
        var rz = hb[1] + Math.sin(ang) * dist;
        var rh = height(rx, rz);
        if (rh < 0.25) continue;
        rocks.push([rx, rz, 0.45 + hh(hi, ri, 93) * 0.85, hh(hi, ri, 94) * 6.283]);
      }
    }

    var crateIM = new THREE.InstancedMesh(crateGeo, crateMat, crates.length);
    for (var i = 0; i < crates.length; i++) {
      var c = crates[i], cs = c[3], ch = height(c[0], c[1]);
      pos.set(c[0], ch + 0.425 * cs, c[1]);
      sc.set(cs, cs, cs);
      q.setFromEuler(e.set(0, c[2], 0));
      m.compose(pos, q, sc);
      crateIM.setMatrixAt(i, m);
      var hr = 0.48 * cs;
      addPropBox(c[0] - hr, ch, c[1] - hr, c[0] + hr, ch + 0.85 * cs, c[1] + hr);
    }

    var barrelIM = new THREE.InstancedMesh(barrelGeo, barrelMat, barrels.length);
    for (var bi = 0; bi < barrels.length; bi++) {
      var b = barrels[bi], bs = b[2], bh = height(b[0], b[1]);
      pos.set(b[0], bh + 0.525 * bs, b[1]);
      sc.set(bs, bs, bs);
      q.setFromEuler(e.set(0, bi * 1.1, 0));
      m.compose(pos, q, sc);
      barrelIM.setMatrixAt(bi, m);
      var br = 0.40 * bs;
      addPropBox(b[0] - br, bh, b[1] - br, b[0] + br, bh + 1.05 * bs, b[1] + br);
    }

    var rockIM = new THREE.InstancedMesh(rockGeo, rockMat, Math.max(1, rocks.length));
    for (var rk = 0; rk < rocks.length; rk++) {
      var r = rocks[rk], rs = r[2], rh2 = height(r[0], r[1]);
      pos.set(r[0], rh2 + rs * 0.16 - 0.12, r[1]);
      sc.set(rs * 1.15, rs * 0.62, rs * 1.0);
      q.setFromEuler(e.set(0.15, r[3], 0.1));
      m.compose(pos, q, sc);
      rockIM.setMatrixAt(rk, m);
      var rr = 0.56 * rs;
      addPropBox(r[0] - rr, rh2 - 0.1, r[1] - rr, r[0] + rr, rh2 + 0.55 * rs, r[1] + rr);
    }
    rockIM.count = rocks.length;

    var postIM = new THREE.InstancedMesh(postGeo, postMat, lanterns.length);
    var bulbIM = new THREE.InstancedMesh(bulbGeo, bulbMat, lanterns.length);
    for (var li = 0; li < lanterns.length; li++) {
      var lp = lanterns[li], lh = height(lp[0], lp[1]);
      pos.set(lp[0], lh + 1.15, lp[1]);
      sc.set(1, 1, 1);
      q.setFromEuler(e.set(0, 0, 0));
      m.compose(pos, q, sc);
      postIM.setMatrixAt(li, m);
      pos.set(lp[0], lh + 2.38, lp[1]);
      m.compose(pos, q, sc);
      bulbIM.setMatrixAt(li, m);
      addPropBox(lp[0] - 0.14, lh, lp[1] - 0.14, lp[0] + 0.14, lh + 2.4, lp[1] + 0.14);
    }

    crateIM.castShadow = crateIM.receiveShadow = ULT();
    barrelIM.castShadow = barrelIM.receiveShadow = ULT();
    rockIM.receiveShadow = ULT();
    postIM.castShadow = postIM.receiveShadow = ULT();
    propsG.add(crateIM, barrelIM, rockIM, postIM, bulbIM);
  }

  function enable(px, pz) {
    var baseCfg = CFG[Settings.data.quality];
    var mp = !!(window.Net && Net.active());
    // Saat mabar, jarak & kepadatan pohon diseragamkan agar posisi kayu/pohon 100% identik di semua HP
    cfg = mp ? { rc: baseCfg.rc, tr: 200, tsp: 7 } : baseCfg;
    on = true;
    W.height = height; W.collide = collide;
    W.setMenuVisible(false);
    W.setFar(cfg.rc * CS * 0.8);
    var tg = new THREE.CylinderGeometry(0.25, 0.35, 2, 5); tg.translate(0, 1, 0);
    var lg = new THREE.ConeGeometry(1.6, 4.5, 6); lg.translate(0, 4.2, 0);
    var cap = Math.pow(2 * Math.floor(cfg.tr / cfg.tsp) + 1, 2);
    trunks = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ color: 0x6b4a2b }), cap);
    leaves = new THREE.InstancedMesh(lg, new THREE.MeshLambertMaterial({ color: 0x2f6b2a }), cap);
    trunks.frustumCulled = leaves.frustumCulled = false;
    buildMine();
    buildSetDressing();
    trunks.castShadow = leaves.castShadow = trunks.receiveShadow = leaves.receiveShadow = ULT();
    mine.traverse(shade);
    W.scene.add(trunks, leaves, dgroup, mine, propsG);
    if (window.Places) { Places.add(W.scene); Places.shadows(ULT()); }
    updateTiles(px, pz, true);
    updateTrees(px, pz, true);
  }

  function disable() {
    if (!on) return;
    on = false;
    for (var key in tiles) { W.scene.remove(tiles[key].m); tiles[key].m.geometry.dispose(); }
    tiles = {}; treeGrid = {}; tjob = null;
    W.scene.remove(trunks, leaves, dgroup, mine);
    if (propsG) { W.scene.remove(propsG); clearPropBoxes(); propsG = null; }
    if (window.Places) Places.remove(W.scene); trunks.geometry.dispose(); leaves.geometry.dispose();
    W.height = smallH; W.collide = smallC;
    W.setFar(0); W.setMenuVisible(true);
  }

  function update(px, pz, dt) {
    if (!on) return 0;
    updateTiles(px, pz, false);
    if (tjob) stepTrees(1200); else if (Math.hypot(px - tcx, pz - tcz) > 8) updateTrees(px, pz, false);
    return animate(px, pz, dt);
  }

  function spawn() {
    var z = R * 1.05;
    while (z > 0 && height(0, z) < 1.3) z -= 2;
    return [0, z];
  }

  function warp(px, pz) { updateTiles(px, pz, true); updateTrees(px, pz, true); }

  // Penyimpanan progres: daftar pohon yang sudah ditebang
  function getChopped() { return Object.keys(chopped); }
  function setChopped(list) { chopped = {}; (list || []).forEach(function (k) { chopped[k] = true; }); }
  function clearWorld() {
    chopped = {}; hits = {};
    debris.forEach(dropBoxes);
    for (var i = dgroup.children.length - 1; i >= 0; i--) dgroup.remove(dgroup.children[i]);
    debris.length = 0; logs.length = 0; falling.length = 0;
  }

  window.Chunks = { remoteHit: remoteHit, remoteFell: remoteFell, getChopped: getChopped, setChopped: setChopped, clearWorld: clearWorld, R: R, warp: warp, plaza: noGrass, mine: { x: MX, z: MINE_Z }, at: AT, tp: TP, target: target, hit: hit, enable: enable, disable: disable, update: update, spawn: spawn, height: height, slope: slope };
})();