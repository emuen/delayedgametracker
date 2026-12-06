/* Delay Booth flat drive chart (Canvas 2D). Used with ?chart=2d and whenever three.js or WebGL
   isn't available. Same spec, same conventions and the same replay timeline as the 3D chart:
   the timing plan, chips, info box and banners come from drivecore.js; only the drawing is here.
   Field: seen at an angle from a low camera on the near sideline (far side narrow at the top),
   one lane per play, newest play nearest. */
(function () {
  "use strict";
  var K = window.DriveCore, EASE = K.EASE, backOut = K.backOut, clamp = K.clamp, ramp = K.ramp, DISPLAY = K.DISPLAY;
  var cache = {}, CONE = K.HEAD, GREY = [141, 150, 143];   /* GREY: what earlier plays fade toward */
  /* The camera is low, so heights read flatter than ground yards: the ball, chips and Xs sit HEIGHT px
     per yard up, arcs are flattened by ARC_FLAT, a lateral's hop is HOP_H yards high. */
  var HEIGHT = 0.62, ARC_FLAT = 0.85, HOP_H = 1.8;
  var LTG_W = 0.45;   /* line to gain width (yards) */
  var HOP_BALL = 1.2;  /* the ball hops this high (yards) to the next spot or back to a foul */
  var DIM = 0.85;      /* how far an earlier play fades in a still picture (stepping, a drive in progress) */
  /* Redraw the page's pictures once the fonts are in, and when the phone switches light / dark
     (onReady is set by main.js; the mode is part of each picture's cache key). */
  function redraw() { cache = {}; if (window.Chart2D && window.Chart2D.onReady) window.Chart2D.onReady(); }
  K.onFonts(redraw); K.onScheme(redraw);

  function cvs(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function rgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (m) { var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(hex || ""); return m ? [+m[1], +m[2], +m[3]] : [29, 63, 143];
  }
  /* A colour [r, g, b] faded toward GREY by share f (0..1), as a CSS colour. */
  function mix(c, f) { return "rgb(" + Math.round(c[0] + (GREY[0] - c[0]) * f) + "," + Math.round(c[1] + (GREY[1] - c[1]) * f) + "," + Math.round(c[2] + (GREY[2] - c[2]) * f) + ")"; }

  /* ---------- Geometry ---------- */
  function build(spec, W, H) {
    /* kp = CSS px at a 390 px wide chart (u: at 360 px; s: px per yard). Far sideline 76 % of the near one; the near sideline spans the
       width; the sky band under the info box holds the banner; the band below the field is only as
       tall as the "Drive start" label. */
    var u = W / 360, kp = W / 390, s = W / 120, boxB = 60 * u, yT = boxB + 34 * u, yB = H - 18 * kp, sF = 0.76, sN = 1.0;
    function sc(v) { return sF + (sN - sF) * v; }
    function P(f, v) { f = Math.max(-10, Math.min(110, f)); return { x: W / 2 + (f - 50) * s * sc(v), y: yT + (yB - yT) * v }; }
    function P2(f, v) { return { x: W / 2 + (f - 50) * s * sc(v), y: yT + (yB - yT) * v }; }   /* unclamped (a kick past the posts) */
    /* A point h yards above the field, for the goal posts and a field goal's flight (a little taller
       than the ball's height scale elsewhere, so the posts read at phone size). */
    function Ph(f, v, h) { var g = P2(f, v); return { x: g.x, y: g.y - h * 0.95 * s * sc(v), gx: g.x, gy: g.y }; }
    /* Lanes at a fixed step (drivecore LANES): depth 0, the newest play, just inside the near sideline;
       the LANES-th lane at the far side. A play's drawing is rebuilt for the lane it's on. */
    var rows = [], vNear = 0.8, vStep = 0.74 / (K.LANES - 1);   /* nearest lane clear of the yard numbers */
    function vOf(depth) { return vNear - depth * vStep; }
    var laneGapPx = (yB - yT) * vStep, plans = spec.rows.map(K.drawPlan);
    function makeRow(row, i, v) {
      var z = sc(v), yd = s * z;            /* px per yard on this lane */
      var w = Math.max(3.5 * kp, Math.min(1.25 * yd, laneGapPx * 0.9)), headL = w * 1.7;   /* ribbon width, arrowhead length */
      var plan = plans[i], A = P(row.fs, v), col = rgb(row.color);
      var parts = [], end = null, intCross = null, split = null;
      function X(p) { return P2(K.posVal(p), v); }   /* plan positions are already on the field */
      function colOf(hex) { return hex === row.color ? col : rgb(hex); }
      function line(p, q, c) { return { kind: "tube", pts: [[p.x, p.y, p.x, p.y], [q.x, q.y, q.x, q.y]], col: c }; }
      /* A curve h px high at its middle (quadratic, so the peak is h); each point keeps its spot on the turf. */
      function curve(p, q, h, c) {
        var pts = [], cx = (p.x + q.x) / 2, cy = (p.y + q.y) / 2 - 2 * h;
        for (var j = 0; j <= 40; j++) {
          var t = j / 40, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), d = t * t;
          pts.push([a * p.x + b * cx + d * q.x, a * p.y + b * cy + d * q.y, p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t]);
        }
        return { kind: "tube", pts: pts, col: c, arc: true };
      }
      function measure(pt) {
        var L = 0; pt.cum = [0];
        for (var j = 1; j < pt.pts.length; j++) { L += Math.hypot(pt.pts[j][0] - pt.pts[j - 1][0], pt.pts[j][1] - pt.pts[j - 1][1]); pt.cum.push(L); }
        pt.len = L || 0.01; return pt;
      }
      function tube(pt) { parts.push(measure(pt)); }
      function cone(tip, dx, c) { parts.push({ kind: "end", tip: [tip.x, tip.y], dir: [dx, 0], len: headL * 0.6, col: c, size: headL, w: w, from: [tip.x - dx * headL, tip.y], to: [tip.x, tip.y] }); }
      function cross(p, c) { parts.push({ kind: "end", cross: true, tip: [p.x, p.y], len: 1, col: c, size: w * 1.25, w: w, from: [p.x, p.y], to: [p.x, p.y] }); }
      function dotsAlong(pt, c) { measure(pt); var gap = Math.max(w * 1.35, 3 * u), n = Math.max(4, Math.round(pt.len / gap)); parts.push({ kind: "dots", pts: pt.pts, cum: pt.cum, len: pt.len, count: n, col: c, w: w }); return pt; }
      /* The flat chart's arc heights (px): passes and kicks rise with their length, up to a cap. */
      function arcH(len, kick) { return Math.max(1.6, Math.min(kick ? 17 : 12, len * (kick ? 0.36 : 0.3))) * yd * ARC_FLAT; }
      /* The plan's pieces as canvas parts; returns the dotted arc of an incomplete pass, if any. */
      function draw(pieces) {
        var dotted = null;
        pieces.forEach(function (p) {
          var c = colOf(p.col);
          if (p.kind === "line") tube(line(X(p.a), X(p.b), c));
          else if (p.kind === "arc" || p.kind === "dots") {
            var a = X(p.a), b = X(p.b), cv = curve(a, b, arcH(p.hLen != null ? p.hLen : Math.abs(b.x - a.x) / yd, p.kick), c);
            if (p.kind === "arc") tube(cv); else dotted = dotsAlong(cv, c);
          }
          else if (p.kind === "hop") dotsAlong(curve(X(p.a), X(p.b), HOP_H * yd * ARC_FLAT, c), c);
          else if (p.kind === "cone") cone(X(p.at), p.d, c);
          else if (p.kind === "cross") { var q = X(p.at); cross({ x: q.x, y: q.y - p.lift * yd }, c); }
          else if (p.kind === "fg") fg(p.path);
        });
        return dotted;
      }
      var labelP = null, chipPt = null, tapEnd = null, contact = null;
      /* Field goal (or blocked kick): same flight as the 3D chart, from the play's lane to the posts'
         centre; a miss ends in a red X, a doink adds the carom off the upright. */
      function fg(fp) {
        var tipQ = null, cPt = null;
        function fq(q) { var vv = v + q.b * (0.5 - v) + q.zo / 53.3; return Ph(q.f, vv, q.h); }
        fp.pieces.forEach(function (pts, pi) {
          var pt = measure({ kind: "tube", pts: pts.map(function (q) { var h = fq(q); return [h.x, h.y, h.gx, h.gy]; }), col: col, arc: true });
          var lastP = pt.pts[pt.pts.length - 1]; tipQ = lastP; if (pi === 0 && fp.contact) cPt = { x: lastP[0], y: lastP[1] };
          /* The path stops short of the arrowhead / X so neither is buried in the ribbon. */
          var gap2 = pi < fp.pieces.length - 1 ? 0 : fp.end === "cone" ? headL * 0.9 : w * 1.1;
          if (gap2 && pt.len > gap2 * 1.6) {
            var L0 = pt.len - gap2, keep2 = [];
            for (var j = 0; j < pt.pts.length && pt.cum[j] <= L0; j++) keep2.push(pt.pts[j]);
            var cutP = along(pt, L0 / pt.len); keep2.push([cutP.x, cutP.y, cutP.gx, cutP.gy]);
            tube({ kind: "tube", pts: keep2, col: col, arc: true });
            if (fp.end === "cone") parts.push({ kind: "end", tip: [lastP[0], lastP[1]], dir: [1, 0], ang: Math.atan2(lastP[1] - cutP.y, lastP[0] - cutP.x), len: headL * 0.6, col: col, size: headL, w: w, from: [cutP.x, cutP.y], to: [lastP[0], lastP[1]] });
          } else parts.push(pt);
        });
        if (fp.end === "cross") { cross({ x: tipQ[0], y: tipQ[1] }, rgb(K.COL.red)); var xp = parts[parts.length - 1]; xp.size = w * 1.9; xp.outline = true; }
        end = { x: tipQ[0], y: tipQ[1] }; labelP = { x: tipQ[2], y: tipQ[3] };
        var lf = fp.pieces[0][fp.pieces[0].length - 1].f; tapEnd = P(lf, v);   /* tap target stays on the lane */
        if (fp.chip) { var cq = fq(fp.chip); chipPt = { x: cq.x, y: cq.y }; }
        if (fp.contact && fp.pieces.length > 1) { contact = cPt; split = parts[0].len / (parts.reduce(function (a2, p2) { return a2 + p2.len; }, 0) || 1); }
      }
      function lenOf(ps) { return ps.reduce(function (a2, p2) { return a2 + p2.len; }, 0); }
      var dotted = draw(plan.pieces);
      if (plan.end != null) end = X(plan.end);
      if (plan.intCross != null) intCross = parts[plan.intCross];
      if (plan.split != null) split = lenOf(parts.slice(0, plan.split)) / (lenOf(parts) || 1);
      /* Where possession changed on a fumble or muff: a red ring on the turf. */
      if (plan.ring) parts.push({ kind: "end", ring: true, tip: [end.x, end.y], len: 1, col: rgb(K.COL.red), size: w * 2.1, w: w, from: [end.x, end.y], to: [end.x, end.y] });
      /* Replay-only pieces (never drawn in the still image): an incomplete pass flies solid, a
         penalty's erased snap (ghost), a missed try's X. */
      var solid = dotted ? { pts: dotted.pts, cum: dotted.cum, len: dotted.len, col: col } : null, ghost = null, missX = null;
      if (plan.ghost) {
        var keep = parts, gcol = rgb(row.ghostColor || K.COL.ghost);
        parts = [];
        var gd = draw(plan.ghost.pieces);
        ghost = gd ? { solid: { pts: gd.pts, cum: gd.cum, len: gd.len, col: gcol } } : {};
        Object.assign(ghost, { parts: parts, A: A, inc: plan.ghost.inc, end: X(plan.ghost.end), col: gcol });
        parts = keep;
      }
      if (plan.missX) { var mq = X(plan.missX.at); missX = { at: [mq.x, mq.y - plan.missX.lift * yd * HEIGHT], size: w * 1.6, w: w * 1.2 }; }
      return { parts: parts, A: A, end: end, v: v, yd: yd, w: w, col: col, split: split, contact: contact, chipPt: chipPt, tapEnd: tapEnd, intCross: intCross, solid: solid, ghost: ghost, missX: missX, alpha: 1,
        label: row.label ? { p: labelP || { x: end.x, y: end.y }, z: v, dir: end.x > A.x ? 1 : end.x < A.x ? -1 : (row.dir || 1), text: row.label } : null };
    }
    /* Built on the near lane first: that's where each play is animated (the plan reads split etc. from it). */
    spec.rows.forEach(function (row, i) { rows.push(makeRow(row, i, vOf(0))); });
    /* Put play k on its lane (depth 0 = nearest) with its visibility (from K.laneState). */
    function place(k, depth, alpha) {
      var v = vOf(depth);
      if (Math.abs(rows[k].v - v) > 1e-6) rows[k] = makeRow(spec.rows[k], k, v);
      rows[k].alpha = alpha; rows[k].depth = depth; return alpha;
    }
    var startAt = null, tb = spec.start && spec.start.tb && spec.start.tb.row != null && rows[spec.start.tb.row] ? spec.start.tb : null;
    if (spec.start && spec.start.f != null) startAt = P(spec.start.f, 0.99);
    /* Touchback dashes ride on the kick's lane. */
    function tbLine(shown) {
      if (!tb || !shown) return null; var r = rows[tb.row]; if (!(r.alpha > 0)) return null;
      return { a: P(tb.from, r.v), b: P(spec.start.f, r.v), alpha: r.alpha };
    }
    /* A fraction (0..1) of one play, revealed along its path (same share-by-length rule as 3D). */
    function reveal(r, frac) {
      var total = r.parts.reduce(function (a, p) { return a + p.len; }, 0) || 1, done = frac * total;
      r.parts.forEach(function (p) { p.f = Math.max(0, Math.min(1, done / p.len)); done -= p.len; });
    }
    function along(p, f) {
      var L = f * p.len, k = 1; while (k < p.cum.length - 1 && p.cum[k] < L) k++;
      var a = p.pts[k - 1], b = p.pts[k], seg = (p.cum[k] - p.cum[k - 1]) || 1, t = clamp((L - p.cum[k - 1]) / seg, 0, 1);
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, gx: a[2] + (b[2] - a[2]) * t, gy: a[3] + (b[3] - a[3]) * t, tx: b[0] - a[0], ty: b[1] - a[1] };
    }
    function tipAt(r, frac) {
      var total = r.parts.reduce(function (a, p) { return a + p.len; }, 0) || 1, done = frac * total;
      for (var k = 0; k < r.parts.length; k++) {
        var p = r.parts[k], f = done / p.len;
        if (f <= 1 || k === r.parts.length - 1) {
          f = Math.max(0, Math.min(1, f));
          if (p.pts) return along(p, f);
          var x = p.from[0] + (p.to[0] - p.from[0]) * f, y = p.from[1] + (p.to[1] - p.from[1]) * f;
          return { x: x, y: y, gx: x, gy: y, tx: p.to[0] - p.from[0], ty: 0 };
        }
        done -= p.len;
      }
      return { x: r.A.x, y: r.A.y, gx: r.A.x, gy: r.A.y, tx: 1, ty: 0 };
    }
    /* Long drives: lanes may go above the far edge until just under the info box (cap = last usable depth). */
    var yCap = 78 * u, cap = (vNear - (yCap - yT) / (yB - yT)) / vStep;

    /* Goal posts at one end (es = 1: right end line, -1: left), drawn flat; hit = {zs, amt, k} makes
       one upright flash white and sway (a doink). */
    var GL = K.GOAL;
    function goal(x, es, hit) {
      var f0 = es > 0 ? 110 : -10, hw = GL.hw / 53.3, base = Ph(f0 + es * GL.back, 0.5, 0), bTop = Ph(f0 + es * GL.back, 0.5, GL.cb - 1.3), neck = Ph(f0, 0.5, GL.cb);
      var lw = Math.max(1.6 * kp, 0.32 * s), uw = Math.max(1.3 * kp, 0.24 * s);
      x.save(); x.lineCap = "round"; x.lineJoin = "round";
      function path(draw, width, col) { x.beginPath(); draw(); x.lineWidth = width; x.strokeStyle = col; x.stroke(); }
      function all(col, extra) {
        path(function () { x.moveTo(base.x, base.y); x.lineTo(bTop.x, bTop.y); x.quadraticCurveTo(bTop.x, neck.y, neck.x, neck.y); }, lw + extra, col);
        var a = Ph(f0, 0.5 - hw, GL.cb), b = Ph(f0, 0.5 + hw, GL.cb);
        path(function () { x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); }, uw + extra, col);
        [-1, 1].forEach(function (zs) {
          var q0 = Ph(f0, 0.5 + zs * hw, GL.cb), q1 = Ph(f0, 0.5 + zs * hw, GL.top);
          path(function () { x.moveTo(q0.x, q0.y); x.lineTo(q1.x, q1.y); }, uw + extra, col);
        });
      }
      if (!hit) { all(K.role("chart-shadow-strong"), 1.2 * kp); all(K.COL.posts, 0); }
      else if (hit.amt > 0) {
        var r0 = Ph(f0, 0.5 + hit.zs * hw, GL.cb), r1 = Ph(f0, 0.5 + hit.zs * hw, GL.top), sway = Math.sin(hit.k / 24) * hit.amt * 0.9 * s;
        path(function () { x.moveTo(r0.x, r0.y); x.quadraticCurveTo(r0.x, (r0.y + r1.y) / 2, r1.x + sway, r1.y); }, uw * 1.25, K.COL.posts);
        x.globalAlpha = Math.max(0, 1 - hit.k / 260);
        path(function () { x.moveTo(r0.x, r0.y); x.quadraticCurveTo(r0.x, (r0.y + r1.y) / 2, r1.x + sway, r1.y); }, uw * 1.25, K.COL.mat.glow);
      }
      x.restore();
    }
    return {
      cap: cap, yCap: yCap, goal: goal,
      W: W, H: H, u: u, kp: kp, s: s, P: P, bannerY: (boxB + yT) / 2 / H, bannerScale: 0.9, sc: sc, yT: yT, yB: yB, rows: rows, reveal: reveal, tipAt: tipAt, along: along,
      startAt: startAt, startLabel: spec.start && spec.start.label, tbLine: tbLine, place: place, tbRow: tb ? tb.row : -1,
      labelOf: function (k) { var r = rows[k], l = r.label; if (!l || !(r.alpha > 0)) return null; return { p: l.p, z: l.z, dir: l.dir, text: l.text, a: r.alpha }; },
      scr: function (p) { return [p.x, p.y]; },
      laneShift: function (l) { return { x: l.p.x, y: l.p.y + laneGapPx }; }
    };
  }

  /* ---------- Drawing ---------- */
  function background(spec, B) {
    var W = B.W, H = B.H, c = cvs(W, H), x = c.getContext("2d"), P = B.P, u = B.u;
    var g = x.createLinearGradient(0, 0, 0, B.yT), pal = K.pal();
    g.addColorStop(0, pal.sky[0]); g.addColorStop(0.75, pal.sky[1]); g.addColorStop(1, pal.sky[2]);
    x.fillStyle = g; x.fillRect(0, 0, W, B.yT + 1);
    x.fillStyle = K.role("chart-glare");
    [[0.18, 0.34, 0.11, 0.012], [0.72, 0.3, 0.14, 0.01], [0.55, 0.37, 0.08, 0.009]].forEach(function (e) { x.beginPath(); x.ellipse(e[0] * W, e[1] * H, e[2] * W, e[3] * W, 0, 0, Math.PI * 2); x.fill(); });
    x.fillStyle = pal.turf; x.fillRect(0, B.yT, W, H - B.yT);   /* turf around the field */
    /* A hint of ground behind the far sideline for plays slid past it. */
    var gg = x.createLinearGradient(0, B.yCap, 0, B.yT); gg.addColorStop(0, K.role("chart-haze-top")); gg.addColorStop(1, K.role("chart-haze"));
    x.fillStyle = gg; x.fillRect(0, B.yCap, W, B.yT - B.yCap);
    function quad(f1, f2, fill) { var a = P(f1, 0), b = P(f2, 0), cc = P(f2, 1), d = P(f1, 1); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.lineTo(cc.x, cc.y); x.lineTo(d.x, d.y); x.closePath(); x.fillStyle = fill; x.fill(); }
    for (var f = 0; f < 100; f += 10) quad(f, f + 10, pal.stripes[(f / 10) % 2]);
    function ez(t, f1, f2, flip) {
      quad(f1, f2, t.bg);
      var fc = (f1 + f2) / 2, a = P(fc, 0.96), b = P(fc, 0.06), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var ang = Math.atan2(b.y - a.y, b.x - a.x); if (flip) ang += Math.PI;
      var len = Math.hypot(b.x - a.x, b.y - a.y), word = String(t.name || "").toUpperCase(), fs = Math.min(7.4 * B.s * B.sc(0.5) * 0.9, len / Math.max(3, word.length) * 1.55);
      x.save(); x.translate(mx, my); x.rotate(ang); x.font = "italic 800 " + Math.round(fs) + "px " + DISPLAY; x.fillStyle = t.ink; x.textAlign = "center"; x.textBaseline = "middle";
      x.fillText(word, 0, fs * 0.04); x.restore();
    }
    ez(spec.away, -10, 0, false); ez(spec.home, 100, 110, true);
    x.strokeStyle = K.COL.white;
    for (f = 0; f <= 100; f += 5) {
      var big = f % 10 === 0, a = P(f, 0), b = P(f, 1);
      x.globalAlpha = f === 0 || f === 100 ? 0.95 : big ? 0.7 : 0.42; x.lineWidth = (f === 0 || f === 100 ? 0.9 : big ? 0.5 : 0.32) * B.s * 0.45;
      x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke();
    }
    x.globalAlpha = 0.45; x.lineWidth = 0.22 * B.s * 0.45;
    for (var hm = 1; hm < 100; hm++) { if (hm % 5 === 0) continue; [0.38, 0.62].forEach(function (v) { var q = P(hm, v), h = 0.5 * B.s * B.sc(v) * 0.45; x.beginPath(); x.moveTo(q.x, q.y - h); x.lineTo(q.x, q.y + h); x.stroke(); }); }
    x.globalAlpha = 0.9; x.fillStyle = K.COL.white; x.textAlign = "center"; x.textBaseline = "alphabetic";
    for (f = 10; f < 100; f += 10) {
      var lab = String(f <= 50 ? f : 100 - f), q = P(f, 0.985), z = B.sc(0.985), npx = Math.max(12 * B.kp / 0.72, 6.4 * B.s * z);
      x.save(); x.translate(q.x, q.y); x.scale(0.78, 0.72); x.font = "italic 800 " + Math.round(npx) + "px " + DISPLAY; x.fillText(lab, 0, 0); x.restore();
    }
    x.globalAlpha = 1;
    B.goal(x, -1); B.goal(x, 1);
    return c;
  }
  function fieldLine(x, B, f, color, wYd) {
    var a = B.P(f, 0), b = B.P(f, 1);
    x.strokeStyle = color; x.lineWidth = Math.max(1.4 * B.u, wYd * B.s * 0.8); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke();
  }
  function ribbonPath(x, p, f) {
    var L = f * p.len; x.beginPath(); x.moveTo(p.pts[0][0], p.pts[0][1]);
    for (var k = 1; k < p.pts.length; k++) {
      if (p.cum[k] <= L) x.lineTo(p.pts[k][0], p.pts[k][1]);
      else { var a = p.pts[k - 1], b = p.pts[k], t = (L - p.cum[k - 1]) / ((p.cum[k] - p.cum[k - 1]) || 1); x.lineTo(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); break; }
    }
  }
  /* A play's pieces: ribbon (shadow, colour, highlight), arrowheads, dots, X. */
  function drawParts(x, r, parts, dim, alpha, scaleOf) {
    if (alpha <= 0) return;
    x.save(); x.globalAlpha = (1 - 0.35 * dim) * alpha; x.lineCap = "round"; x.lineJoin = "round";
    parts.forEach(function (p) {
      var f = p.f == null ? 1 : p.f; if (f <= 0) return;
      var c = mix(p.col, 0.25 * dim);
      if (p.kind === "tube") {
        ribbonPath(x, p, f);
        x.save(); x.translate(0, r.w * 0.3); x.strokeStyle = K.role("chart-shadow"); x.lineWidth = r.w + 0.9 * 0.12 * r.w; x.stroke(); x.restore();
        x.strokeStyle = c; x.lineWidth = r.w; x.stroke();
        x.save(); x.translate(0, -r.w * 0.22); x.strokeStyle = K.role("chart-glare"); x.lineWidth = r.w * 0.32; x.stroke(); x.restore();
      } else if (p.kind === "dots") {
        var k = Math.round(f * p.count); x.fillStyle = c;
        for (var j = 0; j < k; j++) { var q = alongPts(p, (j + 0.5) / p.count); x.beginPath(); x.arc(q[0], q[1], r.w * 0.42, 0, Math.PI * 2); x.fill(); }
      } else if (f >= 0.999) {
        var sc = scaleOf ? scaleOf(p) : 1; if (sc <= 0) return;
        x.save(); x.translate(p.tip[0], p.tip[1]); x.scale(sc, sc);
        if (p.ring) {
          var rx = p.size, ry = rx * 0.55;
          x.lineWidth = p.w * 1.15; x.strokeStyle = K.COL.white; x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); x.stroke();
          x.lineWidth = p.w * 0.75; x.strokeStyle = c; x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); x.stroke();
        } else if (p.cross) {
          var h = p.size * 0.5;
          if (p.outline) { x.strokeStyle = K.COL.white; x.lineWidth = p.w * 1.0; x.beginPath(); x.moveTo(-h, -h); x.lineTo(h, h); x.moveTo(-h, h); x.lineTo(h, -h); x.stroke(); }
          x.strokeStyle = c; x.lineWidth = p.w * 0.55;
          x.beginPath(); x.moveTo(-h, -h); x.lineTo(h, h); x.moveTo(-h, h); x.lineTo(h, -h); x.stroke();
        } else {
          var L = p.size, wd = L * 0.62, dx = p.dir[0];
          if (p.ang != null) { x.rotate(p.ang); dx = 1; }
          x.beginPath(); x.moveTo(0, 0); x.lineTo(-dx * L, -wd); x.lineTo(-dx * L, wd); x.closePath();
          x.fillStyle = c; x.fill(); x.strokeStyle = K.role("chart-shadow-strong"); x.lineWidth = Math.max(0.6, p.w * 0.08); x.stroke();
        }
        x.restore();
      }
    });
    x.restore();
  }
  function alongPts(p, f) {
    var L = f * p.len, k = 1; while (k < p.cum.length - 1 && p.cum[k] < L) k++;
    var a = p.pts[k - 1], b = p.pts[k], t = clamp((L - p.cum[k - 1]) / ((p.cum[k] - p.cum[k - 1]) || 1), 0, 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  function drawSolid(x, r, so, f, alpha) {
    if (alpha <= 0 || f <= 0) return;
    x.save(); x.globalAlpha = alpha; x.lineCap = "round"; x.lineJoin = "round";
    ribbonPath(x, so, f); x.strokeStyle = mix(so.col, 0); x.lineWidth = r.w; x.stroke(); x.restore();
  }
  function drawStart(x, spec, B, tbShown) {
    if (!spec.start || spec.start.f == null) return;
    fieldLine(x, B, spec.start.f, mix(rgb(spec.start.color || K.COL.white), 0), 0.9);
    var tl = B.tbLine(tbShown !== false);
    if (tl) {
      var a = tl.a, b = tl.b, L = Math.abs(b.x - a.x), dir = b.x >= a.x ? 1 : -1, dash = 1.4 * B.s * 0.8, gap = 1 * B.s * 0.8;
      x.save(); x.globalAlpha = tl.alpha; x.strokeStyle = K.role("chart-marking"); x.lineWidth = Math.max(1.2 * B.u, 0.35 * B.s); x.setLineDash([dash, gap]);
      x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(a.x + dir * L, b.y); x.stroke(); x.restore();
    }
  }
  function drawBall(x, B, pos, ang, sc, lifted, yd) {
    var rx = Math.max(3.2 * B.kp, 0.95 * yd) * sc, ry = rx * 0.58; if (rx <= 0.2) return;
    if (lifted > 0.5) { x.fillStyle = K.role("chart-shadow"); x.beginPath(); x.ellipse(pos.gx, pos.gy, rx * 0.9, ry * 0.45, 0, 0, Math.PI * 2); x.fill(); }
    x.save(); x.translate(pos.x, pos.y); x.rotate(ang);
    x.fillStyle = K.COL.mat.ball; x.strokeStyle = K.role("chart-marking"); x.lineWidth = Math.max(0.8, rx * 0.12);
    x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(-rx * 0.35, 0); x.lineTo(rx * 0.35, 0); x.stroke();
    x.restore();
  }

  function render(spec) {
    /* A photo that arrives later, or a switch between light and dark, makes a new picture. */
    var key = JSON.stringify(spec) + (window.Players ? "|pf" + window.Players.ver() : "") + (K.dark() ? "|dk" : "|lt");
    if (cache[key]) return cache[key];
    var W = Math.round(spec.width), H = Math.round(spec.height), B = build(spec, W, H), out = cvs(W, H), x = out.getContext("2d");
    /* Newest play nearest; each earlier play one lane further. */
    K.placeAll(spec, B, B.rows.length - 1, 1);
    x.drawImage(background(spec, B), 0, 0);
    drawStart(x, spec, B);
    if (spec.ltg != null) fieldLine(x, B, spec.ltg, K.COL.ltg, LTG_W);
    /* Drive in progress: earlier plays stay dimmed exactly as the animation leaves them. */
    B.rows.forEach(function (r, k) {
      if (!(r.alpha > 0)) return;
      var dim = spec.focus != null && spec.focus >= 0 ? (K.inFocus(spec, k) ? 0 : DIM) : spec.dimFrom > 0 && k < spec.dimFrom ? DIM : 0;
      var foc = spec.focus != null && spec.focus >= 0 && !K.inFocus(spec, k);
      if (r.ghost && spec.rows[k].ghostOnly) { B.reveal(r.ghost, 1); drawParts(x, r, r.ghost.parts, foc ? 1 : dim, 0.4 * (foc ? r.alpha * 0.55 : r.alpha)); }
      B.reveal(r, 1); drawParts(x, r, r.parts, foc ? 1 : dim, foc ? r.alpha * 0.55 : r.alpha);
      if (r.missX) drawX(x, r, dim, 1, r.alpha);
    });
    K.drawOverlay(x, W, H, B, B.rows.map(function (r, k) { return B.labelOf(k); }).filter(Boolean), spec.callout, null);
    var url = out.toDataURL("image/jpeg", 0.9);
    if (!K.fontsReady()) return url;   /* drawn in a fallback font: not kept, redrawn when the fonts arrive */
    var keys = Object.keys(cache); if (keys.length > 20) delete cache[keys[0]];
    cache[key] = url;
    return url;
  }
  function drawX(x, r, dim, sc, alpha) {
    var m = r.missX; x.save(); x.globalAlpha = (1 - 0.35 * dim) * (alpha == null ? 1 : alpha); x.translate(m.at[0], m.at[1]); x.scale(sc, sc);
    var h = m.size * 0.5; x.strokeStyle = mix(rgb(K.COL.red), 0.35 * dim); x.lineWidth = m.w * 0.6; x.lineCap = "round";
    x.beginPath(); x.moveTo(-h, -h); x.lineTo(h, h); x.moveTo(-h, h); x.lineTo(h, -h); x.stroke(); x.restore();
  }

  /* ---------- Replay (same timeline and beats as the 3D chart) ---------- */
  /* Where each play sits on screen in the still image, so a tap can be matched to a lane. */
  function hits(spec) {
    var W = Math.round(spec.width), H = Math.round(spec.height), B = build(spec, W, H);
    K.placeAll(spec, B, B.rows.length - 1, 1);
    return B.rows.map(function (r, k) { var te = r.tapEnd || r.end; return r.alpha > 0 ? { k: k, a: [r.A.x, r.A.y], b: [te.x, te.y] } : null; });
  }
  function replay(holder, spec, opts) {
    opts = opts || {};
    var W = Math.round(spec.width), H = Math.round(spec.height), u = W / 360;
    var box = K.replayBox(holder, W, H, 1), x = box.canvases[0].getContext("2d"), B = build(spec, W, H), bg = background(spec, B);
    var linger = Math.max(0, opts.linger != null ? +opts.linger : 1) * 1000;
    var P = K.plan(spec, B, linger), segs = P.segs, fracOf = K.fracOf, doink = K.doinkWatch(segs, opts);
    var ltgAt = function (k) { return k >= 0 && spec.rows[k] ? spec.rows[k].ltg : null; };

    function renderAt(t) {
      var cur = K.activeAt(segs, t), g = segs[cur], s = spec.rows[cur], outro = t >= P.outro;
      var undim = outro ? EASE.out(ramp(t, P.outro, 400)) : 0;
      doink(t);
      /* Earlier plays slide one lane back as each new play is spotted. */
      K.placeAll(spec, B, cur, K.slideE(segs, cur, t), cur);
      x.drawImage(bg, 0, 0);
      /* End-zone tint on a touchdown / good field goal: ~25 %, ~300 ms. */
      if (g && !outro && (g.kind === "td" || (g.kind === "fg" && !g.miss)) && t >= g.end) {
        var env = ramp(t, g.end, 80) * (1 - ramp(t, g.end + 300, 160));
        if (env > 0) {
          var f1 = s.fe >= 50 ? 100 : -10, f2 = f1 + 10, a = B.P(f1, 0), b = B.P(f2, 0), c = B.P(f2, 1), d = B.P(f1, 1);
          x.save(); x.globalAlpha = 0.25 * env; x.fillStyle = s.scoreColor || s.color; x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.lineTo(c.x, c.y); x.lineTo(d.x, d.y); x.closePath(); x.fill(); x.restore();
        }
      }
      drawStart(x, spec, B, B.tbRow >= 0 && B.tbRow <= cur);
      /* Line to gain glides to the new spot during the pre-snap beat. */
      if (outro) { if (spec.ltg != null) fieldLine(x, B, spec.ltg, K.COL.ltg, LTG_W); }
      else if (g) {
        var to = ltgAt(cur), from = g.cont ? to : ltgAt(cur - 1);
        if (to != null) { var e = from == null ? 1 : EASE.out(ramp(t, g.t0, 320)); fieldLine(x, B, from == null ? to : from + (to - from) * e, K.COL.ltg, LTG_W); }
      }
      segs.forEach(function (sg, k) {
        if (k > cur) return;
        var row = B.rows[k], f = k < cur ? 1 : k === cur ? fracOf(sg, t) : 0, la = row.alpha;
        if (!(la > 0)) return;
        B.reveal(row, f);
        var dim = K.dimOf(segs, k, cur, t, undim);
        /* Penalty: the underlying snap draws first, then fades back behind the walk-off. */
        if (row.ghost && k <= cur) {
          var gf = k === cur ? fracOf(sg, t, "g") : 1;
          B.reveal(row.ghost, gf);
          /* P3: the erased play goes away as the walk-off is drawn; offsetting fouls keep a faint ghost. */
          var gOnly = !!spec.rows[k].ghostOnly, floor = gOnly ? 0.4 : 0;
          var fade = k < cur || t >= sg.walkAt ? floor + (1 - floor) * (1 - ramp(t, sg.walkAt, 250)) : 1, gso = row.ghost.solid, gparts = row.ghost.parts;
          if (gso && k === cur && t < sg.ghostEnd) { gparts = gparts.filter(function (p) { return p.kind !== "dots"; }); drawSolid(x, row, gso, gf, la); }
          else if (gso && k === cur && t < sg.ghostEnd + 150) drawSolid(x, row, gso, 1, (1 - (t - sg.ghostEnd) / 150) * la);
          drawParts(x, row, gparts, dim, fade * (gOnly ? 1 : 1 - undim) * la, function (p) { return k === cur && t >= sg.ghostEnd ? backOut((t - sg.ghostEnd) / 240) : 1; });
        }
        var parts = row.parts;
        /* Incomplete: solid arc in flight, dotted + X once the ball arrives (150 ms crossfade). */
        if (row.solid && k === cur && t < sg.end) { parts = parts.filter(function (p) { return p.kind !== "dots"; }); drawSolid(x, row, row.solid, f, la); }
        else if (row.solid && k === cur && t < sg.end + 150) drawSolid(x, row, row.solid, 1, (1 - (t - sg.end) / 150) * la);
        drawParts(x, row, parts, dim, la, function (p) {
          if (p === row.intCross) { var ca = sg.catchAt != null ? sg.catchAt : sg.end; return k === cur ? backOut(ramp(t, ca, 200)) * (1 + 0.6 * (1 - ramp(t, ca + 200, 350))) : 1; }
          return k === cur && t >= sg.end ? backOut((t - sg.end) / 240) : 1;
        });
        if (row.missX && (k < cur || t >= sg.end)) drawX(x, row, dim, k === cur ? backOut(ramp(t, sg.end, 240)) : 1, la);
      });
      /* Doink: the upright that was hit flashes and sways (~0.6 s). */
      if (g && g.contact != null && t >= g.contact && !outro && t < g.contact + 650)
        B.goal(x, (s.dir || 1) > 0 ? 1 : -1, { zs: (s.dir || 1) * K.fgSide(s) >= 0 ? 1 : -1, amt: 1 - ramp(t, g.contact, 650), k: t - g.contact });
      /* Ball: spotted at the start, rides the tip of the arrow, rests where the play ended. */
      if (g && !outro) {
        var row = B.rows[cur], yd = row.yd, sc = 1, pos, ang = 0, lift = 0;
        function pt(p) { return { x: p.x, y: p.y, gx: p.x, gy: p.y }; }
        if (t < g.snap) {
          var prev = cur > 0 ? B.rows[cur - 1].end : null, m = cur === 0 || g.cont ? 1 : EASE.out(ramp(t, g.t0, 260));
          pos = prev && !g.cont ? { x: prev.x + (row.A.x - prev.x) * m, y: prev.y + (row.A.y - prev.y) * m } : pt(row.A);
          pos.gx = pos.x; pos.gy = pos.y;
          if (prev && !g.cont) { lift = Math.sin(Math.PI * m) * HOP_BALL * yd * HEIGHT; pos.y -= lift; }
          if (cur === 0) sc *= backOut(ramp(t, g.t0 + 150, 300));
        } else if (row.ghost && t < g.walkAt) {
          if (t < g.ghostEnd) { pos = B.tipAt(row.ghost, fracOf(g, t, "g")); lift = pos.gy - pos.y; if (row.ghost.inc || s.prePlay.type === "air") ang = Math.atan2(pos.ty, pos.tx); }
          else {
            var bk = EASE.out(ramp(t, g.ghostEnd + 80, 260)), ge = row.ghost.end;
            pos = { x: ge.x + (row.A.x - ge.x) * bk, y: ge.y + (row.A.y - ge.y) * bk }; pos.gx = pos.x; pos.gy = pos.y;
            lift = Math.sin(Math.PI * bk) * HOP_BALL * yd * HEIGHT; pos.y -= lift;
          }
        } else {
          var fr = fracOf(g, t);
          pos = g.type === "dot" ? pt(row.A) : B.tipAt(row, fr);
          lift = pos.gy - pos.y;
          if (g.type === "dot" && t >= g.end) pos.x += Math.sin((t - g.end) / 22) * 0.35 * yd * (1 - ramp(t, g.end, 260));
          if (g.kind === "pen" && !row.ghost && t < g.phases[0].a + g.phases[0].d) pos = pt(row.A);
          var flying = t < g.end && (g.type === "air" || g.type === "inc" || g.type === "kick" || g.kind === "fg") && (g.catchAt == null || t < g.catchAt);
          if (flying && pos.tx != null) ang = Math.atan2(pos.ty, pos.tx);
          if (g.kind === "inc" && t >= g.end) { sc *= 1 - ramp(t, g.end, 260); pos.y += 0.6 * yd * HEIGHT * ramp(t, g.end, 260); }
          if ((s.type === "fg" || s.blocked) && t >= g.end) sc *= 1 - ramp(t, g.end + 120, 280);   /* a kick's ball doesn't rest in the air */
        }
        pos.y -= 0.35 * yd * HEIGHT;   /* the ball rides just above the arrow */
        if (sc > 0.01 && !(g.type === "none" && !row.ghost)) drawBall(x, B, pos, ang, sc, lift, yd);
      }
      var st = K.overlayState(t, cur, g, s, outro, segs, spec,
        function (k) { return B.labelOf(k); },
        function (k, sg) {
          var e = B.rows[k]; if (e.chipPt) return e.chipPt;
          var p = sg.type === "dot" ? e.A : e.end, f = sg.type === "dot" ? spec.rows[k].fs : spec.rows[k].fe;
          var nudge = f >= 95 ? -10 * B.kp : f <= 5 ? 10 * B.kp : 0;   /* off the end-zone lettering */
          return { x: p.x + nudge, y: p.y - 1.4 * e.yd * HEIGHT };
        });
      if (g && g.contact != null && B.rows[cur].contact && !outro) K.drawBurst(x, clamp(B.rows[cur].contact.x, 24 * u, W - 24 * u), B.rows[cur].contact.y, u, ramp(t, g.contact, 360));
      K.drawOverlay(x, W, H, B, st.labels, st.co, null, st.fx);
    }

    return K.runReplay(P, segs, opts, renderAt, box.remove);
  }

  window.Chart2D = { render: render, replay: replay, hits: hits, onReady: null };
})();
