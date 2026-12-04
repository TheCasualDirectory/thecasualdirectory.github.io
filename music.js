/* Optional background music: Bach's Prelude in C major (BWV 846), played softly
   on a synthesized harpsichord-like pluck. Off until the button is pressed. */
(() => {
  'use strict';
  const btn = document.getElementById('musicBtn');
  if (!btn) return;

  const N = s => { // "C4", "F#3", "Bb2" -> frequency
    const m = /^([A-G])([#b]?)(\d)$/.exec(s), base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
    const semi = base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
    return 440 * 2 ** ((semi - 69) / 12);
  };
  // Each bar is five notes; the prelude plays them as n0 n1 n2 n3 n4 n2 n3 n4, twice.
  const BARS = [
    'C4 E4 G4 C5 E5', 'C4 D4 A4 D5 F5', 'B3 D4 G4 D5 F5', 'C4 E4 G4 C5 E5', 'C4 E4 A4 E5 A5', 'C4 D4 F#4 A4 D5',
    'B3 D4 G4 D5 G5', 'B3 C4 E4 G4 C5', 'A3 C4 E4 G4 C5', 'D3 A3 D4 F#4 C5', 'G3 B3 D4 G4 B4', 'G3 Bb3 E4 G4 C#5',
    'F3 A3 D4 A4 D5', 'F3 Ab3 D4 F4 B4', 'E3 G3 C4 G4 C5', 'E3 F3 A3 C4 F4', 'D3 F3 A3 C4 F4', 'G2 D3 G3 B3 F4',
    'C3 E3 G3 C4 E4', 'C3 G3 Bb3 C4 E4', 'F2 F3 A3 C4 E4', 'F#2 C3 A3 C4 Eb4', 'Ab2 F3 B3 C4 D4', 'G2 F3 G3 B3 D4',
    'G2 E3 G3 C4 E4', 'G2 D3 G3 C4 F4', 'G2 D3 G3 B3 F4', 'G2 Eb3 A3 C4 F#4', 'G2 E3 G3 C4 G4', 'G2 D3 G3 C4 F4',
    'G2 D3 G3 B3 F4', 'C2 C3 G3 Bb3 E4',
  ].map(b => b.split(' ').map(N));
  const FINAL = ['C2', 'C3', 'E3', 'G3', 'C4', 'E4'].map(N);
  const STEP = 60 / 66 / 4; // sixteenth notes at 66 beats a minute

  let ac = null, master = null, on = false, timer = null, nextT = 0, bar = 0, step = 0;

  function pluck(f, t, len, vol) {
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
    o1.type = 'sawtooth'; o2.type = 'triangle'; o1.frequency.value = f; o2.frequency.value = f * 2.001;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(9000, f * 9), t); lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.5), t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(master);
    o1.start(t); o2.start(t); o1.stop(t + len + 0.05); o2.stop(t + len + 0.05);
  }

  function schedule() {
    while (nextT < ac.currentTime + 0.25) {
      if (bar < BARS.length) {
        const n = BARS[bar], order = [0, 1, 2, 3, 4, 2, 3, 4], i = order[step % 8];
        // the first two notes ring on like held bass notes
        const len = step % 8 === 0 ? STEP * 8 : step % 8 === 1 ? STEP * 7 : STEP * 2.2;
        pluck(n[i], nextT, len, i < 2 ? 0.16 : 0.12);
        nextT += STEP; step++;
        if (step === 16) { step = 0; bar++; }
      } else { // final chord, a rest, then start again
        FINAL.forEach((f, k) => pluck(f, nextT + k * 0.06, 3.5, 0.12));
        nextT += 7; bar = 0; step = 0;
      }
    }
  }

  btn.addEventListener('click', () => {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = 0.35;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000;
      master.connect(lp); lp.connect(ac.destination);
    }
    on = !on;
    btn.setAttribute('aria-pressed', on);
    btn.textContent = on ? '♪ Music: on' : '♪ Music: off';
    if (on) {
      ac.resume();
      master.gain.cancelScheduledValues(ac.currentTime); master.gain.setTargetAtTime(0.35, ac.currentTime, 0.2);
      nextT = ac.currentTime + 0.1; timer = setInterval(schedule, 60); schedule();
    } else {
      clearInterval(timer);
      master.gain.setTargetAtTime(0.0001, ac.currentTime, 0.15);
      setTimeout(() => { if (!on) ac.suspend(); }, 600);
    }
  });
})();
