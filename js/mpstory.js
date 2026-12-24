// Cerita & Cutscene Mabar (Tahap 3 + Ultra Avatar):
// - Semua karakter di cutscene server menggunakan Net.buildAvatarModel (identik 100% dengan avatar pemain!)
// - Cutscene pembuka khusus Si Terdampar (p2) & Kakek (p3)
// - Ending 1 & Ending 2 versi mabar (termasuk POV arwah Kakek di atas mulut gua)
// - Helper misi Palu untuk Si Terdampar (1 seng -> palu)
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var active = null; // { kind: 'intro'|'end', role, endKind, t, dur, subs, onDone }
  var hasHammer = false;
  var actors = {};   // name -> { grp, bodyGrp, armL, armR, legL, legR, headGrp }
  var props = {};    // name -> THREE.Object3D
  var sceneObjs = [];

  function sm(a, b, x) { var u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); }
  function lerp(a, b, u) { return a + (b - a) * u; }

  function addObj(o) {
    if (!o || !window.World || !World.scene) return o;
    World.scene.add(o);
    sceneObjs.push(o);
    return o;
  }

  function spawnAvatar(key, role, showTag, ghost) {
    if (!window.Net || !Net.buildAvatarModel) return null;
    var name = Net.getName ? (Net.getName(role) || '') : '';
    var tag = showTag ? (role === 'p3' ? ('Kakek' + (name ? ' (' + name + ')' : '')) : name) : '';
    var av = Net.buildAvatarModel(role, tag, !!showTag);
    if (!av) return null;
    if (ghost) {
      av.grp.traverse(function (ch) {
        if (ch.isMesh && ch.material) {
          ch.material = ch.material.clone();
          ch.material.transparent = true;
          ch.material.opacity = ghost;
          ch.material.depthWrite = false;
        }
      });
    }
    addObj(av.grp);
    actors[key] = av;
    return av;
  }

  function makePortal(x, y, z) {
    var g = new THREE.Group();
    g.position.set(x, y, z);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.11, 10, 32), new THREE.MeshBasicMaterial({ color: 0xe38aff }));
    ring.scale.set(0.72, 1.35, 1);
    var core = new THREE.Mesh(new THREE.CircleGeometry(1.1, 28), new THREE.MeshBasicMaterial({ color: 0x9b2cff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    core.scale.set(0.72, 1.35, 1);
    var glow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), new THREE.MeshBasicMaterial({ color: 0xf4c7ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
    glow.scale.set(0.72, 1.35, 1); glow.position.z = 0.02;
    g.add(ring, core, glow);
    g.scale.set(0.01, 0.01, 0.01);
    addObj(g);
    var pl = new THREE.PointLight(0xc952ff, 0, 18, 2);
    pl.position.set(x, y, z + 0.6);
    addObj(pl);
    props.portalLight = pl;
    return g;
  }

  function makeGrave(x, y, z) {
    var g = new THREE.Group();
    g.position.set(x, y, z);
    var dirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.88, 0.34, 12),
      new THREE.MeshStandardMaterial({ color: 0x4c3624, roughness: 0.95 })
    );
    dirt.scale.set(1.0, 1.0, 1.7);
    dirt.position.y = 0.14;
    var post = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.95, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x5c422a, roughness: 0.9 })
    );
    post.position.set(0, 0.56, -0.78);
    var bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x5c422a, roughness: 0.9 })
    );
    bar.position.set(0, 0.78, -0.78);
    // Topi tua Kakek di atas gundukan makam
    var hatMat = new THREE.MeshStandardMaterial({ color: 0x555d47, roughness: 0.9 });
    var hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.1, 14), hatMat);
    hatTop.position.set(0, 0.34, -0.2);
    var hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.02, 14), hatMat);
    hatBrim.position.set(0, 0.3, -0.2);
    g.add(dirt, post, bar, hatTop, hatBrim);
    g.visible = false;
    addObj(g);
    return g;
  }

  function makeRocks(x, y, z) {
    var list = [];
    for (var i = 0; i < 10; i++) {
      var r = new THREE.Mesh(
        new THREE.BoxGeometry(1.0 + (i % 3) * 0.4, 0.85 + (i % 2) * 0.35, 1.0),
        new THREE.MeshStandardMaterial({ color: i % 2 ? 0x5c432c : 0x55524a, roughness: 0.9 })
      );
      r.position.set(x + ((i % 4) - 1.5) * 1.25, y + 7 + (i % 3) * 1.4, z + (i % 3) * 1.2);
      r.visible = false;
      addObj(r);
      list.push(r);
    }
    return list;
  }

  function faceTo(av, tx, tz) {
    var gx = av.grp.position.x, gz = av.grp.position.z;
    // Depan avatar Net.buildAvatarModel mengarah ke -Z
    av.grp.rotation.y = Math.atan2(gx - tx, gz - tz);
  }

  function animWalk(av, phase, amt) {
    var sw = Math.sin(phase) * 0.58 * amt;
    av.legL.rotation.x = sw;
    av.legR.rotation.x = -sw;
    // Avatar menghadap -Z: lutut menekuk ke belakang (-rotX), siku menekuk ke depan (+rotX)
    if (av.kneeL) av.kneeL.rotation.x = -Math.max(0, Math.sin(phase - 0.6)) * 0.68 * amt;
    if (av.kneeR) av.kneeR.rotation.x = -Math.max(0, Math.sin(phase + Math.PI - 0.6)) * 0.68 * amt;
    av.armL.rotation.x = -sw * 0.82;
    av.armR.rotation.x = sw * 0.82;
    if (av.elbowL) av.elbowL.rotation.x = 0.18 + Math.max(0, Math.sin(phase)) * 0.4 * amt;
    if (av.elbowR) av.elbowR.rotation.x = 0.18 + Math.max(0, Math.sin(phase + Math.PI)) * 0.4 * amt;
    av.bodyGrp.position.y = Math.abs(Math.sin(phase)) * 0.035 * amt;
    if (av.torsoGrp) av.torsoGrp.rotation.x = -0.05 * amt;
  }

  function animWave(av, t, side) {
    av.legL.rotation.x = 0; av.legR.rotation.x = 0;
    if (av.kneeL) av.kneeL.rotation.x = 0;
    if (av.kneeR) av.kneeR.rotation.x = 0;
    if (av.torsoGrp) av.torsoGrp.position.y = 0.88 + Math.sin(t * 2.4) * 0.015;
    if (side === 'L') {
      av.armL.rotation.x = 2.15;
      av.armL.rotation.z = 0.25 + Math.sin(t * 6) * 0.2;
      if (av.elbowL) av.elbowL.rotation.x = 0.65 + Math.sin(t * 6) * 0.25;
      av.armR.rotation.x = 0.05;
      if (av.elbowR) av.elbowR.rotation.x = 0.18;
    } else {
      av.armR.rotation.x = 2.15;
      av.armR.rotation.z = -0.25 - Math.sin(t * 6) * 0.2;
      if (av.elbowR) av.elbowR.rotation.x = 0.65 + Math.sin(t * 6) * 0.25;
      av.armL.rotation.x = 0.05;
      if (av.elbowL) av.elbowL.rotation.x = 0.18;
    }
  }

  function cleanup() {
    for (var i = 0; i < sceneObjs.length; i++) {
      var o = sceneObjs[i];
      if (o && o.parent) o.parent.remove(o);
    }
    sceneObjs = [];
    actors = {};
    props = {};
    if (window.World && World.cineLight) World.cineLight.intensity = 0;
  }

  function showSubs(list, t) {
    var st = '', so = 0;
    for (var i = 0; i < list.length; i++) {
      var q = list[i];
      if (t >= q.a && t <= q.b) {
        st = q.s.slice(0, Math.floor((t - q.a) * 24));
        so = Math.min(1, (q.b - t) / 0.5);
        break;
      }
    }
    var sub = $('introSub');
    if (sub) { sub.textContent = st; sub.style.opacity = so; }
  }

  function introP2Subs() {
    var mc = (window.Net && Net.getName('mc')) || 'Penambang';
    return [
      { a: 0.4, b: 3.8, s: 'Badai besar menghantam perahu layarku di tengah laut...' },
      { a: 4.1, b: 7.4, s: 'Ombak raksasa menghancurkan tiang layar. Semuanya menjadi gelap.' },
      { a: 8.2, b: 11.4, s: 'Aku terbangun terdampar di pasir pantai yang dingin.' },
      { a: 11.8, b: 15.2, s: 'Di sebelah kananku... sebuah kilatan cahaya ungu muncul!' },
      { a: 15.5, b: 18.8, s: mc + ' keluar dari portal itu. Aku segera membangunkannya.' }
    ];
  }

  function introP3Subs() {
    return [
      { a: 0.4, b: 4.0, s: 'Aku menatap permukaan air di dermaga... bayanganku sudah menua.' },
      { a: 4.4, b: 8.4, s: 'Rambutku memutih. Wajahku persis seperti Kakek yang dulu menolongku.' },
      { a: 8.8, b: 12.6, s: 'Sembilan tahun telah berlalu dalam lingkaran waktu yang sama.' },
      { a: 13.0, b: 16.2, s: 'Sekarang giliranku menunggu mereka di rumah tua ini...' }
    ];
  }

  function hasRoleP2() {
    return !!(window.Net && Net.hasRole && Net.hasRole('p2'));
  }

  function end1Subs(role) {
    var mc = (window.Net && Net.getName('mc')) || 'Penambang';
    var p2 = (window.Net && Net.getName('p2')) || 'Si Terdampar';
    var withP2 = hasRoleP2();
    if (role === 'mc') {
      return [
        { a: 0.4, b: 4.2, s: 'Aku melangkah masuk ke dalam portal ungu yang menyilaukan...' },
        { a: 4.8, b: 9.2, s: 'Getaran gua menghilang. Cahaya itu membawaku pulang dengan damai.' },
        { a: 9.8, b: 14.0, s: 'Aku tahu... di pulau itu, mereka juga akan menemukan jalan pulang.' }
      ];
    }
    if (role === 'p3') {
      if (withP2) {
        return [
          { a: 0.4, b: 4.0, s: mc + ' menghilang ke dalam portal. Seketika getaran gua berhenti.' },
          { a: 4.4, b: 8.2, s: 'Aku dan ' + p2 + ' berjalan pulang ke rumah tua di tepi pantai.' },
          { a: 8.6, b: 12.2, s: 'Kami memperbaiki perahu kecil di dermaga hingga layak berlayar.' },
          { a: 12.5, b: 15.6, s: p2 + ' berlayar menjauh, sementara aku melambaikan tangan penuh haru.' },
          { a: 16.0, b: 20.2, s: 'Aku kembali menatap permukaan air di dermaga... bayanganku masih menua.' },
          { a: 20.6, b: 24.5, s: 'Sembilan tahun telah berlalu. Kini aku harus menunggu lagi di rumah tua ini...' }
        ];
      }
      return [
        { a: 0.4, b: 4.2, s: mc + ' menghilang ke dalam portal. Seketika getaran gua berhenti.' },
        { a: 4.6, b: 8.4, s: 'Aku berjalan pulang sendirian menuju rumah tua di tepi pantai.' },
        { a: 8.8, b: 12.8, s: 'Aku menatap permukaan air di dermaga... bayanganku masih menua.' },
        { a: 13.2, b: 17.0, s: 'Sembilan tahun telah berlalu. Kini aku harus menunggu lagi di rumah tua ini...' }
      ];
    }
    return [
      { a: 0.4, b: 4.0, s: mc + ' menghilang ke dalam portal. Seketika getaran gua berhenti.' },
      { a: 4.4, b: 8.6, s: 'Aku dan Kakek berjalan pulang ke rumah tua di tepi pantai.' },
      { a: 9.0, b: 13.4, s: 'Bersama-sama kami memperbaiki perahu kecil di dermaga hingga layak berlayar.' },
      { a: 13.8, b: 17.5, s: p2 + ' berlayar menjauh, sementara Kakek melambaikan tangan penuh haru.' }
    ];
  }

  function end2Subs(role) {
    var mc = (window.Net && Net.getName('mc')) || 'Penambang';
    var p2 = (window.Net && Net.getName('p2')) || 'Si Terdampar';
    if (role === 'p3') {
      return [
        { a: 0.4, b: 3.8, s: 'Tanah longsor menghantam mulut gua... aku melempar shotgun terakhirku.' },
        { a: 4.2, b: 8.2, s: 'Ruhku melayang perlahan ke atas mulut gua tambang.' },
        { a: 8.6, b: 13.2, s: 'Dari atas sana, kulihat ' + mc + ' dan ' + p2 + ' berjalan pulang bersama.' },
        { a: 13.8, b: 18.2, s: 'Kakek: "Akhirnya aku bebas dari time loop itu."' }
      ];
    }
    return [
      { a: 0.4, b: 3.6, s: mc + ': "Tidak! Aku tidak akan meninggalkanmu!"' },
      { a: 4.0, b: 7.8, s: 'Kami berlari keluar menuju mulut gua—BUMM! Tanah longsor menimpa Kakek!' },
      { a: 8.2, b: 12.2, s: mc + ' menangis sejadi-jadinya.' + (hasRoleP2() ? (' ' + p2 + ' menepuk bahunya: "Yang sabar yaa... \uD83D\uDE14"') : '') },
      { a: 12.6, b: 16.4, s: 'Esok harinya... ' + mc + ' kembali ke reruntuhan untuk membawa Kakek pulang.' },
      { a: 16.8, b: 21.2, s: 'Di dekat rumah tua, ' + mc + ' menguburkan Kakek dan menaruh topi tuanya di atas makam.' },
      { a: 21.6, b: 25.8, s: hasRoleP2() ? ('Kami membangun perahu bersama. Saatnya ' + p2 + ' berlayar pergi.') : 'Sejak hari itu, pulau ini terasa jauh lebih sepi.' },
      { a: 26.2, b: 30.2, s: 'Beberapa tahun kemudian, saat memancing, ' + mc + ' melihat bayangannya menua seperti Kakek.' },
      { a: 30.6, b: 34.0, s: 'Seorang anak penambang masuk ke rumah. "Akhirnya kau datang juga, Nak..."' }
    ];
  }

  function setupSceneActors(kind, role, endKind) {
    cleanup();
    var W = window.World, C = window.Chunks;
    if (!W || !C) return;
    var hs = C.at.house, dk = C.at.dock, bs = C.spawn(), mn = C.mine;
    if (W.cineLight) W.cineLight.intensity = 1.25;

    if (kind === 'intro' && role === 'p2') {
      var by = W.height(bs[0], bs[1]);
      props.portal = makePortal(bs[0], by + 1.9, bs[1] - 1.2);
      var mc = spawnAvatar('mc', 'mc', true, 0);
      if (mc) {
        mc.grp.position.set(bs[0], by, bs[1] - 1.0);
        mc.grp.visible = false;
      }
    } else if (kind === 'intro' && role === 'p3') {
      var dz = dk.z + dk.len - 2;
      var dy = W.height(dk.x, dk.z);
      var p3 = spawnAvatar('p3', 'p3', false, 0);
      if (p3) {
        p3.grp.position.set(dk.x, dy + 0.1, dz - 0.6);
        p3.grp.rotation.y = Math.PI; // menghadap laut (+Z)
      }
      var refl = spawnAvatar('refl', 'p3', false, 0.45);
      if (refl) {
        refl.grp.position.set(dk.x, -0.2, dz + 1.5);
        refl.grp.rotation.set(-Math.PI / 2, Math.PI, 0);
      }
    } else if (kind === 'end' && endKind === 1 && role === 'mc') {
      var b = window.Places && Places.battery ? Places.battery() : { x: mn.x, y: W.height(mn.x, mn.z) + 1.4, z: mn.z };
      var fy = b.y - 1.4;
      props.portal = makePortal(b.x, fy + 2.0, b.z - 2.3);
      props.portal.scale.set(1, 1, 1);
      if (props.portalLight) props.portalLight.intensity = 2.6;
      var mcEnd = spawnAvatar('mc', 'mc', false, 0);
      if (mcEnd) { mcEnd.grp.position.set(b.x, fy, b.z + 2.0); mcEnd.grp.rotation.y = 0; }
    } else if (kind === 'end' && endKind === 1 && role !== 'mc') {
      var ey = W.height(dk.x, dk.z) + 0.1;
      var withP2 = hasRoleP2();
      if (withP2 || role === 'p2') {
        var aP2 = spawnAvatar('p2', 'p2', true, 0);
        if (aP2) { aP2.grp.position.set(dk.x - 1.0, ey, dk.z + 18); aP2.grp.rotation.y = 0; }
      }
      var aP3 = spawnAvatar('p3', 'p3', role !== 'p3', 0);
      if (aP3) { aP3.grp.position.set(dk.x + 1.0, ey, dk.z + 18); aP3.grp.rotation.y = 0; }
      if (role === 'p3') {
        var dzE = dk.z + dk.len - 2;
        var reflE = spawnAvatar('refl', 'p3', false, 0.45);
        if (reflE) {
          reflE.grp.position.set(dk.x, -0.2, dzE + 1.5);
          reflE.grp.rotation.set(-Math.PI / 2, Math.PI, 0);
          reflE.grp.visible = false;
        }
      }
    } else if (kind === 'end' && endKind === 2) {
      var my = W.height(mn.x, mn.z);
      props.rocks = makeRocks(mn.x, my, mn.z + 2.5);
      var gyH = W.height(hs.x + 6.5, hs.z + 3.5);
      props.grave = makeGrave(hs.x + 6.5, gyH, hs.z + 3.5);
      var kakek = spawnAvatar('p3', 'p3', role !== 'p3', 0);
      if (kakek) {
        kakek.grp.position.set(mn.x + 0.8, my, mn.z + 3.0);
        kakek.grp.rotation.y = Math.PI;
      }
      var mc2 = spawnAvatar('mc', 'mc', true, 0);
      if (mc2) { mc2.grp.position.set(mn.x - 0.8, my, mn.z + 7.2); mc2.grp.rotation.y = Math.PI; }
      if (hasRoleP2() || role === 'p2') {
        var p22 = spawnAvatar('p2', 'p2', true, 0);
        if (p22) { p22.grp.position.set(mn.x + 0.7, my, mn.z + 7.8); p22.grp.rotation.y = Math.PI; }
      }
      if (role === 'p3') {
        var ghost = spawnAvatar('ghost', 'p3', false, 0.55);
        if (ghost) {
          ghost.grp.position.set(mn.x + 0.8, my + 0.2, mn.z + 3.0);
          ghost.grp.visible = false;
        }
      }
    }
  }

  function startCutscene(kind, role, endKind, onDone) {
    var subs, dur;
    if (kind === 'intro') {
      if (role === 'p2') { subs = introP2Subs(); dur = 19.2; }
      else { subs = introP3Subs(); dur = 16.6; }
    } else {
      if (endKind === 1) { subs = end1Subs(role); dur = role === 'mc' ? 14.5 : (role === 'p3' ? (hasRoleP2() ? 25.0 : 17.5) : 18.0); }
      else { subs = end2Subs(role); dur = role === 'p3' ? 19.0 : 34.6; }
    }
    setupSceneActors(kind, role, endKind || 1);
    active = { kind: kind, role: role, endKind: endKind || 1, t: 0, dur: dur, subs: subs, onDone: onDone };
    $('intro').classList.add('on');
    $('introBlack').style.opacity = kind === 'intro' ? 1 : 0;
    $('introText').textContent = '';
    $('introSub').textContent = '';
    $('introFlash').style.opacity = 0;
    $('hud').style.visibility = 'hidden';
  }

  function finish() {
    if (!active) return;
    var cb = active.onDone;
    active = null;
    cleanup();
    $('intro').classList.remove('on');
    $('introBlack').style.opacity = 0;
    $('introFlash').style.opacity = 0;
    $('introSub').textContent = '';
    $('introText').textContent = '';
    $('scene').style.filter = '';
    $('hud').style.visibility = '';
    if (cb) cb();
  }

  function skip() {
    if (!active) return;
    finish();
  }

  function update(dt) {
    if (!active) return null;
    active.t += dt;
    var t = active.t, dur = active.dur, role = active.role;
    showSubs(active.subs, t);

    var bk = 0, fl = 0;
    if (active.kind === 'intro') {
      if (role === 'p2') {
        bk = t < 7.8 ? 0.92 - Math.abs(Math.sin(t * 2.1)) * 0.25 : Math.max(0, 1 - (t - 7.8) / 2.2);
        fl = t > 11.6 && t < 12.6 ? Math.max(0, 1 - Math.abs(t - 12.1) / 0.5) * 0.75 : 0;
      } else {
        bk = t < 1.2 ? 1 - t / 1.2 : (t > dur - 1.2 ? (t - (dur - 1.2)) / 1.2 : 0);
      }
    } else {
      bk = t < 0.8 ? 1 - t / 0.8 : (t > dur - 1.5 ? (t - (dur - 1.5)) / 1.5 : 0);
      if (active.endKind === 2 && t > 3.8 && t < 4.7) fl = Math.max(0, 1 - Math.abs(t - 4.2) / 0.45) * 0.65;
    }
    $('introBlack').style.opacity = Math.max(0, Math.min(1, bk));
    $('introFlash').style.opacity = Math.max(0, Math.min(1, fl));

    var W = window.World, C = window.Chunks;
    var cam = null;
    if (W && C) {
      var hs = C.at.house, dk = C.at.dock, bs = C.spawn(), mn = C.mine;
      if (active.kind === 'intro' && role === 'p2') {
        var by = W.height(bs[0], bs[1]);
        // Portal ungu muncul & MC Ultra Avatar keluar berjalan menuju pantai
        if (props.portal) {
          var ps = t > 11.4 ? Math.min(1, (t - 11.4) / 0.9) * (1 + Math.sin(t * 6) * 0.05) : 0.01;
          var closeP = t > 16.5 ? Math.max(0.01, 1 - (t - 16.5) / 1.6) : 1;
          props.portal.scale.set(ps * closeP, ps * closeP, ps * closeP);
          if (props.portalLight) props.portalLight.intensity = 2.6 * ps * closeP;
        }
        if (actors.mc && t > 12.1) {
          actors.mc.grp.visible = true;
          var wu = sm(12.1, 16.2, t);
          var mx = lerp(bs[0], bs[0] + 1.4, wu);
          var mz = lerp(bs[1] - 1.0, bs[1] + 0.9, wu);
          actors.mc.grp.position.set(mx, W.height(mx, mz), mz);
          faceTo(actors.mc, bs[0] + 4, bs[1] + 0.5);
          animWalk(actors.mc, t * 7.2, wu < 1 ? 1 : 0);
        }
        // Kamera bangun di pantai lalu menoleh ke kanan ~4m melihat MC keluar portal
        var pan = sm(10.5, 13.5, t);
        cam = [bs[0] + 4, by + 1.2 + pan * 0.45, bs[1] + 0.8, lerp(bs[0] + 4, bs[0] + 0.3, pan), by + 1.35, lerp(bs[1] - 4, bs[1] - 0.3, pan)];
        if (W.cineLight) W.cineLight.position.set(bs[0] + 1.5, by + 3.2, bs[1] + 1.8);
      } else if (active.kind === 'intro' && role === 'p3') {
        var dz = dk.z + dk.len - 2;
        var dy = W.height(dk.x, dk.z);
        if (actors.p3) {
          actors.p3.headGrp.rotation.x = 0.32 + Math.sin(t * 1.1) * 0.05;
          actors.p3.bodyGrp.position.y = Math.sin(t * 2.0) * 0.015;
        }
        if (actors.refl) {
          actors.refl.grp.position.y = -0.22 + Math.sin(t * 2.5) * 0.03;
        }
        cam = [dk.x + 2.8, dy + 2.4, dz - 2.6, dk.x, dy + 0.85, dz + 1.8];
        if (W.cineLight) W.cineLight.position.set(dk.x + 2, dy + 3.8, dz - 1);
      } else if (active.kind === 'end' && active.endKind === 1 && role === 'mc') {
        var b = window.Places && Places.battery ? Places.battery() : { x: mn.x, y: W.height(mn.x, mn.z) + 1.4, z: mn.z };
        var fy = b.y - 1.4;
        var u = sm(0.8, 9.5, t);
        if (actors.mc) {
          actors.mc.grp.position.set(b.x, fy, lerp(b.z + 2.4, b.z - 2.0, u));
          actors.mc.grp.rotation.y = 0;
          animWalk(actors.mc, t * 5.2, u < 0.95 ? 0.9 : 0);
        }
        if (props.portalLight) props.portalLight.intensity = 2.6 + u * 3.5;
        cam = [b.x + 2.2, fy + 1.85, b.z + 4.4 - u * 1.4, b.x, fy + 1.5, b.z - 2.0];
        if (W.cineLight) W.cineLight.position.set(b.x + 1.5, fy + 3.0, b.z + 2.5);
      } else if (active.kind === 'end' && active.endKind === 1 && role !== 'mc') {
        var hy = W.height(dk.x, dk.z) + 0.1;
        var withP2 = hasRoleP2();
        var reflAt = role === 'p3' ? (withP2 ? 15.6 : 8.4) : 999;
        if (t < reflAt) {
          if (actors.refl) actors.refl.grp.visible = false;
          if (actors.p2) {
            var sail = sm(withP2 && role === 'p3' ? 11.8 : 12.2, withP2 && role === 'p3' ? 15.4 : 17.5, t);
            actors.p2.grp.visible = true;
            actors.p2.grp.position.set(dk.x - 1.0, hy, dk.z + 18 + sail * 10);
            actors.p2.grp.rotation.y = Math.PI;
            if (sail > 0.05) animWave(actors.p2, t, 'R');
            else animWalk(actors.p2, t * 5.5, sm(4.5, 9.0, t) < 1 ? 0.6 : 0);
          }
          if (actors.p3) {
            actors.p3.grp.position.set(dk.x + (withP2 || role === 'p2' ? 1.0 : 0), hy, dk.z + 18);
            actors.p3.grp.rotation.y = Math.PI;
            if (withP2 || role === 'p2') animWave(actors.p3, t, 'L');
            else animWalk(actors.p3, t * 4.8, sm(4.2, 8.2, t) < 1 ? 0.7 : 0);
          }
          cam = [dk.x + 4.8, hy + 2.5, dk.z + 25.5, dk.x, hy + 1.3, dk.z + 18.5];
          if (W.cineLight) W.cineLight.position.set(dk.x + 3, hy + 4.2, dk.z + 24);
        } else {
          // Callback cutscene awal Kakek: menatap pantulan dirinya yang menua di air dermaga
          var dzE = dk.z + dk.len - 2;
          if (actors.p2) actors.p2.grp.visible = false;
          if (actors.p3) {
            actors.p3.grp.position.set(dk.x, hy, dzE - 0.6);
            actors.p3.grp.rotation.y = Math.PI;
            actors.p3.armL.rotation.x = 0.05;
            actors.p3.armR.rotation.x = 0.05;
            actors.p3.armL.rotation.z = 0;
            actors.p3.armR.rotation.z = 0;
            actors.p3.headGrp.rotation.x = 0.34 + Math.sin(t * 1.1) * 0.05;
            actors.p3.bodyGrp.position.y = Math.sin(t * 2.0) * 0.015;
          }
          if (actors.refl) {
            actors.refl.grp.visible = true;
            actors.refl.grp.position.y = -0.22 + Math.sin(t * 2.5) * 0.03;
          }
          cam = [dk.x + 2.8, hy + 2.3, dzE - 2.6, dk.x, hy + 0.75, dzE + 1.8];
          if (W.cineLight) W.cineLight.position.set(dk.x + 2, hy + 3.7, dzE - 1);
        }
      } else if (active.kind === 'end' && active.endKind === 2) {
        var my = W.height(mn.x, mn.z);
        var gravePhase = role !== 'p3' && t >= 15.8;
        if (!gravePhase) {
          if (props.grave) props.grave.visible = false;
          var lu = sm(3.8, 5.6, t);
          if (props.rocks) {
            props.rocks.forEach(function (r, idx) {
              r.visible = t >= 3.6;
              r.position.y = lerp(my + 7 + (idx % 3) * 1.4, my + 0.45 + Math.floor(idx / 4) * 0.72, lu);
            });
          }
          if (actors.p3) {
            actors.p3.grp.position.set(mn.x + 0.8, my - lu * 0.85, mn.z + 3.0);
          }
          var walkAway = sm(8.5, 15.5, t);
          if (actors.mc) {
            actors.mc.grp.position.set(mn.x - 0.8, my, mn.z + 7.2 + walkAway * 16);
            if (t < 8.5) {
              faceTo(actors.mc, mn.x + 0.8, mn.z + 3.0);
              actors.mc.bodyGrp.position.y = t > 7.0 ? -0.25 : 0;
            } else {
              actors.mc.grp.rotation.y = Math.PI;
              animWalk(actors.mc, t * 6.8, walkAway < 1 ? 1 : 0);
            }
          }
          if (actors.p2) {
            actors.p2.grp.position.set(mn.x + 0.7, my, mn.z + 7.8 + walkAway * 16);
            if (t < 8.5) {
              faceTo(actors.p2, mn.x - 0.8, mn.z + 7.2);
              actors.p2.armL.rotation.x = t > 7.0 ? -1.1 : 0;
            } else {
              actors.p2.grp.rotation.y = Math.PI;
              animWalk(actors.p2, t * 6.8 + 0.4, walkAway < 1 ? 1 : 0);
            }
          }
          if (role === 'p3') {
            var rise = sm(3.8, 10.5, t);
            if (actors.ghost && t >= 4.0) {
              actors.ghost.grp.visible = true;
              actors.ghost.grp.position.set(mn.x + 0.8, my + 0.4 + rise * 9.5, mn.z + 3.0 + rise * 4);
              actors.ghost.grp.rotation.y = Math.PI;
              actors.ghost.armL.rotation.x = -0.35;
              actors.ghost.armR.rotation.x = -0.35;
            }
            cam = [mn.x + Math.sin(t * 0.25) * 4.5, my + 4.2 + rise * 13, mn.z + 18 + rise * 11, mn.x, my + 1.6, mn.z + 12 + walkAway * 10];
          } else {
            cam = [mn.x + 4.2, my + 2.4, mn.z + 12.8 + walkAway * 8, mn.x, my + 1.35, mn.z + 5.2 + walkAway * 10];
          }
          if (W.cineLight) W.cineLight.position.set(mn.x + 2, my + 5, mn.z + 11);
        } else {
          // Adegan Kuburan Kakek di dekat rumah tua sebelum MC menua
          var gx = hs.x + 6.5, gz = hs.z + 3.5, gy = W.height(gx, gz);
          if (props.grave) props.grave.visible = true;
          if (actors.mc) {
            actors.mc.grp.position.set(gx - 0.5, gy, gz + 1.85);
            faceTo(actors.mc, gx, gz - 0.2);
            actors.mc.headGrp.rotation.x = 0.28 + Math.sin(t * 1.3) * 0.04;
            actors.mc.bodyGrp.position.y = Math.sin(t * 1.8) * 0.012;
            actors.mc.armL.rotation.x = 0.06; actors.mc.armR.rotation.x = 0.06;
            if (actors.mc.kneeL) actors.mc.kneeL.rotation.x = 0;
            if (actors.mc.kneeR) actors.mc.kneeR.rotation.x = 0;
          }
          if (actors.p2) {
            actors.p2.grp.position.set(gx + 0.9, gy, gz + 2.0);
            faceTo(actors.p2, gx, gz - 0.2);
            actors.p2.headGrp.rotation.x = 0.22;
            actors.p2.armL.rotation.x = 0.04; actors.p2.armR.rotation.x = 0.04;
            if (actors.p2.kneeL) actors.p2.kneeL.rotation.x = 0;
            if (actors.p2.kneeR) actors.p2.kneeR.rotation.x = 0;
          }
          var slowPan = sm(16.0, 26.0, t);
          cam = [gx + lerp(3.4, 2.2, slowPan), gy + 2.1, gz + lerp(4.6, 3.8, slowPan), gx, gy + 0.75, gz + 0.2];
          if (W.cineLight) W.cineLight.position.set(gx + 2, gy + 4.0, gz + 3.5);
        }
      }
    }

    if (t >= dur) {
      finish();
      return null;
    }
    return cam;
  }

  function reset() {
    hasHammer = false;
    active = null;
    cleanup();
  }

  window.MpStory = {
    startIntro: function (role, onDone) { startCutscene('intro', role, 1, onDone); },
    startEnding: function (endKind, role, onDone) { startCutscene('end', role, endKind, onDone); },
    update: update,
    skip: skip,
    busy: function () { return !!active; },
    reset: reset,
    hasHammer: function () { return hasHammer; },
    giveHammer: function () { hasHammer = true; }
  };
})();
