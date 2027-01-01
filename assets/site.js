(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the sky starts a little towards dawn if it is morning on the visitor's clock
  const morn = (h => h >= 5 && h < 10 ? .3 : 0)(new Date().getHours());
  document.documentElement.style.setProperty('--dawn', morn);
  // sound is off until the visitor turns it on; then short generated tones, no audio files
  let ac;
  const beep = (f, d = .12) => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f / 2, t + d); g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); };
  if (!still) document.documentElement.classList.add('motion');

  /* ---- entrances ---- */
  const hero = $('.hero'), h1 = $('h1');
  const io = 'IntersectionObserver' in window && new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .2 });
  $$('[data-rise],[data-words]').forEach(el => io ? io.observe(el) : el.classList.add('in'));
  if (hero) requestAnimationFrame(() => { hero.classList.add('ready'); $$('h1,[data-rise]', hero).forEach(el => el.classList.add('in')); setTimeout(() => h1.classList.add('free'), 1700); });

  /* ---- the shape-shifting screen ---- */
  let mode = 'tap', heroSeen = true, game;
  const device = $('.device');
  if (device) {
  const verbs = $$('.verb'), caps = $$('.caps li'), keys = ['tap', 'click', 'play'];
  let hands = false, cycle, timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const hush = () => { timers.forEach(clearTimeout); timers = []; };

  // phone: tap an icon and it opens from where it sits
  const phone = $('.s-tap'), app = $('.app'), hot = $('.hot');
  const openApp = icon => {
    const g = phone.getBoundingClientRect(), r = icon.getBoundingClientRect();
    app.style.transformOrigin = `${(r.left + r.width / 2 - g.left) / g.width * 100}% ${(r.top + r.height / 2 - g.top) / g.height * 100}%`;
    app.dataset.app = icon.dataset.app;
    $('use', app).setAttribute('href', icon === hot ? '#logo' : '#' + icon.dataset.app);
    const d = icon.dataset; app.classList.toggle('real', !!d.name);
    if (d.name) { $('img', app).src = $('img', icon).src; $('b', app).textContent = d.name; $('span', app).textContent = d.note; $('a', app).href = d.to; }
    app.offsetWidth; app.classList.add('on');
  };
  phone.addEventListener('click', e => { if (app.classList.contains('on')) return app.classList.remove('on'); openApp(e.target.closest('[data-app]') || hot); if (!e.detail && app.classList.contains('real')) $('a', app).focus({ preventScroll: true }); });

  // website: every click repaints the page from where you clicked
  const web = $('.s-click'), arrow = $('.arrow'), words = ['Click me', 'Again!', 'One more', 'Nice!'];
  let page = $('.page'), theme = 0;
  const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  // container units, so the pointer keeps its place while the screen changes shape
  const point = (x, y) => { const g = web.getBoundingClientRect(); arrow.style.transform = `translate(${((x - g.left) / g.width * 100).toFixed(2)}cqw,${((y - g.top) / g.height * 100).toFixed(2)}cqh)`; };
  const repaint = (x, y) => {
    const r = page.getBoundingClientRect(), at = `${((x - r.left) / r.width * 100).toFixed(1)}% ${((y - r.top) / r.height * 100).toFixed(1)}%`;
    const fresh = page.cloneNode(true), old = page, focused = document.activeElement === $('.pbtn', old);
    theme = (theme + 1) % 4; fresh.className = 'page t' + theme; $('.pbtn', fresh).textContent = words[theme];
    fresh.style.clipPath = `circle(0% at ${at})`; old.after(fresh);
    fresh.offsetWidth; fresh.style.clipPath = `circle(150% at ${at})`;
    if (focused) $('.pbtn', fresh).focus();
    page = fresh; setTimeout(() => old.remove(), 850);
  };
  web.addEventListener('click', e => e.detail ? repaint(e.clientX, e.clientY) : repaint(...mid($('.pbtn', page))));
  web.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { arrow.classList.add('live'); point(e.clientX, e.clientY); } });
  web.addEventListener('pointerdown', () => arrow.classList.add('down'));
  addEventListener('pointerup', () => arrow.classList.remove('down'));

  // game: the ball orbits; launch it along the dotted line to hit the flag
  game = (() => {
    const btn = $('.s-play'), cv = $('canvas', btn), c = cv.getContext('2d'), scoreEl = $('.score', btn), num = $('.score span', btn), hint = $('.hint', btn);
    const dust = Array.from({ length: 16 }, (_, k) => [(k * 0.618) % 1, (k * 0.377 + .13) % 1, .5 + (k % 3) * .4]);
    const S = { on: false, auto: !still, th: 0, phi: -.7, ball: null, score: 0, pop: 0, trail: [], W: 0, raf: 0, last: 0 };
    const R = .2, R2 = .37, lead = Math.acos(R / R2);
    const size = () => { const w = cv.clientWidth, d = Math.min(devicePixelRatio || 1, 2); if (!w) return; S.W = w; cv.width = cv.height = Math.round(w * d); c.setTransform(d, 0, 0, d, 0, 0); };
    const kick = () => { cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(draw); };
    const launch = () => { if (S.ball || !S.W) return; const W = S.W, v = W * .95; S.ball = { x: W / 2 + Math.cos(S.th) * R * W, y: W * .54 + Math.sin(S.th) * R * W, vx: -Math.sin(S.th) * v, vy: Math.cos(S.th) * v }; if (still) kick(); };
    const draw = now => {
      if (!S.on) return; if (!still || S.ball || S.pop > 0) S.raf = requestAnimationFrame(draw);
      if (!S.W) size(); const W = S.W, dt = Math.min(.05, (now - S.last) / 1000 || 0), cx = W / 2, cy = W * .54; S.last = now;
      const tx = cx + Math.cos(S.phi) * R2 * W, ty = cy + Math.sin(S.phi) * R2 * W;
      if (S.ball) {
        const b = S.ball; b.x += b.vx * dt; b.y += b.vy * dt; S.trail.push([b.x, b.y]); if (S.trail.length > 14) S.trail.shift();
        if (Math.hypot(b.x - tx, b.y - ty) < W * .075) { if (!S.auto) { num.textContent = ++S.score; scoreEl.classList.remove('bump'); scoreEl.offsetWidth; scoreEl.classList.add('bump'); hint.textContent = 'Nice!'; } S.pop = 1; S.px = tx; S.py = ty; S.ball = null; S.trail = []; S.phi += 1.3 + Math.random() * 2.2; if (Math.sin(S.phi) > .7) S.phi += 1.6; /* keep the flag off the hint line */ }
        else if (b.x < -20 || b.y < -20 || b.x > W + 20 || b.y > W + 20) { S.ball = null; S.trail = []; if (!S.auto) hint.textContent = 'So close. Again!'; }
      } else {
        if (still) S.th = S.phi - lead; else S.th += dt * 2.3;
        if (S.auto) { const d = ((S.phi - lead - S.th) % 6.283 + 6.283) % 6.283; if (d < .06) launch(); }
      }
      c.clearRect(0, 0, W, W); c.fillStyle = '#FFF3E3';
      dust.forEach(([x, y, r]) => { c.globalAlpha = .5; c.beginPath(); c.arc(x * W, y * W, r * W / 240, 0, 6.283); c.fill(); });
      c.globalAlpha = .75; c.setLineDash([0, W * .034]); c.lineCap = 'round'; c.lineWidth = W * .012; c.strokeStyle = '#FFF3E3';
      c.beginPath(); c.arc(cx, cy, R * W, 0, 6.283); c.stroke();
      const bx = cx + Math.cos(S.th) * R * W, by = cy + Math.sin(S.th) * R * W;
      if (!S.ball) { c.globalAlpha = .4; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - Math.sin(S.th) * W * .32, by + Math.cos(S.th) * W * .32); c.stroke(); }
      c.setLineDash([]); c.globalAlpha = 1;
      const g = c.createRadialGradient(cx - W * .04, cy - W * .05, W * .01, cx, cy, W * .12); g.addColorStop(0, '#ff9a80'); g.addColorStop(.6, '#FF6B4A'); g.addColorStop(1, '#e24f30');
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, W * .115, 0, 6.283); c.fill();
      c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(cx - W * .04, cy - W * .05, W * .032, W * .019, -.5, 0, 6.283); c.fill();
      c.fillStyle = '#0B0820'; c.beginPath(); c.ellipse(tx, ty + W * .012, W * .045, W * .017, 0, 0, 6.283); c.fill();
      c.strokeStyle = '#FFF3E3'; c.lineWidth = W * .014; c.beginPath(); c.moveTo(tx, ty + W * .008); c.lineTo(tx, ty - W * .1); c.stroke();
      c.fillStyle = '#FF6B4A'; c.beginPath(); c.moveTo(tx, ty - W * .1); c.lineTo(tx + W * .065, ty - W * .078); c.lineTo(tx, ty - W * .056); c.fill();
      S.trail.forEach(([x, y], k) => { c.globalAlpha = k / 28; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, W * .022 * k / 14, 0, 6.283); c.fill(); });
      c.globalAlpha = 1; c.fillStyle = '#fff'; c.beginPath(); c.arc(S.ball ? S.ball.x : bx, S.ball ? S.ball.y : by, W * .03, 0, 6.283); c.fill();
      if (S.pop > 0) { S.pop -= dt * 2; c.strokeStyle = '#FFF3E3'; c.lineWidth = W * .012; c.globalAlpha = clamp(S.pop);
        for (let k = 0; k < 8; k++) { const a = k * .785, r0 = W * (.06 + (1 - S.pop) * .1), r1 = r0 + W * .04; c.beginPath(); c.moveTo(S.px + Math.cos(a) * r0, S.py + Math.sin(a) * r0); c.lineTo(S.px + Math.cos(a) * r1, S.py + Math.sin(a) * r1); c.stroke(); } c.globalAlpha = 1; }
    };
    btn.addEventListener('click', () => { S.auto = false; launch(); });
    new ResizeObserver(() => { S.W = 0; if (still && S.on) kick(); }).observe(cv);
    return { S, set(on) { if (on === S.on) return; S.on = on; cancelAnimationFrame(S.raf); if (on) { S.W = 0; S.last = 0; S.raf = requestAnimationFrame(draw); } } };
  })();

  const demos = {
    tap() { later(900, () => { hot.classList.add('ping', 'hit'); later(260, () => { hot.classList.remove('hit'); openApp(hot); }); later(900, () => hot.classList.remove('ping')); }); later(3300, () => app.classList.remove('on')); },
    click() { later(950, () => { arrow.classList.remove('live'); point(...mid($('.pbtn', page))); });
      later(1750, () => { arrow.classList.add('down'); repaint(...mid($('.pbtn', page))); later(200, () => arrow.classList.remove('down')); }); },
    play() { game.S.auto = true; }
  };
  const setMode = (k, demo) => {
    hush(); mode = k; device.dataset.mode = k;
    verbs.forEach(v => v.setAttribute('aria-pressed', v.dataset.k === k));
    caps.forEach(c => c.classList.toggle('on', c.dataset.k === k));
    app.classList.remove('on'); game.set(k === 'play' && heroSeen);
    if (demo && !still) demos[k]();
  };
  const auto = wait => { clearTimeout(cycle); if (still || hands) return; cycle = setTimeout(() => { if (heroSeen) setMode(keys[(keys.indexOf(mode) + 1) % 3], true); auto(5200); }, wait); };
  verbs.forEach(v => v.addEventListener('click', () => { hands = true; clearTimeout(cycle); setMode(v.dataset.k, true); }));
  device.addEventListener('click', () => { hands = true; clearTimeout(cycle); hush(); game.S.auto = false; }, true);
  if (!still) demos.tap();
  auto(4600);
  }

  /* ---- the gameplay video loads and plays only while it is on screen ---- */
  const video = $('video');
  if (video && !still && !navigator.connection?.saveData && io) video.controls = false, new IntersectionObserver(([e]) => e.isIntersecting ? video.play().catch(() => { video.controls = true; }) : video.pause(), { threshold: .2 }).observe(video);

  /* ---- one hole to try: pull back, let go, curve it round the planet ---- */
  (() => {
    const box = $('.hole'); if (!box) return;
    const cv = $('canvas', box), c = cv.getContext('2d'), say = $('.hole-say'), W = 500, H = 400;
    const share = $('.hole-share'), snd = $('.hole-snd'), tiltBtn = $('.hole-tilt');
    // two holes: the second unlocks after three wins. Each is [planets as x, y, radius], cup
    const start = [70, 330], GM = 2.6e6, levels = [[[[250, 205, 44]], [432, 84]], [[[230, 215, 40], [380, 130, 28]], [440, 70]]];
    let [planets, cup] = levels[0], wins = 0, tip = [0, 0];
    let b = [...start], v = null, drag = null, shots = 0, won = false, trail = [], t0 = 0;
    // one physics step: 'in', 'hit', 'out' or nothing yet
    const step = (p, u, dt) => {
      let hit;
      for (const [x, y, s] of planets) { const dx = x - p[0], dy = y - p[1], r = Math.hypot(dx, dy), a = GM * (s / 44) ** 2 / (r * r * r); u[0] += dx * a * dt; u[1] += dy * a * dt; if (r < s + 7) hit = 1; }
      // tilting the phone adds a gentle sideways pull
      u[0] += tip[0] * 60 * dt; u[1] += tip[1] * 60 * dt; p[0] += u[0] * dt; p[1] += u[1] * dt;
      if (Math.hypot(p[0] - cup[0], p[1] - cup[1]) < 17) return 'in';
      if (hit) return 'hit';
      if (p[0] < -90 || p[1] < -90 || p[0] > W + 90 || p[1] > H + 90) return 'out';
    };
    const pull = () => { const x = (drag[0] - drag[2]) * 4.2, y = (drag[1] - drag[3]) * 4.2, k = Math.min(1, 620 / (Math.hypot(x, y) || 1)); return [x * k, y * k]; };
    const disc = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); };
    const draw = () => {
      c.clearRect(0, 0, W, H); c.globalAlpha = .5; c.fillStyle = '#f7f5ff';
      for (let k = 0; k < 14; k++) disc((k * 0.618 % 1) * W, ((k * 0.377 + .13) % 1) * H, 1 + k % 3 * .6);
      c.globalAlpha = 1;
      planets.forEach(([x, y, r], k) => { const g = c.createRadialGradient(x - r / 3, y - r / 2.6, 4, x, y, r); (k ? ['#9fe8ff', '#35b6e6', '#1479a8'] : ['#ffd35c', '#ffb81c', '#d18f00']).forEach((col, j) => g.addColorStop(j / 2, col)); c.fillStyle = g; disc(x, y, r); });
      c.fillStyle = '#0B0820'; c.beginPath(); c.ellipse(cup[0], cup[1] + 4, 17, 7, 0, 0, 6.283); c.fill();
      c.strokeStyle = '#f7f5ff'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(cup[0], cup[1] + 2); c.lineTo(cup[0], cup[1] - 40); c.stroke();
      c.fillStyle = '#ff4f5e'; c.beginPath(); c.moveTo(cup[0], cup[1] - 40); c.lineTo(cup[0] + 26, cup[1] - 31); c.lineTo(cup[0], cup[1] - 22); c.fill();
      c.fillStyle = '#fff';
      if (drag) { const p = [...b], u = pull(); for (let k = 0; k < 54 && !step(p, u, 1 / 120); k++) if (k % 6 === 5) { c.globalAlpha = .75 - k / 90; disc(p[0], p[1], 3.5); } }
      trail.forEach(([x, y], k) => { c.globalAlpha = k / 44; disc(x, y, 9 * k / 22); });
      c.globalAlpha = 1; disc(b[0], b[1], 10);
    };
    const fit = () => { const w = cv.clientWidth, d = Math.min(devicePixelRatio || 1, 2); if (!w) return; cv.width = Math.round(w * d); cv.height = Math.round(w * .8 * d); c.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); draw(); };
    // ponytail: two fixed steps a frame assumes 60 Hz; on a 120 Hz screen the ball flies twice as fast. Use real elapsed time if that matters.
    const fly = now => {
      let end; for (let k = 0; k < 2 && !end; k++) end = step(b, v, 1 / 120);
      if (!end && now - t0 > 9000) end = 'out';
      trail.push([...b]); if (trail.length > 22) trail.shift();
      if (end) { v = null; trail = []; won = end === 'in';
        const msg = won ? (shots === 1 ? 'Hole in one!' : `In, after ${shots} shots!`) : end === 'hit' ? 'Splat. Try again.' : 'Lost in space. Try again.';
        say.textContent = won && ++wins === 3 ? msg + ' Bonus hole unlocked: drag to play it.' : msg;
        share.hidden = !won; share.dataset.t = msg; beep(won ? 660 : 110, won ? .25 : .15);
        b = won ? [...cup] : [...start]; }
      else requestAnimationFrame(fly);
      draw();
    };
    const fresh = () => { if (!won) return; won = false; shots = 0; b = [...start]; share.hidden = true; if (wins >= 3) [planets, cup] = levels[1]; };
    const launch = u => { if (v) return; fresh(); shots++; v = u; t0 = performance.now(); beep(330, .1); say.textContent = shots === 1 ? 'Off it goes…' : `Shot ${shots}…`; requestAnimationFrame(fly); };
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    cv.addEventListener('pointerdown', e => { if (v) return; fresh(); cv.setPointerCapture(e.pointerId); const p = at(e); drag = [...p, ...p]; draw(); });
    cv.addEventListener('pointermove', e => { if (!drag) return; [drag[2], drag[3]] = at(e); draw(); });
    const drop = () => { if (!drag) return; const u = pull(); drag = null; Math.hypot(...u) > 60 ? launch(u) : draw(); };
    cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', () => { drag = null; draw(); });
    // the Show me button finds a shot that goes in by trying them with the same physics
    $('button', box).addEventListener('click', () => {
      if (v) return;
      fresh();
      for (let sp = 620; sp >= 300; sp -= 20) for (let a = -1.5; a <= .2; a += .01) {
        const p = [...start], u = [Math.cos(a) * sp, Math.sin(a) * sp]; let end;
        for (let k = 0; k < 1000 && !end; k++) end = step(p, u, 1 / 120);
        if (end === 'in') return launch([Math.cos(a) * sp, Math.sin(a) * sp]);
      }
    });
    share.addEventListener('click', () => {
      const d = { text: `${share.dataset.t} Gravity Golf on madebysirajuddin.com`, url: 'https://madebysirajuddin.com/apps/gravity-golf/' };
      if (navigator.share) navigator.share(d).catch(() => {});
      else navigator.clipboard?.writeText(`${d.text} ${d.url}`).then(() => { say.textContent = 'Copied. Paste it anywhere.'; }, () => {});
    });
    snd.addEventListener('click', () => {
      if (ac) { ac.close(); ac = null; } else { ac = new (window.AudioContext || window.webkitAudioContext)(); beep(660); }
      snd.setAttribute('aria-pressed', !!ac); snd.textContent = ac ? 'Sound on' : 'Sound off';
    });
    addEventListener('deviceorientation', e => {
      if (e.gamma == null) return;
      if (!tip.on && say.textContent.startsWith('Drag')) say.textContent += ' Tilt your phone to bend it.';
      tip = [Math.max(-1, Math.min(1, e.gamma / 28)), Math.max(-1, Math.min(1, (e.beta - 45) / 28))]; tip.on = 1;
    }, { passive: true });
    // iPhones only send tilt after the visitor allows it from a tap
    if (window.DeviceOrientationEvent?.requestPermission && matchMedia('(pointer: coarse)').matches) { tiltBtn.hidden = false; tiltBtn.addEventListener('click', () => DeviceOrientationEvent.requestPermission().then(r => { tiltBtn.hidden = r === 'granted'; }, () => {})); }
    new ResizeObserver(fit).observe(cv);
  })();

  /* ---- Baseline toy: slide your sleep and the made-up scores move against their usual ---- */
  (() => {
    const inp = $('.toy input'); if (!inp) return;
    const out = $('.toy output'), rows = $$('.toy-rows li');
    const set = () => {
      const h = +inp.value, t = (h - 4) / 5;
      out.textContent = `${Math.floor(h)}h ${String(h % 1 * 60).padStart(2, '0')}m`;
      for (const li of rows) { const n = Math.round(+li.dataset.a + t * li.dataset.b), d = n - li.dataset.u; li.style.setProperty('--v', n); $('b', li).textContent = n; $('small', li).textContent = d ? `${Math.abs(d)} ${d > 0 ? 'above' : 'below'} usual` : 'Right at usual'; }
      $('.bl').style.setProperty('--r', t.toFixed(2));
    };
    inp.addEventListener('input', () => { set(); beep(880, .04); }); set();
    // set data-launch on the Baseline section to a date (2027-01-31) and the sticker counts down to it
    const days = Math.ceil((new Date($('.bl').dataset.launch) - Date.now()) / 864e5);
    if (days > 0) $('.bl .sticker b').textContent = days === 1 ? 'Out tomorrow' : `${days} days to go`;
  })();

  /* ---- Dayn toy: every debt is a weight on the ground, and the ground tips to the heavier side ---- */
  (() => {
    const box = $('.tip'); if (!box) return;
    const ground = $('.ground', box), say = $('.tip-say', box), net = $('.tip-net span', box), word = $('.tip-net small', box), [full, ...add] = $$('.tip-go button').reverse();
    // name, what for, amount
    const pool = [['Rahul', 'dinner', 120], ['Nisha', 'groceries', 85], ['Imran', 'taxi', 40], ['Deepa', 'cinema tickets', 60], ['Farhan', 'petrol', 95], ['Sara', 'coffee', 25], ['Omar', 'football', 35], ['Aisha', 'a birthday gift', 70], ['Bilal', 'lunch', 45], ['Meera', 'train tickets', 110], ['Hana', 'books', 55], ['Yusuf', 'concert tickets', 130]];
    // a pyramid on each side: three, two, one
    const spots = [[0, 0], [1, 0], [2, 0], [.5, 1], [1.5, 1], [1, 2]], debts = [];
    let next = 0;
    const lay = () => {
      const sum = { l: 0, r: 0 }, n = { l: 0, r: 0 };
      for (const d of debts) { const [x, y] = spots[n[d.side]++], k = d.side === 'l' ? -1 : 1; sum[d.side] += d.amount; d.el.style.setProperty('--x', k * (x + .5)); d.el.style.setProperty('--e', k); d.el.style.setProperty('--y', y); }
      const b = sum.r - sum.l, most = Math.min(12, Math.atan(96 / (box.clientWidth / 2)) * 57.3);
      ground.style.setProperty('--t', (most * Math.tanh(b / 130)).toFixed(2) + 'deg');
      net.textContent = Math.abs(b); word.textContent = b > 0 ? 'Owed to you' : b < 0 ? 'You owe' : debts.length ? 'Even' : 'All settled';
      $('.side.l b', box).textContent = sum.l; $('.side.r b', box).textContent = sum.r;
      box.classList.toggle('owed', b > 0); box.classList.toggle('owe', b < 0); box.classList.toggle('even', !b);
    };
    const settle = d => { if (!debts.includes(d)) return; debts.splice(debts.indexOf(d), 1); d.el.disabled = true; d.el.classList.add('go'); setTimeout(() => d.el.remove(), still ? 0 : 320); lay(); beep(660, .15); };
    const put = side => {
      if (debts.filter(d => d.side === side).length === spots.length) { say.textContent = 'That side is full. Tap someone to settle.'; return; }
      while (debts.some(d => d.name === pool[next % pool.length][0])) next++;
      const [name, what, amount] = pool[next++ % pool.length], el = document.createElement('button'), d = { name, amount, side, el };
      el.type = 'button'; el.className = 'debt ' + side; el.innerHTML = `<b>${name.slice(0, 2)}</b>${amount}`;
      el.setAttribute('aria-label', side === 'r' ? `${name} owes you ${amount} for ${what}. Settle.` : `You owe ${name} ${amount} for ${what}. Settle.`);
      el.addEventListener('click', e => {
        settle(d); say.textContent = debts.length ? `Settled with ${name}.` : `Settled with ${name}. Nobody owes anybody.`;
        if (!e.detail) (debts.at(-1)?.el || add[0]).focus({ preventScroll: true });
      });
      debts.push(d); ground.append(el); lay(); beep(side === 'r' ? 440 : 220, .1);
      return side === 'r' ? `You paid for ${name}'s ${what}: ${amount}.`.replace("'s a ", "'s ") : `${name} paid for your ${what}: ${amount}.`.replace('your a ', 'your ');
    };
    add.forEach(b => b.addEventListener('click', () => { const t = put(b.dataset.side); if (t) say.textContent = t; }));
    full.addEventListener('click', () => { say.textContent = debts.length ? 'All settled. Nobody owes anybody.' : 'Already level. Add a debt first.'; [...debts].forEach((d, k) => still ? settle(d) : setTimeout(settle, k * 90, d)); });
    lay();
    // the first few fall in when the toy comes on screen
    const begin = () => ['r', 'l', 'r', 'r'].forEach((side, k) => still ? put(side) : setTimeout(put, k * 260, side));
    if (io && !still) { const see = new IntersectionObserver(([e]) => { if (e.isIntersecting) { see.disconnect(); begin(); } }, { threshold: .4 }); see.observe($('.beam', box)); } else begin();
    addEventListener('resize', lay);
  })();

  /* ---- the download bar comes up once the top button has scrolled away, and steps aside for the closing one ---- */
  const bar = $('.cta-bar');
  if (bar && io) { const vis = new Set(), see = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? vis.add(e.target) : vis.delete(e.target)); bar.classList.toggle('on', !vis.size); }); $$('.top,.end').forEach(el => see.observe(el)); }

  if (still) return;

  /* ---- depth: starfield, tilt, scroll-driven scenes ---- */
  const sky = $('#sky'), sx = sky && sky.getContext('2d'), stage = $('.stage'), band = $('.band'), story = $('.story'), rows = $$('.shots').map(el => ({ el })), dot = $('.dot');
  const wide = matchMedia('(min-width:960px)');
  // each page has its own sections: home has the hero, story and shelf, an app page has one app section
  const zone = el => el && { el }, zHero = zone(hero), zStory = zone(story);
  const apps = $$('.gg,.bl,.dn,.db').map(el => ({ el, stage: $('.stage2', el), ghost: $('.ghost', el) })), zDawn = apps.find(a => a.el.matches('.bl'));
  const zones = [zHero, zStory, ...apps, zone($('.next'))].filter(Boolean);
  const bits = $$('[data-d]').map(el => ({ el, d: +el.dataset.d, z: zones.find(z => z.el.contains(el)) })).filter(b => b.z);
  const ink = getComputedStyle(document.body).getPropertyValue('--cream').trim() || '#FFF3E3';
  const acts = !story ? [] : $$('[data-in]', story).map(el => ({ el, i: el.dataset.in.split(',').map(Number), o: el.dataset.out && el.dataset.out.split(',').map(Number), back: el.dataset.ease === 'back' }));
  let vw = 0, vh = 0, sy = 0, dawn = 0, last = scrollY, vel = 0, stars = [], shoot = null, due = 2500, boost = 0, lastP = -1, mx = -99, my = -99, dx = -99, dy = -99, big = false, mouse = false, steer = false;
  const tilt = { x: 0, y: 0 }, aim = { x: 0, y: 0 };

  const measure = () => {
    vw = innerWidth; vh = innerHeight;
    for (const z of [...zones, ...rows]) { const r = z.el.getBoundingClientRect(); z.top = r.top + scrollY; z.h = r.height; }
    if (!sky) return;
    const d = Math.min(devicePixelRatio || 1, 2); sky.width = vw * d; sky.height = vh * d; sx.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.round(Math.min(170, 70 + vw * .12));
    if (stars.length !== n) stars = Array.from({ length: n }, (_, k) => ({ x: Math.random(), y: Math.random(), z: .15 + Math.random() * .85, p: Math.random() * 6.28, s: .4 + Math.random() * 1.4, c: k % 11 === 0 ? '#FF6B4A' : k % 7 === 0 ? '#ffb81c' : ink }));
    lastP = -1;
  };
  const seen = z => sy + vh > z.top && sy < z.top + z.h;
  const through = z => (sy + vh - z.top) / (z.h + vh);
  const outBack = t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
  const outCubic = t => 1 - Math.pow(1 - t, 3);

  const drawSky = t => {
    if (!sky) return;
    const H = vh * 1.5, warp = clamp(Math.abs(vel) * .9, 0, 90) + boost * 60;
    sx.clearRect(0, 0, vw, vh); sx.lineCap = 'round';
    for (const s of stars) {
      const y = ((s.y * H - sy * s.z * .35 + t * boost * s.z * .6) % H + H) % H - vh * .25, x = s.x * vw - tilt.x * s.z * 22, r = s.z * 1.5;
      sx.globalAlpha = (.3 + .7 * Math.abs(Math.sin(t * .0011 * s.s + s.p))) * s.z * (1 - dawn); sx.strokeStyle = sx.fillStyle = s.c;
      if (warp > 3) { sx.lineWidth = r * 2; sx.beginPath(); sx.moveTo(x, y); sx.lineTo(x, y - Math.sign(vel || -1) * warp * s.z); sx.stroke(); }
      else { sx.beginPath(); sx.arc(x, y, r, 0, 6.283); sx.fill(); }
    }
    if (!shoot && t > due) shoot = { x: Math.random() * vw * .7, y: Math.random() * vh * .4, t };
    if (shoot) { const k = (t - shoot.t) / 800; if (k > 1) { shoot = null; due = t + 4000 + Math.random() * 6000; } else { const x = shoot.x + k * 260, y = shoot.y + k * 120, g = sx.createLinearGradient(x - 90, y - 42, x, y); g.addColorStop(0, 'transparent'); g.addColorStop(1, ink); sx.globalAlpha = Math.sin(k * 3.14); sx.strokeStyle = g; sx.lineWidth = 2.2; sx.beginPath(); sx.moveTo(x - 90, y - 42); sx.lineTo(x, y); sx.stroke(); } }
    sx.globalAlpha = 1;
  };

  // a phone swings round to face you as its section scrolls by
  const lean = (el, q) => { el.style.setProperty('--ry', (lerp(-30, 16, clamp(q * 1.5)) + tilt.x * 7).toFixed(2) + 'deg'); el.style.setProperty('--rx', (lerp(10, -4, clamp(q * 1.5)) - tilt.y * 5).toFixed(2) + 'deg'); };

  const frame = t => {
    requestAnimationFrame(frame);
    sy = scrollY; vel = lerp(vel, sy - last, .18); last = sy;
    if (!steer) { aim.x = Math.sin(t / 2300) * .55; aim.y = Math.cos(t / 3100) * .4; }
    tilt.x = lerp(tilt.x, aim.x, .07); tilt.y = lerp(tilt.y, aim.y, .07);
    dawn = zDawn ? Math.max(morn, clamp((sy + vh - zDawn.top) / (vh * .9)) * clamp((zDawn.top + zDawn.h - sy - vh * .7) / (vh * .3))) : morn;
    document.documentElement.style.setProperty('--dawn', dawn.toFixed(3));
    drawSky(t);

    const hs = !!zHero && seen(zHero);
    if (zHero && hs !== heroSeen) { heroSeen = hs; game.set(mode === 'play' && hs); }
    if (hs) { stage.style.setProperty('--ry', (tilt.x * 13).toFixed(2) + 'deg'); stage.style.setProperty('--rx', (tilt.y * -9).toFixed(2) + 'deg'); }
    for (const b of bits) if (seen(b.z)) b.el.style.translate = `${(tilt.x * b.d * .6).toFixed(1)}px ${((.5 - through(b.z)) * b.d * 3 + tilt.y * b.d * .4).toFixed(1)}px`;
    if (band) band.style.setProperty('--v', clamp(vel * .1, -4, 4).toFixed(2));

    const p = zStory ? clamp((sy - zStory.top) / (zStory.h - vh)) : 0;
    boost = lerp(boost, p > .74 && p < .93 ? 1 : 0, .08);
    if (zStory && p !== lastP) {
      lastP = p; story.style.setProperty('--p', p.toFixed(4)); story.classList.toggle('done', p > .94);
      for (const a of acts) {
        const k = clamp((p - a.i[0]) / (a.i[1] - a.i[0]));
        a.el.style.setProperty('--i', (a.back ? outBack(k) : outCubic(k)).toFixed(3));
        if (a.o) a.el.style.setProperty('--o', clamp((p - a.o[0]) / (a.o[1] - a.o[0])).toFixed(3));
      }
    }

    for (const a of apps) if (seen(a)) {
      const q = through(a); lean(a.stage, q);
      if (a.ghost) a.ghost.style.transform = `translate3d(${(-q * 55).toFixed(2)}%,0,0)`; else a.el.style.setProperty('--q', q.toFixed(3));
    }
    if (wide.matches) for (const z of rows) z.el.style.setProperty('--q', outCubic(clamp((sy + vh * .9 - z.top) / (vh * .55))).toFixed(3));
    if (mouse) { dx = lerp(dx, mx, .22); dy = lerp(dy, my, .22); dot.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) scale(${big ? 3.4 : 1})`; dot.style.opacity = big ? .35 : .9; }
  };

  // screenshots tilt like a carousel as you swipe them on a phone
  const flow = () => { if (!wide.matches) for (const { el } of rows) { const mid = el.getBoundingClientRect().left + el.clientWidth / 2; for (const li of el.children) { const r = li.getBoundingClientRect(), c = clamp((r.left + r.width / 2 - mid) / r.width, -1.4, 1.4); li.style.setProperty('--c', c.toFixed(3)); li.style.setProperty('--a', Math.abs(c).toFixed(3)); } } };
  rows.forEach(r => r.el.addEventListener('scroll', flow, { passive: true }));

  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mouse = steer = true; mx = e.clientX; my = e.clientY; aim.x = mx / vw * 2 - 1; aim.y = my / vh * 2 - 1; big = !!e.target.closest('a,button,.apps,.app'); }, { passive: true });
  addEventListener('deviceorientation', e => { if (e.gamma == null || mouse) return; steer = true; aim.x = clamp(e.gamma / 28, -1, 1); aim.y = clamp((e.beta - 45) / 28, -1, 1); }, { passive: true });
  addEventListener('pointerdown', e => { const r = document.createElement('i'); r.className = 'rip'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.append(r); r.onanimationend = () => r.remove(); }, { passive: true });
  new ResizeObserver(() => { measure(); flow(); }).observe(document.body);
  addEventListener('resize', () => { measure(); flow(); });
  measure(); flow(); requestAnimationFrame(frame);
})();
