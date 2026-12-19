/* Helix Drop: rotate the tower so the ball falls through the gaps.
 * Drag left/right (or arrow keys) to turn the tower. Red parts are deadly.
 * Fall through 3 floors without a bounce and the ball smashes the next one, red or not.
 * World units: the view is 600 units tall; width follows the screen.
 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var T = function (s) { return window.MGI18n ? MGI18n.t(s) : s; };
  var cv = $('c'), cx = cv.getContext('2d');
  var BEST_KEY = 'helix-drop:v2:best', LVL_KEY = 'helix-drop:v2:level', MUTE_KEY = 'helix-drop:v2:mute';
  var VH = 600, W = 400, scale = 1, dpr = 1, cssW = 400;
  var SP = 120, TAU = Math.PI * 2, FRONT = Math.PI / 2, BALL_R = 11, G = 2100, BOUNCE = 610;

  try {
    var q = new URLSearchParams(location.search).get('lang');
    if (q) { $('back1').href = '../?lang=' + q; $('back2').href = '../?lang=' + q; }
  } catch (e) {}

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var w = window.innerWidth, h = window.innerHeight; cssW = w;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    scale = (h * dpr) / VH; W = (w * dpr) / scale;
  }
  window.addEventListener('resize', resize); resize();

  var ac = null, muted = localStorage.getItem(MUTE_KEY) === '1';
  function beep(f, d, type, vol, slide) {
    if (muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      g.gain.setValueAtTime(vol || 0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d);
    } catch (e) {}
  }
  function buzz(ms) { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }
  function muteLabel() { $('muteBtn').textContent = T(muted ? 'Sound off' : 'Sound on'); }
  $('muteBtn').onclick = function () { muted = !muted; localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); muteLabel(); };
  muteLabel();

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function norm(a) { a %= TAU; return a < 0 ? a + TAU : a; }
  function inArc(a, s, len) { return norm(a - s) < len; }

  var HUES = [[168, 72], [265, 70], [24, 88], [200, 80], [330, 70], [96, 55]];
  var best = +localStorage.getItem(BEST_KEY) || 0;
  var level = Math.max(1, +localStorage.getItem(LVL_KEY) || 1);
  var S, mode = 'menu';

  function buildLevel(n) {
    var count = Math.min(14 + n * 2, 40), rings = [], prevGap = rnd(0, TAU);
    for (var i = 0; i < count; i++) {
      var gapLen = Math.max(0.62, 1.05 - n * 0.025) + rnd(-0.05, 0.08);
      // first floor: the gap sits a little to the side so the first move is obvious
      var gapStart = i === 0 ? norm(FRONT + 0.9) : norm(prevGap + rnd(1.1, TAU - 1.1));
      var reds = [];
      var wantRed = i < 2 ? 0 : Math.min(4, Math.floor(rnd(0, 1.2) + n * 0.35));
      var guard = norm(prevGap + 0.0);
      for (var k = 0, tries = 0; k < wantRed && tries < 40; tries++) {
        var len = rnd(0.42, 0.62 + n * 0.01), s = rnd(0, TAU);
        // keep red away from the gap and from where the ball drops in from the floor above
        if (norm(s - gapStart) < gapLen + 0.15 || norm(gapStart - (s + len)) < 0.15) continue;
        var mid = norm(prevGap + 0.0), lo = norm(s - 0.55);
        if (inArc(mid, lo, len + 1.1)) continue;
        var clash = false;
        for (var r = 0; r < reds.length; r++) if (inArc(s, reds[r][0] - 0.2, reds[r][1] + 0.4) || inArc(reds[r][0], s - 0.2, len + 0.4)) clash = true;
        if (clash) continue;
        reds.push([s, len]); k++;
      }
      var spin = 0;
      if (i > 0 && n >= 3 && Math.random() < Math.min(0.55, 0.15 + n * 0.06)) {
        var dir = Math.random() < 0.5 ? 1 : -1;
        spin = dir * rnd(0.55, Math.min(1.5, 0.7 + n * 0.08));
      }
      rings.push({ y: (i + 1) * SP, gap: gapStart, gapLen: gapLen, reds: reds, gone: 0, broke: false, spin: spin, rotOffset: 0 });

      prevGap = gapStart + gapLen / 2;
    }
    rings.push({ y: (count + 1) * SP, finish: true, gap: 0, gapLen: 0, reds: [], gone: 0, broke: false });
    return rings;
  }

  function fresh(keepScore) {
    var hue = HUES[(level - 1) % HUES.length];
    S = {
      t: 0, rot: 0, rotV: 0, score: keepScore ? S.score : 0, rings: buildLevel(level), hue: hue,
      ball: { y: SP - 70, vy: 0, squash: 0, dead: false }, cam: 0, streak: 0, passed: 0,
      parts: [], splats: [], shake: 0, flash: 0, combo: 0, popups: [],
    };
    S.cam = S.ball.y - VH * 0.33;
  }
  fresh();

  // ---------- input ----------
  var dragging = false, lastX = 0, keyDir = 0;
  cv.addEventListener('pointerdown', function (e) {
    if (mode !== 'run') return;
    dragging = true;
    lastX = e.clientX;
    S.rotV = 0; 
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  });
  cv.addEventListener('pointermove', function (e) {
    if (!dragging || mode !== 'run') return;
    var dx = e.clientX - lastX; lastX = e.clientX;
    var delta = (dx / Math.max(260, Math.min(cssW, 520))) * TAU * 0.75;
    S.rot += delta;
    S.rotV = delta * 35; 
  });
  function up() { dragging = false; }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  window.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keyDir = 1; e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { keyDir = -1; e.preventDefault(); }
    else if ((k === ' ' || k === 'Enter') && !e.repeat) { if (mode === 'menu' || mode === 'dead') { e.preventDefault(); start(); } else if (mode === 'win') { e.preventDefault(); nextLevel(); } }
    else if (k === 'p' || k === 'P' || k === 'Escape') { if (mode === 'run') pause(); else if (mode === 'pause') resume(); }
  });
  window.addEventListener('keyup', function (e) {
    if (['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].indexOf(e.key) >= 0) keyDir = 0;
  });

  // ---------- screens ----------
  function show(id) { ['start', 'paused', 'over', 'win'].forEach(function (s) { $(s).hidden = s !== id; }); }
  var hintTimer = 0;
  function hud() { $('score').textContent = S.score; $('lvl').textContent = level; $('bar').style.width = Math.round(100 * S.passed / (S.rings.length - 1)) + '%'; }
  function start() {
    fresh(false); mode = 'run'; show(null); $('hud').hidden = false; hud();
    $('hint').hidden = false; $('hint').classList.remove('fade');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { $('hint').classList.add('fade'); }, localStorage.getItem('helix-drop:v2:hint') ? 2200 : 5000);
    localStorage.setItem('helix-drop:v2:hint', '1');
    last = performance.now();
  }
  function nextLevel() { fresh(true); mode = 'run'; show(null); $('hud').hidden = false; hud(); last = performance.now(); }
  function pause() { if (mode !== 'run') return; mode = 'pause'; show('paused'); }
  function resume() { mode = 'run'; show(null); last = performance.now(); }
  function saveBest() {
    var nb = S.score > best;
    if (nb) { best = S.score; localStorage.setItem(BEST_KEY, String(best)); }
    $('best').textContent = best; $('bestLine').hidden = best <= 0; $('startLvl').textContent = level;
    return nb;
  }
  function die() {
    S.ball.dead = true; S.shake = 12; S.flash = 1; beep(160, 0.45, 'sawtooth', 0.07, 50); buzz(70);
    for (var i = 0; i < 26; i++) S.parts.push(part(W / 2, S.ball.y, rnd(-320, 320), rnd(-420, 40), '#ff4d6d', rnd(0.4, 0.9)));
    setTimeout(function () {
      mode = 'dead';
      var nb = saveBest();
      $('oScore').textContent = S.score; $('oLvl').textContent = level; $('oBest').textContent = best;
      $('newBest').hidden = !nb; $('hud').hidden = true; $('hint').hidden = true; show('over');
    }, 700);
  }
  function win() {
    mode = 'win'; beep(660, 0.15, 'triangle', 0.07, 990); setTimeout(function () { beep(990, 0.25, 'triangle', 0.07, 1320); }, 140);
    for (var i = 0; i < 40; i++) S.parts.push(part(W / 2 + rnd(-120, 120), S.ball.y - 20, rnd(-260, 260), rnd(-520, -120), 'hsl(' + ((i * 37) % 360) + ',90%,60%)', rnd(0.6, 1.2)));
    var done = level; level++; localStorage.setItem(LVL_KEY, String(level)); saveBest();
    $('wLvl').textContent = done; $('wScore').textContent = S.score; $('hud').hidden = true;
    setTimeout(function () { if (mode === 'win') show('win'); }, 650);
  }
  $('playBtn').onclick = start; $('againBtn').onclick = start; $('nextBtn').onclick = nextLevel;
  $('pauseBtn').onclick = function (e) { e.stopPropagation(); pause(); };
  $('resumeBtn').onclick = resume;
  $('quitBtn').onclick = function () { mode = 'menu'; fresh(false); $('hud').hidden = true; $('hint').hidden = true; saveBest(); show('start'); };
  document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); });
  saveBest();

  // ---------- update ----------
  function part(x, y, vx, vy, c, life) { return { x: x, y: y, vx: vx, vy: vy, c: c, life: life, max: life }; }
  function step(dt) {
    S.t += dt;
    for (var i = S.parts.length - 1; i >= 0; i--) {
      var p = S.parts[i]; p.life -= dt; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) S.parts.splice(i, 1);
    }
    for (var u = S.popups.length - 1; u >= 0; u--) { S.popups[u].life -= dt; if (S.popups[u].life <= 0) S.popups.splice(u, 1); }
    for (var r = 0; r < S.rings.length; r++) if (S.rings[r].broke && S.rings[r].gone < 1) S.rings[r].gone = Math.min(1, S.rings[r].gone + dt * 2.5);
    for (var r = 0; r < S.rings.length; r++) {
      var ring = S.rings[r];
      if (ring.broke && ring.gone < 1) ring.gone = Math.min(1, ring.gone + dt * 2.5);
      if (!ring.broke && ring.spin) ring.rotOffset = norm(ring.rotOffset + ring.spin * dt);
    }
    S.shake = Math.max(0, S.shake - 40 * dt); S.flash = Math.max(0, S.flash - 3 * dt);
    var b = S.ball;
    b.squash = Math.max(0, b.squash - dt * 5);
    if (b.dead || mode !== 'run') return;
    if (keyDir) {
      S.rot += keyDir * 3.4 * dt;
      S.rotV = keyDir * 1.8;
    } else if (Math.abs(S.rotV) > 0.001) {
      S.rot += S.rotV * dt;
      S.rotV *= Math.pow(0.0008, dt); 
    }
    var prev = b.y;
    b.vy = Math.min(b.vy + G * dt, 1400); b.y += b.vy * dt;
    for (var k = 0; k < S.rings.length; k++) {
      var R = S.rings[k];
      if (R.broke) continue;
      var surf = R.y - BALL_R;
      if (!(prev <= surf && b.y >= surf && b.vy > 0)) continue;
      if (R.finish) { b.y = surf; b.vy = -BOUNCE * 0.7; win(); return; }
      var a = norm(FRONT - (S.rot + (R.rotOffset || 0)));
      if (inArc(a, R.gap, R.gapLen)) {
        R.broke = true; S.streak++; S.passed++;
        S.score += S.streak; S.popups.push({ y: R.y, txt: '+' + S.streak, life: 0.7 });
        beep(420 + S.streak * 70, 0.09, 'triangle', 0.05); hud();
        continue;
      }
      if (S.streak >= 3) {
        R.broke = true; S.passed++; S.score += S.streak * 2; S.streak = 0; S.shake = 8;
        S.popups.push({ y: R.y, txt: T('Smash!'), life: 0.9 });
        for (var z = 0; z < 22; z++) S.parts.push(part(W / 2 + rnd(-90, 90), R.y, rnd(-300, 300), rnd(-360, -60), 'hsl(' + S.hue[0] + ',' + S.hue[1] + '%,60%)', rnd(0.4, 0.8)));
        beep(140, 0.25, 'square', 0.07, 60); buzz(25);
        b.y = surf; b.vy = -BOUNCE; b.squash = 1; hud();
        return;
      }
      var red = false;
      for (var j = 0; j < R.reds.length; j++) if (inArc(a, R.reds[j][0], R.reds[j][1])) red = true;
      b.y = surf;
      if (red) { die(); return; }
      b.vy = -BOUNCE; b.squash = 1; S.streak = 0;
      S.splats.push({ ring: k, a: a, life: 2.5 });
      if (S.splats.length > 14) S.splats.shift();
      beep(300, 0.07, 'sine', 0.05, 200);
      return;
    }
    // camera only goes down
    var want = b.y - VH * 0.33;
    if (want > S.cam) S.cam += (want - S.cam) * Math.min(1, dt * 12);
  }

  // ---------- draw ----------
  function ringGeom() {
    var rx = Math.min(W * 0.4, 165);
    return {
      rx: rx,
      ry: rx * 0.34,
      irx: 18,
      iry: 18 * 0.34,
      h: 16
    };
  }

  function drawSector(cx0, sy, g, a0, a1, color, sideColor, rimColor, capStart, capEnd) {
    var steps = Math.max(4, Math.ceil((a1 - a0) / 0.05));
    var i, a, cs, sn;
    var isFront = Math.sin((a0 + a1) * 0.5) >= 0;

    if (isFront) {
      cx.beginPath();
      for (i = 0; i <= steps; i++) {
        a = a0 + (a1 - a0) * (i / steps);
        cs = Math.cos(a); sn = Math.sin(a);
        if (i === 0) cx.moveTo(cx0 + cs * g.rx, sy + sn * g.ry);
        else cx.lineTo(cx0 + cs * g.rx, sy + sn * g.ry);
      }
      for (i = steps; i >= 0; i--) {
        a = a0 + (a1 - a0) * (i / steps);
        cs = Math.cos(a); sn = Math.sin(a);
        cx.lineTo(cx0 + cs * g.rx, sy + sn * g.ry + g.h);
      }
      cx.closePath();
      cx.fillStyle = sideColor;
      cx.fill();
    }

    var caps = [];
    if (capStart) caps.push(a0);
    if (capEnd) caps.push(a1);
    caps.forEach(function (edgeA) {
      var ecs = Math.cos(edgeA), esn = Math.sin(edgeA);
      cx.beginPath();
      cx.moveTo(cx0 + ecs * g.irx, sy + esn * g.iry);
      cx.lineTo(cx0 + ecs * g.rx,  sy + esn * g.ry);
      cx.lineTo(cx0 + ecs * g.rx,  sy + esn * g.ry + g.h);
      cx.lineTo(cx0 + ecs * g.irx, sy + esn * g.iry + g.h);
      cx.closePath();
      cx.fillStyle = sideColor;
      cx.fill();
    });

    cx.beginPath();
    for (i = 0; i <= steps; i++) {
      a = a0 + (a1 - a0) * (i / steps);
      cs = Math.cos(a); sn = Math.sin(a);
      if (i === 0) cx.moveTo(cx0 + cs * g.rx, sy + sn * g.ry);
      else cx.lineTo(cx0 + cs * g.rx, sy + sn * g.ry);
    }
    for (i = steps; i >= 0; i--) {
      a = a0 + (a1 - a0) * (i / steps);
      cs = Math.cos(a); sn = Math.sin(a);
      cx.lineTo(cx0 + cs * g.irx, sy + sn * g.iry);
    }
    cx.closePath();
    cx.fillStyle = color;
    cx.fill();

    cx.beginPath();
    for (i = 0; i <= steps; i++) {
      a = a0 + (a1 - a0) * (i / steps);
      cs = Math.cos(a); sn = Math.sin(a);
      if (i === 0) cx.moveTo(cx0 + cs * g.rx, sy + sn * g.ry);
      else cx.lineTo(cx0 + cs * g.rx, sy + sn * g.ry);
    }
    cx.lineWidth = 1.8;
    cx.strokeStyle = rimColor;
    cx.stroke();
  }

  function ringPieces(R) {
    if (R.finish) return [[0, TAU, false]];
    var out = [];
    var s = R.gap + R.gapLen;
    var total = TAU - R.gapLen;
    var pts = [0, total];
    for (var j = 0; j < R.reds.length; j++) {
      var rStart = norm(R.reds[j][0] - s);
      var rEnd = rStart + R.reds[j][1];
      if (rStart > 0 && rStart < total) pts.push(rStart);
      if (rEnd > 0 && rEnd < total) pts.push(rEnd);
    }
    pts.sort(function (a, b) { return a - b; });

    for (var i = 0; i < pts.length - 1; i++) {
      var d0 = pts[i], d1 = pts[i + 1];
      if (d1 - d0 < 0.005) continue;
      var mid = s + (d0 + d1) * 0.5;
      var isRed = false;
      for (var k = 0; k < R.reds.length; k++) {
        if (inArc(mid, R.reds[k][0], R.reds[k][1])) { isRed = true; break; }
      }
      out.push([s + d0, d1 - d0, isRed]);
    }
    return out;
  }

  function drawRing(R, front) {
    var g = ringGeom(), sy = R.y - S.cam + (R.gone * 90);
    if (sy < -60 || sy > VH + 80 || R.gone >= 1) return;

    cx.save();
    cx.globalAlpha = 1 - R.gone;

    var base     = R.finish ? 'hsl(45, 95%, 58%)' : 'hsl(' + S.hue[0] + ',' + S.hue[1] + '%, 60%)';
    var baseSide = R.finish ? 'hsl(38, 85%, 38%)' : 'hsl(' + S.hue[0] + ',' + S.hue[1] + '%, 34%)';
    var baseRim  = R.finish ? 'hsl(48, 100%, 75%)' : 'hsl(' + S.hue[0] + ',' + S.hue[1] + '%, 74%)';

    var pcs = R.pieces || (R.pieces = ringPieces(R));
    var burst = R.gone * 110;

    var subSectors = [];
    for (var i = 0; i < pcs.length; i++) {
      var p = pcs[i];
      var wa0 = norm(p[0] + S.rot + (R.rotOffset || 0));
      var len = p[1];
      var isRed = p[2];
      var pieceCenterAngle = wa0 + len * 0.5;

      var cuts = [0, len];
      [0, Math.PI, TAU, Math.PI * 3].forEach(function (boundary) {
        var rel = boundary - wa0;
        if (rel > 0.005 && rel < len - 0.005) cuts.push(rel);
      });
      cuts.sort(function (a, b) { return a - b; });

      for (var c = 0; c < cuts.length - 1; c++) {
        var segStart = wa0 + cuts[c];
        var segEnd = wa0 + cuts[c + 1];
        var midAngle = (segStart + segEnd) * 0.5;
        var isFrontHalf = Math.sin(midAngle) >= 0;
        if (isFrontHalf === front) {
          subSectors.push({
            a0: segStart,
            a1: segEnd,
            midY: Math.sin(midAngle),
            burstAngle: pieceCenterAngle,
            red: isRed,
            capStart: cuts[c] === 0 && !R.finish,
            capEnd: cuts[c + 1] === len && !R.finish
          });
        }
      }
    }

    subSectors.sort(function (a, b) { return a.midY - b.midY; });

    for (var s = 0; s < subSectors.length; s++) {
      var sec = subSectors[s];
      var ox = Math.cos(sec.burstAngle) * burst;
      var oy = Math.sin(sec.burstAngle) * burst * 0.35;
      drawSector(
        W / 2 + ox, sy + oy, g, sec.a0, sec.a1,
        sec.red ? '#ff3b5c' : base,
        sec.red ? '#9e112b' : baseSide,
        sec.red ? '#ff8599' : baseRim,
        sec.capStart, sec.capEnd
      );
    }

    cx.restore();
  }

  function draw() {
    cx.setTransform(scale, 0, 0, scale, 0, 0);
    if (S.shake) cx.translate(rnd(-S.shake, S.shake) * 0.4, rnd(-S.shake, S.shake) * 0.4);
    var h = S.hue[0], bg = cx.createLinearGradient(0, 0, 0, VH);
    bg.addColorStop(0, 'hsl(' + h + ',45%,22%)'); bg.addColorStop(1, 'hsl(' + ((h + 40) % 360) + ',50%,12%)');
    cx.fillStyle = bg; cx.fillRect(-20, -20, W + 40, VH + 40);
    // soft stars
    cx.fillStyle = 'rgba(255,255,255,.12)';
    for (var s = 0; s < 30; s++) { var yy = ((s * 97 - S.cam * 0.2) % VH + VH) % VH; cx.fillRect((s * 53) % W, yy, 2, 2); }
    var vis = S.rings;
    for (var i = vis.length - 1; i >= 0; i--) drawRing(vis[i], false);
    // pole
    var pg = cx.createLinearGradient(W / 2 - 16, 0, W / 2 + 16, 0);
    pg.addColorStop(0, 'rgba(255,255,255,.55)'); pg.addColorStop(0.5, 'rgba(255,255,255,.9)'); pg.addColorStop(1, 'rgba(255,255,255,.45)');
    cx.fillStyle = pg; cx.fillRect(W / 2 - 15, -20, 30, VH + 40);
    for (var j = 0; j < vis.length; j++) drawRing(vis[j], true);
    // splats on the floor the ball bounced on
    var g = ringGeom();
    var trackRx = (g.irx + g.rx) * 0.56;
    var trackRy = (g.iry + g.ry) * 0.56;
    for (var k = 0; k < S.splats.length; k++) {
      var sp = S.splats[k], R = S.rings[sp.ring];
      if (!R || R.broke) continue;
      var wa = sp.a + S.rot + (R.rotOffset || 0);
      if (Math.sin(wa) < -0.95) continue;

      var sx = W / 2 + Math.cos(wa) * trackRx;
      var sy = R.y - S.cam + Math.sin(wa) * trackRy;

      cx.save();
      cx.translate(sx, sy);
      cx.scale(1, 0.36); 
      cx.fillStyle = 'rgba(255, 255, 255, 0.85)';

      cx.beginPath();
      for (var p = 0; p <= 12; p++) {
        var ang = (p / 12) * TAU;
        var rad = 11 + Math.sin(ang * 3 + sp.a * 5) * 3.5 + Math.cos(ang * 5) * 2;
        if (p === 0) cx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else cx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      cx.closePath();
      cx.fill();

      for (var d = 0; d < 4; d++) {
        var da = sp.a * 3 + d * 1.6;
        var dist = 16 + (d % 2) * 4;
        cx.beginPath();
        cx.arc(Math.cos(da) * dist, Math.sin(da) * dist, 2.2 - (d % 2) * 0.6, 0, TAU);
        cx.fill();
      }
      cx.restore();
    }
    // ball
    var trackRy = (g.iry + g.ry) * 0.56;
    var b = S.ball, by = b.y - S.cam + trackRy;
    if (!b.dead) {
      var sq = b.squash, sx = 1 + sq * 0.28, syy = 1 - sq * 0.28;
      var hot = S.streak >= 3;

      for (var ti = 0; ti < S.rings.length; ti++) {
        var tr = S.rings[ti];
        if (tr.broke || tr.y < b.y) continue;
        var aShadow = norm(FRONT - S.rot);
        if (!inArc(aShadow, tr.gap, tr.gapLen)) {
          var distToFloor = Math.max(0, tr.y - BALL_R - b.y);
          var shScale = Math.max(0.2, 1 - distToFloor / 130);
          var shY = tr.y - S.cam + trackRy;
          cx.fillStyle = 'rgba(0, 0, 0, ' + (0.28 * shScale) + ')';
          cx.beginPath();
          cx.ellipse(W / 2, shY, BALL_R * 1.1 * shScale, BALL_R * 0.35 * shScale, 0, 0, TAU);
          cx.fill();
        }
        break;
      }

      if (hot) {
        var glow = cx.createRadialGradient(W / 2, by - 4, 2, W / 2, by - 4, BALL_R * 2.2);
        glow.addColorStop(0, 'rgba(255, 150, 30, 0.5)');
        glow.addColorStop(1, 'rgba(255, 80, 0, 0)');
        cx.fillStyle = glow;
        cx.beginPath();
        cx.arc(W / 2, by - 4, BALL_R * 2.2, 0, TAU);
        cx.fill();
      }

      if (b.vy > 240) {
        var trailH = Math.min(34, (b.vy - 240) * 0.032);
        var tg = cx.createLinearGradient(W / 2, by - trailH, W / 2, by);
        tg.addColorStop(0, 'rgba(255, 255, 255, 0)');
        tg.addColorStop(1, hot ? 'rgba(255, 140, 40, 0.4)' : 'rgba(255, 255, 255, 0.3)');
        cx.fillStyle = tg;
        cx.beginPath();
        cx.moveTo(W / 2 - BALL_R * 0.8, by);
        cx.lineTo(W / 2, by - trailH);
        cx.lineTo(W / 2 + BALL_R * 0.8, by);
        cx.closePath();
        cx.fill();
      }

      cx.save();
      cx.translate(W / 2, by + sq * 3);
      cx.scale(sx, syy);

      var grad = cx.createRadialGradient(-BALL_R * 0.3, -BALL_R * 0.35, BALL_R * 0.15, 0, 0, BALL_R);
      if (hot) {
        grad.addColorStop(0, '#fff7cc');
        grad.addColorStop(0.55, '#ff9a1f');
        grad.addColorStop(1, '#d9381e');
      } else {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.7, '#f8fafc');
        grad.addColorStop(1, '#cbd5e1');
      }
      cx.fillStyle = grad;
      cx.beginPath();
      cx.arc(0, 0, BALL_R, 0, TAU);
      cx.fill();

      cx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      cx.beginPath();
      cx.ellipse(-BALL_R * 0.35, -BALL_R * 0.35, BALL_R * 0.26, BALL_R * 0.15, -0.7, 0, TAU);
      cx.fill();

      cx.restore();
    }

    for (var u = 0; u < S.popups.length; u++) {
      var pu = S.popups[u];
      cx.globalAlpha = Math.min(1, pu.life * 2);
      cx.fillStyle = '#fff';
      cx.font = '900 26px -apple-system, Segoe UI, Roboto, sans-serif';
      cx.textAlign = 'center';
      cx.fillText(pu.txt, W / 2 + g.rx * 0.65, pu.y - S.cam - 30 - (0.7 - pu.life) * 40);
    }
    cx.globalAlpha = 1;
  }

  var last = performance.now(), acc = 0, FIXED = 1 / 120;
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (mode === 'run') { acc += dt; while (acc >= FIXED) { step(FIXED); acc -= FIXED; if (mode !== 'run') break; } }
    else if (mode === 'menu') { S.rot += dt * 0.5; }
    else if (mode === 'dead' || mode === 'win' || S.ball.dead) { step(dt); }
    if (mode === 'run' && S.ball.dead) step(dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.__hd = {
    state: function () { return { mode: mode, level: level, score: S.score, passed: S.passed, rings: S.rings.length - 1, y: S.ball.y, vy: S.ball.vy, streak: S.streak }; },
    // the next unbroken floor below the ball, in ring-local angles
    next: function () { for (var i = 0; i < S.rings.length; i++) { var R = S.rings[i]; if (!R.broke && R.y >= S.ball.y) return { y: R.y, gap: R.gap, gapLen: R.gapLen, reds: R.reds, finish: !!R.finish, rot: S.rot, front: FRONT }; } return null; },
    setRot: function (r) { S.rot = r; }, start: start, next2: nextLevel,
  };
})();
