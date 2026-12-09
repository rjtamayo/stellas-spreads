/* =========================================================================
   Stella's Spreads: interactions & scroll-triggered 3D motion
   Approach: zero dependencies (IntersectionObserver + CSS transforms + rAF).
   Everything motion-related is skipped when prefers-reduced-motion is set.
   ========================================================================= */
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- 1. Header state + mobile nav ---------- */
  const header = $('.site-header');
  const toggle = $('.nav-toggle');
  const fab = $('.fab');

  const setNav = (open) => {
    document.body.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  };
  toggle.addEventListener('click', () => setNav(!document.body.classList.contains('nav-open')));
  $$('.site-nav a').forEach((a) => a.addEventListener('click', () => setNav(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setNav(false); });

  /* ---------- 2. Scroll reveal (3D entrances) ---------- */
  const revealEls = $$('[data-reveal]');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------- 3. Scroll-linked effects (one rAF loop, only for visible targets) ---------- */
  const depthEls = $$('[data-depth]');
  const campaign = $('[data-campaign]');
  const visible = new Set();

  if (!reduceMotion && 'IntersectionObserver' in window) {
    const vis = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      requestTick();
    });
    [...depthEls, campaign].filter(Boolean).forEach((el) => vis.observe(el));
  }

  let ticking = false;
  const pointer = { x: 0, y: 0 }; // -1..1, hero stage only
  const showcase = initShowcase(); // §10, defined below (hoisted)
  const gift = initGift();         // §11
  const timeline = initTimeline(); // §12

  function update() {
    ticking = false;
    const vh = window.innerHeight;
    const y = window.scrollY;

    header.classList.toggle('is-scrolled', y > 24);
    fab.classList.toggle('is-visible', y > vh * 0.8);
    if (showcase) showcase.update(vh);

    if (reduceMotion) return;
    if (gift) gift(vh);
    if (timeline) timeline(vh);

    visible.forEach((el) => {
      const r = el.getBoundingClientRect();
      // progress: -1 when element enters from bottom, +1 when it leaves at top
      const p = Math.max(-1, Math.min(1, (vh / 2 - (r.top + r.height / 2)) / (vh / 2 + r.height / 2)));

      if (el === campaign) {
        // Banner tilts back as it enters, flattens at centre, tilts forward on exit
        el.style.setProperty('--crx', `${(-p * 10).toFixed(2)}deg`);
        el.style.setProperty('--cs', (1 - Math.abs(p) * 0.06).toFixed(3));
        return;
      }
      const d = parseFloat(el.dataset.depth) || 1;
      const ty = -p * 40 * d;
      const px = pointer.x * 18 * d;
      const py = pointer.y * 12 * d;
      el.style.transform =
        `translate3d(${px.toFixed(1)}px, ${(ty + py).toFixed(1)}px, ${(d * 30).toFixed(0)}px) ` +
        `rotateY(${(pointer.x * 10 * d).toFixed(2)}deg) rotateX(${(-pointer.y * 8 * d + p * 6).toFixed(2)}deg)`;
    });
  }
  function requestTick() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }
  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', requestTick, { passive: true });
  update();

  /* ---------- 4. Hero stage: pointer-driven depth ---------- */
  const stage = $('[data-stage]');
  if (stage && finePointer && !reduceMotion) {
    const hero = stage.closest('.hero');
    hero.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
      pointer.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      pointer.x = Math.max(-1, Math.min(1, pointer.x));
      pointer.y = Math.max(-1, Math.min(1, pointer.y));
      requestTick();
    });
    hero.addEventListener('pointerleave', () => { pointer.x = 0; pointer.y = 0; requestTick(); });
  }

  /* ---------- 5. Card tilt (rotateX / rotateY toward the pointer) ---------- */
  if (finePointer && !reduceMotion) {
    $$('[data-tilt]').forEach((card) => {
      const MAX = card.classList.contains('product-card') ? 16 : 6;
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.classList.add('is-tilting');
        card.style.setProperty('--rx', `${(-y * MAX).toFixed(2)}deg`);
        card.style.setProperty('--ry', `${(x * MAX).toFixed(2)}deg`);
        if (card.classList.contains('about-card')) {
          card.style.transform = `perspective(1000px) rotateX(${(-y * MAX).toFixed(2)}deg) rotateY(${(x * MAX).toFixed(2)}deg)`;
        }
      });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('is-tilting');
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
        if (card.classList.contains('about-card')) card.style.transform = '';
      });
    });
  }

  /* ---------- 6. Squeezie / Jar format toggle (3D flip) ---------- */
  $$('.format-toggle').forEach((group) => {
    const card = group.closest('.product-card');
    group.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-format]');
      if (!btn) return;
      const isJar = btn.dataset.format === 'jar';
      card.classList.toggle('show-jar', isJar);
      $$('button', group).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    });
  });

  /* ---------- 7. Prefill the inquiry form from product / package CTAs ---------- */
  const form = $('#inquiry-form');
  const typeSel = $('#f-type');
  const flavorSel = $('#f-flavor');
  const selectByText = (sel, text) => {
    const opt = [...sel.options].find((o) => o.text.toLowerCase().startsWith(text.toLowerCase()));
    if (opt) sel.value = opt.value;
  };
  $$('[data-order]').forEach((a) => a.addEventListener('click', () => {
    selectByText(typeSel, a.dataset.order.includes('Gift') ? 'Gift' : 'Retail');
    selectByText(flavorSel, a.dataset.order);
  }));
  $$('[data-inquiry]').forEach((a) => a.addEventListener('click', () => selectByText(typeSel, a.dataset.inquiry)));

  /* ---------- 8. Inquiry form → Messenger (no backend required) ----------
     TODO (optional): swap for Formspree / your own endpoint by POSTing FormData here. */
  const MESSENGER_URL = 'https://m.me/stellasspread'; // TODO: verify Messenger username
  const status = $('.form-status', form);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const name = (data.get('name') || '').trim();
    if (!name) {
      status.textContent = 'Please enter your name so we know who to reply to.';
      $('#f-name').focus();
      return;
    }
    const lines = [
      `Hi Stella's Spreads! I'm ${name}.`,
      `Interested in: ${data.get('type')}`,
      `Flavor: ${data.get('flavor')}`,
      data.get('location') && `Location: ${data.get('location')}`,
      data.get('phone') && `Mobile: ${data.get('phone')}`,
      data.get('message') && `Message: ${data.get('message')}`,
    ].filter(Boolean);
    const text = lines.join('\n');

    let copied = false;
    try { await navigator.clipboard.writeText(text); copied = true; } catch (_) { /* clipboard blocked */ }

    window.open(`${MESSENGER_URL}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    status.textContent = copied
      ? 'Message copied! Paste it in the Messenger chat that just opened.'
      : 'Messenger opened. Please type or paste your inquiry there.';
  });

  /* ---------- 9. Footer year ---------- */
  const yr = $('[data-year]');
  if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- 10. Scroll-driven flavor showcase (Our Story) ----------
     The .sv track is N "screens" tall; its sticky stage stays pinned. Scroll progress p runs
     0 → N-1. The nearest flavor is shown; the distance d to it (-.5..+.5) drives a rotateY that
     is flat near the middle (hold) and edge-on (90°) at the half-way point, which is exactly
     when the flavor swaps, so the change is hidden by the spin. */
  function initShowcase() {
    const root = $('[data-showcase]');
    if (!root) return null;
    const section = root.closest('section');
    const slides = $$('.sv-slide', root);
    const spin = $('.sv-spin', root);
    const bigname = $('[data-sv-bigname]', root);
    const info = $('.sv-info', root);
    const elIndex = $('[data-sv-index]', root);
    const elName = $('[data-sv-name]', root);
    const elDesc = $('[data-sv-desc]', root);
    const dots = $$('[data-sv-go]', root);
    const N = slides.length;
    let current = 0;

    const particles = initParticles($('.sv-particles', root), root);

    function setActive(i) {
      if (i === current) return;
      slides[current].classList.remove('is-active');
      slides[i].classList.add('is-active');
      const s = slides[i].dataset;
      section.style.setProperty('--sv-accent', s.accent);
      elIndex.textContent = String(i + 1).padStart(2, '0');
      elName.innerHTML = s.name;
      elDesc.textContent = s.desc;
      bigname.innerHTML = s.name;
      dots.forEach((d, k) => (k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
      info.classList.remove('is-swapping'); void info.offsetWidth; info.classList.add('is-swapping');
      root.classList.add('is-started');
      if (particles) particles.burst(s.accent);
      current = i;
    }

    // Click a dot → scroll to that flavor's "hold" position
    dots.forEach((btn) => btn.addEventListener('click', () => {
      const i = +btn.dataset.svGo;
      const total = root.offsetHeight - window.innerHeight;
      const top = root.getBoundingClientRect().top + window.scrollY + (total * i) / (N - 1);
      window.scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
    }));

    return {
      update(vh) {
        const r = root.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) return; // far off-screen: skip
        const total = r.height - vh;
        const prog = Math.max(0, Math.min(1, -r.top / total)) * (N - 1);
        const idx = Math.round(prog);
        setActive(idx);
        if (reduceMotion) return;
        const d = prog - idx;                                  // -0.5 … 0.5
        const e = Math.sign(d) * Math.pow(Math.abs(d) * 2, 3); // eased: flat hold, fast spin
        const rot = e * 90;
        const scale = 1 - Math.abs(e) * 0.18;
        spin.style.transform = `rotateY(${rot.toFixed(2)}deg) rotateZ(${(e * -6).toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        bigname.style.transform = `translateX(${(-d * 30).toFixed(2)}%)`;
        bigname.style.opacity = (1 - Math.abs(e) * 0.8).toFixed(2);
      },
    };
  }

  /* Soft, sparse particles: ~24 drifting dots + a few sparkles; a small burst on flavor change.
     Runs only while the showcase is on screen; skipped entirely for reduced motion. */
  function initParticles(canvas, root) {
    if (!canvas || reduceMotion || !canvas.getContext) return null;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0, h = 0, running = false, raf = 0, inView = false;
    const hexToRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    let color = hexToRgb('#d13b6f'), target = color.slice();
    const GOLD = [227, 154, 45];

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const rand = (a, b) => a + Math.random() * (b - a);
    const make = (burst) => ({
      x: burst ? w * 0.43 : rand(0, w), y: burst ? h * 0.5 : rand(0, h),
      vx: burst ? rand(-1.6, 1.6) : rand(-0.12, 0.12), vy: burst ? rand(-1.8, 1) : rand(-0.35, -0.08),
      r: burst ? rand(1.5, 3.5) : rand(1.2, 3.6), a: burst ? 0.8 : rand(0.15, 0.5),
      life: burst ? 1 : Infinity, sparkle: Math.random() < (burst ? 0.35 : 0.18), ph: rand(0, 6.28),
    });
    let dotsArr = [], burstArr = [];

    function star(x, y, s) {
      ctx.beginPath();
      ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
      ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
    }
    function frame(t) {
      color = color.map((c, i) => c + (target[i] - c) * 0.06);
      ctx.clearRect(0, 0, w, h);
      const draw = (p) => {
        const tw = p.sparkle ? 0.55 + 0.45 * Math.sin(t / 500 + p.ph) : 1;
        const [r, g, b] = p.sparkle ? GOLD : color;
        ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${(p.a * tw * Math.min(1, p.life)).toFixed(3)})`;
        if (p.sparkle) star(p.x, p.y, p.r * 2.2);
        else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
      };
      dotsArr.forEach((p) => {
        p.x += p.vx + Math.sin(t / 1800 + p.ph) * 0.15; p.y += p.vy;
        if (p.y < -10) { p.y = h + 10; p.x = rand(0, w); }
        draw(p);
      });
      burstArr = burstArr.filter((p) => (p.life -= 0.016) > 0);
      burstArr.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.02; draw(p); });
      raf = running ? requestAnimationFrame(frame) : 0;
    }
    const start = () => { if (!running) { running = true; resize(); raf = requestAnimationFrame(frame); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    resize();
    const count = w < 500 ? 16 : 24;
    dotsArr = Array.from({ length: count }, () => make(false));
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; inView ? start() : stop(); }).observe(root);
    window.addEventListener('resize', () => running && resize(), { passive: true });
    document.addEventListener('visibilitychange', () => (document.hidden || !inView ? stop() : start()));

    return {
      burst(hex) {
        target = hexToRgb(hex);
        for (let i = 0; i < 12; i++) burstArr.push(make(true));
      },
    };
  }

  /* ---------- 11. Gift box: jars rise out of the box as it scrolls in ----------
     p = 0 when the stage enters the bottom of the screen, 1 when it is ~60% up.
     Each jar gets a staggered, eased share of that progress (--e), read by CSS. */
  function initGift() {
    const stage = $('[data-gift]');
    if (!stage) return null;
    const jars = $$('.gift-jar', stage);
    const easeOutBack = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
    if (reduceMotion) return null; // CSS shows the final arrangement
    return (vh) => {
      const r = stage.getBoundingClientRect();
      if (r.top > vh || r.bottom < 0) return;
      const p = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.75)));
      stage.style.setProperty('--p', p.toFixed(3));
      jars.forEach((jar, i) => {
        const order = [2, 1, 3, 0, 4].indexOf(i); // middle jar first, then outward
        const t = Math.max(0, Math.min(1, (p - 0.15 - order * 0.08) / 0.5));
        jar.style.setProperty('--e', easeOutBack(t).toFixed(3));
      });
    };
  }

  /* ---------- 12. Why Stella's timeline: fill line + step activation ---------- */
  function initTimeline() {
    const tl = $('[data-timeline]');
    if (!tl) return null;
    const steps = $$('.tl-step', tl);
    const fill = $('.tl-fill', tl);
    if (reduceMotion) { steps.forEach((s) => s.classList.add('is-active')); return null; }
    return (vh) => {
      const r = tl.getBoundingClientRect();
      if (r.top > vh || r.bottom < 0) return;
      const p = Math.max(0, Math.min(1, (vh * 0.6 - r.top) / r.height));
      fill.style.transform = 'scaleY(' + p.toFixed(4) + ')';
      steps.forEach((s) => {
        const node = s.querySelector('.tl-node').getBoundingClientRect();
        s.classList.toggle('is-active', (node.top + node.height / 2 - r.top) / r.height <= p + 0.001);
      });
    };
  }
})();
