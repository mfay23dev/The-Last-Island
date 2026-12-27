```javascript
// Scene latar menu & engine grafis utama:
// Subdivision Surface, PBR Materials (tekstur prosedural asli), Texture Splatting,
// Crepuscular Rays / Volumetric Light, Planar Reflection Air, Soft Shadows, Particle System (FX)
(function () {
  var Q = {
    rendah: { seg: 64,  trees: 250,  pr: 1,    far: 260, wSeg: 48,  shadow: false, shSize: 0,    pbr: false, refl: 0,   reflEvery: 0, treeSeg: 6  },
    sedang: { seg: 110, trees: 700,  pr: 1.5,  far: 360, wSeg: 64,  shadow: false, shSize: 0,    pbr: true,  refl: 0,   reflEvery: 0, treeSeg: 8  },
    tinggi: { seg: 130, trees: 1200, pr: 1.5,  far: 440, wSeg: 52,  shadow: true,  shSize: 1024, pbr: true,  refl: 256, reflEvery: 3, treeSeg: 9  },
    ultra:  { seg: 144, trees: 1300, pr: 1.5,  far: 500, wSeg: 56,  shadow: true,  shSize: 1024, pbr: true,  refl: 256, reflEvery: 2, treeSeg: 10 }
  };
  var M = {
    siang:   { sky: 0x8ed6ff, fog: 0xbfe6ff, sun: 0xfff2d0, sunI: 1.0,  amb: 0xcfe8ff, ambI: 0.65, water: 0x2aa6c9, deep: 0x0e4d6e, ray: 0xffe9b5, rayOp: 0.14 },
    senja:   { sky: 0x4a3f5c, fog: 0x8a6f7a, sun: 0xff9a5a, sunI: 0.85, amb: 0x8a7a9a, ambI: 0.5,  water: 0x2d5a73, deep: 0x10253a, ray: 0xffa466, rayOp: 0.22 },
    mendung: { sky: 0x7d8790, fog: 0x98a2a8, sun: 0xdfe6ea, sunI: 0.35, amb: 0xb8c4cc, ambI: 0.85, water: 0x3b6470, deep: 0x192d35, fogK: 0.75, ray: 0xdce4ea, rayOp: 0.06 }
  };

  var canvas = document.getElementById('scene');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  // Pencahayaan klasik tajam & warna solid (tanpa tone mapping pucat)
  renderer.physicallyCorrectLights = false;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(60, 1, 0.5, 600);

  var sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.position.set(-80, 60, 40);
  var amb = new THREE.AmbientLight(0xffffff, 0.6);
  var cineLight = new THREE.PointLight(0xfff0cc, 0, 14, 2);
  scene.add(sun, amb, sun.target, cineLight);

  // Soft Shadows setup
  sun.shadow.mapSize.set(1024, 1024);
  (function () {
    var c = sun.shadow.camera;
    c.left = -85; c.right = 85; c.top = 85; c.bottom = -85; c.near = 1; c.far = 520;
  })();
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.28;
  sun.shadow.radius = 3.8;

  var SUN_DIR = new THREE.Vector3(-80, 60, 40).normalize();
  var terrain, leaves, trunks, menuProps, water, waterBase, waterStep = 500 / 64, waterPbrMat = null, waterReflMat = null;
  var prMax = 1, prCur = 1, menuMode = true, underwater = false, interior = false, treeGrid = {}, fogFar = 0, menuObjs = true;
  var shadowsOn = false, skyOn = false, curShSize = 0;

  // Planar Reflection state
  var reflRT = null, reflRes = 0, reflectCam = new THREE.PerspectiveCamera(60, 1, 0.5, 1800);
  var reflMat4 = new THREE.Matrix4(), clipBiasMat = new THREE.Matrix4().set(
    0.5, 0, 0, 0.5,
    0, 0.5, 0, 0.5,
    0, 0, 0.5, 0.5,
    0, 0, 0, 1
  );
  var lookTmp = new THREE.Vector3(), targetTmp = new THREE.Vector3(), upTmp = new THREE.Vector3();
  var reflClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.08);

  function seeded(seed) {
    return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  }

  // ---------- Procedural PBR Textures (ringan, offline-safe, warna netral terang agar warna asli tidak gelap) ----------
  function makeCanvasTex(size, drawFn, rep) {
    var cv = document.createElement('canvas');
    cv.width = cv.height = size;
    var ctx = cv.getContext('2d');
    drawFn(ctx, size);
    var t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rep) t.repeat.set(rep, rep);
    t.needsUpdate = true;
    return t;
  }

  var PBR_TEX = (function () {
    // 1. Serat kayu papan (untuk dermaga, perahu, peti, batang pohon)
    var woodMap = makeCanvasTex(128, function (ctx, s) {
      var r = seeded(101);
      ctx.fillStyle = '#ececec';
      ctx.fillRect(0, 0, s, s);
      // Celah papan halus
      for (var py = 0; py < s; py += 64) {
        ctx.fillStyle = 'rgba(70,58,48,0.22)';
        ctx.fillRect(0, py, s, 2);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(0, py + 2, s, 2);
      }
      // Serat kayu memanjang
      for (var i = 0; i < 420; i++) {
        var y = r() * s, w = 28 + r() * 96, x = r() * s, a = 0.03 + r() * 0.09;
        ctx.fillStyle = r() > 0.45 ? 'rgba(65,50,36,' + a.toFixed(3) + ')' : 'rgba(255,250,240,' + (a * 0.9).toFixed(3) + ')';
        ctx.fillRect(x, y, w, 1 + (r() > 0.7 ? 1 : 0));
      }
    }, 1);

    var woodBump = makeCanvasTex(128, function (ctx, s) {
      var r = seeded(102);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (var py = 0; py < s; py += 64) {
        ctx.fillStyle = '#303030';
        ctx.fillRect(0, py, s, 3);
      }
      for (var i = 0; i < 460; i++) {
        var v = Math.floor(105 + r() * 55);
        ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
        ctx.fillRect(r() * s, r() * s, 20 + r() * 80, 1.5);
      }
    }, 1);

    // 2. Batu / beton / dinding
    var stoneMap = makeCanvasTex(128, function (ctx, s) {
      var r = seeded(201);
      ctx.fillStyle = '#eaeaea';
      ctx.fillRect(0, 0, s, s);
      for (var i = 0; i < 1800; i++) {
        var rad = 1 + r() * 4.5;
        var v = Math.floor(175 + r() * 75);
        ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.28)';
        ctx.beginPath();
        ctx.arc(r() * s, r() * s, rad, 0, 6.283);
        ctx.fill();
      }
      for (var j = 0; j < 26; j++) {
        ctx.strokeStyle = 'rgba(70,70,70,0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        var sx = r() * s, sy = r() * s;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (r() - 0.5) * 38, sy + (r() - 0.5) * 38);
        ctx.stroke();
      }
    }, 1);

    var stoneBump = makeCanvasTex(128, function (ctx, s) {
      var r = seeded(202);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (var i = 0; i < 2200; i++) {
        var v = Math.floor(70 + r() * 120);
        ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.35)';
        ctx.fillRect(r() * s, r() * s, 2 + r() * 4, 2 + r() * 4);
      }
    }, 1);

    // 3. Logam gores / karat tipis (senjata, drum, tiang besi)
    var metalMap = makeCanvasTex(128, function (ctx, s) {
      var r = seeded(301);
      ctx.fillStyle = '#e8eaed';
      ctx.fillRect(0, 0, s, s);
      for (var i = 0; i < 360; i++) {
        ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(60,68,78,0.12)';
        ctx.fillRect(0, r() * s, s, 1);
      }
      for (var j = 0; j < 42; j++) {
        var g = ctx.createRadialGradient(r() * s, r() * s, 1, r() * s, r() * s, 10 + r() * 18);
        g.addColorStop(0, 'rgba(130,88,58,0.18)');
        g.addColorStop(1, 'rgba(130,88,58,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
      }
    }, 1);

    // 4. Micro-grain tanah/pasir/rumput untuk terrain splatting
    var groundBump = makeCanvasTex(128, function (ctx, s) {
      var r = seeded(401);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (var i = 0; i < 3200; i++) {
        var v = Math.floor(80 + r() * 100);
        ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.32)';
        ctx.fillRect(r() * s, r() * s, 2 + r() * 3, 2 + r() * 3);
      }
    }, 18);

    return {
      woodMap: woodMap, woodBump: woodBump,
      stoneMap: stoneMap, stoneBump: stoneBump,
      metalMap: metalMap,
      groundBump: groundBump
    };
  })();

  // ---------- Texture Splatting helper (blending pasir, rumput, tanah, batu sesuai tinggi & kemiringan) ----------
  function applyTextureSplatting(mat) {
    if (!mat || (mat.userData && mat.userData._splatApplied)) return;
    mat.userData = mat.userData || {};
    mat.userData._splatApplied = true;
    mat.onBeforeCompile = function (shader) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSplatPos;\nvarying vec3 vSplatNorm;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSplatPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSplatNorm = normalize(mat3(modelMatrix) * objectNormal);');

      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', [
          '#include <common>',
          'varying vec3 vSplatPos;',
          'varying vec3 vSplatNorm;',
          'float splatHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }',
          'float splatNoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);',
          '  float a = splatHash(i); float b = splatHash(i+vec2(1.0,0.0)); float c = splatHash(i+vec2(0.0,1.0)); float d = splatHash(i+vec2(1.0,1.0));',
          '  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }'
        ].join('\n'))
        .replace('#include <color_fragment>', [
          '#include <color_fragment>',
          '{',
          '  float n1 = splatNoise(vSplatPos.xz * 0.22);',
          '  float n2 = splatNoise(vSplatPos.xz * 1.15);',
          '  float nDetail = (n1 * 0.65 + n2 * 0.35);',
          '  float h = vSplatPos.y + (n1 - 0.5) * 0.85;',
          '  float slope = 1.0 - clamp(vSplatNorm.y, 0.0, 1.0);',
          '  vec3 wetSand = vec3(0.62, 0.55, 0.38);',
          '  vec3 drySand = vec3(0.87, 0.80, 0.58);',
          '  vec3 grassA  = vec3(0.29, 0.54, 0.21);',
          '  vec3 grassB  = vec3(0.41, 0.62, 0.25);',
          '  vec3 dirtCol = vec3(0.46, 0.35, 0.24);',
          '  vec3 rockCol = vec3(0.48, 0.48, 0.46);',
          '  vec3 sCol = mix(wetSand, drySand, smoothstep(-0.8, 0.65, h));',
          '  vec3 gCol = mix(grassA, grassB, smoothstep(0.25, 0.78, nDetail));',
          '  vec3 splat = mix(sCol, gCol, smoothstep(0.55, 1.85, h));',
          '  float dirtMask = smoothstep(0.55, 0.85, n1) * smoothstep(0.8, 2.2, h) * (1.0 - smoothstep(0.22, 0.45, slope));',
          '  splat = mix(splat, dirtCol, dirtMask * 0.42);',
          '  float rockMask = clamp(smoothstep(0.18, 0.42, slope) + smoothstep(6.2, 10.5, h), 0.0, 1.0);',
          '  splat = mix(splat, rockCol * (0.85 + 0.3 * n2), rockMask);',
          '  splat *= (0.88 + 0.22 * n2);',
          '  diffuseColor.rgb = mix(diffuseColor.rgb, splat, 0.72);',
          '}'
        ].join('\n'));
    };
    mat.customProgramCacheKey = function () { return 'tli-splat-v1'; };
    mat.needsUpdate = true;
  }

  // ---------- Tinggi pulau menu: bentuk bulat + gundukan halus ----------
  function height(x, z) {
    var r = Math.sqrt(x * x + z * z) / 90;
    var f = Math.max(0, 1 - r * r);
    var n = Math.sin(x * 0.07) * Math.cos(z * 0.06) * 2.2 +
            Math.sin(x * 0.19 + z * 0.13) * 0.8 +
            Math.sin(z * 0.11 - x * 0.05) * 1.4;
    return f * (10 + n) - 4 - Math.max(0, r - 0.8) * 20;
  }

  // Subdivision Surface helper: smoothing pass pada vertex Y (Laplacian ringan)
  function smoothHeightGrid(geo, seg, passes) {
    var p = geo.attributes.position, row = seg + 1, tmp = new Float32Array(p.count);
    for (var k = 0; k < passes; k++) {
      for (var iz = 1; iz < seg; iz++) {
        for (var ix = 1; ix < seg; ix++) {
          var i = iz * row + ix;
          tmp[i] = (p.getY(i) * 4 + p.getY(i - 1) + p.getY(i + 1) + p.getY(i - row) + p.getY(i + row)) * 0.125;
        }
      }
      for (var iz2 = 1; iz2 < seg; iz2++) {
        for (var ix2 = 1; ix2 < seg; ix2++) {
          var j = iz2 * row + ix2;
          p.setY(j, tmp[j]);
        }
      }
    }
    p.needsUpdate = true;
  }

  function buildTerrain(seg, pbrOn) {
    if (terrain) { scene.remove(terrain); terrain.geometry.dispose(); terrain.material.dispose(); }
    var g = new THREE.PlaneGeometry(200, 200, seg, seg);
    g.rotateX(-Math.PI / 2);
    var p = g.attributes.position, cols = [], c = new THREE.Color(), rnd = seeded(7);
    for (var i = 0; i < p.count; i++) {
      var h = height(p.getX(i), p.getZ(i));
      p.setY(i, h);
      if (h < -3) c.set(0x7d7656);
      else if (h < -0.5) c.set(0xb9a877);
      else if (h < 0.7) c.set(0xe3d3a0);
      else if (h < 5.5) c.set(0x4f8f3a).offsetHSL(0, 0, (rnd() - 0.5) * 0.08);
      else c.set(0x8a8a80);
      cols.push(c.r, c.g, c.b);
    }
    if (seg >= 110) smoothHeightGrid(g, seg, seg >= 150 ? 2 : 1);
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    var mat = pbrOn
      ? new THREE.MeshStandardMaterial({
          vertexColors: true, roughness: 0.9, metalness: 0.02,
          bumpMap: PBR_TEX.groundBump, bumpScale: 0.12
        })
      : new THREE.MeshLambertMaterial({ vertexColors: true });
    if (pbrOn) applyTextureSplatting(mat);
    mat.userData._pbrUpgraded = true;
    mat.userData._isTerrain = true;
    terrain = new THREE.Mesh(g, mat);
    terrain.receiveShadow = true;
    terrain.userData._isTerrain = true;
    scene.add(terrain);
  }

  function buildTrees(count, seg, pbrOn) {
    if (trunks) { scene.remove(trunks, leaves); trunks.geometry.dispose(); leaves.geometry.dispose(); trunks.material.dispose(); leaves.material.dispose(); }
    var tg = new THREE.CylinderGeometry(0.24, 0.36, 2.05, Math.max(6, seg), 2); tg.translate(0, 1.0, 0);
    tg.computeVertexNormals();
    var lg = new THREE.ConeGeometry(1.62, 4.5, Math.max(8, seg + 2), 3); lg.translate(0, 4.2, 0);
    var lp = lg.attributes.position;
    for (var vi = 0; vi < lp.count; vi++) {
      var vy = lp.getY(vi);
      if (vy > 2.3 && vy < 5.9) {
        var f = 1 + Math.sin(((vy - 2.0) / 4.5) * Math.PI) * 0.14;
        lp.setX(vi, lp.getX(vi) * f);
        lp.setZ(vi, lp.getZ(vi) * f);
      }
    }
    lp.needsUpdate = true;
    lg.computeVertexNormals();

    var tMat = pbrOn
      ? new THREE.MeshStandardMaterial({
          color: 0x6b4a2b, map: PBR_TEX.woodMap, bumpMap: PBR_TEX.woodBump, bumpScale: 0.06,
          roughness: 0.92, metalness: 0.02
        })
      : new THREE.MeshLambertMaterial({ color: 0x6b4a2b });
    var lMat = pbrOn
      ? new THREE.MeshStandardMaterial({ color: 0x2f6b2a, roughness: 0.78, metalness: 0.02 })
      : new THREE.MeshLambertMaterial({ color: 0x2f6b2a });
    tMat.userData._pbrUpgraded = true;
    lMat.userData._pbrUpgraded = true;

    trunks = new THREE.InstancedMesh(tg, tMat, count);
    leaves = new THREE.InstancedMesh(lg, lMat, count);
    trunks.castShadow = trunks.receiveShadow = true;
    leaves.castShadow = leaves.receiveShadow = true;
    treeGrid = {};
    var rnd = seeded(42), m = new THREE.Matrix4(), q = new THREE.Quaternion(),
        e = new THREE.Euler(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), n = 0, tries = 0;
    while (n < count && tries < count * 20) {
      tries++;
      var x = (rnd() - 0.5) * 150, z = (rnd() - 0.5) * 150, h = height(x, z);
      if (h < 1.2 || h > 5.8) continue;
      var s = 0.7 + rnd() * 0.8;
      pos.set(x, h - 0.1, z); sc.set(s, s, s);
      q.setFromEuler(e.set(0, rnd() * 6.28, 0));
      m.compose(pos, q, sc);
      trunks.setMatrixAt(n, m); leaves.setMatrixAt(n, m); n++;
      var key = Math.floor(x / 4) + ',' + Math.floor(z / 4);
      (treeGrid[key] = treeGrid[key] || []).push(x, z, s);
    }
    trunks.count = leaves.count = n;
    scene.add(trunks, leaves);
  }

  // ---------- Set Dressing Pulau Menu (batu besar, batu pantai, semak/rumput) ----------
  function buildMenuSetDressing(pbrOn) {
    if (menuProps) { scene.remove(menuProps); menuProps = null; }
    menuProps = new THREE.Group();
    var rnd = seeded(77);
    var rockMat = pbrOn
      ? new THREE.MeshStandardMaterial({ color: 0x7b7e78, map: PBR_TEX.stoneMap, bumpMap: PBR_TEX.stoneBump, bumpScale: 0.08, roughness: 0.9, metalness: 0.04 })
      : new THREE.MeshLambertMaterial({ color: 0x7b7e78 });
    var bushMat = pbrOn
      ? new THREE.MeshStandardMaterial({ color: 0x3b7a2c, roughness: 0.84, metalness: 0.02 })
      : new THREE.MeshLambertMaterial({ color: 0x3b7a2c });
    rockMat.userData._pbrUpgraded = true;
    bushMat.userData._pbrUpgraded = true;

    var rockGeo = new THREE.DodecahedronGeometry(0.9, 1);
    var rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, 90);
    rockMesh.castShadow = rockMesh.receiveShadow = true;

    var bushGeo = new THREE.DodecahedronGeometry(0.65, 1);
    var bushMesh = new THREE.InstancedMesh(bushGeo, bushMat, 140);
    bushMesh.receiveShadow = true;

    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
        pos = new THREE.Vector3(), sc = new THREE.Vector3();
    var rn = 0, bn = 0, tries = 0;
    while (rn < 90 && tries < 1800) {
      tries++;
      var x = (rnd() - 0.5) * 145, z = (rnd() - 0.5) * 145, h = height(x, z);
      if (h < -0.2 || h > 7.5) continue;
      var s = 0.45 + rnd() * 1.15;
      pos.set(x, h + s * 0.25 - 0.15, z);
      sc.set(s * (0.9 + rnd() * 0.5), s * (0.55 + rnd() * 0.4), s * (0.9 + rnd() * 0.5));
      q.setFromEuler(e.set(rnd() * 0.4, rnd() * 6.28, rnd() * 0.4));
      m.compose(pos, q, sc);
      rockMesh.setMatrixAt(rn++, m);
    }
    rockMesh.count = rn;

    tries = 0;
    while (bn < 140 && tries < 2200) {
      tries++;
      var bx = (rnd() - 0.5) * 135, bz = (rnd() - 0.5) * 135, bh = height(bx, bz);
      if (bh < 1.1 || bh > 5.8) continue;
      var bs = 0.55 + rnd() * 0.85;
      pos.set(bx, bh + bs * 0.28 - 0.1, bz);
      sc.set(bs * 1.2, bs * 0.72, bs * 1.2);
      q.setFromEuler(e.set(0, rnd() * 6.28, 0));
      m.compose(pos, q, sc);
      bushMesh.setMatrixAt(bn++, m);
    }
    bushMesh.count = bn;

    menuProps.add(rockMesh, bushMesh);
    scene.add(menuProps);
  }

  // ---------- Planar Reflection RenderTarget & Shader Air PBR ----------
  function ensureReflRT(size) {
    if (size <= 0) {
      if (reflRT) { reflRT.dispose(); reflRT = null; reflRes = 0; }
      return;
    }
    if (reflRT && reflRes === size) return;
    if (reflRT) reflRT.dispose();
    reflRes = size;
    reflRT = new THREE.WebGLRenderTarget(size, size, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true
    });
    if (waterReflMat) waterReflMat.uniforms.tRefl.value = reflRT.texture;
  }

  function makeWaterReflMaterial() {
    var m = M[Settings.data.mood] || M.siang;
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        tRefl: { value: reflRT ? reflRT.texture : null },
        uTexMatrix: { value: reflMat4 },
        uShallow: { value: new THREE.Color(m.water) },
        uDeep: { value: new THREE.Color(m.deep) },
        uSunDir: { value: SUN_DIR.clone() },
        uSunCol: { value: new THREE.Color(m.sun) },
        uFogCol: { value: new THREE.Color(m.fog) },
        uFogNear: { value: 40 },
        uFogFar: { value: 480 },
        uTime: { value: 0 },
        uReflStrength: { value: 0.42 }
      },
      vertexShader: [
        'uniform mat4 uTexMatrix;',
        'varying vec4 vReflUv;',
        'varying vec3 vWorldPos;',
        'varying vec3 vWorldNorm;',
        'void main() {',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  vWorldNorm = normalize(mat3(modelMatrix) * normal);',
        '  vReflUv = uTexMatrix * wp;',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform sampler2D tRefl;',
        'uniform vec3 uShallow;',
        'uniform vec3 uDeep;',
        'uniform vec3 uSunDir;',
        'uniform vec3 uSunCol;',
        'uniform vec3 uFogCol;',
        'uniform float uFogNear;',
        'uniform float uFogFar;',
        'uniform float uTime;',
        'uniform float uReflStrength;',
        'varying vec4 vReflUv;',
        'varying vec3 vWorldPos;',
        'varying vec3 vWorldNorm;',
        'void main() {',
        '  vec3 N = normalize(vWorldNorm);',
        '  float r1 = sin(vWorldPos.x * 0.48 + uTime * 1.9) * cos(vWorldPos.z * 0.44 - uTime * 1.5);',
        '  float r2 = sin((vWorldPos.x + vWorldPos.z) * 0.28 - uTime * 1.2);',
        '  N = normalize(N + vec3(r1 * 0.11 + r2 * 0.06, 0.0, r1 * 0.08 - r2 * 0.07));',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '  float ndv = clamp(dot(N, V), 0.0, 1.0);',
        '  float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 4.0);',
        '  vec2 uv = vReflUv.xy / max(0.0001, vReflUv.w);',
        '  uv.x = clamp(uv.x + N.x * 0.065, 0.002, 0.998);',
        '  uv.y = clamp(uv.y + N.z * 0.065, 0.002, 0.998);',
        '  vec3 reflCol = texture2D(tRefl, uv).rgb;',
        '  vec3 baseCol = mix(uDeep, uShallow, clamp(0.32 + 0.68 * ndv, 0.0, 1.0));',
        '  vec3 col = mix(baseCol, reflCol, clamp(fresnel * uReflStrength + 0.06, 0.0, 0.62));',
        '  vec3 H = normalize(uSunDir + V);',
        '  float ndh = max(dot(N, H), 0.0);',
        '  float spec = pow(ndh, 140.0) * 1.85 + pow(ndh, 24.0) * 0.16;',
        '  col += uSunCol * spec;',
        '  float dist = length(cameraPosition - vWorldPos);',
        '  float fogF = smoothstep(uFogNear, uFogFar, dist);',
        '  col = mix(col, uFogCol, fogF);',
        '  float alpha = clamp(0.76 + fresnel * 0.22, 0.76, 0.97);',
        '  gl_FragColor = vec4(col, alpha);',
        '}'
      ].join('\n')
    });
  }

  function buildWater(wSeg, useRefl) {
    if (water) { scene.remove(water); water.geometry.dispose(); }
    waterStep = 500 / wSeg;
    var g = new THREE.PlaneGeometry(500, 500, wSeg, wSeg);
    g.rotateX(-Math.PI / 2);
    waterBase = g.attributes.position.array.slice();
    if (!waterPbrMat) {
      waterPbrMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e8cb5, transparent: true, opacity: 0.84,
        roughness: 0.12, metalness: 0.06, clearcoat: 0.9, clearcoatRoughness: 0.08,
        side: THREE.DoubleSide
      });
      waterPbrMat.userData._pbrUpgraded = true;
    }
    if (!waterReflMat) {
      waterReflMat = makeWaterReflMaterial();
      waterReflMat.userData._pbrUpgraded = true;
    }
    water = new THREE.Mesh(g, useRefl ? waterReflMat : waterPbrMat);
    water.userData._isWater = true;
    scene.add(water);
  }

  // ---------- Auto-upgrade material Lambert/Phong ke PBR Materials bertekstur asli ----------
  function classifyMaterial(mm) {
    var c = mm.color;
    if (!c) return 'stone';
    var r = c.r, g = c.g, b = c.b;
    // Logam netral
    if (Math.abs(r - g) < 0.06 && Math.abs(g - b) < 0.06 && r > 0.28 && r < 0.78) return 'metal';
    // Kayu / coklat (dermaga, perahu, peti, batang, papan)
    if (r > g && g > b && (r - b) > 0.12 && r < 0.88 && g < 0.72) return 'wood';
    // Hijau rumput/daun
    if (g > r * 1.1 && g > b * 1.12) return 'foliage';
    // Pasir / tanah krem terang
    if (r > 0.65 && g > 0.55 && b < g && (r - b) > 0.12) return 'sand';
    return 'stone';
  }

  function upgradeMaterialToPBR(mm, meshObj) {
    if (!mm || (mm.userData && mm.userData._pbrUpgraded)) return mm;
    if (mm.isShaderMaterial || mm.isSpriteMaterial || mm.isPointsMaterial || mm.isLineBasicMaterial || mm.isMeshBasicMaterial) {
      mm.userData = mm.userData || {};
      mm.userData._pbrUpgraded = true;
      return mm;
    }

    var isTerrainLike = !!(mm.vertexColors && !mm.map && meshObj && meshObj.geometry && meshObj.geometry.attributes && meshObj.geometry.attributes.normal);
    var kind = classifyMaterial(mm);
    var useMap = mm.map || null;
    var useBump = mm.bumpMap || null;
    var bumpScale = mm.bumpScale !== undefined ? mm.bumpScale : 0.05;
    var rough = 0.86, metal = 0.04;

    if (!useMap && !mm.vertexColors) {
      if (kind === 'wood') {
        useMap = PBR_TEX.woodMap;
        useBump = PBR_TEX.woodBump;
        bumpScale = 0.055;
        rough = 0.88;
      } else if (kind === 'metal') {
        useMap = PBR_TEX.metalMap;
        useBump = PBR_TEX.stoneBump;
        bumpScale = 0.025;
        rough = 0.42;
        metal = 0.52;
      } else if (kind === 'stone') {
        useMap = PBR_TEX.stoneMap;
        useBump = PBR_TEX.stoneBump;
        bumpScale = 0.045;
        rough = 0.88;
      } else if (kind === 'sand') {
        useBump = PBR_TEX.groundBump;
        bumpScale = 0.03;
        rough = 0.94;
      } else if (kind === 'foliage') {
        rough = 0.82;
      }
    }

    if (mm.isMeshStandardMaterial) {
      if (!mm.map && useMap) mm.map = useMap;
      if (!mm.bumpMap && useBump) { mm.bumpMap = useBump; mm.bumpScale = bumpScale; }
      if (isTerrainLike) applyTextureSplatting(mm);
      mm.userData = mm.userData || {};
      mm.userData._pbrUpgraded = true;
      mm.needsUpdate = true;
      return mm;
    }

    if (!mm.isMeshLambertMaterial && !mm.isMeshPhongMaterial) return mm;

    var isGloss = mm.isMeshPhongMaterial && mm.shininess > 45;
    var std = new THREE.MeshStandardMaterial({
      color: mm.color ? mm.color.clone() : new THREE.Color(0xffffff),
      map: useMap,
      bumpMap: useBump,
      bumpScale: bumpScale,
      alphaMap: mm.alphaMap || null,
      vertexColors: !!mm.vertexColors,
      transparent: !!mm.transparent,
      opacity: mm.opacity !== undefined ? mm.opacity : 1,
      side: mm.side,
      fog: mm.fog !== undefined ? mm.fog : true,
      flatShading: !!mm.flatShading,
      emissive: mm.emissive ? mm.emissive.clone() : new THREE.Color(0x000000),
      emissiveIntensity: mm.emissiveIntensity !== undefined ? mm.emissiveIntensity : 1,
      emissiveMap: mm.emissiveMap || null,
      roughness: isGloss ? 0.28 : rough,
      metalness: metal,
      depthWrite: mm.depthWrite,
      depthTest: mm.depthTest,
      blending: mm.blending
    });
    if (mm.onBeforeCompile) std.onBeforeCompile = mm.onBeforeCompile;
    else if (isTerrainLike) applyTextureSplatting(std);
    std.userData._pbrUpgraded = true;
    return std;
  }

  var pbrScanT = 0;
  function upgradeSceneMaterials() {
    if (!Q[Settings.data.quality].pbr) return;
    scene.traverse(function (o) {
      if (!o || !o.isMesh || (o.userData && (o.userData._pbrChecked || o.userData._isWater || o.userData._isFX))) return;
      o.userData = o.userData || {};
      o.userData._pbrChecked = true;
      var m = o.material;
      if (!m) return;
      if (Array.isArray(m)) {
        var changed = false;
        var next = m.map(function (mm) {
          var u = upgradeMaterialToPBR(mm, o);
          if (u !== mm) changed = true;
          return u;
        });
        if (changed) o.material = next;
      } else {
        var up = upgradeMaterialToPBR(m, o);
        if (up !== m) o.material = up;
      }
      if (shadowsOn && o.receiveShadow === false && !o.isSprite) {
        if (o.geometry && o.geometry.attributes && o.geometry.attributes.normal) {
          o.receiveShadow = true;
        }
      }
    });
  }

  function applyMenuObjs() {
    if (terrain) terrain.visible = menuObjs;
    if (trunks) trunks.visible = leaves.visible = menuObjs;
    if (menuProps) menuProps.visible = menuObjs;
  }

  // ---------- Langit, matahari, awan bergerak, & Crepuscular Rays (Volumetric God Rays) ----------
  var CLOUD = { siang: [0xffffff, 0.88], senja: [0xffb9a0, 0.85], mendung: [0x9aa3a9, 0.97] };
  var SUNL = { siang: ['255,244,214', 1, 0xfff3c8], senja: ['255,170,110', 0.9, 0xff9a5a], mendung: ['230,236,240', 0.18, 0xe8eef2] };
  var skyG = new THREE.Group(), cloudList = [], sunDisc, godRaysG = new THREE.Group(), rayMats = [];

  function cloudTex(seed) {
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    var x = cv.getContext('2d'), r = seeded(seed), i;
    for (i = 0; i < 14; i++) {
      var cx = 40 + r() * 176, cy = 50 + r() * 34, rad = 22 + r() * 30, g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, 6.283); x.fill();
    }
    x.globalCompositeOperation = 'source-atop';
    var lg = x.createLinearGradient(0, 40, 0, 110); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(150,160,175,.55)');
    x.fillStyle = lg; x.fillRect(0, 0, 256, 128);
    return new THREE.CanvasTexture(cv);
  }

  function makeGodRayTex() {
    var cv = document.createElement('canvas');
    cv.width = 128; cv.height = 512;
    var ctx = cv.getContext('2d');
    var vg = ctx.createLinearGradient(0, 0, 0, 512);
    vg.addColorStop(0.0, 'rgba(255,255,255,0.92)');
    vg.addColorStop(0.28, 'rgba(255,255,255,0.42)');
    vg.addColorStop(0.75, 'rgba(255,255,255,0.12)');
    vg.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, 128, 512);
    ctx.globalCompositeOperation = 'destination-in';
    var hg = ctx.createLinearGradient(0, 0, 128, 0);
    hg.addColorStop(0.0, 'rgba(0,0,0,0)');
    hg.addColorStop(0.5, 'rgba(0,0,0,1)');
    hg.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, 128, 512);
    return new THREE.CanvasTexture(cv);
  }

  function buildSky() {
    var tex = [cloudTex(3), cloudTex(11), cloudTex(29)], r = seeded(5), i;
    for (i = 0; i < 18; i++) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[i % 3], transparent: true, depthWrite: false, fog: false, opacity: 0.9 }));
      sp.scale.set(260 + r() * 220, 110 + r() * 80, 1);
      var an = r() * 6.283, d = 250 + r() * 650;
      cloudList.push({ sp: sp, ox: Math.cos(an) * d, oz: Math.sin(an) * d, y: 170 + r() * 130 });
      skyG.add(sp);
    }
    var dc = document.createElement('canvas'); dc.width = dc.height = 128;
    var dx = dc.getContext('2d'), dg = dx.createRadialGradient(64, 64, 0, 64, 64, 64);
    dg.addColorStop(0, 'rgba(255,255,255,1)'); dg.addColorStop(0.2, 'rgba(255,255,255,.9)'); dg.addColorStop(0.5, 'rgba(255,255,255,.25)'); dg.addColorStop(1, 'rgba(255,255,255,0)');
    dx.fillStyle = dg; dx.fillRect(0, 0, 128, 128);
    sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(dc), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    sunDisc.scale.set(150, 150, 1);
    skyG.add(sunDisc);

    // Crepuscular Rays / Volumetric Light shafts radiating from sunDisc
    var rayTex = makeGodRayTex();
    var rayGeo = new THREE.PlaneGeometry(140, 640);
    rayGeo.translate(0, -300, 0);
    var angles = [-0.62, -0.34, -0.08, 0.19, 0.48, 0.74];
    for (i = 0; i < angles.length; i++) {
      var rMat = new THREE.MeshBasicMaterial({
        map: rayTex, color: 0xffe9b5, transparent: true, opacity: 0.14,
        depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
      });
      rMat.userData._pbrUpgraded = true;
      var rm = new THREE.Mesh(rayGeo, rMat);
      rm.rotation.z = angles[i];
      rm.userData._isFX = true;
      godRaysG.add(rm);
      rayMats.push(rMat);
    }
    skyG.add(godRaysG);
    skyG.visible = false;
    scene.add(skyG);
  }
  buildSky();

  // ---------- Particle System (FX: muzzle flash, asap, percikan api, serpihan kayu, debu) ----------
  var FX = (function () {
    var MAX = 160;
    var pool = [];
    var geo = new THREE.BoxGeometry(1, 1, 1);
    var grp = new THREE.Group();
    grp.userData._isFX = true;
    scene.add(grp);

    for (var i = 0; i < MAX; i++) {
      var mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false });
      mat.userData._pbrUpgraded = true;
      var mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.userData._isFX = true;
      grp.add(mesh);
      pool.push({
        m: mesh, mat: mat, active: false,
        vx: 0, vy: 0, vz: 0, g: 0, life: 0, maxLife: 1, size: 0.1, grow: 0
      });
    }

    var cursor = 0;
    function spawn(x, y, z, vx, vy, vz, color, size, life, g, grow, additive) {
      var p = pool[cursor];
      cursor = (cursor + 1) % MAX;
      p.active = true;
      p.m.visible = true;
      p.m.position.set(x, y, z);
      p.m.scale.set(size, size, size);
      p.m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      p.vx = vx; p.vy = vy; p.vz = vz;
      p.g = g || 0;
      p.life = p.maxLife = life || 0.5;
      p.size = size || 0.1;
      p.grow = grow || 0;
      p.mat.color.set(color);
      p.mat.opacity = 1;
      p.mat.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    }

    function burst(pos, color, count, speed, size, gravity, life) {
      var x = pos.x, y = pos.y, z = pos.z;
      for (var i = 0; i < (count || 10); i++) {
        var sp = (speed || 4) * (0.45 + Math.random() * 0.75);
        var th = Math.random() * 6.283;
        var up = (Math.random() * 0.9 + 0.15) * sp;
        spawn(
          x + (Math.random() - 0.5) * 0.12,
          y + (Math.random() - 0.5) * 0.12,
          z + (Math.random() - 0.5) * 0.12,
          Math.cos(th) * sp * 0.65, up, Math.sin(th) * sp * 0.65,
          color, (size || 0.09) * (0.7 + Math.random() * 0.6),
          (life || 0.45) * (0.7 + Math.random() * 0.5),
          gravity !== undefined ? gravity : 11, 0, false
        );
      }
    }

    function hit(pos, type) {
      if (!pos) return;
      if (type === 'wood') {
        burst(pos, 0x8d5b31, 10, 4.2, 0.09, 12, 0.45);
        burst(pos, 0xcab89d, 4, 1.8, 0.14, -1.2, 0.5);
      } else if (type === 'stone' || type === 'metal') {
        burst(pos, 0xffd27a, 8, 6.2, 0.055, 10, 0.24);
        burst(pos, 0x9aa0a6, 5, 2.2, 0.14, -1.0, 0.48);
      } else if (type === 'blood') {
        burst(pos, 0xb22222, 10, 3.8, 0.085, 11, 0.42);
      } else {
        burst(pos, 0xc4b79b, 7, 2.8, 0.1, 6, 0.42);
      }
    }

    function muzzleFlash(pos, dir) {
      if (!pos) return;
      var dx = dir ? dir.x : 0, dy = dir ? dir.y : 0, dz = dir ? dir.z : -1;
      for (var i = 0; i < 6; i++) {
        spawn(pos.x, pos.y, pos.z, dx * 4 + (Math.random() - 0.5) * 1.6, dy * 4 + (Math.random() - 0.5) * 1.6, dz * 4 + (Math.random() - 0.5) * 1.6, 0xffd26e, 0.16, 0.09, 0, 1.4, true);
      }
      for (var j = 0; j < 6; j++) {
        spawn(pos.x, pos.y, pos.z, dx * 2 + (Math.random() - 0.5) * 1.1, dy * 2 + 0.8 + Math.random() * 1.1, dz * 2 + (Math.random() - 0.5) * 1.1, 0xb8bec4, 0.16, 0.55, -1.0, 0.55, false);
      }
    }

    function smoke(pos, count) {
      if (!pos) return;
      for (var i = 0; i < (count || 6); i++) {
        spawn(
          pos.x + (Math.random() - 0.5) * 0.35,
          pos.y + Math.random() * 0.2,
          pos.z + (Math.random() - 0.5) * 0.35,
          (Math.random() - 0.5) * 0.9, 1.1 + Math.random() * 1.1, (Math.random() - 0.5) * 0.9,
          0xb4bac0, 0.22 + Math.random() * 0.12, 0.75 + Math.random() * 0.4, -0.35, 0.45, false
        );
      }
    }

    function update(dt) {
      for (var i = 0; i < MAX; i++) {
        var p = pool[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) { p.active = false; p.m.visible = false; continue; }
        p.vy -= p.g * dt;
        p.m.position.x += p.vx * dt;
        p.m.position.y += p.vy * dt;
        p.m.position.z += p.vz * dt;
        p.m.rotation.x += dt * 4;
        p.m.rotation.y += dt * 3;
        var k = p.life / p.maxLife;
        p.mat.opacity = Math.min(1, k * 1.15);
        if (p.grow) {
          var sc = p.size + (1 - k) * p.grow;
          p.m.scale.set(sc, sc, sc);
        }
      }
    }

    return { burst: burst, hit: hit, muzzleFlash: muzzleFlash, smoke: smoke, update: update };
  })();

  function markMaterials() {
    scene.traverse(function (o) {
      var m = o.material;
      if (m) (Array.isArray(m) ? m : [m]).forEach(function (mm) { mm.needsUpdate = true; });
    });
  }

  function syncUltra() {
    var q = Q[Settings.data.quality];
    var on = !!q.shadow && !menuMode;
    if (q.shSize && q.shSize !== curShSize) {
      curShSize = q.shSize;
      sun.shadow.mapSize.set(q.shSize, q.shSize);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    if (on !== shadowsOn) {
      shadowsOn = on;
      renderer.shadowMap.enabled = on;
      sun.castShadow = on;
      if (!on) { sun.position.set(-80, 60, 40); sun.target.position.set(0, 0, 0); }
      markMaterials();
    }
    camera.far = on ? 1800 : 600;
    camera.updateProjectionMatrix();
    reflectCam.far = camera.far;
  }

  function skyUpdate() {
    var key = Settings.data.mood;
    var m = M[key] || M.siang;
    skyOn = shadowsOn && !interior && !underwater;
    skyG.visible = skyOn;
    if (!skyOn) return;
    var c = CLOUD[key], s = SUNL[key];
    for (var i = 0; i < cloudList.length; i++) { cloudList[i].sp.material.color.set(c[0]); cloudList[i].sp.material.opacity = c[1]; }
    sunDisc.material.color.set(s[2]); sunDisc.material.opacity = s[1];
    for (var j = 0; j < rayMats.length; j++) {
      rayMats[j].color.set(m.ray);
      rayMats[j].opacity = m.rayOp * (0.7 + (j % 3) * 0.22);
    }
  }

  function follow(px, py, pz, dt) {
    if (shadowsOn) {
      var sx = Math.round(px), sz = Math.round(pz);
      sun.target.position.set(sx, py, sz); sun.target.updateMatrixWorld();
      sun.position.set(sx + SUN_DIR.x * 220, py + SUN_DIR.y * 220, sz + SUN_DIR.z * 220);
    }
    if (!skyOn) return;
    for (var i = 0; i < cloudList.length; i++) {
      var c = cloudList[i];
      c.ox += 5 * dt; if (c.ox > 1000) c.ox -= 2000;
      c.sp.position.set(px + c.ox, c.y, pz + c.oz);
    }
    sunDisc.position.copy(camera.position).addScaledVector(SUN_DIR, 900);
    godRaysG.position.copy(sunDisc.position);
    godRaysG.lookAt(camera.position);
  }

  function applyMood() {
    var key = Settings.data.mood;
    var m = M[key] || M.siang;
    var q = Q[Settings.data.quality];
    skyUpdate();
    scene.environment = null;

    var fogN = 40 * (m.fogK || 1);
    var fogF = (fogFar || q.far) * (m.fogK || 1);

    if (interior) {
      scene.background = new THREE.Color(0x040506);
      scene.fog = new THREE.Fog(0x040506, 1, 38);
      sun.intensity = 0;
      amb.color.set(0x8892a0); amb.intensity = 0.3;
      return;
    }
    if (underwater) {
      scene.background = new THREE.Color(0x0b5a7a);
      scene.fog = new THREE.Fog(0x0b5a7a, 0.5, 32);
    } else {
      scene.background = new THREE.Color(m.sky);
      scene.fog = new THREE.Fog(m.fog, fogN, fogF);
    }
    sun.color.set(m.sun); sun.intensity = m.sunI;
    amb.color.set(m.amb); amb.intensity = m.ambI;

    if (waterPbrMat) waterPbrMat.color.set(m.water);
    if (waterReflMat) {
      waterReflMat.uniforms.uShallow.value.set(m.water);
      waterReflMat.uniforms.uDeep.value.set(m.deep);
      waterReflMat.uniforms.uSunCol.value.set(m.sun);
      waterReflMat.uniforms.uFogCol.value.set(underwater ? 0x0b5a7a : m.fog);
      waterReflMat.uniforms.uFogNear.value = fogN;
      waterReflMat.uniforms.uFogFar.value = fogF;
      waterReflMat.uniforms.uReflStrength.value = key === 'mendung' ? 0.36 : key === 'senja' ? 0.54 : 0.42;
    }
  }

  function applyQuality() {
    var q = Q[Settings.data.quality];
    prMax = prCur = Math.min(window.devicePixelRatio || 1, q.pr);
    renderer.setPixelRatio(prCur);
    ensureReflRT(q.refl);
    buildTerrain(q.seg, q.pbr);
    buildTrees(q.trees, q.treeSeg, q.pbr);
    buildMenuSetDressing(q.pbr);
    buildWater(q.wSeg, q.refl > 0);
    applyMenuObjs();
    syncUltra();
    applyMood();
    if (q.pbr) upgradeSceneMaterials();
    resize();
  }

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    reflectCam.aspect = camera.aspect;
    reflectCam.updateProjectionMatrix();
  }

  function renderPlanarReflection() {
    if (!reflRT || !water || underwater || interior) return;
    if (camera.position.y < 0.15) return;

    camera.updateMatrixWorld();
    camera.getWorldDirection(lookTmp);
    targetTmp.copy(camera.position).add(lookTmp);
    upTmp.set(0, 1, 0).applyQuaternion(camera.quaternion);

    reflectCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
    targetTmp.y = -targetTmp.y;
    reflectCam.up.set(upTmp.x, -upTmp.y, upTmp.z);
    reflectCam.fov = camera.fov;
    reflectCam.aspect = camera.aspect;
    reflectCam.near = camera.near;
    reflectCam.far = camera.far;
    reflectCam.lookAt(targetTmp);
    reflectCam.updateMatrixWorld();
    reflectCam.updateProjectionMatrix();

    reflMat4.copy(clipBiasMat).multiply(reflectCam.projectionMatrix).multiply(reflectCam.matrixWorldInverse);
    waterReflMat.uniforms.uTexMatrix.value.copy(reflMat4);

    // Sembunyikan alat di tangan & god rays agar TIDAK ikut terpantul di air
    var camKids = camera.children, savedVis = [];
    for (var ck = 0; ck < camKids.length; ck++) {
      savedVis.push(camKids[ck].visible);
      camKids[ck].visible = false;
    }
    var prevRays = godRaysG.visible;
    godRaysG.visible = false;

    var prevTarget = renderer.getRenderTarget();
    var prevShadow = renderer.shadowMap.autoUpdate;
    var prevClips = renderer.clippingPlanes;
    renderer.shadowMap.autoUpdate = false;
    renderer.clippingPlanes = [reflClipPlane];
    water.visible = false;
    renderer.setRenderTarget(reflRT);
    renderer.clear();
    renderer.render(scene, reflectCam);
    water.visible = true;
    renderer.clippingPlanes = prevClips;
    renderer.setRenderTarget(prevTarget);
    renderer.shadowMap.autoUpdate = prevShadow;
    godRaysG.visible = prevRays;
    for (var ck2 = 0; ck2 < camKids.length; ck2++) {
      camKids[ck2].visible = savedVis[ck2];
    }
  }

  window.addEventListener('resize', resize);
  applyQuality();
  Settings.onChange(function (k) { if (k === 'quality') applyQuality(); else applyMood(); });

  function waveY(x, z, t) {
    return Math.sin(x * 0.12 + t * 1.2) * 0.22 + Math.cos(z * 0.1 + t * 0.9) * 0.18;
  }
  function collide(p) {
    var cx = Math.floor(p.x / 4), cz = Math.floor(p.z / 4);
    for (var i = cx - 1; i <= cx + 1; i++) {
      for (var k = cz - 1; k <= cz + 1; k++) {
        var a = treeGrid[i + ',' + k];
        if (!a) continue;
        for (var j = 0; j < a.length; j += 3) {
          var dx = p.x - a[j], dz = p.z - a[j + 1], d = Math.sqrt(dx * dx + dz * dz), mn = a[j + 2] * 0.35 + 0.5;
          if (d < mn && d > 0.0001) { p.x = a[j] + dx / d * mn; p.z = a[j + 1] + dz / d * mn; }
        }
      }
    }
  }
  window.World = {
    collide: collide, scene: scene,
    setFar: function (v) { fogFar = v; applyMood(); },
    setMenuVisible: function (v) { menuObjs = v; applyMenuObjs(); }, camera: camera, height: height, waveY: waveY, frame: null,
    setMenuMode: function (v) { menuMode = v; syncUltra(); applyMood(); if (!v && Q[Settings.data.quality].pbr) upgradeSceneMaterials(); },
    follow: follow,
    sunInfo: function () { var s = SUNL[Settings.data.mood]; return { on: skyOn, dir: SUN_DIR, c: s[0], k: s[1] }; },
    setUnderwater: function (v) { if (v !== underwater) { underwater = v; applyMood(); } },
    setInterior: function (v) { if (v !== interior) { interior = v; applyMood(); } },
    upgradePBR: upgradeSceneMaterials,
    fx: FX,
    cineLight: cineLight
  };

  var t0 = performance.now(), last = t0, frameN = 0, emaDt = 0.016, drsT = 0;
  (function loop(now) {
    var raw = (now - last) / 1000, t = (now - t0) / 1000, dt = Math.min(raw, 0.1);
    last = now;
    if (menuMode) {
      var a = t * 0.06;
      camera.position.set(Math.cos(a) * 100, 26 + Math.sin(t * 0.2) * 3, Math.sin(a) * 100);
      camera.lookAt(0, 2, 0);
    } else if (window.World.frame) {
      window.World.frame(dt, t);
    }

    FX.update(dt);
    // Adaptive DRS: jaga FPS tetap mulus tanpa mematikan efek grafis apapun
    emaDt = emaDt * 0.92 + Math.min(raw, 0.08) * 0.08;
    drsT += dt;
    if (!menuMode && drsT > 1.2) {
      drsT = 0;
      var nextPr = prCur;
      if (emaDt > 0.032 && prCur > 1.05) nextPr = Math.max(1.05, prCur - 0.15);
      else if (emaDt < 0.020 && prCur < prMax) nextPr = Math.min(prMax, prCur + 0.1);
      if (Math.abs(nextPr - prCur) > 0.04) { prCur = nextPr; renderer.setPixelRatio(prCur); }
    }

    var q = Q[Settings.data.quality];
    // Upgrade berkala tiap 2 detik agar chunk/NPC/prop baru ikut dapat PBR bertekstur + splatting
    if (!menuMode && q.pbr) {
      pbrScanT += dt;
      if (pbrScanT > 3.0) { pbrScanT = 0; upgradeSceneMaterials(); }
    }

    var p = water.geometry.attributes.position;
    if (menuMode) water.position.set(0, 0, 0);
    else water.position.set(Math.round(camera.position.x / waterStep) * waterStep, 0, Math.round(camera.position.z / waterStep) * waterStep);
    var wx = water.position.x, wz = water.position.z;
    for (var i = 0; i < p.count; i++) p.setY(i, waveY(waterBase[i * 3] + wx, waterBase[i * 3 + 2] + wz, t));
    p.needsUpdate = true;
    if (frameN % 3 === 0) water.geometry.computeVertexNormals();

    if (waterReflMat && q.refl > 0) {
      waterReflMat.uniforms.uTime.value = t;
      if (frameN % q.reflEvery === 0) renderPlanarReflection();
    }
    frameN++;
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  })(t0);
})();