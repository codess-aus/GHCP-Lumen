/* =========================================================
   LUMEN showcase · interactions, motion and sound
   All sound is synthesised live with the Web Audio API,
   so there are no audio files to download.
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------
     1. SOUND ENGINE
     --------------------------------------------------------- */
  const Sound = {
    ctx: null, master: null, on: false, padNodes: null, tickTimer: null,

    // Create the audio graph lazily, on the first user gesture
    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    },

    setOn(v) {
      this.init();
      if (!this.ctx) return;
      this.on = v;
      if (v) this.ctx.resume();
      // Fade the master volume rather than cutting it, to avoid clicks
      this.master.gain.setTargetAtTime(v ? 0.9 : 0, this.ctx.currentTime, 0.15);
      const btn = $('#soundToggle');
      btn.setAttribute('aria-pressed', String(v));
      $('.sound-label', btn).textContent = v ? 'Sound on' : 'Sound off';
      if (v) this.startPad();
    },

    // White-noise buffer reused by the tick, thunder and zap sounds
    noise(seconds) {
      const len = this.ctx.sampleRate * seconds;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      return src;
    },

    // A crisp clock tick: a very short band-passed noise click
    tick(accent = false) {
      if (!this.on) return;
      const t = this.ctx.currentTime;
      const src = this.noise(0.05);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = accent ? 2400 : 3600; bp.Q.value = 8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.8, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(bp).connect(g).connect(this.master);
      src.start(t);
    },

    startTicking() {
      if (this.tickTimer) return;
      let n = 0;
      this.tickTimer = setInterval(() => this.tick(n++ % 2 === 0), 1000);
    },
    stopTicking() { clearInterval(this.tickTimer); this.tickTimer = null; },

    // Low thunder: crack of bright noise then a long, filtered rumble
    thunder() {
      if (!this.on) return;
      const t = this.ctx.currentTime;
      const crack = this.noise(0.4);
      const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(1, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      crack.connect(hp).connect(cg).connect(this.master); crack.start(t);

      const rumble = this.noise(5);
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t + 0.1); lp.frequency.exponentialRampToValueAtTime(80, t + 4.5);
      const rg = this.ctx.createGain();
      rg.gain.setValueAtTime(0, t); rg.gain.linearRampToValueAtTime(1.6, t + 0.15);
      rg.gain.exponentialRampToValueAtTime(0.001, t + 4.8);
      rumble.connect(lp).connect(rg).connect(this.master); rumble.start(t + 0.05);

      // Sub-bass boom adds weight on good speakers
      const boom = this.ctx.createOscillator(); boom.type = 'sine';
      boom.frequency.setValueAtTime(70, t); boom.frequency.exponentialRampToValueAtTime(30, t + 2);
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.9, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 2.5);
      boom.connect(bg).connect(this.master); boom.start(t); boom.stop(t + 2.6);
    },

    // Electric plasma zap: buzzing sawtooth sweep + crackle
    zap() {
      if (!this.on) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(880, t + 0.5);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(g).connect(this.master); o.start(t); o.stop(t + 1);
      const n = this.noise(0.6);
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5000; bp.Q.value = 1;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.6, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      n.connect(bp).connect(ng).connect(this.master); n.start(t);
    },

    // Short musical tones for UI feedback (scan, safe, alert)
    tone(freqs, type = 'sine', dur = 0.25, vol = 0.18) {
      if (!this.on) return;
      const t = this.ctx.currentTime;
      freqs.forEach((f, i) => {
        const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f;
        const g = this.ctx.createGain();
        const s = t + i * 0.09;
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol, s + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, s + dur);
        o.connect(g).connect(this.master); o.start(s); o.stop(s + dur + 0.05);
      });
    },
    chime() { this.tone([523.25, 659.25, 783.99, 1046.5], 'sine', 0.6, 0.15); },
    alarm() { this.tone([440, 415.3, 392], 'triangle', 0.3, 0.2); },

    // Ambient pad: detuned chord through a slowly breathing filter
    startPad() {
      if (this.padNodes || !this.ctx) return;
      const t = this.ctx.currentTime;
      const out = this.ctx.createGain(); out.gain.value = 0;
      out.gain.linearRampToValueAtTime(0.05, t + 4);
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 400;
      lfo.connect(lfoGain).connect(lp.frequency); lfo.start();
      // D minor add9 voicing: moody but hopeful
      const oscs = [73.42, 110, 146.83, 174.61, 220, 329.63].map((f, i) => {
        const o = this.ctx.createOscillator();
        o.type = i % 2 ? 'triangle' : 'sawtooth';
        o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 14;
        o.connect(lp); o.start();
        return o;
      });
      lp.connect(out).connect(this.master);
      this.padNodes = { out, oscs, lfo };
    },
    // Brighten the pad to a major chord after the LUMEN reveal
    brightenPad() {
      if (!this.padNodes) return;
      const t = this.ctx.currentTime;
      [73.42, 110, 146.83, 185, 220, 369.99].forEach((f, i) => this.padNodes.oscs[i].frequency.setTargetAtTime(f, t, 1.5));
    },
    // At the close: silence, exactly as the script asks
    silence() {
      if (!this.padNodes) return;
      this.padNodes.out.gain.setTargetAtTime(0, this.ctx.currentTime, 1.2);
    },
    unsilence() {
      if (!this.padNodes) return;
      this.padNodes.out.gain.setTargetAtTime(0.05, this.ctx.currentTime, 1.5);
    }
  };

  $('#soundToggle').addEventListener('click', () => Sound.setOn(!Sound.on));

  /* ---------------------------------------------------------
     2. ENTRY GATE
     --------------------------------------------------------- */
  const gate = $('#gate');
  document.body.classList.add('locked');
  const enter = (withSound) => {
    gate.classList.add('gone');
    document.body.classList.remove('locked');
    if (withSound) Sound.setOn(true);
    $('#dinner').classList.add('in');
    $$('#dinner .reveal').forEach(el => el.classList.add('in'));
    $('#main').focus({ preventScroll: true });
  };
  $$('[data-enter]', gate).forEach(b => b.addEventListener('click', () => enter(b.dataset.enter === 'sound')));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !gate.classList.contains('gone')) enter(false); });
  $('#main').setAttribute('tabindex', '-1');
  $('[data-enter="sound"]', gate).focus();

  /* ---------------------------------------------------------
     3. CHAPTER DOTS + PROGRESS BAR
     --------------------------------------------------------- */
  const chapters = $$('.chap');
  const dotsList = $('#dots');
  chapters.forEach(c => {
    const li = document.createElement('li');
    li.innerHTML = `<a href="#${c.id}"><span>${c.dataset.title}</span></a>`;
    $('a', li).setAttribute('aria-label', c.dataset.title);
    dotsList.appendChild(li);
  });
  const progress = $('#progress');
  addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.width = `${(scrollY / max) * 100}%`;
  }, { passive: true });

  /* ---------------------------------------------------------
     4. COUNTERS: animate numbers up from zero
     --------------------------------------------------------- */
  const countUp = el => {
    if (el.dataset.done) return;
    el.dataset.done = 1;
    const to = +el.dataset.to;
    if (reduced) return;
    const t0 = performance.now(), dur = 1800;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(to * eased).toLocaleString('en-US');
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  /* ---------------------------------------------------------
     5. SCROLL OBSERVERS: reveals, active chapter, scene hooks
     --------------------------------------------------------- */
  const revealObs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      $$('.count', e.target).forEach(countUp);
      revealObs.unobserve(e.target);
    });
  }, { threshold: 0.15 });
  $$('.reveal').forEach(el => revealObs.observe(el));

  // Each chapter can register enter/leave behaviour
  const scenes = {
    dinner: { enter: () => Sound.startTicking(), leave: () => Sound.stopTicking() },
    lumen:  { enter: () => strikeReveal() },
    close:  { enter: () => closeScene(), leave: () => { Sound.unsilence(); } },
  };
  const chapObs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      const id = e.target.id;
      const dot = $(`#dots a[href="#${id}"]`);
      if (e.isIntersecting) {
        $$('#dots a').forEach(a => { a.classList.remove('on'); a.removeAttribute('aria-current'); });
        dot.classList.add('on'); dot.setAttribute('aria-current', 'true');
        scenes[id]?.enter?.();
      } else {
        scenes[id]?.leave?.();
      }
    });
  }, { rootMargin: '-50% 0px -50% 0px' }); // fires when a chapter crosses the screen's centre line
  chapters.forEach(c => chapObs.observe(c));

  /* ---------------------------------------------------------
     6. FLOATING LIGHT MOTES (background canvas)
     --------------------------------------------------------- */
  const motes = $('#motes');
  const mctx = motes.getContext('2d');
  let parts = [];
  const sizeMotes = () => {
    motes.width = innerWidth * devicePixelRatio;
    motes.height = innerHeight * devicePixelRatio;
    const count = Math.min(70, Math.floor(innerWidth / 18));
    const colours = ['139,92,246', '245,183,0', '255,79,216', '56,225,255'];
    parts = Array.from({ length: count }, () => ({
      x: Math.random() * motes.width, y: Math.random() * motes.height,
      r: (Math.random() * 2 + 0.6) * devicePixelRatio, v: (Math.random() * 0.3 + 0.08) * devicePixelRatio,
      c: colours[Math.floor(Math.random() * colours.length)], p: Math.random() * Math.PI * 2
    }));
  };
  const drawMotes = () => {
    mctx.clearRect(0, 0, motes.width, motes.height);
    parts.forEach(m => {
      m.y -= m.v; m.p += 0.02; m.x += Math.sin(m.p) * 0.3;
      if (m.y < -10) { m.y = motes.height + 10; m.x = Math.random() * motes.width; }
      const a = 0.35 + Math.sin(m.p) * 0.25;
      mctx.beginPath();
      mctx.fillStyle = `rgba(${m.c},${a})`;
      mctx.shadowColor = `rgba(${m.c},1)`; mctx.shadowBlur = 12;
      mctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); mctx.fill();
    });
    requestAnimationFrame(drawMotes);
  };
  sizeMotes(); addEventListener('resize', sizeMotes);
  if (!reduced) drawMotes();

  /* ---------------------------------------------------------
     7. LIGHTNING: recursive midpoint-displacement bolt
     --------------------------------------------------------- */
  const makeBolt = (x1, y1, x2, y2, spread, depth, out) => {
    if (depth === 0) { out.push([x1, y1, x2, y2]); return; }
    const mx = (x1 + x2) / 2 + (Math.random() - 0.5) * spread;
    const my = (y1 + y2) / 2 + (Math.random() - 0.5) * spread * 0.3;
    makeBolt(x1, y1, mx, my, spread / 2, depth - 1, out);
    makeBolt(mx, my, x2, y2, spread / 2, depth - 1, out);
    // Occasional forks branch off for a more natural strike
    if (depth > 3 && Math.random() < 0.3) {
      makeBolt(mx, my, mx + (Math.random() - 0.5) * spread * 2, my + spread, spread / 2, depth - 2, out);
    }
  };
  const drawStrike = (canvas, opts = {}) => {
    const ctx = canvas.getContext('2d');
    const w = canvas.width = canvas.clientWidth * devicePixelRatio;
    const h = canvas.height = canvas.clientHeight * devicePixelRatio;
    let frame = 0;
    const segs = [];
    makeBolt(opts.x ?? w / 2, 0, (opts.x ?? w / 2) + (Math.random() - 0.5) * w * 0.1, opts.y ?? h, w * 0.25, 8, segs);
    const run = () => {
      ctx.clearRect(0, 0, w, h);
      // Flicker a few times, then fade
      const alpha = frame < 18 ? (frame % 4 < 2 ? 1 : 0.35) : Math.max(0, 1 - (frame - 18) / 30);
      ctx.lineCap = 'round';
      [[18, 'rgba(139,92,246,'], [7, 'rgba(255,120,240,'], [2.5, 'rgba(255,255,255,']].forEach(([lw, col]) => {
        ctx.strokeStyle = col + alpha + ')'; ctx.lineWidth = lw * devicePixelRatio;
        ctx.shadowColor = '#b794ff'; ctx.shadowBlur = 30;
        ctx.beginPath();
        segs.forEach(([a, b, c, d]) => { ctx.moveTo(a, b); ctx.lineTo(c, d); });
        ctx.stroke();
      });
      if (++frame < 50) requestAnimationFrame(run); else ctx.clearRect(0, 0, w, h);
    };
    run();
  };

  // The big reveal: strike, flash, thunder, wordmark burned into the screen
  let revealed = false;
  function strikeReveal() {
    if (revealed) return;
    revealed = true;
    const sec = $('#lumen');
    setTimeout(() => {
      if (!reduced) {
        drawStrike($('#bolt'));
        $('.flash', sec).classList.add('go');
      }
      Sound.thunder();
      sec.classList.add('lit');
      setTimeout(() => Sound.brightenPad(), 1500);
      typeOut($('.typed', sec), 1200);
    }, 400);
  }

  // Typewriter for the dictionary entry
  function typeOut(el, delay) {
    const text = el.dataset.text;
    if (reduced) return;
    el.textContent = '';
    let i = 0;
    setTimeout(function next() {
      el.textContent = text.slice(0, ++i);
      if (i < text.length) setTimeout(next, 28);
    }, delay);
  }

  /* ---------------------------------------------------------
     8. THE FLIP: thousands of tiny plates light up the city
     --------------------------------------------------------- */
  const pc = $('#plates');
  let plateRun = false;
  const lightPlates = () => {
    if (plateRun) return;
    plateRun = true;
    const ctx = pc.getContext('2d');
    const w = pc.width = pc.clientWidth * devicePixelRatio;
    const h = pc.height = pc.clientHeight * devicePixelRatio;
    const pts = Array.from({ length: 900 }, () => ({
      x: Math.random() * w, y: h * 0.45 + Math.pow(Math.random(), 0.7) * h * 0.55,
      on: Math.random() * 220, gold: Math.random() < 0.45, p: Math.random() * 6
    }));
    let f = 0;
    const loop = () => {
      ctx.clearRect(0, 0, w, h);
      pts.forEach(pt => {
        if (f < pt.on) return;
        const tw = 0.6 + Math.sin(f * 0.05 + pt.p) * 0.4;
        ctx.fillStyle = pt.gold ? `rgba(255,200,60,${tw})` : `rgba(190,150,255,${tw})`;
        ctx.shadowColor = pt.gold ? '#F5B700' : '#8B5CF6'; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.2 * devicePixelRatio, 0, Math.PI * 2); ctx.fill();
      });
      f++;
      if (!reduced) requestAnimationFrame(loop);
    };
    if (reduced) f = 999;
    loop();
  };
  new IntersectionObserver(es => es[0].isIntersecting && lightPlates(), { threshold: 0.3 }).observe($('#flip'));

  /* ---------------------------------------------------------
     9. SEE: Prism readout cycles SCANNING → SAFE
     --------------------------------------------------------- */
  const scanState = $('#scanState'), scanSec = $('#scanSec');
  let scanning = false;
  const runScan = () => {
    if (scanning) return;
    scanning = true;
    let s = 0;
    scanState.textContent = 'SCANNING'; scanState.className = 'scan';
    const iv = setInterval(() => {
      scanSec.textContent = ++s;
      if (s >= 8) {
        clearInterval(iv);
        scanState.textContent = 'SAFE ✓'; scanState.className = 'ok';
        Sound.chime();
        setTimeout(() => { scanning = false; }, 4000);
      }
    }, 450);
  };
  new IntersectionObserver(es => es[0].isIntersecting && runScan(), { threshold: 0.6 }).observe($('.scanner'));

  // Superbug Weather: spoken forecast via the Speech Synthesis API
  const forecasts = {
    'te-IN': 'తూర్పు కాలువ: అధిక ప్రమాదం. పాత నగరం మార్కెట్: తక్కువ ప్రమాదం.',
    'ur-PK': 'مشرقی نہر: زیادہ خطرہ۔ پرانا شہر بازار: کم خطرہ۔',
    'hi-IN': 'पूर्वी नहर: उच्च जोखिम। पुराना शहर बाज़ार: कम जोखिम।',
    'en-IN': 'Good morning, Hyderabad. Superbug Weather for Tuesday. East canal: high risk. Liquid Lightning dose increased. Old City market: low risk.'
  };
  $$('.langs button').forEach(b => b.addEventListener('click', () => {
    $$('.langs button').forEach(x => x.setAttribute('aria-pressed', 'false'));
    b.setAttribute('aria-pressed', 'true');
    const lang = b.dataset.lang, text = forecasts[lang];
    const out = $('#wxText');
    out.textContent = text;
    out.lang = lang.slice(0, 2);
    out.dir = lang.startsWith('ur') ? 'rtl' : 'ltr';
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      // Use a matching voice if the device has one installed
      const v = speechSynthesis.getVoices().find(x => x.lang.replace('_', '-').startsWith(lang.slice(0, 2)));
      if (v) u.voice = v;
      u.rate = 0.95;
      speechSynthesis.speak(u);
    }
  }));
  $$('.langs button').forEach(b => b.setAttribute('aria-pressed', 'false'));

  /* ---------------------------------------------------------
     10. SPEAK: the blushing tag demo
     --------------------------------------------------------- */
  const leaf = $('#leaf'), tagState = $('#tagState'), contaminate = $('#contaminate'), wash = $('#wash');
  contaminate.addEventListener('click', () => {
    leaf.dataset.state = 'red';
    tagState.innerHTML = 'Tag has <b class="r">blushed red</b>: wash, don\'t waste.';
    contaminate.disabled = true; wash.disabled = false; wash.focus();
    Sound.alarm();
  });
  wash.addEventListener('click', () => {
    leaf.dataset.state = 'wash';
    tagState.textContent = 'Three-minute plasma wash…';
    wash.disabled = true;
    Sound.zap();
    setTimeout(() => {
      leaf.dataset.state = 'green';
      tagState.innerHTML = 'Re-scanned: <b class="g">green</b>. Farmer paid in full.';
      contaminate.disabled = false; contaminate.focus();
      Sound.chime();
    }, reduced ? 300 : 2200);
  });

  /* ---------------------------------------------------------
     11. STRIKE: fire Liquid Lightning on demand
     --------------------------------------------------------- */
  const kiosk = $('.kiosk');
  $('#strikeBtn').addEventListener('click', () => {
    kiosk.classList.add('zap');
    Sound.zap();
    setTimeout(() => Sound.thunder(), 120);
    setTimeout(() => kiosk.classList.remove('zap'), 700);
  });

  /* ---------------------------------------------------------
     12. ONE DAY: sky and sun follow the story panels
     --------------------------------------------------------- */
  const day = $('#day'), sun = $('#sun');
  const sunPos = [['6%', '72%'], ['28%', '30%'], ['55%', '8%'], ['88%', '68%']];
  const dayObs = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const i = +e.target.dataset.sky;
    day.dataset.sky = i;
    sun.style.setProperty('--sx', sunPos[i][0]);
    sun.style.setProperty('--sy', sunPos[i][1]);
  }), { rootMargin: '-40% 0px -40% 0px' });
  $$('.story li').forEach(li => dayObs.observe(li));
  // On wide screens the panels sit side by side, so cycle the day automatically
  let dayTimer = null;
  new IntersectionObserver(es => {
    if (es[0].isIntersecting && innerWidth > 960 && !reduced) {
      let i = 0;
      const set = () => { day.dataset.sky = i; sun.style.setProperty('--sx', sunPos[i][0]); sun.style.setProperty('--sy', sunPos[i][1]); i = (i + 1) % 4; };
      set(); dayTimer = setInterval(set, 2500);
    } else { clearInterval(dayTimer); }
  }, { threshold: 0.4 }).observe(day);

  /* ---------------------------------------------------------
     13. CLOSE: the clock stops. Silence.
     --------------------------------------------------------- */
  function closeScene() {
    Sound.stopTicking();
    // Three last ticks, then nothing
    [0, 1000, 2000].forEach(d => setTimeout(() => Sound.tick(d === 0), d));
    setTimeout(() => {
      $('#clock').classList.add('stopped');
      Sound.silence();
    }, 2600);
  }
})();
