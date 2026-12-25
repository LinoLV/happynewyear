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

  /* ---------- fireworks ---------- */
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
      try { audioCtx = new AudioCtor(); } catch (e) { return null; }
    }
    if (audioCtx.state === 'suspended') {
      try { audioCtx.resume(); } catch (e) { /* ignore */ }
    }
    return audioCtx;
  }

  function isRunning(ctx) {
    return ctx && ctx.state === 'running';
  }

  var soundReady = false;

  /* the browser needs one tap before it lets a page make sound */
  function unlockAudio() {
    var ctx = getAudio();
    if (!ctx) return;
    if (isRunning(ctx)) { soundReady = true; return; }
    ctx.resume().then(function () {
      soundReady = isRunning(ctx);
    }).catch(function () { /* ignore */ });
  }

  ['pointerdown', 'keydown', 'touchstart'].forEach(function (type) {
    window.addEventListener(type, unlockAudio, { passive: true });
  });

  function noise(ctx, seconds) {
    var length = Math.floor(ctx.sampleRate * seconds);
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    return buffer;
  }

  /* heavy thud when the box hits the snow */
  function playThud() {
    var ctx = soundReady ? getAudio() : null;
    if (!isRunning(ctx)) return;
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
  }

  /* bright pop and shimmer when the fox opens the box */
  function playOpen() {
    var ctx = soundReady ? getAudio() : null;
    if (!isRunning(ctx)) return;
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

    later(6450, function () { wish.classList.add('revealed'); });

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
