/* ============================================================
   Yashika & Vidur — Main Invite
   Intro (wax-sealed envelope) · Hero (garden courtyard) ·
   Scratch the date · Invitation
   Patterns follow khushi-weds-rajbir: the dates gate, the sealed
   way on, the pointerup-opened plate.
   ============================================================ */

const CFG = { reducedMotion: false };

/* ── THE DATES GATE ──
   The invitation's words may animate only once the date has been struck.
   Opens exactly once; anything waiting runs at that moment. */
const DATES_GATE = (function () {
  let open = false;
  const waiting = [];
  return {
    get isOpen() { return open; },
    open() {
      if (open) return;
      open = true;
      while (waiting.length) { try { waiting.shift()(); } catch (_) {} }
    },
    whenOpen(fn) { if (open) fn(); else waiting.push(fn); }
  };
})();

/* ── THE WAY ON ──
   Until the foil is off and the plate is pressed, the invitation is taken
   out of the document, so the page ends at the scratch card. Applied by
   the script only — a page whose JS never ran is the whole invitation. */
const JOURNEY = (function () {
  let open = false;
  return {
    get isOpen() { return open; },
    seal() { if (!open) document.body.classList.add('is-sealed'); },
    open() {
      if (open) return;
      open = true;
      document.body.classList.remove('is-sealed');
      window.dispatchEvent(new Event('resize'));
    }
  };
})();


/* ============================================================
   THE HAND-OFF  (see "the hand-off as the page moves" in style.css)
   --out runs 0 → 1 over the last stretch of a section leaving the top
   of the screen. One rAF-throttled scroll listener for both sections.
============================================================ */
function initHandoff() {
  if (CFG.reducedMotion) return;
  const sections = ['hero', 'scratchSection']
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  if (!sections.length) return;
  let queued = false;
  const update = () => {
    queued = false;
    const vh = window.innerHeight || 1;
    for (const el of sections) {
      const r = el.getBoundingClientRect();
      /* 0 until the section's bottom rises past 85% of the screen,
         1 when it is at 25% */
      const out = Math.min(1, Math.max(0, (vh * 0.85 - r.bottom) / (vh * 0.6)));
      el.style.setProperty('--out', out.toFixed(3));
    }
  };
  const onScroll = () => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(update);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
}


/* ============================================================
   SECTION 1 — INTRO  (the wax-sealed envelope)
   The film is silent, so a muted play needs no activation and the flap
   starts lifting on pointerdown. When it ends, a blush veil comes up over
   the envelope, the envelope is removed behind it, and the veil lifts onto
   the garden.
============================================================ */
function lockScroll(on) {
  document.documentElement.style.overflow = on ? 'hidden' : '';
  document.body.style.overflow = on ? 'hidden' : '';
}

/* a beat on the open envelope before the veil takes it */
const INTRO_HOLD_MS = 250;

function initIntro() {
  const screen = document.getElementById('introScreen');
  if (!screen) { revealHero(); MUSIC.armOnly(); return; }

  const video     = document.getElementById('introVideo');
  const beginBtn  = document.getElementById('beginButton');
  const beginMain = beginBtn ? beginBtn.querySelector('.begin-main') : null;
  const veil      = document.getElementById('blushVeil');

  let begun = false;
  let ready = true;
  let finished = false;
  let touchHandled = false;

  lockScroll(true);

  const finish = () => {
    if (finished) return;
    finished = true;
    /* veil up FIRST, envelope removed behind it — a cross-fade of the two
       would flash the garden through the gap */
    if (veil) veil.classList.add('is-active');
    revealHero();
    window.setTimeout(() => screen.classList.add('is-fading'), 520);
    window.setTimeout(() => {
      try { video && video.pause(); } catch (_) {}
      screen.remove();
    }, 1100);
    window.setTimeout(() => {
      if (veil) veil.remove();
      lockScroll(false);
    }, 1700);
  };

  /* film missing or broken — no gate at all */
  const skip = () => {
    if (finished) return;
    finished = true;
    screen.remove();
    if (veil) veil.remove();
    lockScroll(false);
    revealHero();
    MUSIC.armOnly();
  };

  const begin = () => {
    if (begun) return;
    begun = true;
    MUSIC.start();
    screen.classList.add('is-opening');
    if (beginBtn) beginBtn.classList.add('is-hidden');

    if (!video) { finish(); return; }
    try { video.currentTime = 0; } catch (_) {}
    video.muted = true;
    video.playsInline = true;
    const p = video.play();
    if (p && p.catch) p.catch(() => finish());

    video.addEventListener('ended', () => window.setTimeout(finish, INTRO_HOLD_MS), { once: true });
    /* safety fallback */
    window.setTimeout(finish, 3200);
  };

  const setReady = () => {
    ready = true;
    if (beginBtn) { beginBtn.disabled = false; beginBtn.classList.remove('is-loading'); }
    if (beginMain) beginMain.textContent = 'Tap to open';
  };

  // Set ready immediately so no stuck state
  setReady();

  if (video) {
    video.muted = true;
    video.playsInline = true;
    video.src = 'assets/intro/intro.mp4?v=3';
    try { video.load(); } catch (_) {}
    if (video.readyState >= 2) setReady();
    else video.addEventListener('loadeddata', setReady, { once: true });
    video.addEventListener('error', skip, { once: true });
  }

  const gestureStart = () => { touchHandled = true; begin(); };
  const musicOnRelease = () => { if (begun) MUSIC.start(); };

  screen.addEventListener('pointerup', musicOnRelease, { passive: true });
  screen.addEventListener('touchend', musicOnRelease, { passive: true });
  screen.addEventListener('pointerdown', gestureStart, { passive: true });
  screen.addEventListener('touchend', gestureStart, { passive: true });
  screen.addEventListener('click', begin);
  if (beginBtn) beginBtn.addEventListener('click', (e) => { e.stopPropagation(); begin(); });
  screen.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); begin(); }
  });
}


/* ============================================================
   SECTION 2 — HERO  (the garden courtyard)
   The film starts as the veil begins to lift and then loops for good —
   the seam is baked into the file (see index.html).
============================================================ */
let heroRevealed = false;

/* the veil is at full ~510ms in; start the garden as it begins to lift */
const FILM_HOLD_MS = 760;
/* the scroll cue arrives once "New Delhi" has tracked in (4.3s + 1.5s) */
const CUE_AFTER_MS = 5600;

function revealHero() {
  if (heroRevealed) return;
  heroRevealed = true;
  const hero = document.getElementById('hero');
  if (!hero) return;
  hero.classList.add('is-animated');
  const controls = document.getElementById('siteControls');
  if (controls) window.setTimeout(() => controls.classList.add('is-on'), CFG.reducedMotion ? 0 : 1600);

  const film = document.getElementById('heroBg');
  if (film) {
    window.setTimeout(() => {
      try { film.currentTime = 0; } catch (_) {}
      const p = film.play();
      if (p && p.catch) p.catch(() => {});
    }, CFG.reducedMotion ? 0 : FILM_HOLD_MS);
  }
  window.setTimeout(() => hero.classList.add('is-cue'), CFG.reducedMotion ? 0 : CUE_AFTER_MS);
}

function drawTrackedCanvasText(ctx, text, x, y, tracking) {
  if (!tracking) {
    ctx.fillText(text, x, y);
    return;
  }
  const chars = Array.from(text);
  let totalW = 0;
  const widths = chars.map((ch) => {
    const w = ctx.measureText(ch).width;
    totalW += w;
    return w;
  });
  totalW += tracking * Math.max(0, chars.length - 1);
  let cx = x - totalW / 2;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cx, y);
    cx += widths[i] + tracking;
  }
  ctx.textAlign = prevAlign;
}

function measureTrackedWidth(ctx, text, tracking) {
  if (!tracking) return ctx.measureText(text).width;
  const chars = Array.from(text);
  let w = 0;
  for (let i = 0; i < chars.length; i++) w += ctx.measureText(chars[i]).width;
  return w + tracking * Math.max(0, chars.length - 1);
}

