/* Delay Booth 3D drive chart.
   build() turns a drive into a three.js scene. render() draws it once and returns a
   JPEG data URL (a plain image, so re-renders never pile up WebGL contexts).
   replay() plays the drive back on a live canvas, one play at a time.
   Which pieces each play gets comes from drivecore.js (drawPlan); this file turns them into meshes.
   Field coordinates: f = yards from the LEFT goal line (0..100), end zones -10..0 and
   100..110. World: x = f - 50, z = depth (far sideline negative), y = up. */
(function () {
  "use strict";
  var R = null, lost = false, cache = {};
  var FIELD_W = 53.3, K = window.DriveCore, DISPLAY = K.DISPLAY;
  var EASE = K.EASE, backOut = K.backOut, clamp = K.clamp, ramp = K.ramp, plan = K.plan, drawOverlay = K.drawOverlay;
  /* Redraw the page's pictures once the fonts are in, and when the phone switches light / dark
     (onReady is set by main.js; the mode is part of each picture's cache key). The kept field and
     sky drawings are dropped too (texGen), as they hold text in the old font or the old mode. */
  var texGen = 0;
  function redraw() { cache = {}; drawings = {}; texGen++; if (window.Chart3D && window.Chart3D.onReady) window.Chart3D.onReady(); }
  K.onFonts(redraw); K.onScheme(redraw);

  function setupRenderer(r) {
    r.outputEncoding = THREE.sRGBEncoding;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    return r;
  }
  /* One shared renderer for all still pictures. The phone may drop its WebGL context (memory
     pressure, long in the background); from then on render() throws, so the page uses the flat chart. */
  function renderer() {
    if (!R) {
      R = setupRenderer(new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
      R.domElement.addEventListener("webglcontextlost", function () { lost = true; });
    }
    return R;
  }
  function isLost(r) { return lost || (r.getContext().isContextLost && r.getContext().isContextLost()); }
  function cvs(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

  /* ---------- Field, sky and ground drawings, kept ----------
     The field (2640 x 1173 px, with the end-zone names) and the sky are drawn once per teams and mode
     and kept (a few at a time); every scene makes its texture from the kept drawing. */
  var drawings = {}, DRAWINGS_KEPT = 8;
  function kept(key, draw) {
    if (drawings[key]) return drawings[key];
    var keys = Object.keys(drawings); if (keys.length >= DRAWINGS_KEPT) delete drawings[keys[0]];
    return (drawings[key] = draw());
  }
  function teamsKey(spec) { return [spec.away.name, spec.away.bg, spec.away.ink, spec.home.name, spec.home.bg, spec.home.ink].join("|"); }
  function fieldDrawing(spec) {
    var pal = K.pal();
    return kept("field|" + pal.dark + "|" + teamsKey(spec), function () {
      var PX = 22, W = 120 * PX, H = Math.round(FIELD_W * PX), c = cvs(W, H), x = c.getContext("2d");
      for (var i = 0; i < 10; i++) { x.fillStyle = pal.stripes[i % 2]; x.fillRect((10 + i * 10) * PX, 0, 10 * PX, H); }
      function ez(t, x0, flip) {
        x.fillStyle = t.bg; x.fillRect(x0 * PX, 0, 10 * PX, H);
        x.save(); x.translate((x0 + 5) * PX, H / 2); x.rotate(flip ? Math.PI / 2 : -Math.PI / 2);
        var nm = String(t.name || "").toUpperCase(), size = 7.4 * PX;
        x.font = "italic 800 " + size + "px " + DISPLAY;
        var w = x.measureText(nm).width, max = H * 0.84;
        if (w > max) { size = size * max / w; x.font = "italic 800 " + size + "px " + DISPLAY; }
        x.fillStyle = t.ink; x.textAlign = "center"; x.textBaseline = "middle";
        x.fillText(nm, 0, size * 0.04); x.restore();
      }
      ez(spec.away, 0, false); ez(spec.home, 110, true);
      x.strokeStyle = "rgba(255,255,255,0.92)";
      for (var f = 0; f <= 100; f += 5) {
        x.lineWidth = (f === 0 || f === 100 ? 0.4 : f % 10 === 0 ? 0.24 : 0.16) * PX;
        x.beginPath(); x.moveTo((10 + f) * PX, 0); x.lineTo((10 + f) * PX, H); x.stroke();
      }
      x.lineWidth = 0.13 * PX;
      for (f = 1; f < 100; f++) {
        if (f % 5 === 0) continue;
        [0.9, 23.6, FIELD_W - 23.6, FIELD_W - 0.9].forEach(function (z) {
          x.beginPath(); x.moveTo((10 + f) * PX, (z - 0.55) * PX); x.lineTo((10 + f) * PX, (z + 0.55) * PX); x.stroke();
        });
      }
      x.fillStyle = "rgba(255,255,255,0.95)"; x.textAlign = "center"; x.textBaseline = "alphabetic";
      x.font = "italic 800 " + (8 * PX) + "px " + DISPLAY;
      for (f = 10; f < 100; f += 10) { x.save(); x.translate((10 + f) * PX, H - 2.6 * PX); x.scale(0.78, 1); x.fillText(String(f <= 50 ? f : 100 - f), 0, 0); x.restore(); }
      x.font = "italic 800 " + (5 * PX) + "px " + DISPLAY;
      for (f = 10; f < 100; f += 10) { x.save(); x.translate((10 + f) * PX, 2.6 * PX); x.rotate(Math.PI); x.scale(0.78, 1); x.fillText(String(f <= 50 ? f : 100 - f), 0, 0); x.restore(); }
      return c;
    });
  }
  function skyDrawing() {
    var pal = K.pal();
    return kept("sky|" + pal.dark, function () {
      var c = cvs(512, 512), x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, pal.sky[0]); g.addColorStop(0.55, pal.sky[1]); g.addColorStop(1, pal.sky[2]);
      x.fillStyle = g; x.fillRect(0, 0, 512, 512);
      x.fillStyle = "rgba(255,255,255,0.45)";
      [[90, 120, 70, 14], [330, 80, 95, 12], [250, 190, 60, 10], [440, 210, 50, 9]].forEach(function (e) {
        x.beginPath(); x.ellipse(e[0], e[1], e[2], e[3], 0, 0, Math.PI * 2); x.fill();
      });
      return c;
    });
  }
  /* The ground behind the far sideline, fading out toward the far end (a 4 x 64 gradient). */
  function backDrawing() {
    return kept("back", function () {
      var gc = cvs(4, 64), gx = gc.getContext("2d"), gr = gx.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, "rgba(43,93,41,0)"); gr.addColorStop(1, "rgba(43,93,41,0.55)"); gx.fillStyle = gr; gx.fillRect(0, 0, 4, 64);
      return gc;
    });
  }
  function texOf(canvas, aniso) {
    var t = new THREE.CanvasTexture(canvas); t.encoding = THREE.sRGBEncoding; if (aniso) t.anisotropy = aniso;
    return t;
  }
  function lin(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
  function mat(color) {
    var c = lin(color);
    return new THREE.MeshStandardMaterial({ color: c, roughness: 0.42, metalness: 0.05, emissive: c.clone().multiplyScalar(0.12) });
  }
  function wx(f) { return Math.max(-60, Math.min(60, f - 50)); }
  var V3 = window.THREE && THREE.Vector3;   /* (no three.js: Chart3D still loads, and render() throws, so the page draws flat) */
  /* Plays: tube segments and radial sides, the arrow's height and thickness. Lanes at a fixed step
     (drivecore LANES): the newest play just inside the near sideline, clear of the yard numbers. */
  var SEG = 48, RADS = 10, Y = 0.72, RAD = 0.62, CONE = K.HEAD, zNear = 13, STEP = 3.3;
  var HOP_H = 1.8;   /* a lateral's dotted hop: its peak's control point this high (yards) */

  /* The camera, as spec.cam asks (fov 26: the smallest view that keeps the goal posts on the end
     lines in the frame). */
  function camera(spec, W, H) {
    var cv = spec.cam || {};
    var cam = new THREE.PerspectiveCamera(cv.fov || 26, W / H, 1, 1000);
    cam.position.set(0, cv.y || 82, cv.z || 138); cam.lookAt(0, cv.ly != null ? cv.ly : 8, cv.lz != null ? cv.lz : -3);
    return cam;
  }
  /* Long drives: the last usable lane depth before the info box. Measured on a camera just made, as
     always (its turn isn't applied to the projection yet; the lane limit was tuned that way). */
  function capOf(cam, W, H) {
    var cap = 0, u0 = W / 360, yMin = 78 * u0, pv = new V3();
    for (var dd2 = K.LANES; dd2 < 80; dd2 += 0.25) {
      pv.set(0, Y, zNear - dd2 * STEP).project(cam);
      if ((1 - pv.y) / 2 * H < yMin) break; cap = dd2;
    }
    return cap;
  }

  /* ---------- The stage: everything but the plays ----------
     Lights, ground, field, goal posts, the line to gain, the ball and the injury scene. The still
     pictures keep one stage and only swap its look (mode, teams) and their plays; a replay builds its own. */
  function makeStage(aniso) {
    var scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x2c4a26, 0.5));
    var sun = new THREE.DirectionalLight(0xffffff, 0.75);
    sun.position.set(-25, 60, 35); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    var sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 200;
    scene.add(sun);
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), new THREE.MeshLambertMaterial({ color: lin(K.pal().turf) }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.02, -FIELD_W / 2 + 100); scene.add(ground);
    var field = new THREE.Mesh(new THREE.PlaneGeometry(120, FIELD_W), new THREE.MeshLambertMaterial({ map: null }));
    field.rotation.x = -Math.PI / 2; field.receiveShadow = true; scene.add(field);

    /* Goal posts on both end lines (always shown): base behind the end line, gooseneck, crossbar
       across the field's width direction and two uprights. Each upright has its own material so a
       doink can flash and shake just the one that was hit. */
    var GL = K.GOAL, uprights = {}, ycol = lin(K.COL.posts);
    var postParts = [];
    var ymat = new THREE.MeshStandardMaterial({ color: ycol, roughness: 0.4, metalness: 0.2, emissive: ycol.clone().multiplyScalar(0.18) });
    [-1, 1].forEach(function (es) {
      var x0 = es * 60, xb = es * (60 + GL.back), baseH = GL.cb - 1.3;
      function add(geo, mm) { var me = new THREE.Mesh(geo, mm || ymat); scene.add(me); postParts.push({ m: me, es: es }); return me; }
      add(new THREE.CylinderGeometry(0.3, 0.34, baseH, 10)).position.set(xb, baseH / 2, 0);
      add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(xb, baseH - 0.05, 0), new THREE.Vector3(xb, GL.cb, 0), new THREE.Vector3(x0, GL.cb, 0)), 12, 0.28, 8, false));
      var bar = add(new THREE.CylinderGeometry(0.25, 0.25, 2 * GL.hw + 0.5, 10)); bar.rotation.x = Math.PI / 2; bar.position.set(x0, GL.cb, 0);
      uprights[es] = {};
      [-1, 1].forEach(function (zs) {
        var um = ymat.clone(), ug = new THREE.CylinderGeometry(0.22, 0.25, GL.top - GL.cb, 10);
        ug.translate(0, (GL.top - GL.cb) / 2, 0);   /* pivot at the crossbar, so a shake sways the top */
        var up2 = add(ug, um); up2.position.set(x0, GL.cb, zs * GL.hw); up2.userData.baseE = um.emissive.clone(); uprights[es][zs] = up2;
      });
    });
    /* Post shadows: the sun lights the field from the left, so real shadows would put the left
       posts' shadow across that end zone's logo and drop the right one off the field. Instead each
       goal gets a flat drawn shadow falling outward, behind its end line, mirrored on both sides. */
    var shMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false });
    postParts.forEach(function (pp) {
      pp.m.updateMatrixWorld(true);
      var kx = pp.es * 25 / 60, kz = -35 / 60, P = new THREE.Matrix4();
      P.set(1, kx, 0, 0,  0, 0, 0, 0.01,  0, kz, 1, 0,  0, 0, 0, 1);
      var sh = new THREE.Mesh(pp.m.geometry, shMat);
      sh.matrixAutoUpdate = false; sh.matrix.multiplyMatrices(P, pp.m.matrixWorld); sh.renderOrder = -1; scene.add(sh);
    });
    /* Doink: the hit upright flashes and sways for a moment (amt 0..1, k = ms since contact). */
    function shake(es, zs, amt, k) {
      [-1, 1].forEach(function (a) { [-1, 1].forEach(function (b) { var u2 = uprights[a][b]; u2.rotation.set(0, 0, 0); u2.material.emissive.copy(u2.userData.baseE); }); });
      if (!(amt > 0) || !uprights[es] || !uprights[es][zs]) return;
      var u3 = uprights[es][zs];
      u3.rotation.z = 0.11 * amt * Math.sin(k / 24); u3.rotation.x = 0.04 * amt * Math.sin(k / 31);
      u3.material.emissive.setRGB(1, 1, 0.85).multiplyScalar(0.9 * Math.max(0, 1 - k / 260));
    }
    function lineMesh(color) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, FIELD_W), new THREE.MeshBasicMaterial({ color: lin(color) }));
      m.position.y = 0.04; m.visible = false; scene.add(m); return m;
    }
    var ltgM = lineMesh(K.COL.ltg);
    /* Ball: the outer group holds a fixed tilt (top turned toward the camera, nose slightly up) so
       the white laces read as a football, not a bean; the inner group spins in flight. */
    var ball = new THREE.Group(), spin = new THREE.Group(); ball.add(spin); ball.userData.spin = spin;
    var bm = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshStandardMaterial({ color: lin(0x7a3b12), roughness: 0.6 }));
    bm.scale.set(1.5, 0.9, 0.9); bm.castShadow = true; spin.add(bm);
    var lmat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    var lace = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.12, 0.2), lmat);
    lace.position.y = 0.9; spin.add(lace);
    [-0.36, -0.12, 0.12, 0.36].forEach(function (lx) {
      var st = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.46), lmat); st.position.set(lx, 0.88, 0); spin.add(st);
    });
    ball.position.set(0, 0.95, FIELD_W / 2 - 3); ball.visible = false; scene.add(ball);
    /* Injury scene (live only): the player goes down where the play ended, two little medic robots
       roll on from the near sideline with a stretcher, lift him on and roll him off. Built once,
       hidden until a row has .hurt; drawn larger than life (like the ball) so it reads on a phone. */
    var hurt = null, HS = 2.3;
    function std(c, rough) { return new THREE.MeshStandardMaterial({ color: lin(c), roughness: rough == null ? 0.55 : rough }); }
    function cyl(r1, r2, h, m, seg) { var me = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg || 14), m); me.castShadow = true; return me; }
    function box(w, h, d, m) { var me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.castShadow = true; return me; }
    function makeHurt() {
      var root = new THREE.Group(), jers = std(K.COL.mat.jersey), helm = std(K.COL.mat.jersey, 0.35), pants = std(K.COL.mat.pants), skin = std(K.COL.mat.skin);
      /* The player: built standing on his feet at the origin, lying along +x when rotation.z = 0. */
      var man = new THREE.Group(), body = new THREE.Group(); man.add(body);
      var torso = cyl(0.62, 0.5, 1.5, jers); torso.rotation.z = Math.PI / 2; torso.position.set(2.05, 0.55, 0); body.add(torso);
      var pads = box(0.5, 0.6, 1.7, jers); pads.position.set(2.65, 0.6, 0); body.add(pads);
      [-0.32, 0.32].forEach(function (z) {
        var leg = cyl(0.26, 0.22, 1.4, pants); leg.rotation.z = Math.PI / 2; leg.position.set(0.75, 0.3, z); body.add(leg);
        var shoe = box(0.35, 0.3, 0.32, skin); shoe.position.set(0.02, 0.32, z); body.add(shoe);
        var arm = cyl(0.17, 0.15, 1.1, jers); arm.rotation.z = Math.PI / 2; arm.position.set(2.2, 0.35, z * 3); body.add(arm);
      });
      var head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 14), helm); head.castShadow = true; head.position.set(3.35, 0.55, 0); body.add(head);
      var mask = box(0.12, 0.42, 0.55, std(K.COL.mat.mask)); mask.position.set(3.35, 1.0, 0); body.add(mask);
      body.position.x = -1.75; root.add(man);
      /* Crew: stretcher between two robots; it travels along z (toward / away from the camera). */
      var crew = new THREE.Group(), shell = std(K.COL.mat.cart, 0.3), dark = std(K.COL.mat.tyre, 0.7), yel = new THREE.MeshBasicMaterial({ color: lin(K.COL.posts) }), wheels = [];
      var bed = box(4.4, 0.1, 1.5, std(K.COL.white, 0.8)); bed.position.y = 1.15; crew.add(bed);
      [-0.78, 0.78].forEach(function (z) { var pole = cyl(0.07, 0.07, 6.2, std(K.COL.mat.pole, 0.3), 8); pole.rotation.z = Math.PI / 2; pole.position.set(0, 1.15, z); crew.add(pole); });
      [-3.25, 3.25].forEach(function (x) {
        var bot = new THREE.Group();
        var b = box(1.1, 1.0, 1.25, shell); b.position.y = 1.05; bot.add(b);
        var dome = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), shell); dome.position.y = 1.55; dome.castShadow = true; bot.add(dome);
        var visor = box(0.75, 0.24, 0.06, dark); visor.position.set(0, 1.3, 0.64); bot.add(visor);
        var eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), yel); eye.position.set(0, 1.3, 0.68); bot.add(eye);
        var ant = cyl(0.03, 0.03, 0.55, dark, 6); ant.position.y = 2.25; bot.add(ant);
        var tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), yel); tip.position.y = 2.55; bot.add(tip);
        [-0.62, 0.62].forEach(function (wx2) { var w = cyl(0.38, 0.38, 0.2, dark, 16); w.rotation.z = Math.PI / 2; w.position.set(wx2, 0.38, 0); bot.add(w); wheels.push(w); });
        bot.position.x = x; crew.add(bot);
      });
      root.add(crew); root.scale.setScalar(HS); root.visible = false; scene.add(root);
      return { root: root, man: man, crew: crew, wheels: wheels, jers: jers, helm: helm };
    }
    /* t = ms since the scene started; at = where the play ended (world); col = the player's team colour. */
    function hurtFrame(t, at, col) {
      if (t == null || t < 0 || t > K.HURT.len || !at) { if (hurt) hurt.root.visible = false; return; }
      if (!hurt) hurt = makeHurt();
      var H2 = hurt, E = K.EASE, nearZ = (FIELD_W / 2 + 34 - at.z) / HS, side = 2.6;
      H2.root.visible = true; H2.root.position.set(at.x, 0.02, at.z);
      H2.jers.color.copy(lin(col || K.COL.mat.jersey)); H2.helm.color.copy(lin(col || K.COL.mat.jersey));
      /* He goes down (0-450 ms), with a small bounce. */
      var fall = E.inOut ? E.inOut(K.ramp(t, 0, 450)) : K.ramp(t, 0, 450);
      H2.man.rotation.z = (1 - fall) * Math.PI / 2; H2.man.position.set(0, 0, 0);
      if (t > 450 && t < 700) H2.man.position.y = Math.sin(Math.PI * K.ramp(t, 450, 250)) * 0.25;
      /* Robots roll in (500-2900), stop beside him, lift him onto the stretcher (3400-4300), roll off (4400-7300). */
      var zIn = K.ramp(t, 500, 2400), zC, mz = 0, my = 0;
      zC = nearZ + (side - nearZ) * (E.inOut ? E.inOut(zIn) : zIn);
      var lift = K.ramp(t, 3400, 900), out = K.ramp(t, 4400, 2900), outE = out * out;
      if (lift > 0) { var le = E.inOut ? E.inOut(lift) : lift; mz = side * le; my = 1.25 * le + Math.sin(Math.PI * le) * 0.9; }
      if (out > 0) zC = side + (nearZ - side) * outE;
      H2.crew.visible = t > 500;
      H2.crew.position.set(0, (t > 500 && (zIn < 1 || out > 0)) ? Math.abs(Math.sin(t / 70)) * 0.06 : 0, zC);
      if (lift > 0) { H2.man.position.set(0, my, out > 0 ? zC : mz); }
      var spin = (zC - nearZ) / 0.38; H2.wheels.forEach(function (w) { w.rotation.x = spin; });
      /* No fade: by the end the crew is off the near side; the group is simply hidden after HURT.len. */
      H2.root.visible = out < 1;
    }
    /* Only the line to gain is drawn: the line of scrimmage is where the previous arrow ended. */
    function setLines(ltg) {
      ball.visible = false; ltgM.visible = ltg != null;
      if (ltg != null) ltgM.position.x = wx(ltg);
    }

    /* The look: sky and turf for the phone's mode, the field with these teams' end zones. */
    var lookKey = null;
    function setLook(spec) {
      var pal = K.pal(), key = texGen + "|" + pal.dark + "|" + teamsKey(spec);
      if (key === lookKey) return;
      lookKey = key;
      var old = [scene.background, field.material.map];
      scene.background = texOf(skyDrawing());
      field.material.map = texOf(fieldDrawing(spec), aniso || 1);
      ground.material.color.copy(lin(pal.turf));
      old.forEach(function (t) { if (t) t.dispose(); });
    }
    return {
      scene: scene, shake: shake, ltgM: ltgM, ball: ball, hurtFrame: hurtFrame, setLines: setLines, setLook: setLook,
      dispose: function () {
        scene.traverse(function (obj) {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) { if (obj.material.map) obj.material.map.dispose(); obj.material.dispose(); }
        });
        if (scene.background && scene.background.dispose) scene.background.dispose();
      }
    };
  }

  /* spec (built by chartspec.js): { away:{name,bg,ink}, home, rows:[{fs,fe,fc,type,dir,color,label,ltg,callout,...}],
             ltg, callout:{head,l1,l2,hls,badges,note,row}, start, width, height, cam, focus, dimFrom }
     type: "air" | "ground" | "inc" | "kick" | "dot" | "fg" | "none". Each row keeps its pieces in
     drawing order so a replay can reveal them along the path.
     st: a stage to reuse (the still pictures'); without one the scene gets its own. The plays, the
     drive-start stripe and the ground behind the far sideline belong to this picture and go on dispose(). */
  function build(spec, W, H, aniso, st) {
    var shared = !!st;
    st = st || makeStage(aniso);
    st.setLook(spec);
    var scene = st.scene, cam = camera(spec, W, H), cap = capOf(cam, W, H), own = [];
    function addOwn(o) { scene.add(o); own.push(o); return o; }
    function dropOwn() {
      own.forEach(function (o) {
        scene.remove(o);
        o.traverse(function (obj) {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) { if (obj.material.map) obj.material.map.dispose(); obj.material.dispose(); }
        });
      });
      own = [];
    }
    function dispose() { if (shared) dropOwn(); else st.dispose(); }
    var B;
    try { B = addPlays(); } catch (e) { dispose(); throw e; }   /* a failed build leaves nothing in a shared stage */
    B.dispose = dispose;
    return B;

    function addPlays() {
      var plans = spec.rows.map(K.drawPlan), up = new V3(0, 1, 0), rows = [];
      spec.rows.forEach(function (row, i) {
        var z = 0, grp = addOwn(new THREE.Group()), pl = plans[i];
        var m = mat(row.color), A = new V3(wx(row.fs), Y, z);
        var parts = [], end = null, mats = [m], intCross = null, split = null, contact = null, chipPt = null, tapEnd = null;
        /* One material per colour: the play's own, the red X, a return in the defence's colour. */
        var byCol = {}; byCol[row.color] = m;
        function matOf(hex) { if (!Object.prototype.hasOwnProperty.call(byCol, hex)) { byCol[hex] = mat(hex); mats.push(byCol[hex]); } return byCol[hex]; }
        /* A plan position in world x: offsets added after the -50, as this chart always has. */
        function wpos(p) { if (typeof p === "number") return p - 50; var x = p[0] - 50; for (var j = 1; j < p.length; j++) x += p[j]; return x; }
        function V(p) { return new V3(wpos(p), Y, z); }
        function tube(curve, mm) {
          var t = new THREE.Mesh(new THREE.TubeGeometry(curve, SEG, RAD, RADS, false), mm);
          t.castShadow = true; grp.add(t); parts.push({ kind: "tube", mesh: t, len: curve.getLength(), curve: curve });
        }
        function cone(tip, dir, mm) {
          dir = dir.clone().normalize();
          var c = new THREE.Mesh(new THREE.ConeGeometry(RAD * 2, CONE, 18), mm);
          c.position.copy(tip.clone().sub(dir.clone().multiplyScalar(CONE / 2)));
          c.quaternion.setFromUnitVectors(up, dir); c.castShadow = true; grp.add(c);
          parts.push({ kind: "end", mesh: c, len: CONE * 0.6, from: tip.clone().sub(dir.clone().multiplyScalar(CONE)), to: tip.clone() });
        }
        function cross(p, mm) {
          var g = new THREE.Group();
          [Math.PI / 4, -Math.PI / 4].forEach(function (a) {
            var b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 0.35), mm); b.rotation.z = a; g.add(b);
          });
          g.position.copy(p); grp.add(g); parts.push({ kind: "end", mesh: g, len: 1, from: p.clone(), to: p.clone() });
        }
        function dots(curve, n, r, mm) {
          var list = [];
          curve.getSpacedPoints(n).forEach(function (p) { var b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mm); b.position.copy(p); b.castShadow = true; grp.add(b); list.push(b); });
          parts.push({ kind: "dots", list: list, len: curve.getLength(), curve: curve });
        }
        /* Where possession changed on a fumble or muff: a red ring with a white rim, flat on the turf. */
        function ring(p) {
          var rg = new THREE.Group(), rm = mat(K.COL.red), wm = mat(K.COL.white); mats.push(rm, wm);
          /* Tilted toward the camera so it reads as a ring at this angle, not a flat line. */
          var tw = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.6, 8, 40), wm); tw.position.z = -0.45; rg.add(tw);
          var tr = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.44, 10, 40), rm); tr.position.z = 0.3; rg.add(tr);
          rg.rotation.x = -0.75; rg.position.set(p.x, Y + 0.5, p.z); grp.add(rg);
          parts.push({ kind: "end", mesh: rg, len: 1, from: p.clone(), to: p.clone() });
        }
        /* The 3D chart's arc heights (yards): passes and kicks rise with their length, up to a cap. */
        function arcH(len, kick) { return Math.max(0.9, Math.min(kick ? 16 : 11, len * (kick ? 0.33 : 0.27))); }
        function arcCurve(P, Q, p) {
          var h = arcH(p.hLen != null ? p.hLen : Math.abs(Q.x - P.x), p.kick), mx = p.peakOf ? (wpos(p.peakOf[0]) + wpos(p.peakOf[1])) / 2 : (P.x + Q.x) / 2;
          return new THREE.QuadraticBezierCurve3(P, new V3(mx, Y + 2 * h, z), Q);
        }
        /* Field goal (or blocked kick): the flight from the spot of the kick toward the posts in
           the far end zone, leaving the play's lane for the posts' centre (local z = -zNear at
           depth 0); a miss ends in a red X, a doink adds the carom off the upright. */
        function fg(fp) {
          function fv(q) { return new V3(q.f - 50, Y + q.h, -zNear * q.b + q.zo); }
          var tipV = null, cPt = null;
          fp.pieces.forEach(function (pts, pi) {
            var cvF = new THREE.CatmullRomCurve3(pts.map(fv)), last = pi === fp.pieces.length - 1;
            tipV = cvF.getPointAt(1); if (pi === 0 && fp.contact) cPt = tipV.clone();
            /* The path stops short of the arrowhead / X so neither is buried in the tube. */
            var gap = !last ? 0 : fp.end === "cone" ? CONE * 0.9 : 1.2;
            if (gap && cvF.getLength() > gap * 1.6) {
              var u0 = 1 - gap / cvF.getLength(), cut = [];
              for (var q = 0; q <= 30; q++) cut.push(cvF.getPointAt(u0 * q / 30));
              tube(new THREE.CatmullRomCurve3(cut), m);
              if (fp.end === "cone") cone(tipV, tipV.clone().sub(cvF.getPointAt(u0)), m);
            } else tube(cvF, m);
          });
          if (fp.end === "cross") {
            /* A larger red X with a white outline, so it shows on any end-zone colour. */
            var xr = mat(K.COL.red), xw = mat(K.COL.white), xg = new THREE.Group(); mats.push(xr, xw);
            [Math.PI / 4, -Math.PI / 4].forEach(function (a) {
              var bw = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.95, 0.3), xw); bw.rotation.z = a; xg.add(bw);
              var br = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 0.5), xr); br.rotation.z = a; br.position.z = 0.25; xg.add(br);
            });
            xg.position.copy(tipV).setY(Math.max(tipV.y, Y + 0.9)); grp.add(xg); parts.push({ kind: "end", mesh: xg, len: 1, from: tipV.clone(), to: tipV.clone() });
          }
          end = tipV.clone(); tapEnd = new V3(wx(fp.pieces[0][fp.pieces[0].length - 1].f), Y, z);   /* tap target stays on the lane */
          if (fp.chip) chipPt = fv(fp.chip);
          if (fp.contact && fp.pieces.length > 1) { contact = cPt; split = parts[0].len / (parts.reduce(function (s2, p2) { return s2 + p2.len; }, 0) || 1); }
        }
        /* The plan's pieces as meshes; returns the curve of an incomplete pass's dotted arc, if any. */
        function draw(pieces, matFor) {
          var dotted = null;
          pieces.forEach(function (p) {
            if (p.kind === "fg") { fg(p.path); return; }
            var mm = matFor(p.col);
            if (p.kind === "line") tube(new THREE.LineCurve3(V(p.a), V(p.b)), mm);
            else if (p.kind === "arc") tube(arcCurve(V(p.a), V(p.b), p), mm);
            else if (p.kind === "dots") { dotted = arcCurve(V(p.a), V(p.b), p); dots(dotted, Math.max(4, Math.round(dotted.getLength() / 1.7)), RAD * 0.9, mm); }
            else if (p.kind === "hop") {
              var Lp = V(p.a), hb = V(p.b), hop = new THREE.QuadraticBezierCurve3(Lp, new V3((Lp.x + hb.x) / 2, Y + HOP_H, z), hb);
              dots(hop, Math.max(3, Math.round(hop.getLength() / 1.5)), RAD * 0.8, mm);
            }
            else if (p.kind === "cone") cone(V(p.at), new V3(p.d, 0, 0), mm);
            else if (p.kind === "cross") cross(V(p.at).setY(Y + p.lift), mm);
          });
          return dotted;
        }
        function lenOf(ps) { return ps.reduce(function (s2, p2) { return s2 + p2.len; }, 0); }
        var dotted = draw(pl.pieces, matOf);
        if (pl.end != null) end = V(pl.end);
        if (pl.intCross != null) intCross = parts[pl.intCross];
        if (pl.split != null) split = lenOf(parts.slice(0, pl.split)) / (lenOf(parts) || 1);
        if (pl.ring) ring(end.clone().setY(Y));
        /* Replay-only pieces, built hidden so the still image never shows them. */
        function hide(ps) { ps.forEach(function (p) { if (p.mesh) p.mesh.visible = false; if (p.list) p.list.forEach(function (b) { b.visible = false; }); }); }
        var solid = null, ghost = null, missX = null;
        if (dotted) {
          /* An incomplete pass flies as a solid arc; it turns dotted only when the ball arrives. */
          var sm = m.clone(); sm.transparent = true;
          var sMesh = new THREE.Mesh(new THREE.TubeGeometry(dotted, SEG, RAD, RADS, false), sm);
          sMesh.castShadow = true; sMesh.visible = false; grp.add(sMesh); solid = { mesh: sMesh, mat: sm };
        }
        if (pl.ghost) {
          /* Penalty: the snap that happened before the flag, drawn first, then the walk-off. Its own
             see-through materials (ghost colour, red X, the return's colour). */
          var keepP = parts, gby = {}, gmats = [];
          function gmatOf(hex) {
            if (!Object.prototype.hasOwnProperty.call(gby, hex)) { var gm = mat(hex); gm.transparent = true; gby[hex] = gm; gmats.push(gm); }
            return gby[hex];
          }
          var g0 = gmatOf(row.ghostColor || K.COL.ghost);
          parts = [];
          var ga = draw(pl.ghost.pieces, gmatOf);
          ghost = { parts: parts, A: A, mat: g0, mats: gmats, inc: pl.ghost.inc, end: V(pl.ghost.end) };
          /* A ghost never casts a shadow (an erased play must leave nothing on the turf). */
          parts.forEach(function (p) { if (p.mesh) p.mesh.traverse(function (o) { o.castShadow = false; }); if (p.list) p.list.forEach(function (b) { b.castShadow = false; }); });
          if (ga) {
            var gsm = g0.clone(), gs = new THREE.Mesh(new THREE.TubeGeometry(ga, SEG, RAD, RADS, false), gsm);
            gs.visible = false; grp.add(gs); ghost.solid = { mesh: gs, mat: gsm };
          }
          hide(parts); parts = keepP;
        }
        if (pl.missX) {
          var xm = mat(K.COL.red); missX = new THREE.Group();
          [Math.PI / 4, -Math.PI / 4].forEach(function (a) { var b = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 0.45), xm); b.rotation.z = a; missX.add(b); });
          missX.position.copy(V(pl.missX.at)).setY(Y + pl.missX.lift); missX.visible = false; grp.add(missX);
        }
        rows.push({ grp: grp, parts: parts, z: z, A: A, end: end, mat: m, mats: mats, split: split, contact: contact, chipPt: chipPt, tapEnd: tapEnd, intCross: intCross, solid: solid, ghost: ghost, missX: missX, label: row.label ? { p: end.clone().setY(Y), z: z, dir: end.x > A.x ? 1 : end.x < A.x ? -1 : (row.dir || 1), text: row.label } : null, at: end.clone().setY(Y + 1.6) });
      });
      /* Drive start: a stripe across the field and a flag in the offense's colour on the near side.
         After a touchback, a dashed line runs from the end zone to the start line. */
      var startAt = null;
      if (spec.start && spec.start.f != null) {
        var sx = wx(spec.start.f), scol = lin(spec.start.color || K.COL.white);
        var stripe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, FIELD_W), new THREE.MeshBasicMaterial({ color: scol }));
        stripe.position.set(sx, 0.035, 0); addOwn(stripe);
        /* Label sits at the near end of the stripe; no flag. */
        startAt = new V3(sx, 0.2, FIELD_W / 2 - 0.5);
        var tb = spec.start.tb;
        if (tb && tb.row != null && rows[tb.row]) {
          var tbg = rows[tb.row].grp, fx = wx(tb.from), dir = sx >= fx ? 1 : -1, len = Math.abs(sx - fx), dash = 1.4, gap = 1;
          var dm = new THREE.MeshBasicMaterial({ color: lin(0xffffff), transparent: true, opacity: 0.9 });
          for (var dd = 0; dd + dash <= len; dd += dash + gap) {
            var piece = new THREE.Mesh(new THREE.BoxGeometry(dash, 0.06, 0.35), dm);
            piece.position.set(fx + dir * (dd + dash / 2), 0.06, 0); tbg.add(piece);
          }
        }
      }
      /* Show a fraction (0..1) of one play, revealed along its path. */
      function reveal(r, frac) {
        var total = r.parts.reduce(function (s, p) { return s + p.len; }, 0) || 1, done = frac * total;
        r.parts.forEach(function (p) {
          var f = Math.max(0, Math.min(1, done / p.len)); done -= p.len;
          if (p.kind === "tube") {
            p.mesh.visible = f > 0;
            p.mesh.geometry.setDrawRange(0, Math.round(f * SEG) * RADS * 6);
          } else if (p.kind === "dots") {
            var k = Math.round(f * p.list.length);
            p.list.forEach(function (b, j) { b.visible = j < k; });
          } else p.mesh.visible = f >= 0.999;   /* tolerance: float sums can leave the last piece at 0.99999 */
        });
      }
      /* Where the tip of a play is at a fraction of its path (replay ball). */
      function tipAt(r, frac) {
        var total = r.parts.reduce(function (s, p) { return s + p.len; }, 0) || 1, done = frac * total, last = r.A;
        for (var k = 0; k < r.parts.length; k++) {
          var p = r.parts[k], f = done / p.len;
          if (f <= 1 || k === r.parts.length - 1) {
            f = Math.max(0, Math.min(1, f));
            if (p.curve) return p.curve.getPointAt(f);
            return p.from.clone().lerp(p.to, f);
          }
          done -= p.len; last = p.curve ? p.curve.getPointAt(1) : p.to;
        }
        return last.clone();
      }
      /* Long drives: a hint of ground behind the far sideline so plays slid past it still read; only as
         far back as plays can go (cap), fading out toward the far end. */
      var depthBack = Math.max(4, (-FIELD_W / 2) - (zNear - (cap + 1) * STEP));
      var back = new THREE.Mesh(new THREE.PlaneGeometry(400, depthBack), new THREE.MeshBasicMaterial({ map: texOf(backDrawing()), transparent: true, depthWrite: false }));
      back.rotation.x = -Math.PI / 2; back.position.set(0, -0.03, -FIELD_W / 2 - depthBack / 2); addOwn(back);
      return {
        cap: cap, shake: st.shake,
        hurtFrame: st.hurtFrame,
        scene: scene, cam: cam, rows: rows, reveal: reveal, tipAt: tipAt, ball: st.ball, ltgM: st.ltgM, wx: wx, setLines: st.setLines, startAt: startAt, startLabel: spec.start && spec.start.label,
        laneGap: STEP,
        /* Put play k on its lane (depth 0 = nearest) with its visibility (from K.laneState). */
        place: function (k, depth, alpha) {
          var r = rows[k]; r.z = zNear - depth * STEP; r.alpha = alpha;
          r.grp.position.z = r.z; r.grp.visible = alpha > 0; return alpha;
        },
        /* A play's local point (built at z = 0) where it is now. */
        world: function (k, v) { return v.clone().setZ(v.z + rows[k].z); },
        labelOf: function (k) {
          var r = rows[k], l = r.label; if (!l || !(r.alpha > 0)) return null;
          return { p: l.p.clone().setZ(r.z), z: r.z, dir: l.dir, text: l.text, a: r.alpha };
        },
        /* For the shared overlay: world point -> screen, and a label's point one lane nearer. */
        scr: function (p, W2, H2) { return scr(cam, p, W2, H2); },
        laneShift: function (l) { return l.p.clone().setZ(l.z + STEP); }
      };
    }
  }
  function scr(cam, p, W, H) { var v = p.clone().project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }

  /* The still pictures' stage, made once for the shared renderer. */
  var stillStage = null;
  var DIM = 0.85;   /* how far an earlier play fades in a still picture (stepping, a drive in progress) */
  function render(spec) {
    /* A photo that arrives later, or a switch between light and dark, makes a new picture. */
    var key = JSON.stringify(spec) + (window.Players ? "|pf" + window.Players.ver() : "") + (K.dark() ? "|dk" : "|lt");
    if (cache[key]) return cache[key];
    var W = Math.round(spec.width), H = Math.round(spec.height), r = renderer();
    if (isLost(r)) throw new Error("3D context lost");
    r.setPixelRatio(1); r.setSize(W, H, false);
    if (!stillStage) stillStage = makeStage(r.capabilities.getMaxAnisotropy());
    var B = build(spec, W, H, null, stillStage), out;
    try {
      K.placeAll(spec, B, B.rows.length - 1, 1);
      B.rows.forEach(function (row) {
        B.reveal(row, 1);
        if (row.alpha > 0 && row.alpha < 1) row.mats.forEach(function (m) { m.transparent = true; m.opacity = row.alpha; m.needsUpdate = true; });
      });
      /* Offsetting fouls: only the ghost of the snap is drawn (faint). */
      B.rows.forEach(function (row, k) {
        if (!row.ghost || !spec.rows[k].ghostOnly || !(row.alpha > 0)) return;
        B.reveal(row.ghost, 1); if (row.ghost.solid) row.ghost.solid.mesh.visible = false;
        row.ghost.mats.forEach(function (m) { m.transparent = true; m.opacity = 0.4 * row.alpha; m.needsUpdate = true; });
      });
      /* Drive in progress: earlier plays stay dimmed exactly as the animation leaves them.
         spec.focus: one play picked by tapping its lane; every other play is dimmed.
         Either way a lane keeps its fade (row.alpha), like the replay and the flat chart. */
      var hasFocus = spec.focus != null && spec.focus >= 0;
      if (spec.dimFrom > 0 || hasFocus) {
        var grey = new THREE.Color(0x8d968f).convertSRGBToLinear(), dim = DIM;
        B.rows.forEach(function (row, k) {
          if (hasFocus ? K.inFocus(spec, k) : k >= spec.dimFrom) return;
          row.mats.concat(row.ghost ? row.ghost.mats : []).forEach(function (m) {
            m.transparent = true; m.opacity = (hasFocus ? 0.3 : 1 - 0.5 * dim) * (row.ghost && row.ghost.mats.indexOf(m) >= 0 ? 0.4 : 1) * row.alpha;
            m.color.lerp(grey, (hasFocus ? 0.6 : 0.35) * dim); m.emissive.multiplyScalar(1 - 0.6 * dim); m.needsUpdate = true;
          });
        });
      }
      B.setLines(spec.ltg);
      r.render(B.scene, B.cam);
      /* A context lost during the draw leaves a black picture: never keep or show it. */
      if (isLost(r)) throw new Error("3D context lost");
      out = cvs(W, H);
      var o = out.getContext("2d");
      o.drawImage(r.domElement, 0, 0);
      drawOverlay(o, W, H, B, B.rows.map(function (x, k) { return B.labelOf(k); }).filter(Boolean), spec.callout, null);
    } finally { B.dispose(); }
    var url = out.toDataURL("image/jpeg", 0.9);
    if (!K.fontsReady()) return url;   /* drawn in a fallback font: not kept, redrawn when the fonts arrive */
    var keys = Object.keys(cache); if (keys.length > 20) delete cache[keys[0]];
    cache[key] = url;
    return url;
  }

  /* Where each play sits on screen in the still image (pixels of spec.width x spec.height),
     so a tap can be matched to a lane. Needs only the camera and where each play starts and
     ends (from the plan), not a scene. */
  function hits(spec) {
    var W = Math.round(spec.width), H = Math.round(spec.height), cam = camera(spec, W, H), cap = capOf(cam, W, H), nR = spec.rows.length;
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    return spec.rows.map(function (row, k) {
      var ls = K.laneState(spec, k, nR - 1, 1, cap);
      if (!(ls.alpha > 0)) return null;
      var pl = K.drawPlan(row), z = zNear - ls.depth * STEP, e;
      if (pl.end != null) e = new V3(pl.end - 50, Y, z);
      else { var fp = pl.pieces[0].path, p0 = fp.pieces[0]; e = new V3(wx(p0[p0.length - 1].f), Y, z); }   /* a field goal: the tap target stays on the lane */
      return { k: k, a: scr(cam, new V3(wx(row.fs), Y, z), W, H), b: scr(cam, e, W, H) };
    });
  }

  /* ---------- Replay ----------
     The whole replay is a timeline built up front; renderAt(t) draws the state at time t, so
     it can run off requestAnimationFrame or a virtual clock (opts.clock) for frame capture.
     Beats per play: pre-snap (situation only, ball spotted, line to gain glides) -> snap
     (info box shows who/what but not the result) -> flight (ball rides the arrow tip; passes
     hang, runs burst then decelerate) -> result (full text, yardage chip pops) -> hold. */
  /* Timeline, easing, chips and the overlay live in drivecore.js (shared with the flat chart). */
  function replay(holder, spec, opts) {
    opts = opts || {};
    var W = Math.round(spec.width), H = Math.round(spec.height), u = W / 360;
    var box = K.replayBox(holder, W, H, 2), gl = box.canvases[0], ov = box.canvases[1];
    var r = setupRenderer(new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: !!opts.clock }));
    r.setPixelRatio(1); r.setSize(W, H, false);
    var B = build(spec, W, H, r.capabilities.getMaxAnisotropy()), o = ov.getContext("2d");
    var linger = Math.max(0, opts.linger != null ? +opts.linger : 1) * 1000;
    var P = plan(spec, B, linger), segs = P.segs, doink = K.doinkWatch(segs, opts);
    var grey = new THREE.Color(0x8d968f).convertSRGBToLinear();
    B.rows.forEach(function (row) {
      B.reveal(row, 0);
      row.mats.concat(row.ghost ? row.ghost.mats : [], row.ghost && row.ghost.solid ? [row.ghost.solid.mat] : [], row.solid ? [row.solid.mat] : []).forEach(function (m) { m.userData.base = m.color.clone(); m.userData.baseE = m.emissive.clone(); m.transparent = true; m.needsUpdate = true; });
    });
    /* Scoring end zones get a brief tint in the team colour (replay only). */
    var tints = [-55, 55].map(function (x) {
      var mm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
      var pl = new THREE.Mesh(new THREE.PlaneGeometry(10, FIELD_W), mm);
      pl.rotation.x = -Math.PI / 2; pl.position.set(x, 0.06, 0); pl.visible = false; B.scene.add(pl); return pl;
    });
    var ltgAt = function (k) { return k >= 0 && spec.rows[k] ? spec.rows[k].ltg : null; };

    var fracOf = K.fracOf;
    function activeAt(t) { return K.activeAt(segs, t); }
    function setDim(m, dim, alpha) {
      m.opacity = (1 - 0.5 * dim) * (alpha == null ? 1 : alpha);
      m.color.copy(m.userData.base).lerp(grey, 0.35 * dim);
      m.emissive.copy(m.userData.baseE).multiplyScalar(1 - 0.6 * dim);
    }

    function renderAt(t) {
      var cur = activeAt(t), g = segs[cur], s = spec.rows[cur], outro = t >= P.outro;
      var undim = outro ? EASE.out(ramp(t, P.outro, 400)) : 0;
      doink(t);
      /* Doink: the upright that was hit shakes and flashes (~0.6 s). */
      var sh = 0, shS = 0, shE = 0;
      if (g && g.contact != null && t >= g.contact && !outro) { sh = 1 - ramp(t, g.contact, 650); shE = (s.dir || 1) > 0 ? 1 : -1; shS = (s.dir || 1) * K.fgSide(s) >= 0 ? 1 : -1; }
      B.shake(shE, shS, sh, g && g.contact != null ? t - g.contact : 0);
      segs.forEach(function (sg, k) {
        var row = B.rows[k], f = k < cur ? 1 : k === cur ? fracOf(sg, t) : 0;
        /* Earlier plays slide one lane back as each new play is spotted. */
        var ls = K.laneState(spec, k, cur, K.slideE(segs, cur, t), B.cap), la = B.place(k, ls.depth, ls.alpha);
        if (k > cur) row.grp.visible = false;   /* not played yet */
        B.reveal(row, f);
        var dim = K.dimOf(segs, k, cur, t, undim);
        row.mats.forEach(function (m) { setDim(m, dim, la); });
        /* Arrowheads / X pop in with a slight overshoot; the interception X flashes at the catch. */
        row.parts.forEach(function (p) {
          if (p.kind !== "end") return;
          if (p === row.intCross) {
            var ca = sg.catchAt != null ? sg.catchAt : sg.end;
            p.mesh.scale.setScalar(k === cur ? backOut(ramp(t, ca, 200)) * (1 + 0.6 * (1 - ramp(t, ca + 200, 350))) : 1);
          } else p.mesh.scale.setScalar(k === cur && t >= sg.end ? backOut((t - sg.end) / 240) : 1);
        });
        /* Incomplete: solid arc in flight, dotted + X once the ball arrives (150 ms crossfade). */
        if (row.solid) {
          var dots = row.parts[0];
          if (k === cur && t < sg.end) {
            dots.list.forEach(function (b) { b.visible = false; });
            row.solid.mesh.visible = f > 0; row.solid.mesh.geometry.setDrawRange(0, Math.round(f * SEG) * RADS * 6);
            setDim(row.solid.mat, 0); row.solid.mat.opacity = la;
          } else if (k === cur && t < sg.end + 150) {
            row.solid.mesh.visible = true; row.solid.mesh.geometry.setDrawRange(0, Infinity);
            row.solid.mat.opacity = (1 - (t - sg.end) / 150) * la;
          } else row.solid.mesh.visible = false;
        }
        /* Penalty: the underlying snap draws first, then fades back behind the walk-off. */
        if (row.ghost) {
          var gf = k === cur ? fracOf(sg, t, "g") : k < cur ? 1 : 0;
          B.reveal(row.ghost, gf);
          /* P3: the erased play goes away as the walk-off is drawn; offsetting fouls keep a faint ghost. */
          var gOnly = !!spec.rows[k].ghostOnly, floor = gOnly ? 0.4 : 0;
          var fade = k < cur || t >= sg.walkAt ? floor + (1 - floor) * (1 - ramp(t, sg.walkAt, 250)) : 1;
          row.ghost.mats.forEach(function (gm) { setDim(gm, dim, fade * (gOnly ? 1 : 1 - undim) * la); });
          if (!(fade > 0.002)) row.ghost.parts.forEach(function (p) { if (p.mesh) p.mesh.visible = false; if (p.list) p.list.forEach(function (b) { b.visible = false; }); });
          row.ghost.parts.forEach(function (p) { if (p.kind === "end") p.mesh.scale.setScalar(k === cur && t >= sg.ghostEnd ? backOut((t - sg.ghostEnd) / 240) : 1); });
          var gso = row.ghost.solid;
          if (gso) {   /* same rule as any incomplete: solid in flight, dotted once it lands */
            if (k === cur && t < sg.ghostEnd) {
              row.ghost.parts[0].list.forEach(function (b) { b.visible = false; });
              gso.mesh.visible = gf > 0; gso.mesh.geometry.setDrawRange(0, Math.round(gf * SEG) * RADS * 6); setDim(gso.mat, 0, la);
            } else if (k === cur && t < sg.ghostEnd + 150) {
              gso.mesh.visible = true; gso.mesh.geometry.setDrawRange(0, Infinity); setDim(gso.mat, 0, (1 - (t - sg.ghostEnd) / 150) * la);
            } else gso.mesh.visible = false;
          }
        }
        if (row.missX) { row.missX.visible = la > 0.5 && (k < cur || (k === cur && t >= sg.end)); row.missX.scale.setScalar(k === cur ? backOut(ramp(t, sg.end, 240)) : 1); }
      });
      /* Line to gain glides to the new spot during the pre-snap beat. */
      var L = B.ltgM;
      if (outro) { B.setLines(spec.ltg); }
      else if (g) {
        var to = ltgAt(cur), from = g.cont ? to : ltgAt(cur - 1);
        if (to == null) L.visible = false;
        else {
          L.visible = true;
          var e = from == null ? 1 : EASE.out(ramp(t, g.t0, 320));
          L.position.x = B.wx(from == null ? to : from + (to - from) * e);
        }
      }
      /* Ball: spotted at the start, rides the tip of the arrow, rests where the play ended. */
      var ball = B.ball, row = B.rows[cur];
      ball.visible = false;
      if (g && !outro) {
        ball.visible = true; ball.rotation.set(0.55, 0, 0.18); ball.userData.spin.rotation.set(0, 0, 0);
        var lift = 0.35, sc = 1, pos, isWorld = false;
        if (t < g.snap) {
          /* Hop from where the last play ended (that play is sliding back) to the new spot on the near lane. */
          var prev = cur > 0 ? B.world(cur - 1, B.rows[cur - 1].end) : null, m = cur === 0 || g.cont ? 1 : EASE.out(ramp(t, g.t0, 260));
          pos = prev && !g.cont ? prev.clone().lerp(B.world(cur, row.A), m) : B.world(cur, row.A); isWorld = true;
          if (prev && !g.cont) pos.y += Math.sin(Math.PI * m) * 1.2;
          if (cur === 0) sc *= backOut(ramp(t, g.t0 + 150, 300));
        } else if (row.ghost && t < g.walkAt) {
          if (t < g.ghostEnd) { pos = B.tipAt(row.ghost, fracOf(g, t, "g")); ball.userData.spin.rotation.x = row.ghost.inc || s.prePlay.type === "air" ? (t - g.snap) / 40 : 0; }
          else {
            /* Flag: the ball goes back to the spot of the foul. */
            var bk = EASE.out(ramp(t, g.ghostEnd + 80, 260));
            pos = row.ghost.end.clone().lerp(row.A, bk); pos.y += Math.sin(Math.PI * bk) * 1.2;
          }
        } else {
          var fr = fracOf(g, t);
          pos = g.type === "dot" ? row.A.clone() : B.tipAt(row, fr);
          if (g.type === "dot" && t >= g.end) pos.x += Math.sin((t - g.end) / 22) * 0.35 * (1 - ramp(t, g.end, 260));
          if (g.kind === "pen" && !row.ghost && t < g.phases[0].a + g.phases[0].d) pos = row.A.clone();
          var flying = t < g.end && (g.type === "air" || g.type === "inc" || g.type === "kick" || g.kind === "fg") && (g.catchAt == null || t < g.catchAt);
          if (flying) ball.userData.spin.rotation.x = (t - g.snap) / 40;
          if (g.kind === "inc" && t >= g.end) { sc *= 1 - ramp(t, g.end, 260); pos.y -= 0.6 * ramp(t, g.end, 260); }
          if ((s.type === "fg" || s.blocked) && t >= g.end) sc *= 1 - ramp(t, g.end + 120, 280);   /* a kick's ball doesn't rest in the air */
        }
        if (!isWorld) pos = B.world(cur, pos);
        ball.position.copy(pos).setY(pos.y + lift);
        /* Never smaller than ~6 px on a 360 px wide chart. */
        var dist = B.cam.position.distanceTo(ball.position), ppu = H / (2 * Math.tan(B.cam.fov * Math.PI / 360) * dist);
        var base = Math.max(0.6, 6 * u / (3 * ppu));
        ball.scale.setScalar(Math.max(0.0001, base * sc));
        if (sc < 0.01 || (g.type === "none" && !row.ghost)) ball.visible = false;
      }
      /* Injury scene (live only): during the hold after the play, at the spot where it ended. */
      var hr = g && !outro && g.hurt && s.hurt ? B.rows[cur] : null;
      B.hurtFrame(hr ? t - g.hurtAt : null, hr ? B.world(cur, (hr.end || hr.A).clone().setY(0)) : null, hr && s.hurt.bg);
      /* End-zone tint on a touchdown / good field goal: ~25 %, ~300 ms. */
      tints.forEach(function (pl) { pl.visible = false; });
      if (g && !outro && (g.kind === "td" || (g.kind === "fg" && !g.miss)) && t >= g.end) {
        var side = s.fe >= 50 ? 1 : 0, env = ramp(t, g.end, 80) * (1 - ramp(t, g.end + 300, 160));
        if (env > 0) { var pl = tints[side]; pl.visible = true; pl.material.color.set(s.scoreColor || s.color).convertSRGBToLinear(); pl.material.opacity = 0.25 * env; }
      }
      r.render(B.scene, B.cam);
      drawState(t, cur, g, s, outro);
    }

    function drawState(t, cur, g, s, outro) {
      o.clearRect(0, 0, W, H);
      var st = K.overlayState(t, cur, g, s, outro, segs, spec,
        function (k) { return B.labelOf(k); },
        function (k, sg) { var e = B.rows[k]; return B.world(k, e.chipPt ? e.chipPt : (sg.type === "dot" ? e.A : e.end).clone().setY(1.4)); });
      /* Doink: a starburst where the ball hit the upright. */
      if (g && g.contact != null && B.rows[cur].contact && !outro) { var cp = B.scr(B.world(cur, B.rows[cur].contact), W, H), bm = 24 * u; K.drawBurst(o, clamp(cp[0], bm, W - bm), cp[1], u, ramp(t, g.contact, 360)); }
      drawOverlay(o, W, H, B, st.labels, st.co, null, st.fx);
    }

    return K.runReplay(P, segs, opts, renderAt, function () {
      B.dispose(); r.dispose(); if (r.forceContextLoss) r.forceContextLoss();
      box.remove();
    });
  }

  window.Chart3D = { render: render, replay: replay, hits: hits, onReady: null };
})();
