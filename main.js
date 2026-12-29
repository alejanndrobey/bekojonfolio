const root = document.documentElement;
const hero = document.querySelector('.hero');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Words around the figure ---------- */
const TEXT_OPACITY = 0.3;
const WORDS_START = 1600;   // ms after the intro begins
const FONT = '"Playpen Sans", "Comic Neue", cursive';
const RINGS = [
  ['cut', 'split', 'trim', 'ripple delete', 'point', 'in', 'clip', 'sequence', 'track', 'playhead'],
  ['wipe', 'fade', 'warp stabilizer', 'speed ramp', 'transition', 'dissolve', 'dip', 'to black'],
  ['ease in', 'ease out', 'blur', 'transform', 'position', 'scale', 'anchor point', 'keyframe', 'easing', 'linear'],
  ['matte', 'zoom', 'key', 'green screen', 'spill', 'color', 'mask', 'blending mode', 'luma matte', 'alpha'],
  ['balance', 'temperature', 'saturation', 'curves', 'LUT', 'hue', 'luminance', 'exposure', 'contrast', 'highlights'],
  ['deesser', 'sync', 'clap', 'peak', 'audio', 'compressor', 'limiter', 'equalizer', 'reverb', 'gain', 'loudness'],
  ['aspect ratio', 'pixel', 'density', 'scrub', 'render', 'codec', 'bitrate', 'media bin', 'proxy', 'resolution', 'frame rate'],
  ['matte track', 'storyboard', 'thumbnail', 'preset', 'overlay', 'typography', 'composition', 'grid', 'layout', 'vector', 'export'],
];

const canvas = document.querySelector('.swirl');
const ctx = canvas.getContext('2d');
let W, H, cx, cy, dpr, rings = [];