function renderHeroLineAsImg(el, opts) {
  if (!el) return;
  const rawText = el.dataset.rawText || el.textContent.trim();
  if (!rawText) return;
  el.dataset.rawText = rawText;

  const cs = getComputedStyle(el);
  const fontSize = parseFloat(cs.fontSize);
  if (!fontSize || fontSize <= 0) return;

  const text = opts.uppercase ? rawText.toUpperCase() : rawText;
  const tracking = opts.letterSpacingEm ? opts.letterSpacingEm * fontSize : 0;
  const fontSpec = `${opts.fontStyle || 'normal'} ${opts.fontWeight || '400'} ${fontSize}px ${opts.fontFamily}`;

  const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 3), 4);
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) return;
  probe.font = fontSpec;

  const textW = measureTrackedWidth(probe, text, tracking);
  const padX = Math.ceil(fontSize * (opts.padXEm || 0.35));
  const padY = Math.ceil(fontSize * (opts.padYEm || 0.35));
  const boxH = Math.ceil(fontSize * (opts.lineHeight || 1.15));
  const cssW = Math.ceil(textW + padX * 2);
  const cssH = Math.ceil(boxH + padY * 2);

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(cssW * dpr));
  canvas.height = Math.max(1, Math.round(cssH * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(dpr, dpr);
  ctx.font = fontSpec;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.color;

  const cx = cssW / 2;
  const cy = cssH / 2;

  // Soft ivory halo baked directly into the PNG so forced dark mode cannot invert it
  const shadows = opts.shadows || [
    { blur: 10, color: 'rgba(255, 250, 243, 0.90)' },
    { blur: 3, color: 'rgba(255, 250, 243, 0.96)' }
  ];
  for (let i = 0; i < shadows.length; i++) {
    ctx.save();
    ctx.shadowColor = shadows[i].color;
    ctx.shadowBlur = shadows[i].blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    drawTrackedCanvasText(ctx, text, cx, cy, tracking);
    ctx.restore();
  }
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  drawTrackedCanvasText(ctx, text, cx, cy, tracking);

  const img = document.createElement('img');
  img.className = opts.imgClass || 'hero-text-img';
  img.src = canvas.toDataURL('image/png');
  img.alt = rawText;
  img.draggable = false;
  img.style.width = cssW + 'px';
  if (!opts.flexFit) {
    img.style.height = cssH + 'px';
    img.style.marginTop = -padY + 'px';
    img.style.marginBottom = -padY + 'px';
  }

  el.textContent = '';
  el.appendChild(img);
}

function renderScratchTypographyImages() {
  const sec = document.getElementById('scratchSection');
  if (!sec) return;

  const eyebrow = sec.querySelector('.sh-eyebrow');
  renderHeroLineAsImg(eyebrow, {
    fontFamily: '"Great Vibes", "Pinyon Script", cursive',
    fontWeight: '400',
    lineHeight: 1.05,
    padXEm: 0.45,
    padYEm: 0.4,
    color: '#7e1c40',
    shadows: [
      { blur: 14, color: 'rgba(255, 250, 243, 0.90)' },
      { blur: 3, color: 'rgba(255, 250, 243, 0.95)' }
    ]
  });

  const labels = sec.querySelectorAll('.sc-label');
  for (let i = 0; i < labels.length; i++) {
    renderHeroLineAsImg(labels[i], {
      fontFamily: '"Cinzel", "Times New Roman", serif',
      fontWeight: '600',
      uppercase: true,
      letterSpacingEm: 0.28,
      lineHeight: 1.2,
      padXEm: 0.4,
      padYEm: 0.35,
      color: '#6e1a2e',
      shadows: [
        { blur: 10, color: 'rgba(255, 250, 243, 0.95)' },
        { blur: 2, color: 'rgba(255, 250, 243, 0.95)' }
      ]
    });
  }

  const hints = sec.querySelectorAll('.scratch-hint');
  for (let i = 0; i < hints.length; i++) {
    if (hints[i].closest('.scratch-aperture.is-revealed')) continue;
    renderHeroLineAsImg(hints[i], {
      imgClass: 'scratch-hint-img',
      flexFit: true,
      fontFamily: '"Cinzel", "Times New Roman", serif',
      fontWeight: '700',
      uppercase: true,
      letterSpacingEm: 0.2,
      lineHeight: 1.2,
      padXEm: 0.3,
      padYEm: 0.35,
      color: '#4c0f1f',
      shadows: [
        { blur: 10, color: 'rgba(255, 240, 214, 0.88)' },
        { blur: 2, color: 'rgba(255, 244, 224, 0.95)' }
      ]
    });
  }
}

function renderHeroTypographyImages() {
  const hero = document.getElementById('hero');
  if (!hero) return;
  const eyebrow = hero.querySelector('.hero-eyebrow');
  const groom = hero.querySelector('.hn-line--groom');
  const amp = hero.querySelector('.hn-amp');
  const bride = hero.querySelector('.hn-line--bride');
  const place = hero.querySelector('.hero-place');

  renderHeroLineAsImg(eyebrow, {
    fontFamily: '"Cinzel", "Times New Roman", serif',
    fontWeight: '700',
    uppercase: true,
    letterSpacingEm: 0.3,
    lineHeight: 1.2,
    padXEm: 0.4,
    padYEm: 0.4,
    color: '#4c0f1f',
    shadows: [
      { blur: 8, color: 'rgba(255, 250, 243, 0.98)' },
      { blur: 2, color: 'rgba(255, 250, 243, 0.95)' }
    ]
  });

  const nameShadows = [
    { blur: 22, color: 'rgba(255, 250, 243, 0.85)' },
    { blur: 10, color: 'rgba(255, 250, 243, 0.92)' },
    { blur: 2, color: 'rgba(255, 250, 243, 0.96)' }
  ];

  renderHeroLineAsImg(groom, {
    fontFamily: '"Great Vibes", "Pinyon Script", cursive',
    fontWeight: '400',
    lineHeight: 1.08,
    padXEm: 0.55,
    padYEm: 0.45,
    color: '#7e1c40',
    shadows: nameShadows
  });

  renderHeroLineAsImg(amp, {
    fontFamily: '"Cormorant Garamond", Georgia, serif',
    fontStyle: 'italic',
    fontWeight: '600',
    lineHeight: 1.0,
    padXEm: 0.4,
    padYEm: 0.35,
    color: '#8a6431',
    shadows: nameShadows
  });

  renderHeroLineAsImg(bride, {
    fontFamily: '"Great Vibes", "Pinyon Script", cursive',
    fontWeight: '400',
    lineHeight: 1.08,
    padXEm: 0.55,
    padYEm: 0.45,
    color: '#7e1c40',
    shadows: nameShadows
  });

  renderHeroLineAsImg(place, {
    fontFamily: '"Cinzel", "Times New Roman", serif',
    fontWeight: '700',
    uppercase: true,
    letterSpacingEm: 0.28,
    lineHeight: 1.2,
    padXEm: 0.4,
    padYEm: 0.4,
    color: '#4c0f1f',
    shadows: [
      { blur: 8, color: 'rgba(255, 250, 243, 0.98)' },
      { blur: 2, color: 'rgba(255, 250, 243, 0.95)' }
    ]
  });
}

function initHero() {
  const film = document.getElementById('heroBg');
  if (film) {
    film.muted = true;
    film.playsInline = true;
    film.loop = true;
  }

  const runRender = () => {
    const loads = [];
    if (document.fonts && document.fonts.load) {
      loads.push(document.fonts.load('600 16px "Cinzel"').catch(() => {}));
      loads.push(document.fonts.load('700 16px "Cinzel"').catch(() => {}));
      loads.push(document.fonts.load('400 48px "Great Vibes"').catch(() => {}));
      loads.push(document.fonts.load('italic 600 32px "Cormorant Garamond"').catch(() => {}));
    }
    const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.all([ready].concat(loads)).then(() => {
      renderHeroTypographyImages();
      renderScratchTypographyImages();
    });
  };

  runRender();
  let lastHeroW = 0;
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const hero = document.getElementById('hero');
      const w = hero ? hero.clientWidth : 0;
      if (w && Math.abs(w - lastHeroW) > 6) {
        lastHeroW = w;
        renderHeroTypographyImages();
        renderScratchTypographyImages();
      }
    }, 150);
  });
}


