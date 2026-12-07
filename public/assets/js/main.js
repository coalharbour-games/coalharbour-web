(function () {
  'use strict';

  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function ref(name, scope) {
    return (scope || document).querySelector('[data-ref="' + name + '"]');
  }

  function restartClass(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  /* ---------- Halftone smoke, the sea under the tug and the angler fish ---------- */

  function Fx(root) {
    this.root = root;
    this.fx = ref('fx', root);
    this.cur = ref('cur', root);
    this.seaCv = ref('sea', root);
    this.plumeCv = ref('plume', root);
    this.dark = ref('dark', root);
    this.puffs = [];
    this.plume = [];
    this.T = 0;
    this.plumeLife = 7;
    this.plumeGap = 0.16;
  }

  Fx.prototype.start = function () {
    var self = this, cv = this.fx;
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    this.fit = function () {
      var w = Math.min(window.innerWidth, 2400), h = Math.min(window.innerHeight, 1600), r = Math.min(window.devicePixelRatio || 1, 1.5);
      cv.width = Math.round(w * r); cv.height = Math.round(h * r); cv.style.width = w + 'px'; cv.style.height = h + 'px';
      ctx.setTransform(r, 0, 0, r, 0, 0); self.fw = w; self.fh = h;
    };
    this.fit();
    window.addEventListener('resize', this.fit);
    this.root.addEventListener('pointerleave', function () { self.onLeave(); });
    this.root.addEventListener('pointerdown', function (e) { self.onMove(e); });
    this.root.addEventListener('pointermove', function (e) { self.onMove(e); }, { passive: true });

    var P = [[728, 278], [700, 236], [640, 205], [540, 182], [430, 146], [330, 118], [240, 146], [192, 232], [180, 340], [192, 458]], seg = [], L = 0;
    for (var i = 1; i < P.length; i++) {
      var a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      seg.push({ a: a, b: b, l: l, s: L }); L += l;
    }
    this.path = { seg: seg, L: L };

    var WL = [[0,955],[25,955],[50,955],[75,955],[100,955],[125,955],[150,955],[175,976],[200,1013],[225,1010],[250,1004],[275,1000],[300,1002],[325,1006],[350,1018],[375,1031],[400,1033],[425,1025],[450,1028],[475,1044],[500,1055],[525,1060],[550,1062],[575,1062],[600,1053],[625,1047],[650,1043],[675,1033],[700,1011],[725,1015],[750,1013],[775,1027],[800,1043],[825,1050],[850,1053],[875,1060],[900,1067],[925,1075],[950,1084],[975,1089],[1000,1090],[1025,1079],[1050,1053],[1075,1016],[1100,974],[1115,936],[1135,940],[1160,955],[1305,955]];
    var wx = new Float32Array(1306);
    for (var x = 0, s = 0; x <= 1305; x++) {
      while (s < WL.length - 2 && x > WL[s + 1][0]) s++;
      var p = WL[s], q = WL[s + 1];
      wx[x] = p[1] + (q[1] - p[1]) * Math.max(0, Math.min(1, (x - p[0]) / (q[0] - p[0])));
    }
    this.wx = wx;
    this.seaImg = new Image();
    this.seaImg.src = '/assets/img/sea.webp';

    for (var age = 0; age < this.plumeLife; age += this.plumeGap) this.emitPlume(age, 0);
    var last = performance.now(), acc = 0;
    var tick = function (now) {
      var dt = Math.min(0.05, (now - last) / 1000), pd = reduce ? 0 : dt;
      last = now;
      self.T += pd; acc += pd;
      while (acc > self.plumeGap) { acc -= self.plumeGap; self.emitPlume(0, 0); }
      self.plume = self.plume.filter(function (pp) { return (pp.age += pd) < pp.life; });
      self.draw(ctx, dt);
      self.drawPlume();
      self.angTurn();
      self.drawUnder();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  Fx.prototype.onLeave = function () {
    if (this.cur) this.cur.style.opacity = '0';
    if (this.dark) { this.dark.style.setProperty('--my', '-80%'); this.inDeep = false; }
  };

  Fx.prototype.onMove = function (e) {
    var deepEl = e.target && e.target.closest && e.target.closest('[data-deep]');
    if (deepEl && this.dark) {
      var dr = deepEl.getBoundingClientRect();
      this.dark.style.setProperty('--mx', (e.clientX - dr.left) + 'px');
      this.dark.style.setProperty('--my', (e.clientY - dr.top) + 'px');
      this.inDeep = true;
    } else if (this.inDeep && this.dark) {
      this.dark.style.setProperty('--my', '-80%');
      this.inDeep = false;
    }
    if (deepEl && this.dark) this.angler(e.clientX, e.clientY);
    if (e.pointerType === 'mouse' && this.cur) {
      var c = this.cur, el = e.target, field = el && el.closest && el.closest('input,textarea,select');
      c.style.transform = 'translate(' + (e.clientX - 2) + 'px,' + (e.clientY - 18) + 'px)';
      c.style.opacity = field ? '0' : '1';
      var hot = !field && !!(el && el.closest && el.closest('a,button,.ctry'));
      var cls = (hot ? 'curhot' : '') + (deepEl ? ' curdeep' : '');
      if (cls !== this.curCls) { this.curCls = cls; c.className = cls; }
      if (!this.curOn) { this.curOn = true; this.root.classList.add('fakecur'); }
    }
    if (reduce || e.pointerType === 'touch') return;
    var now = performance.now();
    if (this.lastX == null) { this.lastX = e.clientX; this.lastY = e.clientY; this.lastT = now; return; }
    var dx = e.clientX - this.lastX, dy = e.clientY - this.lastY;
    if (dx * dx + dy * dy < 900 || now - this.lastT < 90) return;
    this.lastX = e.clientX; this.lastY = e.clientY; this.lastT = now;
    var lightZone = e.target && e.target.closest && e.target.closest('[data-smoke]');
    var big = Math.random() < 0.2, rn = Math.random;
    if (deepEl) {
      this.spawn(e.clientX + rn() * 6, e.clientY - 4, { n: 1, size: 1.6 + rn() * 1.4, grow: 2, life: 1.3, vx: 0, vy: -46 - rn() * 20, spread: 2, peak: 0.3, op: 0.45, ink: 1 });
      return;
    }
    this.spawn(e.clientX + 13, e.clientY - 9, { n: rn() < 0.4 ? 2 : 1, size: 2.5 + rn() * (big ? 5 : 2.5), grow: 4 + rn() * (big ? 12 : 7), life: 0.7 + rn() * 0.6, vx: -dx * 0.12, vy: -5 - rn() * 8, spread: 2 + rn() * 4, peak: 0.08 + rn() * 0.14, op: 0.2 + rn() * 0.3, ink: lightZone ? 1 : 0 });
  };

  Fx.prototype.emitPlume = function (age, boost) {
    var g = function () { return Math.max(-1.6, Math.min(1.6, (Math.random() + Math.random() + Math.random() - 1.5) * 1.2)); };
    this.plume.push({ age: age, life: this.plumeLife * (0.85 + Math.random() * 0.3), n: g(), n2: g(), ph: Math.random() * 6.28, j: (Math.random() - 0.5) * 0.06, peak: 0.1 * (0.3 + Math.random() * 2.2) + boost, sz: 0.5 + Math.random() * 1.0, op: 0.75 + Math.random() * 0.25 });
  };

  Fx.prototype.pathAt = function (u) {
    var P = this.path, s = Math.max(0, Math.min(1, u)) * P.L, g = P.seg[P.seg.length - 1];
    for (var i = 0; i < P.seg.length; i++) { if (s <= P.seg[i].s + P.seg[i].l) { g = P.seg[i]; break; } }
    var f = Math.min(1, (s - g.s) / g.l), tx = (g.b[0] - g.a[0]) / g.l, ty = (g.b[1] - g.a[1]) / g.l;
    return { x: g.a[0] + (g.b[0] - g.a[0]) * f, y: g.a[1] + (g.b[1] - g.a[1]) * f, nx: -ty, ny: tx };
  };

  Fx.prototype.spawn = function (cx, cy, o) {
    var R = this.root.getBoundingClientRect(), blobs = [];
    for (var i = 0; i < o.n; i++) {
      var a = Math.random() * Math.PI * 2, s = o.spread * (0.4 + Math.random() * 0.6);
      blobs.push({ ox: (Math.random() - 0.5) * o.size, oy: (Math.random() - 0.5) * o.size, bvx: Math.cos(a) * s, bvy: Math.sin(a) * s * 0.7, k: 0.6 + Math.random() * 0.6 });
    }
    this.puffs.push({ x: cx - R.left, y: cy - R.top, vx: o.vx + (Math.random() - 0.5) * 10, vy: o.vy, age: 0, life: o.life, size: o.size, grow: o.grow, peak: o.peak, op: o.op == null ? 0.85 : o.op, ink: o.ink, blobs: blobs });
    if (this.puffs.length > 60) this.puffs.shift();
  };

  /* Accumulates soft blobs on a hexagonal dot grid and draws them as halftone dots. */
  function Halftone(cellKeyWidth) {
    this.cells = new Map();
    this.kw = cellKeyWidth;
  }

  Halftone.prototype.add = function (px, py, sig, amp, op, ink, clip) {
    if (amp < 0.01 || sig <= 0.5) return;
    var DX = 4.53, DY = 2.265, ext = sig * 2.4, e2 = ext * ext, inv = 1 / (2 * sig * sig);
    var j0 = Math.max(Math.ceil((py - ext) / DY), clip.j0), j1 = Math.min(Math.floor((py + ext) / DY), clip.j1);
    for (var j = j0; j <= j1; j++) {
      var cy = j * DY, dy = cy - py, dy2 = dy * dy, off = (j & 1) * DX / 2;
      var i0 = Math.max(Math.ceil((px - ext - off) / DX), clip.i0), i1 = Math.floor((px + ext - off) / DX);
      for (var i = i0; i <= i1; i++) {
        var cx = i * DX + off, dx = cx - px, d2 = dx * dx + dy2;
        if (d2 > e2) continue;
        var I = amp * Math.exp(-d2 * inv);
        if (I < 0.008) continue;
        var key = j * this.kw + i, c = this.cells.get(key);
        if (c) { c.I += I; c.w += I * op; } else this.cells.set(key, { px: cx, py: cy, I: I, w: I * op, ink: ink });
      }
    }
  };

  Halftone.prototype.paint = function (ctx, ox, oy, colour) {
    var B = 7, RMAX = 2.05, groups = [];
    this.cells.forEach(function (c) {
      if (c.I < 0.03) return;
      var sat = 1 - Math.exp(-1.5 * c.I), r = RMAX * Math.sqrt(sat);
      if (r < 0.3) return;
      var b = Math.max(0, Math.min(B - 1, Math.round(Math.min(1, c.w / c.I) * (0.4 + 0.6 * sat) * (B - 1)))), key = c.ink * B + b;
      (groups[key] = groups[key] || []).push(c.px + ox, c.py + oy, r);
    });
    groups.forEach(function (g, key) {
      if (!g) return;
      ctx.beginPath();
      for (var i = 0; i < g.length; i += 3) { ctx.moveTo(g[i] + g[i + 2], g[i + 1]); ctx.arc(g[i], g[i + 1], g[i + 2], 0, 6.2832); }
      ctx.fillStyle = colour(key >= B, (key % B + 1) / B);
      ctx.fill();
    });
  };

  var smokeColour = function (light, a) {
    return light ? 'rgba(237,227,204,' + (a * 0.82).toFixed(2) + ')' : 'rgba(20,19,17,' + (a * 0.94).toFixed(2) + ')';
  };

  Fx.prototype.draw = function (ctx, dt) {
    ctx.clearRect(0, 0, this.fw || 0, this.fh || 0);
    var R = this.root.getBoundingClientRect(), DY = 2.265;
    var vt = -R.top, vb = (this.fh || 0) - R.top;
    var ht = new Halftone(200000), clip = { j0: Math.floor(vt / DY) - 1, j1: Math.ceil(vb / DY) + 1, i0: -Infinity };
    this.puffs = this.puffs.filter(function (p) { return (p.age += dt) < p.life; });
    for (var n = 0; n < this.puffs.length; n++) {
      var p = this.puffs[n];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.995;
      var a = p.age / p.life, fade = Math.min(1, a * 7) * Math.pow(1 - a, 1.5) * p.peak, sig = p.size + p.grow * p.age;
      for (var k = 0; k < p.blobs.length; k++) {
        var b = p.blobs[k];
        ht.add(p.x + b.ox + b.bvx * p.age, p.y + b.oy + b.bvy * p.age, sig, b.k * fade, p.op, p.ink, clip);
      }
    }
    if (ht.cells.size) ht.paint(ctx, R.left, R.top, smokeColour);
  };

  Fx.prototype.angler = function (x, y) {
    var ang = this.angEl || (this.angEl = this.dark.querySelector('.ang'));
    if (!ang) return;
    var eye = this.angEye || (this.angEye = ang.querySelector('.aeye')), sock = this.angSock || (this.angSock = ang.querySelector('.asock'));
    var jaw = this.angJaw || (this.angJaw = ang.querySelector('.ajaw')), sw = this.angSw || (this.angSw = ang.closest('.aswim'));
    if (!sock || !jaw) return;
    var tr = sw ? getComputedStyle(sw).transform : 'none', fl = !!tr && tr.indexOf('matrix(') === 0 && parseFloat(tr.slice(7)) < 0;
    var er = sock.getBoundingClientRect(), vx = x - (er.left + er.width / 2), vy = y - (er.top + er.height / 2), d = Math.hypot(vx, vy) || 1, m = Math.min(2.7, d / 30);
    if (eye) eye.setAttribute('transform', 'translate(' + ((fl ? -vx : vx) / d * m).toFixed(2) + ' ' + (vy / d * m).toFixed(2) + ')');
    if (reduce) return;
    var jr = jaw.getBoundingClientRect(), mx = jr.left + jr.width * (fl ? 0.2 : 0.8), my = jr.top + jr.height * 0.3;
    var now = performance.now(), near = Math.hypot(x - mx, y - my) < 90;
    if (!near || (this.snapT != null && now - this.snapT < 3200)) return;
    this.snapT = now;
    var glow = this.angGlow || (this.angGlow = this.dark.querySelector('.angg'));
    [ang, glow].forEach(function (el) { if (el) restartClass(el, 'snap'); });
    clearTimeout(this.snapTo);
    this.snapTo = setTimeout(function () { ang.classList.remove('snap'); if (glow) glow.classList.remove('snap'); }, 1000);
  };

  /* Bubbles burst exactly when the swimming angler turns around. */
  Fx.prototype.angTurn = function () {
    if (reduce || !this.dark) return;
    var sw = this.angSw || (this.angSw = this.dark.querySelector('.aswim'));
    if (!sw || !sw.getAnimations) return;
    var an = sw.getAnimations()[0];
    if (!an || !an.effect) return;
    var p = an.effect.getComputedTiming().progress;
    if (p == null) return;
    var last = this.turnP;
    this.turnP = p;
    if (last == null) return;
    if ((p >= last ? p - last : p + 1 - last) > 0.02) return;
    var dark = this.dark;
    var fire = function (sel) { var el = dark.querySelector(sel); if (el) restartClass(el, 'go'); };
    var crossed = function (at) { return (last < at && p >= at) || (p < last && (last < at || p >= at)); };
    if (crossed(0.486)) fire('.abA');
    if (crossed(0.986)) fire('.abB');
  };

  Fx.prototype.drawPlume = function () {
    var cv = this.plumeCv;
    if (!cv || !cv.getContext || !this.plume.length) return;
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    var box = cv.getBoundingClientRect();
    if (box.bottom < -40 || box.top > (this.fh || window.innerHeight || 0) + 40) return;
    var pr = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(w * pr), H = Math.round(h * pr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    var ctx = this.plumeCtx || (this.plumeCtx = cv.getContext('2d'));
    if (!ctx) return;
    ctx.setTransform(pr, 0, 0, pr, 0, 0); ctx.clearRect(0, 0, w, h);
    var iw = w / 1.24, k = iw / 1305, ox = 0.12 * iw, oy = 0.12 * (h / 1.24);
    var ht = new Halftone(4000), clip = { j0: 0, j1: Math.floor(h / 2.265), i0: 0 };
    for (var n = 0; n < this.plume.length; n++) {
      var p = this.plume[n], u = p.age / p.life, q = this.pathAt(u + p.j);
      var lat = p.n * (6 + 70 * u) + Math.sin(this.T * 0.7 + p.ph) * 9 * u;
      var env = Math.min(1, u * 9) * (u < 0.7 ? 1 : Math.max(0, (1 - u) / 0.3)), sig = (9 + 58 * u) * k * p.sz;
      var cx = ox + (q.x + q.nx * lat) * k, cy = oy + (q.y + q.ny * lat) * k;
      ht.add(cx, cy, sig, p.peak * env, p.op, 0, clip);
      ht.add(cx + p.n2 * 18 * u * k, cy - 10 * u * k, sig * 0.7, p.peak * env * 0.8, p.op, 0, clip);
    }
    ht.paint(ctx, 0, 0, smokeColour);
  };

  Fx.prototype.drawUnder = function () {
    var cv = this.seaCv;
    if (!cv || !this.wx || !cv.getContext) return;
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    var box = cv.getBoundingClientRect();
    if (box.bottom < -40 || box.top > (this.fh || 0) + 40) return;
    var pr = Math.min(window.devicePixelRatio || 1, 1.5), W = Math.round(w * pr), H = Math.round(h * pr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    var ctx = this.seaCtx || (this.seaCtx = cv.getContext('2d'));
    if (!ctx) return;
    ctx.setTransform(pr, 0, 0, pr, 0, 0); ctx.clearRect(0, 0, w, h);
    var iw = w / 1.32, k = iw / 1305, ox = 0.16 * iw, T = this.T, wx = this.wx;
    var sm = function (a, b, x) { var q = Math.max(0, Math.min(1, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
    var inside = function (xc, yc) {
      var wl = wx[Math.min(1305, Math.max(0, Math.round(xc)))];
      if (yc < wl - 4) return 0;
      var lx = (yc > 957 ? 233 * (yc - 957) / 324 : 0) - 110 + 55 * Math.sin(T * 0.55 + yc / 38);
      var rx = (yc > 980 ? 1280 - 263 * (yc - 980) / 274 : 1280) + 110 + 55 * Math.sin(T * 0.47 + yc / 44 + 1.7);
      if (xc < lx || xc > rx) return 0;
      var ex = (xc - 652) / 800, ey = (yc - 1085) / 270, e = ex * ex + ey * ey;
      if (e >= 1) return 0;
      return (1 - sm(0.55, 1, e)) * sm(0, 50, Math.min(xc - lx, rx - xc)) * sm(-4, 16, yc - wl);
    };
    var SX = 17, SY = 12, drift = (T * 22) % SX, yr, row, x0;
    ctx.beginPath();
    for (yr = 952, row = 0; yr < 1330; yr += SY, row++) {
      var off = (row & 1) * SX / 2;
      for (x0 = -260 + off - drift; x0 < 1570; x0 += SX) {
        var ph = (x0 + T * 55) / 170 * 6.2832 + row * 0.55, xc = x0 + Math.cos(ph) * 5, yc = yr + Math.sin(ph) * 5.5;
        var near = Math.exp(-(xc - 650) * (xc - 650) / 176400 - (yc - 1040) * (yc - 1040) / 26000);
        var m = inside(xc, yc) * Math.max(0.2 + 0.8 * sm(0.15, 0.85, 0.5 + 0.5 * Math.sin(xc / 190 + T * 0.45 - yc / 70) * Math.sin(xc / 97 - T * 0.3 + 1.3)), near) * (0.6 + 1.1 * near);
        if (m <= 0.02) continue;
        var r = (0.6 + 1.05 * (0.5 + 0.5 * Math.sin(ph + 1.2))) * Math.sqrt(m);
        if (r < 0.35) continue;
        var X = ox + xc * k, Y = yc * k;
        ctx.moveTo(X + r, Y); ctx.arc(X, Y, r, 0, 6.2832);
      }
    }
    ctx.fillStyle = 'rgba(24,112,204,.8)';
    ctx.fill();
    var si = this.seaImg;
    if (si && si.complete && si.naturalWidth) {
      var BW = Math.round(iw * pr), BH = Math.round(425 * k * pr), buf = this.seaBuf;
      if (!buf || buf.width !== BW || buf.height !== BH) {
        buf = this.seaBuf = document.createElement('canvas'); buf.width = BW; buf.height = BH;
        var bc = buf.getContext('2d'); bc.imageSmoothingEnabled = true; bc.imageSmoothingQuality = 'high';
        bc.drawImage(si, 0, 0, BW, BH);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      var X0 = Math.round(ox * pr), Y0 = Math.round(900 * k * pr), S = 2;
      for (var y = 0; y < BH; y += S) {
        var ycc = 900 + y / (k * pr), damp = Math.min(1, Math.max(0.3, (ycc - 950) / 120));
        var dx = reduce ? 0 : Math.round((5 * Math.sin(ycc / 34 + T * 0.9) + 2.5 * Math.sin(ycc / 75 - T * 0.55)) * k * pr * damp);
        var hh = Math.min(S, BH - y);
        ctx.drawImage(buf, 0, y, BW, hh, X0 + dx, Y0 + y, BW, hh);
      }
      ctx.setTransform(pr, 0, 0, pr, 0, 0);
    }
    var DX = 4.4, DY = 2.2, sx = DX / k, sy = DY / k;
    ctx.beginPath();
    for (var j = 0; ; j++) {
      var yj = 950 + j * sy;
      if (yj > 1330) break;
      var offj = (j & 1) * sx / 2;
      for (var xj = -230 + offj; xj < 1540; xj += sx) {
        var mm = inside(xj, yj);
        if (mm <= 0.02) continue;
        var crest = Math.sin(yj / 9 + 2.4 * Math.sin((xj + T * 70) / 115) + 0.7 * Math.sin((xj + T * 40) / 41));
        var f = sm(0.7, 0.99, crest) * sm(0.25, 1, 0.5 + 0.5 * Math.sin((xj + T * 60) / 150 - yj / 45)) * mm;
        if (f < 0.06) continue;
        var rr = 1.35 * Math.sqrt(f);
        if (rr < 0.3) continue;
        var XX = ox + xj * k, YY = yj * k;
        ctx.moveTo(XX + rr, YY); ctx.arc(XX, YY, rr, 0, 6.2832);
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.fill();
  };

  /* ---------- Page interactions ---------- */

  function initReveal() {
    var els = document.querySelectorAll('[data-rv]');
    if (!els.length) return;
    if (typeof IntersectionObserver === 'undefined') {
      Array.prototype.forEach.call(els, function (el) { el.classList.remove('out'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.remove('out');
        io.unobserve(e.target);
      });
    }, { threshold: 0.15 });
    Array.prototype.forEach.call(els, function (el) { io.observe(el); });
  }

  function initStickyNav() {
    var bar = document.querySelector('.navwrap');
    var root = document.documentElement;
    var entries = [];
    if (location.pathname === '/') {
      Array.prototype.forEach.call(bar.querySelectorAll('a[href^="/#"]'), function (a) {
        var section = document.getElementById(a.getAttribute('href').slice(2));
        if (section && section.tagName !== 'HEADER') entries.push({ section: section, link: a });
      });
    }
    var sections = [document.getElementById('top')];
    entries.forEach(function (e) { if (sections.indexOf(e.section) < 0) sections.push(e.section); });
    sections = sections.filter(Boolean).sort(function (a, b) {
      return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    var current;
    var queued = false;
    function update() {
      queued = false;
      var height = bar.offsetHeight;
      root.style.setProperty('--bar-h', height + 'px');
      // A section counts as current once its top passes a line a quarter down the screen, so short sections still get their turn.
      var line = height + window.innerHeight / 4;
      var active = null;
      sections.forEach(function (s) { if (s.getBoundingClientRect().top <= line) active = s; });
      if (active === current) return;
      current = active;
      entries.forEach(function (e) {
        if (e.section === active) e.link.setAttribute('aria-current', 'location');
        else e.link.removeAttribute('aria-current');
      });
    }
    function queue() {
      if (!queued) { queued = true; requestAnimationFrame(update); }
    }
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    update();
  }

  function initMenu() {
    var toggle = document.querySelector('[data-menu-toggle]'), menu = document.getElementById('mnav');
    if (!toggle || !menu) return;
    function set(open) {
      toggle.classList.toggle('open', open);
      menu.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    toggle.addEventListener('click', function () { set(!menu.classList.contains('open')); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-menu-close]'), function (a) {
      a.addEventListener('click', function () { set(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('open')) { set(false); toggle.focus(); }
    });
  }

  function initTug(fx) {
    var btn = document.querySelector('[data-honk]'), wrap = ref('tugwrap');
    if (!btn || !wrap) return;
    var honks = 0;
    btn.addEventListener('click', function () {
      honks++;
      wrap.className = honks % 2 ? 'honkA' : 'honkB';
      if (fx) [0, 120, 240, 360].forEach(function (d) { setTimeout(function () { fx.emitPlume(0, 0.12); }, d); });
    });
  }

  function initBook() {
    var book = document.querySelector('[data-book]'), hint = ref('bookhint');
    if (!book) return;
    var open = false;
    book.addEventListener('click', function () {
      open = !open;
      book.classList.toggle('open', open);
      // "shut" plays the closing page-bend; it must not run before the book was ever opened.
      book.classList.toggle('shut', !open);
      book.setAttribute('aria-expanded', open ? 'true' : 'false');
      book.setAttribute('aria-label', open ? 'Close the Arms Empire book' : 'Open the Arms Empire book');
      if (hint) hint.textContent = open ? 'Click again to close the book.' : 'Hover to turn it, click to open it.';
    });
  }

  function initCrew() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-flip]'), function (plate) {
      var label = plate.getAttribute('aria-label').replace(/ Turn the plate to read the log entry$/, '');
      plate.addEventListener('click', function () {
        var flipped = plate.classList.toggle('flip');
        plate.setAttribute('aria-pressed', flipped ? 'true' : 'false');
        plate.setAttribute('aria-label', label + (flipped ? ' Turn the plate back' : ' Turn the plate to read the log entry'));
      });
    });
  }

  function initBearings() {
    var readout = ref('readout'), ping = ref('ping'), rose = ref('rose');
    if (!readout) return;
    var BEARINGS = {
      cz: { text: 'BEARING 50°05′N 14°26′E / PRAGUE, CZECHIA', x: '39.9%', y: '48.2%' },
      sk: { text: 'BEARING 49°13′N 18°44′E / ŽILINA, SLOVAKIA', x: '55.7%', y: '55.5%' }
    };
    var picks = 0, roseDeg = 0;
    var buttons = document.querySelectorAll('button[data-bear]');
    Array.prototype.forEach.call(document.querySelectorAll('[data-bear]'), function (el) {
      el.addEventListener('click', function () {
        var key = el.getAttribute('data-bear'), b = BEARINGS[key];
        picks++;
        var odd = picks % 2 === 1;
        Array.prototype.forEach.call(buttons, function (btn) {
          var on = btn.getAttribute('data-bear') === key;
          btn.style.background = on ? '#8E1F17' : 'transparent';
          btn.style.color = on ? '#FFF6E6' : '#8E1F17';
        });
        readout.textContent = b.text;
        readout.className = odd ? 'typeA' : 'typeB';
        if (ping) {
          ping.hidden = false;
          ping.style.left = b.x;
          ping.style.top = b.y;
          Array.prototype.forEach.call(ping.querySelectorAll('[data-ping]'), function (r) { r.className = odd ? 'pingA' : 'pingB'; });
        }
        if (rose) {
          roseDeg += 720 + 360 * Math.floor(Math.random() * 2);
          rose.style.transform = 'rotate(' + roseDeg + 'deg)';
        }
      });
    });
  }

  function initTelegram() {
    var send = ref('tgsend');
    if (!send) return;
    var to = send.getAttribute('href').replace(/\?.*$/, '');
    var name = document.getElementById('tg-name'), mail = document.getElementById('tg-mail'), msg = document.getElementById('tg-msg');
    function update() {
      var n = name.value, m = mail.value, t = msg.value;
      send.setAttribute('href', to + '?subject=' + encodeURIComponent('Telegram from ' + (n || 'a fellow captain')) +
        '&body=' + encodeURIComponent(t + '\n\nFrom: ' + n + '\nReply to: ' + m));
    }
    [name, mail, msg].forEach(function (el) { if (el) el.addEventListener('input', update); });
    update();
  }

  var root = ref('root');
  var fx = null;
  if (root) {
    fx = new Fx(root);
    fx.start();
  }
  initReveal();
  initStickyNav();
  initMenu();
  initTug(fx);
  initBook();
  initCrew();
  initBearings();
  initTelegram();
})();
