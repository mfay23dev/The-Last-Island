// Shotgun Kakek (p3) — First-Person viewmodel, Bidik (ADS), Tembak, Reload, Audio & Sync Mabar
// Self-inject CSS & HUD sehingga tidak perlu ubah style.css.
(function () {
  var W = window.World;
  var MAG_SIZE = 6;
  var hasGun = false;
  var ammo = MAG_SIZE;
  var reserve = 12;
  var aiming = false;
  var aimT = 0;       // 0..1 interpolasi ADS
  var fireCd = 0;
  var recoilT = 0;    // 0..1 hentakan tembak
  var pumpT = 0;      // 0..1 animasi kokang
  var flashT = 0;     // 0..1 kilat moncong
  var reloadT = 0;    // >0 sedang reload
  var hitMarkT = 0;   // >0 tanda kena zombie
  var baseFov = 70;
  var vm = null, vmPump = null, vmFlash = null, vmLight = null;
  var uiBuilt = false, noteFn = null, onAmmoBonus = null;
  var ac = null;

  // ---------- Inject CSS & HUD ----------
  function injectUI() {
    if (uiBuilt) return;
    uiBuilt = true;
    var st = document.createElement('style');
    st.textContent = [
      '#btnAim{position:fixed;right:108px;bottom:146px;z-index:22;width:62px;height:62px;border-radius:50%;',
      'border:2px solid rgba(255,215,130,.75);background:rgba(20,24,28,.62);color:#fff;font-size:20px;',
      'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;',
      'backdrop-filter:blur(4px);touch-action:none;user-select:none;box-shadow:0 4px 14px rgba(0,0,0,.4)}',
      '#btnAim small{font-size:9px;letter-spacing:.4px;font-weight:700;opacity:.92}',
      '#btnAim.on{background:rgba(220,120,30,.78);border-color:#ffe599;box-shadow:0 0 18px rgba(255,180,60,.65)}',
      '#btnReload{position:fixed;right:18px;bottom:220px;z-index:22;min-width:74px;height:36px;padding:0 10px;',
      'border-radius:18px;border:1.5px solid rgba(255,255,255,.45);background:rgba(18,22,26,.68);color:#ffe599;',
      'font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:4px;',
      'backdrop-filter:blur(4px);touch-action:none;user-select:none}',
      '#btnReload.empty{border-color:#ff6b6b;color:#ff8a8a;animation:sgPulse .8s infinite alternate}',
      '@keyframes sgPulse{from{transform:scale(1)}to{transform:scale(1.07)}}',
      '#sgReticle{position:fixed;left:50%;top:50%;width:0;height:0;pointer-events:none;z-index:19}',
      '#sgReticle i{position:absolute;background:rgba(255,255,255,.9);box-shadow:0 0 3px #000}',
      '#sgReticle .t{width:2px;height:10px;left:-1px;top:calc(-1 * var(--sp,16px) - 10px)}',
      '#sgReticle .b{width:2px;height:10px;left:-1px;top:var(--sp,16px)}',
      '#sgReticle .l{width:10px;height:2px;top:-1px;left:calc(-1 * var(--sp,16px) - 10px)}',
      '#sgReticle .r{width:10px;height:2px;top:-1px;left:var(--sp,16px)}',
      '#sgHit{position:fixed;left:50%;top:50%;width:24px;height:24px;margin:-12px 0 0 -12px;',
      'pointer-events:none;z-index:20;opacity:0;transform:scale(1.2);transition:opacity .08s}',
      '#sgHit:before,#sgHit:after{content:"";position:absolute;left:11px;top:0;width:2.5px;height:24px;',
      'background:#ff5252;box-shadow:0 0 6px rgba(255,60,60,.9);border-radius:2px}',
      '#sgHit:before{transform:rotate(45deg)}#sgHit:after{transform:rotate(-45deg)}',
      '#btnAim[hidden],#btnReload[hidden],#sgReticle[hidden]{display:none!important}',
      '#sgFlash{position:fixed;inset:0;pointer-events:none;z-index:18;',
      'background:radial-gradient(circle at 55% 60%,rgba(255,215,120,.42),rgba(255,140,40,.08) 40%,transparent 70%);opacity:0}'
    ].join('');
    document.head.appendChild(st);

    var bAim = document.createElement('button');
    bAim.id = 'btnAim';
    bAim.hidden = true; bAim.style.display = 'none';
    bAim.innerHTML = '<span>\uD83C\uDFAF</span><small>Bidik</small>';
    bAim.addEventListener('touchstart', function (e) { e.preventDefault(); toggleAim(); }, { passive: false });
    bAim.addEventListener('click', function (e) { if (e.detail) toggleAim(); });
    document.body.appendChild(bAim);

    var bRel = document.createElement('button');
    bRel.id = 'btnReload';
    bRel.hidden = true; bRel.style.display = 'none';
    bRel.textContent = '\uD83D\uDD2B 6/12';
    bRel.addEventListener('touchstart', function (e) { e.preventDefault(); startReload(); }, { passive: false });
    bRel.addEventListener('click', function (e) { if (e.detail) startReload(); });
    document.body.appendChild(bRel);

    var ret = document.createElement('div');
    ret.id = 'sgReticle';
    ret.hidden = true; ret.style.display = 'none';
    ret.innerHTML = '<i class="t"></i><i class="b"></i><i class="l"></i><i class="r"></i>';
    document.body.appendChild(ret);

    var hm = document.createElement('div');
    hm.id = 'sgHit';
    document.body.appendChild(hm);

    var fl = document.createElement('div');
    fl.id = 'sgFlash';
    document.body.appendChild(fl);

    window.addEventListener('keydown', function (e) {
      if (e.code === 'KeyR' && hasGun) startReload();
      if (e.code === 'KeyQ' && hasGun) toggleAim();
    });
  }

  // ---------- Audio (Web Audio API murni) ----------
  function getAC() {
    if (!ac) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) ac = new Ctx();
    }
    if (ac && ac.state === 'suspended') {
      try { ac.resume(); } catch (e) {}
    }
    return ac;
  }

  function playBoom(volScale) {
    var ctx = getAC();
    if (!ctx) return;
    var v = volScale == null ? 1 : Math.max(0.05, Math.min(1, volScale));
    var now = ctx.currentTime;

    // Noise burst (ledakan bubuk mesiu)
    var len = Math.floor(ctx.sampleRate * 0.28);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.9);
    }
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1600, now);
    filt.frequency.exponentialRampToValueAtTime(180, now + 0.26);
    var gn = ctx.createGain();
    gn.gain.setValueAtTime(0.65 * v, now);
    gn.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(filt); filt.connect(gn); gn.connect(ctx.destination);
    src.start(now);

    // Sub punch (dentuman bass)
    var osc = ctx.createOscillator();
    var og = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    og.gain.setValueAtTime(0.55 * v, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(og); og.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.2);
  }

  function playPump() {
    var ctx = getAC();
    if (!ctx) return;
    var now = ctx.currentTime;
    [0, 0.13].forEach(function (off, idx) {
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 520 : 680, now + off);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 190 : 280, now + off + 0.055);
      g.gain.setValueAtTime(0.11, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.065);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now + off); osc.stop(now + off + 0.07);
    });
  }

  function playClick() {
    var ctx = getAC();
    if (!ctx) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.03);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.05);
  }

  // ---------- 3D First-Person Shotgun Viewmodel ----------
  function buildVM() {
    if (vm || !W || !W.camera) return;
    baseFov = W.camera.fov || 70;
    vm = new THREE.Group();
    var mWood = new THREE.MeshLambertMaterial({ color: 0x6b3f20, depthTest: false });
    var mMetal = new THREE.MeshLambertMaterial({ color: 0x262b30, depthTest: false });
    var mSteel = new THREE.MeshLambertMaterial({ color: 0x5c646c, depthTest: false });
    var mBrass = new THREE.MeshBasicMaterial({ color: 0xffd56a, depthTest: false });

    // Popor kayu
    var stock = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.095, 0.34), mWood);
    stock.position.set(0, -0.04, 0.22); stock.rotation.x = -0.1; vm.add(stock);

    // Receiver (badan utama)
    var rec = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.082, 0.22), mMetal);
    rec.position.set(0, 0, -0.02); vm.add(rec);

    // Laras ganda / tebal + tabung bawah
    var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.023, 0.56, 10), mMetal);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.026, -0.39); vm.add(barrel);

    var tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 8), mSteel);
    tube.rotation.x = Math.PI / 2; tube.position.set(0, -0.012, -0.33); vm.add(tube);

    // Pisir depan (iron sight kuningan buat bidik)
    var sight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.016), mBrass);
    sight.position.set(0, 0.056, -0.63); vm.add(sight);

    // Pegangan kokang (pump grip)
    vmPump = new THREE.Group();
    var grip = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.054, 0.17), mWood);
    grip.position.set(0, -0.018, -0.34);
    vmPump.add(grip);
    vm.add(vmPump);

    // Kilat moncong (muzzle flash)
    vmFlash = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.28, 7),
      new THREE.MeshBasicMaterial({ color: 0xffd26a, transparent: true, opacity: 0.92, depthTest: false })
    );
    vmFlash.rotation.x = -Math.PI / 2;
    vmFlash.position.set(0, 0.026, -0.78);
    vmFlash.visible = false;
    vm.add(vmFlash);

    vmLight = new THREE.PointLight(0xffb44a, 0, 12);
    vmLight.position.set(0, 0.04, -0.82);
    vm.add(vmLight);

    vm.traverse(function (o) { if (o.isMesh) o.renderOrder = 1000; });
    vm.visible = false;
    W.camera.add(vm);
  }

  // ---------- Kontrol ----------
  function toggleAim() {
    if (!hasGun || reloadT > 0) return;
    aiming = !aiming;
    var b = document.getElementById('btnAim');
    if (b) b.classList.toggle('on', aiming);
  }

  function startReload() {
    if (!hasGun || reloadT > 0) return;
    var totalReserve = reserve + (onAmmoBonus ? onAmmoBonus('get') : 0);
    if (ammo >= MAG_SIZE) return;
    if (totalReserve <= 0) {
      playClick();
      if (noteFn) noteFn('Peluru habis! Cari kotak peluru di kota.');
      return;
    }
    aiming = false;
    reloadT = 1.25;
    playPump();
    if (noteFn) noteFn('Mengisi ulang shotgun...');
  }

  function finishReload() {
    var need = MAG_SIZE - ammo;
    var takeRes = Math.min(need, reserve);
    ammo += takeRes;
    reserve -= takeRes;
    need = MAG_SIZE - ammo;
    if (need > 0 && onAmmoBonus) {
      var extra = onAmmoBonus('take', need);
      ammo += extra;
    }
    playPump();
    updAmmoHud();
  }

  function updAmmoHud() {
    var b = document.getElementById('btnReload');
    if (!b) return;
    var totalRes = reserve + (onAmmoBonus ? onAmmoBonus('get') : 0);
    b.textContent = reloadT > 0 ? 'Reload...' : ('\uD83D\uDD2B ' + ammo + '/' + totalRes);
    b.classList.toggle('empty', ammo === 0 && reloadT <= 0);
  }

  function unlock(silent) {
    if (hasGun) return;
    hasGun = true;
    ammo = MAG_SIZE;
    reserve = Math.max(reserve, 12);
    injectUI();
    buildVM();
    updAmmoHud();
    if (!silent && noteFn) noteFn('\uD83D\uDD2B Shotgun Kakek siap! Tekan 🎯 Bidik & Tembak.');
  }

  function fire(p) {
    if (!hasGun || fireCd > 0 || reloadT > 0) return false;
    if (ammo <= 0) {
      playClick();
      startReload();
      return false;
    }
    ammo--;
    fireCd = 0.72;
    recoilT = 1;
    pumpT = 1;
    flashT = 1;
    playBoom(1);

    // Hitung arah tembak dari yaw & pitch kamera
    var cp = Math.cos(p.pitch || 0), sp = Math.sin(p.pitch || 0);
    var fx = -Math.sin(p.yaw || 0) * cp;
    var fy = sp;
    var fz = -Math.cos(p.yaw || 0) * cp;
    // Efek partikel api moncong & asap tembakan shotgun
    if (W && W.fx && W.fx.muzzleFlash) {
      var eyeY = (p.y || 1.6) - (p.drop || 0) - 0.12;
      W.fx.muzzleFlash(
        { x: p.x + fx * 0.95, y: eyeY + fy * 0.95, z: p.z + fz * 0.95 },
        { x: fx, y: fy, z: fz }
      );
    }

    // 7 butir pellet dengan spread (lebih rapat saat membidik!)
    var hitCount = 0;
    if (window.Zombies && Zombies.all) {
      var list = Zombies.all();
      var spread = aiming ? 0.045 : 0.115;
      var range = aiming ? 34 : 24;
      for (var i = 0; i < list.length; i++) {
        var z = list[i];
        if (!z || z.state === 'dead' || z.state === 'gone') continue;
        var dx = z.x - p.x;
        var dz = z.z - p.z;
        var dy = (z.y + 1.05) - (p.y - (p.drop || 0));
        var d = Math.hypot(dx, dy, dz);
        if (d < 0.5 || d > range) continue;
        var dot = (dx * fx + dy * fy + dz * fz) / d;
        var cone = 1 - spread - (0.7 / d);
        if (dot > cone) {
          var falloff = Math.max(0.35, 1 - d / (range * 1.15));
          var dmg = Math.round((aiming ? 95 : 78) * falloff);
          z.hp -= dmg;
          z.stun = 0.6;
          var hd = Math.hypot(dx, dz) || 1;
          z.x += (dx / hd) * 1.3;
          z.z += (dz / hd) * 1.3;
          if (z.state === 'idle') z.state = 'chase';
          if (z.hp <= 0) {
            z.state = 'dead';
            z.fall = 0;
            z.t = 12;
            if (Zombies.countKill) Zombies.countKill();
          }
          if (W && W.fx && W.fx.hit) {
            W.fx.hit({ x: z.x, y: (z.y || 0) + 1.05, z: z.z }, 'blood');
          }
          hitCount++;
        }
      }
      if (hitCount > 0) {
        hitMarkT = 1;
        if (Zombies.thud) Zombies.thud();
      }
    }

    // Kirim suara tembakan ke pemain lain di server mabar
    if (window.Net && Net.active && Net.active() && Net.sendEvent) {
      Net.sendEvent({ t: 'shot', x: Math.round(p.x), z: Math.round(p.z), fromRole: Net.role() });
    }

    updAmmoHud();
    return true;
  }

  function onRemoteShot(ev, p) {
    if (!ev || !p) return;
    var d = Math.hypot((ev.x || 0) - p.x, (ev.z || 0) - p.z);
    if (d < 120) {
      var vol = Math.max(0.08, Math.pow(1 - d / 120, 1.4) * 0.75);
      playBoom(vol);
    }
  }

  function update(p, dt, activeTool, hiddenState) {
    injectUI();
    // Di mode mabar sebagai Kakek (p3), otomatis buka shotgun begitu sudah di misi gua atau dekat gua/rumah
    if (!hasGun && window.Net && Net.active && Net.active() && Net.role && Net.role() === 'p3') {
      var M = window.Chunks && Chunks.mine;
      var nearMine = M && Math.hypot(p.x - M.x, p.z - M.z) < 75;
      var npcStage = window.NPC && NPC.stage ? NPC.stage() : 0;
      if (nearMine || npcStage >= 4) unlock(false);
    }

    var holding = hasGun && activeTool === 'shotgun' && !hiddenState;
    if (!holding && aiming) aiming = false;

    aimT += ((holding && aiming ? 1 : 0) - aimT) * Math.min(1, dt * 11);
    fireCd = Math.max(0, fireCd - dt);
    recoilT = Math.max(0, recoilT - dt * 4.5);
    pumpT = Math.max(0, pumpT - dt * 1.9);
    flashT = Math.max(0, flashT - dt * 14);
    hitMarkT = Math.max(0, hitMarkT - dt * 5);

    if (reloadT > 0) {
      reloadT -= dt;
      if (reloadT <= 0) {
        reloadT = 0;
        finishReload();
      }
      updAmmoHud();
    }

    // FOV Zoom saat membidik (ADS)
    if (W && W.camera) {
      var wantFov = baseFov - aimT * 24 + recoilT * 2.5;
      if (Math.abs(W.camera.fov - wantFov) > 0.05) {
        W.camera.fov = wantFov;
        W.camera.updateProjectionMatrix();
      }
    }

    // Posisi viewmodel 3D Shotgun
    if (!vm && holding) buildVM();
    if (vm) {
      vm.visible = holding;
      if (holding) {
        var x = 0.25 * (1 - aimT);
        var y = -0.23 + aimT * 0.145 - (reloadT > 0 ? Math.sin(reloadT * Math.PI) * 0.12 : 0);
        var z = -0.34 + aimT * 0.06 + recoilT * 0.12;
        vm.position.set(x, y, z);
        vm.rotation.set(
          recoilT * 0.26 - (reloadT > 0 ? 0.35 : 0),
          (1 - aimT) * -0.06,
          recoilT * 0.04
        );
        if (vmPump) {
          var pp = (pumpT > 0.15 && pumpT < 0.72) ? Math.sin(((pumpT - 0.15) / 0.57) * Math.PI) : 0;
          vmPump.position.z = pp * 0.095;
        }
        if (vmFlash) vmFlash.visible = flashT > 0.1;
        if (vmLight) vmLight.intensity = flashT > 0.1 ? flashT * 3.5 : 0;
      }
    }

    // Update UI HUD
    var bAim = document.getElementById('btnAim');
    var bRel = document.getElementById('btnReload');
    var ret = document.getElementById('sgReticle');
    var hm = document.getElementById('sgHit');
    var fl = document.getElementById('sgFlash');
    if (bAim) { bAim.hidden = !holding; bAim.style.display = holding ? 'flex' : 'none'; bAim.classList.toggle('on', aiming); }
    if (bRel) { bRel.hidden = !holding; bRel.style.display = holding ? 'flex' : 'none'; updAmmoHud(); }
    if (ret) {
      ret.hidden = !holding; ret.style.display = holding ? 'block' : 'none';
      var sp = Math.round(18 - aimT * 10 + recoilT * 16);
      ret.style.setProperty('--sp', sp + 'px');
    }
    if (hm) {
      hm.style.opacity = hitMarkT > 0 ? String(Math.min(1, hitMarkT * 1.6)) : '0';
      hm.style.transform = 'scale(' + (1 + hitMarkT * 0.35).toFixed(2) + ')';
    }
    if (fl) fl.style.opacity = flashT > 0 ? String(flashT * 0.65) : '0';
  }

  function reset() {
    hasGun = false;
    ammo = MAG_SIZE;
    reserve = 12;
    aiming = false;
    aimT = 0;
    fireCd = 0;
    recoilT = 0;
    pumpT = 0;
    flashT = 0;
    reloadT = 0;
    hitMarkT = 0;
    if (vm) vm.visible = false;
    if (W && W.camera) {
      W.camera.fov = baseFov;
      W.camera.updateProjectionMatrix();
    }
    var ids = ['btnAim', 'btnReload', 'sgReticle'];
    ids.forEach(function (id) { var el = document.getElementById(id); if (el) { el.hidden = true; el.style.display = 'none'; } });
  }

  window.Shotgun = {
    init: function (opts) {
      noteFn = opts && opts.note;
      onAmmoBonus = opts && opts.ammo;
      injectUI();
    },
    has: function () { return hasGun; },
    unlock: unlock,
    fire: fire,
    reload: startReload,
    toggleAim: toggleAim,
    aiming: function () { return aiming; },
    onRemoteShot: onRemoteShot,
    update: update,
    reset: reset
  };
})();