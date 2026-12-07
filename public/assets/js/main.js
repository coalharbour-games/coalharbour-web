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
      self.subSync();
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
      c.style.transform = 'translate(' + (e.clientX - 3) + 'px,' + (e.clientY - 3) + 'px)';
      c.style.opacity = field ? '0' : '1';
      var hot = !field && !!(el && el.closest && el.closest('a,button,.ctry'));
      this.curHot = hot;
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
    if (this.curHot) return;
    this.spawn(e.clientX + 13.6, e.clientY + 14.6, { n: rn() < 0.4 ? 2 : 1, size: 2.5 + rn() * (big ? 5 : 2.5), grow: 4 + rn() * (big ? 12 : 7), life: 0.7 + rn() * 0.6, vx: -dx * 0.12, vy: -5 - rn() * 8, spread: 2 + rn() * 4, peak: 0.08 + rn() * 0.14, op: 0.2 + rn() * 0.3, ink: lightZone ? 1 : 0 });
  };

  Fx.prototype.subSync = function () {
    if (!this.dark) return;
    var subs = this.subEls || (this.subEls = Array.prototype.slice.call(this.dark.querySelectorAll('.subway')));
    if (!subs.length) return;
    var W = this.dark.clientWidth || window.innerWidth || 1440, t = performance.now() / 1000;
    var p = reduce ? 0.35 : (t % 130) / 130, x = (-0.45 + 1.5 * p) * W, b = reduce ? 0 : Math.sin(t * 0.698);
    var tr = 'translate(' + x.toFixed(1) + 'px,' + (4 + 4 * b).toFixed(1) + 'px) rotate(' + (0.3 + 0.3 * b).toFixed(2) + 'deg)';
    subs.forEach(function (s) { s.style.transform = tr; });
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

  // The coal wharf between Home port and Signals: a small physics toy, ported as-is from the design.
  class CoalWharf {
    constructor(bar) {
      var part = function (name) { return ref(name, bar); };
      this.coalBar = bar;
      this.coalBg = part('coalbg');
      this.coalCv = part('coalcv');
      this.coalMan = part('coalman');
      this.coalCount = part('coalcount');
      this.coalFg = part('coalfg');
      this.reduce = reduce;
      this.T = 0;
    }
    start() {
      this.coalInit();
      if (!this.cctx) return;
      var self = this, last = performance.now();
      var tick = function (now) {
        var dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!reduce) self.T += dt;
        self.coalTick(dt);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    coalInit() {
      const bar = this.coalBar, cv = this.coalCv, bg = this.coalBg;
      if (!bar || !cv || !bg || !cv.getContext) return;
      this.cctx = cv.getContext('2d'); this.cbg = bg.getContext('2d');
      if (!this.cctx || !this.cbg) return;
      this.cTug = new Image(); this.cTugSrc = '/assets/img/coal/tug.webp';
      this.cSpr = this.coalSprites(); this.cPuff = this.coalPuffSprite(); this.cHold = this.coalHoldSprite();
      this.cP = []; this.cCargo = []; this.cSmoke = []; this.cSplash = []; this.cLoaded = 0; this.cTugN = 1; this.cAcc = 0; this.cSmT = 0; this.cTv = 0;
      this.cPtr = { on: false, x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0, t: 0 };
      this.cMan = { st: 0, a: 0, ph: 0, beer: 0, bt: 0 };
      if (this.coalMan && this.coalMan.querySelector) { const q = (s) => this.coalMan.querySelector(s); this.cShov = q('.cmsh'); this.cBlade = q('.cmcoal'); this.cBody = q('.cmb'); this.cRA = [q('.cmrr'), q('.cmr')]; this.cRH = q('.cmrh'); this.cMug = q('.cmbeer'); this.cLA = [q('.cml')]; this.cLH = q('.cmh'); }
      this.coalFit();
      this.onCoalResize = () => this.coalFit();
      window.addEventListener('resize', this.onCoalResize);
      this.onCoalMove = (e) => {
        const r = bar.getBoundingClientRect(), k = this.ck || 1, x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k, P = this.cPtr, now = performance.now();
        if (P.on && now - P.t < 150) { const d = Math.max(0.008, (now - P.t) / 1000); P.vx = P.vx * 0.3 + 0.7 * (x - P.x) / d; P.vy = P.vy * 0.3 + 0.7 * (y - P.y) / d; }
        else { P.vx = 0; P.vy = 0; P.sx = x; P.sy = y; }
        P.x = x; P.y = y; P.t = now; P.on = true;
      };
      this.onCoalOff = (e) => { if (!(e && e.type === 'pointerup' && e.pointerType === 'mouse')) this.cPtr.on = false; };
      bar.addEventListener('pointermove', this.onCoalMove, { passive: true });
      bar.addEventListener('pointerdown', this.onCoalMove, { passive: true });
      ['pointerleave', 'pointercancel', 'pointerup'].forEach((n) => bar.addEventListener(n, this.onCoalOff));
      this.cVis = true;
      if (typeof IntersectionObserver === 'undefined') this.cTug.src = this.cTugSrc;
      if (typeof IntersectionObserver !== 'undefined') {
        this.cIO = new IntersectionObserver((es) => { es.forEach((en) => { this.cVis = en.isIntersecting; }); if (this.cVis && !this.cTug.src) this.cTug.src = this.cTugSrc; if (this.cVis && !this.cG) this.coalFit(); }, { rootMargin: '600px' });
        this.cIO.observe(bar);
      }
    }
    coalFit() {
      const bar = this.coalBar; if (!bar || !this.cctx) return;
      const cw = bar.clientWidth, ch = bar.clientHeight; if (!cw || !ch) return;
      const k = ch / 320, Ww = cw / k, dpr = Math.min(window.devicePixelRatio || 1, 2), fresh = Math.abs(cw - (this.cCssW || 0)) > 2;
      this.ck = k; this.cWw = Ww; this.cCssW = cw;
      [this.coalCv, this.coalBg].forEach((c) => { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); });
      this.cctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0); this.cbg.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      const right = Math.min(Ww - 24, Ww / 2 + 500), tx0 = right - 320, xd = tx0 + 6, pc = Math.max(170, xd - 250);
      this.cG = { yf: 172, yw: 262, tx0: tx0, xd: xd, pc: pc, wx: Math.max(-60, pc - 335), lx: Math.max(30, pc - 175) };
      if (fresh) { this.cTx = tx0; this.cTugSt = 0; this.cCargo = []; this.cTv = 0; this.coalPile(); }
      let ws = 3; const wr = () => (ws = (ws * 9301 + 49297) % 233280) / 233280;
      this.cWaves = [];
      for (let i = 0, n = Math.round(Ww / 16); i < n; i++) { const dep = wr(); this.cWaves.push({ x: wr() * (Ww + 60), y: 268 + dep * 47, len: (8 + wr() * 18) * (1 - dep * 0.35), sp: (4 + wr() * 16) * (wr() < 0.15 ? -1 : 1), a: (0.07 + wr() * 0.13) * (1 - dep * 0.55), ph: wr() * 6.28, f: 0.35 + wr() * 1.1, bow: 0.8 + wr() * 2.4 }); }
      this.coalBgDraw();
      this.coalFgDraw();
      const m = this.coalMan;
      if (m) { m.style.width = (220 * k) + 'px'; m.style.height = (300 * k) + 'px'; m.style.left = (this.cG.wx * k) + 'px'; m.style.top = (95 * k) + 'px'; m.style.filter = this.cSharp ? 'none' : 'blur(' + (2.6 * k).toFixed(2) + 'px)'; }
    }
    coalNew(x, y, vx, vy) {
      const h = 1 / 120;
      return { x: x, y: y, px: x - vx * h, py: y - vy * h, r: 3.6 + Math.random() * 3, a: Math.random() * 6.28, s: (Math.random() * this.cSpr.length) | 0, st: 0, t: 0, fl: 0 };
    }
    coalPile() {
      const G = this.cG; this.cP = [];
      for (let row = 0; row < 9; row++) { const w = 118 - row * 13; for (let x = -w; x <= w; x += 11.5) this.cP.push(this.coalNew(G.pc + x + (row % 2) * 5 + Math.random() * 2, G.yf - 7 - row * 10.5, 0, 0)); }
      for (let i = 0; i < 240; i++) this.coalSub();
    }
    coalWalls(p, G, docked, bl, br, yr, yb) {
      const r = p.r;
      if (p.x < r) p.x = r;
      if (p.x < G.xd) {
        if (p.y + r > G.yf) { p.y = G.yf - r; p.px = p.x - (p.x - p.px) * 0.5; if (p.py < p.y) p.py = p.y; }
      } else {
        const dx = p.x - G.xd, dy = p.y - G.yf;
        if (dy < 0) { const d2 = dx * dx + dy * dy; if (d2 < r * r) { const d = Math.sqrt(d2) || 0.001; p.x = G.xd + dx / d * r; p.y = G.yf + dy / d * r; } }
        else if (dx < r) p.x = G.xd + r;
      }
      if (!docked) return;
      if (p.x > bl && p.x < br && p.y + r > yb) { p.y = yb - r; p.px = p.x - (p.x - p.px) * 0.75; if (p.py < p.y) p.py = p.y; }
      if (p.y > yr) { if (p.x >= bl && p.x - r < bl) p.x = bl + r; }
      else { const dx = p.x - bl, dy = p.y - yr, d2 = dx * dx + dy * dy; if (d2 < r * r) { const d = Math.sqrt(d2) || 0.001; p.x = bl + dx / d * r; p.y = yr + dy / d * r; } }
      if (p.y > 50 && p.x + r > br && p.x < br + 6) p.x = br - r;
    }
    coalSub() {
      const h = 1 / 120, g = 900 * h * h, P = this.cP, G = this.cG, ptr = this.cPtr, vmax = 9;
      const docked = this.cTugSt === 0, bl = this.cTx + 8, br = this.cTx + 90, yr = 186, yb = 216;
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        if (p.st === 2) { p.t += h; p.y += 0.3; if (p.t > 0.7) P.splice(i, 1); continue; }
        let vx = (p.x - p.px) * 0.997, vy = (p.y - p.py) * 0.997;
        if (vx > vmax) vx = vmax; else if (vx < -vmax) vx = -vmax;
        if (vy > vmax) vy = vmax; else if (vy < -vmax) vy = -vmax;
        p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + g; p.a += vx / p.r * 0.6;
        if (p.fl && vy > 0 && p.y > G.yf - 70) p.fl = 0;
        if (p.x > this.cWw + 40 || p.y > 400) P.splice(i, 1);
      }
      if (ptr.on) {
        const ddx = ptr.x - ptr.sx, ddy = ptr.y - ptr.sy, dd = Math.sqrt(ddx * ddx + ddy * ddy), f = Math.min(1, 7 / Math.max(dd, 0.001)), R = 16;
        ptr.sx += ddx * f; ptr.sy += ddy * f;
        for (const p of P) {
          if (p.st || p.fl) continue;
          const dx = p.x - ptr.sx, dy = p.y - ptr.sy, rr = R + p.r, d2 = dx * dx + dy * dy;
          if (d2 < rr * rr && d2 > 1e-6) {
            const d = Math.sqrt(d2), nx = dx / d, ny = dy / d; p.x = ptr.sx + nx * rr; p.y = ptr.sy + ny * rr;
            const vn = (ptr.vx * nx + ptr.vy * ny) * h; if (vn > 0) { p.px -= nx * vn * 0.4; p.py -= ny * vn * 0.4; }
          }
        }
      }
      const cs = 14, grid = this.cGrid || (this.cGrid = new Map());
      for (let it = 0; it < 3; it++) {
        grid.clear();
        for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.st || p.fl) continue; const key = ((p.x / cs) | 0) * 1024 + (((p.y + 300) / cs) | 0); let c = grid.get(key); if (!c) { c = []; grid.set(key, c); } c.push(i); }
        for (let i = 0; i < P.length; i++) {
          const p = P[i]; if (p.st || p.fl) continue;
          const gx = (p.x / cs) | 0, gy = ((p.y + 300) / cs) | 0;
          for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
            const c = grid.get((gx + ox) * 1024 + gy + oy); if (!c) continue;
            for (const j of c) {
              if (j <= i) continue;
              const q = P[j], dx = q.x - p.x, dy = q.y - p.y, rr = p.r + q.r, d2 = dx * dx + dy * dy;
              if (d2 >= rr * rr || d2 < 1e-6) continue;
              const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, o = (rr - d) * 0.5;
              p.x -= nx * o; p.y -= ny * o; q.x += nx * o; q.y += ny * o;
              const rvx = (q.x - q.px) - (p.x - p.px), rvy = (q.y - q.py) - (p.y - p.py), vn = rvx * nx + rvy * ny, tx = (rvx - vn * nx) * 0.34, ty = (rvy - vn * ny) * 0.34;
              p.x += tx; p.y += ty; q.x -= tx; q.y -= ty;
            }
          }
        }
        for (const p of P) { if (p.st || p.fl) continue; this.coalWalls(p, G, docked, bl, br, yr, yb); }
      }
      for (const p of P) if (p.st === 0 && !p.fl && p.y > G.yw + p.r * 0.4) { p.st = 2; p.t = 0; this.cSplash.push({ x: p.x, t: 0 }); }
    }
    coalTick(dt) {
      if (!this.cctx || !this.cVis || !this.cG) return;
      const G = this.cG, P = this.cP;
      if (performance.now() - this.cPtr.t > 90) { this.cPtr.vx *= 0.5; this.cPtr.vy *= 0.5; }
      this.cAcc = Math.min(this.cAcc + dt, 4 / 120);
      while (this.cAcc >= 1 / 120) { this.coalSub(); this.cAcc -= 1 / 120; }
      if (this.cTugSt === 0) {
        const bl = this.cTx + 8, br = this.cTx + 90;
        let n = 0, mv = 0;
        for (const p of P) if (p.st === 0 && !p.fl && p.x > bl && p.x < br && p.y > 166 && p.y < 216) { n++; mv += Math.abs(p.x - p.px) + Math.abs(p.y - p.py); }
        if (n >= 24 && mv / n < 0.25) this.cFull = (this.cFull || 0) + dt; else this.cFull = 0;
        if (this.cFull > 0.7) {
          this.cFull = 0; this.cTugSt = 1; this.cTv = 0;
          for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; if (p.st === 0 && p.x > bl && p.x < br && p.y > 160 && p.y < 216) { p.cx = p.x - this.cTx; this.cCargo.push(p); P.splice(i, 1); } }
          this.cLoaded++;
          if (this.cLoaded % 100 === 0) { this.cMan.beer = 1; this.cMan.bt = 0; this.cSharp = true; }
          if (this.coalCount) { this.coalCount.textContent = String(this.cLoaded); if (this.cTugN % 10 === 0) { const el = this.coalCount.parentNode; el.classList.remove('gold'); void el.offsetWidth; el.classList.add('gold'); } }
        }
      } else if (this.cTugSt === 1) {
        this.cTv = Math.min(170, this.cTv + 60 * dt); this.cTx += this.cTv * dt;
        if (this.cTx > this.cWw + 40) { this.cTugSt = 2; this.cCargo = []; this.cArr = 0; this.cTugN++; this.coalSpec(this.coalKind(this.cTugN)); }
      } else {
        this.cArr += dt / 3.6;
        const e = 1 - Math.pow(1 - Math.min(1, this.cArr), 3), from = this.cWw + 40;
        this.cTx = from + (G.tx0 - from) * e;
        if (this.cArr >= 1) {
          this.cTugSt = 0; this.cTx = G.tx0;
          const ak = this.coalKind(this.cTugN);
          this.coalSpec(this.coalKind(this.cTugN + 10 - (this.cTugN % 10)));
          if (ak && ak !== 'gold') for (let i = 0; i < 5; i++) this.cSplash.push({ x: this.cTx + 40 + i * 55, t: -i * 0.12 });
          if (ak === 'gold') for (let i = 0; i < 9; i++) this.cSmoke.push({ x: this.cTx + 180 + (Math.random() - 0.5) * 8, y: 46 - i * 3, vx: -10 - Math.random() * 14, vy: -26 - Math.random() * 14, r: 5 + Math.random() * 3, t: 0, life: 2 + Math.random(), w: 1 });
        }
      }
      this.cSmT -= dt;
      const vk = this.coalKind(this.cTugN), beast = vk && vk !== 'gold';
      if (beast) this.cSmT = 0.3;
      if (this.cSmT <= 0) { this.cSmT = this.cTugSt === 1 ? 0.12 : 0.32 + Math.random() * 0.2; this.cSmoke.push({ x: this.cTx + 180 + (Math.random() - 0.5) * 6, y: 46, vx: -16 - Math.random() * 10, vy: -16 - Math.random() * 8, r: 4 + Math.random() * 2, t: 0, life: 2.8 + Math.random() }); }
      this.cSmoke = this.cSmoke.filter((s) => { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy *= 0.985; s.r += 7 * dt; return s.t < s.life; });
      this.cSplash = this.cSplash.filter((s) => (s.t += dt) < 0.7);
      this.coalWorker(dt);
      this.coalDraw();
    }
    coalPose(ph) {
      // hand on the shaft (hx, hy), shaft angle th (deg), body bend and sway; keys run scoop, lift, throw, return
      const K = [[0, 190, 175, 62, 0, 0], [0.3, 192, 190, 40, 1, 2], [0.42, 194, 194, 32, 1, 2], [0.5, 200, 160, 5, 0.4, -2], [0.57, 210, 132, -30, 0, -5], [0.61, 214, 126, -48, 0, -6], [0.75, 205, 150, 10, 0, -2], [1, 190, 175, 62, 0, 0]];
      let i = 0; while (i < K.length - 2 && ph > K[i + 1][0]) i++;
      const A = K[i], B = K[i + 1], u0 = Math.max(0, Math.min(1, (ph - A[0]) / (B[0] - A[0]))), u = u0 * u0 * (3 - 2 * u0), m = (k) => A[k] + (B[k] - A[k]) * u;
      return { hx: m(1), hy: m(2), th: m(3), bend: m(4), rot: m(5) };
    }
    coalReach(sx, sy, hx, hy, L, out) {
      const dx = hx - sx, dy = hy - sy, d = Math.min(Math.sqrt(dx * dx + dy * dy), 2 * L - 0.5), th = Math.atan2(dy, dx), a = Math.acos(Math.min(1, d / (2 * L)));
      const tx = sx + Math.cos(th) * d, ty = sy + Math.sin(th) * d;
      let ex = sx + L * Math.cos(th + a), ey = sy + L * Math.sin(th + a);
      const fx = sx + L * Math.cos(th - a), fy = sy + L * Math.sin(th - a);
      if ((out > 0 && fy > ey) || (out < 0 && fx > ex && fy >= ey - 6)) { ex = fx; ey = fy; }
      return { d: 'M' + sx + ' ' + sy + 'L' + ex.toFixed(1) + ' ' + ey.toFixed(1) + 'L' + tx.toFixed(1) + ' ' + ty.toFixed(1), x: tx, y: ty };
    }
    coalWorker(dt) {
      const M = this.cMan, G = this.cG, P = this.cP, el = this.coalMan; if (!el) return;
      let dock = 0; for (const p of P) if (p.st === 0 && p.x < G.xd && p.y < G.yf + 1) dock++;
      if (M.beer && M.st !== 1) { M.st = 1; M.ph = 0; }
      if (M.st === 0 && dock < 50) { M.st = 1; M.ph = 0; }
      if (M.st === 1 && M.beer) {
        M.a = Math.min(1, M.a + dt / 1.1);
        if (M.a >= 1) { M.bt += dt; if (M.bt > 9.6) { M.beer = 0; M.bt = 0; M.st = 2; } }
      } else if (M.st === 1) {
        M.a = Math.min(1, M.a + dt / 1.1);
        if (M.a >= 1) {
          const before = M.ph; M.ph += dt / 1.5;
          if (before < 0.6 && M.ph >= 0.6 && P.length < 240) this.coalThrow();
          if (M.ph >= 1) { M.ph -= 1; if (dock >= 115 || P.length >= 240) M.st = 2; }
        }
      } else if (M.st === 2) { M.a = Math.max(0, M.a - dt / 1.1); if (M.a <= 0) M.st = 0; }
      const ph = M.st === 1 && M.a >= 1 ? M.ph : 0, o = this.coalPose(ph), up = 1 - Math.pow(1 - M.a, 3);
      el.style.opacity = M.a > 0 ? '0.95' : '0';
      el.style.transform = 'translateY(' + ((1 - up) * 300 * (this.ck || 1)).toFixed(1) + 'px)';
      if (M.a <= 0 || !this.cShov) return;
      if (this.cSharp && el.style.filter !== 'none') el.style.filter = 'none';
      const beer = !!M.beer;
      this.cShov.style.opacity = beer ? '0' : '1';
      if (this.cMug) this.cMug.style.opacity = beer ? '1' : '0';
      if (beer) {
        // three long sips: lift to the mouth, tip the mug, lower it again
        const u = (M.bt % 3.2) / 3.2, e = (x) => x * x * (3 - 2 * x);
        const s = M.a < 1 ? 0 : u < 0.25 ? e(u / 0.25) : u < 0.68 ? 1 : 1 - e((u - 0.68) / 0.32);
        const hx = 198 + (150 - 198) * s, hy = 140 + (54 - 140) * s, tilt = -8 - 52 * s;
        if (this.cBody) this.cBody.setAttribute('transform', 'rotate(' + (-2.5 * s).toFixed(2) + ' 112 300)');
        if (this.cMug) this.cMug.setAttribute('transform', 'translate(' + hx.toFixed(1) + ' ' + hy.toFixed(1) + ') rotate(' + tilt.toFixed(1) + ')');
        const B = this.coalReach(152, 94, hx, hy, 56, -1);
        if (this.cRA) this.cRA.forEach((p) => p && p.setAttribute('d', B.d));
        if (this.cRH) { this.cRH.setAttribute('cx', B.x.toFixed(1)); this.cRH.setAttribute('cy', B.y.toFixed(1)); }
        return;
      }
      if (this.cBody) this.cBody.setAttribute('transform', 'translate(0 ' + (o.bend * 9).toFixed(2) + ') rotate(' + o.rot.toFixed(2) + ' 112 300)');
      this.cShov.setAttribute('transform', 'translate(' + o.hx.toFixed(1) + ' ' + o.hy.toFixed(1) + ') rotate(' + o.th.toFixed(2) + ') scale(1.45)');
      if (this.cBlade) this.cBlade.setAttribute('opacity', ph > 0.41 && ph < 0.6 ? '1' : '0');
      const R = this.coalReach(152, 94, o.hx, o.hy, 56, -1);
      if (this.cRA) this.cRA.forEach((p) => p && p.setAttribute('d', R.d));
      if (this.cRH) { this.cRH.setAttribute('cx', R.x.toFixed(1)); this.cRH.setAttribute('cy', R.y.toFixed(1)); }
      const r = o.th * Math.PI / 180, L = this.coalReach(66, 98, o.hx - 64 * Math.cos(r), o.hy - 64 * Math.sin(r), 82, 1);
      if (this.cLA) this.cLA.forEach((p) => p && p.setAttribute('d', L.d));
      if (this.cLH) { this.cLH.setAttribute('cx', L.x.toFixed(1)); this.cLH.setAttribute('cy', L.y.toFixed(1)); }
    }
    coalThrow() {
      const G = this.cG, o = this.coalPose(0.6), r = o.th * Math.PI / 180, b = o.rot * Math.PI / 180;
      const x = o.hx + 128 * Math.cos(r), y = o.hy + 128 * Math.sin(r);
      const x2 = (x - 112) * Math.cos(b) - (y - 300) * Math.sin(b) + 112, y2 = (x - 112) * Math.sin(b) + (y - 300) * Math.cos(b) + 300 + o.bend * 9;
      const x0 = G.wx + x2, y0 = 95 + y2, n = 4 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const tx = G.pc - 90 + Math.random() * 150, ty = G.yf - 40 - Math.random() * 25, tf = 0.5 + Math.random() * 0.15;
        const p = this.coalNew(x0 + (Math.random() - 0.5) * 10, y0 + (Math.random() - 0.5) * 6, (tx - x0) / tf, (ty - y0) / tf - 450 * tf);
        p.fl = 1; this.cP.push(p);
      }
    }
    coalChunk(c, p, x, y, al) {
      const s = this.cSpr[p.s], d = p.r * 2.6; if (!s) return;
      if (al < 1) c.globalAlpha = al;
      c.save(); c.translate(x, y); c.rotate(p.a); c.drawImage(s, -d / 2, -d / 2, d, d); c.restore();
      if (al < 1) c.globalAlpha = 1;
    }
    coalWave(x, T) { return this.cG.yw + Math.sin(x * 0.05 + T * 1.6) * 1.4 + Math.sin(x * 0.013 - T * 0.8) * 1.2; }
    coalDraw() {
      const c = this.cctx, G = this.cG, Ww = this.cWw, T = this.T || 0, tx = this.cTx, by = this.cTugSt !== 0 ? Math.sin(T * 2.2) * 1.3 : 0;
      c.clearRect(0, 0, Ww, 320);
      for (const s of this.cSmoke) { const u = s.t / s.life; c.globalAlpha = (s.w ? 0.75 : 0.42) * (1 - u) * Math.min(1, s.t * 4); c.drawImage(s.w ? (this.cPuffW || (this.cPuffW = this.coalPuffSprite(1))) : this.cPuff, s.x - s.r, s.y - s.r, s.r * 2, s.r * 2); }
      c.globalAlpha = 1;
      const kind = this.coalKind(this.cTugN), gold = kind === 'gold', sp = kind && !gold ? this.coalSpec(kind) : null;
      if (sp) c.drawImage(sp.b, tx, 40 + by, 320, 258.5);
      else {
        if (gold && !this.cTugGold) this.cTugGold = this.coalGoldTug();
        const tugImg = gold && this.cTugGold ? this.cTugGold : this.cTug;
        if (this.cTug.complete && this.cTug.naturalWidth) c.drawImage(tugImg, tx, 40 + by, 320, 258.5);
        if (gold) this.coalFestive(c, tx, by, T);
        c.fillStyle = '#0D0A08'; c.fillRect(tx + 8, 179 + by, 82, 38);
        c.fillStyle = '#33261A'; c.fillRect(tx + 8, 178 + by, 82, 2.5); c.fillStyle = 'rgba(190,150,100,.18)'; c.fillRect(tx + 8, 178 + by, 82, 0.7);
      }
      for (const p of this.cCargo) this.coalChunk(c, p, tx + p.cx, p.y + by, 1);
      for (const p of this.cP) this.coalChunk(c, p, p.x, p.y, p.st === 2 ? Math.max(0, 1 - p.t / 0.7) : 1);
      if (sp) c.drawImage(sp.f, tx, 40 + by, 320, 258.5);
      else if (this.cHold) c.drawImage(this.cHold, tx + 5, 198 + by, 88, 21);
      c.beginPath(); c.moveTo(0, 320);
      for (let x = 0; x <= Ww + 12; x += 12) c.lineTo(x, this.coalWave(x, T));
      c.lineTo(Ww + 12, 320); c.closePath();
      const wg = c.createLinearGradient(0, G.yw - 3, 0, 320); wg.addColorStop(0, '#13252A'); wg.addColorStop(1, '#05090A'); c.fillStyle = wg; c.fill();
      c.strokeStyle = 'rgba(205,191,159,.32)'; c.lineWidth = 1; c.beginPath();
      for (let x = 0; x <= Ww + 12; x += 12) { const yy = this.coalWave(x, T); if (x) c.lineTo(x, yy); else c.moveTo(x, yy); }
      c.stroke();
      c.lineWidth = 1;
      for (const w of this.cWaves) {
        const span = Ww + 60, xx = (((w.x + T * w.sp) % span) + span) % span - 30, al = w.a * (0.45 + 0.55 * Math.sin(T * w.f + w.ph));
        if (al <= 0.01) continue;
        c.strokeStyle = 'rgba(205,191,159,' + al.toFixed(3) + ')'; c.beginPath(); c.moveTo(xx, w.y); c.quadraticCurveTo(xx + w.len / 2, w.y - w.bow, xx + w.len, w.y); c.stroke();
      }
      c.fillStyle = 'rgba(255,210,140,.2)';
      for (let i = 0; i < 6; i++) { const w = Math.max(1, 10 - i * 1.4 + Math.sin(T * 3 + i) * 3); c.fillRect(G.lx - w / 2 + Math.sin(T * 2 + i * 1.7) * 2, G.yw + 6 + i * 9, w, 1.6); }
      c.strokeStyle = 'rgba(205,191,159,.55)'; c.lineWidth = 1;
      for (const s of this.cSplash) { if (s.t < 0) continue; const u = s.t / 0.7; c.globalAlpha = 1 - u; c.beginPath(); c.ellipse(s.x, G.yw + 2, 3 + u * 16, 1 + u * 3, 0, 0, 6.283); c.stroke(); }
      c.globalAlpha = 1;
    }
    coalBgDraw() {
      const c = this.cbg, G = this.cG, Ww = this.cWw;
      c.clearRect(0, 0, Ww, 320); c.fillStyle = '#0B0A08'; c.fillRect(0, 0, Ww, 320);
      let g = c.createLinearGradient(0, 140, 0, G.yw); g.addColorStop(0, 'rgba(70,60,44,0)'); g.addColorStop(1, 'rgba(70,60,44,.28)'); c.fillStyle = g; c.fillRect(0, 140, Ww, G.yw - 140);
      let s = 11; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
      c.fillStyle = '#16130F';
      for (let x = -20; x < Ww;) { const w = 34 + rnd() * 70, hh = 16 + rnd() * 42; c.fillRect(x, G.yw - hh, w, hh); if (rnd() < 0.35) c.fillRect(x + w * 0.3, G.yw - hh - 26 - rnd() * 14, 5 + rnd() * 3, 40); x += w + rnd() * 10; }
      c.strokeStyle = '#1B1813'; c.lineWidth = 2.4;
      [Ww * 0.16, Ww * 0.55, Ww * 0.9].forEach((cx) => { c.beginPath(); c.moveTo(cx, G.yw); c.lineTo(cx, 78); c.lineTo(cx + 84, 90); c.moveTo(cx - 28, 86); c.lineTo(cx, 78); c.moveTo(cx + 60, 87); c.lineTo(cx + 60, 128); c.stroke(); });
      const lx = G.lx, ly = 96;
      g = c.createRadialGradient(lx, ly, 2, lx, ly, 210); g.addColorStop(0, 'rgba(255,214,150,.34)'); g.addColorStop(0.12, 'rgba(214,168,90,.17)'); g.addColorStop(0.5, 'rgba(201,162,75,.05)'); g.addColorStop(1, 'rgba(201,162,75,0)');
      c.fillStyle = g; c.fillRect(lx - 220, 0, 440, 320);
      this.coalLamp(c, lx, ly, G.yf);
      let q = 23; const r2 = () => (q = (q * 9301 + 49297) % 233280) / 233280;
      const tone = (b, v) => 'rgb(' + Math.round(b[0] * (1 + v)) + ',' + Math.round(b[1] * (1 + v)) + ',' + Math.round(b[2] * (1 + v)) + ')';
      const xd = G.xd, yf = G.yf;
      c.fillStyle = '#0B0908'; c.fillRect(0, yf, xd, 320 - yf);
      // stone courses of uneven height, blocks of uneven width and tone
      for (let y = yf + 10; y < 320;) {
        const h = 13 + r2() * 7;
        for (let x = -r2() * 30; x < xd;) {
          const w = Math.min(22 + r2() * 40, xd - x), dk = 1 - Math.min(1, (y - yf) / 150) * 0.35;
          if (w > 2) {
            c.fillStyle = tone([30 * dk, 25 * dk, 20 * dk], (r2() - 0.5) * 0.5); c.fillRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6);
            c.fillStyle = 'rgba(255,222,170,' + (0.03 + r2() * 0.04).toFixed(3) + ')'; c.fillRect(x + 1.2, y + 1, w - 2.4, 1.1);
            c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x + 1.2, y + h - 2.4, w - 2.4, 1.4);
            if (r2() < 0.12) { c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 0.8; c.beginPath(); let cx = x + 4 + r2() * (w - 8), cy = y + 1; c.moveTo(cx, cy); for (let i = 0; i < 4; i++) { cx += (r2() - 0.5) * 5; cy += h / 4; c.lineTo(cx, Math.min(cy, y + h - 1)); } c.stroke(); }
            if (r2() < 0.1) { c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.moveTo(x + w - 1, y + 1); c.lineTo(x + w - 1 - 3 - r2() * 4, y + 1); c.lineTo(x + w - 1, y + 3 + r2() * 4); c.fill(); }
          }
          x += w;
        }
        y += h;
      }
      // capstones: slabs of uneven length with chipped edges
      for (let x = 0; x < xd;) {
        const w = Math.min(34 + r2() * 46, xd - x);
        c.fillStyle = tone([40, 34, 27], (r2() - 0.5) * 0.35); c.fillRect(x + 0.6, yf, w - 1.2, 10);
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 0.6, yf + 8, w - 1.2, 2);
        c.fillStyle = 'rgba(201,162,75,' + (0.25 + r2() * 0.3).toFixed(2) + ')'; c.fillRect(x + 1, yf, w - 2, 1);
        if (r2() < 0.35) { const cx = x + 4 + r2() * (w - 10), cw = 2 + r2() * 5; c.fillStyle = '#0B0908'; c.beginPath(); c.moveTo(cx, yf); c.lineTo(cx + cw, yf); c.lineTo(cx + cw * 0.4, yf + 1.5 + r2() * 2.5); c.fill(); }
        x += w;
      }
      // stains running down from the top, and pale lime streaks
      for (let i = 0, n = xd / 34; i < n; i++) {
        const x = r2() * xd, w = 3 + r2() * 14, l = 20 + r2() * 90, pale = r2() < 0.25;
        const sg = c.createLinearGradient(0, yf + 10, 0, yf + 10 + l);
        sg.addColorStop(0, pale ? 'rgba(170,160,135,.07)' : 'rgba(6,5,4,.5)'); sg.addColorStop(1, 'rgba(6,5,4,0)');
        c.fillStyle = sg; c.fillRect(x, yf + 10, w, l);
      }
      // slime and wet band above the waterline
      c.beginPath(); c.moveTo(0, G.yw + 2);
      for (let x = 0; x <= xd; x += 8) c.lineTo(x, G.yw - 12 - Math.sin(x * 0.07) * 3 - r2() * 6);
      c.lineTo(xd, G.yw + 2); c.closePath();
      const sl = c.createLinearGradient(0, G.yw - 24, 0, G.yw); sl.addColorStop(0, 'rgba(18,28,22,.35)'); sl.addColorStop(1, 'rgba(10,18,14,.85)');
      c.fillStyle = sl; c.fill();
      // lamp light falling on the wall
      g = c.createRadialGradient(lx, yf + 6, 2, lx, yf + 6, 150); g.addColorStop(0, 'rgba(255,205,140,.13)'); g.addColorStop(1, 'rgba(255,205,140,0)'); c.fillStyle = g; c.fillRect(lx - 160, yf, 320, 120);
      g = c.createRadialGradient(lx, yf, 2, lx, yf, 120); g.addColorStop(0, 'rgba(255,214,150,.16)'); g.addColorStop(1, 'rgba(255,214,150,0)'); c.fillStyle = g; c.fillRect(lx - 130, yf - 2, 260, 12);
      // iron ladder, mooring ring, quay corner, tyre fender at the berth
      const ld = xd - 150;
      if (ld > 60) {
        c.fillStyle = '#080706'; c.fillRect(ld, yf - 7, 2.4, G.yw - yf + 14); c.fillRect(ld + 14, yf - 7, 2.4, G.yw - yf + 14);
        c.fillStyle = 'rgba(214,170,110,.28)'; c.fillRect(ld, yf - 7, 0.8, G.yw - yf + 14); c.fillRect(ld + 14, yf - 7, 0.8, G.yw - yf + 14);
        c.fillStyle = '#080706'; for (let y = yf + 6; y < G.yw + 6; y += 11) c.fillRect(ld, y, 16.4, 1.8);
      }
      c.strokeStyle = '#080706'; c.lineWidth = 2; c.beginPath(); c.arc(xd - 46, yf + 26, 5, 0, 6.283); c.stroke();
      c.strokeStyle = 'rgba(214,170,110,.3)'; c.lineWidth = 0.8; c.beginPath(); c.arc(xd - 46, yf + 26, 5, 3.6, 5.4); c.stroke();
      c.strokeStyle = 'rgba(201,162,75,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(xd + 0.5, yf + 1); c.lineTo(xd + 0.5, G.yw); c.stroke();
      c.strokeStyle = '#0A0807'; c.lineWidth = 5; c.beginPath(); c.arc(xd - 9, yf + 34, 8, 0, 6.283); c.stroke();
    }
    coalFgDraw() {
      const c = this.coalFg, k = this.ck; if (!c || !c.getContext || !k) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2), W = 380, H = 150;
      c.width = Math.round(W * k * dpr); c.height = Math.round(H * k * dpr);
      c.style.width = (W * k) + 'px'; c.style.height = (H * k) + 'px'; c.style.left = (-30 * k) + 'px'; c.style.bottom = (-26 * k) + 'px'; c.style.filter = 'blur(' + (4.2 * k).toFixed(2) + 'px)';
      const g = c.getContext('2d'); if (!g) return;
      g.setTransform(dpr * k, 0, 0, dpr * k, 0, 0); g.clearRect(0, 0, W, H);
      const top = (x) => H - 116 * Math.exp(-Math.pow((x - 150) / 125, 2)) - 8 * Math.sin(x * 0.05) - 6;
      g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 6) g.lineTo(x, top(x) + 7); g.lineTo(W, H); g.closePath();
      g.fillStyle = '#080706'; g.fill();
      let s = 5; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
      const pts = [];
      for (let i = 0; i < 190; i++) { const x = rnd() * W, y = top(x) + 5 + Math.pow(rnd(), 1.6) * 90; if (y < H + 10) pts.push([x, y, 6 + rnd() * 9, rnd() * 6.28, (rnd() * this.cSpr.length) | 0]); }
      pts.sort((p1, p2) => p1[1] - p2[1]);
      for (const p of pts) { const sp = this.cSpr[p[4]], d = p[2] * 2.6; if (!sp) continue; g.save(); g.translate(p[0], p[1]); g.rotate(p[3]); g.drawImage(sp, -d / 2, -d / 2, d, d); g.restore(); }
      const gr = g.createLinearGradient(0, 40, 0, H); gr.addColorStop(0, 'rgba(8,7,6,0)'); gr.addColorStop(1, 'rgba(8,7,6,.7)');
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    }
    coalHoldSprite() {
      const S = 4, W = 88, H = 21, cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
      const g = cv.getContext && cv.getContext('2d'); if (!g) return null;
      g.scale(S, S);
      let s = 41; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
      [[0, 44, 31, 21], [7, 50, 36, 24], [14, 40, 28, 19]].forEach((p, i) => {
        for (let x = 0; x < W;) {
          const w = Math.min(18 + r() * 30, W - x), v = 1 + (r() - 0.5) * 0.3;
          g.fillStyle = 'rgb(' + Math.round(p[1] * v) + ',' + Math.round(p[2] * v) + ',' + Math.round(p[3] * v) + ')'; g.fillRect(x, p[0], w, 7);
          g.fillStyle = 'rgba(10,7,5,.8)'; g.fillRect(x + w - 0.4, p[0], 0.5, 7); x += w;
        }
        for (let k = 0; k < 7; k++) {
          g.strokeStyle = 'rgba(12,8,5,' + (0.25 + r() * 0.3).toFixed(2) + ')'; g.lineWidth = 0.25 + r() * 0.3; g.beginPath();
          const y = p[0] + 0.8 + r() * 5.4; g.moveTo(0, y); for (let x = 0; x <= W; x += 6) g.lineTo(x, y + Math.sin(x * 0.3 + k + i) * 0.3 + (r() - 0.5) * 0.3); g.stroke();
        }
        g.fillStyle = 'rgba(6,4,3,.85)'; g.fillRect(0, p[0] + 6.3, W, 0.7);
      });
      for (let k = 0; k < 40; k++) {
        const x = r() * W, y = r() < 0.5 ? r() * 5 : r() * H, rr = 1 + r() * 5, gr = g.createRadialGradient(x, y, 0, x, y, rr);
        gr.addColorStop(0, 'rgba(8,7,6,' + (0.35 + r() * 0.4).toFixed(2) + ')'); gr.addColorStop(1, 'rgba(8,7,6,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
      for (let k = 0; k < 9; k++) {
        const x = r() * W, l = 3 + r() * 12, w = 0.6 + r() * 1.6, gr = g.createLinearGradient(0, 0, 0, l);
        gr.addColorStop(0, 'rgba(6,5,4,.7)'); gr.addColorStop(1, 'rgba(6,5,4,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, l);
      }
      g.fillStyle = 'rgba(0,0,0,.28)';
      for (let y = 0.6; y < H; y += 1.3) for (let x = (y * 0.77) % 1.3; x < W; x += 1.3) { g.beginPath(); g.arc(x, y, 0.32 + r() * 0.18, 0, 6.283); g.fill(); }
      for (let k = 0; k < 8; k++) {
        g.strokeStyle = 'rgba(210,170,120,' + (0.06 + r() * 0.1).toFixed(2) + ')'; g.lineWidth = 0.3; g.beginPath();
        const x = r() * W, y = r() * H; g.moveTo(x, y); g.lineTo(x + 3 + r() * 8, y + (r() - 0.5) * 3); g.stroke();
      }
      for (let x = 0; x < W; x += 2) { if (r() < 0.25) continue; g.fillStyle = 'rgba(190,150,100,' + (0.12 + r() * 0.25).toFixed(2) + ')'; g.fillRect(x, 0, 2, 0.6 + r() * 0.5); }
      [0, W - 4].forEach((x) => {
        g.fillStyle = '#2E2620'; g.fillRect(x, 0, 4, H);
        g.fillStyle = 'rgba(120,58,30,.35)'; for (let k = 0; k < 6; k++) g.fillRect(x + r() * 3, r() * H, 0.6 + r() * 1.5, 0.6 + r() * 2.5);
        g.fillStyle = 'rgba(160,140,110,.35)'; [4, 11, 18].forEach((y) => { g.beginPath(); g.arc(x + 2, y, 0.65, 0, 6.283); g.fill(); });
        g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x ? x : x + 3.4, 0, 0.6, H);
      });
      g.fillStyle = 'rgba(6,5,4,.9)'; g.beginPath(); g.moveTo(W - 15, 0); g.lineTo(W - 9, 0); g.lineTo(W - 12, 2.2); g.fill();
      return cv;
    }
    coalLamp(c, lx, ly, yf) {
      const iron = '#0F0C09', lit = (a) => 'rgba(255,214,150,' + a + ')', top = ly + 22, lt = ly - 6, lb = top - 3;
      c.fillStyle = iron;
      // stepped plinth and fluted, tapering column
      c.beginPath(); c.moveTo(lx - 8, yf); c.lineTo(lx + 8, yf); c.lineTo(lx + 6.5, yf - 4); c.lineTo(lx + 4.5, yf - 6); c.lineTo(lx + 4, yf - 14); c.lineTo(lx + 5.2, yf - 16); c.lineTo(lx - 5.2, yf - 16); c.lineTo(lx - 4, yf - 14); c.lineTo(lx - 4.5, yf - 6); c.lineTo(lx - 6.5, yf - 4); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(lx - 2.9, yf - 16); c.lineTo(lx + 2.9, yf - 16); c.lineTo(lx + 2.1, top); c.lineTo(lx - 2.1, top); c.closePath(); c.fill();
      const rings = [yf - 19, yf - 30, top + 1];
      rings.forEach((y) => c.fillRect(lx - 3.6, y, 7.2, 1.8));
      c.fillRect(lx - 9, top + 8, 18, 1.6); c.beginPath(); c.arc(lx - 9.6, top + 8.8, 1.5, 0, 6.283); c.arc(lx + 9.6, top + 8.8, 1.5, 0, 6.283); c.fill();
      c.fillStyle = lit(0.3); c.fillRect(lx + 1, top, 0.8, yf - 16 - top); c.fillStyle = lit(0.14); c.fillRect(lx - 1.5, top, 0.6, yf - 16 - top);
      c.fillStyle = lit(0.45); rings.forEach((y) => c.fillRect(lx - 3.6, y, 7.2, 0.6)); c.fillRect(lx - 5.2, yf - 16, 10.4, 0.6); c.fillRect(lx - 9, top + 8, 18, 0.5); c.fillRect(lx - 6.5, yf - 4, 13, 0.5);
      // scroll brackets under the lantern
      c.strokeStyle = iron; c.lineWidth = 1.3; c.beginPath();
      c.moveTo(lx - 2, top - 1); c.bezierCurveTo(lx - 8, top - 1, lx - 9, top - 6, lx - 6, top - 7); c.moveTo(lx + 2, top - 1); c.bezierCurveTo(lx + 8, top - 1, lx + 9, top - 6, lx + 6, top - 7); c.stroke();
      // lantern: glass widening upwards, glowing mantle, iron frame
      c.fillStyle = iron; c.beginPath(); c.moveTo(lx - 5, lb + 2.5); c.lineTo(lx + 5, lb + 2.5); c.lineTo(lx + 4.2, lb); c.lineTo(lx - 4.2, lb); c.closePath(); c.fill();
      const gg = c.createLinearGradient(0, lt, 0, lb); gg.addColorStop(0, '#FFF3D0'); gg.addColorStop(0.55, '#FFDA8C'); gg.addColorStop(1, '#D99D48');
      c.fillStyle = gg; c.beginPath(); c.moveTo(lx - 7.5, lt); c.lineTo(lx + 7.5, lt); c.lineTo(lx + 4.5, lb); c.lineTo(lx - 4.5, lb); c.closePath(); c.fill();
      const cg = c.createRadialGradient(lx, lb - 7, 0, lx, lb - 7, 6.5); cg.addColorStop(0, 'rgba(255,255,245,1)'); cg.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = cg; c.fillRect(lx - 7.5, lt, 15, lb - lt);
      const hw = (y) => 7.5 - 3 * (y - lt) / (lb - lt), ym = lt + (lb - lt) * 0.42;
      c.strokeStyle = iron; c.lineWidth = 1.1; c.beginPath(); c.moveTo(lx - 7.5, lt); c.lineTo(lx + 7.5, lt); c.lineTo(lx + 4.5, lb); c.lineTo(lx - 4.5, lb); c.closePath();
      c.moveTo(lx, lt); c.lineTo(lx, lb); c.moveTo(lx - hw(ym), ym); c.lineTo(lx + hw(ym), ym); c.stroke();
      // flared canopy, cap ring, finial
      c.fillStyle = iron; c.beginPath(); c.moveTo(lx - 10.5, lt + 0.8); c.quadraticCurveTo(lx - 4.5, lt - 1.5, lx - 3, lt - 7.5); c.lineTo(lx + 3, lt - 7.5); c.quadraticCurveTo(lx + 4.5, lt - 1.5, lx + 10.5, lt + 0.8); c.closePath(); c.fill();
      c.fillRect(lx - 3.6, lt - 9.6, 7.2, 2.2); c.beginPath(); c.arc(lx, lt - 12.2, 2, 0, 6.283); c.fill(); c.fillRect(lx - 0.5, lt - 17, 1, 5);
      c.fillStyle = lit(0.55); c.fillRect(lx - 10.5, lt + 0.2, 21, 0.7);
      c.fillStyle = lit(0.25); c.beginPath(); c.moveTo(lx - 9.5, lt + 0.2); c.quadraticCurveTo(lx - 4, lt - 1.6, lx - 3, lt - 7); c.lineTo(lx - 2.3, lt - 7); c.quadraticCurveTo(lx - 3.4, lt - 1.2, lx - 8, lt + 0.2); c.closePath(); c.fill();
    }
    coalKind(n) {
      if (n % 10) return null;
      return ['shark', 'fish', 'monkey', 'cow', 'elephant', 'octopus', 'pelican', 'bear', 'goose', 'gold'][(n / 10 - 1) % 10];
    }
    coalSpec(kind) {
      const S = { shark: ['/assets/img/coal/shark-back.webp', '/assets/img/coal/shark-front.webp'], fish: ['/assets/img/coal/fish-back.webp', '/assets/img/coal/fish-front.webp'], monkey: ['/assets/img/coal/monkey-back.webp', '/assets/img/coal/monkey-front.webp'], cow: ['/assets/img/coal/cow-back.webp', '/assets/img/coal/cow-front.webp'], elephant: ['/assets/img/coal/elephant-back.webp', '/assets/img/coal/elephant-front.webp'], octopus: ['/assets/img/coal/octopus-back.webp', '/assets/img/coal/octopus-front.webp'], pelican: ['/assets/img/coal/pelican-back.webp', '/assets/img/coal/pelican-front.webp'], bear: ['/assets/img/coal/bear-back.webp', '/assets/img/coal/bear-front.webp'], goose: ['/assets/img/coal/goose-back.webp', '/assets/img/coal/goose-front.webp'] };
      if (!kind || !S[kind]) return null;
      this.cSpecs = this.cSpecs || {};
      if (!this.cSpecs[kind]) { const b = new Image(), f = new Image(); b.src = S[kind][0]; f.src = S[kind][1]; this.cSpecs[kind] = { b: b, f: f }; }
      const s = this.cSpecs[kind];
      return s.b.complete && s.b.naturalWidth && s.f.complete && s.f.naturalWidth ? s : null;
    }
    coalGoldTug() {
      const im = this.cTug; if (!im || !im.complete || !im.naturalWidth) return null;
      const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
      const g = cv.getContext && cv.getContext('2d'); if (!g) return null;
      g.drawImage(im, 0, 0);
      g.globalCompositeOperation = 'color'; g.fillStyle = '#D9A23A'; g.fillRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = 'screen'; g.fillStyle = 'rgba(120,84,20,.35)'; g.fillRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0);
      return cv;
    }
    coalFestive(c, tx, by, T) {
      // signal-flag bunting from the stern rail over the funnel to the bow
      const pts = [[tx + 10, 168 + by], [tx + 182, 50 + by], [tx + 292, 124 + by]], cols = ['#8E1F17', '#EFE7D6', '#C9A24B', '#2E5A63'];
      let k = 0;
      for (let s = 0; s < 2; s++) {
        const a = pts[s], b = pts[s + 1], sag = 16, n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 13);
        c.strokeStyle = 'rgba(30,24,16,.9)'; c.lineWidth = 0.8; c.beginPath();
        for (let i = 0; i <= n; i++) { const u = i / n, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u + Math.sin(u * Math.PI) * sag; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke();
        for (let i = 1; i < n; i++) {
          const u = i / n, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u + Math.sin(u * Math.PI) * sag, sw = Math.sin(T * 3 + k) * 1.6;
          c.fillStyle = cols[k % 4]; c.beginPath(); c.moveTo(x - 3.2, y); c.lineTo(x + 3.2, y); c.lineTo(x + sw, y + 8); c.closePath(); c.fill();
          c.strokeStyle = 'rgba(20,14,8,.7)'; c.lineWidth = 0.5; c.stroke(); k++;
        }
      }
      // twinkles on the gilded hull
      const sp = [[60, 150], [120, 118], [205, 96], [250, 150], [150, 190], [280, 175], [95, 205]];
      sp.forEach((p, i) => {
        const a = Math.max(0, Math.sin(T * (2.2 + i * 0.37) + i * 1.9)); if (a < 0.15) return;
        const x = tx + p[0], y = p[1] + by, r = 1.5 + a * 4;
        c.globalAlpha = a; c.fillStyle = '#FFF4D0'; c.beginPath();
        c.moveTo(x, y - r); c.lineTo(x + r * 0.22, y - r * 0.22); c.lineTo(x + r, y); c.lineTo(x + r * 0.22, y + r * 0.22); c.lineTo(x, y + r); c.lineTo(x - r * 0.22, y + r * 0.22); c.lineTo(x - r, y); c.lineTo(x - r * 0.22, y - r * 0.22); c.closePath(); c.fill();
      });
      c.globalAlpha = 1;
      // number plate on the wheelhouse
      c.font = '600 12px "IM Fell English SC", Georgia, serif'; c.textAlign = 'center';
      const label = 'Nº ' + this.cTugN, w = c.measureText(label).width + 14, px = tx + 236, py = 72 + by;
      c.fillStyle = '#1E1B17'; c.fillRect(px - w / 2, py - 11, w, 16); c.strokeStyle = '#C9A24B'; c.lineWidth = 1; c.strokeRect(px - w / 2 + 1.5, py - 9.5, w - 3, 13);
      c.fillStyle = '#E9C977'; c.fillText(label, px, py + 1.5); c.textAlign = 'start';
    }
    coalSprites() {
      const out = [];
      for (let i = 0; i < 10; i++) {
        const cv = document.createElement('canvas'); cv.width = cv.height = 48; const g = cv.getContext && cv.getContext('2d'); if (!g) break;
        g.translate(24, 24);
        const R = 18.4, n = 5 + (i % 3), pts = [];
        for (let j = 0; j < n; j++) { const a = (j / n) * 6.283 + Math.random() * 0.6, rr = R * (0.8 + Math.random() * 0.3); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
        const path = (arr) => { g.beginPath(); arr.forEach((q, k) => (k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); };
        path(pts); g.fillStyle = '#211F1C'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#060505'; g.stroke();
        let k = 0; pts.forEach((q, j) => { if (q[0] + q[1] < pts[k][0] + pts[k][1]) k = j; });
        const A = pts[(k + n - 1) % n], B = pts[k], C = pts[(k + 1) % n], m = [-3, -4];
        path([m, A, B, C]); g.fillStyle = '#35322E'; g.fill();
        path([m, B, C]); g.fillStyle = '#4A463F'; g.fill();
        g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.lineTo(C[0], C[1]); g.strokeStyle = 'rgba(226,208,170,.55)'; g.lineWidth = 2; g.stroke();
        g.fillStyle = 'rgba(255,240,205,.75)'; g.fillRect(B[0] - 1.2, B[1] - 1.2, 2.4, 2.4);
        out.push(cv);
      }
      return out;
    }
    coalPuffSprite(white) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext && cv.getContext('2d'); if (!g) return cv;
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, white ? 'rgba(245,238,222,1)' : 'rgba(120,112,100,1)'); gr.addColorStop(0.55, white ? 'rgba(220,212,196,.55)' : 'rgba(90,84,76,.55)'); gr.addColorStop(1, 'rgba(70,66,60,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return cv;
    }
  }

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
      bar.classList.toggle('stuck', window.scrollY > 40);
      var height = bar.offsetHeight;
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
      var holder = plate.closest('.pl'), timer;
      plate.addEventListener('click', function () {
        var flipped = !plate.classList.contains('flip');
        plate.classList.toggle('flip', flipped);
        plate.classList.toggle('unflip', !flipped);
        plate.setAttribute('aria-pressed', flipped ? 'true' : 'false');
        plate.setAttribute('aria-label', label + (flipped ? ' Turn the plate back' : ' Turn the plate to read the log entry'));
        // The plate lifts out of the row while it turns, so the neighbours do not cut through it.
        holder.classList.add('turning');
        clearTimeout(timer);
        timer = setTimeout(function () { holder.classList.remove('turning'); }, 1250);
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
  var wharf = ref('coalbar');
  if (wharf) new CoalWharf(wharf).start();
})();