/* ============================================================
   SECTION 3 — SCRATCH THE DATE
============================================================ */
function initScratch() {
  const section   = document.getElementById('scratchSection');
  const apertures = section ? Array.from(section.querySelectorAll('.scratch-aperture')) : [];
  const cta       = document.getElementById('dateCta');
  let plateTouched = false;
  let anyRevealed  = false;

  if (!section || !apertures.length) { DATES_GATE.open(); JOURNEY.open(); return; }

  JOURNEY.seal();

  /* scratch_layer.webp is the foil, drawn on the frame's own 941x1672
     canvas; its ink sits in this box, which is the aperture it was made
     for. Only that box is drawn, stretched to the oval. */
  const FOIL_SRC = { x: 93, y: 674, w: 756, h: 308 };
  const foilImg = new Image();
  let foilLoaded = false;
  foilImg.onload = () => { foilLoaded = true; };
  foilImg.src = 'assets/scratch/scratch_layer.webp?v=1';

  /* the aperture is ~2.4x wider than tall */
  const GRID_W = 36;
  const GRID_H = 15;
  const REVEAL_AT = 0.58;
  const GRAIN_TINTS = [[246, 222, 196], [214, 168, 128], [176, 120, 92]];

  /* ── blossom over the section ──
     Drawn, not loaded: soft five-tone petals in the blush and rose of the
     background's own peonies, tumbling as they fall. */
  const petalCanvas = document.getElementById('petalCanvas');
  const PETAL_TONES = ['#f6c9d2', '#f0b3c0', '#fbe1e3', '#e99aae', '#fff1ea'];
  const PETAL_CAP = 40;
  let pctx = null, pW = 0, pH = 0, petals = [], petalFrame = 0;
  let petalStart = 0, lastFrame = 0, spawnAcc = 0;
  let sprites = [];

  function sizePetalCanvas() {
    if (!petalCanvas) return false;
    const w = section.offsetWidth, h = section.offsetHeight;
    if (w < 4 || h < 4) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    pW = w; pH = h;
    petalCanvas.width = Math.round(w * dpr);
    petalCanvas.height = Math.round(h * dpr);
    pctx = petalCanvas.getContext('2d');
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }

  function bakeSprites() {
    sprites = PETAL_TONES.map((tone) => {
      const c = document.createElement('canvas');
      c.width = 40; c.height = 40;
      const g = c.getContext('2d');
      g.translate(20, 20);
      const grad = g.createLinearGradient(-12, -14, 12, 14);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, tone);
      grad.addColorStop(1, tone);
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(0, -15);
      g.bezierCurveTo(12, -12, 13, 6, 0, 15);
      g.bezierCurveTo(-13, 6, -12, -12, 0, -15);
      g.fill();
      g.strokeStyle = 'rgba(180, 80, 110, 0.18)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(0, -12);
      g.quadraticCurveTo(1.5, 0, 0, 12);
      g.stroke();
      return c;
    });
  }

  function spawnPetal() {
    const s = 8 + Math.random() * 9;
    petals.push({
      x: Math.random() * pW,
      y: -20,
      s,
      vy: 0.9 + Math.random() * 0.9,
      sway: 0.6 + Math.random() * 1.2,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.05,
      flip: Math.random() * Math.PI * 2,
      sprite: sprites[Math.floor(Math.random() * sprites.length)]
    });
  }

  function stepPetals(now) {
    if (!pctx) { petalFrame = 0; return; }
    const dt = lastFrame ? Math.min(50, now - lastFrame) : 16;
    lastFrame = now;
    const running = now - petalStart;
    /* six seconds of fall, tapering off over the last two */
    const rate = running < 4000 ? 7 : running < 6000 ? 7 * (1 - (running - 4000) / 2000) : 0;
    spawnAcc += rate * dt / 1000;
    while (spawnAcc >= 1 && petals.length < PETAL_CAP) { spawnPetal(); spawnAcc -= 1; }
    if (spawnAcc > 1) spawnAcc = 1;

    pctx.clearRect(0, 0, pW, pH);
    const k = dt / 16.67;
    const next = [];
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      p.phase += 0.03 * k;
      p.flip += 0.06 * k;
      p.rot += p.vr * k;
      p.y += p.vy * k;
      p.x += Math.sin(p.phase) * p.sway * 0.6 * k;
      if (p.y > pH + 24) continue;
      pctx.save();
      pctx.translate(p.x, p.y);
      pctx.rotate(p.rot);
      pctx.scale(Math.max(0.25, Math.abs(Math.cos(p.flip))), 1);
      pctx.globalAlpha = 0.92;
      pctx.drawImage(p.sprite, -p.s / 2, -p.s / 2, p.s, p.s);
      pctx.restore();
      next.push(p);
    }
    petals = next;
    if (petals.length || rate > 0) petalFrame = requestAnimationFrame(stepPetals);
    else { petalFrame = 0; pctx.clearRect(0, 0, pW, pH); }
  }

  function startPetalShower() {
    if (CFG.reducedMotion || !sizePetalCanvas()) return;
    bakeSprites();
    petalStart = performance.now();
    lastFrame = 0;
    if (!petalFrame) petalFrame = requestAnimationFrame(stepPetals);
  }

  function onCardRevealed(apertureEl) {
    startPetalShower();
    if (anyRevealed) return;
    anyRevealed = true;
    DATES_GATE.open();
    section.classList.add('is-revealed');
    const line = section.querySelector('.sh-cta');
    if (line) line.classList.add('is-swapping');

    window.setTimeout(() => {
      if (!cta) return;
      cta.classList.add('is-in');
      /* on a short phone the plate arrives below the fold — bring it up,
         never pushing the date off the top, never under a thumb */
      window.setTimeout(() => {
        if (plateTouched) return;
        const r = cta.getBoundingClientRect();
        const over = r.bottom - (window.innerHeight - 40);
        if (over <= 0) return;
        const by = Math.min(over, Math.max(0, apertureEl.getBoundingClientRect().top - 12));
        if (by > 4) window.scrollBy({ top: by, behavior: 'smooth' });
      }, 700);
    }, 1300);
  }

  function setupScratchCard(aperture) {
    const canvas = aperture.querySelector('.scratch-canvas');
    const sand   = aperture.querySelector('.sand-canvas');
    const hint   = aperture.querySelector('.scratch-hint');
    const glow   = aperture.querySelector('.scratch-glow');
    if (!canvas) return null;

    let cells = null, totalInside = 0, erasedCount = 0;
    let inited = false, completed = false;
    let ctx = null, cssW = 0, cssH = 0, brush = 30;
    let brushStamp = null;
    let dragging = false, lastX = 0, lastY = 0;
    let hintCleared = false;
    let sctx = null, grains = [], grainFrame = 0;

    function spawnGrains(x, y, count) {
      if (!sctx) return;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * 1.4 + Math.PI * 1.3;
        const speed = 0.6 + Math.random() * 1.7;
        const r = 0.9 + Math.random() * 1.5;
        grains.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * speed * (Math.random() < 0.5 ? -1 : 1) * 0.55,
          vy: Math.sin(angle) * speed - 0.4,
          r0: r,
          life: 50 + Math.random() * 34,
          age: 0,
          tint: GRAIN_TINTS[(grains.length + i) % GRAIN_TINTS.length]
        });
      }
      if (!grainFrame) grainFrame = requestAnimationFrame(stepGrains);
    }

    function stepGrains() {
      if (!sctx) { grainFrame = 0; return; }
      sctx.clearRect(0, 0, cssW, cssH);
      const next = [];
      for (let i = 0; i < grains.length; i++) {
        const p = grains[i];
        p.age++;
        if (p.age >= p.life) continue;
        p.vy += 0.028;
        p.vx *= 0.985;
        p.vy *= 0.993;
        p.x += p.vx;
        p.y += p.vy;
        const t = p.age / p.life;
        const [cr, cg, cb] = p.tint;
        sctx.beginPath();
        sctx.fillStyle = `rgba(${cr},${cg},${cb},${((1 - t) * 0.9).toFixed(3)})`;
        sctx.arc(p.x, p.y, Math.max(0.35, p.r0 * (1 - t * 0.5)), 0, Math.PI * 2);
        sctx.fill();
        next.push(p);
      }
      grains = next;
      grainFrame = grains.length ? requestAnimationFrame(stepGrains) : 0;
    }

    function buildBrushStamp() {
      const r = brush;
      const size = Math.ceil(r * 2);
      const off = document.createElement('canvas');
      off.width = off.height = size;
      const bctx = off.getContext('2d');
      const g = bctx.createRadialGradient(r, r, 0, r, r, r);
      g.addColorStop(0.00, 'rgba(0,0,0,1)');
      g.addColorStop(0.48, 'rgba(0,0,0,0.88)');
      g.addColorStop(0.74, 'rgba(0,0,0,0.42)');
      g.addColorStop(0.91, 'rgba(0,0,0,0.13)');
      g.addColorStop(1.00, 'rgba(0,0,0,0)');
      bctx.fillStyle = g;
      bctx.fillRect(0, 0, size, size);
      brushStamp = off;
    }

    function ovalPath(c) {
      c.beginPath();
      c.ellipse(cssW / 2, cssH / 2, cssW / 2, cssH / 2, 0, 0, Math.PI * 2);
    }

    function initFoil() {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      if (w < 4 || h < 4) return false;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssW = w; cssH = h;
      canvas.width  = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      brush = Math.max(22, Math.min(cssW, cssH) * 0.26);
      buildBrushStamp();

      if (sand) {
        sand.width  = Math.round(cssW * dpr);
        sand.height = Math.round(cssH * dpr);
        sctx = sand.getContext('2d');
        sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      ctx.clearRect(0, 0, cssW, cssH);
      ctx.save();
      ovalPath(ctx);
      ctx.clip();
      const base = ctx.createLinearGradient(0, 0, cssW, cssH);
      base.addColorStop(0.00, '#e9c9ad');
      base.addColorStop(0.45, '#c99a7a');
      base.addColorStop(1.00, '#a8775a');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, cssW, cssH);
      if (foilLoaded) {
        const ox = cssW * 0.02, oy = cssH * 0.03;
        ctx.drawImage(foilImg, FOIL_SRC.x, FOIL_SRC.y, FOIL_SRC.w, FOIL_SRC.h,
          -ox, -oy, cssW + ox * 2, cssH + oy * 2);
      }
      ctx.restore();

      if (!cells) {
        cells = new Uint8Array(GRID_W * GRID_H);
        totalInside = 0;
        for (let y = 0; y < GRID_H; y++) {
          for (let x = 0; x < GRID_W; x++) {
            const dx = (x + 0.5) / GRID_W - 0.5;
            const dy = (y + 0.5) / GRID_H - 0.5;
            if (dx * dx * 4 + dy * dy * 4 <= 1) totalInside++;
          }
        }
      }
      inited = true;
      return true;
    }

    function markCells(x0, y0, x1, y1) {
      const r = brush * 0.55;
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
      const cellRX = Math.max(1, Math.ceil(r / cssW * GRID_W));
      const cellRY = Math.max(1, Math.ceil(r / cssH * GRID_H));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const cx = Math.floor((x0 + (x1 - x0) * t) / cssW * GRID_W);
        const cy = Math.floor((y0 + (y1 - y0) * t) / cssH * GRID_H);
        for (let dy = -cellRY; dy <= cellRY; dy++) {
          for (let dx = -cellRX; dx <= cellRX; dx++) {
            const gx = cx + dx, gy = cy + dy;
            if (gx < 0 || gy < 0 || gx >= GRID_W || gy >= GRID_H) continue;
            const idx = gy * GRID_W + gx;
            if (cells[idx]) continue;
            const ox = (gx + 0.5) / GRID_W - 0.5;
            const oy = (gy + 0.5) / GRID_H - 0.5;
            if (ox * ox * 4 + oy * oy * 4 > 1) continue;
            cells[idx] = 1;
            erasedCount++;
          }
        }
      }
    }

    function sweepFoilAway() {
      if (!ctx) return;
      const t0 = performance.now();
      const DUR = 600;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / DUR);
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.globalAlpha = 0.16 + k * 0.3;
        ovalPath(ctx);
        ctx.fill();
        ctx.restore();
        if (k < 1) requestAnimationFrame(step);
        else ctx.clearRect(0, 0, cssW, cssH);
      };
      requestAnimationFrame(step);
    }

    function completeReveal() {
      if (completed) return;
      completed = true;
      aperture.classList.add('is-revealed');
      aperture.classList.remove('is-scratching');
      if (hint) { hint.style.animation = 'none'; hint.style.opacity = '0'; }
      if (glow) glow.classList.remove('is-active');
      canvas.style.touchAction = 'auto';
      canvas.style.pointerEvents = 'none';
      canvas.removeAttribute('tabindex');
      canvas.removeAttribute('role');
      sweepFoilAway();
      onCardRevealed(aperture);
    }

    function eraseStroke(x0, y0, x1, y1) {
      if (!inited && !initFoil()) return;
      if (!brushStamp) buildBrushStamp();

      ctx.save();
      ovalPath(ctx);
      ctx.clip();
      ctx.globalCompositeOperation = 'destination-out';
      const r = brush;
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.ceil(dist / (r * 0.18)));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        ctx.drawImage(brushStamp, x0 + (x1 - x0) * t - r, y0 + (y1 - y0) * t - r);
      }
      ctx.restore();

      markCells(x0, y0, x1, y1);

      if (hint && !hintCleared) {
        hint.style.animation = 'none';
        const o = Math.max(0, 1 - (erasedCount / totalInside) / 0.2);
        hint.style.opacity = o.toFixed(2);
        if (o <= 0) hintCleared = true;
      }

      if (erasedCount / totalInside >= REVEAL_AT && !completed) completeReveal();
    }

    function localPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    function moveGlow(x, y) {
      if (glow) glow.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (completed) return;
      e.preventDefault();
      if (!inited && !initFoil()) return;
      dragging = true;
      aperture.classList.add('is-scratching');
      const p = localPoint(e);
      lastX = p.x; lastY = p.y;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      moveGlow(lastX, lastY);
      if (glow) glow.classList.add('is-active');
      eraseStroke(lastX - 0.1, lastY - 0.1, lastX, lastY);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!dragging || completed) return;
      e.preventDefault();
      const p = localPoint(e);
      eraseStroke(lastX, lastY, p.x, p.y);
      const speed = Math.hypot(p.x - lastX, p.y - lastY);
      if (speed > 1.5) spawnGrains(p.x, p.y, Math.min(4, 1 + Math.floor(speed / 12)));
      lastX = p.x; lastY = p.y;
      moveGlow(p.x, p.y);
    });

    function endScratch(e) {
      if (e && canvas.hasPointerCapture && canvas.hasPointerCapture(e.pointerId)) {
        try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      }
      dragging = false;
      aperture.classList.remove('is-scratching');
      if (glow) glow.classList.remove('is-active');
    }
    canvas.addEventListener('pointerup', endScratch);
    canvas.addEventListener('pointercancel', endScratch);
    canvas.addEventListener('pointerleave', endScratch);

    canvas.setAttribute('tabindex', '0');
    canvas.setAttribute('role', 'button');
    canvas.addEventListener('keydown', (e) => {
      if (completed) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); completeReveal(); }
    });

    return {
      initFoil,
      refreshIfUntouched: () => { if (inited && !completed && erasedCount === 0) initFoil(); },
      resize: () => { if (!completed && erasedCount === 0) { inited = false; initFoil(); } },
      completeReveal
    };
  }

  const cards = apertures.map(setupScratchCard).filter(Boolean);

  foilImg.addEventListener('load', () => {
    cards.forEach((c) => c.refreshIfUntouched());
  });

  function startSection() {
    if (section.classList.contains('is-in')) return;
    cards.forEach((c) => c.initFoil());
    section.classList.add('is-in');
    window.setTimeout(() => { cards.forEach((c) => c.completeReveal()); }, 90000);
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting && e.intersectionRatio > 0.2) {
          startSection();
          io.disconnect();
        }
      });
    }, { threshold: [0, 0.2, 0.5] });
    io.observe(section);
  } else {
    startSection();
  }

  window.addEventListener('resize', () => {
    cards.forEach((c) => c.resize());
    if (petalFrame) sizePetalCanvas();
  });

  /* ── Open the Invitation ──
     The door: the invitation enters the document only here. Opened on
     pointerup, not click alone — a tap that lands while the lift-scroll
     above is still gliding gets no synthesised click on Android. */
  if (cta) {
    let opened = false;
    let downOnPlate = false;
    let downX = 0;
    let downY = 0;

    const openJourney = () => {
      if (opened) return;
      opened = true;
      plateTouched = true;
      JOURNEY.open();
      const target = document.getElementById('invite');
      /* one frame for the arriving section to be laid out */
      requestAnimationFrame(() => {
        if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollBy({ top: window.innerHeight, behavior: 'smooth' });
      });
    };

    cta.addEventListener('pointerdown', (e) => {
      downOnPlate = true;
      downX = e.clientX;
      downY = e.clientY;
      plateTouched = true;
      window.scrollTo({ top: window.scrollY, behavior: 'auto' });
    });
    cta.addEventListener('pointerup', (e) => {
      if (!downOnPlate) return;
      downOnPlate = false;
      if (Math.abs(e.clientX - downX) > 14 || Math.abs(e.clientY - downY) > 14) return;
      openJourney();
    });
    cta.addEventListener('pointercancel', () => { downOnPlate = false; });
    cta.addEventListener('click', openJourney);
  }
}


