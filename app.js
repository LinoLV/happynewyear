(function () {
  'use strict';

  /* ---------- name <-> code ---------- */
  var ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // 32 chars, no I L O U

  function encodeName(name) {
    var bytes = new TextEncoder().encode(name.normalize('NFC'));
    var bits = 0, value = 0, out = '';
    for (var i = 0; i < bytes.length; i++) {
      value = ((value << 8) | bytes[i]) & 0xffff;
      bits += 8;
      while (bits >= 5) {
        out += ALPHABET[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
      value &= (1 << bits) - 1;
    }
    if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
    return out;
  }

  function decodeName(code) {
    var clean = String(code).toUpperCase().replace(/[^0-9A-Z]/g, '');
    var bits = 0, value = 0, bytes = [];
    for (var i = 0; i < clean.length; i++) {
      var idx = ALPHABET.indexOf(clean[i]);
      if (idx < 0) return '';
      value = ((value << 5) | idx) & 0xffff;
      bits += 5;
      if (bits >= 8) {
        bytes.push((value >>> (bits - 8)) & 255);
        bits -= 8;
      }
      value &= (1 << bits) - 1;
    }
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes)).trim();
    } catch (e) {
      return '';
    }
  }

  function cleanName(value) {
    return String(value || '')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40);
  }

  function isGoodName(value) {
    return value.length > 0 && value.length <= 40 && /[\p{L}\p{N}]/u.test(value);
  }

  /* ---------- which code is in the URL? ---------- */
  function readCode() {
    var hash = location.hash.replace(/^#\/?/, '').trim();
    if (hash) return hash;

    var params = new URLSearchParams(location.search);
    var q = params.get('c') || params.get('code');
    if (q) return q;

    var parts = location.pathname.split('/').filter(Boolean);
    var last = parts[parts.length - 1] || '';
    if (last && last.indexOf('.') === -1 && last.toLowerCase() !== 'happynewyear') return last;
    return '';
  }

  var recipient = '';
  var raw = readCode();
  if (raw) {
    var decoded = cleanName(decodeName(raw));
    if (isGoodName(decoded)) recipient = decoded;
  }

  /* ---------- elements ---------- */
  var scene = document.getElementById('scene');
  var inside = document.getElementById('inside');
  var wish = document.getElementById('wish');
  var wishFrom = document.getElementById('wishFrom');
  var fromName = document.getElementById('fromName');
  var gift = document.getElementById('gift');
  var lid = document.getElementById('lid');
  var fox = document.getElementById('fox');
  var sparkles = document.querySelector('.sparkles');
  var ctaRow = document.getElementById('ctaRow');
  var modal = document.getElementById('modal');
  var form = document.getElementById('createForm');
  var nameInput = document.getElementById('nameInput');
  var formHint = document.getElementById('formHint');
  var result = document.getElementById('result');
  var linkOut = document.getElementById('linkOut');
  var copyBtn = document.getElementById('copyBtn');
  var soundHint = document.getElementById('soundHint');

  document.title = recipient ? 'Happy New Year from ' + recipient : 'Happy New Year';

  if (recipient) {
    fromName.textContent = recipient;
    wishFrom.hidden = false;
  }

  /* ---------- snow ---------- */
  (function makeSnow() {
    var snow = document.getElementById('snow');
    var fragment = document.createDocumentFragment();
    for (var i = 0; i < 70; i++) {
      var flake = document.createElement('i');
      var size = 2 + Math.random() * 5;
      flake.style.left = (Math.random() * 100).toFixed(2) + '%';
      flake.style.width = size.toFixed(1) + 'px';
      flake.style.height = size.toFixed(1) + 'px';
      flake.style.opacity = (0.35 + Math.random() * 0.55).toFixed(2);
      flake.style.animationDuration = (7 + Math.random() * 9).toFixed(1) + 's';
      flake.style.animationDelay = (-Math.random() * 12).toFixed(1) + 's';
      fragment.appendChild(flake);
    }
    snow.appendChild(fragment);
  }());

  /* ---------- fireworks in the sky before the dive ---------- */
  (function makeFireworks() {
    var layer = document.getElementById('fireworks');
    var spots = [
      { x: 20, y: 26, color: '#ffd166' },
      { x: 74, y: 18, color: '#ff9db1' },
      { x: 48, y: 12, color: '#9fe3ff' }
    ];
    spots.forEach(function (spot, index) {
      var burst = document.createElement('div');
      burst.className = 'burst';
      burst.style.left = spot.x + '%';
      burst.style.top = spot.y + '%';
      burst.style.color = spot.color;
      for (var i = 0; i < 14; i++) {
        var dot = document.createElement('i');
        dot.style.setProperty('--a', (i * (360 / 14)) + 'deg');
        dot.style.setProperty('--d', (index * 0.6 + Math.random() * 0.5).toFixed(2) + 's');
        burst.appendChild(dot);
      }
      layer.appendChild(burst);
    });
  }());

  /* ---------- sound ---------- */
  var AudioCtor = window.AudioContext || window.webkitAudioContext;
  var audioCtx = null;

  function getAudio() {
    if (!AudioCtor) return null;
    if (!audioCtx) {
      try {
        audioCtx = new AudioCtor();
      } catch (e) {
        try { audioCtx = new AudioCtor(); } catch (e2) { return null; }
      }
      if (audioCtx && audioCtx.addEventListener) {
        audioCtx.addEventListener('statechange', function () {
          if (audioCtx.state === 'running') { flushSounds(); }
        });
      }
    }
    if (audioCtx && audioCtx.state !== 'running') {
      try { audioCtx.resume(); } catch (e) { /* ignore */ }
    }
    return audioCtx;
  }

  function isRunning(ctx) {
    return !!ctx && ctx.state === 'running';
  }

  /* a few browsers stay silent until they play one empty buffer */
  function primeAudio(ctx) {
    try {
      var buffer = ctx.createBuffer(1, 1, 22050);
      var source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch (e) { /* ignore */ }
  }

  /* sounds asked for before the first tap wait here */
  var pendingSounds = [];

  function withAudio(make) {
    var ctx = getAudio();
    if (!ctx) return;
    if (isRunning(ctx)) {
      try { make(ctx); } catch (e) { /* ignore */ }
      return;
    }
    pendingSounds.push({ make: make, at: Date.now() });
    if (pendingSounds.length > 8) pendingSounds.shift();
  }

  function flushSounds() {
    var ctx = getAudio();
    if (!isRunning(ctx)) return;
    if (soundHint) soundHint.hidden = true;
    var now = Date.now();
    var list = pendingSounds;
    pendingSounds = [];
    list.forEach(function (item) {
      if (now - item.at > 900) return; // too old to be useful, skip it
      try { item.make(ctx); } catch (e) { /* ignore */ }
    });
    startMusic();
  }

  /* one tap is enough to let the page make sound */
  function unlockAudio() {
    var ctx = getAudio();
    if (!ctx) return;
    primeAudio(ctx);
    if (isRunning(ctx)) { flushSounds(); return; }
    ctx.resume().then(flushSounds).catch(function () { /* ignore */ });
  }

  ['pointerdown', 'click', 'keydown', 'touchstart'].forEach(function (type) {
    window.addEventListener(type, unlockAudio, { passive: true });
  });

  if (soundHint) {
    soundHint.addEventListener('click', function () {
      unlockAudio();
      soundHint.hidden = true;
    });
    if (!AudioCtor) soundHint.hidden = true;
  }

  function noise(ctx, seconds) {
    var length = Math.floor(ctx.sampleRate * seconds);
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    return buffer;
  }

  /* ---------- soft music, no words ---------- */
  var CHORDS = [
    [261.63, 329.63, 392.00, 493.88], // C maj7
    [220.00, 261.63, 329.63, 392.00], // A min7
    [174.61, 220.00, 349.23, 440.00], // F maj7
    [196.00, 246.94, 293.66, 392.00]  // G
  ];
  var beat = 0.36;
  var music = { gain: null, timer: null, next: 0, step: 0 };

  function musicStep(ctx) {
    var chord = CHORDS[Math.floor(music.step / 6) % CHORDS.length];
    var pattern = [0, 2, 1, 3, 2, 1];
    var pos = music.step % 6;
    var when = music.next;

    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(chord[pattern[pos]], when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.18, when + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 1.4);
    osc.connect(gain).connect(music.gain);
    osc.start(when);
    osc.stop(when + 1.5);

    if (pos === 0) {
      var bass = ctx.createOscillator();
      var bassGain = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(chord[0] / 2, when);
      bassGain.gain.setValueAtTime(0.0001, when);
      bassGain.gain.exponentialRampToValueAtTime(0.2, when + 0.3);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, when + 2.1);
      bass.connect(bassGain).connect(music.gain);
      bass.start(when);
      bass.stop(when + 2.2);
    }

    music.step += 1;
    music.next += beat;
  }

  function musicLoop() {
    var ctx = getAudio();
    if (!isRunning(ctx) || !music.gain) return;
    if (music.next < ctx.currentTime - 0.4) music.next = ctx.currentTime + 0.05;
    var guard = 0;
    while (music.next < ctx.currentTime + 0.6 && guard < 8) {
      musicStep(ctx);
      guard += 1;
    }
  }

  function startMusic() {
    var ctx = getAudio();
    if (!isRunning(ctx)) return;
    if (!music.gain) {
      music.gain = ctx.createGain();
      music.gain.gain.value = 0.0001;
      music.gain.connect(ctx.destination);
      music.next = ctx.currentTime + 0.1;
      music.step = 0;
    }
    try { music.gain.gain.setTargetAtTime(0.4, ctx.currentTime, 1.4); } catch (e) { /* ignore */ }
    if (!music.timer) music.timer = setInterval(musicLoop, 200);
  }

  /* heavy thud when the box hits the snow */
  function playThud() {
    withAudio(function (ctx) {
      var t = ctx.currentTime;

      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(170, t);
      osc.frequency.exponentialRampToValueAtTime(44, t + 0.3);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.85, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.55);

      var src = ctx.createBufferSource();
      src.buffer = noise(ctx, 0.4);
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, t);
      filter.frequency.exponentialRampToValueAtTime(240, t + 0.35);
      var nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.34, t);
      nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      src.connect(filter).connect(nGain).connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.45);
    });
  }

  /* bright pop and shimmer when the fox opens the box */
  function playOpen() {
    withAudio(function (ctx) {
      var t = ctx.currentTime;

      // lid pop
      var pop = ctx.createOscillator();
      var popGain = ctx.createGain();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(520, t);
      pop.frequency.exponentialRampToValueAtTime(1500, t + 0.12);
      popGain.gain.setValueAtTime(0.0001, t);
      popGain.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
      popGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      pop.connect(popGain).connect(ctx.destination);
      pop.start(t);
      pop.stop(t + 0.3);

      // airy whoosh
      var src = ctx.createBufferSource();
      src.buffer = noise(ctx, 0.5);
      var filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(500, t);
      filter.frequency.exponentialRampToValueAtTime(3200, t + 0.4);
      var nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, t);
      nGain.gain.exponentialRampToValueAtTime(0.22, t + 0.12);
      nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      src.connect(filter).connect(nGain).connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.5);

      // magic shimmer
      [1046.5, 1318.5, 1568, 2093].forEach(function (freq, index) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + index * 0.06);
        gain.gain.setValueAtTime(0.0001, t + index * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.13, t + index * 0.06 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + index * 0.06 + 1.1);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t + index * 0.06);
        osc.stop(t + index * 0.06 + 1.2);
      });
    });
  }

  /* soft chime when the wish starts to be written */
  function playWish() {
    withAudio(function (ctx) {
      var t = ctx.currentTime;
      [392, 523.25, 659.25, 783.99, 1046.5].forEach(function (freq, index) {
        var start = t + index * 0.11;
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.4);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 1.5);
      });
    });
  }

  /* a firework pop and a short crackle */
  function playFirework() {
    withAudio(function (ctx) {
      var t = ctx.currentTime + Math.random() * 0.08;

      var boom = ctx.createOscillator();
      var boomGain = ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(210, t);
      boom.frequency.exponentialRampToValueAtTime(58, t + 0.26);
      boomGain.gain.setValueAtTime(0.0001, t);
      boomGain.gain.exponentialRampToValueAtTime(0.22, t + 0.008);
      boomGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      boom.connect(boomGain).connect(ctx.destination);
      boom.start(t);
      boom.stop(t + 0.42);

      var src = ctx.createBufferSource();
      src.buffer = noise(ctx, 0.75);
      var band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.setValueAtTime(2600, t);
      band.frequency.exponentialRampToValueAtTime(1400, t + 0.6);
      band.Q.value = 1.1;
      var crackle = ctx.createGain();
      crackle.gain.setValueAtTime(0.0001, t);
      crackle.gain.exponentialRampToValueAtTime(0.13, t + 0.03);
      crackle.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
      src.connect(band).connect(crackle).connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.75);
    });
  }

  /* ---------- fireworks on the wish screen (canvas, works everywhere) ---------- */
  var fwCanvas = document.getElementById('wishFireworks');
  var fwCtx = (fwCanvas && fwCanvas.getContext) ? fwCanvas.getContext('2d') : null;
  var FW_COLORS = ['#ffd166', '#ff9db1', '#9fe3ff', '#c6a4ff', '#ffffff', '#a8ffd0'];
  var fwParts = [];
  var fwRAF = null;
  var fwLast = 0;
  var fwSpawn = 0;
  var fwW = 0;
  var fwH = 0;
  var fwDpr = 1;

  function sizeFireworks() {
    if (!fwCanvas || !fwCtx) return;
    var rect = fwCanvas.getBoundingClientRect();
    fwDpr = Math.min(window.devicePixelRatio || 1, 2);
    fwW = Math.max(1, Math.round(rect.width));
    fwH = Math.max(1, Math.round(rect.height));
    fwCanvas.width = Math.round(fwW * fwDpr);
    fwCanvas.height = Math.round(fwH * fwDpr);
    fwCtx.setTransform(fwDpr, 0, 0, fwDpr, 0, 0);
  }

  function addBurst(x, y) {
    var color = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
    var count = 42 + Math.floor(Math.random() * 16);
    var power = Math.min(fwW, fwH) * (0.14 + Math.random() * 0.1);
    for (var i = 0; i < count; i++) {
      var angle = (Math.PI * 2 * i) / count + Math.random() * 0.28;
      var speed = power * (0.6 + Math.random() * 0.55);
      fwParts.push({
        x: x, y: y, px: x, py: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.012 + Math.random() * 0.013,
        color: color,
        size: 1.5 + Math.random() * 1.7
      });
    }
    playFirework();
  }

  function fwFrame(now) {
    if (!fwCtx) return;
    if (!fwLast) fwLast = now;
    var dt = Math.min((now - fwLast) / 1000, 0.05);
    fwLast = now;

    fwCtx.clearRect(0, 0, fwW, fwH);
    fwCtx.globalCompositeOperation = 'lighter';
    fwCtx.lineCap = 'round';

    for (var i = fwParts.length - 1; i >= 0; i--) {
      var p = fwParts[i];
      p.px = p.x;
      p.py = p.y;
      p.vy += 95 * dt;
      p.vx *= 0.986;
      p.vy *= 0.989;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= p.decay;
      if (p.life <= 0) {
        fwParts.splice(i, 1);
        continue;
      }
      fwCtx.globalAlpha = Math.max(0, p.life);
      fwCtx.strokeStyle = p.color;
      fwCtx.lineWidth = p.size;
      fwCtx.beginPath();
      fwCtx.moveTo(p.px, p.py);
      fwCtx.lineTo(p.x, p.y);
      fwCtx.stroke();
    }

    fwCtx.globalAlpha = 1;
    fwCtx.globalCompositeOperation = 'source-over';

    if (now > fwSpawn && fwParts.length < 420) {
      addBurst(fwW * (0.12 + Math.random() * 0.76), fwH * (0.1 + Math.random() * 0.45));
      fwSpawn = now + 650 + Math.random() * 900;
    }

    fwRAF = requestAnimationFrame(fwFrame);
  }

  function startFireworks() {
    if (!fwCtx) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    sizeFireworks();
    fwParts = [];
    fwLast = 0;
    fwSpawn = performance.now() + 420;
    addBurst(fwW * 0.32, fwH * 0.28);
    addBurst(fwW * 0.7, fwH * 0.2);
    if (!fwRAF) fwRAF = requestAnimationFrame(fwFrame);
  }

  function stopFireworks() {
    if (fwRAF) { cancelAnimationFrame(fwRAF); fwRAF = null; }
    fwParts = [];
    fwLast = 0;
    if (fwCtx) fwCtx.clearRect(0, 0, fwW, fwH);
  }

  window.addEventListener('resize', function () {
    if (fwRAF) sizeFireworks();
  });

  function startWishShow() {
    wish.classList.add('revealed');
    playWish();
  }

  /* ---------- the little movie ---------- */
  var timers = [];

  function later(ms, fn) {
    timers.push(setTimeout(fn, ms));
  }

  /* put the camera origin on the box mouth, whatever the screen size is */
  var boxMouth = document.querySelector('.box-mouth');

  function setCameraOrigin() {
    var rect = boxMouth.getBoundingClientRect();
    if (!rect.width) return;
    var x = ((rect.left + rect.width / 2) / window.innerWidth) * 100;
    var y = ((rect.top + rect.height / 2) / window.innerHeight) * 100;
    document.documentElement.style.setProperty('--cam-x', x.toFixed(2) + '%');
    document.documentElement.style.setProperty('--cam-y', y.toFixed(2) + '%');
  }

  setCameraOrigin();
  window.addEventListener('resize', setCameraOrigin);

  function reset() {
    timers.forEach(clearTimeout);
    timers = [];
    gift.classList.remove('drop', 'land', 'open');
    lid.classList.remove('fly');
    fox.classList.remove('enter', 'open');
    sparkles.classList.remove('on');
    scene.classList.remove('dive', 'plunge');
    inside.classList.remove('dive');
    wish.classList.remove('revealed');
    ctaRow.classList.remove('show');
    stopFireworks();
    void gift.offsetWidth; // make the browser forget the old animations
  }

  function play() {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    reset();

    if (reduce) {
      wish.classList.add('revealed');
      ctaRow.classList.add('show');
      return;
    }

    setCameraOrigin();
    gift.classList.add('drop');

    later(1500, function () {
      gift.classList.remove('drop');
      gift.classList.add('land');
      playThud();
    });

    later(1900, function () { fox.classList.add('enter'); });

    later(3500, function () {
      fox.classList.add('open');
      gift.classList.add('open');
    });

    later(4100, function () {
      lid.classList.add('fly');
      sparkles.classList.add('on');
      playOpen();
    });

    // camera: a short lean, then a fast plunge into the box
    later(4900, function () {
      setCameraOrigin();
      scene.classList.add('dive');
    });

    later(5250, function () { scene.classList.add('plunge'); });

    // the dark box mouth fills the screen, then the wish room fades in
    later(5900, function () { inside.classList.add('dive'); });

    later(6450, function () {
      startWishShow();
      startFireworks();
    });

    later(8200, function () { ctaRow.classList.add('show'); });
  }

  /* ---------- link building ---------- */
  function baseUrl() {
    return location.origin + location.pathname.replace(/[^/]*$/, '');
  }

  function buildLink(name) {
    var code = encodeName(name);
    return { code: code, url: baseUrl() + code };
  }

  /* ---------- modal ---------- */
  var lastFocus = null;

  function openModal() {
    lastFocus = document.activeElement;
    modal.hidden = false;
    form.hidden = false;
    result.hidden = true;
    formHint.classList.remove('error');
    formHint.textContent = 'Your friends will see your name with the wish.';
    setTimeout(function () { nameInput.focus(); }, 30);
  }

  function closeModal() {
    modal.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.getElementById('createBtn').addEventListener('click', openModal);
  document.getElementById('closeBtn').addEventListener('click', closeModal);
  modal.addEventListener('click', function (event) {
    if (event.target === modal) closeModal();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !modal.hidden) closeModal();
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var name = cleanName(nameInput.value);
    if (!isGoodName(name)) {
      formHint.classList.add('error');
      formHint.textContent = 'Please type your name first.';
      nameInput.focus();
      return;
    }
    var link = buildLink(name);
    linkOut.value = link.url;
    form.hidden = true;
    result.hidden = false;
    linkOut.focus();
    linkOut.select();
    copyBtn.textContent = 'Copy link';
  });

  document.getElementById('backBtn').addEventListener('click', function () {
    result.hidden = true;
    form.hidden = false;
    nameInput.focus();
    nameInput.select();
  });

  document.getElementById('openBtn').addEventListener('click', function () {
    window.open(linkOut.value, '_blank', 'noopener');
  });

  copyBtn.addEventListener('click', function () {
    var text = linkOut.value;
    function done(ok) {
      copyBtn.textContent = ok ? 'Copied!' : 'Select and copy';
      setTimeout(function () { copyBtn.textContent = 'Copy link'; }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } else {
      linkOut.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      done(ok);
    }
  });

  document.getElementById('replayBtn').addEventListener('click', function () {
    play();
  });

  play();
}());
