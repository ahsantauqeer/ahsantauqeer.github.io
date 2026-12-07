// Generated ambient sound: a slow, quiet synth drone made live with the Web Audio API.
// No audio files. On by default (starts at the visitor's first click or key press); the nav button turns it off.
(() => {
  const btn = document.getElementById("sound");
  if (!btn || !(window.AudioContext || window.webkitAudioContext)) { if (btn) btn.hidden = true; return; }

  const KEY = "ambient-sound";
  const VOLUME = 0.11;
  // Slow chord cycle (Hz): Am9 -> Fmaj7 -> C(add9) -> Em7
  const CHORDS = [
    [110.00, 164.81, 246.94, 261.63],
    [87.31, 130.81, 220.00, 329.63],
    [130.81, 196.00, 293.66, 329.63],
    [82.41, 123.47, 196.00, 293.66],
  ];
  const BLIPS = [659.25, 783.99, 880.00, 987.77, 1174.66]; // E5 G5 A5 B5 D6

  let ctx, master, filter, voices = [], chordIdx = 0, chordTimer, blinkTimer, on = false;

  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;

    // simple feedback-delay "room" so it feels spacious
    const delay = ctx.createDelay(2);
    delay.delayTime.value = 0.42;
    const fb = ctx.createGain(); fb.gain.value = 0.35;
    const wet = ctx.createGain(); wet.gain.value = 0.3;
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(ctx.destination);
    master.connect(ctx.destination);
    master.connect(delay);

    // warm low-pass whose cutoff slowly breathes
    filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 700; filter.Q.value = 0.7;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05;
    const lfoAmt = ctx.createGain(); lfoAmt.gain.value = 350;
    lfo.connect(lfoAmt).connect(filter.frequency); lfo.start();
    filter.connect(master);

    // four voices, each two slightly detuned oscillators
    CHORDS[0].forEach((f, i) => {
      const g = ctx.createGain(); g.gain.value = i === 0 ? 0.32 : 0.2;
      const pair = [-4, 4].map(det => {
        const o = ctx.createOscillator();
        o.type = i === 0 ? "sine" : "triangle";
        o.frequency.value = f; o.detune.value = det;
        o.connect(g); o.start();
        return o;
      });
      g.connect(filter);
      voices.push(pair);
    });

    // faint terminal hum: filtered noise
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = "bandpass"; nf.frequency.value = 1800; nf.Q.value = 0.6;
    const ng = ctx.createGain(); ng.gain.value = 0.012;
    noise.connect(nf).connect(ng).connect(master); noise.start();
  }

  function nextChord() {
    chordIdx = (chordIdx + 1) % CHORDS.length;
    const t = ctx.currentTime;
    CHORDS[chordIdx].forEach((f, i) => voices[i].forEach(o => o.frequency.setTargetAtTime(f, t, 2.5)));
  }

  // a soft high note each time the eye blinks
  function blip() {
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = BLIPS[Math.floor(Math.random() * BLIPS.length)];
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(g).connect(master); o.start(t); o.stop(t + 1.7);
  }

  function scheduleBlinks() {
    // the eye's blink animation lasts 6 s and closes at 48% (2.88 s)
    const lid = document.querySelector(".hero-head .eye .lid");
    const anim = lid && lid.getAnimations ? lid.getAnimations()[0] : null;
    const now = anim && anim.currentTime != null ? anim.currentTime % 6000 : 0;
    const wait = ((2880 - now) + 6000) % 6000 || 6000;
    blinkTimer = setTimeout(() => { if (on) { blip(); scheduleBlinks(); } }, wait);
  }

  function start() {
    if (!ctx) build();
    ctx.resume();
    on = true;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(VOLUME, ctx.currentTime, 1.2);
    clearInterval(chordTimer); chordTimer = setInterval(nextChord, 14000);
    clearTimeout(blinkTimer); scheduleBlinks();
    render();
  }

  function stop() {
    on = false;
    clearInterval(chordTimer); clearTimeout(blinkTimer);
    if (ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
      setTimeout(() => { if (!on) ctx.suspend(); }, 1500);
    }
    render();
  }

  function render() {
    btn.setAttribute("aria-pressed", String(wanted));
    btn.querySelector(".state").textContent = wanted ? "on" : "off";
    btn.title = wanted ? "Turn ambient sound off" : "Turn ambient sound on";
  }

  btn.addEventListener("click", () => {
    wanted = !wanted;
    wanted ? start() : stop();
    try { localStorage.setItem(KEY, wanted ? "on" : "off"); } catch (e) {}
  });

  // pause while the tab is hidden
  document.addEventListener("visibilitychange", () => {
    if (!ctx || !on) return;
    document.hidden ? ctx.suspend() : ctx.resume();
  });

  // On by default unless the visitor turned it off before. Browsers only allow sound
  // after a user gesture, so it starts on the first click, tap or key press anywhere.
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  let wanted = saved !== "off";
  const kick = (e) => {
    if (e.target.closest && e.target.closest("#sound")) return; // the button handles itself
    if (wanted && !on) start();
    if (on || !wanted) GESTURES.forEach(ev => window.removeEventListener(ev, kick, true));
  };
  const GESTURES = ["pointerdown", "keydown", "touchend"];
  GESTURES.forEach(ev => window.addEventListener(ev, kick, true));
  render();
})();