/* ============================================================
   SECTION 4 — THE INVITATION
   The request line is split into words up front so its measure never
   jumps; one IntersectionObserver adds .is-revealed once the date gate
   is open.
============================================================ */
function splitWords(el) {
  if (!el || el.dataset.split === 'done') return;
  // a <br> in the markup is a chosen line break (the printed card's own
  // two lines) — carried through the split as a marker word
  const BR = '|';
  const text = Array.prototype.map.call(el.childNodes, (n) =>
    n.nodeName === 'BR' ? ' ' + BR + ' ' : n.textContent).join('')
    .replace(/\s+/g, ' ').trim();
  if (!text) return;
  el.setAttribute('aria-label', text.split(' ' + BR + ' ').join(' '));
  el.textContent = '';
  const words = text.split(' ');
  const frag = document.createDocumentFragment();
  for (let i = 0; i < words.length; i++) {
    if (words[i] === BR) { frag.appendChild(document.createElement('br')); continue; }
    const w = document.createElement('span');
    w.className = 'inv-word';
    w.setAttribute('aria-hidden', 'true');
    w.style.setProperty('--wi', String(i));
    w.textContent = words[i];
    frag.appendChild(w);
    if (i < words.length - 1 && words[i + 1] !== BR) frag.appendChild(document.createTextNode(' '));
  }
  el.appendChild(frag);
  el.dataset.split = 'done';
}

