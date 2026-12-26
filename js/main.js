// Scene latar menu & engine grafis utama:
// Subdivision Surface, PBR Fisikal (ACES + PMREM), PBR Materials, Planar Reflection Air, Soft Shadows
(function () {
  var Q = {
    rendah: { seg: 64,  trees: 250,  pr: 1,    far: 260, wSeg: 48,  shadow: false, shSize: 0,    pbr: false, refl: 0,   reflEvery: 0, treeSeg: 6  },
    sedang: { seg: 110, trees: 700,  pr: 1.5,  far: 360, wSeg: 64,  shadow: false, shSize: 0,    pbr: true,  refl: 0,   reflEvery: 0, treeSeg: 8  },
    tinggi: { seg: 150, trees: 1500, pr: 1.85, far: 480, wSeg: 80,  shadow: true,  shSize: 1024, pbr: true,  refl: 256, reflEvery: 2, treeSeg: 10 },
    ultra:  { seg: 180, trees: 1600, pr: 1.75, far: 540, wSeg: 96,  shadow: true,  shSize: 2048, pbr: true,  refl: 512, reflEvery: 1, treeSeg: 12 }
  };
  var M = {
    siang:   { sky: 0x8ed6ff, fog: 0xbfe6ff, sun: 0xfff2d0, sunI: 2.8, amb: 0xcfe8ff, ambI: 0.72, hemiSky: 0x9cd8ff, hemiGnd: 0x5c7544, hemiI: 0.85, water: 0x1e8cb5, deep: 0x0b3f5e, exp: 1.05 },
    senja:   { sky: 0x4a3f5c, fog: 0x8a6f7a, sun: 0xff9a5a, sunI: 2.4, amb: 0x8a7a9a, ambI: 0.52, hemiSky: 0xffb38a, hemiGnd: 0x3b2f3d, hemiI: 0.65, water: 0x26526d, deep: 0x10253a, exp: 1.08 },
    mendung: { sky: 0x7d8790, fog: 0x98a2a8, sun: 0xdfe6ea, sunI: 1.1, amb: 0xb8c4cc, ambI: 0.95, hemiSky: 0xbcc7ce, hemiGnd: 0x4d544f, hemiI: 0.88, water: 0x355c68, deep: 0x192d35, fogK: 0.75, exp: 1.0 }
  };

  var canvas = document.getElementById('scene');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  // PBR Fisikal: ACES Filmic tone mapping & output sRGB
  renderer.physicallyCorrectLights = true;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(60, 1, 0.5, 600);

  // Pencahayaan fisikal: Directional Sun + Ambient + Hemisphere sky/ground bounce + CineLight
  var sun = new THREE.DirectionalLight(0xfff2d0, 2.8);
  sun.position.set(-80, 60, 40);
  var amb = new THREE.AmbientLight(0xcfe8ff, 0.72);
  var hemi = new THREE.HemisphereLight(0x9cd8ff, 0x5c7544, 0.85);
  var cineLight = new THREE.PointLight(0xfff0cc, 0, 14, 2);
  scene.add(sun, amb, hemi, sun.target, cineLight);

  // Soft Shadows setup
  sun.shadow.mapSize.set(2048, 2048);
  (function () {
    var c = sun.shadow.camera;
    c.left = -85; c.right = 85; c.top = 85; c.bottom = -85; c.near = 1; c.far = 520;
  })();
  sun.shadow.bias = -0.00045;
  sun.shadow.normalBias = 0.28;
  sun.shadow.radius = 4.2;

  var SUN_DIR = new THREE.Vector3(-80, 60, 40).normalize();
  var terrain, leaves, trunks, water, waterBase, waterStep = 500 / 64, waterPbrMat = null, waterReflMat = null;
  var prMax = 1, prCur = 1, menuMode = true, underwater = false, interior = false, treeGrid = {}, fogFar = 0, menuObjs = true;
  var shadowsOn = false, skyOn = false, curShSize = 0, envMap = null, pmrem = null, envMood = '';

  // Planar Reflection state
  var reflRT = null, reflRes = 0, reflectCam = new THREE.PerspectiveCamera(60, 1, 0.5, 1800);
  var reflMat4 = new THREE.Matrix4(), clipBiasMat = new THREE.Matrix4().set(
    0.5, 0, 0, 0.5,
    0, 0.5, 0, 0.5,
    0, 0, 0.5, 0.5,
    0, 0, 0, 1
  );
  var lookTmp = new THREE.Vector3(), targetTmp = new THREE.Vector3(), upTmp = new THREE.Vector3();

  // ---------- Procedural PMREM Environment Map (offline-safe PBR reflections) ----------
  function buildEnvMap(moodKey) {
    if (!pmrem) {
      try {
        pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
      } catch (e) { pmrem = null; return; }
    }
    var m = M[moodKey] || M.siang;
    var cv = document.createElement('canvas');
    cv.width = 256; cv.height = 128;
    var ctx = cv.getContext('2d');
    var topC = new THREE.Color(m.sky).getStyle();
    var midC = new THREE.Color(m.fog).getStyle();
    var gndC = new THREE.Color(m.hemiGnd).getStyle();
    var sunC = new THREE.Color(m.sun).getStyle();
    var g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0.0, topC);
    g.addColorStop(0.46, midC);
    g.addColorStop(0.52, midC);
    g.addColorStop(1.0, gndC);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Pantulan matahari di env map
    var sg = ctx.createRadialGradient(64, 34, 2, 64, 34, 36);
    sg.addColorStop(0, '#ffffff');
    sg.addColorStop(0.28, sunC);
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, 256, 128);

    var tex = new THREE.CanvasTexture(cv);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;
    var nextEnv = pmrem.fromEquirectangular(tex).texture;
    tex.dispose();
    if (envMap && envMap.dispose) envMap.dispose();
    envMap = nextEnv;
    envMood = moodKey;
    if (Q[Settings.data.quality].pbr && !interior && !underwater) scene.environment = envMap;
  }

  // ---------- Tinggi pulau: bentuk bulat + gundukan halus ----------
  function height(x, z) {
    var r = Math.sqrt(x * x + z * z) / 90;
    var f = Math.max(0, 1 - r * r);
    var n = Math.sin(x * 0.07) * Math.cos(z * 0.06) * 2.2 +
            Math.sin(x * 0.19 + z * 0.13) * 0.8 +
            Math.sin(z * 0.11 - x * 0.05) * 1.4;
    return f * (10 + n) - 4 - Math.max(0, r - 0.8) * 20;
  }

  function seeded(seed) {
    return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  }

  // Subdivision Surface helper: smoothing pass pada vertex Y (Laplacian ringan) agar kontur pulau mulus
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
      ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.65 })
      : new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.userData._pbrUpgraded = true;
    terrain = new THREE.Mesh(g, mat);
    terrain.receiveShadow = true;
    scene.add(terrain);
  }

  function buildTrees(count, seg, pbrOn) {
    if (trunks) { scene.remove(trunks, leaves); trunks.geometry.dispose(); leaves.geometry.dispose(); trunks.material.dispose(); leaves.material.dispose(); }
    // Subdivision Surface pada batang & tajuk pohon agar bulat mulus
    var tg = new THREE.CylinderGeometry(0.24, 0.36, 2.05, Math.max(6, seg), 2); tg.translate(0, 1.0, 0);
    tg.computeVertexNormals();
    var lg = new THREE.ConeGeometry(1.62, 4.5, Math.max(8, seg + 2), 3); lg.translate(0, 4.2, 0);
    // Sedikit cembungkan cincin tengah tajuk agar organik (subdivisi halus)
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
      ? new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.45 })
      : new THREE.MeshLambertMaterial({ color: 0x6b4a2b });
    var lMat = pbrOn
      ? new THREE.MeshStandardMaterial({ color: 0x2f6b2a, roughness: 0.78, metalness: 0.02, envMapIntensity: 0.65 })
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
        uReflStrength: { value: 0.72 }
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
        '  // Micro-ripple normal perturbation untuk pantulan air yang hidup',
        '  float r1 = sin(vWorldPos.x * 0.48 + uTime * 1.9) * cos(vWorldPos.z * 0.44 - uTime * 1.5);',
        '  float r2 = sin((vWorldPos.x + vWorldPos.z) * 0.28 - uTime * 1.2);',
        '  N = normalize(N + vec3(r1 * 0.08 + r2 * 0.05, 0.0, r1 * 0.06 - r2 * 0.06));',
        '  vec3 V = normalize(cameraPosition - vWorldPos);',
        '  float ndv = clamp(dot(N, V), 0.0, 1.0);',
        '  // Schlick Fresnel (F0 air = 0.02)',
        '  float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 4.0);',
        '  vec2 uv = vReflUv.xy / max(0.0001, vReflUv.w);',
        '  uv.x = clamp(uv.x + N.x * 0.045, 0.002, 0.998);',
        '  uv.y = clamp(uv.y + N.z * 0.045, 0.002, 0.998);',
        '  vec3 reflCol = texture2D(tRefl, uv).rgb;',
        '  vec3 baseCol = mix(uDeep, uShallow, clamp(0.28 + 0.72 * ndv, 0.0, 1.0));',
        '  vec3 col = mix(baseCol, reflCol, clamp(fresnel * uReflStrength + 0.12, 0.0, 0.9));',
        '  // GGX-inspired sun specular highlight',
        '  vec3 H = normalize(uSunDir + V);',
        '  float ndh = max(dot(N, H), 0.0);',
        '  float spec = pow(ndh, 140.0) * 1.85 + pow(ndh, 24.0) * 0.16;',
        '  col += uSunCol * spec;',
        '  // Distance fog matching scene',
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
        envMapIntensity: 1.15, side: THREE.DoubleSide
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

  // ---------- Auto-upgrade material Lambert/Phong di scene ke PBR MeshStandardMaterial ----------
  function upgradeMaterialToPBR(mm) {
    if (!mm || mm.userData && mm.userData._pbrUpgraded) return mm;
    if (mm.isMeshStandardMaterial || mm.isShaderMaterial || mm.isSpriteMaterial || mm.isPointsMaterial || mm.isLineBasicMaterial || mm.isMeshBasicMaterial) {
      mm.userData = mm.userData || {};
      mm.userData._pbrUpgraded = true;
      return mm;
    }
    if (!mm.isMeshLambertMaterial && !mm.isMeshPhongMaterial) return mm;

    var isMetal = false, isGloss = false;
    var c = mm.color;
    if (mm.isMeshPhongMaterial && mm.shininess > 45) isGloss = true;
    if (c && Math.abs(c.r - c.g) < 0.06 && Math.abs(c.g - c.b) < 0.06 && c.r > 0.32 && c.r < 0.78) isMetal = true;

    var std = new THREE.MeshStandardMaterial({
      color: c ? c.clone() : new THREE.Color(0xffffff),
      map: mm.map || null,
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
      roughness: isGloss ? 0.25 : isMetal ? 0.42 : 0.86,
      metalness: isMetal ? 0.48 : 0.04,
      envMapIntensity: isGloss ? 1.1 : isMetal ? 0.95 : 0.6,
      depthWrite: mm.depthWrite,
      depthTest: mm.depthTest,
      blending: mm.blending
    });
    if (mm.onBeforeCompile) std.onBeforeCompile = mm.onBeforeCompile;
    std.userData._pbrUpgraded = true;
    return std;
  }

  var pbrScanT = 0;
  function upgradeSceneMaterials() {
    if (!Q[Settings.data.quality].pbr) return;
    scene.traverse(function (o) {
      if (!o || !o.isMesh || (o.userData && o.userData._isWater)) return;
      var m = o.material;
      if (!m) return;
      if (Array.isArray(m)) {
        var changed = false;
        var next = m.map(function (mm) {
          var u = upgradeMaterialToPBR(mm);
          if (u !== mm) changed = true;
          return u;
        });
        if (changed) o.material = next;
      } else {
        var up = upgradeMaterialToPBR(m);
        if (up !== m) o.material = up;
      }
      if (shadowsOn && o.receiveShadow === false && !o.isSprite) {
        // Biarkan objek statis/chunk menerima bayangan lembut
        if (o.geometry && o.geometry.attributes && o.geometry.attributes.normal) {
          o.receiveShadow = true;
        }
      }
    });
  }

  function applyMenuObjs() {
    if (terrain) terrain.visible = menuObjs;
    if (trunks) trunks.visible = leaves.visible = menuObjs;
  }

  // ---------- Langit, matahari, awan bergerak ----------
  var CLOUD = { siang: [0xffffff, 0.88], senja: [0xffb9a0, 0.85], mendung: [0x9aa3a9, 0.97] };
  var SUNL = { siang: ['255,244,214', 1, 0xfff3c8], senja: ['255,170,110', 0.9, 0xff9a5a], mendung: ['230,236,240', 0.18, 0xe8eef2] };
  var skyG = new THREE.Group(), cloudList = [], sunDisc;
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
    skyG.visible = false;
    scene.add(skyG);
  }
  buildSky();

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
    skyOn = shadowsOn && !interior && !underwater;
    skyG.visible = skyOn;
    if (!skyOn) return;
    var c = CLOUD[key], s = SUNL[key];
    for (var i = 0; i < cloudList.length; i++) { cloudList[i].sp.material.color.set(c[0]); cloudList[i].sp.material.opacity = c[1]; }
    sunDisc.material.color.set(s[2]); sunDisc.material.opacity = s[1];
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
  }

  function applyMood() {
    var key = Settings.data.mood;
    var m = M[key] || M.siang;
    var q = Q[Settings.data.quality];
    skyUpdate();
    renderer.toneMappingExposure = m.exp || 1.05;
    if (envMood !== key) buildEnvMap(key);

    var fogN = 40 * (m.fogK || 1);
    var fogF = (fogFar || q.far) * (m.fogK || 1);

    if (interior) {
      scene.background = new THREE.Color(0x040506);
      scene.fog = new THREE.Fog(0x040506, 1, 38);
      scene.environment = null;
      sun.intensity = 0;
      amb.color.set(0x8892a0); amb.intensity = 0.35;
      hemi.intensity = 0.12;
      return;
    }
    if (underwater) {
      scene.background = new THREE.Color(0x0b5a7a);
      scene.fog = new THREE.Fog(0x0b5a7a, 0.5, 32);
      scene.environment = null;
    } else {
      scene.background = new THREE.Color(m.sky);
      scene.fog = new THREE.Fog(m.fog, fogN, fogF);
      scene.environment = (q.pbr && envMap) ? envMap : null;
    }
    sun.color.set(m.sun); sun.intensity = m.sunI;
    amb.color.set(m.amb); amb.intensity = m.ambI;
    hemi.color.set(m.hemiSky); hemi.groundColor.set(m.hemiGnd); hemi.intensity = m.hemiI;

    if (waterPbrMat) waterPbrMat.color.set(m.water);
    if (waterReflMat) {
      waterReflMat.uniforms.uShallow.value.set(m.water);
      waterReflMat.uniforms.uDeep.value.set(m.deep);
      waterReflMat.uniforms.uSunCol.value.set(m.sun);
      waterReflMat.uniforms.uFogCol.value.set(underwater ? 0x0b5a7a : m.fog);
      waterReflMat.uniforms.uFogNear.value = fogN;
      waterReflMat.uniforms.uFogFar.value = fogF;
      waterReflMat.uniforms.uReflStrength.value = key === 'mendung' ? 0.58 : key === 'senja' ? 0.78 : 0.72;
    }
  }

  function applyQuality() {
    var q = Q[Settings.data.quality];
    prMax = prCur = Math.min(window.devicePixelRatio || 1, q.pr);
    renderer.setPixelRatio(prCur);
    ensureReflRT(q.refl);
    buildTerrain(q.seg, q.pbr);
    buildTrees(q.trees, q.treeSeg, q.pbr);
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
    // Cerminkan posisi & arah kamera terhadap bidang air y = 0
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

    var prevTarget = renderer.getRenderTarget();
    var prevShadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    water.visible = false;
    renderer.setRenderTarget(reflRT);
    renderer.clear();
    renderer.render(scene, reflectCam);
    water.visible = true;
    renderer.setRenderTarget(prevTarget);
    renderer.shadowMap.autoUpdate = prevShadow;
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
    cineLight: cineLight
  };

  var t0 = performance.now(), last = t0, frameN = 0;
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

    var q = Q[Settings.data.quality];
    // Upgrade berkala tiap 2 detik agar chunk/NPC/prop baru ikut berubah ke PBR Materials
    if (!menuMode && q.pbr) {
      pbrScanT += dt;
      if (pbrScanT > 2.0) { pbrScanT = 0; upgradeSceneMaterials(); }
    }

    var p = water.geometry.attributes.position;
    if (menuMode) water.position.set(0, 0, 0);
    else water.position.set(Math.round(camera.position.x / waterStep) * waterStep, 0, Math.round(camera.position.z / waterStep) * waterStep);
    var wx = water.position.x, wz = water.position.z;
    for (var i = 0; i < p.count; i++) p.setY(i, waveY(waterBase[i * 3] + wx, waterBase[i * 3 + 2] + wz, t));
    p.needsUpdate = true;
    if ((frameN & 1) === 0) water.geometry.computeVertexNormals();

    if (waterReflMat && q.refl > 0) {
      waterReflMat.uniforms.uTime.value = t;
      if (frameN % q.reflEvery === 0) renderPlanarReflection();
    }
    frameN++;
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  })(t0);
})();
