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

  /* ---------- wish-from colours ---------- */
  var DEFAULT_COLOR = 'cyan';
  var COLOR_KEYS = ['cyan', 'lime', 'rose', 'lavender'];

  function normalizeColor(value) {
    var c = String(value || '').trim().toLowerCase();
    return COLOR_KEYS.indexOf(c) >= 0 ? c : DEFAULT_COLOR;
  }

  /* supports #(code)(lowercase color), e.g. #9M7P6G20lime, or legacy #9M7P6G20 */
  function splitCodeAndColor(rawCode) {
    var s = String(rawCode || '').trim();
    var m = s.match(/^([0-9A-Za-z]+?)(?:[-_])?(cyan|lime|rose|lavender)$/);
    if (m && m[1]) return { code: m[1], color: m[2] };
    var mSep = s.match(/^([0-9A-Za-z]+?)[-_](cyan|lime|rose|lavender)$/i);
    if (mSep && mSep[1]) return { code: mSep[1], color: mSep[2].toLowerCase() };
    return { code: s, color: DEFAULT_COLOR };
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
  var wishColor = DEFAULT_COLOR;

  function parseWishFromUrl() {
    recipient = '';
    wishColor = DEFAULT_COLOR;
    var raw = readCode();
    if (!raw) return;
    var parsed = splitCodeAndColor(raw);
    var decoded = cleanName(decodeName(parsed.code));
    if (isGoodName(decoded)) {
      recipient = decoded;
      wishColor = normalizeColor(parsed.color);
    }
  }

  parseWishFromUrl();

  /* ---------- elements ---------- */
  var scene = document.getElementById('scene');
  var world = document.getElementById('world');
  var gate = document.getElementById('gate');
  var soundBtn = document.getElementById('soundBtn');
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
  var colorInputs = Array.prototype.slice.call(form.querySelectorAll('input[name="wishColor"]'));
  var previewFrom = document.getElementById('previewFrom');
  var previewName = document.getElementById('previewName');
  var formHint = document.getElementById('formHint');
  var result = document.getElementById('result');
  var linkOut = document.getElementById('linkOut');
  var copyBtn = document.getElementById('copyBtn');

  /* the title is written letter by letter, so each letter gets its own span */
  (function splitTitle() {
    var title = document.getElementById('wishTitle');
    if (!title) return;
    var text = title.textContent.trim();
    var fragment = document.createDocumentFragment();
    var index = 0;
    for (var i = 0; i < text.length; i++) {
      if (text[i] === ' ') {
        fragment.appendChild(document.createTextNode(' '));
        continue;
      }
      var span = document.createElement('span');
      span.className = 'wl';
      span.style.setProperty('--i', index);
      span.textContent = text[i];
      fragment.appendChild(span);
      index += 1;
    }
    title.textContent = '';
    title.appendChild(fragment);
  }());

  function applyWishMeta() {
    document.title = recipient ? 'Happy New Year from ' + recipient : 'Happy New Year';
    wishFrom.setAttribute('data-color', wishColor);
    if (recipient) {
      fromName.textContent = recipient;
      wishFrom.hidden = false;
    } else {
      fromName.textContent = '';
      wishFrom.hidden = true;
    }
  }

  applyWishMeta();

  /* ---------- snow ---------- */
  (function makeSnow() {
    var snow = document.getElementById('snow');
    var fragment = document.createDocumentFragment();
    for (var i = 0; i < 80; i++) {
      var flake = document.createElement('i');
      var size = 2.6 + Math.random() * 5.2;
      flake.style.left = (Math.random() * 100).toFixed(2) + '%';
      flake.style.width = size.toFixed(1) + 'px';
      flake.style.height = size.toFixed(1) + 'px';
      flake.style.opacity = (0.48 + Math.random() * 0.5).toFixed(2);
      flake.style.animationDuration = (6.5 + Math.random() * 8.5).toFixed(1) + 's';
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
  var masterGain = null;
  var compressor = null;
  var userMuted = false;
  var musicActive = false;
  var pendingImportant = [];
  var pendingAmbient = [];
  var autoResumeTried = false;
  var musicFadeTimer = null;

  var music = { gain: null, timer: null, next: 0, step: 0 };

  function resetAudioNodes() {
    masterGain = null;
    compressor = null;
    music.gain = null;
  }

  function isRunning(ctx) {
    return !!ctx && ctx.state === 'running';
  }

  function updateSoundUI() {
    if (!soundBtn) return;
    if (userMuted) {
      soundBtn.setAttribute('data-state', 'off');
      soundBtn.setAttribute('aria-pressed', 'true');
      soundBtn.setAttribute('aria-label', 'Turn sound on');
    } else if (isRunning(audioCtx)) {
      soundBtn.setAttribute('data-state', 'on');
      soundBtn.setAttribute('aria-pressed', 'false');
      soundBtn.setAttribute('aria-label', 'Turn sound off');
    } else {
      soundBtn.setAttribute('data-state', 'tap');
      soundBtn.setAttribute('aria-pressed', 'false');
      soundBtn.setAttribute('aria-label', 'Enable sound');
    }
  }

  function updateMediaSession() {
    if (!('mediaSession' in navigator)) return;
    try {
      var playing = !userMuted && !document.hidden && isRunning(audioCtx) && (musicActive || !!fwRaf);
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    } catch (e) { /* ignore */ }
  }

  if ('mediaSession' in navigator) {
    try {
      if (typeof MediaMetadata === 'function') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: 'Happy New Year',
          artist: recipient ? 'From ' + recipient : 'New Year Wish'
        });
      }
      navigator.mediaSession.setActionHandler('play', function () { setMuted(false); });
      navigator.mediaSession.setActionHandler('pause', function () { setMuted(true); });
      navigator.mediaSession.setActionHandler('stop', function () { setMuted(true); });
    } catch (e) { /* ignore */ }
  }

  function getAudio() {
    if (!AudioCtor) return null;
    if (!audioCtx || audioCtx.state === 'closed') {
      resetAudioNodes();
      try {
        audioCtx = new AudioCtor();
        audioCtx.onstatechange = function () {
          updateSoundUI();
          updateMediaSession();
          if (isRunning(audioCtx) && !userMuted && !document.hidden) flushSounds();
        };
      } catch (e) {
        audioCtx = null;
      }
    }
    return audioCtx;
  }

  /* every sound routes through one master gain + gentle compressor */
  function getMaster(ctx) {
    if (!ctx) return null;
    if (masterGain && masterGain.context === ctx) return masterGain;
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(userMuted ? 0.0001 : 1, ctx.currentTime);
    if (ctx.createDynamicsCompressor) {
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-12, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.004, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);
      masterGain.connect(compressor).connect(ctx.destination);
    } else {
      compressor = null;
      masterGain.connect(ctx.destination);
    }
    return masterGain;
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

  function clearPending() {
    pendingImportant = [];
    pendingAmbient = [];
  }

  /* sounds asked for before the page can play audio wait in priority queues */
  function withAudio(make, important) {
    if (userMuted || document.hidden) return;
    var ctx = getAudio();
    if (!ctx) return;
    if (isRunning(ctx)) {
      try { make(ctx, getMaster(ctx)); } catch (e) { /* ignore */ }
      return;
    }
    var item = { make: make, at: Date.now() };
    if (important) {
      pendingImportant.push(item);
      if (pendingImportant.length > 6) pendingImportant.shift();
    } else {
      pendingAmbient.push(item);
      if (pendingAmbient.length > 3) pendingAmbient.shift();
    }
  }

  function flushSounds() {
    if (userMuted || document.hidden) {
      clearPending();
      return;
    }
    var ctx = getAudio();
    if (!isRunning(ctx)) return;
    var master = getMaster(ctx);
    var now = Date.now();

    var imp = pendingImportant;
    var amb = pendingAmbient;
    clearPending();

    imp.forEach(function (item) {
      if (now - item.at > 3500) return;
      try { item.make(ctx, master); } catch (e) { /* ignore */ }
    });
    amb.forEach(function (item) {
      if (now - item.at > 700) return;
      try { item.make(ctx, master); } catch (e) { /* ignore */ }
    });

    if (musicActive) startMusic();
    updateSoundUI();
    updateMediaSession();
  }

  /* unlock on load when allowed, and always retry immediately on a real user gesture */
  function bootAudio(fromGesture) {
    if (userMuted || document.hidden) {
      updateSoundUI();
      return;
    }
    var ctx = getAudio();
    if (!ctx) return;

    if (isRunning(ctx)) {
      flushSounds();
      return;
    }

    // In Chrome, a non-gesture resume() promise can stay pending forever without rejecting.
    // Never let an earlier non-gesture attempt block a real tap/click from retrying resume().
    if (!fromGesture && autoResumeTried) {
      updateSoundUI();
      return;
    }
    if (!fromGesture) autoResumeTried = true;

    primeAudio(ctx);
    if (ctx.resume) {
      try {
        var p = ctx.resume();
        if (p && typeof p.then === 'function') {
          p.then(function () {
            if (!userMuted && !document.hidden) flushSounds();
          }).catch(function () {
            updateSoundUI();
          });
        }
      } catch (e) { /* ignore */ }
    }
    updateSoundUI();
  }

  /* unlock on first reliable user gesture (capture phase so buttons never swallow it) */
  function onFirstGesture(event) {
    if (soundBtn && soundBtn.contains(event.target)) return;
    if (userMuted) return;
    if (!isRunning(audioCtx)) bootAudio(true);
  }

  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach(function (type) {
    window.addEventListener(type, onFirstGesture, { capture: true, passive: true });
  });

  if (soundBtn) {
    soundBtn.addEventListener('click', function () {
      if (userMuted) {
        setMuted(false);
      } else if (!isRunning(audioCtx)) {
        bootAudio(true);
      } else {
        setMuted(true);
      }
    });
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

  function musicStep(ctx) {
    if (!music.gain || music.gain.context !== ctx) return;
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
    if (!musicActive || userMuted || document.hidden) return;
    var ctx = getAudio();
    if (!isRunning(ctx) || !music.gain || music.gain.context !== ctx) return;
    if (music.next < ctx.currentTime - 0.4) music.next = ctx.currentTime + 0.05;
    var guard = 0;
    while (music.next < ctx.currentTime + 0.6 && guard < 8) {
      musicStep(ctx);
      guard += 1;
    }
  }

  function disconnectMusicGain() {
    if (musicFadeTimer) { clearTimeout(musicFadeTimer); musicFadeTimer = null; }
    if (music.gain) {
      try { music.gain.disconnect(); } catch (e) { /* ignore */ }
      music.gain = null;
    }
  }

  function startMusic() {
    if (!musicActive || userMuted || document.hidden) return;
    var ctx = getAudio();
    if (!isRunning(ctx)) return;
    if (musicFadeTimer) { clearTimeout(musicFadeTimer); musicFadeTimer = null; }
    var master = getMaster(ctx);
    if (!music.gain || music.gain.context !== ctx) {
      disconnectMusicGain();
      music.gain = ctx.createGain();
      music.gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      music.gain.connect(master);
    }
    if (music.next < ctx.currentTime) music.next = ctx.currentTime + 0.08;
    try {
      music.gain.gain.cancelScheduledValues(ctx.currentTime);
      music.gain.gain.setTargetAtTime(0.55, ctx.currentTime, 0.65);
    } catch (e) { /* ignore */ }
    if (!music.timer) music.timer = setInterval(musicLoop, 200);
    musicLoop();
  }

  /* stopMusic(true) cuts immediately (mute / tab hide / reset); false fades gently */
  function stopMusic(hard) {
    if (music.timer) { clearInterval(music.timer); music.timer = null; }
    if (musicFadeTimer) { clearTimeout(musicFadeTimer); musicFadeTimer = null; }
    var ctx = audioCtx;
    if (!music.gain) return;
    if (hard || !ctx || ctx.state !== 'running') {
      try {
        if (ctx) {
          music.gain.gain.cancelScheduledValues(ctx.currentTime);
          music.gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        }
      } catch (e) { /* ignore */ }
      disconnectMusicGain();
      return;
    }
    try {
      music.gain.gain.cancelScheduledValues(ctx.currentTime);
      music.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.22);
    } catch (e) { /* ignore */ }
    musicFadeTimer = setTimeout(disconnectMusicGain, 1400);
  }

  /* silence immediately when the tab is hidden, frozen, or muted */
  function hush() {
    clearPending();
    stopMusic(true);
    if (audioCtx && masterGain && masterGain.context === audioCtx) {
      try {
        masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
        masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      } catch (e) { /* ignore */ }
    }
    if (audioCtx && audioCtx.state === 'running' && audioCtx.suspend) {
      try { audioCtx.suspend(); } catch (e) { /* ignore */ }
    }
    updateSoundUI();
    updateMediaSession();
  }

  function setMuted(muted) {
    userMuted = !!muted;
    if (userMuted) {
      hush();
      return;
    }
    var ctx = getAudio();
    if (ctx && masterGain && masterGain.context === ctx) {
      try {
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setValueAtTime(1, ctx.currentTime);
      } catch (e) { /* ignore */ }
    }
    bootAudio(true);
    if (isRunning(audioCtx) && musicActive) startMusic();
    updateSoundUI();
    updateMediaSession();
  }

  var fwWasRunning = false;

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      hush();
      if (fwRaf) {
        fwWasRunning = true;
        cancelAnimationFrame(fwRaf);
        fwRaf = null;
      }
      return;
    }
    if (fwWasRunning && !fwRaf) {
      fwWasRunning = false;
      fwLast = 0;
      fwNext = performance.now() + 300;
      fwRaf = requestAnimationFrame(fwFrame);
    }
    if (!userMuted) {
      var ctx = audioCtx;
      if (ctx && masterGain && masterGain.context === ctx) {
        try {
          masterGain.gain.cancelScheduledValues(ctx.currentTime);
          masterGain.gain.setValueAtTime(1, ctx.currentTime);
        } catch (e) { /* ignore */ }
      }
      if (ctx && ctx.state === 'suspended') {
        autoResumeTried = false;
        bootAudio(false);
      }
    }
    updateSoundUI();
    updateMediaSession();
  });

  window.addEventListener('freeze', hush);

  window.addEventListener('pagehide', function () {
    hush();
    if (fwRaf) {
      fwWasRunning = true;
      cancelAnimationFrame(fwRaf);
      fwRaf = null;
    }
    try { if (audioCtx && audioCtx.close) audioCtx.close(); } catch (e) { /* ignore */ }
    audioCtx = null;
    autoResumeTried = false;
    resetAudioNodes();
  });

  window.addEventListener('pageshow', function (event) {
    if (event.persisted) {
      if (fwWasRunning && !fwRaf && !document.hidden) {
        fwWasRunning = false;
        fwLast = 0;
        fwNext = performance.now() + 300;
        fwRaf = requestAnimationFrame(fwFrame);
      }
      updateSoundUI();
      updateMediaSession();
    }
  });

  /* heavy thud when the box hits the snow */
  function playThud() {
    withAudio(function (ctx, out) {
      var t = ctx.currentTime;

      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(170, t);
      osc.frequency.exponentialRampToValueAtTime(44, t + 0.3);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.85, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(gain).connect(out);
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
      src.connect(filter).connect(nGain).connect(out);
      src.start(t);
      src.stop(t + 0.45);
    }, true);
  }

  /* bright pop and shimmer when the fox opens the box */
  function playOpen() {
    withAudio(function (ctx, out) {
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
      pop.connect(popGain).connect(out);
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
      src.connect(filter).connect(nGain).connect(out);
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
        osc.connect(gain).connect(out);
        osc.start(t + index * 0.06);
        osc.stop(t + index * 0.06 + 1.2);
      });
    }, true);
  }

  /* soft chime when the wish starts to be written */
  function playWish() {
    withAudio(function (ctx, out) {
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
        osc.connect(gain).connect(out);
        osc.start(start);
        osc.stop(start + 1.5);
      });
    }, true);
  }

  /* a whistle while the shell climbs */
  function playLaunch() {
    withAudio(function (ctx, out) {
      var t = ctx.currentTime;
      var src = ctx.createBufferSource();
      src.buffer = noise(ctx, 0.6);
      var band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 2.6;
      band.frequency.setValueAtTime(650, t);
      band.frequency.exponentialRampToValueAtTime(2500, t + 0.5);
      var gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.065, t + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      src.connect(band).connect(gain).connect(out);
      src.start(t);
      src.stop(t + 0.6);
    }, false);
  }

  /* a firework pop and a short crackle */
  var lastFireworkSound = 0;

  function playFirework() {
    var now = Date.now();
    if (now - lastFireworkSound < 240) return; // keep the mix clean
    lastFireworkSound = now;
    withAudio(function (ctx, out) {
      var t = ctx.currentTime + Math.random() * 0.08;

      var boom = ctx.createOscillator();
      var boomGain = ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(210, t);
      boom.frequency.exponentialRampToValueAtTime(58, t + 0.26);
      boomGain.gain.setValueAtTime(0.0001, t);
      boomGain.gain.exponentialRampToValueAtTime(0.22, t + 0.008);
      boomGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      boom.connect(boomGain).connect(out);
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
      src.connect(band).connect(crackle).connect(out);
      src.start(t);
      src.stop(t + 0.75);
    }, false);
  }

  /* ---------- fireworks on the wish screen (crisp canvas) ---------- */
  var fwCanvas = document.getElementById('wishFireworks');
  var fwCtx = (fwCanvas && fwCanvas.getContext) ? fwCanvas.getContext('2d') : null;
  var FW_COLORS = ['#ffd166', '#ff9db1', '#9fe3ff', '#c6a4ff', '#fff3c4', '#a8ffd0', '#ff8a5c'];
  var FW_CAP = 460; // max sparks at one time, keeps the phone smooth
  var fwParts = [];
  var fwShells = [];
  var fwFlashes = [];
  var fwSprites = {};
  var fwW = 0;
  var fwH = 0;
  var fwDpr = 1;
  var fwRaf = null;
  var fwLast = 0;
  var fwNext = 0;

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + ((n & 255)) + ',' + a + ')';
  }

  /* tight, high-res glow sprite with sharp core falloff so sparks stay crisp */
  function sprite(color) {
    if (fwSprites[color]) return fwSprites[color];
    var size = 64;
    var c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    var g = c.getContext('2d');
    var half = size / 2;
    var grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.14, hexA(color, 0.92));
    grad.addColorStop(0.32, hexA(color, 0.42));
    grad.addColorStop(0.6, hexA(color, 0.08));
    grad.addColorStop(1, hexA(color, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    fwSprites[color] = c;
    return c;
  }

  function drawSprite(spr, x, y, size, alpha) {
    fwCtx.globalAlpha = alpha;
    fwCtx.drawImage(spr, x - size / 2, y - size / 2, size, size);
  }

  function sizeFireworks() {
    if (!fwCanvas || !fwCtx) return;
    var rect = fwCanvas.getBoundingClientRect();
    fwDpr = Math.min(window.devicePixelRatio || 1, 3);
    fwW = Math.max(1, Math.round(rect.width || window.innerWidth || 1));
    fwH = Math.max(1, Math.round(rect.height || window.innerHeight || 1));
    fwCanvas.width = Math.round(fwW * fwDpr);
    fwCanvas.height = Math.round(fwH * fwDpr);
    fwCtx.setTransform(fwDpr, 0, 0, fwDpr, 0, 0);
  }

  function addPart(x, y, vx, vy, color, ttl, size, grav, drag) {
    if (fwParts.length >= FW_CAP) return;
    fwParts.push({
      x: x, y: y, vx: vx, vy: vy, color: color,
      age: 0, ttl: ttl, size: size, grav: grav, drag: drag,
      tw: Math.random() * 6.28, twSpeed: 8 + Math.random() * 10
    });
  }

  /* a shell goes up, then it breaks into sharp sparks */
  function launchShell() {
    if (fwShells.length > 3) return;
    var startY = fwH * 1.02;
    var targetY = fwH * (0.12 + Math.random() * 0.34);
    var time = 0.78 + Math.random() * 0.25;
    fwShells.push({
      x: fwW * (0.12 + Math.random() * 0.76),
      y: startY,
      targetY: targetY,
      vy: (targetY - startY) / time,
      color: FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)],
      emberAcc: 0
    });
    playLaunch();
  }

  function addBurst(x, y, color) {
    var power = Math.min(fwW, fwH) * (0.25 + Math.random() * 0.11);
    var kind = Math.random();
    var second = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
    var count = Math.round((56 + Math.random() * 28) * (fwW < 520 ? 0.76 : 1));
    var i, a, s;

    if (kind < 0.24) {
      // a clean crisp ring
      for (i = 0; i < count; i++) {
        a = (Math.PI * 2 * i) / count;
        s = power * (0.95 + Math.random() * 0.08);
        addPart(x, y, Math.cos(a) * s, Math.sin(a) * s, color,
          1.35 + Math.random() * 0.45, 2.0, 46, 0.92);
      }
    } else if (kind < 0.46) {
      // gold willow, fine falling trails
      for (i = 0; i < count; i++) {
        a = Math.random() * Math.PI * 2;
        s = power * (0.36 + Math.random() * 0.48);
        addPart(x, y, Math.cos(a) * s, Math.sin(a) * s + power * 0.08, '#ffd166',
          2.0 + Math.random() * 0.75, 1.9, 96, 1.25);
      }
    } else {
      // crisp chrysanthemum burst, sometimes in two colours
      for (i = 0; i < count; i++) {
        a = Math.random() * Math.PI * 2;
        s = power * (0.28 + Math.sqrt(Math.random()) * 0.85);
        addPart(x, y, Math.cos(a) * s, Math.sin(a) * s,
          kind > 0.74 && i % 2 ? second : color,
          1.15 + Math.random() * 0.65, 1.7 + Math.random() * 0.8, 62, 1.12);
      }
    }

    // small, tight flash where the shell broke
    fwFlashes.push({ x: x, y: y, age: 0, ttl: 0.16, radius: 34, color: color });
    playFirework();
  }

  function fwFrame(now) {
    if (!fwCtx) return;
    if (!fwLast) fwLast = now;
    var dt = (now - fwLast) / 1000;
    fwLast = now;
    if (dt > 0.05) dt = 0.05;

    fwCtx.clearRect(0, 0, fwW, fwH);
    fwCtx.globalCompositeOperation = 'lighter';
    fwCtx.lineCap = 'round';

    // crisp brief burst flashes
    for (var fl = fwFlashes.length - 1; fl >= 0; fl--) {
      var f = fwFlashes[fl];
      f.age += dt;
      if (f.age >= f.ttl) {
        fwFlashes.splice(fl, 1);
        continue;
      }
      var fLeft = 1 - f.age / f.ttl;
      var r = f.radius * (0.65 + (1 - fLeft) * 0.7);
      var fGrad = fwCtx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      fGrad.addColorStop(0, 'rgba(255,255,255,' + (0.9 * fLeft).toFixed(3) + ')');
      fGrad.addColorStop(0.35, hexA(f.color, 0.38 * fLeft));
      fGrad.addColorStop(1, hexA(f.color, 0));
      fwCtx.globalAlpha = 1;
      fwCtx.fillStyle = fGrad;
      fwCtx.beginPath();
      fwCtx.arc(f.x, f.y, r, 0, Math.PI * 2);
      fwCtx.fill();
    }

    // ascending shells with crisp spark tails
    for (var sh = fwShells.length - 1; sh >= 0; sh--) {
      var shell = fwShells[sh];
      shell.y += shell.vy * dt;
      shell.emberAcc += dt;
      if (shell.emberAcc > 0.045) {
        shell.emberAcc = 0;
        addPart(shell.x + (Math.random() - 0.5) * 2, shell.y + 4,
          (Math.random() - 0.5) * 18, 28 + Math.random() * 24,
          '#ffe7a8', 0.28 + Math.random() * 0.16, 1.1, 40, 1.4);
      }
      if (shell.y <= shell.targetY) {
        fwShells.splice(sh, 1);
        addBurst(shell.x, shell.y, shell.color);
        continue;
      }
      fwCtx.globalAlpha = 0.78;
      fwCtx.strokeStyle = shell.color;
      fwCtx.lineWidth = 2;
      fwCtx.beginPath();
      fwCtx.moveTo(shell.x, shell.y);
      fwCtx.lineTo(shell.x, shell.y + 26);
      fwCtx.stroke();

      drawSprite(sprite(shell.color), shell.x, shell.y, 14, 0.55);

      fwCtx.globalAlpha = 1;
      fwCtx.fillStyle = '#fffdf8';
      fwCtx.beginPath();
      fwCtx.arc(shell.x, shell.y, 1.9, 0, Math.PI * 2);
      fwCtx.fill();
    }

    // razor-sharp spark streaks + tight halo + pinpoint white core
    for (var i = fwParts.length - 1; i >= 0; i--) {
      var p = fwParts[i];
      var keep = Math.max(0, 1 - p.drag * dt);
      p.vx *= keep;
      p.vy = p.vy * keep + p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.age += dt;
      if (p.age >= p.ttl || p.y > fwH + 40) {
        fwParts.splice(i, 1);
        continue;
      }
      var left = 1 - p.age / p.ttl;
      var twinkle = 0.72 + 0.28 * Math.sin(p.tw + p.age * p.twSpeed);
      var alpha = Math.min(1, left * 1.45) * twinkle;
      var tailSec = 0.042;
      var tailX = p.x - p.vx * tailSec;
      var tailY = p.y - p.vy * tailSec;

      // crisp coloured streak
      fwCtx.globalAlpha = alpha * 0.9;
      fwCtx.strokeStyle = p.color;
      fwCtx.lineWidth = Math.max(1, p.size * (0.45 + left * 0.55));
      fwCtx.beginPath();
      fwCtx.moveTo(tailX, tailY);
      fwCtx.lineTo(p.x, p.y);
      fwCtx.stroke();

      // subtle tight glow halo
      drawSprite(sprite(p.color), p.x, p.y, p.size * (2.2 + left * 1.8), alpha * 0.36);

      // crisp hot white pinpoint core
      fwCtx.globalAlpha = Math.min(1, alpha * 1.05);
      fwCtx.fillStyle = '#fffdf8';
      fwCtx.beginPath();
      fwCtx.arc(p.x, p.y, Math.max(0.8, p.size * (0.35 + left * 0.3)), 0, Math.PI * 2);
      fwCtx.fill();
    }

    fwCtx.globalAlpha = 1;
    fwCtx.globalCompositeOperation = 'source-over';

    if (now > fwNext) {
      launchShell();
      if (Math.random() > 0.32) launchShell();
      fwNext = now + 560 + Math.random() * 640;
    }

    fwRaf = requestAnimationFrame(fwFrame);
  }

  function startFireworks() {
    if (!fwCtx) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    sizeFireworks();
    fwParts = [];
    fwShells = [];
    fwFlashes = [];
    fwLast = 0;
    fwNext = performance.now() + 850;
    launchShell();
    launchShell();
    if (!fwRaf) fwRaf = requestAnimationFrame(fwFrame);
    updateMediaSession();
  }

  function stopFireworks() {
    fwWasRunning = false;
    if (fwRaf) { cancelAnimationFrame(fwRaf); fwRaf = null; }
    fwParts = [];
    fwShells = [];
    fwFlashes = [];
    fwLast = 0;
    if (fwCtx) fwCtx.clearRect(0, 0, fwW, fwH);
    updateMediaSession();
  }

  window.addEventListener('resize', function () {
    if (fwRaf) sizeFireworks();
  });

  function startWishShow() {
    wish.classList.add('revealed');
    playWish();
  }

  /* ---------- the little movie & mobile camera ---------- */
  var timers = [];

  function later(ms, fn) {
    timers.push(setTimeout(fn, ms));
  }

  /* calculate how much of the 1600-wide SVG is visible at the current viewport size */
  function visibleSvgWidth() {
    var w = window.innerWidth || 1;
    var h = window.innerHeight || 1;
    var scale = Math.max(w / 1600, h / 900);
    return w / scale;
  }

  function isNarrowCamera() {
    return visibleSvgWidth() < 920;
  }

  /* smoothly pan the SVG world horizontally (in SVG user units) */
  function setWorldShift(shiftX, durationMs, easing) {
    if (!world) return;
    var clamped = Math.max(-440, Math.min(440, shiftX));
    if (!durationMs) {
      world.style.transition = 'none';
      world.style.transform = 'translateX(' + clamped.toFixed(1) + 'px)';
      void world.getBoundingClientRect();
      return;
    }
    world.style.transition = 'transform ' + durationMs + 'ms ' + (easing || 'cubic-bezier(.38, .08, .25, 1)');
    world.style.transform = 'translateX(' + clamped.toFixed(1) + 'px)';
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
  window.addEventListener('resize', function () {
    if (!scene.classList.contains('dive')) setCameraOrigin();
  });

  function reset() {
    timers.forEach(clearTimeout);
    timers = [];
    musicActive = false;
    stopMusic(true);
    clearPending();
    setWorldShift(0, 0);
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
    updateSoundUI();
    updateMediaSession();
  }

  function play() {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    reset();

    if (reduce) {
      wish.classList.add('revealed');
      ctaRow.classList.add('show');
      updateSoundUI();
      updateMediaSession();
      return;
    }

    musicActive = true;
    bootAudio(false);

    setCameraOrigin();
    gift.classList.add('drop');

    later(1500, function () {
      gift.classList.remove('drop');
      gift.classList.add('land');
      playThud();
    });

    // on mobile/portrait screens, pan left to meet the entering fox, then track it toward the box
    var narrow = isNarrowCamera();
    var visW = visibleSvgWidth();
    var foxStartShift = narrow ? Math.min(430, Math.max(0, 800 - (240 + visW / 2 - 40))) : 0;
    var foxEndShift = narrow ? Math.min(125, Math.max(0, 800 - Math.max(675, 800 - visW / 2 + 120))) : 0;

    if (narrow && foxStartShift > 10) {
      later(1680, function () {
        setWorldShift(foxStartShift, 620, 'cubic-bezier(.4, 0, .2, 1)');
      });
    }

    later(1900, function () { fox.classList.add('enter'); });

    if (narrow && foxStartShift > 10) {
      later(2300, function () {
        setWorldShift(foxEndShift, 1200, 'cubic-bezier(.32, .12, .25, 1)');
      });
    }

    later(3500, function () {
      fox.classList.add('open');
      gift.classList.add('open');
    });

    later(4100, function () {
      lid.classList.add('fly');
      sparkles.classList.add('on');
      playOpen();
    });

    if (narrow && foxEndShift > 0) {
      later(4150, function () {
        setWorldShift(0, 680, 'cubic-bezier(.35, .05, .3, 1)');
      });
    }

    // camera: a short lean, then a fast plunge into the box
    later(4900, function () {
      setWorldShift(0, 0);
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

    // the music ends by itself a little after the wish is written
    later(22000, function () {
      musicActive = false;
      stopMusic(false);
      updateMediaSession();
    });
  }

  /* ---------- link building ---------- */
  function baseUrl() {
    return location.origin + location.pathname.replace(/[^/]*$/, '');
  }

  function buildLink(name, color) {
    var code = encodeName(name);
    var safeColor = normalizeColor(color);
    return { code: code, color: safeColor, url: baseUrl() + '#' + code + safeColor };
  }

  /* ---------- modal ---------- */
  var lastFocus = null;
  var selectedColor = wishColor;

  function getSelectedColor() {
    for (var i = 0; i < colorInputs.length; i++) {
      if (colorInputs[i].checked) return normalizeColor(colorInputs[i].value);
    }
    return DEFAULT_COLOR;
  }

  function setSelectedColor(color) {
    var safe = normalizeColor(color);
    selectedColor = safe;
    colorInputs.forEach(function (input) {
      input.checked = input.value === safe;
    });
    if (previewFrom) previewFrom.setAttribute('data-color', safe);
  }

  function updatePreview() {
    var typed = cleanName(nameInput.value);
    if (previewName) previewName.textContent = typed || 'Your name';
    if (previewFrom) previewFrom.setAttribute('data-color', getSelectedColor());
  }

  colorInputs.forEach(function (input) {
    input.addEventListener('change', function () {
      if (input.checked) {
        selectedColor = normalizeColor(input.value);
        updatePreview();
      }
    });
  });

  nameInput.addEventListener('input', updatePreview);

  function openModal() {
    lastFocus = document.activeElement;
    modal.hidden = false;
    form.hidden = false;
    result.hidden = true;
    formHint.classList.remove('error');
    formHint.textContent = 'Your friends will see your name with the wish.';
    setSelectedColor(selectedColor);
    updatePreview();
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
    var color = getSelectedColor();
    selectedColor = color;
    var link = buildLink(name, color);
    linkOut.value = link.url;
    form.hidden = true;
    result.hidden = false;
    linkOut.focus();
    linkOut.select();
    copyBtn.textContent = 'Share link';
  });

  document.getElementById('backBtn').addEventListener('click', function () {
    result.hidden = true;
    form.hidden = false;
    setSelectedColor(selectedColor);
    updatePreview();
    nameInput.focus();
    nameInput.select();
  });

  document.getElementById('openBtn').addEventListener('click', function () {
    window.open(linkOut.value, '_blank', 'noopener');
  });

  /* share the link on phones, copy it on other devices */
  copyBtn.addEventListener('click', function () {
    var text = linkOut.value;
    var labelTimer = null;

    function flash(word) {
      copyBtn.textContent = word;
      if (labelTimer) clearTimeout(labelTimer);
      labelTimer = setTimeout(function () {
        copyBtn.textContent = 'Share link';
        labelTimer = null;
      }, 1800);
    }

    function copyLink() {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          flash('Link Copied!');
        }, function () {
          linkOut.select();
        });
        return;
      }
      linkOut.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      if (ok) flash('Link Copied!');
    }

    /* start the copy in the same tap, then open the share menu */
    copyLink();
    if (navigator.share) {
      try {
        navigator.share({ title: 'Happy New Year', url: text }).catch(function () { /* user closed the menu */ });
      } catch (e) { /* no share menu */ }
    }
  });

  window.addEventListener('hashchange', function () {
    parseWishFromUrl();
    applyWishMeta();
    if (modal.hidden) selectedColor = wishColor;
  });

  document.getElementById('replayBtn').addEventListener('click', function () {
    play();
  });

  /* ---------- start gate ---------- */
  /* the show waits for one click or tap, which also unlocks the sound */
  function startFromGate() {
    if (!gate || gate.hidden) return;
    gate.classList.add('gone');
    setTimeout(function () {
      gate.hidden = true;
      gate.classList.remove('gone');
    }, 460);
    if (gate.blur) gate.blur();
    play();
  }

  if (gate) gate.addEventListener('click', startFromGate);

  /* the gate is always there, so the show starts from a real click or tap */
  if (gate) {
    gate.hidden = false;
  } else {
    play();
  }
}());