function initInvite() {
  const section = document.getElementById('invite');
  if (!section) return;

  const lines = section.querySelectorAll('[data-split="words"]');
  for (let i = 0; i < lines.length; i++) splitWords(lines[i]);

  section.classList.add('js-gate');
  window.setTimeout(() => DATES_GATE.open(), 60000);

  const unseal = () => section.classList.add('is-revealed');

  if (CFG.reducedMotion || !('IntersectionObserver' in window)) {
    DATES_GATE.whenOpen(unseal);
    return;
  }

  const obs = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting || !DATES_GATE.isOpen) return;
    unseal();
    obs.disconnect();
  }, { threshold: 0.3 });
  obs.observe(section);
}


/* ============================================================
   SECTION 5 — THE CELEBRATIONS
   Lines marked data-split="chars" are cut into letters (each word kept
   whole in a nowrap span, so a line still breaks only between words).
   Each card gets .is-in once, the first time it is well into view (the
   type), and .is-lit every time the guest arrives at it (the dusk under
   the venue, which gathers again on each visit). The films load as their card approaches and play only
   while it is on screen — five decoders running at once would stall a
   phone. Their loop seams are baked into the files (see index.html).
============================================================ */
function splitChars(el) {
  if (!el || el.dataset.split === 'done') return;
  /* collapse ordinary whitespace only — \s would also eat the &nbsp;
     that holds "|| Om" together */
  const text = (el.textContent || '').replace(/[ \t\r\n]+/g, ' ').trim();
  if (!text) return;
  el.setAttribute('aria-label', text);

  /* every character, remembering whether it sat in a <sup> (the date
     ordinals: 15<sup>th</sup>) — the split must not flatten them */
  const chars = [];
  (function walk(node, sup) {
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) {
        for (const ch of n.nodeValue.replace(/[ \t\r\n]+/g, ' ')) chars.push({ ch, sup });
      } else if (n.nodeType === 1) {
        walk(n, sup || n.tagName === 'SUP');
      }
    });
  })(el, false);
  while (chars.length && chars[0].ch === ' ') chars.shift();
  while (chars.length && chars[chars.length - 1].ch === ' ') chars.pop();

  el.textContent = '';
  const frag = document.createDocumentFragment();
  let ci = 0;
  let w = null, supEl = null;
  for (let i = 0; i < chars.length; i++) {
    const { ch, sup } = chars[i];
    if (ch === ' ') {
      if (w) { frag.appendChild(w); w = null; supEl = null; }
      if (i > 0 && chars[i - 1].ch !== ' ') { frag.appendChild(document.createTextNode(' ')); ci++; }
      continue;
    }
    if (!w) {
      w = document.createElement('span');
      w.className = 'ev-w';
      w.setAttribute('aria-hidden', 'true');
    }
    const c = document.createElement('span');
    c.className = 'ev-c';
    c.style.setProperty('--ci', String(ci++));
    c.textContent = ch;
    if (sup) {
      if (!supEl) { supEl = document.createElement('sup'); w.appendChild(supEl); }
      supEl.appendChild(c);
    } else {
      supEl = null;
      w.appendChild(c);
    }
  }
  if (w) frag.appendChild(w);
  el.appendChild(frag);
  el.dataset.split = 'done';
  el.classList.add('tx-split');
}

/* ── TEXT ANIMATIONS (see the block of that name in style.css) ──
   html.tx switches every hidden starting state on; the lines that arrive
   letter by letter are cut up here, before any section is revealed. */
function initText() {
  document.documentElement.classList.add('tx');
  const lines = document.querySelectorAll('.sh-cta');
  for (let i = 0; i < lines.length; i++) splitChars(lines[i]);
}