// All letters are drawn once into one sheet, then only moved, scaled and rotated.
const CHARS = [...new Set(RINGS.flat().join('').replace(/ /g, ''))];
const COLS = 8;
let sheet, cell;
function makeSheet(fs) {
  cell = Math.ceil(fs * 2 * dpr);
  sheet = document.createElement('canvas');
  sheet.width = cell * COLS;
  sheet.height = cell * Math.ceil(CHARS.length / COLS);
  const g = sheet.getContext('2d');
  g.font = `500 ${fs * dpr}px ${FONT}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = getComputedStyle(root).getPropertyValue('--cream');
  CHARS.forEach((ch, i) => g.fillText(ch, (i % COLS + .5) * cell, (Math.floor(i / COLS) + .5) * cell));
}

function layout() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;

  const stage = document.querySelector('.stage');
  const figH = stage.offsetHeight;
  cx = W / 2;
  cy = stage.offsetTop + figH / 2;

  const size = Math.max(17, Math.min(38, figH * 0.054));
  const reach = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + size;
  makeSheet(size * 1.3);
  const rnd = seeded(7);                       // same scatter on every visit and resize
  const vary = n => (rnd() * 2 - 1) * n;       // -n .. n
  rings = [];
  for (let i = 0, r = figH * 0.37; r < reach; i++, r += size * 2.1) {
    const fs = size * (1 + i * 0.03);
    ctx.font = `500 ${fs}px ${FONT}`;
    const list = RINGS[i % RINGS.length];
    const room = 2 * Math.PI * r, words = [];
    let s = 0;

    for (let n = 0; ; n++) {
      const text = list[n % list.length], big = 1 + vary(0.13), letters = [];
      // hand-written look: every letter has its own size, tilt, height and spacing
      let x = 0;
      for (const ch of text) {
        const z = big * (1 + vary(0.16));
        const w = ctx.measureText(ch).width * z;
        if (ch !== ' ') letters.push({ n: CHARS.indexOf(ch), x: x + w / 2, y: vary(fs * 0.17), z, tilt: vary(0.42) });
        x += w + fs * (0.03 + rnd() * 0.09);
      }
      const gap = fs * (0.7 + rnd() * 0.9);
      if (s + x + gap > room) break;

      // each word bends its own way: tighter than the ring, flatter, or even the other way.
      // Short words may do so freely, long ones less, so neighbouring rings never collide.
      const reachOut = x / 2;
      let bend = 1 / r + vary(Math.min(1.1 / x, fs * 0.8 / (reachOut * reachOut)));
      if (Math.abs(bend) < 1e-4) bend = 1e-4;
      for (const l of letters) {
        const d = l.x - x / 2, t = d * bend;
        l.x = Math.sin(t) / bend;
        l.y += (1 - Math.cos(t)) / bend;
        l.tilt += t;
      }
      const lean = Math.min(0.42, fs * 0.42 / reachOut);
      words.push({ letters, at: s + x / 2, off: vary(fs * 0.14), lean: vary(lean), spin: vary(0.9), wait: rnd() * 260 });
      s += x + gap;
    }
    const slack = (room - s) / Math.max(1, words.length);
    words.forEach((w, k) => { w.a = (w.at + slack * k) / r; });
    rings.push({ r, box: fs * 2, words, turn: i * 1.7, speed: (i % 2 ? -1 : 1) * 0.000024 / (1 + i * 0.16) });
  }
}

function seeded(s) {
  return () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const easeOut = t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);

function draw(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  rings.forEach((ring, i) => {
    const drift = still ? 0 : t * ring.speed;
    for (const w of ring.words) {
      // inner rings leave the centre first
      const p = still ? 1 : easeOut(Math.max(0, t - WORDS_START - i * 95 - w.wait) / 2600);
      if (p <= 0.004) continue;
      const a = w.a + ring.turn + drift - (1 - p) * 0.85;
      const r = (ring.r + w.off) * p, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (x < -200 || y < -200 || x > W + 200 || y > H + 200) continue;
      const k = 0.25 + 0.75 * p;
      const face = a + Math.PI / 2 + w.lean + (1 - p) * w.spin;
      const fc = Math.cos(face) * k, fs = Math.sin(face) * k;
      ctx.globalAlpha = TEXT_OPACITY * Math.min(1, p * 1.4);
      for (const l of w.letters) {
        const z = k * l.z * dpr, c = Math.cos(face + l.tilt) * z, s = Math.sin(face + l.tilt) * z;
        ctx.setTransform(c, s, -s, c, (x + l.x * fc - l.y * fs) * dpr, (y + l.x * fs + l.y * fc) * dpr);
        ctx.drawImage(sheet, l.n % COLS * cell, Math.floor(l.n / COLS) * cell, cell, cell, -ring.box / 2, -ring.box / 2, ring.box, ring.box);
      }
    }
  });
}

/* ---------- Clock and pointer depth ---------- */
let clock = 0, last = 0, started = false, visible = true, raf = 0;
let mx = 0, my = 0, tx = 0, ty = 0;

function frame(now) {
  raf = 0;
  clock += Math.min(now - last, 1000); last = now;
  draw(clock);
  if (Math.abs(tx - mx) + Math.abs(ty - my) > 0.001) {
    mx += (tx - mx) * 0.06; my += (ty - my) * 0.06;
    hero.style.setProperty('--mx', mx.toFixed(4));
    hero.style.setProperty('--my', my.toFixed(4));
  }
  play();
}
function play() {
  if (raf || !started || !visible || still || document.hidden) return;
  raf = requestAnimationFrame(frame);
}
function resume() { last = performance.now(); play(); }

new IntersectionObserver(([e]) => { visible = e.isIntersecting; resume(); }).observe(hero);
document.addEventListener('visibilitychange', resume);
if (!still && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  addEventListener('pointermove', e => {
    tx = e.clientX / innerWidth * 2 - 1;
    ty = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });
}
new ResizeObserver(() => { if (started) { layout(); draw(clock); } }).observe(canvas);

/* ---------- Start once the photo and font are ready ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
const quiet = p => Promise.resolve(p).catch(() => {});
Promise.race([
  Promise.all([
    quiet(document.querySelector('.figure img').decode()),
    quiet(document.fonts.load(`500 30px ${FONT}`)),
    quiet(document.fonts.load('500 15px Onest')),
  ]),
  wait(3000),
]).then(() => {
  started = true;
  layout();
  draw(0);
  root.classList.add('go');
  resume();
});
document.fonts.addEventListener?.('loadingdone', () => { if (started) layout(); });

/* A click or a key finishes the intro for anyone in a hurry */
function skip() {
  if (!started || clock > 5800) return;
  document.getAnimations().forEach(a => { try { a.finish(); } catch {} });
  clock = Math.max(clock, 5800);
}
addEventListener('pointerdown', skip);
addEventListener('keydown', skip);

/* ---------- Navbar: a pill on two springs ---------- */
const nav = document.querySelector('.nav');
const navLinks = [...nav.querySelectorAll('a')];
const ink = document.createElement('div');
ink.className = 'nav-ink';
ink.setAttribute('aria-hidden', 'true');
ink.append(...navLinks.map(a => Object.assign(document.createElement('span'), { textContent: a.textContent })));
nav.append(ink);
nav.classList.add('live');

let active = navLinks[0], pillRaf = 0, pillLast = 0;
const left = { x: 0, v: 0, to: 0 }, right = { x: 0, v: 0, to: 0 };

function paintPill() {
  const speed = Math.min(1, (Math.abs(left.v) + Math.abs(right.v)) / 2600);
  const y = 4 - speed * 2.5;                       // swells a little while it travels
  ink.style.clipPath = `inset(${y}px ${nav.offsetWidth - right.x}px ${y}px ${left.x}px round 999px)`;
}
function movePill(jump) {
  left.to = active.offsetLeft; right.to = left.to + active.offsetWidth;
  if (jump || still) {
    for (const e of [left, right]) { e.x = e.to; e.v = 0; }
    paintPill();
  } else if (!pillRaf) { pillLast = performance.now(); pillRaf = requestAnimationFrame(pillFrame); }
}
function pillFrame(now) {
  let dt = Math.min(now - pillLast, 64) / 1000; pillLast = now;
  const forward = left.to + right.to >= left.x + right.x;
  for (; dt > 0; dt -= 0.004) {
    const h = Math.min(dt, 0.004);
    for (const e of [left, right]) {
      // the front edge is quick, the back edge follows: that is the stretch
      const [k, d] = (e === right) === forward ? [300, 27] : [150, 21];
      e.v += (k * (e.to - e.x) - d * e.v) * h;
      e.x += e.v * h;
    }
  }
  const resting = [left, right].every(e => Math.abs(e.to - e.x) < 0.1 && Math.abs(e.v) < 2);
  if (resting) for (const e of [left, right]) { e.x = e.to; e.v = 0; }
  paintPill();
  pillRaf = resting ? 0 : requestAnimationFrame(pillFrame);
}
function setActive(id) {
  const link = navLinks.find(a => a.hash === '#' + id);
  if (!link || link === active) return;
  active.removeAttribute('aria-current');
  link.setAttribute('aria-current', 'true');
  active = link;
  movePill();
}
new ResizeObserver(() => movePill(true)).observe(nav);

/* The pill follows the section in the middle of the screen. After a click it goes straight
   to the chosen item and ignores the sections flying past until scrolling stops. */
let inView = 'main', locked = false, unlockTimer;
const release = ms => { clearTimeout(unlockTimer); unlockTimer = setTimeout(() => { locked = false; setActive(inView); }, ms); };
const stops = [['main', '.hero'], ['about', '.about'], ['projects', '.works'], ['contact', '.panel']].map(([id, sel]) => [id, document.querySelector(sel)]);
function findSection() {          // the last section whose top has passed the middle of the screen
  for (const [id, el] of stops) if (el.getBoundingClientRect().top <= innerHeight / 2) inView = id;
  railName.textContent = navLinks.find(a => a.hash === '#' + inView).textContent;
  if (!locked) setActive(inView);
}

document.addEventListener('click', e => {
  const link = e.target.closest('a[href^="#"]');
  if (!link) return;
  const id = link.hash.slice(1);
  if (!document.getElementById(id)) return;
  locked = true;
  setActive(id);
  release(400);
});

/* ---------- Scroll rail ---------- */
const rail = document.querySelector('.rail');
const railFill = rail.querySelector('.fill');
const rider = rail.querySelector('.rider');
const riderStar = rider.querySelector('svg');
const railName = rider.querySelector('b');
let railY = 0, railRaf = 0, grab = null;

const maxScroll = () => Math.max(1, root.scrollHeight - innerHeight);
function railFrame() {
  const to = Math.min(1, Math.max(0, scrollY / maxScroll())), gap = to - railY;
  railY = still || Math.abs(gap) < 0.0004 ? to : railY + gap * (grab === null ? 0.2 : 0.5);
  railFill.style.transform = `scaleY(${railY})`;
  rider.style.transform = `translateY(${railY * rail.clientHeight}px)`;
  const pull = Math.min(0.7, Math.abs(gap) * 7);          // the star stretches along the line when you scroll fast
  riderStar.style.transform = still ? '' : `scale(${1 - pull * 0.35}, ${1 + pull}) rotate(${railY * 540}deg)`;
  railRaf = railY === to ? 0 : requestAnimationFrame(railFrame);
}
function onScroll() {
  root.classList.toggle('scrolled', scrollY > 40);
  if (locked) release(140);
  findSection();
  if (!railRaf) railRaf = requestAnimationFrame(railFrame);
}
addEventListener('scroll', onScroll, { passive: true });
new ResizeObserver(() => { rail.classList.toggle('on', maxScroll() > 1); onScroll(); }).observe(document.body);
onScroll();

const railTo = y => {
  const box = rail.getBoundingClientRect();
  scrollTo({ top: (y - grab - box.top) / box.height * maxScroll(), behavior: 'instant' });
};
rail.addEventListener('pointerdown', e => {
  if (e.button) return;
  e.preventDefault();
  const r = rider.getBoundingClientRect(), centre = r.top + r.height / 2;
  grab = Math.abs(e.clientY - centre) < 16 ? e.clientY - centre : 0;   // grab the star, or jump to the click
  rail.setPointerCapture(e.pointerId);
  rail.classList.add('drag'); root.classList.add('dragging');
  railTo(e.clientY);
});
rail.addEventListener('pointermove', e => { if (grab !== null) railTo(e.clientY); });
const letGo = () => { grab = null; rail.classList.remove('drag'); root.classList.remove('dragging'); };
rail.addEventListener('pointerup', letGo);
rail.addEventListener('pointercancel', letGo);


/* ---------- Contact form ----------
   There is no server yet, so the form opens the visitor's mail app with the letter ready to send. */
const MAIL = 'bekzodalisherov777@gmail.com';
document.querySelector('.form').addEventListener('submit', e => {
  e.preventDefault();
  const data = new FormData(e.target), get = k => String(data.get(k) || '').trim();
  const body = [`Name: ${get('name')}`, `Email: ${get('email')}`, get('phone') && `WhatsApp: ${get('phone')}`].filter(Boolean).join('\r\n');
  location.href = `mailto:${MAIL}?subject=${encodeURIComponent('New project from ' + get('name'))}&body=${encodeURIComponent(body)}`;
  e.target.querySelector('.sent').innerHTML =
    'Your mail app should open with the letter ready. Press send there. Nothing opened? <a href="https://t.me/bekojon" target="_blank" rel="noopener">Write on Telegram</a>.';
});

/* ---------- Entrances further down the page ---------- */
const enter = new IntersectionObserver(entries => entries.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  enter.unobserve(e.target);
}), { threshold: 0.3 });
document.querySelectorAll('.badge, .reveal').forEach(el => enter.observe(el));

/* ---------- Footer fire ----------
   One continuous outline: every flame climbs from a rounded valley to a curled tip and back down. */
const foot = document.querySelector('.foot');
const fire = foot.querySelector('.fire');
const fireSvg = foot.querySelector('.flames');
const peek = foot.querySelector('.peek');
const FLAME = [          // x, height as shares of one flame; three points per curve
  [.24, 0], [.33, .16], [.25, .36], [.14, .62], [.24, .90], [.80, 1],
  [.50, .88], [.50, .74], [.66, .58], [.90, .34], [.68, 0], [1, 0],
];
let fireW = 0, fireH = 0, fireLayers = [], fireRaf = 0, fireOn = false;

function buildFire() {
  fireW = fire.clientWidth; fireH = fire.clientHeight;
  fireSvg.setAttribute('viewBox', `0 0 ${fireW} ${fireH}`);
  const calm = peek.clientWidth * 0.56;                       // flat edge where the star peeks
  const side = Math.max(60, fireW / 2 - calm);
  const unit = fireH / 350;
  fireLayers = [['.far', 11, 1.08], ['.near', 5, 1]].map(([sel, seed, tall]) => {
    const rnd = seeded(seed), sides = [];
    for (const flip of [false, true]) {
      const list = [];
      let x = -50 * unit * (0.6 + rnd()), n = 0;
      while (x < side - 34 * unit) {
        const far = 1 - Math.max(0, x) / side;                // 1 at the screen edge, 0 near the star
        const h = Math.min(0.9, (0.24 + 0.62 * Math.sqrt(far)) * [1, 0.5, 0.92, 0.42][n % 4] * (0.9 + rnd() * 0.2) * tall) * fireH;
        const w = Math.min((58 * unit + h * 0.42) * (0.92 + rnd() * 0.2), side - x);
        list.push({ x, w, h, back: rnd() < 0.4, phase: rnd() * 6.3, pace: 1.1 + rnd() * 0.9 });
        x += w; n++;
      }
      sides.push({ flip, list });
    }
    return { el: fireSvg.querySelector(sel), sides };
  });
}
function drawFire(t) {
  for (const { el, sides } of fireLayers) {
    const half = sides.map(({ flip, list }) => {
      const pts = [];
      for (const f of list) {
        const sway = Math.sin(t * f.pace + f.phase) * 0.09 + Math.sin(t * f.pace * 2.3 + f.phase) * 0.035;
        const grow = 1 + Math.sin(t * f.pace * 1.4 + f.phase * 2) * 0.07;
        const place = ([u, v]) => [f.x + ((f.back ? 1 - u : u) + sway * v * v) * f.w, fireH - v * f.h * grow];
        const shape = FLAME.map(place);
        if (f.back) pts.push(...shape.slice(0, -1).reverse(), [f.x + f.w, fireH]);
        else pts.push(...shape);
      }
      return { start: [list[0].x, fireH], pts: flip ? pts.map(([x, y]) => [fireW - x, y]) : pts };
    });
    const curve = p => { let d = ''; for (let i = 0; i < p.length; i += 3) d += `C${p.slice(i, i + 3).map(q => q.map(n => n.toFixed(1)).join(' ')).join(' ')}`; return d; };
    const y0 = fireH + 2;
    el.setAttribute('d',
      `M${half[0].start[0]} ${y0}V${fireH}${curve(half[0].pts)}V${y0}Z` +
      `M${fireW - half[1].start[0]} ${y0}V${fireH}${curve(half[1].pts)}V${y0}Z`);
  }
}
function fireFrame(now) {
  drawFire(now / 1000);
  fireRaf = fireOn && !still ? requestAnimationFrame(fireFrame) : 0;
}
new ResizeObserver(() => { buildFire(); drawFire(performance.now() / 1000); }).observe(fire);
new IntersectionObserver(([e]) => {
  fireOn = e.isIntersecting;
  if (fireOn && !fireRaf) fireRaf = requestAnimationFrame(fireFrame);
}).observe(fire);
new IntersectionObserver(([e]) => foot.classList.toggle('in', e.isIntersecting), { threshold: 0.45 }).observe(fire);

/* the star watches the pointer */
addEventListener('pointermove', e => {
  if (!fireOn) return;
  const r = peek.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.65), far = Math.hypot(dx, dy) || 1;
  const reach = Math.min(1, far / 160);
  peek.style.setProperty('--ex', `${(dx / far * 6 * reach).toFixed(2)}px`);
  peek.style.setProperty('--ey', `${(dy / far * 9 * reach).toFixed(2)}px`);
}, { passive: true });
