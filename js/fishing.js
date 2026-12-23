// Mini-game pancingan ala Fish It khusus Kakek (Player 3) saat mabar
// Dilengkapi joran, tali 3D, pelampung, animasi dapat ikan (rarity glow + sunburst),
// bentuk ikan SVG unik tiap spesies, serta Buku Ikan (Koleksi/Index) tersimpan otomatis.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var DEX_KEY = 'tli_fish_dex_v1';

  var FISH_LIST = [
    { id: 'teri', name: 'Ikan Teri', rarity: 'Biasa', color: '#cfd8dc', w: [0.2, 0.9], minLuck: 0 },
    { id: 'baronang', name: 'Ikan Baronang', rarity: 'Biasa', color: '#cfd8dc', w: [0.5, 1.8], minLuck: 0 },
    { id: 'badut', name: 'Ikan Badut', rarity: 'Biasa', color: '#cfd8dc', w: [0.3, 1.1], minLuck: 0 },
    { id: 'kakap', name: 'Ikan Kakap Merah', rarity: 'Bagus', color: '#8bc34a', w: [1.2, 3.6], minLuck: 0.2 },
    { id: 'tongkol', name: 'Ikan Tongkol', rarity: 'Bagus', color: '#8bc34a', w: [1.5, 4.4], minLuck: 0.2 },
    { id: 'pari', name: 'Ikan Pari', rarity: 'Langka', color: '#4fc3f7', w: [3.2, 9.8], minLuck: 0.42 },
    { id: 'tuna', name: 'Tuna Sirip Kuning', rarity: 'Langka', color: '#4fc3f7', w: [4.0, 12.5], minLuck: 0.48 },
    { id: 'hiu', name: 'Hiu Karang', rarity: 'Epik', color: '#ba68c8', w: [8.5, 22.0], minLuck: 0.65 },
    { id: 'marlin', name: 'Ikan Marlin', rarity: 'Legenda', color: '#ff9800', w: [12.0, 29.0], minLuck: 0.78 },
    { id: 'coelacanth', name: 'Coelacanth Purba', rarity: 'Mitos', color: '#ffd54f', w: [18.0, 42.0], minLuck: 0.88 }
  ];

  // ---------- Simpanan Buku Ikan (Fish Index) ----------
  function readDex() {
    try {
      var d = JSON.parse(localStorage.getItem(DEX_KEY));
      return (d && typeof d === 'object') ? d : {};
    } catch (e) { return {}; }
  }
  function saveDex(d) {
    try { localStorage.setItem(DEX_KEY, JSON.stringify(d)); } catch (e) {}
  }

  // ---------- Ilustrasi SVG unik untuk setiap jenis ikan ----------
  function fishSVG(id, sil) {
    var f = function (c) { return sil ? '#0b141a' : c; };
    var s = function (c) { return sil ? '#223340' : c; };
    var body = '';
    if (id === 'teri') {
      body = '<path d="M18 42 Q55 28 96 40 L114 26 L108 42 L114 58 L96 44 Q55 56 18 42Z" fill="' + f('#d8e6f0') + '" stroke="' + s('#7d99ad') + '" stroke-width="2"/>' +
        '<path d="M26 42 Q60 36 96 42" stroke="' + s('#4f7a9e') + '" stroke-width="3" fill="none"/>' +
        '<circle cx="29" cy="40" r="2.8" fill="' + s('#141c24') + '"/>';
    } else if (id === 'baronang') {
      body = '<path d="M18 42 Q42 12 88 28 L108 20 L102 42 L108 64 L88 56 Q42 72 18 42Z" fill="' + f('#b7c4a0') + '" stroke="' + s('#5f6c4c') + '" stroke-width="2"/>' +
        '<path d="M36 22 L44 10 L52 19 L60 9 L68 19 L76 12 L82 25" fill="' + f('#8d9c76') + '" stroke="' + s('#4f5c3d') + '" stroke-width="1.5"/>' +
        '<circle cx="48" cy="36" r="2.2" fill="' + s('#e6edd8') + '"/><circle cx="62" cy="44" r="2.4" fill="' + s('#e6edd8') + '"/><circle cx="72" cy="33" r="2" fill="' + s('#e6edd8') + '"/>' +
        '<circle cx="31" cy="39" r="3.4" fill="' + s('#181d18') + '"/>';
    } else if (id === 'badut') {
      body = '<path d="M16 42 Q40 16 82 32 L104 22 Q112 42 104 62 L82 52 Q40 68 16 42Z" fill="' + f('#ff6f20') + '" stroke="' + s('#211610') + '" stroke-width="2.5"/>' +
        '<path d="M38 25 Q46 42 38 59 L47 61 Q54 42 47 23Z" fill="' + f('#fff8f0') + '" stroke="' + s('#211610') + '" stroke-width="2"/>' +
        '<path d="M64 26 Q71 42 64 58 L72 56 Q78 42 72 28Z" fill="' + f('#fff8f0') + '" stroke="' + s('#211610') + '" stroke-width="2"/>' +
        '<path d="M88 34 Q92 42 88 50 L93 52 Q96 42 93 32Z" fill="' + f('#fff8f0') + '"/>' +
        '<circle cx="29" cy="39" r="3.5" fill="' + s('#1a1410') + '"/>';
    } else if (id === 'kakap') {
      body = '<path d="M14 44 Q46 10 92 30 L114 18 L104 42 L114 66 L92 54 Q46 74 14 44Z" fill="' + f('#e84a42') + '" stroke="' + s('#871c1c') + '" stroke-width="2.5"/>' +
        '<path d="M38 22 L62 8 L84 26" fill="' + f('#ff7b61') + '" stroke="' + s('#871c1c') + '" stroke-width="1.8"/>' +
        '<path d="M40 58 Q68 62 84 52" stroke="' + s('#ffd2c7') + '" stroke-width="2.5" fill="none"/>' +
        '<circle cx="31" cy="39" r="4" fill="' + s('#fff1b8') + '"/><circle cx="31" cy="39" r="2.2" fill="' + s('#1c1010') + '"/>';
    } else if (id === 'tongkol') {
      body = '<path d="M10 42 Q48 16 96 36 L116 18 L104 42 L116 66 L96 48 Q48 68 10 42Z" fill="' + f('#3f6b9e') + '" stroke="' + s('#1d3554') + '" stroke-width="2"/>' +
        '<path d="M22 44 Q55 58 92 46 Q55 50 22 44Z" fill="' + f('#dce8f4') + '"/>' +
        '<path d="M46 29 L52 38 M56 26 L62 37 M66 25 L71 36 M76 28 L80 37" stroke="' + s('#1a2b42') + '" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="28" cy="39" r="3.4" fill="' + s('#141c24') + '"/>';
    } else if (id === 'pari') {
      body = '<path d="M14 42 Q50 4 86 42 Q50 80 14 42Z" fill="' + f('#4c7b96') + '" stroke="' + s('#1f3b4d') + '" stroke-width="2.5"/>' +
        '<path d="M84 42 Q102 39 118 48" stroke="' + s('#2f5369') + '" stroke-width="4" stroke-linecap="round" fill="none"/>' +
        '<circle cx="48" cy="32" r="3.2" fill="' + s('#8fe1ff') + '"/><circle cx="58" cy="50" r="2.6" fill="' + s('#8fe1ff') + '"/><circle cx="38" cy="48" r="2.4" fill="' + s('#8fe1ff') + '"/>' +
        '<circle cx="28" cy="38" r="2.6" fill="' + s('#0f1a24') + '"/><circle cx="28" cy="46" r="2.6" fill="' + s('#0f1a24') + '"/>';
    } else if (id === 'tuna') {
      body = '<path d="M10 42 Q46 14 96 34 L116 14 L106 42 L116 70 L96 50 Q46 70 10 42Z" fill="' + f('#1e5fa8') + '" stroke="' + s('#0e2f59') + '" stroke-width="2"/>' +
        '<path d="M22 44 Q55 62 94 46 Q56 54 22 44Z" fill="' + f('#e3f0ff') + '"/>' +
        '<path d="M52 21 L60 6 L68 20 Z" fill="' + f('#ffde2b') + '" stroke="' + s('#b58900') + '" stroke-width="1.5"/>' +
        '<path d="M56 61 L64 76 L72 60 Z" fill="' + f('#ffde2b') + '" stroke="' + s('#b58900') + '" stroke-width="1.5"/>' +
        '<circle cx="80" cy="30" r="2" fill="' + f('#ffde2b') + '"/><circle cx="88" cy="33" r="2" fill="' + f('#ffde2b') + '"/>' +
        '<circle cx="28" cy="39" r="3.6" fill="' + s('#0f1c2e') + '"/>';
    } else if (id === 'hiu') {
      body = '<path d="M8 44 Q42 18 96 38 L118 14 L106 42 L116 66 L96 46 Q48 64 8 44Z" fill="' + f('#7b8c9e') + '" stroke="' + s('#3a4654') + '" stroke-width="2.5"/>' +
        '<path d="M46 27 L58 6 L72 28 Z" fill="' + f('#617182') + '" stroke="' + s('#3a4654') + '" stroke-width="2"/>' +
        '<path d="M44 50 L36 68 L58 55 Z" fill="' + f('#617182') + '"/>' +
        '<path d="M22 46 Q54 58 92 46" fill="' + f('#dce6ef') + '"/>' +
        '<path d="M38 38 L38 46 M43 38 L43 46 M48 38 L48 46" stroke="' + s('#2e3842') + '" stroke-width="2"/>' +
        '<path d="M18 47 L28 48" stroke="' + s('#1f262e') + '" stroke-width="2"/><circle cx="25" cy="39" r="2.8" fill="' + s('#111') + '"/>';
    } else if (id === 'marlin') {
      body = '<path d="M2 41 L32 37 L32 43 Z" fill="' + f('#1e3d6b') + '"/>' +
        '<path d="M28 42 Q60 22 98 38 L118 16 L108 42 L118 68 L98 46 Q60 64 28 42Z" fill="' + f('#2874c4') + '" stroke="' + s('#0f3157') + '" stroke-width="2"/>' +
        '<path d="M38 32 Q58 2 92 32 L78 32 Q58 20 42 32Z" fill="' + f('#ff9800') + '" stroke="' + s('#b35900') + '" stroke-width="1.8"/>' +
        '<path d="M44 35 L44 48 M54 32 L54 50 M64 32 L64 50 M74 34 L74 48" stroke="' + s('#7ee0ff') + '" stroke-width="2.2"/>' +
        '<circle cx="40" cy="39" r="3.4" fill="' + s('#0e1c2e') + '"/>';
    } else {
      // Coelacanth Purba (Mitos)
      body = '<path d="M14 42 Q44 10 92 26 L116 20 L110 42 L116 64 L92 58 Q44 74 14 42Z" fill="' + f('#36526b') + '" stroke="' + s('#ffd54f') + '" stroke-width="2.8"/>' +
        '<path d="M40 20 L56 6 L66 20 Z M72 22 L84 10 L90 26 Z M46 62 L58 76 L68 62 Z" fill="' + f('#d4a63a') + '" stroke="' + s('#7a5900') + '" stroke-width="1.5"/>' +
        '<circle cx="42" cy="36" r="3" fill="' + f('#ffe88a') + '"/><circle cx="56" cy="46" r="3.2" fill="' + f('#ffe88a') + '"/><circle cx="68" cy="32" r="2.8" fill="' + f('#ffe88a') + '"/><circle cx="80" cy="44" r="2.6" fill="' + f('#ffe88a') + '"/>' +
        '<circle cx="28" cy="38" r="4.2" fill="' + f('#ffea00') + '"/><circle cx="28" cy="38" r="2" fill="' + s('#141414') + '"/>';
    }
    return '<svg viewBox="0 0 120 84" class="fi-svg" aria-hidden="true">' + body + '</svg>';
  }

  // ---------- Injeksi CSS & UI ala Fish It ----------
  var uiBuilt = false, catchEl = null, dexEl = null, dexBtn = null;

  function ensureUI() {
    if (uiBuilt) return;
    uiBuilt = true;
    var st = document.createElement('style');
    st.textContent = [
      '@keyframes fiPop{0%{transform:scale(.35) translateY(36px);opacity:0}55%{transform:scale(1.08) translateY(-6px);opacity:1}100%{transform:scale(1) translateY(0);opacity:1}}',
      '@keyframes fiWiggle{0%,100%{transform:rotate(-5deg) translateY(0)}50%{transform:rotate(5deg) translateY(-8px)}}',
      '@keyframes fiSpin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}',
      '@keyframes fiSplash{0%{transform:scale(.4);opacity:.9}100%{transform:scale(2.1);opacity:0}}',
      '#fiCatch{position:fixed;inset:0;z-index:950;display:flex;align-items:center;justify-content:center;background:rgba(5,12,18,.62);backdrop-filter:blur(3px);padding:16px}',
      '#fiCatch[hidden]{display:none}',
      '.fi-card{position:relative;width:min(320px,88vw);padding:20px 18px 16px;border-radius:18px;background:linear-gradient(180deg,#122430,#09141c);border:3px solid var(--rc,#4fc3f7);box-shadow:0 0 38px var(--rc,#4fc3f7),0 18px 40px rgba(0,0,0,.6);text-align:center;color:#fff;overflow:hidden;animation:fiPop .48s cubic-bezier(.22,1.28,.36,1)}',
      '.fi-rays{position:absolute;left:50%;top:42%;width:320px;height:320px;margin:-160px 0 0 -160px;background:repeating-conic-gradient(from 0deg,rgba(255,255,255,.16) 0deg 14deg,transparent 14deg 30deg);border-radius:50%;animation:fiSpin 10s linear infinite;pointer-events:none}',
      '.fi-splash{position:absolute;left:50%;top:42%;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:4px solid var(--rc,#4fc3f7);animation:fiSplash .85s ease-out forwards;pointer-events:none}',
      '.fi-badges{position:relative;z-index:2;display:flex;gap:6px;justify-content:center;min-height:22px;margin-bottom:4px}',
      '.fi-badge{padding:2px 9px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.6px;text-transform:uppercase}',
      '.fi-badge.new{background:#ff4081;color:#fff}.fi-badge.rec{background:#ffd54f;color:#1b1500}',
      '.fi-art{position:relative;z-index:2;height:112px;display:flex;align-items:center;justify-content:center;animation:fiWiggle 1.4s ease-in-out infinite}',
      '.fi-svg{width:150px;height:105px;filter:drop-shadow(0 8px 16px rgba(0,0,0,.55))}',
      '.fi-name{position:relative;z-index:2;font-size:21px;font-weight:800;margin:4px 0 2px;text-shadow:0 2px 8px rgba(0,0,0,.6)}',
      '.fi-meta{position:relative;z-index:2;font-size:13px;color:#d6e4ee;margin-bottom:12px}',
      '.fi-rarity{font-weight:800;color:var(--rc,#4fc3f7);text-transform:uppercase}',
      '.fi-btn{position:relative;z-index:2;width:100%;padding:10px;border:0;border-radius:10px;background:var(--rc,#4fc3f7);color:#081219;font-size:14px;font-weight:800;cursor:pointer}',
      '#fiDexBtn{position:fixed;left:12px;top:92px;z-index:32;padding:7px 11px;border-radius:10px;border:1px solid rgba(255,255,255,.28);background:rgba(10,24,34,.78);color:#fff;font-size:12px;font-weight:700;cursor:pointer}',
      '#fiDexBtn[hidden]{display:none}',
      '#fiDex{position:fixed;inset:0;z-index:940;display:flex;align-items:center;justify-content:center;background:rgba(4,10,16,.72);backdrop-filter:blur(4px);padding:14px}',
      '#fiDex[hidden]{display:none}',
      '.fi-dex-card{width:min(540px,94vw);max-height:86vh;display:flex;flex-direction:column;border-radius:16px;background:linear-gradient(180deg,#122430,#0a151d);border:2px solid rgba(130,200,255,.35);color:#fff;padding:14px}',
      '.fi-dex-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}',
      '.fi-dex-title{font-size:18px;font-weight:800}',
      '.fi-dex-sub{font-size:12px;color:#b8d0e0}',
      '.fi-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px;overflow-y:auto;padding-right:2px}',
      '.fi-slot{padding:8px 6px;border-radius:12px;background:rgba(255,255,255,.06);border:1.5px solid rgba(255,255,255,.15);text-align:center}',
      '.fi-slot.got{background:rgba(255,255,255,.1);border-color:var(--rc,#4fc3f7)}',
      '.fi-slot .fi-svg{width:88px;height:62px;filter:none}',
      '.fi-slot-name{font-size:11.5px;font-weight:700;margin-top:2px;line-height:1.2}',
      '.fi-slot-info{font-size:10px;color:#b8d0e0;margin-top:2px}'
    ].join('\n');
    document.head.appendChild(st);

    // Overlay animasi dapat ikan
    catchEl = document.createElement('div');
    catchEl.id = 'fiCatch';
    catchEl.hidden = true;
    catchEl.innerHTML =
      '<div class="fi-card" id="fiCatchCard">' +
      '<div class="fi-rays"></div><div class="fi-splash" id="fiSplash"></div>' +
      '<div class="fi-badges" id="fiBadges"></div>' +
      '<div class="fi-art" id="fiArt"></div>' +
      '<div class="fi-name" id="fiName"></div>' +
      '<div class="fi-meta" id="fiMeta"></div>' +
      '<button class="fi-btn" id="fiOk">SIMPAN KE BUKU IKAN</button>' +
      '</div>';
    document.body.appendChild(catchEl);
    $('fiOk').addEventListener('click', function () { catchEl.hidden = true; });
    catchEl.addEventListener('click', function (e) { if (e.target === catchEl) catchEl.hidden = true; });

    // Modal Buku Ikan (Fish Index)
    dexEl = document.createElement('div');
    dexEl.id = 'fiDex';
    dexEl.hidden = true;
    dexEl.innerHTML =
      '<div class="fi-dex-card">' +
      '<div class="fi-dex-head"><div><div class="fi-dex-title">\uD83D\uDCD6 Buku Ikan</div><div class="fi-dex-sub" id="fiDexSub">0 / ' + FISH_LIST.length + ' ditemukan</div></div>' +
      '<button class="btn small" id="fiDexClose">Tutup</button></div>' +
      '<div class="fi-grid" id="fiGrid"></div>' +
      '</div>';
    document.body.appendChild(dexEl);
    $('fiDexClose').addEventListener('click', function () { dexEl.hidden = true; });
    dexEl.addEventListener('click', function (e) { if (e.target === dexEl) dexEl.hidden = true; });

    // Tombol cepat buka Buku Ikan di HUD
    dexBtn = document.createElement('button');
    dexBtn.id = 'fiDexBtn';
    dexBtn.hidden = true;
    dexBtn.textContent = '\uD83D\uDCD6 Ikan';
    dexBtn.addEventListener('click', function () { openDex(); });
    var hud = $('hud');
    if (hud) hud.appendChild(dexBtn); else document.body.appendChild(dexBtn);
  }

  function showCatchPopup(caught, isNew, isRec) {
    ensureUI();
    var card = $('fiCatchCard');
    card.style.setProperty('--rc', caught.color);
    // Restart animasi pop & splash
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';
    var sp = $('fiSplash');
    sp.style.animation = 'none';
    void sp.offsetWidth;
    sp.style.animation = '';

    var badges = '';
    if (isNew) badges += '<span class="fi-badge new">BARU!</span>';
    if (isRec) badges += '<span class="fi-badge rec">REKOR!</span>';
    $('fiBadges').innerHTML = badges;
    $('fiArt').innerHTML = fishSVG(caught.id, false);
    $('fiName').textContent = caught.name;
    $('fiMeta').innerHTML = '<span class="fi-rarity">' + caught.rarity + '</span> &nbsp;•&nbsp; <b>' + caught.kg + ' kg</b> &nbsp;•&nbsp; +15 HP';
    catchEl.hidden = false;
  }

  function openDex() {
    ensureUI();
    var dex = readDex(), found = 0, total = 0, html = '';
    for (var i = 0; i < FISH_LIST.length; i++) {
      var f = FISH_LIST[i], rec = dex[f.id], got = !!rec;
      if (got) { found++; total += rec.count || 0; }
      html += '<div class="fi-slot' + (got ? ' got' : '') + '" style="--rc:' + f.color + '">' +
        fishSVG(f.id, !got) +
        '<div class="fi-slot-name">' + (got ? f.name : '???') + '</div>' +
        '<div class="fi-slot-info">' + (got ? (f.rarity + ' • ' + rec.best + ' kg (×' + rec.count + ')') : f.rarity) + '</div>' +
        '</div>';
    }
    $('fiDexSub').textContent = 'Terkumpul: ' + found + ' / ' + FISH_LIST.length + ' spesies  •  Total tangkapan: ' + total;
    $('fiGrid').innerHTML = html;
    dexEl.hidden = false;
  }

  var active = false, phase = 'idle', raf = 0, lastT = 0;
  var cur = 0.5, dir = 1, luck = 0.5, waitT = 0, prog = 0, decay = 15;
  var ctx = null;

  // ---------- Objek 3D Joran, Tali Pancing & Pelampung ----------
  var rodGrp = null, rodTip = null, lineObj = null, lineGeo = null, bobberGrp = null;
  var linePts = 14, castDist = 8.5, targetX = 0, targetZ = 0, lastP = null;
  var tipWorld = new THREE.Vector3();

  function build3D() {
    if (rodGrp || !window.World || !World.scene || !World.camera || !window.THREE) return;
    rodGrp = new THREE.Group();
    var woodMat = new THREE.MeshStandardMaterial({ color: 0x7b522c, roughness: 0.65, metalness: 0.1 });
    var gripMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.9, metalness: 0.05 });
    var reelMat = new THREE.MeshStandardMaterial({ color: 0xd8b24c, roughness: 0.35, metalness: 0.75 });

    var grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.32, 10), gripMat);
    grip.position.set(0, -0.05, 0.12);
    grip.rotation.x = Math.PI / 2;
    rodGrp.add(grip);

    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.019, 1.85, 10), woodMat);
    pole.position.set(0, 0.0, -0.92);
    pole.rotation.x = Math.PI / 2;
    rodGrp.add(pole);

    var reel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 12), reelMat);
    reel.position.set(0, -0.045, -0.18);
    reel.rotation.z = Math.PI / 2;
    rodGrp.add(reel);

    rodTip = new THREE.Object3D();
    rodTip.position.set(0, 0.0, -1.85);
    rodGrp.add(rodTip);

    rodGrp.position.set(0.36, -0.32, -0.28);
    rodGrp.rotation.set(0.32, -0.16, 0);
    rodGrp.visible = false;
    World.camera.add(rodGrp);
    if (!World.camera.parent) World.scene.add(World.camera);

    lineGeo = new THREE.BufferGeometry();
    var arr = new Float32Array((linePts + 1) * 3);
    lineGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    var lineMat = new THREE.LineBasicMaterial({ color: 0xf4f7fa, transparent: true, opacity: 0.92 });
    lineObj = new THREE.Line(lineGeo, lineMat);
    lineObj.frustumCulled = false;
    lineObj.visible = false;
    World.scene.add(lineObj);

    bobberGrp = new THREE.Group();
    var topBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 })
    );
    var botBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    var pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.24, 6),
      new THREE.MeshBasicMaterial({ color: 0xffea00 })
    );
    pin.position.y = 0.14;
    bobberGrp.add(topBall, botBall, pin);
    bobberGrp.visible = false;
    World.scene.add(bobberGrp);
  }

  function hide3D() {
    if (rodGrp) rodGrp.visible = false;
    if (lineObj) lineObj.visible = false;
    if (bobberGrp) bobberGrp.visible = false;
  }

  function findSeaPoint(p) {
    if (!window.World || !World.height) return null;
    var fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    var ds = [3.5, 5.5, 7.5, 9.5, 11.5];
    for (var i = 0; i < ds.length; i++) {
      var tx = p.x + fx * ds[i], tz = p.z + fz * ds[i];
      if (World.height(tx, tz) < -0.08) return { x: tx, z: tz, d: ds[i] };
    }
    return null;
  }

  function canFish(p) {
    if (!window.Net || !Net.active() || Net.role() !== 'p3') return false;
    if (!window.World || !window.Chunks) return false;
    return !!findSeaPoint(p);
  }

  function update(p, dt, t) {
    lastP = p;
    ensureUI();
    if (dexBtn) {
      var showDex = !!(window.Net && Net.active() && Net.role() === 'p3');
      dexBtn.hidden = !showDex || active;
    }
    if (!active) { hide3D(); return; }
    build3D();
    if (!rodGrp || !lineObj || !bobberGrp || !rodTip) return;

    rodGrp.visible = true;
    var now = t || performance.now() * 0.001;

    var rx = 0.32, ry = -0.16;
    if (phase === 'cast') rx = 0.55 + Math.sin(now * 3.5) * 0.04;
    else if (phase === 'wait') rx = 0.24 + Math.sin(now * 1.8) * 0.02;
    else if (phase === 'reel') {
      rx = 0.42 + Math.sin(now * 22) * 0.065;
      ry = -0.14 + Math.cos(now * 14) * 0.03;
    }
    rodGrp.rotation.x += (rx - rodGrp.rotation.x) * Math.min(1, dt * 12);
    rodGrp.rotation.y += (ry - rodGrp.rotation.y) * Math.min(1, dt * 12);

    World.camera.updateMatrixWorld(true);
    rodTip.getWorldPosition(tipWorld);

    if (phase === 'cast') {
      bobberGrp.visible = true;
      bobberGrp.position.set(tipWorld.x, tipWorld.y - 0.55, tipWorld.z);
    } else {
      var pull = phase === 'reel' ? (prog / 100) * 0.55 : 0;
      var bx = p.x + (targetX - p.x) * (1 - pull);
      var bz = p.z + (targetZ - p.z) * (1 - pull);
      if (phase === 'reel') {
        bx += Math.sin(now * 18) * 0.35;
        bz += Math.cos(now * 15) * 0.35;
      } else {
        bx += Math.sin(now * 1.4) * 0.12;
        bz += Math.cos(now * 1.1) * 0.12;
      }
      var wy = World.waveY ? World.waveY(bx, bz, now) : 0;
      var dunk = phase === 'reel' ? (Math.sin(now * 20) * 0.14 - 0.06) : Math.sin(now * 3.0) * 0.04;
      bobberGrp.visible = true;
      bobberGrp.position.set(bx, wy + dunk, bz);
    }

    lineObj.visible = true;
    var pos = lineGeo.attributes.position.array;
    var end = bobberGrp.position;
    var sag = phase === 'reel' ? 0.08 : (phase === 'cast' ? 0.12 : 0.72);
    for (var i = 0; i <= linePts; i++) {
      var u = i / linePts;
      pos[i * 3] = tipWorld.x + (end.x - tipWorld.x) * u;
      pos[i * 3 + 1] = tipWorld.y + (end.y - tipWorld.y) * u - Math.sin(u * Math.PI) * sag;
      pos[i * 3 + 2] = tipWorld.z + (end.z - tipWorld.z) * u;
    }
    lineGeo.attributes.position.needsUpdate = true;
  }

  function renderUI() {
    var ttl = $('forgeTitle'), desc = $('forgeDesc'), zone = $('forgeZone');
    var fill = $('forgeFill'), stat = $('forgeStat'), btn = $('forgeBtn');
    $('forgeCursor').style.left = (cur * 100).toFixed(1) + '%';
    fill.style.width = Math.max(0, Math.min(100, prog)).toFixed(0) + '%';
    if (phase === 'cast') {
      ttl.textContent = '\uD83C\uDFA3 Pancingan Kakek';
      desc.textContent = 'Tekan LEMPAR saat garis putih berada di zona hijau!';
      zone.className = 'forge-zone good';
      zone.style.left = '36%'; zone.style.width = '28%';
      fill.className = 'good';
      stat.textContent = 'Siap melempar kail ke laut...';
      btn.textContent = 'LEMPAR';
    } else if (phase === 'wait') {
      ttl.textContent = '\uD83C\uDFA3 Menunggu Gigitan';
      desc.textContent = 'Tenang... tunggu pelampung ditarik ikan.';
      zone.className = 'forge-zone cool';
      zone.style.left = '44%'; zone.style.width = '12%';
      fill.className = 'good';
      stat.textContent = 'Hoki lemparan: ' + Math.round(luck * 100) + '%';
      btn.textContent = 'MENUNGGU...';
    } else if (phase === 'reel') {
      ttl.textContent = '\u26A1 IKAN MENYAMBAR!';
      desc.textContent = 'Tap cepat TARIK! sebelum ikan kabur!';
      zone.className = 'forge-zone hot';
      zone.style.left = '0%'; zone.style.width = '100%';
      fill.className = 'hot';
      stat.textContent = 'Tarikan: ' + Math.round(prog) + '%';
      btn.textContent = 'TARIK!';
    }
  }

  function rollFish() {
    var pool = FISH_LIST.filter(function (f) { return f.minLuck <= luck + Math.random() * 0.28; });
    if (!pool.length) pool = [FISH_LIST[0]];
    var idx = Math.min(pool.length - 1, Math.floor(Math.pow(Math.random(), 1.35 - luck * 0.55) * pool.length));
    var f = pool[idx];
    var kg = parseFloat((f.w[0] + Math.random() * (f.w[1] - f.w[0])).toFixed(1));
    return { id: f.id, name: f.name, rarity: f.rarity, color: f.color, kg: kg };
  }

  function finishCatch() {
    var caught = rollFish();
    var dex = readDex();
    var prev = dex[caught.id];
    var isNew = !prev;
    var isRec = prev && caught.kg > prev.best;
    dex[caught.id] = {
      name: caught.name,
      rarity: caught.rarity,
      color: caught.color,
      best: prev ? Math.max(prev.best, caught.kg) : caught.kg,
      count: (prev ? prev.count : 0) + 1
    };
    saveDex(dex);

    if (window.Sfx && Sfx.tone) {
      Sfx.tone(520, 880, 0.16, 0.16, 'triangle');
      setTimeout(function () { Sfx.tone(880, 1240, 0.24, 0.16, 'triangle'); }, 120);
      if (caught.rarity === 'Legenda' || caught.rarity === 'Mitos') {
        setTimeout(function () { Sfx.tone(1040, 1560, 0.36, 0.18, 'sine'); }, 260);
      }
    }
    if (ctx && ctx.heal) ctx.heal(15);
    if (ctx && ctx.note) ctx.note((isNew ? 'IKAN BARU! ' : '') + caught.name + ' (' + caught.kg + ' kg) [' + caught.rarity + ']!');
    if (window.Net && Net.sendEvent) {
      Net.sendEvent({ t: 'fish', name: caught.name, kg: caught.kg, rarity: caught.rarity });
    }
    close();
    showCatchPopup(caught, isNew, isRec);
  }

  function tick(ts) {
    if (!active) return;
    var dt = Math.min(0.05, (ts - lastT) * 0.001 || 0.016);
    lastT = ts;
    if (phase === 'cast') {
      cur += dir * dt * 1.45;
      if (cur >= 1) { cur = 1; dir = -1; }
      if (cur <= 0) { cur = 0; dir = 1; }
    } else if (phase === 'wait') {
      waitT -= dt;
      cur = 0.5 + Math.sin(ts * 0.005) * 0.08;
      if (waitT <= 0) {
        phase = 'reel';
        prog = 32;
        decay = 6 + luck * 5;
        if (window.Sfx && Sfx.tone) Sfx.tone(760, 420, 0.14, 0.18, 'square');
      }
    } else if (phase === 'reel') {
      prog -= decay * dt;
      cur = 0.5 + Math.sin(ts * 0.025) * 0.38;
      if (prog <= 0) {
        if (ctx && ctx.note) ctx.note('Ikannya lepas! Coba lempar lagi.');
        close();
        return;
      }
      if (prog >= 100) {
        finishCatch();
        return;
      }
    }
    renderUI();
    raf = requestAnimationFrame(tick);
  }

  function onTap() {
    if (!active) return;
    if (phase === 'cast') {
      var dist = Math.abs(cur - 0.5);
      luck = Math.max(0.15, Math.min(1, 1 - dist * 2.1));
      phase = 'wait';
      waitT = 1.4 + Math.random() * 2.6;
      prog = 0;
      if (lastP) {
        var sp = findSeaPoint(lastP);
        castDist = sp ? Math.max(5.5, sp.d + luck * 5.0) : 8.5;
        targetX = lastP.x - Math.sin(lastP.yaw) * castDist;
        targetZ = lastP.z - Math.cos(lastP.yaw) * castDist;
      }
      if (window.Sfx && Sfx.tone) Sfx.tone(300, 180, 0.12, 0.12, 'sine');
      renderUI();
    } else if (phase === 'reel') {
      prog = Math.min(100, prog + 5);
      if (window.Sfx && Sfx.tone) Sfx.tone(420 + prog * 3, 520 + prog * 3, 0.06, 0.08, 'triangle');
      renderUI();
      if (prog >= 100) finishCatch();
    }
  }

  function open() {
    if (active) return;
    ensureUI();
    if (lastP && !canFish(lastP)) {
      if (ctx && ctx.note) ctx.note('Harus dekat laut atau dermaga menghadap air untuk memancing!');
      return;
    }
    if (catchEl) catchEl.hidden = true;
    if (dexEl) dexEl.hidden = true;
    active = true;
    phase = 'cast';
    cur = 0.1; dir = 1; luck = 0.5; prog = 0;
    build3D();
    $('forgeUI').hidden = false;
    $('hud').classList.add('forging');
    $('forgeBtn').onclick = onTap;
    $('forgeClose').onclick = close;
    lastT = performance.now();
    renderUI();
    raf = requestAnimationFrame(tick);
  }

  function close() {
    if (!active) return;
    active = false;
    phase = 'idle';
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    hide3D();
    var ui = $('forgeUI'), hud = $('hud');
    if (ui) ui.hidden = true;
    if (hud) hud.classList.remove('forging');
  }

  window.Fishing = {
    init: function (c) { ctx = c; ensureUI(); },
    canFish: canFish,
    update: update,
    open: open,
    close: close,
    openDex: openDex,
    busy: function () { return active || (catchEl && !catchEl.hidden) || (dexEl && !dexEl.hidden); }
  };
})();