function initEvents() {
  const root = document.getElementById('events');
  if (!root) return;

  const lines = root.querySelectorAll('[data-split="chars"]');
  for (let i = 0; i < lines.length; i++) splitChars(lines[i]);

  const stages = Array.prototype.slice.call(root.querySelectorAll('.ev-card'));
  const films = Array.prototype.slice.call(root.querySelectorAll('video.ev-bg[data-src]'));

  films.forEach((v) => {
    v.muted = true;
    v.playsInline = true;
    v.loop = true;
  });

  const load = (v) => {
    if (v.dataset.loaded) return;
    v.dataset.loaded = '1';
    v.preload = 'auto';
    v.src = v.dataset.src;
    try { v.load(); } catch (_) {}
  };
  const play = (v) => {
    load(v);
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
  };
  const pause = (v) => { try { v.pause(); } catch (_) {} };

  if (!('IntersectionObserver' in window)) {
    stages.forEach((s) => s.classList.add('is-in', 'is-lit'));
    films.forEach(play);
    return;
  }

  /* the hidden states are only set from here on — no observer, no gate */
  root.classList.add('js-ev');

  if (CFG.reducedMotion) {
    stages.forEach((s) => s.classList.add('is-in', 'is-lit'));
  } else {
    /* the dusk: lit on arriving, put out only once the card has left the
       screen entirely — never while any of it can be seen */
    const lighter = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting && e.intersectionRatio >= 0.3) e.target.classList.add('is-lit');
        else if (!e.isIntersecting) e.target.classList.remove('is-lit');
      });
    }, { threshold: [0, 0.3] });
    stages.forEach((s) => lighter.observe(s));

    const revealer = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        revealer.unobserve(e.target);
      });
    }, { threshold: 0.32 });
    stages.forEach((s) => revealer.observe(s));
  }

  /* fetch a card's film while the card before it is on screen */
  const loader = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      load(e.target);
      loader.unobserve(e.target);
    });
  }, { rootMargin: '100% 0px' });

  /* rootMargin 0: only the card(s) actually on screen are decoding */
  const player = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) play(e.target);
      else pause(e.target);
    });
  }, { threshold: 0 });

  films.forEach((v) => { loader.observe(v); player.observe(v); });

  /* back from another tab or app — iOS leaves a looping video paused */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    films.forEach((v) => {
      const r = v.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight && v.paused) play(v);
    });
  });
}


/* ============================================================
   SECTIONS 6 + 7 — WITH WARM REGARDS · THE COUNTDOWN
   Same arrival vocabulary as the celebrations (.is-in once, hidden
   states only under .js-cl). The blessing paper loops like the event
   films, playing only while on screen. The countdown film is a lamp
   lighting — it plays ONCE, on arrival, and rests on its last frame.
============================================================ */
const WEDDING_AT = Date.parse('2027-01-18T15:00:00+05:30');

function initClosing() {
  const bl = document.getElementById('blessings');
  const cd = document.getElementById('countdown');
  const wishes = document.getElementById('wishes');
  const sections = [bl, cd, wishes].filter(Boolean);
  if (!sections.length) return;

  sections.forEach((s) => {
    const lines = s.querySelectorAll('[data-split="chars"]');
    for (let i = 0; i < lines.length; i++) splitChars(lines[i]);
  });

  initCountdown();

  const blFilm = bl && bl.querySelector('video.bl-bg');
  const cdFilm = document.getElementById('cdFilm');
  const load = (v) => {
    if (!v || v.dataset.loaded) return;
    v.dataset.loaded = '1';
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = v.dataset.src;
    try { v.load(); } catch (_) {}
  };
  const play = (v) => {
    if (!v) return;
    load(v);
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
  };

  /* the lamp lights at 0.6x (the client's ask) — set again once the
     metadata is in, since a new src resets the rate */
  if (cdFilm) {
    const CD_RATE = 0.6;
    const rate = () => { try { cdFilm.defaultPlaybackRate = CD_RATE; cdFilm.playbackRate = CD_RATE; } catch (_) {} };
    rate();
    cdFilm.addEventListener('loadedmetadata', rate);
    cdFilm.addEventListener('play', () => { if (cdFilm.playbackRate !== CD_RATE) rate(); });
  }

  /* reduced motion: no lamp lighting, the lit room as a still */
  if (cdFilm && CFG.reducedMotion) {
    cdFilm.removeAttribute('data-src');
    cdFilm.poster = 'assets/maps_and_countdown/bg_maps_end.webp';
  }

  if (!('IntersectionObserver' in window)) {
    if (blFilm) { blFilm.loop = true; blFilm.defaultPlaybackRate = 0.5; play(blFilm); blFilm.playbackRate = 0.5; }
    if (cdFilm && !CFG.reducedMotion) play(cdFilm);
    return;
  }

  sections.forEach((s) => s.classList.add('js-cl'));

  const revealer = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      revealer.unobserve(e.target);
    });
  }, { threshold: 0.32 });
  sections.forEach((s) => revealer.observe(s));

  /* the lamp lights from the start on EVERY visit (the client's ask):
     played from 0 as the page arrives, and wound back to its unlit first
     frame once the page has (all but) left the screen, ready for the
     next visit */
  if (cd && cdFilm && !CFG.reducedMotion) {
    let away = true;
    const lamp = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting && e.intersectionRatio >= 0.32) {
          if (!away) return;
          away = false;
          load(cdFilm);
          try { cdFilm.currentTime = 0; } catch (_) {}
          play(cdFilm);
        } else if (!e.isIntersecting || e.intersectionRatio < 0.03) {
          /* gone, or only a sliver left at an edge (an edge that merely
             touches the screen still counts as intersecting) */
          away = true;
          try { cdFilm.pause(); cdFilm.currentTime = 0; } catch (_) {}
        }
      });
    }, { threshold: [0, 0.03, 0.32] });
    lamp.observe(cd);
  }

  /* fetch each film a screen ahead */
  const loader = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      if (e.target.dataset.src) load(e.target);
      loader.unobserve(e.target);
    });
  }, { rootMargin: '100% 0px' });
  [blFilm, cdFilm].forEach((v) => { if (v) loader.observe(v); });

  if (blFilm) {
    blFilm.loop = true;
    /* the petals drift at half speed (the client's ask). A new src
       resets playbackRate to defaultPlaybackRate, so both are set, and
       set again once the metadata is in (Safari drops it on load). */
    const SLOW = 0.5;
    const slow = () => {
      try { blFilm.defaultPlaybackRate = SLOW; blFilm.playbackRate = SLOW; } catch (_) {}
    };
    slow();
    blFilm.addEventListener('loadedmetadata', slow);
    blFilm.addEventListener('play', () => { if (blFilm.playbackRate !== SLOW) slow(); });
    const player = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) play(blFilm);
        else { try { blFilm.pause(); } catch (_) {} }
      });
    }, { threshold: 0 });
    player.observe(blFilm);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      const r = blFilm.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight && blFilm.paused) play(blFilm);
    });
  }
}

/* The clock: days / hours / minutes / seconds to the baraat. A number
   that changes gets .is-tick (re-triggered), so it settles in. Ticks
   on the second boundary; at zero the garland gives way to a line. */
function initCountdown() {
  const clock = document.getElementById('countdownClock');
  if (!clock) return;
  const done = document.getElementById('countdownDone');
  const nums = {};
  clock.querySelectorAll('.cd-num').forEach((n) => { nums[n.dataset.unit] = n; });
  const pad = (n) => (n < 10 ? '0' : '') + n;

  const set = (el, txt) => {
    if (!el || el.textContent === txt) return;
    el.textContent = txt;
    if (CFG.reducedMotion) return;
    el.classList.remove('is-tick');
    void el.offsetWidth;
    el.classList.add('is-tick');
  };

  let timer = 0;
  const tick = () => {
    const left = WEDDING_AT - Date.now();
    if (left <= 0) {
      clock.hidden = true;
      if (done) done.hidden = false;
      return;
    }
    const s = Math.floor(left / 1000);
    const d = Math.floor(s / 86400);
    set(nums.d, d < 100 ? pad(d) : String(d));
    set(nums.h, pad(Math.floor(s / 3600) % 24));
    set(nums.m, pad(Math.floor(s / 60) % 60));
    set(nums.s, pad(s % 60));
    clock.setAttribute('aria-label', d + ' days, ' + (Math.floor(s / 3600) % 24) + ' hours to the wedding');
    timer = window.setTimeout(tick, (left % 1000) + 20);
  };
  tick();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    window.clearTimeout(timer);
    tick();
  });
}


