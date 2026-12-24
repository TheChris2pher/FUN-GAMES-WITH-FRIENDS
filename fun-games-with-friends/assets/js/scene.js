// 3D backdrop: neon grid floor, floating game shapes, star dust.
// Runs on any <canvas class="scene3d">. data-accent sets the main colour, data-lite="1" draws a lighter version.
(function () {
  if (!window.THREE) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = matchMedia('(max-width: 700px)').matches;
  document.querySelectorAll('canvas.scene3d').forEach(function (cv) {
    var r;
    try { r = new THREE.WebGLRenderer({ canvas: cv, antialias: !small, alpha: true, powerPreference: 'high-performance' }); }
    catch (e) { cv.remove(); return; }
    var lite = cv.dataset.lite === '1';
    var accent = new THREE.Color(cv.dataset.accent || '#ff6b9a');
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.3 : 1.75));
    var sc = new THREE.Scene();
    sc.fog = new THREE.Fog(0x07081a, 14, lite ? 45 : 70);
    var cam = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
    cam.position.set(0, 2.4, 10);

    // neon grid floor that scrolls toward the camera
    var grid = new THREE.GridHelper(240, 120, 0x4fe3d6, 0x3a2f8f);
    grid.material.transparent = true; grid.material.opacity = 0.6;
    grid.position.y = -2.6; sc.add(grid);

    // lights
    sc.add(new THREE.AmbientLight(0x6060a0, 0.9));
    var l1 = new THREE.PointLight(accent.getHex(), 2.2, 40); l1.position.set(-6, 5, 6); sc.add(l1);
    var l2 = new THREE.PointLight(0x57e7de, 1.8, 40); l2.position.set(7, 3, 4); sc.add(l2);

    // floating shapes, kept to the sides so they never sit behind the text
    var G = 0xffc94d, C = 0x4fe3d6, P = 0xff6b9a;
    var defs = [
      [new THREE.IcosahedronGeometry(1.0, 0), C, -10.2, 2.8, -2],
      [new THREE.TorusGeometry(0.85, 0.27, 18, 48), P, 10.4, 3.2, -2],
      [new THREE.OctahedronGeometry(0.85, 0), G, -12.5, -0.6, -4],
      [new THREE.BoxGeometry(1.1, 1.1, 1.1), C, 12.2, -0.4, -4],
      [new THREE.TorusKnotGeometry(0.55, 0.18, 90, 12), G, 15.5, 6.5, -10],
      [new THREE.ConeGeometry(0.75, 1.3, 4), P, -15.5, 6.2, -10]
    ];
    if (lite) defs = [defs[1], defs[3], defs[4]];
    // phones: two small shapes in the top corners, above the text
    if (small) defs = [[new THREE.IcosahedronGeometry(0.6, 0), C, -3.2, 9.2, -6], [new THREE.TorusGeometry(0.5, 0.17, 16, 40), P, 3.2, 9.5, -6]];
    var shapes = defs.map(function (d, i) {
      var m = new THREE.Mesh(d[0], new THREE.MeshStandardMaterial({ color: d[1], metalness: 0.35, roughness: 0.25, flatShading: true, emissive: d[1], emissiveIntensity: 0.18 }));
      var e = new THREE.LineSegments(new THREE.EdgesGeometry(d[0]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
      m.add(e); m.position.set(d[2], d[3], d[4]);
      m.userData = { y: d[3], s: 0.4 + i * 0.13, p: i * 1.7, side: Math.sign(d[2]), z: d[4], f: Math.abs(d[2]) > 13 ? 0.9 : (Math.abs(d[2]) > 11 ? 0.84 : 0.76) };
      sc.add(m); return m;
    });

    // star dust
    var n = lite ? 350 : (small ? 500 : 1100), pos = new Float32Array(n * 3);
    for (var k = 0; k < n; k++) { pos[k * 3] = (Math.random() - 0.5) * 90; pos[k * 3 + 1] = Math.random() * 30 - 2; pos[k * 3 + 2] = -Math.random() * 80 + 8; }
    var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var stars = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xcfd6ff, size: small ? 0.09 : 0.07, transparent: true, opacity: 0.85 }));
    sc.add(stars);

    var mx = 0, my = 0;
    window.addEventListener('pointermove', function (e) { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

    function size() {
      var w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
      r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
      if (!small) shapes.forEach(function (m) {
        var u = m.userData, dist = cam.position.z - u.z, half = Math.tan(cam.fov * Math.PI / 360) * dist * cam.aspect;
        m.position.x = u.side * half * u.f;
      });
    }
    size(); window.addEventListener('resize', size);

    var visible = true, last = performance.now(), t = 0;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(cv);
    function frame(now) {
      requestAnimationFrame(frame);
      if (!visible || document.hidden) { last = now; return; }
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!reduce) t += dt;
      grid.position.z = (t * 3.2) % 2;
      shapes.forEach(function (m) {
        var u = m.userData;
        m.rotation.x += dt * u.s * (reduce ? 0 : 0.8); m.rotation.y += dt * u.s * (reduce ? 0 : 1.1);
        m.position.y = u.y + Math.sin(t * 1.1 + u.p) * 0.35;
      });
      stars.rotation.y = t * 0.01;
      var sy = Math.min(1, window.scrollY / Math.max(1, cv.clientHeight));
      cam.position.x += (mx * 2.2 - cam.position.x) * 0.05;
      cam.position.y += (2.4 - my * 1.4 + sy * 1.5 - cam.position.y) * 0.05;
      cam.lookAt(0, 1.4, -6);
      r.render(sc, cam);
    }
    requestAnimationFrame(frame);
    cv.classList.add('on');
  });
})();
