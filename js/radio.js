// Radio / Pemutar Lagu 3D Low-Poly Stylized di beberapa lokasi pulau
// Menggunakan Web Audio API murni (100% offline, tanpa file MP3 eksternal)
// Fitur: auto-unlock saat sentuhan pertama, volume spasial 3D berbasis jarak, dan stereo panning kiri/kanan.
// Lokasi: Dermaga dekat kapal, dekat penempa besi (belakang rumah Kakek), dan meja rumah Kakek.
(function () {
  var W = window.World, A = window.Chunks.at;
  var group = new THREE.Group(), built = false, shown = false, radios = [];
  var noteTex = null;

  // Daftar stasiun / lagu sintetis (0 = Mati)
  var STATIONS = [
    { name: 'Mati', color: 0x3b3f45, bpm: 0 },
    { name: 'Senja di Dermaga', color: 0xffb347, bpm: 72 },
    { name: 'Ombak Tenang', color: 0x7fd8be, bpm: 60 },
    { name: 'Sembilan Tahun', color: 0x62d5ff, bpm: 64 }
  ];

  // Nada frekuensi (Hz)
  var HZ = {
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00
  };

  // Pola musik tiap stasiun (nuansa adem & damai)
  var CHORDS_1 = [
    [HZ.F3, HZ.A3, HZ.C4, HZ.E4],
    [HZ.E3, HZ.G3, HZ.B3, HZ.D4],
    [HZ.D3, HZ.F3, HZ.A3, HZ.C4],
    [HZ.C3, HZ.E3, HZ.G3, HZ.B3]
  ];
  var MEL_1 = [HZ.A4, 0, HZ.G4, HZ.E4, HZ.F4, 0, HZ.D4, HZ.E4];
  var CHORDS_2 = [
    [HZ.C3, HZ.E3, HZ.G3, HZ.B3],
    [HZ.A3, HZ.C4, HZ.E4, HZ.G4],
    [HZ.F3, HZ.A3, HZ.C4, HZ.E4],
    [HZ.G3, HZ.B3, HZ.D4, HZ.F4]
  ];
  var MEL_2 = [HZ.G4, 0, HZ.E4, HZ.C4, HZ.D4, 0, HZ.E4, 0, HZ.A4, 0, HZ.G4, HZ.E4, HZ.D4, 0, HZ.C4, 0];
  var MEL_3 = [HZ.E5, 0, HZ.D5, HZ.C5, HZ.B3 * 2, 0, HZ.A4, 0, HZ.F4, HZ.A4, HZ.C5, 0, HZ.G4, 0, HZ.E4, 0];

  // ---------- Audio Engine (Web Audio API + Stereo Panning) ----------
  var ac = null, master = null, panner = null, stepIdx = 0, stepTimer = 0, curStation = 0, curVol = 0, curPan = 0, beatPulse = 0;

  function ensureAudio() {
    if (!ac) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      ac = new Ctx();
      master = ac.createGain();
      master.gain.value = 0;
      if (ac.createStereoPanner) {
        panner = ac.createStereoPanner();
        panner.pan.value = 0;
        master.connect(panner);
        panner.connect(ac.destination);
      } else {
        master.connect(ac.destination);
      }
    }
    if (ac.state === 'suspended') {
      try { ac.resume(); } catch (e) {}
    }
    return ac;
  }

  // Auto-unlock AudioContext pada sentuhan / klik / tombol pertama kali
  function unlockOnGesture() {
    ensureAudio();
    if (ac && ac.state === 'running') {
      ['touchstart', 'pointerdown', 'mousedown', 'keydown'].forEach(function (ev) {
        window.removeEventListener(ev, unlockOnGesture, true);
      });
    }
  }
  ['touchstart', 'pointerdown', 'mousedown', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, unlockOnGesture, { capture: true, passive: true });
  });

  function playNote(freq, dur, vol, type, slideTo) {
    if (!ac || !master || !freq) return;
    var now = ac.currentTime;
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.06, dur));
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  function playKick() {
    if (!ac || !master) return;
    var now = ac.currentTime;
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  function triggerStep(st, idx) {
    if (st === 1) {
      // Senja di Dermaga: chord lo-fi hangat + melodi pelan
      if (idx % 2 === 0) {
        var ch = CHORDS_1[(idx >> 1) % CHORDS_1.length];
        for (var i = 0; i < ch.length; i++) playNote(ch[i], 1.55, 0.055, 'triangle');
        beatPulse = 1;
      }
      var m1 = MEL_1[idx % MEL_1.length];
      if (m1) playNote(m1, 0.65, 0.07, 'sine');
    } else if (st === 2) {
      // Ombak Tenang: pad lembut + melodi damai seperti angin pantai
      if (idx % 4 === 0) {
        var ch2 = CHORDS_2[(idx >> 2) % CHORDS_2.length];
        for (var j = 0; j < ch2.length; j++) playNote(ch2[j], 2.4, 0.042, 'sine');
        beatPulse = 0.7;
      }
      var m2 = MEL_2[idx % MEL_2.length];
      if (m2) playNote(m2, 1.15, 0.068, 'triangle');
    } else if (st === 3) {
      // Sembilan Tahun: melodi kotak musik nostalgia
      var m3 = MEL_3[idx % MEL_3.length];
      if (m3) { playNote(m3, 1.05, 0.085, 'sine'); beatPulse = 0.8; }
      if (idx % 4 === 0) {
        playNote(idx % 8 === 0 ? HZ.A3 : HZ.F3, 2.1, 0.05, 'triangle');
      }
    }
  }

  // ---------- Model 3D Low-Poly Retro Radio ----------
  function mkNoteTex() {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d');
    x.clearRect(0, 0, 64, 64);
    x.fillStyle = '#ffe599';
    x.font = 'bold 46px sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('\u266A', 32, 34);
    return new THREE.CanvasTexture(c);
  }

  function makeRadioMesh(addStand) {
    var root = new THREE.Group();
    var mWood = new THREE.MeshLambertMaterial({ color: 0x6b4428 });
    var mBody = new THREE.MeshLambertMaterial({ color: 0x2b3036 });
    var mTrim = new THREE.MeshLambertMaterial({ color: 0xb8c0c8 });
    var mKnob = new THREE.MeshLambertMaterial({ color: 0x1a1c20 });
    var mSpk = new THREE.MeshLambertMaterial({ color: 0x15181c });
    var mDial = new THREE.MeshBasicMaterial({ color: 0x3b3f45 });
    var mLed = new THREE.MeshBasicMaterial({ color: 0x44484d });

    var yOff = 0;
    if (addStand) {
      // Dudukan kayu pendek (untuk radio dekat penempa besi)
      var stump = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.62, 10), new THREE.MeshLambertMaterial({ color: 0x5c3c22 }));
      stump.position.y = 0.31;
      root.add(stump);
      yOff = 0.62;
    }

    var box = new THREE.Group();
    box.position.y = yOff;
    root.add(box);

    // Kaki karet kecil
    [[-0.22, -0.09], [0.22, -0.09], [-0.22, 0.09], [0.22, 0.09]].forEach(function (p) {
      var ft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), mKnob);
      ft.position.set(p[0], 0.015, p[1]); box.add(ft);
    });

    // Bodi kayu retro + panel depan gelap
    var outer = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.24), mWood);
    outer.position.y = 0.19; box.add(outer);
    var face = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.03), mBody);
    face.position.set(0, 0.19, 0.115); box.add(face);

    // Speaker bulat kiri & kanan (membal mengikuti beat saat hidup)
    var speakers = [];
    [-0.17, 0.17].forEach(function (sx) {
      var rim = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.014, 7, 16), mTrim);
      rim.position.set(sx, 0.175, 0.132); box.add(rim);
      var cone = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.03, 0.025, 14), mSpk);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(sx, 0.175, 0.125);
      box.add(cone);
      speakers.push(cone);
    });

    // Layar frekuensi menyala + LED indikator daya
    var dial = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.02), mDial);
    dial.position.set(0, 0.26, 0.128); box.add(dial);
    var led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), mLed);
    led.position.set(0.09, 0.095, 0.136); box.add(led);

    // Tombol putar volume / channel
    [-0.04, 0.03].forEach(function (kx) {
      var kn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.028, 10), mTrim);
      kn.rotation.x = Math.PI / 2;
      kn.position.set(kx, 0.105, 0.134); box.add(kn);
    });

    // Pegangan atas
    var hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8), mTrim);
    hBar.rotation.z = Math.PI / 2; hBar.position.set(0, 0.43, 0); box.add(hBar);
    [-0.18, 0.18].forEach(function (hx) {
      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.09, 8), mTrim);
      post.position.set(hx, 0.39, 0); box.add(post);
    });

    // Antena miring
    var ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.48, 6), mTrim);
    ant.position.set(0.24, 0.56, -0.05); ant.rotation.z = -0.22; box.add(ant);
    var tip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), mTrim);
    tip.position.set(0.292, 0.79, -0.05); box.add(tip);

    // Partikel not balok kecil yang melayang saat radio menyala
    if (!noteTex) noteTex = mkNoteTex();
    var notes = [];
    for (var ni = 0; ni < 3; ni++) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex, transparent: true, opacity: 0, depthWrite: false }));
      sp.scale.set(0.24, 0.24, 1);
      sp.position.set((ni - 1) * 0.14, 0.45 + yOff, 0);
      root.add(sp);
      notes.push({ sp: sp, ph: ni * 2.1 });
    }

    return { root: root, dialMat: mDial, ledMat: mLed, speakers: speakers, notes: notes };
  }

  function build() {
    if (built) return;
    built = true;
    var H = W.height;
    var spots = [];

    // 1. Di dermaga dekat kapal
    var dk = A.dock;
    spots.push({
      id: 'dock',
      label: 'Radio Dermaga',
      x: dk.x - 0.55,
      y: 1.55,
      z: dk.z + dk.len - 2.05,
      ry: 0.45,
      stand: false,
      station: 1 // default nyala pelan di dermaga saat pertama kali dibuka
    });

    // 2. Di dekat penempa besi (belakang rumah Kakek)
    var fg = (window.Places && Places.forgeSpot) ? Places.forgeSpot() : null;
    if (fg) {
      spots.push({
        id: 'forge',
        label: 'Radio Bengkel Tempa',
        x: fg.x + 1.25,
        y: fg.y,
        z: fg.z + 0.55,
        ry: -0.35,
        stand: true,
        station: 0
      });
    }

    // 3. Di atas meja dalam rumah Kakek
    var hs = A.house;
    var tblY = (window.Places && Places.floor) ? Places.floor(hs.x, hs.z, 1000) : H(hs.x, hs.z) + 0.35;
    if (tblY < -1e7) tblY = H(hs.x, hs.z) + 0.35;
    spots.push({
      id: 'house',
      label: 'Radio Rumah Kakek',
      x: hs.x - 0.55,
      y: tblY + 0.8,
      z: hs.z - 0.1,
      ry: 0.15,
      stand: false,
      station: 0
    });

    spots.forEach(function (s) {
      var m = makeRadioMesh(s.stand);
      m.root.position.set(s.x, s.y, s.z);
      m.root.rotation.y = s.ry;
      group.add(m.root);
      s.mesh = m;
      radios.push(s);
    });
  }

  function show(v) {
    if (v && !built) build();
    if (v) {
      if (!group.parent) W.scene.add(group);
    } else {
      if (group.parent) group.parent.remove(group);
      if (master && ac) master.gain.setTargetAtTime(0, ac.currentTime, 0.08);
    }
    shown = v;
  }

  function target(px, pz, yaw) {
    if (!shown || !built) return null;
    var fx = -Math.sin(yaw), fz = -Math.cos(yaw), best = null, bd = 99;
    for (var i = 0; i < radios.length; i++) {
      var r = radios[i];
      var dx = r.x - px, dz = r.z - pz, d = Math.hypot(dx, dz);
      if (d < 3.2 && d < bd) {
        var dot = (dx * fx + dz * fz) / (d || 1);
        if (dot > 0.3 || d < 1.7) { bd = d; best = r; }
      }
    }
    return best;
  }

  function toggle(r, noteFn) {
    if (!r) return;
    ensureAudio();
    r.station = (r.station + 1) % STATIONS.length;
    var st = STATIONS[r.station];
    if (r.station > 0) {
      curStation = r.station;
      stepIdx = 0;
      stepTimer = 0.02;
      if (noteFn) noteFn('\uD83D\uDCFB ' + r.label + ': ' + st.name + ' (' + r.station + '/3)');
    } else {
      if (noteFn) noteFn('\uD83D\uDCFB ' + r.label + ' dimatikan.');
    }
  }

  function update(p, dt, t) {
    if (!shown || !built) return;
    beatPulse = Math.max(0, beatPulse - dt * 4.2);

    // Cari radio aktif terdekat dari pemain (jarak 3D: X, Y, Z)
    var best = null, bestD = 999, bestDx = 0, bestDz = 0;
    for (var i = 0; i < radios.length; i++) {
      var r = radios[i];
      var st = STATIONS[r.station];
      var on = r.station > 0;
      r.mesh.dialMat.color.setHex(on ? st.color : 0x3b3f45);
      r.mesh.ledMat.color.setHex(on ? 0x5dff7a : 0x44484d);

      // Animasi getar speaker & not balok mengambang
      var pulse = on ? 1 + beatPulse * 0.22 : 1;
      for (var si = 0; si < r.mesh.speakers.length; si++) {
        r.mesh.speakers[si].scale.set(pulse, 1, pulse);
      }
      for (var ni = 0; ni < r.mesh.notes.length; ni++) {
        var nt = r.mesh.notes[ni];
        if (!on) {
          nt.sp.material.opacity = 0;
        } else {
          var u = ((t * 0.55 + nt.ph) % 1);
          nt.sp.position.y = (r.stand ? 1.07 : 0.45) + u * 0.85;
          nt.sp.position.x = Math.sin(t * 2.1 + nt.ph) * 0.16;
          nt.sp.material.opacity = Math.sin(u * Math.PI) * 0.9;
        }
      }

      if (on) {
        var dx = r.x - p.x;
        var dy = r.y - (p.y - (p.drop || 0));
        var dz = r.z - p.z;
        var d = Math.hypot(dx, dy, dz);
        if (d < bestD) { bestD = d; best = r; bestDx = dx; bestDz = dz; }
      }
    }

    // Volume spasial 3D berdasarkan jarak (jelas <3.5 m, memudar halus sampai 28 m)
    var wantVol = 0, wantPan = 0;
    if (best && bestD < 28) {
      var norm = Math.max(0, 1 - Math.max(0, bestD - 3.5) / 24.5);
      wantVol = norm * norm * 0.65;
      // Stereo panning: arah kanan pemain = (cos(yaw), -sin(yaw))
      var hd = Math.hypot(bestDx, bestDz) || 1;
      var rx = Math.cos(p.yaw || 0), rz = -Math.sin(p.yaw || 0);
      var panRaw = (bestDx * rx + bestDz * rz) / hd;
      // Kurangi panning saat sangat dekat agar terdengar penuh di kedua telinga
      var panFade = Math.min(1, Math.max(0, (bestD - 1.2) / 3.5));
      wantPan = Math.max(-0.9, Math.min(0.9, panRaw * panFade));
      if (curStation !== best.station) {
        curStation = best.station;
        stepIdx = 0;
        stepTimer = 0.05;
      }
    }
    var smooth = Math.min(1, dt * 6);
    curVol += (wantVol - curVol) * smooth;
    curPan += (wantPan - curPan) * Math.min(1, dt * 8);

    if (ac && master) {
      master.gain.setValueAtTime(curVol, ac.currentTime);
      if (panner) panner.pan.setValueAtTime(curPan, ac.currentTime);
      if (best && curVol > 0.015 && ac.state === 'running') {
        var bpm = STATIONS[best.station].bpm || 72;
        var beatSec = 60 / bpm / 2;
        stepTimer -= dt;
        if (stepTimer <= 0) {
          stepTimer = beatSec;
          triggerStep(best.station, stepIdx++);
        }
      }
    }
  }

  window.Radio = {
    show: show,
    update: update,
    target: target,
    toggle: toggle,
    unlock: ensureAudio,
    stationName: function (r) { return r ? STATIONS[r.station].name : 'Mati'; }
  };
})();