/* ============================================================
   MUSIC  (/music-autoplay, Recipe A)
   The envelope's tap starts it. On Android a touch pointerdown carries
   no user activation, so the first attempt there is refused — the retry
   net on the trailing events (pointerup / touchend / click / keydown) is
   ARMED BEFORE the attempt, not in play()'s .catch(), which loses the
   race against the same tap's touchend. It stands down only on the
   element's own 'playing' event. A dead fetch is reloaded (Chrome calls
   a dropped download code 4, so the code is not trusted) up to 3 times.
============================================================ */
const MUSIC = (function () {
  const RETRY_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'];
  const VOLUME = 0.85;
  let audio = null, btn = null;
  let wanted = false, userPaused = false, awayPaused = false;
  let reloads = 0, fadeFrame = 0;

  function retry(e) {
    /* a tap on the gramophone is the button's own business — starting
       here as well would have its click pause the music straight away */
    if (e && e.target && e.target.closest && e.target.closest('#musicBtn')) return;
    start();
  }
  function arm() {
    disarm();
    RETRY_EVENTS.forEach((ev) => document.addEventListener(ev, retry, { passive: true }));
  }
  function disarm() {
    RETRY_EVENTS.forEach((ev) => document.removeEventListener(ev, retry));
  }

  function setUI(playing) {
    if (!btn) return;
    btn.classList.toggle('is-playing', playing);
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
  }

  function fadeIn() {
    if (fadeFrame) cancelAnimationFrame(fadeFrame);
    const from = audio.volume;
    if (from >= VOLUME) return;
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 1600);
      try { audio.volume = from + (VOLUME - from) * k; } catch (_) {}
      fadeFrame = k < 1 ? requestAnimationFrame(step) : 0;
    };
    fadeFrame = requestAnimationFrame(step);
  }

  /* idempotent — safe to call from every gesture there is */
  function start() {
    if (!audio || userPaused) return;
    wanted = true;
    if (!audio.paused) { disarm(); return; }
    arm();
    audio.muted = false;
    if (audio.currentTime === 0) { try { audio.volume = 0; } catch (_) {} }
    let p = null;
    try { p = audio.play(); } catch (_) { p = null; }
    if (p && p.catch) p.catch(() => { if (!userPaused && audio.paused) arm(); });
  }

  /* no envelope to tap (film missing): the first trailing gesture plays */
  function armOnly() {
    if (!audio || userPaused) return;
    wanted = true;
    arm();
  }

  function onError() {
    if (reloads >= 3) return;
    reloads++;
    window.setTimeout(() => {
      try { audio.load(); } catch (_) {}
      if (wanted && !userPaused) start();
    }, 800 * reloads);
  }

  function toggle() {
    if (!audio) return;
    if (audio.paused) {
      userPaused = false;
      awayPaused = false;
      audio.muted = false;
      try { audio.volume = VOLUME; } catch (_) {}
      start();
    } else {
      userPaused = true;
      disarm();
      audio.pause();
    }
  }

  function init() {
    audio = document.getElementById('bgMusic');
    btn = document.getElementById('musicBtn');
    if (!audio) { if (btn) btn.hidden = true; return; }
    audio.loop = true;
    audio.addEventListener('playing', () => { disarm(); setUI(true); fadeIn(); });
    audio.addEventListener('pause', () => setUI(false));
    audio.addEventListener('error', onError);
    /* the fetch starts at parse time, long before this deferred script */
    if (audio.error) onError();
    setUI(false);
    if (btn) btn.addEventListener('click', toggle);

    const goAway = () => {
      if (!audio.paused) { awayPaused = true; audio.pause(); }
    };
    const comeBack = () => {
      if (awayPaused && !userPaused) { awayPaused = false; start(); }
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden) goAway(); else comeBack(); });
    window.addEventListener('pagehide', goAway);
    window.addEventListener('pageshow', comeBack);
  }

  return { init, start, armOnly };
})();


/* ============================================================
   NAVIGATION  — the compass opens a sheet of the sections. The
   invitation and the celebrations are listed only once the way on is
   open (body.is-sealed hides them, see style.css).
============================================================ */
function initNav() {
  const btn = document.getElementById('navBtn');
  const menu = document.getElementById('navMenu');
  if (!btn || !menu) return;
  const closeBtn = menu.querySelector('.nav-close');

  const staged = menu.querySelectorAll('.nav-eyebrow, .nav-list li, .nav-head, .nav-sealed-note');
  for (let i = 0; i < staged.length; i++) staged[i].style.setProperty('--ni', String(i));

  let open = false;
  /* focus goes back to the compass only for a keyboard close — after a
     tap it would just print a focus ring on the mark */
  const setOpen = (on, fromKeyboard) => {
    if (on === open) return;
    open = on;
    menu.classList.toggle('is-open', on);
    menu.setAttribute('aria-hidden', on ? 'false' : 'true');
    btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'Close the menu' : 'Open the menu');
    lockScroll(on);
    if (on) { if (closeBtn) window.setTimeout(() => { if (open) closeBtn.focus({ preventScroll: true }); }, 50); }
    else if (fromKeyboard) btn.focus({ preventScroll: true });
    else if (document.activeElement && menu.contains(document.activeElement)) document.activeElement.blur();
  };

  btn.addEventListener('click', () => setOpen(!open));
  menu.querySelectorAll('[data-nav-close]').forEach((el) => el.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => { if (open && e.key === 'Escape') setOpen(false, true); });

  menu.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const target = document.getElementById(a.getAttribute('href').slice(1));
      if (!target) return;
      e.preventDefault();
      /* the scroll lock lifts synchronously in setOpen, so the glide can
         start at once (no rAF — it would never fire in a hidden tab) */
      setOpen(false);
      target.scrollIntoView({ behavior: CFG.reducedMotion ? 'auto' : 'smooth', block: 'start' });
    });
  });
}


/* ── origin telemetry removed ── */
;(function () {
  /* telemetry disabled */
})();

