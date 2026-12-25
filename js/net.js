// Multiplayer (Mabar) berbasis PeerJS (WebRTC Peer-to-Peer) - Tahap 1 (Ultra Avatar)
// Maksimal 3 pemain, 1 server = 1 peran unik (mc / p2 / p3)
// Semua karakter mabar selalu menggunakan model detail Ultra tanpa tergantung pengaturan grafis pemain.
(function () {
  var PREFIX = 'tli-s9-';
  var ROLES = {
    mc: {
      label: 'Penambang (MC)', icon: '\u26CF\uFE0F',
      shirt: 0x355c87, trim: 0xd98a1f, pants: 0x2a313a, boot: 0x241c16,
      hat: 0xf1c40f, hair: 0x2b2118, skin: 0xe6b89c, badge: '#8bc34a'
    },
    p2: {
      label: 'Si Terdampar', icon: '\u26F5',
      shirt: 0x26756b, trim: 0xc29e70, pants: 0x4c3d2d, boot: 0x2e2319,
      hat: 0x8d3b2f, hair: 0x1f1916, skin: 0xdcb08a, badge: '#4ad4c4'
    },
    p3: {
      label: 'Kakek', icon: '\uD83D\uDC74',
      shirt: 0x6f4d32, trim: 0xd8cbb8, pants: 0x3b3833, boot: 0x231d17,
      hat: 0x555d47, hair: 0xdcdcdc, skin: 0xd8b295, badge: '#e8c06a'
    }
  };

  var PEER_CFG = {
    debug: 0,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' },
        { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
        { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
        { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
      ]
    }
  };
  var peer = null, isHost = false, roomCode = '', myId = '', myName = 'Pemain', myRole = '', joinTimer = null;
  var conns = {};       // Host: peerId -> DataConnection
  var hostConn = null;  // Client: DataConnection ke Host
  var players = {};     // peerId -> { id, name, role, isHost }
  var avatars = {};     // peerId -> { grp, bodyGrp, armL, armR, legL, legR, headGrp, tx, ty, tz, tyaw, stance, role, phase }
  var inGame = false, syncT = 0, uiCb = null, startCb = null, evCb = null, mcWarned = false;

  function genCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 4; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return s;
  }

  function roleTaken(role, excludeId) {
    var keys = Object.keys(players);
    for (var i = 0; i < keys.length; i++) {
      var id = keys[i];
      if (id !== excludeId && players[id].role === role) return true;
    }
    return false;
  }

  function emitUI(status, err) {
    if (uiCb) uiCb({
      connected: !!peer && !peer.destroyed,
      isHost: isHost,
      roomCode: roomCode,
      myId: myId,
      myRole: myRole,
      players: players,
      status: status || '',
      error: err || ''
    });
  }

  function broadcast(msg) {
    var ids = Object.keys(conns);
    for (var i = 0; i < ids.length; i++) {
      var c = conns[ids[i]];
      if (c && c.open) try { c.send(msg); } catch (e) {}
    }
  }

  function sendToHost(msg) {
    if (hostConn && hostConn.open) try { hostConn.send(msg); } catch (e) {}
  }

  function pushLobby() {
    broadcast({ t: 'lobby', players: players });
    emitUI();
  }

  function handleData(fromId, msg) {
    if (!msg || !msg.t) return;
    if (isHost) {
      if (msg.t === 'join') {
        if (Object.keys(players).length >= 3 && !players[fromId]) {
          if (conns[fromId]) conns[fromId].send({ t: 'full' });
          return;
        }
        var prevRole = players[fromId] ? (players[fromId].role || '') : '';
        var wantRole = msg.role && ROLES[msg.role] && !roleTaken(msg.role, fromId) ? msg.role : '';
        players[fromId] = {
          id: fromId,
          name: String(msg.name || 'Teman').slice(0, 14),
          role: prevRole || wantRole || '',
          isHost: false
        };
        pushLobby();
      } else if (msg.t === 'pickRole') {
        if (!players[fromId]) {
          players[fromId] = { id: fromId, name: String(msg.name || 'Teman').slice(0, 14), role: '', isHost: false };
        }
        var r = msg.role;
        if (r && ROLES[r] && !roleTaken(r, fromId)) {
          players[fromId].role = r;
          if (r === 'mc') mcWarned = false;
        }
        pushLobby();
      } else if (msg.t === 'state') {
        if (players[fromId]) {
          players[fromId].st = msg.st;
          broadcast({ t: 'state', id: fromId, st: msg.st });
          updateRemoteState(fromId, msg.st);
        }
      } else if (msg.t === 'ev') {
        broadcast({ t: 'ev', from: fromId, ev: msg.ev });
        if (evCb) evCb(msg.ev, fromId);
      }
    } else {
      if (msg.t === 'full') {
        emitUI('', 'Server sudah penuh (maksimal 3 pemain).');
        leave();
      } else if (msg.t === 'lobby') {
        players = msg.players || {};
        if (players[myId]) {
          if (players[myId].role) {
            myRole = players[myId].role;
          } else if (myRole && ROLES[myRole] && !roleTaken(myRole, myId)) {
            players[myId].role = myRole;
            sendToHost({ t: 'pickRole', role: myRole, name: myName });
          }
        }
        emitUI('Terhubung ke server');
      } else if (msg.t === 'start') {
        players = msg.players || players;
        if (players[myId]) myRole = players[myId].role || '';
        inGame = true;
        if (startCb) startCb();
      } else if (msg.t === 'state') {
        if (msg.id && msg.id !== myId) updateRemoteState(msg.id, msg.st);
      } else if (msg.t === 'ev') {
        if (msg.from !== myId && evCb) evCb(msg.ev, msg.from);
      }
    }
  }

  function bindConn(conn) {
    conn.on('data', function (data) { handleData(conn.peer, data); });
    conn.on('close', function () {
      if (isHost) {
        delete conns[conn.peer];
        delete players[conn.peer];
        removeAvatar(conn.peer);
        pushLobby();
      } else if (hostConn && conn.peer === hostConn.peer) {
        emitUI('', 'Host keluar dari server.');
        leave();
      }
    });
    conn.on('error', function (err) { if (!isHost) emitUI('', 'Koneksi terputus: ' + (err && err.type ? err.type : 'jaringan')); });
  }

  function createRoom(name, cb) {
    leave();
    if (typeof window.Peer === 'undefined') {
      emitUI('', 'PeerJS belum termuat. Cek koneksi internet kamu.');
      return;
    }
    myName = String(name || 'Host').trim().slice(0, 14) || 'Host';
    isHost = true;
    roomCode = genCode();
    if (cb) uiCb = cb;
    emitUI('Membuat server...');
    function openHostPeer() {
      peer = new Peer(PREFIX + roomCode, PEER_CFG);
      peer.on('disconnected', function () {
        if (peer && !peer.destroyed) { try { peer.reconnect(); } catch (e) {} }
      });
      peer.on('open', function (id) {
        myId = id;
        if (!players[myId]) {
          players[myId] = { id: myId, name: myName, role: myRole || '', isHost: true };
        } else {
          players[myId].name = myName;
          if (!players[myId].role && myRole) players[myId].role = myRole;
        }
        emitUI('Server siap! Bagikan kode di atas ke teman.');
      });
      peer.on('connection', function (conn) {
        if (Object.keys(players).length >= 3) {
          conn.on('open', function () { conn.send({ t: 'full' }); conn.close(); });
          return;
        }
        conns[conn.peer] = conn;
        bindConn(conn);
      });
      peer.on('error', function (err) {
        if (err && err.type === 'unavailable-id') {
          try { peer.destroy(); } catch (e) {}
          roomCode = genCode();
          openHostPeer();
        } else {
          emitUI('', 'Gagal membuat server: ' + (err && err.type ? err.type : 'koneksi'));
        }
      });
    }
    openHostPeer();
  }

  function joinRoom(name, code, cb) {
    leave();
    if (typeof window.Peer === 'undefined') {
      emitUI('', 'PeerJS belum termuat. Cek koneksi internet kamu.');
      return;
    }
    var cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanCode.length < 4) {
      emitUI('', 'Masukkan 4 huruf/angka kode server.');
      return;
    }
    myName = String(name || 'Teman').trim().slice(0, 14) || 'Teman';
    isHost = false;
    roomCode = cleanCode;
    if (cb) uiCb = cb;
    emitUI('Menghubungkan ke ' + roomCode + '...');
    peer = new Peer(PEER_CFG);
    peer.on('disconnected', function () {
      if (peer && !peer.destroyed) { try { peer.reconnect(); } catch (e) {} }
    });
    if (joinTimer) clearTimeout(joinTimer);
    joinTimer = setTimeout(function () {
      if (!hostConn || !hostConn.open) {
        emitUI('', 'Waktu habis menghubungi server ' + roomCode + '. Coba ganti jaringan (WiFi/data) atau pastikan Host tetap di layar game.');
      }
    }, 12000);
    peer.on('open', function (id) {
      myId = id;
      if (hostConn && hostConn.open) {
        sendToHost({ t: 'join', name: myName, role: myRole });
        return;
      }
      hostConn = peer.connect(PREFIX + roomCode, { reliable: true, serialization: 'json' });
      hostConn.on('open', function () {
        if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
        bindConn(hostConn);
        sendToHost({ t: 'join', name: myName, role: myRole });
        emitUI('Terhubung! Pilih peranmu.');
      });
      hostConn.on('error', function () {
        if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
        emitUI('', 'Tidak bisa terhubung ke server ' + roomCode + '. Coba ulangi atau ganti koneksi.');
      });
    });
    peer.on('error', function (err) {
      var msg = err && err.type === 'peer-unavailable'
        ? 'Kode server ' + roomCode + ' tidak ditemukan.'
        : 'Koneksi gagal: ' + (err && err.type ? err.type : 'error');
      emitUI('', msg);
    });
  }

  function pickRole(role) {
    if (!ROLES[role]) return;
    if (roleTaken(role, myId)) {
      emitUI('', 'Peran itu sudah diambil pemain lain.');
      return;
    }
    myRole = role;
    if (role === 'mc') mcWarned = false;
    if (isHost) {
      if (myId) {
        if (!players[myId]) players[myId] = { id: myId, name: myName, role: role, isHost: true };
        else players[myId].role = role;
        pushLobby();
      } else {
        emitUI('Peran dipilih, menunggu server siap...');
      }
    } else {
      if (players[myId]) players[myId].role = role;
      emitUI('Memilih peran...');
      sendToHost({ t: 'pickRole', role: role, name: myName });
    }
  }

  function startMatch() {
    if (!isHost) return;
    var list = Object.keys(players);
    var i, pid;
    for (i = 0; i < list.length; i++) {
      pid = list[i];
      if (pid !== myId && (!conns[pid] || !conns[pid].open)) {
        emitUI('', (players[pid].name || 'Teman') + ' sedang terputus. Tunggu tersambung ulang!');
        return;
      }
    }
    // Wajib ada 1 pemain sebagai Penambang (MC) karena alur utama bergantung padanya
    var hasMc = false;
    for (i = 0; i < list.length; i++) {
      if (players[list[i]].role === 'mc') { hasMc = true; break; }
    }
    if (!hasMc) {
      var hostPl = players[myId];
      if (hostPl && hostPl.role && !mcWarned) {
        mcWarned = true;
        emitUI('', 'Wajib ada Penambang (MC)! Pilih MC dulu, atau tekan Mulai sekali lagi agar Host otomatis menjadi MC.');
        return;
      }
      // Host otomatis menjadi MC (langsung jika Host belum pilih peran, atau setelah peringatan kedua)
      myRole = 'mc';
      if (hostPl) hostPl.role = 'mc';
      mcWarned = false;
      pushLobby();
    }
    for (i = 0; i < list.length; i++) {
      pid = list[i];
      if (!players[pid].role) {
        var who = players[pid].name || 'Pemain';
        emitUI('', who + ' belum memilih peran!');
        return;
      }
    }
    mcWarned = false;
    inGame = true;
    broadcast({ t: 'start', players: players });
    if (startCb) startCb();
  }

  // ---------- Avatar 3D Ultra-Detail (Selalu Aktif di Semua Kualitas Grafis) ----------
  function mat(color, rough, metal) {
    return new THREE.MeshStandardMaterial({
      color: color,
      roughness: rough !== undefined ? rough : 0.78,
      metalness: metal !== undefined ? metal : 0.06
    });
  }

  function addMesh(parent, geo, material, x, y, z, rx, ry, rz) {
    var m = new THREE.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function makeLabel(text, accent) {
    var cv = document.createElement('canvas');
    cv.width = 320; cv.height = 72;
    var ctx = cv.getContext('2d');
    var x = 14, y = 14, w = 292, h = 44, r = 22;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 14, 18, 0.76)';
    ctx.fill();
    ctx.strokeStyle = accent || '#8bc34a';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.font = 'bold 26px Barlow, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 160, 37);
    var tex = new THREE.CanvasTexture(cv);
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sp.scale.set(2.05, 0.46, 1);
    sp.position.y = 2.38;
    sp.renderOrder = 10;
    return sp;
  }

  function makeLeg(side, pantsMat, bootMat, soleMat) {
    var hip = new THREE.Group();
    hip.position.set(side * 0.145, 0.84, 0);
    // Paha
    addMesh(hip, new THREE.CylinderGeometry(0.105, 0.095, 0.4, 12), pantsMat, 0, -0.2, 0);
    // Sendi lutut (bisa menekuk!)
    var knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    hip.add(knee);
    addMesh(knee, new THREE.SphereGeometry(0.092, 10, 10), pantsMat, 0, 0, 0);
    // Betis
    addMesh(knee, new THREE.CylinderGeometry(0.09, 0.078, 0.34, 12), pantsMat, 0, -0.17, 0);
    // Sepatu boot & sol
    addMesh(knee, new THREE.BoxGeometry(0.16, 0.12, 0.28), bootMat, 0, -0.37, -0.05);
    addMesh(knee, new THREE.BoxGeometry(0.17, 0.035, 0.3), soleMat, 0, -0.425, -0.05);
    return { hip: hip, knee: knee };
  }

  function makeArm(side, shirtMat, skinMat, cuffMat) {
    var sh = new THREE.Group();
    sh.position.set(side * 0.335, 0.55, 0); // relatif terhadap torsoGrp (y=0.88)
    // Bahu
    addMesh(sh, new THREE.SphereGeometry(0.095, 12, 10), shirtMat, 0, 0, 0);
    // Lengan atas
    addMesh(sh, new THREE.CylinderGeometry(0.082, 0.074, 0.32, 12), shirtMat, 0, -0.17, 0);
    // Sendi siku (bisa menekuk!)
    var elbow = new THREE.Group();
    elbow.position.set(0, -0.33, 0);
    sh.add(elbow);
    addMesh(elbow, new THREE.SphereGeometry(0.072, 10, 10), cuffMat, 0, 0, 0);
    // Lengan bawah
    addMesh(elbow, new THREE.CylinderGeometry(0.064, 0.055, 0.24, 10), skinMat, 0, -0.12, 0);
    // Tangan
    var hand = new THREE.Group();
    hand.position.set(0, -0.26, -0.01);
    elbow.add(hand);
    addMesh(hand, new THREE.SphereGeometry(0.062, 10, 10), skinMat, 0, 0, 0);
    return { sh: sh, elbow: elbow, hand: hand };
  }

  function buildAvatarModel(role, tagName, showTag) {
    if (!window.THREE) return null;
    var r = role && ROLES[role] ? role : 'mc';
    var def = ROLES[r];
    role = r;
    var g = new THREE.Group();
    var bodyGrp = new THREE.Group();
    g.add(bodyGrp);

    var skinMat = mat(def.skin, 0.68, 0.02);
    var shirtMat = mat(def.shirt, 0.86, 0.04);
    var trimMat = mat(def.trim, 0.72, 0.12);
    var pantsMat = mat(def.pants, 0.9, 0.04);
    var bootMat = mat(def.boot, 0.65, 0.12);
    var soleMat = mat(0x141414, 0.92, 0.05);
    var hairMat = mat(def.hair, 0.88, 0.02);
    var leatherMat = mat(0x523620, 0.68, 0.1);
    var brassMat = mat(0xd8b24c, 0.32, 0.75);
    var eyeWhite = mat(0xf6f6f6, 0.25, 0.0);
    var eyeDark = mat(0x1a1d20, 0.2, 0.1);

    // Sendi pinggang terpisah (agar badan atas bisa membungkuk tanpa memiringkan kaki)
    var torsoGrp = new THREE.Group();
    torsoGrp.position.set(0, 0.88, 0);
    bodyGrp.add(torsoGrp);

    // Kaki & lengan berartikulasi (paha->lutut, bahu->siku->tangan)
    var legLO = makeLeg(-1, pantsMat, bootMat, soleMat);
    var legRO = makeLeg(1, pantsMat, bootMat, soleMat);
    var armLO = makeArm(-1, shirtMat, skinMat, trimMat);
    var armRO = makeArm(1, shirtMat, skinMat, trimMat);
    bodyGrp.add(legLO.hip, legRO.hip);
    torsoGrp.add(armLO.sh, armRO.sh);

    // Pinggul & sabuk kulit dengan gesper kuningan
    addMesh(bodyGrp, new THREE.CylinderGeometry(0.24, 0.22, 0.18, 14), pantsMat, 0, 0.86, 0);
    addMesh(torsoGrp, new THREE.CylinderGeometry(0.255, 0.255, 0.065, 14), leatherMat, 0, 0.05, 0);
    addMesh(torsoGrp, new THREE.BoxGeometry(0.095, 0.075, 0.04), brassMat, 0, 0.05, -0.25);

    // Torso / Jaket + kerah + leher
    addMesh(torsoGrp, new THREE.CylinderGeometry(0.275, 0.235, 0.56, 16), shirtMat, 0, 0.34, 0);
    addMesh(torsoGrp, new THREE.CylinderGeometry(0.11, 0.13, 0.12, 12), skinMat, 0, 0.66, 0);
    addMesh(torsoGrp, new THREE.TorusGeometry(0.135, 0.032, 8, 16), trimMat, 0, 0.63, 0, Math.PI / 2, 0, 0);

    // Kantong dada & kancing
    addMesh(torsoGrp, new THREE.BoxGeometry(0.11, 0.11, 0.03), trimMat, 0.11, 0.43, -0.235);
    addMesh(torsoGrp, new THREE.SphereGeometry(0.018, 8, 8), brassMat, 0, 0.51, -0.255);
    addMesh(torsoGrp, new THREE.SphereGeometry(0.018, 8, 8), brassMat, 0, 0.36, -0.248);
    addMesh(torsoGrp, new THREE.SphereGeometry(0.018, 8, 8), brassMat, 0, 0.21, -0.24);

    // Kepala & wajah detail (telinga, mata, alis, hidung, rambut)
    var headGrp = new THREE.Group();
    headGrp.position.set(0, 0.86, 0);
    torsoGrp.add(headGrp);

    addMesh(headGrp, new THREE.SphereGeometry(0.195, 18, 16), skinMat, 0, 0, 0);
    // Telinga kiri/kanan
    addMesh(headGrp, new THREE.SphereGeometry(0.045, 8, 8), skinMat, -0.19, -0.01, 0.01);
    addMesh(headGrp, new THREE.SphereGeometry(0.045, 8, 8), skinMat, 0.19, -0.01, 0.01);
    // Hidung
    addMesh(headGrp, new THREE.ConeGeometry(0.032, 0.075, 8), skinMat, 0, -0.02, -0.205, -Math.PI / 2, 0, 0);
    // Mata kiri/kanan
    addMesh(headGrp, new THREE.SphereGeometry(0.032, 10, 10), eyeWhite, -0.068, 0.03, -0.168);
    addMesh(headGrp, new THREE.SphereGeometry(0.032, 10, 10), eyeWhite, 0.068, 0.03, -0.168);
    addMesh(headGrp, new THREE.SphereGeometry(0.018, 8, 8), eyeDark, -0.068, 0.03, -0.192);
    addMesh(headGrp, new THREE.SphereGeometry(0.018, 8, 8), eyeDark, 0.068, 0.03, -0.192);
    // Alis
    addMesh(headGrp, new THREE.BoxGeometry(0.072, 0.02, 0.025), hairMat, -0.07, 0.078, -0.175, 0, 0, 0.08);
    addMesh(headGrp, new THREE.BoxGeometry(0.072, 0.02, 0.025), hairMat, 0.07, 0.078, -0.175, 0, 0, -0.08);
    // Rambut belakang & samping
    addMesh(headGrp, new THREE.SphereGeometry(0.202, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat, 0, 0.025, 0.02);

    // Detail khusus tiap peran
    if (role === 'mc') {
      // Helm tambang kuning melengkung + brim + lampu senter menyala
      var helmMat = mat(def.hat, 0.3, 0.35);
      addMesh(headGrp, new THREE.SphereGeometry(0.225, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), helmMat, 0, 0.06, 0);
      addMesh(headGrp, new THREE.CylinderGeometry(0.26, 0.275, 0.03, 18), helmMat, 0, 0.06, -0.02);
      addMesh(headGrp, new THREE.BoxGeometry(0.11, 0.085, 0.085), mat(0x2d3238, 0.35, 0.7), 0, 0.145, -0.21);
      addMesh(headGrp, new THREE.CylinderGeometry(0.038, 0.038, 0.02, 12), new THREE.MeshBasicMaterial({ color: 0xfff8b5 }), 0, 0.145, -0.255, Math.PI / 2, 0, 0);
      var beam = new THREE.PointLight(0xfff1a8, 0.65, 7);
      beam.position.set(0, 0.15, -0.4);
      headGrp.add(beam);

      // Ransel kulit penambang + gulungan tali + beliung mini di punggung
      addMesh(torsoGrp, new THREE.BoxGeometry(0.32, 0.38, 0.18), leatherMat, 0, 0.36, 0.25);
      addMesh(torsoGrp, new THREE.CylinderGeometry(0.07, 0.07, 0.34, 12), mat(0xb69567, 0.92, 0.0), 0, 0.59, 0.26, 0, 0, Math.PI / 2);
      addMesh(torsoGrp, new THREE.BoxGeometry(0.04, 0.52, 0.04), leatherMat, -0.18, 0.38, 0.33, 0, 0, -0.35);
      addMesh(torsoGrp, new THREE.BoxGeometry(0.24, 0.045, 0.045), mat(0x88929b, 0.35, 0.8), -0.26, 0.60, 0.33, 0, 0, -0.35);
      // Tali bahu rompi
      addMesh(torsoGrp, new THREE.BoxGeometry(0.06, 0.54, 0.04), trimMat, -0.13, 0.36, -0.22);
      addMesh(torsoGrp, new THREE.BoxGeometry(0.06, 0.54, 0.04), trimMat, 0.13, 0.36, -0.22);
    } else if (role === 'p2') {
      // Syal/bandana terdampar + ikat kepala pelaut
      var scarfMat = mat(def.hat, 0.85, 0.03);
      addMesh(headGrp, new THREE.TorusGeometry(0.198, 0.035, 8, 18), scarfMat, 0, 0.095, 0, Math.PI / 2, 0, 0);
      addMesh(headGrp, new THREE.ConeGeometry(0.055, 0.16, 8), scarfMat, 0.06, 0.06, 0.23, 0.65, 0, 0.3);
      addMesh(torsoGrp, new THREE.TorusGeometry(0.185, 0.048, 10, 18), trimMat, 0, 0.61, 0, Math.PI / 2, 0, 0);
      // Tas selempang & tabung peta laut di punggung
      addMesh(torsoGrp, new THREE.BoxGeometry(0.06, 0.66, 0.04), leatherMat, 0.04, 0.34, -0.23, 0, 0, 0.62);
      addMesh(torsoGrp, new THREE.BoxGeometry(0.14, 0.2, 0.22), leatherMat, -0.26, 0.06, 0.04);
      addMesh(torsoGrp, new THREE.CylinderGeometry(0.052, 0.052, 0.38, 10), mat(0x9e7445, 0.8, 0.05), 0.12, 0.38, 0.26, 0.1, 0, -0.45);
    } else {
      // Kakek: kumis & janggut putih lebat, kacamata bulat logam, topi tua, dan joran pancing di punggung
      addMesh(headGrp, new THREE.SphereGeometry(0.11, 12, 10), hairMat, 0, -0.145, -0.12);
      addMesh(headGrp, new THREE.BoxGeometry(0.14, 0.04, 0.05), hairMat, 0, -0.075, -0.185);
      // Kacamata bulat kuningan
      addMesh(headGrp, new THREE.TorusGeometry(0.052, 0.009, 6, 14), brassMat, -0.07, 0.03, -0.195);
      addMesh(headGrp, new THREE.TorusGeometry(0.052, 0.009, 6, 14), brassMat, 0.07, 0.03, -0.195);
      addMesh(headGrp, new THREE.BoxGeometry(0.036, 0.01, 0.01), brassMat, 0, 0.03, -0.196);
      // Topi tua rimba/pakai Kakek
      var capMat = mat(def.hat, 0.9, 0.02);
      addMesh(headGrp, new THREE.CylinderGeometry(0.195, 0.22, 0.12, 16), capMat, 0, 0.14, 0);
      addMesh(headGrp, new THREE.CylinderGeometry(0.28, 0.295, 0.025, 18), capMat, 0, 0.085, 0);
      // Joran pancing kayu di punggung (ikon peran Kakek!)
      addMesh(torsoGrp, new THREE.CylinderGeometry(0.014, 0.022, 1.35, 8), mat(0x8a6139, 0.72, 0.05), 0.16, 0.60, 0.23, 0, 0, 0.28);
      addMesh(torsoGrp, new THREE.CylinderGeometry(0.038, 0.038, 0.04, 10), brassMat, 0.04, 0.17, 0.26, 0, 0, Math.PI / 2);
      // Kantong kecil di sabuk
      addMesh(torsoGrp, new THREE.BoxGeometry(0.12, 0.15, 0.09), leatherMat, 0.22, 0.04, -0.05);
    }

    if (showTag !== false && tagName) {
      var lbl = makeLabel(tagName, def.badge);
      g.add(lbl);
    }

    return {
      grp: g, bodyGrp: bodyGrp, torsoGrp: torsoGrp,
      armL: armLO.sh, elbowL: armLO.elbow, handL: armLO.hand,
      armR: armRO.sh, elbowR: armRO.elbow, handR: armRO.hand,
      legL: legLO.hip, kneeL: legLO.knee,
      legR: legRO.hip, kneeR: legRO.knee,
      headGrp: headGrp,
      role: role
    };
  }

  function createAvatar(id, info) {
    var W = window.World;
    if (!W || !W.scene || !window.THREE) return null;
    var role = info.role && ROLES[info.role] ? info.role : 'mc';
    var tagName = role === 'p3' ? ('Kakek (' + info.name + ')') : info.name;
    var m = buildAvatarModel(role, tagName, true);
    if (!m) return null;
    W.scene.add(m.grp);
    avatars[id] = {
      grp: m.grp, bodyGrp: m.bodyGrp, torsoGrp: m.torsoGrp,
      armL: m.armL, elbowL: m.elbowL, handL: m.handL,
      armR: m.armR, elbowR: m.elbowR, handR: m.handR,
      legL: m.legL, kneeL: m.kneeL,
      legR: m.legR, kneeR: m.kneeR,
      headGrp: m.headGrp,
      tx: 0, ty: 0, tz: 0, tyaw: 0, stance: 0, role: role, phase: 0, swingT: 0
    };
    return avatars[id];
  }

  function removeAvatar(id) {
    var a = avatars[id];
    if (!a) return;
    if (window.World && World.scene) World.scene.remove(a.grp);
    delete avatars[id];
  }

  function clearAvatars() {
    var ids = Object.keys(avatars);
    for (var i = 0; i < ids.length; i++) removeAvatar(ids[i]);
  }

  function updateRemoteState(id, st) {
    if (!inGame || !st || id === myId) return;
    var info = players[id];
    if (!info) return;
    var a = avatars[id] || createAvatar(id, info);
    if (!a) return;
    a.tx = st.x; a.ty = st.y; a.tz = st.z; a.tyaw = st.yaw; a.stance = st.s || 0;
  }

  function update(p, stance, dt) {
    if (!inGame || !peer || peer.destroyed) return;
    syncT += dt;
    if (syncT >= 0.066) {
      syncT = 0;
      var st = {
        x: Math.round(p.x * 100) / 100,
        y: Math.round((p.y - 1.7) * 100) / 100,
        z: Math.round(p.z * 100) / 100,
        yaw: Math.round(p.yaw * 100) / 100,
        s: stance || 0
      };
      if (isHost) broadcast({ t: 'state', id: myId, st: st });
      else sendToHost({ t: 'state', st: st });
    }
    // Interpolasi halus + animasi langkah kaki, ayunan lengan, dan napas idle
    var k = Math.min(1, dt * 10);
    var now = performance.now() * 0.001;
    var ids = Object.keys(avatars);
    for (var i = 0; i < ids.length; i++) {
      var a = avatars[ids[i]];
      var prevX = a.grp.position.x, prevZ = a.grp.position.z;
      a.grp.position.x += (a.tx - a.grp.position.x) * k;
      a.grp.position.y += (a.ty - a.grp.position.y) * k;
      a.grp.position.z += (a.tz - a.grp.position.z) * k;
      // Cegah avatar menembus tanah/dermaga/lantai saat interpolasi jaringan
      if (window.World && World.height) {
        var surfY = World.height(a.grp.position.x, a.grp.position.z);
        if (window.Places && Places.floor) {
          var flY = Places.floor(a.grp.position.x, a.grp.position.z, a.grp.position.y + 0.5);
          var ins = Places.inside ? Places.inside(a.grp.position.x, a.grp.position.y, a.grp.position.z) : false;
          if ((ins && flY > -1e8) || flY > surfY) surfY = flY;
        }
        var waveY = World.waveY ? World.waveY(a.grp.position.x, a.grp.position.z, now) : -99;
        if (waveY - surfY < 0.7 && a.grp.position.y < surfY) a.grp.position.y = surfY;
      }
      var speed = Math.hypot(a.grp.position.x - prevX, a.grp.position.z - prevZ) / Math.max(dt, 0.001);
      var moving = Math.min(1, speed / 3.2);
      var da = Math.atan2(Math.sin(a.tyaw - a.grp.rotation.y), Math.cos(a.tyaw - a.grp.rotation.y));
      a.grp.rotation.y += da * k;

      a.phase += dt * (4 + speed * 2.2);
      var swing = Math.sin(a.phase) * 0.62 * moving;
      var cBend = a.stance === 1 ? 0.85 : 0;
      // Avatar menghadap -Z: +rotX = ayun ke depan (-Z), -rotX = tekuk ke belakang (+Z)
      a.legL.rotation.x = swing + cBend * 0.55;
      a.legR.rotation.x = -swing + cBend * 0.55;
      if (a.kneeL) a.kneeL.rotation.x = -Math.max(0, Math.sin(a.phase - 0.6)) * 0.72 * moving - cBend;
      if (a.kneeR) a.kneeR.rotation.x = -Math.max(0, Math.sin(a.phase + Math.PI - 0.6)) * 0.72 * moving - cBend;

      a.armL.rotation.x = -swing * 0.82;
      if (a.swingT > 0) {
        a.swingT = Math.max(0, a.swingT - dt);
        var swAmt = Math.sin((1 - a.swingT / 0.42) * Math.PI);
        a.armR.rotation.x = 0.5 + swAmt * 1.45;
        if (a.elbowR) a.elbowR.rotation.x = 0.35 + swAmt * 0.55;
      } else {
        a.armR.rotation.x = swing * 0.82;
        if (a.elbowR) a.elbowR.rotation.x = 0.18 + Math.max(0, Math.sin(a.phase + Math.PI)) * 0.42 * moving;
      }
      if (a.elbowL) a.elbowL.rotation.x = 0.18 + Math.max(0, Math.sin(a.phase)) * 0.42 * moving;

      // Gerak napas halus & postur pinggang/jongkok/tiarap (sepatu & badan tetap di atas permukaan!)
      var crouch = a.stance === 2 ? 0.08 : a.stance === 1 ? -0.06 : 0;
      a.bodyGrp.position.y = Math.max(-0.08, crouch + Math.abs(Math.sin(a.phase)) * 0.04 * moving);
      a.bodyGrp.rotation.x = a.stance === 2 ? -1.35 : 0;
      if (a.torsoGrp) {
        a.torsoGrp.position.y = 0.88 + Math.sin(now * 2.2 + i) * 0.015;
        a.torsoGrp.rotation.x = a.stance === 1 ? -0.26 : -0.05 * moving;
      }
      a.headGrp.rotation.y = Math.sin(now * 0.7 + i * 2) * 0.08 * (1 - moving);
    }
  }

  function spawnForRole() {
    var bs = Chunks.spawn();
    if (myRole === 'p3') return [Chunks.at.house.x, Chunks.at.house.z + 6, 0];
    if (myRole === 'p2') return [bs[0] + 4, bs[1], Math.PI];
    return [bs[0], bs[1], Math.PI];
  }

  function sendEvent(ev) {
    if (!inGame || !peer || peer.destroyed) return;
    if (isHost) {
      broadcast({ t: 'ev', from: myId, ev: ev });
      if (evCb) evCb(ev, myId);
    } else {
      sendToHost({ t: 'ev', ev: ev });
      if (evCb) evCb(ev, myId);
    }
  }
  function hasRole(r) {
    var ids = Object.keys(players);
    for (var i = 0; i < ids.length; i++) if (players[ids[i]].role === r) return true;
    return false;
  }
  function getName(r) {
    var ids = Object.keys(players);
    for (var i = 0; i < ids.length; i++) if (players[ids[i]].role === r) return players[ids[i]].name;
    return '';
  }
  function rolePos(r) {
    var ids = Object.keys(avatars);
    for (var i = 0; i < ids.length; i++) {
      var a = avatars[ids[i]];
      if (a.role === r) return { x: a.grp.position.x, y: a.grp.position.y, z: a.grp.position.z, id: ids[i] };
    }
    return null;
  }
  function leave() {
    if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
    inGame = false;
    clearAvatars();
    var ids = Object.keys(conns);
    for (var i = 0; i < ids.length; i++) { try { conns[ids[i]].close(); } catch (e) {} }
    conns = {};
    if (hostConn) { try { hostConn.close(); } catch (e) {} hostConn = null; }
    if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
    players = {}; isHost = false; roomCode = ''; myId = ''; myRole = ''; mcWarned = false;
  }

  window.Net = {
    ROLES: ROLES,
    createRoom: createRoom,
    joinRoom: joinRoom,
    pickRole: pickRole,
    startMatch: startMatch,
    update: update,
    leave: leave,
    spawnForRole: spawnForRole,
    onUI: function (fn) { uiCb = fn; },
    onStart: function (fn) { startCb = fn; },
    onEvent: function (fn) { evCb = fn; },
    sendEvent: sendEvent,
    hasRole: hasRole,
    getName: getName,
    rolePos: rolePos,
    myId: function () { return myId; },
    playSwing: function (idOrRole) {
      if (!idOrRole) return;
      var a = avatars[idOrRole];
      if (!a) {
        var ids = Object.keys(avatars);
        for (var i = 0; i < ids.length; i++) {
          if (avatars[ids[i]].role === idOrRole) { a = avatars[ids[i]]; break; }
        }
      }
      if (a) a.swingT = 0.42;
    },
    collidePlayer: function (p) {
      if (!inGame || !p) return;
      var ids = Object.keys(avatars), minR = 0.68;
      for (var i = 0; i < ids.length; i++) {
        var a = avatars[ids[i]];
        var dx = p.x - a.grp.position.x, dz = p.z - a.grp.position.z;
        if (Math.abs((p.y - 1.7) - a.grp.position.y) > 1.6) continue;
        var d = Math.hypot(dx, dz);
        if (d > 0.001 && d < minR) {
          var push = (minR - d);
          p.x += (dx / d) * push;
          p.z += (dz / d) * push;
        }
      }
    },
    buildAvatarModel: buildAvatarModel,
    myName: function () { return myName; },
    active: function () { return inGame && !!peer && !peer.destroyed; },
    role: function () { return myRole; },
    code: function () { return roomCode; },
    isHost: function () { return isHost; }
  };
})();
