// Bangunan bergaya lapuk: rumah kakek + dermaga & perahu, kampung rumah panggung, kota.
// Dinding padat; lantai, tangga, dan dermaga bisa diinjak.
(function () {
  var W = window.World, A = window.Chunks.at, H;
  var solids = {}, CELL = 16, group = new THREE.Group(), built = false;

  function rngf(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function mk(draw) {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    draw(c.getContext('2d'));
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function rr(a, b) { return a + Math.random() * (b - a); }

  // ---------- Tekstur ----------
  function woodTex() {
    return mk(function (x) {
      x.fillStyle = '#cfc9bc'; x.fillRect(0, 0, 64, 64);
      for (var y = 0; y < 64; y += 8) {
        x.fillStyle = 'rgba(0,0,0,' + rr(0.05, 0.22) + ')'; x.fillRect(0, y, 64, 8);
        x.fillStyle = 'rgba(40,30,20,.45)'; x.fillRect(0, y, 64, 1);
      }
      for (var i = 0; i < 14; i++) { x.fillStyle = 'rgba(70,105,55,' + rr(0.25, 0.55) + ')'; x.fillRect(rr(8, 58), rr(34, 56), rr(3, 11), rr(2, 6)); }
      x.fillStyle = '#5a4634'; x.fillRect(16, 14, 32, 34);
      x.fillStyle = '#161c20'; x.fillRect(19, 17, 26, 28);
      x.strokeStyle = '#8b9aa0'; x.beginPath(); x.moveTo(19, 17); x.lineTo(32, 30); x.lineTo(45, 22); x.moveTo(32, 30); x.lineTo(30, 45); x.stroke();
      x.fillStyle = '#5a4634'; x.fillRect(31, 17, 2, 28);
    });
  }
  function roofTex() {
    return mk(function (x) {
      x.fillStyle = '#9a6048'; x.fillRect(0, 0, 64, 64);
      for (var i = 0; i < 64; i += 4) { x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(i, 0, 1, 64); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(i + 2, 0, 1, 64); }
      for (var k = 0; k < 22; k++) {
        x.fillStyle = ['rgba(180,104,58,.55)', 'rgba(109,106,102,.5)', 'rgba(70,105,55,.45)'][k % 3];
        x.fillRect(rr(0, 56), rr(0, 56), rr(4, 14), rr(4, 16));
      }
    });
  }
  function cityTex() {
    return mk(function (x) {
      x.fillStyle = '#d6d3ca'; x.fillRect(0, 0, 64, 64);
      for (var i = 0; i < 16; i++) { x.fillStyle = 'rgba(40,45,35,' + rr(0.08, 0.25) + ')'; x.fillRect(rr(0, 62), rr(0, 40), rr(1, 3), rr(14, 40)); }
      for (i = 0; i < 10; i++) { x.fillStyle = 'rgba(60,95,45,' + rr(0.3, 0.6) + ')'; x.fillRect(rr(0, 60), rr(6, 50), rr(2, 5), rr(8, 26)); }
      x.fillStyle = 'rgba(60,60,55,.5)'; x.fillRect(0, 46, 64, 3);
      [[8, 14], [36, 14]].forEach(function (p) {
        x.fillStyle = '#1a2126'; x.fillRect(p[0], p[1], 20, 28);
        x.fillStyle = 'rgba(80,110,70,.55)'; x.fillRect(p[0] + rr(0, 12), p[1] + rr(14, 22), rr(4, 10), rr(4, 10));
        x.fillStyle = '#39454d'; x.fillRect(p[0], p[1], 20, 2);
      });
    });
  }

  function reg(x0, y0, z0, x1, y1, z1, mode) {
    var s = { x0: x0, x1: x1, z0: z0, z1: z1, y0: y0, y1: y1, w: true };
    for (var i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (var k = Math.floor(z0 / CELL); k <= Math.floor(z1 / CELL); k++) (solids[i + ',' + k] = solids[i + ',' + k] || []).push(s);
    }
    return s;
  }
  function unreg(s) {
    if (!s) return;
    for (var i = Math.floor(s.x0 / CELL); i <= Math.floor(s.x1 / CELL); i++) {
      for (var k = Math.floor(s.z0 / CELL); k <= Math.floor(s.z1 / CELL); k++) {
        var arr = solids[i + ',' + k], j = arr ? arr.indexOf(s) : -1;
        if (j > -1) arr.splice(j, 1);
      }
    }
  }
  function flatTex() { return mk(function (x) { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 64); }); }

  // ---------- Pembangun geometri gabungan ----------
  function Builder(tex) { this.P = []; this.N = []; this.U = []; this.C = []; this.tex = tex; }
  Builder.prototype.quad = function (a, b, c, d, n, uw, vh, col) {
    var v = [a, b, c, a, c, d], uv = [[0, 0], [uw, 0], [uw, vh], [0, 0], [uw, vh], [0, vh]], i;
    var l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1;
    for (i = 0; i < 6; i++) {
      this.P.push(v[i][0], v[i][1], v[i][2]); this.N.push(n[0] / l, n[1] / l, n[2] / l);
      this.U.push(uv[i][0], uv[i][1]); this.C.push(col.r, col.g, col.b);
    }
  };
  Builder.prototype.tri = function (a, b, c, n, uvs, col) {
    var v = [a, b, c];
    for (var i = 0; i < 3; i++) {
      this.P.push(v[i][0], v[i][1], v[i][2]); this.N.push(n[0], n[1], n[2]);
      this.U.push(uvs[i][0], uvs[i][1]); this.C.push(col.r, col.g, col.b);
    }
  };
  // mode: 0 hiasan, 1 padat, 2 padat tapi bisa diinjak (lantai, tangga, dermaga)
  Builder.prototype.box = function (x0, y0, z0, x1, y1, z1, col, mode, win) {
    var c = new THREE.Color(col), ux, uz, vh;
    if (win === false) { ux = uz = vh = 0.03; } else { ux = (x1 - x0) / 4; uz = (z1 - z0) / 4; vh = Math.max(0.2, (y1 - y0) / 3); }
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], ux, vh, c);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], ux, vh, c);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], uz, vh, c);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], uz, vh, c);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], 0.03, 0.03, c);
    if (mode) reg(x0, y0, z0, x1, y1, z1, mode);
  };
  // Segitiga dibagi per petak 160 m supaya hanya bagian yang terlihat (dan yang jatuh bayangannya) yang digambar
  Builder.prototype.mesh = function (parent, basic) {
    var n = this.P.length / 3;
    if (!n) return;
    var B = {}, P = this.P, N = this.N, U = this.U, C = this.C, i, k, key, b;
    for (i = 0; i < n; i += 3) {
      var cx = (P[i * 3] + P[i * 3 + 3] + P[i * 3 + 6]) / 3, cz = (P[i * 3 + 2] + P[i * 3 + 5] + P[i * 3 + 8]) / 3;
      key = Math.floor(cx / 160) + ',' + Math.floor(cz / 160);
      b = B[key] || (B[key] = { P: [], N: [], U: [], C: [] });
      for (k = 0; k < 3; k++) {
        var v = i + k;
        b.P.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); b.N.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]);
        b.U.push(U[v * 2], U[v * 2 + 1]); b.C.push(C[v * 3], C[v * 3 + 1], C[v * 3 + 2]);
      }
    }
    var mt = basic ? new THREE.MeshBasicMaterial({ map: this.tex, vertexColors: true, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ map: this.tex, vertexColors: true, side: THREE.DoubleSide });
    Object.keys(B).forEach(function (kk) {
      var q = B[kk], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(q.P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(q.N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(q.U, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(q.C, 3));
      (parent || group).add(new THREE.Mesh(g, mt));
    });
  };

  var Wd, Rf, Ct, Fl, Bt, In, boat = null, pads = [], wheel = null, gond = [], rooms = [], batteryPos = null, forgeData = null, chestLid = null, gravePos = null;

  // ---------- Komponen ----------
  function wall(x0, z0, x1, z1, yb, yt, col, door, win) {
    var t = 0.15, a, b, m;
    if (z0 === z1) {
      a = Math.min(x0, x1); b = Math.max(x0, x1); m = (a + b) / 2;
      if (door) {
        Wd.box(a, yb, z0 - t, m - 0.75, yt, z0 + t, col, 1); Wd.box(m + 0.75, yb, z0 - t, b, yt, z0 + t, col, 1);
        Wd.box(m - 0.75, yb + 2.3, z0 - t, m + 0.75, yt, z0 + t, col, 1);
        return;
      }
      if (win && (b - a) >= 4.2) {
        var hw = 0.95, wb = yb + 1.0, wt = Math.min(yt - 0.35, yb + 2.25);
        Wd.box(a, yb, z0 - t, m - hw, yt, z0 + t, col, 1);
        Wd.box(m + hw, yb, z0 - t, b, yt, z0 + t, col, 1);
        Wd.box(m - hw, yb, z0 - t, m + hw, wb, z0 + t, col, 1);
        Wd.box(m - hw, wt, z0 - t, m + hw, yt, z0 + t, col, 1);
        // Kusen jendela & ambang kayu (padat)
        Wd.box(m - hw - 0.08, wb - 0.08, z0 - t - 0.08, m + hw + 0.08, wb + 0.04, z0 + t + 0.08, 0x5c4632, 1);
        Wd.box(m - hw - 0.05, wt - 0.04, z0 - t - 0.05, m + hw + 0.05, wt + 0.05, z0 + t + 0.05, 0x5c4632, 1);
        Wd.box(m - 0.04, wb, z0 - 0.04, m + 0.04, wt, z0 + 0.04, 0x4f3b28, 0);
        Wd.box(m - hw, (wb + wt) / 2 - 0.03, z0 - 0.04, m + hw, (wb + wt) / 2 + 0.03, z0 + 0.04, 0x4f3b28, 0);
        return;
      }
      Wd.box(a, yb, z0 - t, b, yt, z0 + t, col, 1);
    } else {
      a = Math.min(z0, z1); b = Math.max(z0, z1); m = (a + b) / 2;
      if (door) {
        Wd.box(x0 - t, yb, a, x0 + t, yt, m - 0.75, col, 1); Wd.box(x0 - t, yb, m + 0.75, x0 + t, yt, b, col, 1);
        Wd.box(x0 - t, yb + 2.3, m - 0.75, x0 + t, yt, m + 0.75, col, 1);
        return;
      }
      if (win && (b - a) >= 4.2) {
        var hw2 = 0.95, wb2 = yb + 1.0, wt2 = Math.min(yt - 0.35, yb + 2.25);
        Wd.box(x0 - t, yb, a, x0 + t, yt, m - hw2, col, 1);
        Wd.box(x0 - t, yb, m + hw2, x0 + t, yt, b, col, 1);
        Wd.box(x0 - t, yb, m - hw2, x0 + t, wb2, m + hw2, col, 1);
        Wd.box(x0 - t, wt2, m - hw2, x0 + t, yt, m + hw2, col, 1);
        Wd.box(x0 - t - 0.08, wb2 - 0.08, m - hw2 - 0.08, x0 + t + 0.08, wb2 + 0.04, m + hw2 + 0.08, 0x5c4632, 1);
        Wd.box(x0 - t - 0.05, wt2 - 0.04, m - hw2 - 0.05, x0 + t + 0.05, wt2 + 0.05, m + hw2 + 0.05, 0x5c4632, 1);
        Wd.box(x0 - 0.04, wb2, m - 0.04, x0 + 0.04, wt2, m + 0.04, 0x4f3b28, 0);
        Wd.box(x0 - 0.04, (wb2 + wt2) / 2 - 0.03, m - hw2, x0 + 0.04, (wb2 + wt2) / 2 + 0.03, m + hw2, 0x4f3b28, 0);
        return;
      }
      Wd.box(x0 - t, yb, a, x0 + t, yt, b, col, 1);
    }
  }

  // Atap pelana dari panel seng (sebagian bisa bolong) + segitiga kayu di ujung
  function gable(cx, cz, w, d, yE, rise, over, alongX, holes, rnd, wcol) {
    var L = alongX ? w : d, S = alongX ? d : w, a = L / 2 + over, s2 = S / 2 + over, yR = yE - rise * over / s2, nU = 4, nV = 2;
    for (var sg = -1; sg <= 1; sg += 2) {
      for (var i = 0; i < nU; i++) {
        for (var j = 0; j < nV; j++) {
          if (holes && rnd() < holes) continue;
          var t0 = -a + 2 * a * i / nU, t1 = -a + 2 * a * (i + 1) / nU, u0 = j / nV, u1 = (j + 1) / nV;
          var pt = function (t, u) {
            var ac = sg * s2 * (1 - u);
            return alongX ? [cx + t, yR + rise * u, cz + ac] : [cx + ac, yR + rise * u, cz + t];
          };
          var tint = new THREE.Color().setHSL(0.05, 0.2, rr(0.7, 0.95));
          Rf.quad(pt(t0, u0), pt(t1, u0), pt(t1, u1), pt(t0, u1), alongX ? [0, s2, sg * rise] : [sg * rise, s2, 0],
            (t1 - t0) / 1.2, Math.hypot(s2, rise) / nV / 2, tint);
        }
      }
    }
    var apex = yR + rise, c = new THREE.Color(wcol);
    [-1, 1].forEach(function (e) {
      var t = e * L / 2, h = S / 2;
      if (alongX) Wd.tri([cx + t, yE, cz - h], [cx + t, yE, cz + h], [cx + t, apex, cz], [e, 0, 0], [[0, 0], [h / 2, 0], [h / 4, rise / 3]], c);
      else Wd.tri([cx - h, yE, cz + t], [cx + h, yE, cz + t], [cx, apex, cz + t], [0, 0, e], [[0, 0], [h / 2, 0], [h / 4, rise / 3]], c);
    });
  }

  // Bingkai lokal rumah: u = sepanjang sisi pintu, v = ke luar dari dinding pintu
  function frame(side, cx, cz, w, d) {
    if (side === 's') return function (u, v) { return [cx + u, cz + d / 2 + v]; };
    if (side === 'n') return function (u, v) { return [cx - u, cz - d / 2 - v]; };
    if (side === 'e') return function (u, v) { return [cx + w / 2 + v, cz - u]; };
    return function (u, v) { return [cx - w / 2 - v, cz + u]; };
  }
  function lbox(f, u0, v0, u1, v1, y0, y1, col, mode, win, B) {
    var a = f(u0, v0), b = f(u1, v1);
    (B || Wd).box(Math.min(a[0], b[0]), y0, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y1, Math.max(a[1], b[1]), col, mode, win);
  }
  function rail(f, u0, v0, u1, v1, yF) {
    var c = 0x6b5a46, lo = Math.min, hi = Math.max;
    lbox(f, u0 - 0.06, v0 - 0.06, u0 + 0.06, v0 + 0.06, yF, yF + 1.05, c, 1, false);
    lbox(f, u1 - 0.06, v1 - 0.06, u1 + 0.06, v1 + 0.06, yF, yF + 1.05, c, 1, false);
    lbox(f, lo(u0, u1) - 0.04, lo(v0, v1) - 0.04, hi(u0, u1) + 0.04, hi(v0, v1) + 0.04, yF + 0.92, yF + 1.0, c, 1, false);
    lbox(f, lo(u0, u1) - 0.03, lo(v0, v1) - 0.03, hi(u0, u1) + 0.03, hi(v0, v1) + 0.03, yF + 0.45, yF + 0.5, c, 1, false);
  }

  // Detail rumah: pintu terbuka, cerobong, terpal, tanaman merambat, kayu bakar, peti, perabot
  function details(o, r, f, rnd, pw, pd, yT, rise, alongX) {
    var cx = o.cx, cz = o.cz, w = o.w, d = o.d, yF = r.yF, x0 = r.x0, x1 = r.x1, z0 = r.z0, z1 = r.z1, g = r.g, i, l, m;
    var pa = f(-pw / 2 - 1, -0.5), pb = f(pw / 2 + 1, pd + 4);
    pads.push([x0 - 0.8, z0 - 0.8, x1 + 0.8, z1 + 0.8], [Math.min(pa[0], pb[0]), Math.min(pa[1], pb[1]), Math.max(pa[0], pb[0]), Math.max(pa[1], pb[1])]);
    lbox(f, 0.72, -1.0, 0.8, -0.2, yF, yF + 2.2, 0x7a6850, 0, false);
    var chx = alongX ? cx + w * 0.25 : cx, chz = alongX ? cz : cz + d * 0.25;
    Fl.box(chx - 0.4, yT, chz - 0.4, chx + 0.4, yT + rise + 0.9, chz + 0.4, 0x8a7a70, 0);
    if (rnd() < 0.7) {
      var L = alongX ? w : d, S = alongX ? d : w, s2 = S / 2 + 0.6, yR = yT - rise * 0.6 / s2, sg = rnd() < 0.5 ? -1 : 1, tt = (rnd() - 0.5) * L * 0.4;
      var P = function (t, u) { var ac = sg * s2 * (1 - u); return alongX ? [cx + t, yR + rise * u + 0.07, cz + ac] : [cx + ac, yR + rise * u + 0.07, cz + t]; };
      Fl.quad(P(tt - 1.4, 0.15), P(tt + 1.4, 0.15), P(tt + 1.4, 0.75), P(tt - 1.4, 0.75), alongX ? [0, s2, sg * rise] : [sg * rise, s2, 0], 1, 1,
        new THREE.Color(rnd() < 0.6 ? 0x3f6f91 : 0x6a7d4a));
    }
    var gr = [0x4c7a3a, 0x5d8a43, 0x3f6a33];
    for (i = 0; i < 7; i++) {
      var hh = 1.2 + rnd() * 1.6, c = gr[i % 3], wd = 0.2 + rnd() * 0.3, k = Math.floor(rnd() * 4), x, z;
      if (k < 2) { x = x0 + 0.5 + rnd() * (w - 1); if (k === 0) Fl.box(x, yT - hh, z0 - 0.23, x + wd, yT, z0 - 0.15, c, 0); else Fl.box(x, yT - hh, z1 + 0.15, x + wd, yT, z1 + 0.23, c, 0); }
      else { z = z0 + 0.5 + rnd() * (d - 1); if (k === 2) Fl.box(x0 - 0.23, yT - hh, z, x0 - 0.15, yT, z + wd, c, 0); else Fl.box(x1 + 0.15, yT - hh, z, x1 + 0.23, yT, z + wd, c, 0); }
    }
    var fb = frame({ s: 'n', n: 's', e: 'w', w: 'e' }[o.door], cx, cz, w, d);
    for (l = 0; l < 3; l++) lbox(fb, -2.6 + l * 0.25, 0.3, -0.4 - l * 0.25, 0.85, g + l * 0.28, g + (l + 1) * 0.28, 0x6b4a2b, 0, false, Fl);
    lbox(fb, 1.0, 0.3, 1.8, 1.1, g, g + 0.8, 0x7a6850, 1, false);
    if (o.furn) {
      Wd.box(x0 + 0.3, yF, z0 + 0.3, x0 + 1.4, yF + 0.5, z0 + 2.4, 0x9b5a4a, 1, false);
      Wd.box(cx + w * 0.2, yF, cz - d * 0.25, cx + w * 0.2 + 1.2, yF + 0.8, cz - d * 0.25 + 0.8, 0x6b4a2b, 1, false);
      Fl.box(x1 - 1.8, yF + 0.01, z0 + 0.6, x1 - 0.5, yF + 0.04, z0 + 2.2, 0x7a3b2e, 0);
    }
  }

  // Rumah kayu lapuk: lantai terangkat (panggung), beranda bertangga, atap pelana
  function cabin(o) {
    var cx = o.cx, cz = o.cz, w = o.w, d = o.d, h = o.h, lift = o.lift, g = H(cx, cz), yF = g + lift, yT = yF + h,
        x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, wc = o.wall, side = o.door, rnd = o.rnd, i;
    Wd.box(x0 - 0.05, yF - 0.15, z0 - 0.05, x1 + 0.05, yF, z1 + 0.05, 0xb9ab92, 2, false);
    var hw = !!o.windows;
    wall(x0, z0, x1, z0, yF - 0.05, yT, wc, side === 'n', hw && side !== 'n'); wall(x0, z1, x1, z1, yF - 0.05, yT, wc, side === 's', hw && side !== 's');
    wall(x0, z0, x0, z1, yF - 0.05, yT, wc, side === 'w', hw && side !== 'w'); wall(x1, z0, x1, z1, yF - 0.05, yT, wc, side === 'e', hw && side !== 'e');
    var alongX = w >= d, rise = Math.min(w, d) * 0.42;
    gable(cx, cz, w, d, yT, rise, 0.6, alongX, o.holes, rnd, wc);
    if (lift > 0.4) {
      [[x0 + 0.3, z0 + 0.3], [x1 - 0.3, z0 + 0.3], [x0 + 0.3, z1 - 0.3], [x1 - 0.3, z1 - 0.3], [cx, z0 + 0.3], [cx, z1 - 0.3]].forEach(function (q) {
        Wd.box(q[0] - 0.12, g - 0.4, q[1] - 0.12, q[0] + 0.12, yF - 0.15, q[1] + 0.12, 0x5b4a38, 1, false);
      });
    }
    var f = frame(side, cx, cz, w, d), len = (side === 's' || side === 'n') ? w : d, pw = Math.min(4, len * 0.4), pd = 2.0;
    lbox(f, -pw / 2, 0, pw / 2, pd, yF - 0.15, yF, 0xa89a82, 2, false);
    var A0 = f(-pw / 2 - 0.3, -0.1), B0 = f(pw / 2 + 0.3, -0.1), C0 = f(pw / 2 + 0.3, pd + 0.4), D0 = f(-pw / 2 - 0.3, pd + 0.4),
        yTop = yT - 0.25, yLow = yF + 2.45, o2 = f(0, 1), o1 = f(0, 0);
    Rf.quad([A0[0], yTop, A0[1]], [B0[0], yTop, B0[1]], [C0[0], yLow, C0[1]], [D0[0], yLow, D0[1]],
      [(o2[0] - o1[0]) * 0.4, 1, (o2[1] - o1[1]) * 0.4], pw / 1.2, 1.5, new THREE.Color(0xd8c8bc));
    [-1, 1].forEach(function (sg) { lbox(f, sg * (pw / 2 - 0.1) - 0.1, pd - 0.15, sg * (pw / 2 - 0.1) + 0.1, pd + 0.05, yF, yLow + 0.1, 0x5b4a38, 1, false); });
    rail(f, -pw / 2, 0.2, -pw / 2, pd, yF); rail(f, pw / 2, 0.2, pw / 2, pd, yF);
    if (lift > 0.2) {
      rail(f, -pw / 2, pd, -0.75, pd, yF); rail(f, 0.75, pd, pw / 2, pd, yF);
      var n = Math.max(1, Math.ceil(lift / 0.28)), rs = lift / (n + 1);
      for (i = 0; i < n; i++) lbox(f, -0.7, pd + i * 0.35, 0.7, pd + (i + 1) * 0.35, g - 0.3, yF - (i + 1) * rs, 0x9a8c74, 2, false);
    } else {
      rail(f, -pw / 2, pd, -0.75, pd, yF); rail(f, 0.75, pd, pw / 2, pd, yF);
    }
    var res = { g: g, yF: yF, x0: x0, x1: x1, z0: z0, z1: z1 };
    details(o, res, f, rnd, pw, pd, yT, rise, alongX);
    return res;
  }

  function fence(x0, z0, x1, z1, g) {
    var horiz = z0 === z1, len = horiz ? Math.abs(x1 - x0) : Math.abs(z1 - z0), n = Math.max(1, Math.round(len / 1.6)), c = 0x6e5f4c;
    for (var i = 0; i <= n; i++) {
      var x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, y = H(x, z);
      Wd.box(x - 0.07, y - 0.1, z - 0.07, x + 0.07, y + 1.05 - (i % 3 === 1 ? 0.25 : 0), z + 0.07, c, 1, false);
    }
    var ya = H((x0 + x1) / 2, (z0 + z1) / 2);
    if (horiz) { Wd.box(Math.min(x0, x1), ya + 0.35, z0 - 0.03, Math.max(x0, x1), ya + 0.42, z0 + 0.03, c, 1, false); Wd.box(Math.min(x0, x1), ya + 0.8, z0 - 0.03, Math.max(x0, x1), ya + 0.87, z0 + 0.03, c, 1, false); }
    else { Wd.box(x0 - 0.03, ya + 0.35, Math.min(z0, z1), x0 + 0.03, ya + 0.42, Math.max(z0, z1), c, 1, false); Wd.box(x0 - 0.03, ya + 0.8, Math.min(z0, z1), x0 + 0.03, ya + 0.87, Math.max(z0, z1), c, 1, false); }
  }
  function barrel(x, z) { var g = H(x, z); Wd.box(x - 0.35, g, z - 0.35, x + 0.35, g + 0.9, z + 0.35, 0x5b4a38, 1, false); }
  function puddle(x, z, w, d) { var g = H(x, z); Wd.box(x - w / 2, g + 0.01, z - d / 2, x + w / 2, g + 0.04, z + d / 2, 0x33424a, 0, false); }
  function planks(x, z, n, rnd) {
    for (var i = 0; i < n; i++) {
      var px = x + (rnd() - 0.5) * 6, pz = z + (rnd() - 0.5) * 6, l = 1.2 + rnd() * 1.4, g = H(px, pz);
      if (rnd() < 0.5) Wd.box(px, g, pz, px + l, g + 0.06, pz + 0.2, 0x7a6850, 0, false); else Wd.box(px, g, pz, px + 0.2, g + 0.06, pz + l, 0x7a6850, 0, false);
    }
  }

  function lamp(x, z) {
    var g = H(x, z);
    Wd.box(x - 0.08, g, z - 0.08, x + 0.08, g + 5.2, z + 0.08, 0x4a3d30, 1, false);
    Wd.box(x - 0.06, g + 5.0, z - 0.9, x + 0.06, g + 5.1, z, 0x4a3d30, 0, false);
    Fl.box(x - 0.2, g + 4.85, z - 1.0, x + 0.2, g + 5.0, z - 0.6, 0xffe2a0, 0);
  }

  // ---------- Rumah kakek + dermaga & perahu ----------
  function grandpa() {
    var a = A.house, rnd = rngf(5);
    var r = cabin({ cx: a.x, cz: a.z, w: 12, d: 9, h: 3.0, lift: 0.35, door: 's', wall: 0xd8d0be, holes: 0.3, rnd: rnd, furn: false, windows: true });
    var yF = r.yF, x = a.x, z = a.z;
    Wd.box(x - 5.5, yF, z - 4.0, x - 4.3, yF + 0.5, z - 1.8, 0x9b5a4a, 1, false);
    Wd.box(x - 1.0, yF, z - 0.6, x + 1.0, yF + 0.8, z + 0.6, 0x6b4a2b, 1, false);
    [[-1.7, 0], [1.7, 0], [0, -1.4]].forEach(function (o) { Wd.box(x + o[0] - 0.25, yF, z + o[1] - 0.25, x + o[0] + 0.25, yF + 0.5, z + o[1] + 0.25, 0x5b4a38, 1, false); });
    Wd.box(x + 4.2, yF, z - 4.0, x + 5.4, yF + 1.1, z - 2.9, 0x555a60, 1, false);
    Fl.box(x + 4.7, yF + 1.1, z - 3.6, x + 4.9, yF + 3.9 + 0.8 + 1.4, z - 3.4, 0x444a50, 0);
    Wd.box(x - 5.9, yF, z + 0.5, x - 5.6, yF + 2.2, z + 3.5, 0x6b4a2b, 1, false);
    Fl.box(x - 3.0, yF + 0.01, z + 1.0, x - 0.5, yF + 0.04, z + 3.0, 0x7a3b2e, 0);
    Wd.box(x + 2.5, yF, z + 2.5, x + 3.2, yF + 0.45, z + 3.2, 0x4a5a66, 1, false);
    // --- Set Dressing Rumah Terbengkalai + Natural Window Light ---
    // Bantal kusut di atas kasur (menapak di yF + 0.5)
    Wd.box(x - 5.38, yF + 0.5, z - 3.92, x - 4.42, yF + 0.68, z - 3.35, 0xc7bfb0, 0, false);
    // Selimut tipis kusut di kasur
    Fl.box(x - 5.45, yF + 0.5, z - 3.1, x - 4.35, yF + 0.58, z - 1.85, 0x6b4740, 0);
    // Barang di atas meja tengah (menapak pas di yF + 0.8)
    Wd.box(x - 0.62, yF + 0.8, z - 0.25, x - 0.22, yF + 0.86, z + 0.12, 0x6e4f38, 0, false); // buku tua
    Wd.box(x + 0.18, yF + 0.8, z - 0.22, x + 0.34, yF + 0.98, z - 0.06, 0xc9c4b8, 0, false); // cangkir
    Wd.box(x + 0.45, yF + 0.8, z - 0.32, x + 0.63, yF + 1.06, z - 0.14, 0xd4cbb8, 0, false); // toples 1
    Fl.box(x + 0.44, yF + 1.06, z - 0.33, x + 0.64, yF + 1.11, z - 0.13, 0x8d352a, 0);       // tutup merah 1
    Wd.box(x + 0.68, yF + 0.8, z - 0.05, x + 0.84, yF + 0.98, z + 0.11, 0xb8c0b4, 0, false); // toples 2
    Fl.box(x + 0.67, yF + 0.98, z - 0.06, x + 0.85, yF + 1.03, z + 0.12, 0x8d352a, 0);       // tutup merah 2
    // Jam dinding & lukisan tua miring di dinding belakang
    var wallPic = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.82, 0.06), new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.85 }));
    wallPic.position.set(x - 2.6, yF + 1.95, z - 4.3);
    wallPic.rotation.z = -0.14;
    var picInner = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.07), new THREE.MeshStandardMaterial({ color: 0x6f7f78, roughness: 0.7 }));
    picInner.position.set(x - 2.6, yF + 1.95, z - 4.29);
    picInner.rotation.z = -0.14;
    var clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0xd8d0be, roughness: 0.75 }));
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(x + 2.4, yF + 2.15, z - 4.3);
    // Lampu gantung tua di tengah plafon
    var cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 6), new THREE.MeshStandardMaterial({ color: 0x2b2926, roughness: 0.9 }));
    cord.position.set(x, yF + 2.58, z);
    var shadeL = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.24, 10, 1, true), new THREE.MeshStandardMaterial({ color: 0x5e4a38, roughness: 0.7, side: THREE.DoubleSide }));
    shadeL.position.set(x, yF + 2.16, z);
    var bulbL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe09c }));
    bulbL.position.set(x, yF + 2.08, z);
    // Tirai kain lapuk di sisi jendela barat & timur
    Fl.box(x - 5.83, yF + 0.92, z - 1.25, x - 5.75, yF + 2.25, z - 0.88, 0x7e6d5a, 0);
    Fl.box(x + 5.75, yF + 0.92, z + 0.88, x + 5.83, yF + 2.25, z + 1.25, 0x7e6d5a, 0);
    // Papan kayu miring ala rumah terbengkalai di jendela belakang & barat
    var boardMat = new THREE.MeshStandardMaterial({ color: 0x6b533b, roughness: 0.92 });
    var b1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.06), boardMat);
    b1.position.set(x, yF + 1.85, z - 4.35); b1.rotation.z = 0.16;
    var b2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 2.05), boardMat);
    b2.position.set(x - 5.85, yF + 1.48, z); b2.rotation.x = -0.18;
    // Cahaya matahari masuk miring dari jendela barat & timur (Volumetric Window Light - transparan non-padat)
    var beamMat = new THREE.MeshBasicMaterial({
      color: 0xffebb8, transparent: true, opacity: 0.14,
      depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
    });
    beamMat.userData._pbrUpgraded = true;
    var beamW = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.9), beamMat);
    beamW.position.set(x - 4.1, yF + 1.25, z);
    beamW.rotation.set(-0.22, 0.25, -0.58);
    beamW.userData._isFX = true;
    var beamW2 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.7), beamMat);
    beamW2.position.set(x - 3.6, yF + 0.85, z + 0.15);
    beamW2.rotation.set(0.32, 0.18, -0.68);
    beamW2.userData._isFX = true;
    var patchMat = new THREE.MeshBasicMaterial({
      color: 0xffe49e, transparent: true, opacity: 0.22,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    patchMat.userData._pbrUpgraded = true;
    var sunPatch = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.75), patchMat);
    sunPatch.rotation.x = -Math.PI / 2;
    sunPatch.position.set(x - 3.4, yF + 0.025, z);
    sunPatch.userData._isFX = true;
    var sunPatchBack = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.45), patchMat);
    sunPatchBack.rotation.x = -Math.PI / 2;
    sunPatchBack.position.set(x, yF + 0.025, z - 2.65);
    sunPatchBack.userData._isFX = true;
    // Tambah semua mesh dekorasi interior ke group
    group.add(wallPic, picInner, clockFace, cord, shadeL, bulbL, b1, b2, beamW, beamW2, sunPatch, sunPatchBack);
    planks(x - 8, z + 6, 7, rnd); barrel(x + 8, z + 4.5); barrel(x + 8.9, z + 5.5);
    // perahu terbalik di pasir
    var bx = x + 11, bz = z + 11, gh = H(bx, bz);
    Wd.box(bx - 0.7, gh, bz - 1.7, bx + 0.7, gh + 0.55, bz + 1.7, 0x8a7a62, 1, false);
    Wd.box(bx - 0.06, gh + 0.55, bz - 1.9, bx + 0.06, gh + 0.7, bz + 1.9, 0x4a3d30, 0, false);
    pads.push([bx - 1.5, bz - 2.5, bx + 1.5, bz + 2.5]);
    // Kotak kuno / peti harta karun di belakang Kakek
    var cx0 = x + 3.5, cz0 = z - 2.6;
    Wd.box(cx0 - 0.55, yF, cz0 - 0.35, cx0 + 0.55, yF + 0.45, cz0 + 0.35, 0x5c3c22, 1, false);
    Fl.box(cx0 - 0.57, yF + 0.14, cz0 - 0.37, cx0 + 0.57, yF + 0.2, cz0 + 0.37, 0xb8943e, 0);
    var lidGrp = new THREE.Group();
    lidGrp.position.set(cx0, yF + 0.45, cz0 - 0.35);
    var lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 0.72), new THREE.MeshLambertMaterial({ color: 0x6e4828 }));
    lidMesh.position.set(0, 0.07, 0.35);
    var lockMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.06), new THREE.MeshLambertMaterial({ color: 0xd4af37 }));
    lockMesh.position.set(0, 0.02, 0.72);
    lidGrp.add(lidMesh, lockMesh);
    group.add(lidGrp);
    chestLid = lidGrp;
    lamp(x + 6.5, z + 7);
    // Tempat menempa beliung di belakang rumah Kakek
    var fx = x, fz = z - 8.2, fh = H(fx, fz);
    // 1. Tungku peleburan silinder realistis abu-abu (seperti furnace pelebur logam asli)
    var fgGrp = new THREE.Group();
    fgGrp.position.set(fx - 2.3, fh, fz);
    var mShell = new THREE.MeshLambertMaterial({ color: 0x6c7178 });
    var mBand = new THREE.MeshLambertMaterial({ color: 0x34383d });
    var mBrick = new THREE.MeshLambertMaterial({ color: 0x9b8970 });
    var mCru = new THREE.MeshLambertMaterial({ color: 0x26292e, side: THREE.DoubleSide });
    var mGlow = new THREE.MeshBasicMaterial({ color: 0xff5e12 });
    // Badan silinder luar abu-abu + undakan bawah
    var baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.94, 0.28, 20), mBand);
    baseCyl.position.y = 0.14; fgGrp.add(baseCyl);
    var bodyCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.84, 0.96, 20), mShell);
    bodyCyl.position.y = 0.72; fgGrp.add(bodyCyl);
    // Sabuk besi pengikat
    [0.42, 0.98].forEach(function (by) {
      var bnd = new THREE.Mesh(new THREE.TorusGeometry(0.81, 0.035, 8, 22), mBand);
      bnd.rotation.x = Math.PI / 2; bnd.position.y = by; fgGrp.add(bnd);
    });
    // Cincin bata tahan api di mulut atas + lubang bara
    var brickRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.15, 10, 22), mBrick);
    brickRing.rotation.x = Math.PI / 2; brickRing.position.y = 1.2; fgGrp.add(brickRing);
    var coalDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.08, 18), mGlow);
    coalDisc.position.y = 1.1; fgGrp.add(coalDisc);
    // Tabung kecil (crucible) di tengah tungku + 3 lengan penyangga besi
    var inCru = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.5, 16, 1, true), mCru);
    inCru.position.y = 1.24; fgGrp.add(inCru);
    var inCruRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 7, 16), mBand);
    inCruRim.rotation.x = Math.PI / 2; inCruRim.position.y = 1.49; fgGrp.add(inCruRim);
    for (var bi = 0; bi < 3; bi++) {
      var ba = (bi / 3) * Math.PI * 2;
      var arm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.07), mBand);
      arm.position.set(Math.cos(ba) * 0.48, 1.27, Math.sin(ba) * 0.48);
      arm.rotation.y = -ba; fgGrp.add(arm);
    }
    // Lubang angin/abu di bawah depan dengan bara menyala
    var ashArch = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.22, 10), mGlow);
    ashArch.rotation.x = Math.PI / 2; ashArch.position.set(0, 0.34, 0.78); fgGrp.add(ashArch);
    // Pipa cerobong besi samping belakang
    var pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.35, 12), mBand);
    pipe.position.set(-0.62, 1.32, -0.52); fgGrp.add(pipe);
    // Tutup tungku terbuka miring di belakang
    var lid = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.1, 18), mShell);
    lid.position.set(0, 1.88, -0.78); lid.rotation.x = 1.25; fgGrp.add(lid);
    var lidIn = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 16), mBrick);
    lidIn.position.set(0, 1.87, -0.72); lidIn.rotation.x = 1.25; fgGrp.add(lidIn);
    group.add(fgGrp);
    // 2. Meja cetakan / paron (tengah)
    Wd.box(fx - 0.75, fh, fz - 0.55, fx + 0.75, fh + 0.8, fz + 0.55, 0x6b4a2b, 1, false);
    Fl.box(fx - 0.55, fh + 0.8, fz - 0.35, fx + 0.55, fh + 0.95, fz + 0.35, 0x3a3f45, 0, false);
    Fl.box(fx - 0.35, fh + 0.95, fz - 0.12, fx + 0.35, fh + 0.99, fz + 0.12, 0x1e2226, 0);
    // 3. Bak air pendingin (kanan)
    Wd.box(fx + 1.7, fh, fz - 0.6, fx + 2.9, fh + 0.85, fz + 0.6, 0x6b4a2b, 1, false);
    Fl.box(fx + 1.82, fh + 0.65, fz - 0.48, fx + 2.78, fh + 0.78, fz + 0.48, 0x2aa6c9, 0);
    pads.push([fx - 3.6, fz - 2.2, fx + 3.6, fz + 2.2]);
    forgeData = { x: fx, y: fh, z: fz, furnace: { x: fx - 2.3, y: fh, z: fz }, mold: { x: fx, y: fh, z: fz }, water: { x: fx + 2.3, y: fh, z: fz } };
  }

  function dock() {
    var a = A.dock, DY = 1.55, x = a.x, z0 = a.z, len = a.len, i, rnd = rngf(9);
    for (i = 0; i < len / 0.4; i++) {
      var z = z0 + i * 0.4, sh = 0.78 + rnd() * 0.18;
      Wd.box(x - 1.2, DY - 0.12, z, x + 1.2, DY + (rnd() - 0.5) * 0.02, z + 0.4, new THREE.Color(0xc8b79c).multiplyScalar(sh).getHex(), 2, false);
    }
    Wd.box(x - 1.0, DY - 0.35, z0, x - 0.8, DY - 0.12, z0 + len, 0x5b4a38, 0, false);
    Wd.box(x + 0.8, DY - 0.35, z0, x + 1.0, DY - 0.12, z0 + len, 0x5b4a38, 0, false);
    for (i = 0; i <= len; i += 3) {
      [-1.05, 1.05].forEach(function (s) { Wd.box(x + s - 0.15, -4, z0 + i - 0.15, x + s + 0.15, DY + (i % 6 === 0 ? 0.6 : 0), z0 + i + 0.15, 0x4a3d30, 1, false); });
    }
    var ze = z0 + len;
    Wd.box(x + 0.9, DY, ze - 0.4, x + 1.1, DY + 2.3, ze - 0.2, 0x4a3d30, 1, false);
    Fl.box(x + 0.75, DY + 2.3, ze - 0.55, x + 1.25, DY + 2.6, ze - 0.05, 0xffe2a0, 0);
    Fl.box(x - 0.9, DY, ze - 5, x + 0.4, DY + 0.18, ze - 3.6, 0x6e7a62, 0);
    Wd.box(x - 0.9, DY, ze - 2.4, x - 0.15, DY + 0.75, ze - 1.65, 0x7a6850, 1, false);
    Wd.box(x - 0.8, DY + 0.75, ze - 2.3, x - 0.25, DY + 1.3, ze - 1.75, 0x6a5a46, 1, false);
    Fl.box(x - 0.7, DY, ze - 7, x - 0.3, DY + 0.35, ze - 6.6, 0x4a5a66, 0);
    // perahu kayu: mesh tersendiri supaya bisa bergoyang di air
    var bx = x + 2.9, bz = ze - 9 + 1.8, wh = 0xc9c2b4, br = 0x6b4a2b;
    Bt = new Builder(woodTex());
    Bt.box(-0.5, -0.2, -1.8, 0.5, -0.05, 1.8, br, 0, false);
    Bt.box(-0.68, -0.1, -1.3, -0.5, 0.55, 1.6, wh, 0, false); Bt.box(0.5, -0.1, -1.3, 0.68, 0.55, 1.6, wh, 0, false);
    Bt.box(-0.68, -0.1, 1.6, 0.68, 0.55, 1.8, wh, 0, false);
    Bt.box(-0.5, -0.1, -1.6, 0.5, 0.5, -1.3, wh, 0, false); Bt.box(-0.28, 0, -1.8, 0.28, 0.55, -1.6, wh, 0, false);
    [-0.6, 0.6].forEach(function (o) { Bt.box(-0.62, 0.25, o, 0.62, 0.34, o + 0.25, br, 0, false); });
    Bt.box(-0.04, 0.36, -1.0, 0.04, 0.42, 1.2, 0x8a6a45, 0, false);
    Bt.box(0.2, -0.05, 0.9, 0.55, 0.35, 1.25, 0x4a5a66, 0, false);
    Bt.box(-0.45, -0.05, -1.2, -0.15, 0.05, -0.9, 0xb9a77a, 0, false);
    var bg = new THREE.Group(); Bt.mesh(bg); bg.position.set(bx, 0, bz); group.add(bg);
    boat = { g: bg, x: bx, z: bz };
    reg(bx - 0.7, -0.2, bz - 1.8, bx + 0.7, 0.55, bz + 1.8, 1);
    Fl.box(x + 1.0, DY - 0.2, bz - 1.6, bx - 0.55, DY - 0.15, bz - 1.54, 0xb9a77a, 0);
  }

  // ---------- Kampung rumah panggung ----------
  function village() {
    var a = A.village, rnd = rngf(11), WALL = [0xd8d0be, 0xc7b79a, 0xbfc4b4, 0xd2c3a3, 0xb7a68a];
    [-45, -15, 15, 45].forEach(function (v) {
      [-60, -30, 0, 30, 60].forEach(function (u) {
        if (Math.abs(u) < 20 && Math.abs(v) < 20) return;
        var w = 9 + rnd() * 3, d = 7 + rnd() * 3, x = a.x + u + (rnd() - 0.5) * 6, z = a.z + v + (rnd() - 0.5) * 6;
        var door = Math.abs(u) > Math.abs(v) ? (u > 0 ? 'w' : 'e') : (v > 0 ? 'n' : 's');
        cabin({ cx: x, cz: z, w: w, d: d, h: 2.9, lift: 1.05, door: door, wall: WALL[Math.floor(rnd() * 5)], holes: 0.1 + rnd() * 0.12, rnd: rnd, furn: true });
        var f = frame(door, x, z, w, d), p0 = f(-5.5, 7), p1 = f(-1.6, 7), q0 = f(1.6, 7), q1 = f(5.5, 7), b1 = f(-4.4, 5.6), b2 = f(4.4, 5.8), pu = f(0, 9.5);
        fence(p0[0], p0[1], p1[0], p1[1], 0); fence(q0[0], q0[1], q1[0], q1[1], 0);
        barrel(b1[0], b1[1]); if (rnd() < 0.6) barrel(b2[0], b2[1]);
        puddle(pu[0], pu[1], 2.6, 1.8);
        planks(x, z, 2, rnd);
      });
    });
    // alun-alun: gerobak, lampu jalan, menara air, genangan
    var g = H(a.x + 2, a.z + 2), cxx = a.x + 2, czz = a.z + 2;
    Wd.box(cxx - 1.1, g + 0.5, czz - 0.55, cxx + 1.1, g + 0.62, czz + 0.55, 0x7a6850, 1, false);
    Wd.box(cxx - 1.1, g + 0.62, czz - 0.55, cxx + 1.1, g + 1.0, czz - 0.47, 0x7a6850, 1, false);
    Wd.box(cxx - 1.1, g + 0.62, czz + 0.47, cxx + 1.1, g + 1.0, czz + 0.55, 0x7a6850, 1, false);
    Wd.box(cxx - 0.1, g, czz - 0.7, cxx + 0.1, g + 0.9, czz + 0.7, 0x4a3d30, 1, false);
    pads.push([cxx - 1.6, czz - 1.2, cxx + 1.6, czz + 1.2]);
    puddle(a.x - 6, a.z - 3, 5, 3); puddle(a.x + 7, a.z + 9, 4, 2.4); puddle(a.x - 2, a.z + 12, 3, 2);
    lamp(a.x - 8, a.z + 5); lamp(a.x + 14, a.z + 8); lamp(a.x - 14, a.z - 10);
    barrel(a.x + 4, a.z + 3); barrel(a.x + 4.8, a.z + 3.6);
    var tx = a.x + 10, tz = a.z - 12, ty = H(tx, tz);
    pads.push([tx - 2.5, tz - 2.5, tx + 2.5, tz + 2.5]);
    [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].forEach(function (o) { Wd.box(tx + o[0] - 0.18, ty - 0.3, tz + o[1] - 0.18, tx + o[0] + 0.18, ty + 7, tz + o[1] + 0.18, 0x5b4a38, 1, false); });
    Wd.box(tx - 1.8, ty + 3.4, tz - 1.8, tx + 1.8, ty + 3.6, tz + 1.8, 0x4a3d30, 0, false);
    Wd.box(tx - 1.9, ty + 7, tz - 1.9, tx + 1.9, ty + 9.4, tz + 1.9, 0x8a6a55, 1);
    Wd.box(tx - 2.2, ty + 9.4, tz - 2.2, tx + 2.2, ty + 9.6, tz + 2.2, 0x6b4a3a, 0, false);
  }

  // ---------- Kota bobrok: gedung bertingkat, tanaman merambat, mobil karatan, jembatan, bianglala ----------
  var GREENS = [0x3f6a33, 0x4c7a3a, 0x5d8a43, 0x335a2c];
  function pick(arr, rnd) { return arr[Math.floor(rnd() * arr.length)]; }

  function palm(x, z, rnd) {
    var g = H(x, z), hh = 6 + rnd() * 4, i, lean = (rnd() - 0.5) * 0.5, px = x, c = 0x6b5a46;
    for (i = 0; i < 4; i++) { var y0 = g + hh * i / 4; Fl.box(px - 0.17, y0, z - 0.17, px + 0.17, y0 + hh / 4 + 0.05, z + 0.17, c, 0); px += lean * 0.5; }
    var ty = g + hh, col = pick(GREENS, rnd);
    Fl.box(px - 2.6, ty, z - 0.45, px + 2.6, ty + 0.1, z + 0.45, col, 0); Fl.box(px - 0.45, ty, z - 2.6, px + 0.45, ty + 0.1, z + 2.6, col, 0);
    Fl.box(px - 2.0, ty - 0.55, z - 0.4, px + 2.0, ty - 0.45, z + 0.4, GREENS[1], 0); Fl.box(px - 0.4, ty - 0.55, z - 2.0, px + 0.4, ty - 0.45, z + 2.0, GREENS[1], 0);
    Fl.box(px - 0.3, ty - 0.1, z - 0.3, px + 0.3, ty + 0.4, z + 0.3, 0x5a4a38, 0);
  }
  function bigTree(x, z, rnd) {
    var g = H(x, z), c = pick(GREENS, rnd);
    Fl.box(x - 0.45, g, z - 0.45, x + 0.45, g + 5.2, z + 0.45, 0x5a4a38, 1);
    Fl.box(x - 3.4, g + 4.8, z - 3.4, x + 3.4, g + 6.6, z + 3.4, c, 0);
    Fl.box(x - 2.6, g + 6.6, z - 2.6, x + 2.6, g + 8.2, z + 2.6, GREENS[2], 0);
    Fl.box(x - 4.2, g + 5.2, z - 2.0, x + 4.2, g + 6.4, z + 2.0, GREENS[3], 0);
  }
  // kotak yang sejajar jalan: a = sepanjang jalan, c = melintang
  function obox(cx, cz, alongX, a0, a1, c0, c1, y0, y1, col, mode) {
    if (alongX) Fl.box(cx + a0, y0, cz + c0, cx + a1, y1, cz + c1, col, mode); else Fl.box(cx + c0, y0, cz + a0, cx + c1, y1, cz + a1, col, mode);
  }
  function car(x, z, alongX, col, rnd) {
    var g = H(x, z);
    obox(x, z, alongX, -2.2, 2.2, -0.9, 0.9, g + 0.3, g + 1.05, col, 1);
    obox(x, z, alongX, -1.1, 1.3, -0.82, 0.82, g + 1.05, g + 1.75, new THREE.Color(col).multiplyScalar(0.8).getHex(), 1);
    obox(x, z, alongX, -1.15, 1.35, -0.86, 0.86, g + 1.2, g + 1.6, 0x1c2328, 0);
    [[-1.4, -0.95], [-1.4, 0.95], [1.4, -0.95], [1.4, 0.95]].forEach(function (w) { obox(x, z, alongX, w[0] - 0.35, w[0] + 0.35, w[1] - 0.12, w[1] + 0.12, g, g + 0.7, 0x22262a, 0); });
    if (rnd() < 0.5) obox(x, z, alongX, -0.6, 0.6, -0.5, 0.5, g + 1.75, g + 2.1, pick(GREENS, rnd), 0);
  }
  function bus(x, z, alongX, rnd) {
    var g = H(x, z);
    obox(x, z, alongX, -5.4, 5.4, -1.3, 1.3, g + 0.4, g + 2.9, 0x6a7a5a, 1);
    obox(x, z, alongX, -5.45, 5.45, -1.34, 1.34, g + 1.5, g + 2.4, 0x1c2328, 0);
    obox(x, z, alongX, -5.4, 5.4, -1.3, 1.3, g + 2.9, g + 3.15, 0x5a6a4a, 0);
    [-3.6, 3.6].forEach(function (a) { [-1.35, 1.35].forEach(function (c) { obox(x, z, alongX, a - 0.55, a + 0.55, c - 0.15, c + 0.15, g, g + 1.1, 0x22262a, 0); }); });
    for (var i = 0; i < 4; i++) { var a0 = -4.5 + rnd() * 8; obox(x, z, alongX, a0, a0 + 1.6, -1.2, 1.2, g + 3.15, g + 3.15 + 0.4 + rnd() * 0.8, pick(GREENS, rnd), 0); }
  }

  function tower(x, z, w, d, fl, rnd) {
    var fh = 3.2, gy = Math.min(H(x - w / 2, z - d / 2), H(x + w / 2, z - d / 2), H(x - w / 2, z + d / 2), H(x + w / 2, z + d / 2)),
        g0 = gy - 0.8, gc = H(x, z), top = gc + fl * fh, col = pick([0x8f918a, 0x9b9588, 0x7f8680, 0xa39d92, 0x767c78], rnd), i;
    var res = { x: x, z: z, w: w, d: d, top: top, gc: gc, fl: fl };
    if (fl >= 12) {
      var t1 = gc + Math.floor(fl * 0.6) * fh, w2 = w * 0.76, d2 = d * 0.76, ox = (rnd() - 0.5) * 3, oz = (rnd() - 0.5) * 3;
      Ct.box(x - w / 2, g0, z - d / 2, x + w / 2, t1, z + d / 2, col, 1);
      Ct.box(x - w2 / 2 + ox, t1, z - d2 / 2 + oz, x + w2 / 2 + ox, top, z + d2 / 2 + oz, col, 1);
      res.t1 = t1;
    } else {
      Ct.box(x - w / 2, g0, z - d / 2, x + w / 2, top, z + d / 2, col, 1);
    }
    if (fl >= 8 && rnd() < 0.55) {
      var bx = x - w * 0.3 + rnd() * w * 0.2, bw = w * 0.3, bh = (1 + Math.floor(rnd() * 3)) * fh;
      Ct.box(bx - bw / 2, top, z - d * 0.25, bx + bw / 2, top + bh, z + d * 0.25, col, 0);
      for (i = 0; i < 6; i++) { var rx = x - w * 0.4 + rnd() * w * 0.8, rz = z - d * 0.4 + rnd() * d * 0.8; Fl.box(rx - 0.05, top, rz - 0.05, rx + 0.05, top + 1.5 + rnd() * 3, rz + 0.05, 0x3a2f28, 0); }
    }
    Fl.box(x - w * 0.3, top, z - d * 0.25, x + w * 0.2, top + 0.8 + rnd() * 1.2, z + d * 0.25, pick(GREENS, rnd), 0);
    if (rnd() < 0.4) palm(x + (rnd() - 0.5) * w * 0.5, z + (rnd() - 0.5) * d * 0.5, rnd);
    // tanaman merambat menjuntai di dinding
    var vn = 5 + Math.floor(fl / 2), th = (res.t1 || top) - g0;
    for (i = 0; i < vn; i++) {
      var face = Math.floor(rnd() * 4), wd = 0.5 + rnd() * 1.8, y1 = (res.t1 || top) - rnd() * th * 0.35, y0 = Math.max(g0 + 0.5, y1 - (4 + rnd() * 14)), c = pick(GREENS, rnd);
      if (face < 2) { var px = x - w / 2 + 1 + rnd() * (w - 2 - wd); if (face === 0) Fl.box(px, y0, z - d / 2 - 0.14, px + wd, y1, z - d / 2, c, 0); else Fl.box(px, y0, z + d / 2, px + wd, y1, z + d / 2 + 0.14, c, 0); }
      else { var pz = z - d / 2 + 1 + rnd() * (d - 2 - wd); if (face === 2) Fl.box(x - w / 2 - 0.14, y0, pz, x - w / 2, y1, pz + wd, c, 0); else Fl.box(x + w / 2, y0, pz, x + w / 2 + 0.14, y1, pz + wd, c, 0); }
    }
    // puing di kaki gedung
    for (i = 0; i < 4; i++) {
      var qx = x + (rnd() < 0.5 ? -1 : 1) * (w / 2 + 0.5 + rnd() * 2), qz = z + (rnd() - 0.5) * d, qy = H(qx, qz);
      Fl.box(qx - 0.5, qy, qz - 0.5, qx + 0.6 + rnd(), qy + 0.4 + rnd() * 0.8, qz + 0.6 + rnd(), 0x6e6e68, 0);
    }
    return res;
  }

  function bridge(A0, B0) {
    var x0 = A0.x + A0.w / 2, x1 = B0.x - B0.w / 2, z = A0.z, y = Math.min(A0.gc, B0.gc) + 9.6, xx;
    if (x1 - x0 < 6 || x1 - x0 > 40) return;
    Fl.box(x0, y, z - 1.6, x1, y + 0.25, z + 1.6, 0x6b6b66, 1);
    Fl.box(x0, y + 2.7, z - 1.8, x1, y + 2.9, z + 1.8, 0x5a5a56, 1);
    for (xx = x0 + 1; xx < x1; xx += 2.5) {
      Fl.box(xx - 0.08, y + 0.25, z - 1.6, xx + 0.08, y + 2.7, z - 1.52, 0x77776f, 0); Fl.box(xx - 0.08, y + 0.25, z + 1.52, xx + 0.08, y + 2.7, z + 1.6, 0x77776f, 0);
    }
    Fl.box(x0, y + 1.0, z - 1.6, x1, y + 1.1, z - 1.52, 0x77776f, 0); Fl.box(x0, y + 1.0, z + 1.52, x1, y + 1.1, z + 1.6, 0x77776f, 0);
    [x0 + 3, x1 - 3].forEach(function (px) { Fl.box(px - 0.4, Math.min(A0.gc, B0.gc) - 0.5, z - 0.4, px + 0.4, y, z + 0.4, 0x6b6b66, 1); });
    for (xx = x0 + 2; xx < x1 - 1; xx += 5) Fl.box(xx, y - 3 - Math.abs(Math.sin(xx)) * 3, z - 1.7, xx + 0.5, y + 0.2, z - 1.6, GREENS[Math.floor(Math.abs(Math.sin(xx * 3)) * 4)], 0);
  }

  function ferris(cx, cz) {
    var g = H(cx, cz), R = 20, axle = g + R + 3.5, i, wm = new THREE.MeshLambertMaterial({ color: 0x7a5040 }), cm = [0x6a7d8a, 0x8a6a55, 0x7a8a6a];
    wheel = new THREE.Group(); wheel.position.set(cx, axle, cz);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.35, 6, 36), wm));
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R * 0.5, 0.22, 5, 24), wm));
    for (i = 0; i < 12; i++) { var sp = new THREE.Mesh(new THREE.BoxGeometry(0.18, R * 2, 0.18), wm); sp.rotation.z = i * Math.PI / 12; wheel.add(sp); }
    for (i = 0; i < 12; i++) {
      var an = i * Math.PI / 6, gm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.4, 1.5), new THREE.MeshLambertMaterial({ color: cm[i % 3] }));
      gm.position.set(Math.cos(an) * R, Math.sin(an) * R - 0.9, 0); wheel.add(gm); gond.push(gm);
    }
    group.add(wheel);
    [-1.3, 1.3].forEach(function (zz) {
      [-9, 9].forEach(function (dx) {
        var L = Math.hypot(dx, axle - g), leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, L, 0.5), wm);
        leg.position.set(cx + dx / 2, (axle + g) / 2, cz + zz); leg.rotation.z = Math.atan2(-dx, -(axle - g)); group.add(leg);
      });
    });
    [-9, 9].forEach(function (dx) { Fl.box(cx + dx - 0.7, g - 0.5, cz - 2, cx + dx + 0.7, g + 0.8, cz + 2, 0x6b6b66, 1); });
  }

  function city() {
    var a = A.city, rnd = rngf(7), step = 46, n = Math.floor(a.r / step), i, k, B = {}, t;
    for (i = -n; i <= n; i++) {
      for (k = -n; k <= n; k++) {
        var dist = Math.hypot(i, k) * step;
        if (dist > a.r || (i === -2 && k === 1) || rnd() < 0.12) continue;
        var w = 22 + rnd() * 10, d = 22 + rnd() * 10, x = a.x + i * step, z = a.z + k * step;
        var fl = dist < a.r * 0.35 ? 12 + Math.floor(rnd() * 15) : dist < a.r * 0.65 ? 6 + Math.floor(rnd() * 9) : 2 + Math.floor(rnd() * 6);
        B[i + ',' + k] = tower(x, z, w, d, fl, rnd);
      }
    }
    // jalan: garis putus-putus, genangan, mobil, bus, lampu, pohon
    var s, st = function (c) { return a.x + (c + 0.5) * step; };
    for (s = -n - 1; s <= n; s++) {
      for (t = -a.r; t < a.r; t += 10) {
        var ax = a.x + t, az = a.z + (s + 0.5) * step, bx = a.x + (s + 0.5) * step, bz = a.z + t;
        if (Math.hypot(ax - a.x, az - a.z) < a.r - 6) Fl.box(ax - 2.5, H(ax, az) + 0.02, az - 0.13, ax + 2.5, H(ax, az) + 0.06, az + 0.13, 0xb89a3a, 0);
        if (Math.hypot(bx - a.x, bz - a.z) < a.r - 6) Fl.box(bx - 0.13, H(bx, bz) + 0.02, bz - 2.5, bx + 0.13, H(bx, bz) + 0.06, bz + 2.5, 0xb89a3a, 0);
      }
    }
    function onStreet(fn, count, lat) {
      for (var c = 0; c < count; c++) {
        var alongX = rnd() < 0.5, sx = Math.floor(rnd() * (2 * n + 2)) - n - 1, tt = (rnd() * 2 - 1) * a.r * 0.9,
            px = alongX ? a.x + tt : st(sx) + (rnd() - 0.5) * lat, pz = alongX ? a.z + (sx + 0.5) * step + (rnd() - 0.5) * lat : a.z + tt;
        if (Math.hypot(px - a.x, pz - a.z) < a.r - 10) fn(px, pz, alongX);
      }
    }
    onStreet(function (x, z, ax) { car(x, z, ax, pick([0x6b4a3a, 0x5a4a3a, 0x7a5a3a, 0x55625a, 0x6a6a68, 0x7a4a3a], rnd), rnd); }, 46, 8);
    onStreet(function (x, z, ax) { bus(x, z, ax, rnd); }, 4, 5);
    onStreet(function (x, z) { puddle(x, z, 3 + rnd() * 3, 2 + rnd() * 2); }, 16, 10);
    onStreet(function (x, z) { palm(x, z, rnd); }, 34, 15);
    onStreet(function (x, z) { bigTree(x, z, rnd); }, 12, 15);
    onStreet(function (x, z) { lamp(x, z); }, 22, 15);
    // jembatan penyeberangan antar gedung di pusat
    var made = 0, keys = Object.keys(B).sort(function (p, q) { return Math.hypot.apply(null, p.split(',')) - Math.hypot.apply(null, q.split(',')); });
    keys.forEach(function (key) {
      if (made >= 3) return;
      var ij = key.split(','), nb = B[(+ij[0] + 1) + ',' + ij[1]];
      if (nb && B[key].fl >= 5 && nb.fl >= 5) { bridge(B[key], nb); made++; }
    });
    ferris(a.x - 2 * step, a.z + step);
  }

  // ---------- Interior tambang di dalam gunung (tanpa teleport; gelap, hanya lampu & kristal yang terang) ----------
  function inside(x, fy, z) {
    for (var i = 0; i < rooms.length; i++) {
      var r = rooms[i];
      if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && fy >= r.y0 && fy <= r.y1) return true;
    }
    return false;
  }

  function mineInterior() {
    var M = window.Chunks.mine, ox = M.x, oz = M.z, fy = H(ox, oz) - 0.3, rnd = rngf(77), lamps = [], i;
    var zJ = oz - 34, ZE = oz - 72, xW = ox - 31, ROCK = [0x57534a, 0x4d4a43, 0x5f5a50, 0x48453f], bz = ZE - 20;
    for (i = 0; i < 6; i++) lamps.push([ox + (i % 2 ? 3.4 : -3.4), fy + 4.2, oz - 12 - i * 12]);
    lamps.push([ox - 9, fy + 6, ZE - 12], [ox + 9, fy + 6, ZE - 12], [ox, fy + 1.6, bz], [xW - 6, fy + 4, zJ], [ox + 20, fy + 4, zJ]);
    function bake(c, x, y, z) {
      var f = 0.2;
      for (var j = 0; j < lamps.length; j++) { var dx = x - lamps[j][0], dy = y - lamps[j][1], dz = z - lamps[j][2]; f += 0.9 * Math.exp(-(dx * dx + dy * dy + dz * dz) / 60); }
      return new THREE.Color(c).multiplyScalar(Math.min(1, f)).getHex();
    }
    function slab(x0, y0, z0, x1, y1, z1, mode) {
      if (x1 - x0 < 0.05 || y1 - y0 < 0.05 || z1 - z0 < 0.05) return;
      var nx = Math.max(1, Math.ceil((x1 - x0) / 3)), ny = Math.max(1, Math.ceil((y1 - y0) / 3)), nz = Math.max(1, Math.ceil((z1 - z0) / 3));
      for (var a = 0; a < nx; a++) {
        for (var b = 0; b < ny; b++) {
          for (var c = 0; c < nz; c++) {
            var ax = x0 + (x1 - x0) * a / nx, bx = x0 + (x1 - x0) * (a + 1) / nx, ay = y0 + (y1 - y0) * b / ny, by = y0 + (y1 - y0) * (b + 1) / ny,
                az = z0 + (z1 - z0) * c / nz, bz2 = z0 + (z1 - z0) * (c + 1) / nz;
            In.box(ax, ay, az, bx, by, bz2, bake(ROCK[Math.floor(rnd() * 4)], (ax + bx) / 2, (ay + by) / 2, (az + bz2) / 2), mode);
          }
        }
      }
    }
    function segs(lo, hi, op) { return op ? [[lo, op[0] - op[1] / 2], [op[0] + op[1] / 2, hi]] : [[lo, hi]]; }
    // ruang: lantai (bisa diinjak), langit-langit, 4 dinding (dengan celah pintu opsional)
    function room(x0, x1, z0, z1, h, op) {
      op = op || {};
      var zf = z1 + 1.2 - (op.cut || 0);
      slab(x0 - 1.2, fy - 1, z0 - 1.2, x1 + 1.2, fy, z1 + 1.2, 2);
      slab(x0 - 1.2, fy + h, z0 - 1.2, x1 + 1.2, fy + h + 1.2, zf, 1);
      segs(z0 - 1.2, zf, op.w).forEach(function (q) { slab(x0 - 1.2, fy, q[0], x0, fy + h, q[1], 1); });
      segs(z0 - 1.2, zf, op.e).forEach(function (q) { slab(x1, fy, q[0], x1 + 1.2, fy + h, q[1], 1); });
      segs(x0, x1, op.n).forEach(function (q) { slab(q[0], fy, z0 - 1.2, q[1], fy + h, z0, 1); });
      if (!op.cut) segs(x0, x1, op.s).forEach(function (q) { slab(q[0], fy, z1, q[1], fy + h, z1 + 1.2, 1); });
      rooms.push({ x0: x0 - 1.2, x1: x1 + 1.2, z0: z0 - 1.2, z1: z1 + 1.2, y0: fy - 0.6, y1: fy + h + 0.5 });
    }
    room(ox - 4, ox + 4, ZE, oz, 5.5, { w: [zJ, 6], e: [zJ, 6], n: [ox, 8.4], cut: 9.2 });          // terowongan utama
    room(ox - 12, ox + 12, ZE - 24, ZE, 8, { s: [ox, 10.4] });                                         // ruang ujung
    room(xW, ox - 5.2, zJ - 3, zJ + 3, 5.5, { e: [zJ, 6.4], w: [zJ, 6.4] });                           // lorong barat
    room(xW - 12, xW, zJ - 6, zJ + 6, 5.5, { e: [zJ, 6.4] });                                          // gudang
    room(ox + 5.2, ox + 27, zJ - 3, zJ + 3, 5.5, { w: [zJ, 6.4] });                                    // lorong timur (buntu)
    // pilar dan ambang mulut gua padat, supaya tidak bisa dilewati dari samping tanpa memecahkan batu
    reg(ox - 9, fy - 3, oz - 8, ox - 4, fy + 13, oz, 1); reg(ox + 4, fy - 3, oz - 8, ox + 9, fy + 13, oz, 1);
    reg(ox - 9, fy + 5.5, oz - 8, ox + 9, fy + 13, oz, 1);
    // rel dan bantalan
    [-0.9, 0.9].forEach(function (rx) { In.box(ox + rx - 0.08, fy, ZE - 18, ox + rx + 0.08, fy + 0.13, oz - 8, bake(0x6a6e73, ox, fy, ZE), 0); });
    for (var z = oz - 9; z > ZE - 18; z -= 2) In.box(ox - 1.25, fy, z - 0.15, ox + 1.25, fy + 0.08, z + 0.15, bake(0x5b4a38, ox, fy, z), 0);
    // rangka penyangga kayu
    for (z = oz - 14; z > ZE + 4; z -= 6) {
      var wc = bake(0x6b4a2b, ox, fy + 2.5, z);
      In.box(ox - 3.95, fy, z - 0.18, ox - 3.6, fy + 5.5, z + 0.18, wc, 0); In.box(ox + 3.6, fy, z - 0.18, ox + 3.95, fy + 5.5, z + 0.18, wc, 0);
      In.box(ox - 4, fy + 4.9, z - 0.2, ox + 4, fy + 5.25, z + 0.2, wc, 0);
    }
    // lampu minyak (terang) dan kristal biru (terang)
    lamps.slice(0, 6).concat([lamps[6], lamps[7]]).forEach(function (l) { In.box(l[0] - 0.15, l[1] - 0.2, l[2] - 0.15, l[0] + 0.15, l[1] + 0.2, l[2] + 0.15, 0xffb347, 0); });
    var CR = [0x2fa8b8, 0x3fc8a0, 0x5a8ae8];
    for (i = 0; i < 26; i++) {
      var left = rnd() < 0.5, cz = ZE + 3 + rnd() * (oz - ZE - 14), cy = fy + 0.6 + rnd() * 3, sz = 0.3 + rnd() * 0.3, hh = 0.6 + rnd() * 1.0, cx = left ? ox - 4 : ox + 4 - 0.35;
      In.box(cx, cy, cz, cx + 0.35 + sz * 0.3, cy + hh, cz + sz, CR[i % 3], 0);
    }
    for (i = 0; i < 14; i++) {
      var wl = rnd() < 0.5, kz = ZE - 22 + rnd() * 20, ky = fy + 0.8 + rnd() * 5, kx = wl ? ox - 12 : ox + 12 - 0.4;
      In.box(kx, ky, kz, kx + 0.4, ky + 0.7 + rnd(), kz + 0.5, CR[i % 3], 0);
    }
    // gerobak tambang dan peti
    In.box(ox - 1.1, fy + 0.35, ZE - 6, ox + 1.1, fy + 1.1, ZE - 3.6, bake(0x6b5a4a, ox, fy, ZE - 5), 1);
    [[-3, -6], [-8, -10], [7, -5], [9, -10]].forEach(function (o) { In.box(ox + o[0] - 0.6, fy, ZE + o[1] - 0.6, ox + o[0] + 0.6, fy + 1.1, ZE + o[1] + 0.6, bake(0x7a5a3a, ox + o[0], fy, ZE + o[1]), 1); });
    [[-4, 2], [-2, -3], [3, 3]].forEach(function (o) { In.box(xW - 6 + o[0] - 0.6, fy, zJ + o[1] - 0.6, xW - 6 + o[0] + 0.6, fy + 1.1, zJ + o[1] + 0.6, bake(0x7a5a3a, xW - 6, fy, zJ), 1); });
    // runtuhan di ujung lorong timur
    for (i = 0; i < 7; i++) { var rx = ox + 22 + rnd() * 4, rz = zJ - 2.6 + rnd() * 5, rs = 0.8 + rnd() * 1.4; In.box(rx - rs / 2, fy, rz - rs / 2, rx + rs / 2, fy + rs, rz + rs / 2, bake(0x6a665c, rx, fy, rz), 1); }
    // Tanda makam (batu nisan tanpa salib) di dekat reruntuhan tanah mulut gua
    var gx = ox - 5.2, gz = oz + 3.0, gy = H(gx, gz);
    Fl.box(gx - 0.75, gy - 0.05, gz - 1.1, gx + 0.75, gy + 0.28, gz + 1.1, 0x4b3624, 0);
    Fl.box(gx - 0.52, gy + 0.26, gz - 0.75, gx + 0.52, gy + 0.42, gz + 0.75, 0x3e2c1d, 0);
    Fl.box(gx - 0.48, gy + 0.2, gz - 1.05, gx + 0.48, gy + 1.25, gz - 0.75, 0x6b6f75, 1);
    Fl.box(gx - 0.36, gy + 1.25, gz - 1.02, gx + 0.36, gy + 1.48, gz - 0.78, 0x585c62, 0);
    Fl.box(gx - 0.3, gy + 0.62, gz - 0.74, gx + 0.3, gy + 1.05, gz - 0.71, 0x2a2d32, 0);
    Fl.box(gx - 0.2, gy + 0.42, gz + 0.25, gx + 0.2, gy + 0.52, gz + 0.55, 0x6d824b, 0);
    gravePos = { x: gx, y: gy, z: gz };
    // altar: baterai bercahaya dan remote
    In.box(ox - 0.7, fy, bz - 0.7, ox + 0.7, fy + 1.0, bz + 0.7, bake(0x6a665c, ox, fy, bz), 1);
    // baterai & remote dibuat dinamis oleh adegan cerita (story.js)
    batteryPos = { x: ox, y: fy + 1.4, z: bz };
  }

  function build() {
    if (built) return;
    built = true; H = W.height;
    Wd = new Builder(woodTex()); Rf = new Builder(roofTex()); Ct = new Builder(cityTex()); Fl = new Builder(flatTex()); In = new Builder(flatTex());
    grandpa(); dock(); village(); city(); mineInterior();
    Wd.mesh(); Rf.mesh(); Ct.mesh(); Fl.mesh(); In.mesh(null, true);
  }

  // ---------- Tabrakan & lantai ----------
  function collide(p) {
    var rad = 0.45, fy = p.y - 1.7, headY = p.y - (p.drop || 0), cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL);
    for (var i = cx - 1; i <= cx + 1; i++) {
      for (var k = cz - 1; k <= cz + 1; k++) {
        var arr = solids[i + ',' + k];
        if (!arr) continue;
        for (var j = 0; j < arr.length; j++) {
          var s = arr[j];
          if (headY + 0.15 <= s.y0) continue;
          if (s.w ? s.y1 - fy <= 0.6 : fy >= s.y1 - 0.05) continue;
          var qx = Math.min(s.x1, Math.max(s.x0, p.x)), qz = Math.min(s.z1, Math.max(s.z0, p.z)),
              dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
          if (d2 >= rad * rad) continue;
          if (d2 > 1e-8) { var d = Math.sqrt(d2); p.x = qx + dx / d * rad; p.z = qz + dz / d * rad; }
          else {
            var l = p.x - s.x0, r = s.x1 - p.x, t = p.z - s.z0, b = s.z1 - p.z, m = Math.min(l, r, t, b);
            if (m === l) p.x = s.x0 - rad; else if (m === r) p.x = s.x1 + rad; else if (m === t) p.z = s.z0 - rad; else p.z = s.z1 + rad;
          }
        }
      }
    }
  }

  // Tinggi permukaan yang bisa diinjak di bawah pemain (-1e9 kalau tidak ada)
  function floorY(x, z, fy) {
    var arr = solids[Math.floor(x / CELL) + ',' + Math.floor(z / CELL)], best = -1e9;
    if (!arr) return best;
    for (var j = 0; j < arr.length; j++) {
      var s = arr[j];
      if (s.w && x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.y1 <= fy + 0.65 && s.y1 > best) best = s.y1;
    }
    return best;
  }

  window.Places = {
    add: function (scene) { build(); scene.add(group); },
    remove: function (scene) { scene.remove(group); },
    shadows: function (on) {
      group.traverse(function (o) {
        if (o.isMesh) { o.castShadow = o.receiveShadow = on; if (o.material && !o.material.isMeshBasicMaterial) o.material.needsUpdate = true; }
      });
    },
    addBox: function (x0, y0, z0, x1, y1, z1) { return reg(x0, y0, z0, x1, y1, z1, 2); }, removeBox: unreg,
    collide: collide, floor: floorY, inside: inside, battery: function () { return batteryPos; }, forgeSpot: function () { return forgeData; }, graveSpot: function () { return gravePos; }, chestOpen: function (v) { if (chestLid) chestLid.rotation.x = v ? -1.15 : 0; },
    pad: function (x, z) {
      for (var i = 0; i < pads.length; i++) { var q = pads[i]; if (x > q[0] && x < q[2] && z > q[1] && z < q[3]) return true; }
      return false;
    },
    update: function (t) {
      if (wheel) { wheel.rotation.z = t * 0.03; for (var q = 0; q < gond.length; q++) gond[q].rotation.z = -wheel.rotation.z; }
      if (!boat) return;
      boat.g.position.y = W.waveY(boat.x, boat.z, t) * 0.9 - 0.05;
      boat.g.rotation.z = Math.sin(t * 1.1) * 0.06;
      boat.g.rotation.x = Math.cos(t * 0.9) * 0.05;
    }
  };
})();