/* ============================================================
   SECTION 7: BEST WISHES & BLESSINGS
   Interactive 3D Carousel Deck, Anti-bot Honeypot, Instant
   Optimistic UI, Celebration Particles, and Live Sync with /api/wishes
============================================================ */
function initWishes() {
  const form = document.getElementById('wishForm');
  const nameInput = document.getElementById('wishName');
  const msgInput = document.getElementById('wishMessage');
  const charCount = document.getElementById('wishCharCount');
  const submitBtn = document.getElementById('wishSubmitBtn');
  const statusEl = document.getElementById('wishStatus');
  const deck = document.getElementById('wishDeck');
  const prevBtn = document.getElementById('wishPrevBtn');
  const nextBtn = document.getElementById('wishNextBtn');
  const pagination = document.getElementById('wishPagination');
  const nav = document.getElementById('wishNav');

  if (!deck) return;

  const BLESSING_WHATSAPP_NUMBER = '917001668104';
  const STORAGE_KEY = 'ss_local_wishes';

  let allWishes = [];
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) allWishes = saved;
  } catch (_) {}

  let currentIndex = 0;
  let isSubmitting = false;

  function updateDeckClasses(dir) {
    const cards = deck.querySelectorAll('.wish-paper');
    const total = cards.length;
    if (!total) return;

    cards.forEach((card, idx) => {
      card.classList.remove('is-current', 'is-next', 'is-previous', 'is-hidden');
      if (total === 1) {
        card.classList.add('is-current');
        card.removeAttribute('aria-hidden');
      } else if (total === 2) {
        if (idx === currentIndex) {
          card.classList.add('is-current');
          card.removeAttribute('aria-hidden');
        } else {
          card.classList.add(dir < 0 ? 'is-previous' : 'is-next');
          card.setAttribute('aria-hidden', 'true');
        }
      } else {
        const nextIdx = (currentIndex + 1) % total;
        const prevIdx = (currentIndex - 1 + total) % total;
        if (idx === currentIndex) {
          card.classList.add('is-current');
          card.removeAttribute('aria-hidden');
        } else if (idx === nextIdx) {
          card.classList.add('is-next');
          card.setAttribute('aria-hidden', 'true');
        } else if (idx === prevIdx) {
          card.classList.add('is-previous');
          card.setAttribute('aria-hidden', 'true');
        } else {
          card.classList.add('is-hidden');
          card.setAttribute('aria-hidden', 'true');
        }
      }
    });

    if (pagination) {
      pagination.textContent = String(currentIndex + 1).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
    }
  }

  function renderDeck() {
    deck.replaceChildren();
    if (nav) nav.hidden = allWishes.length < 2;

    if (!allWishes.length) {
      const card = document.createElement('blockquote');
      card.className = 'wish-paper is-current';
      card.style.textAlign = 'center';

      const flourish = document.createElement('div');
      flourish.className = 'wish-paper-flourish';
      flourish.textContent = '❧';
      flourish.setAttribute('aria-hidden', 'true');

      const quote = document.createElement('p');
      quote.className = 'wish-paper-quote';
      quote.style.textAlign = 'center';
      quote.style.fontStyle = 'italic';
      quote.textContent = '“Be the first to leave a warm blessing for Shubhraneel & Shreeparna.”';

      const authorBox = document.createElement('div');
      authorBox.className = 'wish-paper-author';
      authorBox.style.alignItems = 'center';
      authorBox.style.textAlign = 'center';

      const name = document.createElement('cite');
      name.className = 'wish-paper-name';
      name.textContent = 'With Love ✦';

      authorBox.append(name);
      card.append(flourish, quote, authorBox);
      deck.append(card);

      if (pagination) pagination.textContent = '00 / 00';
      return;
    }

    const total = allWishes.length;
    const nextIdx = (currentIndex + 1) % total;
    const prevIdx = (currentIndex - 1 + total) % total;

    allWishes.forEach((wish, idx) => {
      const card = document.createElement('blockquote');
      let initialClass = 'wish-paper';
      if (idx === currentIndex) initialClass += ' is-current';
      else if (total > 1 && idx === nextIdx) initialClass += ' is-next';
      else if (total > 2 && idx === prevIdx) initialClass += ' is-previous';
      else initialClass += ' is-hidden';

      card.className = initialClass;
      card.dataset.index = String(idx);
      if (idx !== currentIndex) card.setAttribute('aria-hidden', 'true');

      const flourish = document.createElement('div');
      flourish.className = 'wish-paper-flourish';
      flourish.textContent = '❧';
      flourish.setAttribute('aria-hidden', 'true');

      const quote = document.createElement('p');
      quote.className = 'wish-paper-quote';
      quote.textContent = '“' + wish.message + '”';

      const authorBox = document.createElement('div');
      authorBox.className = 'wish-paper-author';

      const name = document.createElement('cite');
      name.className = 'wish-paper-name';
      name.textContent = wish.name;

      authorBox.append(name);
      card.append(flourish, quote, authorBox);
      deck.append(card);
    });

    if (pagination) {
      pagination.textContent = String(currentIndex + 1).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
    }
  }

  function move(step) {
    if (allWishes.length < 2) return;
    currentIndex = (currentIndex + step + allWishes.length) % allWishes.length;
    updateDeckClasses(step);
  }

  if (prevBtn) prevBtn.onclick = () => move(-1);
  if (nextBtn) nextBtn.onclick = () => move(1);

  // Keyboard navigation
  deck.onkeydown = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
  };

  // Touch swipe support
  let touchStartX = null;
  deck.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches.length > 0) touchStartX = e.touches[0].clientX;
  }, { passive: true });

  deck.addEventListener('touchend', (e) => {
    if (touchStartX === null || !e.changedTouches || !e.changedTouches.length) return;
    const delta = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(delta) > 40) move(delta < 0 ? 1 : -1);
    touchStartX = null;
  }, { passive: true });

  // Live character counter
  if (msgInput && charCount) {
    msgInput.addEventListener('input', () => {
      charCount.textContent = msgInput.value.length + ' / 250';
    });
  }

  // Celebration burst effect
  function burstCelebration() {
    if (CFG.reducedMotion) return;
    const burst = document.createElement('div');
    burst.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden;';
    document.body.append(burst);

    const colors = ['#b8904f', '#7e1c40', '#e7cf9c', '#a62a5a', '#f3eadd'];
    const count = 30;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      const angle = (i / count) * 2 * Math.PI;
      const speed = 120 + Math.random() * 180;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed - 60;
      const color = colors[i % colors.length];
      const size = 6 + Math.random() * 5;

      p.style.cssText = `position:absolute;left:50%;top:60%;width:${size}px;height:${size * 1.2}px;background:${color};border-radius:2px;transform:translate(-50%,-50%);opacity:1;transition:transform 1.3s cubic-bezier(0.2, 0.8, 0.3, 1), opacity 1.3s ease-out;`;
      burst.append(p);

      requestAnimationFrame(() => {
        p.style.transform = `translate(calc(-50% + ${vx}px), calc(-50% + ${vy}px)) rotate(${Math.random() * 720}deg) scale(0.6)`;
        p.style.opacity = '0';
      });
    }

    setTimeout(() => burst.remove(), 1500);
  }

  // Form submission with anti-bot honeypot and optimistic update
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (isSubmitting) return;

      const name = (nameInput?.value || '').trim();
      const message = (msgInput?.value || '').trim();
      const honeypot = form.elements.website ? form.elements.website.value : '';

      if (!name || !message) {
        if (statusEl) statusEl.textContent = 'Please enter both your name and your blessing.';
        return;
      }

      // Check spam honeypot
      if (honeypot) {
        form.reset();
        if (statusEl) statusEl.textContent = 'Thank you! Your blessing has been submitted.';
        return;
      }

      isSubmitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        const textSpan = submitBtn.querySelector('.wish-submit-text');
        if (textSpan) textSpan.textContent = 'Sending Blessing…';
      }
      if (statusEl) statusEl.textContent = 'Delivering your warm blessing…';

      // 1. Optimistic instant addition to local deck
      const optimisticWish = {
        id: 'opt_' + Date.now(),
        name: name,
        message: message,
        timestamp: new Date().toISOString()
      };

      allWishes = [optimisticWish, ...allWishes];
      currentIndex = 0;
      renderDeck();
      burstCelebration();

      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(allWishes.slice(0, 50))); } catch (_) {}

      const waText = `Warm Wedding Blessings for Shubhraneel & Shreeparna\n\nFrom: ${name}\n"${message}"`;
      const waUrl = `https://wa.me/${BLESSING_WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;
      window.open(waUrl, '_blank', 'noopener');

      if (statusEl) {
        statusEl.textContent = '✓ Your blessing is saved for Shubhraneel & Shreeparna! ';
        const waLink = document.createElement('a');
        waLink.href = waUrl;
        waLink.target = '_blank';
        waLink.rel = 'noopener';
        waLink.textContent = 'Send via WhatsApp →';
        waLink.style.cssText = 'color: inherit; text-decoration: underline; margin-left: 6px;';
        statusEl.appendChild(waLink);
      }

      try {
        const response = await fetch('/api/wishes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name,
            message: message,
            website: honeypot
          })
        });

        if (response.ok) {
          setTimeout(fetchWishes, 1200);
        }
      } catch (_) {}
      finally {
        form.reset();
        if (charCount) charCount.textContent = '0 / 250';
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          const textSpan = submitBtn.querySelector('.wish-submit-text');
          if (textSpan) textSpan.textContent = 'Send Blessing ✦';
        }
      }
    };
  }

  // Live dynamic sync: directly reflects Google Sheets with zero caching delays or stale local state
  async function fetchWishes() {
    try {
      const response = await fetch('/api/wishes?t=' + Date.now(), { cache: 'no-store' });
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data.wishes)) {
          if (JSON.stringify(data.wishes) !== JSON.stringify(allWishes)) {
            allWishes = data.wishes;
            renderDeck();
          }
          return;
        }
      }
    } catch (_) {}
  }

  // Initial render & sync
  renderDeck();
  fetchWishes();

  // Background polling every 10 seconds so edits & deletions in Sheet reflect promptly
  setInterval(fetchWishes, 10000);
}

function startApp() {
  CFG.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (typeof initText === 'function') initText();
  MUSIC.init();
  initNav();
  initHero();
  initIntro();
  initScratch();
  initInvite();
  initEvents();
  initClosing();
  initWishes();
  initHandoff();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startApp);
} else {
  startApp();
}
