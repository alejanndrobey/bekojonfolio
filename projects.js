/* ---------- Projects ----------
   576 real 3D blocks. They spell PROJECTS, fly together into a wall that shows a design,
   turn over in a wave when the slot changes, and blast open on the last slot to show the website. */
(() => {
  const WORKS = [
    'Heavy hitter', 'Three on my tail', 'Golden sword', 'Right behind you',
    'Storm on the summit', 'Two against one', 'From $0M to $100M', 'Surrounded',
  ];
  const SITE = WORKS.length, SLOTS = SITE + 1;
  const GX = 32, GY = 18, COUNT = GX * GY;

  const works = document.querySelector('.works');
  const pin = works.querySelector('.pin'), wall = pin.querySelector('.wall'), view = pin.querySelector('.blocks');
  const flat = wall.querySelector('.flat'), site = wall.querySelector('.site'), screen = site.querySelector('.screen');
  const title = pin.querySelector('.item h3'), sub = pin.querySelector('.item p'), links = pin.querySelector('.site-links');
  const bar = pin.querySelector('.hotbar'), pick = bar.querySelector('.pick'), slots = [...bar.querySelectorAll('button')];
  const touch = matchMedia('(hover: none)').matches;
  const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));

  /* ----- Which slot is chosen: scrolling moves through them, like a hotbar ----- */
  let index = -1, formed = false, formTimer = 0, moved = false;
  const run = () => (works.offsetHeight - pin.offsetHeight) / SLOTS;
  const pinned = () => { const r = works.getBoundingClientRect(); return r.top <= 2 && r.bottom >= innerHeight - 2; };

  function choose(i) {
    if (i === index) return;
    if (index >= 0) moved = true;
    index = i;
    slots.forEach((s, n) => n === i ? s.setAttribute('aria-current', 'true') : s.removeAttribute('aria-current'));
    movePick();
    if (i === SITE) {
      title.textContent = 'UzTiers';
      sub.textContent = 'Minecraft tier ranking, live at uztiers.com';
    } else {
      title.textContent = WORKS[i];
      sub.textContent = moved ? 'Thumbnail design' : touch ? 'Scroll or tap the wall' : 'Scroll, press 1 to 9, or click the wall';
      flat.src = `assets/work/${i + 1}.webp`;
      flat.alt = `${WORKS[i]}, thumbnail design`;
    }
    for (const e of [title, sub]) { e.style.animation = 'none'; e.offsetWidth; e.style.animation = ''; }
    links.hidden = i !== SITE;
    site.inert = i !== SITE;
    if (i !== SITE) stopLive();
    pin.classList.toggle('reveal-site', i === SITE);
  }
  function movePick() {
    const s = slots[Math.max(0, index)];
    pick.style.width = `${s.offsetWidth}px`; pick.style.height = `${s.offsetHeight}px`;
    pick.style.transform = `translate(${s.offsetLeft}px, ${s.offsetTop}px)`;
  }
  const goTo = i => {
    formed = true;
    scrollTo({ top: works.getBoundingClientRect().top + scrollY + run() * (i + 0.4), behavior: 'instant' });
    follow();
  };
  function follow() {
    const top = works.getBoundingClientRect().top;
    choose(clamp(Math.floor(-top / run()), 0, SITE));
    if (top > innerHeight * 0.7) { formed = false; clearTimeout(formTimer); formTimer = 0; }
    else if (index > 0 || -top > run() * 0.45) formed = true;
    else if (top <= 2 && !formed && !formTimer) formTimer = setTimeout(() => { formed = true; }, 2100);
    if (!drawing && near) wake();
  }
  slots.forEach((s, i) => s.addEventListener('click', () => { origin = null; goTo(i); }));
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || document.activeElement?.matches('input, textarea') || !pinned()) return;
    const n = +e.key;
    if (n >= 1 && n <= SLOTS) goTo(n - 1);
  });

  /* ----- The live website inside the window ----- */
  const live = links.querySelector('button');
  function stopLive() {
    if (!site.classList.contains('live')) return;
    site.classList.remove('live');
    screen.querySelector('iframe').remove();
    live.textContent = 'Try it here';
  }
  function fitLive() {
    const f = screen.querySelector('iframe');
    if (!f) return;
    const w = Math.max(screen.clientWidth, Math.min(1180, screen.clientWidth * 1.5)), k = screen.clientWidth / w;
    f.style.width = `${w}px`; f.style.height = `${screen.clientHeight / k}px`; f.style.transform = `scale(${k})`;
  }
  live.addEventListener('click', () => {
    if (site.classList.contains('live')) return stopLive();
    const f = document.createElement('iframe');
    f.title = 'UzTiers, live website';
    f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    f.src = 'https://www.uztiers.com/';
    screen.append(f);
    site.classList.add('live');
    live.textContent = 'Stop';
    fitLive();
  });

  /* ----- Pointer ----- */
  const mouse = { x: 0, y: 0, on: 0, to: 0 }, tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  let origin = null, spot = null;
  const local = e => { const r = wall.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: r.top + r.height / 2 - e.clientY }; };
  pin.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    tilt.ty = (e.clientX / innerWidth - 0.5) * 0.3;
    tilt.tx = (e.clientY / innerHeight - 0.5) * 0.2;
  }, { passive: true });
  wall.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    spot = local(e);
    if (!mouse.to && mouse.on < 0.05) { mouse.x = spot.x; mouse.y = spot.y; }
    mouse.to = 1;
  }, { passive: true });
  wall.addEventListener('pointerleave', () => { mouse.to = 0; spot = null; });
  wall.addEventListener('click', e => { if (index < SITE) { origin = local(e); goTo(index + 1); } });

  /* ----- WebGL ----- */
  const gl = still ? null : view.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  let drawing = 0, near = false, prog, U = {}, tex = [], loading = false;
  const giveUp = () => { pin.classList.add('flat-only'); near = false; prog = null; };

  const VERT = `#version 300 es
  precision highp float;
  in vec3 aPos, aNor; in vec2 aUv; in float aFront;
  in vec2 iCell; in vec3 iWord; in vec4 iRnd; in vec3 iAxis;
  uniform vec3 uView; uniform vec4 uWall; uniform vec2 uGrid, uOrigin, uTilt; uniform vec3 uMouse;
  uniform float uT, uDir, uWord, uGather, uOpen, uTime, uWordS;
  out vec2 vUv; out float vFront, vK, vBump, vDust, vX, vDeep; out vec3 vNor;
  const float PI = 3.14159265;
  vec3 rot(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
  float ease(float t) { t = clamp(t, 0., 1.); return t * t * t * (t * (t * 6. - 15.) + 10.); }
  void main() {
    float s = uWall.z / uGrid.x;
    vec3 P = vec3((iCell.x + .5 - uGrid.x * .5) * s, (uGrid.y * .5 - iCell.y - .5) * s, -s * .5);
    float diag = length(uWall.zw);

    // turning over to the next design
    float p = ease((uT - distance(P.xy, uOrigin) / diag * .5 - iRnd.x * .12) / .36);
    float bump = sin(PI * p);
    vec3 axis = vec3(1., 0., 0.); float way = uDir;
    if (iRnd.y > .72) { axis = vec3(0., 1., 0.); way = iRnd.z > .5 ? 1. : -1.; }
    vec3 v = rot(aPos, axis, way * p * PI * .5), n = rot(aNor, axis, way * p * PI * .5);
    float lift = bump * s * (1.4 + 2.4 * iRnd.z), size = s * (1. - .34 * bump);

    // blocks rise under the pointer
    float d = distance(P.xy, uMouse.xy) / (s * 2.1), up = exp(-d * d * .5) * uMouse.z;
    lift += up * s * 1.2; size *= 1. - up * .09;

    // cloud -> word -> wall
    float a = ease((uGather - iRnd.x * .35) / .65), k = ease((uWord - iRnd.w * .42) / .58);
    vec3 cloud = vec3((iRnd.x - .5) * uView.x * 1.7, (iRnd.z - .5) * uView.y * 1.7, mix(-900., 500., iRnd.y));
    vec3 dust = vec3((iRnd.y - .5) * uView.x * .95, (iRnd.w - .5) * uView.y * .8 + sin(uTime * .8 + iRnd.x * 6.3) * 9., mix(-420., 160., iRnd.z));
    vec3 word = mix(dust, vec3(iWord.xy * uWordS, 0.), iWord.z);
    float arc = sin(PI * k);
    vec3 at = mix(mix(cloud, word, a), P + vec3(0., 0., lift), k);
    at += vec3((iAxis.xy) * 190., 160. + 420. * iRnd.y) * arc;
    size = mix(uWordS * mix(.75, .93, iWord.z) * mix(.3, 1., a), size, k);
    vec3 ax = normalize(iAxis + vec3(.001));
    float spin = (1. - a) * 5. + k * PI * 2. * (iRnd.z > .5 ? 1. : -1.) + (1. - iWord.z) * (1. - k) * (uTime * .4 + iRnd.x * 6.);

    // blast open; a few blocks stay and float around the window
    float b = ease((uOpen - length(P.xy) / diag * .6 - iRnd.x * .12) / .58), keep = step(.9, iRnd.w);
    float ang = mix(-.35, PI + .35, iRnd.y);
    vec2 ring = uWall.zw * .5 + vec2(52., 30.) + vec2(90., 22.) * iRnd.z;
    vec2 edge = sign(vec2(cos(ang), sin(ang))) * sqrt(abs(vec2(cos(ang), sin(ang))));   // follows the window's corners
    vec3 stay = vec3(edge.x * ring.x, edge.y * ring.y + sin(uTime * .9 + iRnd.x * 6.3) * 9., mix(-90., 50., iRnd.x));
    vec3 away = vec3(P.xy * (1.7 + 2. * iRnd.y) - vec2(0., 260. * b), 420. + 800. * iRnd.z);
    at = mix(at, mix(away, stay, keep), b);
    size *= mix(1. - smoothstep(.55, 1., b), mix(1., .55 + .7 * iRnd.y, b), keep);
    spin += b * (3.5 + keep * uTime * .4);

    v = rot(v, ax, spin); n = rot(n, ax, spin);
    vec3 q = at + v * size;
    vec3 X = vec3(1., 0., 0.), Y = vec3(0., 1., 0.);
    q = rot(rot(q, X, uTilt.x), Y, uTilt.y); n = rot(rot(n, X, uTilt.x), Y, uTilt.y);
    q.xy += uWall.xy;

    float D = uView.z, w = D - q.z, nearZ = 20., farZ = D + 3000.;
    gl_Position = vec4(q.x * 2. * D / uView.x, q.y * 2. * D / uView.y, (farZ + nearZ) / (farZ - nearZ) * w - 2. * farZ * nearZ / (farZ - nearZ), w);
    vUv = vec2((iCell.x + aUv.x) / uGrid.x, (iCell.y + 1. - aUv.y) / uGrid.y);
    vFront = aFront; vK = k; vBump = bump * k + b * (1. - b) * 2.; vDust = 1. - iWord.z; vX = q.x / uView.x; vDeep = clamp(1. + q.z / 900., .25, 1.); vNor = n;
  }`;
  const FRAG = `#version 300 es
  precision highp float;
  in vec2 vUv; in float vFront, vK, vBump, vDust, vX, vDeep; in vec3 vNor;
  uniform sampler2D uA, uB; uniform float uTime;
  out vec4 color;
  const vec3 BLUE = vec3(0., .275, .871), AMBER = vec3(1., .69, 0.), WHITE = vec3(.863, .91, .914);
  void main() {
    vec3 a = texture(uA, vUv).rgb, b = texture(uB, vUv).rgb;
    float face = smoothstep(0., .9, vNor.z);
    vec3 art = (vFront > .5 ? a : b) * mix(.3, 1., face) + BLUE * .4 * (1. - face) + AMBER * vBump * .2;
    float sweep = smoothstep(.1, 0., abs(vX - (mod(uTime * .42, 2.2) - 1.1) - vNor.y * .02));
    vec3 paint = mix(BLUE * (.55 + .45 * abs(vNor.y)), mix(WHITE, AMBER, sweep), smoothstep(.35, .9, vNor.z));
    paint = mix(paint, mix(BLUE, AMBER, step(.5, fract(vUv.x * 16. + vUv.y * 4.5))) * (.45 + .55 * face), vDust);
    color = vec4(mix(paint, art, smoothstep(.15, .75, vK)) * mix(vDeep, 1., vK), 1.);
  }`;

  const GLYPHS = {                       // 5 x 7 letters, one number per row
    P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17], O: [14, 17, 17, 17, 17, 17, 14], J: [7, 2, 2, 2, 2, 18, 12],
    E: [31, 16, 16, 30, 16, 16, 31], C: [14, 17, 16, 16, 16, 17, 14], T: [31, 4, 4, 4, 4, 4, 4], S: [15, 16, 16, 14, 1, 1, 30],
  };
  const WORD_W = 94;                     // word width in blocks: every letter pixel is 2 x 2 blocks

  function build() {
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      return s;
    };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(prog, i); U[name] = gl.getUniformLocation(prog, name);
    }

    // one cube; each side carries the picture the right way up for the moment it turns to the front
    const cube = [];
    const side = (nor, at, uv, front) => [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([i, j]) => {
      const p = at(i / 2, j / 2), [u, v] = uv(...p);
      cube.push(...p, ...nor, u + 0.5, v + 0.5, front);
    });
    side([0, 0, 1], (i, j) => [i, j, 0.5], (x, y) => [x, y], 1);
    side([0, 0, -1], (i, j) => [i, j, -0.5], (x, y) => [x, y], 0);
    side([0, 1, 0], (i, j) => [i, 0.5, j], (x, y, z) => [x, -z], 0);
    side([0, -1, 0], (i, j) => [i, -0.5, j], (x, y, z) => [x, z], 0);
    side([-1, 0, 0], (i, j) => [-0.5, i, j], (x, y, z) => [z, y], 0);
    side([1, 0, 0], (i, j) => [0.5, i, j], (x, y, z) => [-z, y], 0);

    const dots = [];
    [...'PROJECTS'].forEach((ch, n) => GLYPHS[ch].forEach((row, y) => {
      for (let x = 0; x < 5; x++) if (row >> (4 - x) & 1) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]])
        dots.push([(n * 6 + x) * 2 + i - WORD_W / 2 + 0.5, 7 - y * 2 - j - 0.5]);
    }));
    const rnd = seeded(23), order = [...Array(COUNT).keys()];
    for (let i = COUNT - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const each = [];
    for (let i = 0; i < COUNT; i++) {
      const dot = dots[order[i]];
      each.push(i % GX, Math.floor(i / GX), ...(dot ? [...dot, 1] : [0, 0, 0]), rnd(), rnd(), rnd(), rnd(), rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
    }
    const attach = (data, layout, step) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      const stride = layout.reduce((s, [, n]) => s + n, 0) * 4;
      let off = 0;
      for (const [name, n] of layout) {
        const loc = gl.getAttribLocation(prog, name);
        if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(loc, step); }
        off += n * 4;
      }
    };
    attach(cube, [['aPos', 3], ['aNor', 3], ['aUv', 2], ['aFront', 1]], 0);
    attach(each, [['iCell', 2], ['iWord', 3], ['iRnd', 4], ['iAxis', 3]], 1);
    gl.enable(gl.DEPTH_TEST);
    gl.uniform1i(U.uA, 0); gl.uniform1i(U.uB, 1); gl.uniform2f(U.uGrid, GX, GY);
  }

  async function load() {
    if (loading) return;
    loading = true;
    const first = Math.min(Math.max(0, index), SITE - 1);
    const queue = [first, ...WORKS.keys()].filter((n, i, all) => all.indexOf(n) === i);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    for (const i of queue) {
      const img = new Image();
      img.src = `assets/work/${i + 1}.webp`;
      try { await img.decode(); } catch { continue; }
      if (!prog) return;
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, t);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); }
      catch { return giveUp(); }          // opened straight from disk: the browser refuses, so show plain pictures
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      tex[i] = t;
    }
  }

  let vw = 0, vh = 0, box = [0, 0, 1, 1];
  function measure() {
    movePick(); fitLive();
    if (!prog) return;
    vw = view.clientWidth; vh = view.clientHeight;
    const r = Math.min(devicePixelRatio || 1, 2);
    view.width = Math.round(vw * r); view.height = Math.round(vh * r);
    gl.viewport(0, 0, view.width, view.height);
    const w = wall.offsetWidth, h = wall.offsetHeight;
    box = [wall.offsetLeft + w / 2 - vw / 2, vh / 2 - (wall.offsetTop + h / 2), w, h];
  }

  let cur = 0, next = 0, turn = 1, dir = 1, from = [0, 0], word = 0, gather = 0, open = 0, last = 0, clock2 = 0;
  function frame(now) {
    drawing = 0;
    if (!near || !prog) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; clock2 += dt;
    const top = works.getBoundingClientRect().top;
    const ready = formed && tex[Math.min(index, SITE - 1)];

    gather += (clamp(1.12 - top / innerHeight) - gather) * (1 - Math.exp(-dt * 7));
    word = clamp(word + (ready ? dt / 1.9 : -dt / 1.1));
    open = clamp(open + (index === SITE && word === 1 ? dt / 1.6 : -dt / 1.3));
    pin.classList.toggle('formed', word > 0.6);

    const want = Math.min(index, SITE - 1);
    if (turn >= 1 && want !== cur && tex[want]) {
      if (word < 0.05 || open > 0.7) cur = next = want;      // nobody can see the old picture: just swap it
      else if (index !== SITE) {
        next = want; turn = 0; dir = want > cur ? 1 : -1;
        const o = origin || spot;
        from = o ? [o.x, o.y] : [0, -dir * box[3] / 2];
        origin = null;
      }
    }
    if (turn < 1) {
      turn += dt / (next === want ? 1.25 : 0.45);            // hurry when the visitor has already moved on
      if (turn >= 1) { turn = 1; cur = next; }
    }

    const soft = 1 - Math.exp(-dt * 6);
    if (touch) { tilt.ty = Math.sin(clock2 * 0.7) * 0.07; tilt.tx = Math.cos(clock2 * 0.5) * 0.04; }
    tilt.x += (tilt.tx - tilt.x) * soft; tilt.y += (tilt.ty - tilt.y) * soft;
    if (spot) { mouse.x += (spot.x - mouse.x) * soft * 2; mouse.y += (spot.y - mouse.y) * soft * 2; }
    mouse.on += (mouse.to * (index < SITE ? 1 : 0) - mouse.on) * soft;

    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[cur] || null);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[turn < 1 ? next : cur] || null);
    gl.uniform3f(U.uView, vw, vh, vh * 1.6);
    gl.uniform4f(U.uWall, ...box);
    gl.uniform2f(U.uOrigin, ...from); gl.uniform2f(U.uTilt, tilt.x, tilt.y);
    gl.uniform3f(U.uMouse, mouse.x, mouse.y, mouse.on);
    gl.uniform1f(U.uT, turn < 1 ? turn : 0); gl.uniform1f(U.uDir, dir);
    gl.uniform1f(U.uWord, word); gl.uniform1f(U.uGather, gather); gl.uniform1f(U.uOpen, open);
    gl.uniform1f(U.uTime, clock2); gl.uniform1f(U.uWordS, Math.min(vw * 0.88, 1360) / WORD_W);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, COUNT);
    drawing = requestAnimationFrame(frame);
  }
  const wake = () => { if (!drawing && prog) { last = performance.now(); drawing = requestAnimationFrame(frame); } };

  if (gl) {
    try { build(); } catch (err) { console.warn('Projects: blocks are off,', err.message); giveUp(); }
    view.addEventListener('webglcontextlost', giveUp);
  } else giveUp();

  new ResizeObserver(measure).observe(pin);
  new IntersectionObserver(([e]) => {
    if (!prog) return;
    near = e.isIntersecting;
    if (near) { load(); wake(); }
    else stopLive();
  }, { rootMargin: '60% 0px' }).observe(works);
  addEventListener('scroll', follow, { passive: true });
  measure(); follow();
})();
